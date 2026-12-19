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
  viewport: { width: 1366, height: 768 },
})
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const stock = () => page.evaluate(() => JSON.parse(localStorage.getItem('umbria.stash.2')))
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
  await click('Stash & equipment')
  const original = await stock()
  assert.equal(original.wins, 4)
  assert.equal(original.items.find((p) => p.kind === 'parts').qty, 12)
  await click('+ M1911 ammo')
  await click('+ Knife')
  await click('+ M1911')
  const filled = await stock()
  assert.equal(filled.items.length, original.items.length + 3)
  assert.equal(filled.items.find((p) => p.kind === 'ammo').qty, 14)
  mkdirSync('evidence', { recursive: true })
  await page.screenshot({ path: 'evidence/restock.jpg', quality: 92 })
  await page.reload()
  await page.waitForSelector('canvas[data-assets]')
  await click('Stash & equipment')
  assert.deepEqual(await stock(), filled)
  for (const [kind, slot] of [
    ['guns', 'Weapon'],
    ['knives', 'Blade'],
    ['large', 'Backpack'],
  ]) {
    await page.locator(`[data-grid] [data-kind="${kind}"]`).click()
    await page.locator(`[data-slot="${slot}"]`).click()
    await page.locator(`[data-slot="${slot}"][data-kind="${kind}"]`).waitFor()
  }
  const pack = page.locator('[data-grid="pack"]')
  const rect = await pack.boundingBox()
  assert.ok(Math.abs(rect.height / rect.width - 7 / 6) < 0.005)
  await page.locator('[data-grid] [data-kind="ammo"]').click()
  await pack.click({ position: { x: 10, y: rect.height - 10 } })
  await page.locator('[data-grid] [data-kind="bag"]').click()
  await page.locator('[data-slot="Backpack"]').click()
  assert.ok(await page.locator('[data-slot="Backpack"][data-kind="large"]').isVisible())
  await click('Close inventory')
  await click('Start raid')
  await page.waitForSelector('.hud[data-mag="7"]')
  assert.ok((await stock()).items.every((p) => p.area.startsWith('stash:')))
  const legacy = await page.evaluate(() => JSON.parse(localStorage.getItem('umbria.stash.1')))
  assert.deepEqual(legacy, { guns: 0, knives: 0, ammo: 0, meds: 3, parts: 12, wins: 4 })
  await page.keyboard.press('f')
  await page.waitForSelector('.hud[data-slash="true"]')
  console.log('OK · Migration, resupply, persistence, equipment, pack downgrade, knife and ammo')
} finally {
  await browser.close()
}
