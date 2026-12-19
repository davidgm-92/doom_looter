// Node 24, run with --experimental-transform-types.
import { migrate, total, moveItem, at } from '../app/inventory.ts'
import assert from 'node:assert/strict'
import { Raid, dist, point, sees, hears, sampleReticle, hitChance, pace } from '../app/raid.ts'
import { legPose, posture, link, ankleHeight } from '../app/pose.ts'
import { exits, line, route, boxes, seeded, walkable } from '../app/world.ts'
import { OrthographicCamera, Vector3 } from 'three'
import { views, cursorHeight } from '../app/camera.ts'
import { aimSurface } from '../app/hit.ts'

const fresh = () => new Raid(migrate(), () => {}, undefined, undefined, seeded(71))
const patrol = fresh()
const turns = new Set()
for (let i = 0; i < 1200; i++) {
  patrol.tick(0.05)
  for (const e of patrol.enemies) if (e.back) turns.add(e)
}
assert.equal(patrol.enemies.length, 15)
assert.equal(turns.size, 15)
assert.ok(patrol.enemies.every((e) => e.mode === 'patrol'))
assert.equal(line(point(-7, -5), point(-7, 4)), false)
assert.equal(line(point(0, 0), point(0, 3)), true)

const game = fresh()
const enemy = game.enemies[0]
Object.assign(enemy, point(0, 6.5), { yaw: 0 })
assert.equal(sees(enemy, game.hero), false)
enemy.yaw = Math.PI
assert.equal(sees(enemy, game.hero), true)
const before = dist(enemy, game.hero)
game.tick(0.05)
assert.ok(enemy.seen && dist(enemy, game.hero) < before)
game.hero.yaw = 0
Object.assign(enemy, point(0, 1))
game.press('KeyF')
assert.equal(enemy.hp, 28)
assert.equal(game.mag, 7)
game.held = true
for (let i = 0; i < 20; i++) game.tick(0.05)
game.attack()
assert.equal(game.mag, 6)
assert.equal(game.kills, 1)
assert.ok(game.near)
game.press('KeyE')
game.press('KeyE')
const corpse = game.near.area
assert.equal(game.panel, corpse)
assert.equal(total(game.store, 'parts', corpse), 2)
const parts = game.store.items.find((p) => p.area === corpse && p.kind === 'parts')
game.store = moveItem(game.store, parts.id, at('pack', 0, 2))
assert.equal(total(game.store, 'parts'), 2)
assert.equal(total(game.store, 'guns', corpse), 1)
const evac = fresh()
Object.assign(evac.hero, exits[0])
for (let i = 0; i < 20; i++) evac.tick(0.05)
assert.ok(evac.progress > 0 && !evac.done)
Object.assign(evac.hero, point(0, 0))
evac.tick(0.05)
assert.equal(evac.progress, 0)
console.log(
  'OK · Patrullas, cobertura, sigilo, persecución, cuchillo, disparo, botín y salida interrumpida.',
)

