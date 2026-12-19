import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const cached =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'
const executablePath =
  process.env.CHROMIUM_PATH || [cached, '/usr/bin/chromium'].find((p) => existsSync(p))
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({
  deviceScaleFactor: Number(process.env.TEST_SCALE || 1),
  viewport: { width: 1280, height: 720 },
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
mkdirSync('evidence', { recursive: true })
const shot = (name) => page.screenshot({ path: 'evidence/' + name + '.jpg', quality: 94 })
const state = () =>
  page.evaluate(() => ({
    ...document.querySelector('.hud')?.dataset,
    prompt: document.querySelector('.prompt')?.textContent,
  }))
const tick = async (n) => {
  for (let i = 0; i < n; i++) await page.clock.fastForward(90)
}
const move = async (keys, n) => {
  for (const k of keys) await page.keyboard.down(k)
  await tick(n)
  for (const k of keys) await page.keyboard.up(k)
}
async function jump(label, frames) {
  const start = await state()
  console.log('before', start)
  assert.ok(start.prompt?.includes('Vault ' + label))
  await page.keyboard.press('Space')
  await tick(frames)
  await page.mouse.click(830, 320)
  await tick(1)
  const mid = await state()
  console.log('mid', mid)
  assert.equal(mid.vault, 'true')
  assert.equal(mid.ready, 'false')
  assert.equal(mid.mag, start.mag)
  await shot(label === 'fence' ? 'salto-valla' : 'salto-capo')
  await tick(frames + 2)
  const end = await state()
  assert.equal(end.vault, 'false')
  assert.equal(end.ready, 'true')
  return end
}
async function start() {
  await page.goto('http://127.0.0.1:3127/')
  await page.waitForSelector('canvas[data-assets]', { timeout: 30000 })
  const button = page.getByRole('button', { name: 'Start raid' })
  await button.waitFor()
  await button.evaluate((b) => {
    const original = Math.random
    try {
      Math.random = () => 0.01
      b.click()
    } finally {
      Math.random = original
    }
  })
  await tick(2)
}
try {
  const time = new Date('2026-01-03T11:00:00')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(+time + 1000))
  await start()
  await move('wd', 8)
  const hood = await jump('hood', 4)
  assert.ok(+hood.x > 2.5)
  await move('sd', 15)
  const rail = await jump('fence', 3)
  assert.ok(+rail.z < -5)
  await page.mouse.click(830, 320)
  await tick(1)
  assert.equal((await state()).mag, '6')
  console.log('OK · Both vaults and shot after landing')
  await page.evaluate(() => localStorage.removeItem('umbria.stash.2')) // Start the independent scenario with a fresh test profile.
  await start()
  await move('sd', 27)
  await page.mouse.move(620, 560)
  await tick(1)
  const face = async () => {
    const targets = await page
      .locator('.enemy')
      .evaluateAll((nodes) =>
        nodes.map((el) => [parseFloat(el.style.left), parseFloat(el.style.top) + 36]),
      )
    const distance = ([x, y]) => Math.hypot(x - 640, (y - 344) / 0.65)
    const p = targets.sort((a, b) => distance(a) - distance(b))[0]
    console.log('target', p, 'player', await state())
    assert.ok(p)
    await page.mouse.move(...p)
  }
  for (let i = 0; i < 5; i++) {
    await face()
    await page.keyboard.press('f')
    await tick(7)
    if ((await state()).prompt?.includes('Search corpse')) break
  }
  await shot('corpse')
  assert.match((await state()).prompt, /Search corpse/)
  await page.keyboard.press('e')
  await tick(1)
  const loot = page.locator('[data-grid^="loot:"]')
  await loot.waitFor()
  assert.ok(await loot.locator('[data-kind="guns"]').isVisible())
  const piece = await loot.locator('[data-kind="parts"]').boundingBox()
  const pack = await page.locator('[data-grid="pack"]').boundingBox()
  await page.mouse.move(piece.x + 10, piece.y + 10)
  await page.mouse.down()
  await page.mouse.move(pack.x + 10, pack.y + pack.height - 10)
  await page.mouse.up()
  await page.locator('[data-grid="pack"] [data-kind="parts"]').waitFor()
  await page.keyboard.press('Escape')
  await tick(1)
  await page.keyboard.press('i')
  await tick(1)
  assert.equal(await page.locator('.locker h2').textContent(), 'Fallen stalker')
  assert.equal(await loot.locator('[data-kind="parts"]').count(), 0)
  assert.ok(await loot.locator('[data-kind="vest"]').isVisible())
  await shot('searched')
  console.log('OK · Loot once and keep body')
  await page.evaluate(() => localStorage.removeItem('umbria.stash.2'))
  await start()
  await page.mouse.move(640, 185)
  await tick(1)
  assert.equal(await page.locator('.tag').count(), 1)
  await page.mouse.move(640, 570)
  await tick(1)
  assert.equal(await page.locator('.tag').count(), 0)
  assert.ok(await page.locator('.sight polygon').count())
  await page.keyboard.down('Shift')
  await move('sa', 26)
  await move('sd', 8)
  await page.mouse.move(600, 180)
  await tick(1)
  console.log('door', await state())
  await shot('door')
  await move('wd', 5)
  await page.keyboard.up('Shift')
  await page.mouse.move(570, 190)
  await tick(1)
  const inside = await state()
  console.log('interior', inside)
  assert.ok(Math.abs(+inside.x - 5) < 0.2 && Math.abs(+inside.z - 13) < 0.2)
  assert.match(inside.prompt, /Search crate/)
  await shot('shelter')
  await page.mouse.down({ button: 'right' })
  for (const name of ['Tactical', 'Low angle', 'Close follow', 'Isometric']) {
    await page.keyboard.press('v')
    await tick(5)
    const view = await state()
    assert.equal(view.camera, name)
    assert.match(view.prompt, /Search crate/)
    assert.equal(view.x, inside.x)
    assert.equal(view.z, inside.z)
    await shot('shelter-' + name.replace(' ', '-'))
  }
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('e')
  await tick(1)
  assert.ok(await page.locator('[data-grid="loot:5"] [data-kind="helm"]').isVisible())
  await page.keyboard.press('Escape')
  await move('sa', 10)
  assert.ok(+(await state()).z > 16)
  assert.deepEqual(errors, [])
  console.log('OK · Hidden loot, field of view, door, indoor stash and return outside')
} catch (error) {
  console.log(await state(), errors)
  await shot('salto-prueba')
  throw error
} finally {
  await browser.close()
}
