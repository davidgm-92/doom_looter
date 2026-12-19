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
page.setDefaultTimeout(90000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
// An independent browser profile simulates an existing v2 save, including an oversized lot.
const items = []
function lot(area, kind, qty, x, y, turned = false) {
  items.push({ area, kind, qty, x, y, turned, id: items.length + 1, loaded: 0 })
}
lot('worn', 'guns', 1, 0, 0)
lot('pack', 'ammo', 14, 0, 0)
lot('pack', 'bandage', 3, 1, 0)
lot('pack', 'meds', 2, 2, 0)
lot('pack', 'cap', 1, 4, 0)
const stash = 'stash:0'
lot(stash, 'ammo', 98, 0, 0)
lot(stash, 'bandage', 9, 1, 0)
lot(stash, 'meds', 9, 2, 0, true)
lot(stash, 'cap', 1, 3, 0)
lot(stash, 'nine', 103, 5, 0)
lot(stash, 'shells', 8, 6, 0)
lot(stash, 'guns', 1, 0, 2)
const item = (area, kind) => page.locator(`[data-grid="${area}"] [data-kind="${kind}"]`).first()
async function drag(from, to, valid = true) {
  const src = await item('pack', from).boundingBox()
  const dest = await item(stash, to).boundingBox()
  await page.mouse.move(src.x + src.width - 9, src.y + 9)
  await page.mouse.down()
  await page.mouse.move(dest.x + 9, dest.y + dest.height - 9)
  await page.locator(valid ? '.preview.valid' : '.preview.invalid').waitFor()
  if (valid) assert.match(await page.locator('.readout').innerText(), /Stack \+1/)
  await page.mouse.up()
  await page.locator('.preview').waitFor({ state: 'detached' })
}
async function open() {
  await click('Stash & equipment')
  await page.locator('.locker').waitFor()
}
try {
  await page.addInitScript(
    (save) => {
      if (localStorage.getItem('umbria.stash.2') === null)
        localStorage.setItem('umbria.stash.2', JSON.stringify(save))
    },
    { items, next: items.length + 1, pages: 1, wins: 4 },
  )
  await page.goto('http://127.0.0.1:3127/')
  await open()
  const initial = await stock()
  assert.deepEqual(
    initial.items.filter((p) => p.kind === 'nine').map((p) => p.qty),
    [99, 4],
  )
  for (const [from, to] of [
    ['cap', 'cap'],
    ['ammo', 'nine'],
    ['ammo', 'shells'],
    ['meds', 'bandage'],
  ]) {
    await drag(from, to, false)
    assert.deepEqual(await stock(), initial)
  }
  for (const [kind, max, remainder] of [
    ['ammo', 99, 13],
    ['bandage', 10, 2],
    ['meds', 10, 1],
  ]) {
    await drag(kind, kind)
    assert.equal(await item(stash, kind).locator('b').textContent(), '×' + max)
    assert.equal(await item('pack', kind).locator('b').textContent(), '×' + remainder)
    const saved = await stock()
    await drag(kind, kind, false)
    assert.deepEqual(await stock(), saved)
  }
  await click('+ 9 mm ammo')
  assert.deepEqual(
    (await stock()).items.filter((p) => p.kind === 'nine').map((p) => p.qty),
    [99, 18],
  )
  assert.ok(await item(stash, 'nine').isVisible())
  const packed = await stock()
  mkdirSync('evidence', { recursive: true })
  await page.screenshot({ path: 'evidence/stacks.jpg', quality: 92 })
  await page.reload()
  await open()
  assert.deepEqual(await stock(), packed)
  await click('Close inventory')
  await click('Start raid')
  await page.locator('.hud[data-mag="7"]').waitFor()
  await page.keyboard.press('i')
  assert.equal(await item('pack', 'ammo').locator('b').textContent(), '×6')
  await page.keyboard.press('i')
  await page.mouse.click(770, 200)
  await page.locator('.hud[data-mag="6"]').waitFor()
  await page.keyboard.press('r')
  await page.keyboard.press('i')
  await page.locator('.locker').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.hud[data-mag="7"]').waitFor()
  assert.match(await page.locator('.rounds').innerText(), /07 \/ 05/)
  await page.reload()
  await open()
  const remaining = await stock()
  assert.deepEqual(
    remaining.items,
    packed.items.filter((p) => p.area === stash),
  )
  await click('Pack from stash')
  const prepared = await stock()
  assert.deepEqual(
    prepared.items.map((p) => [p.id, p.qty]).sort(),
    remaining.items.map((p) => [p.id, p.qty]).sort(),
  )
  assert.equal(await item('pack', 'ammo').locator('b').textContent(), '×99')
  await click('Close inventory')
  await click('Start raid')
  await page.locator('.hud[data-mag="7"]').waitFor()
  assert.match(await page.locator('.rounds').innerText(), /07 \/ 92/)
  assert.deepEqual(errors, [])
  console.log(
    'OK · v2, stack caps, partial transfers, incompatible items, paused reload and repacking after abandonment',
  )
} finally {
  await browser.close()
}