for (const dt of [1 / 60, 1 / 144, 0.09, 0.047]) {
  const g = fresh()
  g.enemies = [] // Isolate timing from lethal attacks.
  for (let n = 0; n < 3; n++) {
    g.attack()
    assert.equal(g.mag, 6)
    g.press('KeyR')
    assert.ok(g.reload > 0)
    for (let i = 0; i < Math.ceil(1.3 / dt); i++) g.tick(dt)
    assert.equal(g.reload, 0)
    assert.equal(g.mag, 7)
    assert.equal(g.reserve, 6 - n)
    g.press('KeyF')
    assert.ok(g.hero.slash > 0)
    for (let i = 0; i < Math.ceil(0.6 / dt); i++) g.tick(dt)
  }
}
const fence = fresh()
Object.assign(fence.hero, point(-4, 5))
const guard = fence.enemies[0]
Object.assign(guard, point(-4, 7), { yaw: Math.PI })
assert.ok(line(fence.hero, guard))
fence.held = true
fence.aim = 1
fence.aimAt(point(0, 2))
fence.attack()
assert.equal(guard.hp, 32)
fence.keys.add('KeyS')
fence.keys.add('KeyA')
for (let i = 0; i < 15; i++) fence.tick(0.05)
assert.ok(fence.hero.z < 6)
assert.ok(fence.traces.some((t) => t.hostile) || guard.cd > 0)
const aim = fresh()
aim.aimAt(point(0, 2))
const hip = aim.deviation
aim.held = true
aim.aim = 1
const close = aim.deviation
assert.ok(hip > 30 * close)
for (const range of [3, 5, 8, 11, 15]) {
  const previous = aim.deviation
  aim.aimAt(point(range, 0), 1)
  assert.ok(aim.deviation > previous)
  assert.ok(aim.look.x <= 4.2)
}
aim.held = false
aim.aimAt(point(15, 0), 1)
assert.ok(aim.look.x < 0.01)
console.log('OK · Recargas consecutivas, ataque posterior, valla baja, dispersión y cámara.')

// Vision is directional. Sound is omnidirectional but occluded and event-based.
const sensor = fresh().enemies[0]
Object.assign(sensor, point(0, 0), { yaw: 0 })
assert.ok(sees(sensor, point(0, 6)))
assert.ok(!sees(sensor, point(6, 0)))
assert.ok(!sees(sensor, point(0, -2)))
assert.ok(!sees(sensor, point(0, 11)))
assert.ok(hears(sensor, point(0, -3), 8.5))
assert.ok(!hears(sensor, point(0, -3), 2.1))
for (const [x, a, b] of [
  [-7, -5, 4],
  [1, -9, -2],
]) {
  Object.assign(sensor, point(x, a))
  assert.ok(!sees(sensor, point(x, b)))
  assert.ok(!hears(sensor, point(x, b), 10))
  assert.ok(hears(sensor, point(x, b), 22))
}
for (const quiet of [true, false]) {
  const walk = fresh()
  const e = walk.enemies[0]
  Object.assign(e, point(0, 5), { yaw: 0, end: point(0, 9) })
  walk.keys.add('KeyS')
  walk.keys.add('KeyA')
  if (quiet) walk.press('KeyC')
  for (let i = 0; i < 4; i++) walk.tick(0.05)
  assert.equal(e.mode, quiet ? 'patrol' : 'investigate')
}
const memory = fresh()
const scout = memory.enemies[0]
memory.enemies = [scout]
Object.assign(scout, point(0, 7), { yaw: Math.PI })
memory.tick(0.05)
assert.ok(scout.seen)
Object.assign(memory.hero, point(31, -35))
const modes = new Set()
let inspected = false
for (let i = 0; i < 420; i++) {
  memory.tick(0.05)
  modes.add(scout.mode)
  assert.deepEqual(scout.last, point(0, 0))
  if (scout.mode === 'search' && dist(scout, scout.last) > 1.5) inspected = true
}
assert.deepEqual([...modes], ['investigate', 'search', 'patrol'])
assert.ok(inspected)
const detour = fresh()
const agent = detour.enemies[0]
detour.enemies = [agent]
Object.assign(agent, point(-7, -5), { mode: 'investigate', remaining: 17, last: point(-7, 4) })
Object.assign(detour.hero, point(30, 40))
for (let i = 0; i < 300 && agent.mode === 'investigate'; i++) {
  detour.tick(0.05)
  assert.ok(walkable(agent))
}
assert.equal(agent.mode, 'search')
assert.ok(dist(agent, agent.last) < 0.3)

