import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const cached =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'
const executablePath =
  process.env.CHROMIUM_PATH || [cached, '/usr/bin/chromium'].find((p) => existsSync(p))
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const compare = process.argv.includes('--compare')
const names = ['Isometric', 'Tactical', 'Low angle', 'Close follow']
mkdirSync('evidence', { recursive: true })
async function check(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: Number(process.env.TEST_SCALE || 1),
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const time = new Date('2026-01-03T11:00:00')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(+time + 1000))
  async function tick(n) {
    for (let i = 0; i < n; i++) await page.clock.fastForward(90)
  }
  await page.goto('http://127.0.0.1:3127/')
  const button = page.getByRole('button', { name: 'Start raid' })
  await button.waitFor({ timeout: 60000 })
  await button.evaluate((b) => b.click())
  await tick(2)
  const state = () =>
    page.evaluate(() => {
      const hud = document.querySelector('.hud')
      const cross = document.querySelector('.crosshair').getBoundingClientRect()
      return {
        ...hud.dataset,
        label: hud.querySelector('.viewName').textContent,
        cx: cross.x + cross.width / 2,
        cy: cross.y + cross.height / 2,
      }
    })
  function verify(s, x, y) {
    const pixels = height / (2 * s.frame),
      px = +s.playerX,
      py = +s.playerY
    // Conservative projected envelope around the avatar at 0.85 above the ground.
    assert.ok(
      Math.min(px, width - px) > pixels && Math.min(py, height - py) > pixels * 1.6,
      JSON.stringify(s),
    )
    assert.ok(Math.hypot(x - s.cx, y - s.cy) < 0.05)
    const right = (x - px) / pixels
    const down = ((y - py) / pixels + 0.39 * Math.cos(s.pitch)) / Math.sin(s.pitch)
    const yaw = Math.atan2(down + right, down - right)
    assert.ok(Math.abs(yaw - s.yaw) < 1e-5)
    assert.ok(Math.abs(Math.hypot(right, down) - s.distance) < 0.006)
  }
  const mx = width / 2,
    my = Math.floor(height * 0.25)
  for (const [i, name] of names.entries()) {
    await page.mouse.move(mx, my)
    await tick(1)
    const start = await state()
    assert.equal(start.camera, name)
    assert.equal(start.label, 'V' + name)
    assert.ok(+start.pan < 0.02)
    verify(start, mx, my)
    if (width === 1366)
      await page.screenshot({
        path: 'evidence/' + (compare ? 'view' : 'camera') + '-' + i + '.png',
      })
    if (!compare) {
      await page.keyboard.down('d')
      await tick(1)
      await page.keyboard.up('d')
      const walking = await state()
      assert.ok(+walking.x > +start.x && +walking.z < +start.z)
      await page.keyboard.down('a')
      await tick(1)
      await page.keyboard.up('a')
      await page.mouse.down({ button: 'right' })
      await tick(1)
      const first = await state()
      assert.ok(+first.frame > +start.frame && +first.frame < start.frame * 1.15)
      for (const [x, y] of [
        [1, 1],
        [width - 2, 1],
        [width - 2, height - 2],
        [1, height - 2],
        [width / 2, 1],
        [width / 2, height - 2],
      ]) {
        await page.mouse.move(x, y)
        await tick(4)
        const s = await state()
        verify(s, x, y)
        assert.ok(+s.frame > 1.15 * start.frame && +s.pan > 1.4)
      }
      await page.mouse.up({ button: 'right' })
      await tick(1)
      const back = await state()
      assert.ok(+back.frame > +start.frame && +back.frame < start.frame * 1.15)
      await tick(7)
      const end = await state()
      assert.ok(+end.pan < 0.02 && Math.abs(end.frame - start.frame) < 0.01)
    }
    await page.keyboard.down('v')
    await tick(1)
    const midway = await state()
    assert.notEqual(midway.pitch, start.pitch)
    if (!compare) verify(midway, width / 2, height - 2)
    await page.keyboard.down('v')
    await tick(4)
    await page.keyboard.up('v')
    const next = await state()
    assert.equal(next.camera, names[(i + 1) % names.length])
    assert.notEqual(midway.pitch, next.pitch)
    console.log(width, height, name, 'OK')
  }
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  await check(1366, 768)
  if (!compare) {
    await check(640, 900)
    await check(1920, 720)
  }
} finally {
  await browser.close()
}
