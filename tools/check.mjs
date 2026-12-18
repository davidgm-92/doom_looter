import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const cached =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'
const executablePath = process.env.CHROMIUM_PATH || (existsSync(cached) ? cached : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const errors = []
await page.addInitScript(() => {
  window.shots = []
  window.steps = []
  const connect = AudioNode.prototype.connect
  const stepPanners = new WeakSet()
  AudioNode.prototype.connect = function (destination, ...args) {
    if (this instanceof AudioBufferSourceNode && Math.abs(this.buffer?.duration - 0.32) < 0.001)
      stepPanners.add(destination)
    if (stepPanners.has(this) && destination instanceof GainNode)
      window.steps.push(destination.gain.value)
    return connect.call(this, destination, ...args)
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.buffer?.duration > 0.95)
      window.shots.push({ duration: this.buffer.duration, state: this.context.state })
    return start.apply(this, args)
  }
})
page.on('pageerror', (e) => {
  console.log(e)
  errors.push(e.message)
})
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 200))
})
mkdirSync('evidence', { recursive: true })
const shot = async (n) => page.screenshot({ path: 'evidence/' + n + '.jpg', quality: 92 })
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const stock = () => page.evaluate(() => JSON.parse(localStorage.getItem('umbria.stash.1')))
const state = () => page.locator('.hud').evaluate((el) => ({ ...el.dataset }))
const start = async () => {
  await click('Iniciar incursión')
  await page.locator('.hud').waitFor()
}
try {
  await page.goto('http://127.0.0.1:3127/')
  await page.waitForSelector('canvas[data-assets]', { timeout: 20000 })
  const assets = (await page.locator('canvas').getAttribute('data-assets')).split(',')
  assert.equal(assets.length, 11)
  assert.ok(['viajero', 'stalker', 'muslo', 'espinilla', 'bota'].every((id) => assets.includes(id)))
  await page.waitForTimeout(300)
  await shot('base')
  await click('Controles')
  await shot('controles')
  await click('Entendido')
  await click('Quitar Munición')
  await click('Quitar Botiquín')
  await start()
  await page.mouse.move(840, 270)
  await shot('raid')
  const report = { assets, start: await state(), equipped: await stock() }
  await page.keyboard.press('m')
  await page.locator('.atlas').waitFor()
  assert.equal(await page.locator('.exitPin').count(), 3)
  const firstPosition = await page.locator('.playerPin').boundingBox()
  await shot('mapa')
  await page.keyboard.press('Escape')
  await page.locator('.atlas').waitFor({ state: 'hidden' })
  console.log(report)
  const until = async (fn) => page.waitForFunction(fn, null, { timeout: 120000 })
  const attackFrame = async (knife = false) => {
    const frame = await page.waitForFunction((knife) => {
      const data = document.querySelector('.hud')?.dataset
      if (data && (knife ? data.slash === 'true' : data.mag === '6')) return { ...data }
    }, knife)
    return frame.jsonValue()
  }
  await page.mouse.move(793, 365)
  await page.mouse.down({ button: 'right' })
  await until(() => Number(document.querySelector('.hud')?.dataset.spread) <= 6)
  report.aim = await state()
  await page.mouse.move(1200, 365)
  await until(() => Number(document.querySelector('.hud')?.dataset.pan) > 3.6)
  report.far = await state()
  assert.ok(+report.far.spread > +report.aim.spread + 30)
  assert.ok(+report.far.distance > 12)
  await shot('lejos')
  await page.mouse.move(793, 365)
  await until(() => Number(document.querySelector('.hud')?.dataset.pan) < 0.05)
  await shot('apuntado')
  await page.keyboard.press('c')
  await until(() => Number(document.querySelector('.hud')?.dataset.crouch) > 0.98)
  await shot('agachado')
  await page.keyboard.down('w')
  await until(() => Number(document.querySelector('.hud')?.dataset.x) < -0.79)
  report.move = await state()
  await page.keyboard.up('w')
  assert.equal(report.move.gait, 'crouch')
  assert.ok(+report.move.spread > +report.aim.spread)
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('e')
  await page.getByText('Piezas ×2', { exact: false }).waitFor()
  await page.keyboard.press('c')
  await page.keyboard.down('s')
  await until(() => Number(document.querySelector('.hud')?.dataset.x) > -0.16)
  await page.keyboard.up('s')
  console.log('loot', await state())
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await until(() => Number(document.querySelector('.hud')?.dataset.speed) > 6.7)
  report.sprint = await state()
  assert.equal(report.sprint.gait, 'sprint')
  await shot('esprint')
  await until(() => Number(document.querySelector('.hud')?.dataset.x) > 14)
  await page.keyboard.press('m')
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await page.locator('.atlas').waitFor()
  const moved = await page.locator('.playerPin').boundingBox()
  assert.ok(moved.x > firstPosition.x + 40)
  await shot('mapa-ruta')
  await click('Cerrar mapa')
  report.volumes = await page.evaluate(() => [...new Set(window.steps.map((v) => +v.toFixed(3)))])
  assert.ok([0.047, 0.24, 0.54].every((v) => report.volumes.includes(v)))
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await until(
    () =>
      Number(document.querySelector('.hud')?.dataset.x) >= 38 || !!document.querySelector('.overlay'),
  )
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  // Correct the lateral drift from brushing past the last rail.
  await page.keyboard.down('w')
  await until(() => !!document.querySelector('.extracting, .overlay'))
  await page.keyboard.up('w')
  assert.ok(await page.locator('.extracting').isVisible())
  report.extract = await state()
  const healed = Number(report.extract.hp) < 100
  if (healed) await page.keyboard.press('h')
  await shot('salida')
  await page.locator('.overlay h2').waitFor()
  assert.equal(await page.locator('.overlay h2').textContent(), 'Extracción completa')
  report.returned = await stock()
  assert.deepEqual(report.returned, {
    guns: 3,
    knives: 3,
    meds: healed ? 5 : 6,
    parts: 2,
    ammo: 45,
    wins: 1,
  })
  await shot('regreso')
  await click('Volver a la base')
  await page.reload()
  await page.waitForSelector('canvas[data-assets]')
  await click('Alijo')
  await shot('alijo')
  assert.deepEqual(await stock(), report.returned)
  await click('Equipo')
  await start()
  report.risk = await stock()
  await page.mouse.click(815, 351)
  report.fired = await attackFrame()
  await page.keyboard.press('r')
  await until(() => document.querySelector('.hud')?.dataset.mag === '7')
  assert.ok((await page.locator('.rounds').innerText()).includes('/ 06'))
  await page.mouse.click(815, 351)
  report.firedAfterReload = await attackFrame()
  await page.keyboard.press('r')
  await until(() => document.querySelector('.hud')?.dataset.mag === '7')
  await page.keyboard.press('f')
  report.knifeAfterReload = await attackFrame(true)
  report.shots = await page.evaluate(() => window.shots)
  assert.ok(report.shots.length >= 2)
  assert.ok(report.shots.every((s) => s.state === 'running'))
  await until(() => Number(document.querySelector('.hud')?.dataset.hp) < 100)
  report.combat = await state()
  console.log('combat', report.combat)
  await shot('combate')
  await page.keyboard.press('h')
  await until(() => document.querySelector('.vitals')?.innerText.includes('×1'))
  report.healed = await state()
  await page.keyboard.press('f')
  await page.getByText('Has muerto').waitFor({ timeout: 180000 })
  await shot('muerte')
  await click('Volver a la base')
  report.afterDeath = await stock()
  assert.deepEqual(report.afterDeath, report.risk)
  assert.deepEqual(report.risk, {
    guns: 2,
    knives: 2,
    meds: healed ? 3 : 4,
    parts: 2,
    ammo: 31,
    wins: 1,
  })
  assert.deepEqual(errors, [])
  console.log(report)
  writeFileSync('evidence/report.json', JSON.stringify(report, null, 2))
} catch (e) {
  console.log(await page.locator('body').innerText())
  await shot('error')
  throw e
} finally {
  await browser.close()
}