for (const p of boxes) {
  assert.ok(boxes.every((b) => b === p || dist(p, b) > 45))
  assert.ok(route(point(0, 0), point(p.x, p.z + 1)).length)
}
for (const p of exits) {
  const g = fresh()
  assert.ok(route(g.hero, p).length)
  Object.assign(g.hero, p)
  assert.equal(g.exit, p)
  for (let i = 0; i < 61; i++) g.tick(0.05)
  assert.ok(g.done && g.hero.hp > 0)
}
console.log(
  'OK · Campo visual, oclusión, pasos, memoria, búsqueda, rodeo de casa, cajas y tres salidas.',
)

// Project the actual firing ray back onto the screen, even for rays stopped by cover.
const rng = seeded(88)
const shot = fresh()
shot.enemies = []
let checked = 0
const rig = shot.camera
const camera = new OrthographicCamera(-12, 12, 8, -8, 0.1, 95)
const v = new Vector3()
const closeEnough = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b)
for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [900, 900],
  [640, 900],
  [1920, 720],
]) {
  const ratio = width / height
  for (const view of views) {
    assert.equal(rig.name, view.name)
    for (let n = 0; n < 1000; n++) {
      // Include mid-transition frames and both directions of the zoom.
      if (n === 975) shot.press('KeyV')
      const mx = width * rng(),
        my = height * rng()
      shot.held = n % 100 < 50
      shot.aim = rng()
      shot.recoil = rng() * 0.3
      rig.advance(1 / 60, shot.held)
      const offset = (x, y) => rig.offset(x, y, width, height)
      shot.aimAt(offset(mx, my), 1 / 60, rig.offset(mx, my, width, height, false))
      rig.apply(camera, shot.look.x, shot.look.z, ratio)
      const radius = shot.spread
      const jitter = sampleReticle(radius, rng)
      const target = offset(mx + jitter.x, my + jitter.z)
      v.set(target.x + shot.look.x, cursorHeight, target.z + shot.look.z).project(camera)
      closeEnough(((v.x + 1) * width) / 2, mx + jitter.x)
      closeEnough(((1 - v.y) * height) / 2, my + jitter.z)
      shot.cooldown = 0
      shot.weapon.loaded = 1
      shot.attack(false, target)
      const { b } = shot.traces.pop()
      const t = Math.hypot(target.x + shot.look.x, target.z + shot.look.z) / Math.hypot(b.x, b.z)
      v.set(b.x * t, cursorHeight, b.z * t).project(camera)
      assert.ok(Math.hypot(((v.x + 1) * width) / 2 - mx, ((1 - v.y) * height) / 2 - my) < radius)
      // Project an actual actor's head, pick its surface and project back onto the same pixel.
      v.set(0, 1.715, 0).project(camera)
      const hx = ((v.x + 1) * width) / 2,
        hy = ((1 - v.y) * height) / 2
      const p = offset(hx, hy)
      const hit = aimSurface(point(p.x + shot.look.x, p.z + shot.look.z), [shot.hero], rig.slope)
      assert.ok(hit.y > 1.7)
      v.set(hit.x, hit.y, hit.z).project(camera)
      closeEnough(((v.x + 1) * width) / 2, hx)
      closeEnough(((1 - v.y) * height) / 2, hy)
      checked++
    }
    closeEnough(rig.pitch, views[rig.index].pitch)
  }
}
// End-to-end picking with the same pixel input as the browser.
for (const [i, view] of views.entries()) {
  const raid = fresh()
  const enemy = raid.enemies[0]
  Object.assign(enemy, { x: 2, z: 2, yaw: -0.75 * Math.PI })
  raid.enemies = [enemy]
  for (let n = 0; n < i; n++) raid.press('KeyV')
  raid.camera.advance(1, true)
  raid.look = point(1.25, -0.4)
  raid.camera.apply(camera, raid.look.x, raid.look.z, 16 / 9)
  v.set(enemy.x, 1.715, enemy.z).project(camera)
  const underCursor = raid.camera.offset((1 + v.x) * 640, (1 - v.y) * 360, 1280, 720)
  raid.aimAt(underCursor)
  raid.attack(false, underCursor)
  assert.equal(enemy.body.head.vitality, 0, view.name)
}
assert.equal(rig.index, 0)
shot.mapOpen = true
shot.press('KeyV')
shot.mapOpen = false
shot.panel = 'pack'
shot.press('KeyV')
shot.panel = null
assert.equal(rig.index, 0)
rig.cycle()
rig.advance(0.1, true)
const pitch = rig.pitch
rig.cycle()
rig.advance(0, true)
assert.equal(rig.pitch, pitch)
rig.advance(1, false)
closeEnough(rig.pitch, views[2].pitch)
console.log('OK ·', checked, 'trayectorias proyectadas dentro de la retícula.')

