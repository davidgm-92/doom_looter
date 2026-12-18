import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const cached =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'
const executablePath = process.env.CHROMIUM_PATH || (existsSync(cached) ? cached : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const stock = () => page.evaluate(() => JSON.parse(localStorage.getItem('umbria.stash.1')))
try {
  await page.addInitScript(() => {
    if (!localStorage.getItem('umbria.stash.1'))
      localStorage.setItem(
        'umbria.stash.1',
        JSON.stringify({ guns: 0, knives: 0, ammo: 0, meds: 3, parts: 12, wins: 4 }),
      )
  })
  await page.goto('http://127.0.0.1:3127/')
  await page.waitForSelector('canvas[data-assets]')
  await click('Quitar Botiquín')
  await click('Alijo')
  await click('Añadir 14 balas al alijo')
  await click('Añadir un cuchillo al alijo')
  const filled = { guns: 0, knives: 1, ammo: 14, meds: 3, parts: 12, wins: 4 }
  assert.deepEqual(await stock(), filled)
  mkdirSync('evidence', { recursive: true })
  await page.screenshot({ path: 'evidence/reposicion.jpg', quality: 92 })
  await click('Añadir una M1911 al alijo')
  await click('Equipo')
  assert.equal(
    (await page.locator('.item').filter({ hasText: 'Botiquín' }).locator('.step').textContent()).trim(),
    '01',
  )
  await page.reload()
  await page.waitForSelector('canvas[data-assets]')
  assert.deepEqual(await stock(), { ...filled, guns: 1 })
  await click('Alijo')
  await click('Añadir 14 balas al alijo')
  await click('Añadir un cuchillo al alijo')
  await click('Equipo')
  await click('Iniciar incursión')
  await page.waitForSelector('.hud[data-mag="7"]')
  assert.deepEqual(await stock(), { ...filled, meds: 1 })
  await page.keyboard.press('f')
  await page.waitForSelector('.hud[data-slash="true"]')
  console.log('OK · reposición desde cero, persistencia, cantidades de salida, cuchillo y munición')
} finally {
  await browser.close()
}