const mover = fresh()
const sounds = []
mover.step = (source, gait) => {
  if (source === mover.hero) sounds.push(gait)
}
mover.keys.add('KeyD')
mover.press('KeyC')
for (let i = 0; i < 8; i++) mover.tick(0.05)
assert.equal(mover.gait, 'crouch')
assert.ok(mover.hero.crouch > 0.98)
assert.ok(Math.abs(mover.hero.speed - 1.9) < 1e-6)
mover.keys.add('ShiftRight')
for (let i = 0; i < 6; i++) mover.tick(0.05)
assert.equal(mover.gait, 'sprint')
assert.ok(mover.hero.crouch < 0.02)
assert.ok(Math.abs(mover.hero.speed - 6.8) < 1e-6)
assert.deepEqual([...new Set(sounds)], ['crouch', 'sprint'])
mover.keys.delete('ShiftRight')
mover.tick(0.05)
assert.equal(mover.gait, 'crouch')
mover.press('KeyC')
mover.tick(0.05)
assert.equal(mover.gait, 'walk')
assert.ok(Math.abs(mover.hero.speed - 4) < 1e-6)
mover.keys.clear()
mover.tick(0.05)
assert.equal(mover.hero.speed, 0)

// A held sprint key cannot give the dodge bonus while pushing into cover.
Object.assign(mover.hero, point(-4, 5.6))
mover.keys = new Set(['KeyS', 'KeyA', 'ShiftLeft'])
mover.tick(0.09)
assert.equal(mover.hero.speed, 0)
assert.equal(mover.sprinting, false)
assert.equal(hears(point(0, 0), point(10, -10), pace.walk.noise), false)
assert.equal(hears(point(0, 0), point(10, -10), pace.sprint.noise), true)
for (const d of [0.1, 1.9, 3, 5.8]) {
  const probabilities = [0, 1.9, 4, 6.8].map((v) => hitChance(d, v))
  assert.ok(probabilities[0] < 1 && probabilities[3] > 0)
  for (let i = 1; i < 4; i++) assert.ok(probabilities[i] < probabilities[i - 1])
  console.log(
    d,
    probabilities.map((p) => Math.round(p * 100)),
  )
}

for (const speed of [0, 1.9, 4, 6.8]) {
  for (const crouch of [0, 0.5, 1]) {
    for (let i = 0; i < 100; i++) {
      const a = { ...mover.hero, dx: 1, dz: 0, speed, crouch, yaw: i * 0.33, walk: i * 0.17 }
      const pose = posture(a)
      const legs = [-1, 1].map((side) => legPose(a, pose, side))
      for (const l of legs) {
        assert.ok(
          Math.abs(Math.hypot(l.x - l.kneeX, pose.hipY - l.kneeY, pose.hipZ - l.kneeZ) - link) <
            1e-5,
        )
        assert.ok(
          Math.abs(Math.hypot(l.ankleX - l.kneeX, l.ankleY - l.kneeY, l.ankleZ - l.kneeZ) - link) <
            1e-5,
        )
      }
      assert.equal(Math.min(...legs.map((l) => l.ankleY)), ankleHeight)
    }
  }
}
console.log('OK · postura, articulaciones, esprint, ruido y precisión según la velocidad real.')
