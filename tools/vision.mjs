import assert from 'node:assert/strict'
import { migrate } from '../app/inventory.ts'
import { Raid, actor, point } from '../app/raid.ts'
import { visible, sightFan } from '../app/vision.ts'
import { shelters, caches, walkable, line, insideShelter, route } from '../app/world.ts'
const a = actor(point(0, 0))
assert.ok(visible(a, point(0, 3)))
assert.ok(!visible(a, point(0, -2)))
assert.ok(!visible(a, point(4, 0)))
assert.ok(!visible(a, point(0, 16)))
a.yaw = Math.PI
assert.ok(!visible(a, point(0, 3)))
a.yaw = -Math.PI * 0.75
assert.ok(!visible(a, point(-3, -3)))
const fan = sightFan(a)
assert.ok(Math.abs(fan[91].z + 1.59) < 0.001)
for (const [i, p] of shelters.entries()) {
  const { x, z } = p
  const door = point(x, z + 3.5)
  const viewer = actor(door)
  viewer.yaw = Math.PI
  assert.ok(route(point(0, 0), door).length)
  assert.ok(line(door, p, 0.3))
  assert.ok(visible(viewer, p))
  for (const offset of [2.15, -2.15]) {
    const inner = point(x + offset, z + 1)
    const outer = actor(point(x + offset, z + 3.5))
    outer.yaw = Math.PI
    assert.ok(visible(outer, inner))
    assert.ok(!line(inner, outer, 0.3))
    assert.ok(!walkable(point(x + offset, z + 2.5)))
  }
  const wall = actor(point(x, z - 3.5))
  assert.ok(!visible(wall, p))
  assert.ok(!line(wall, p, 0.3))
  assert.ok(visible(actor(p), point(x, z + 4)))
  const g = new Raid(migrate(), () => {})
  const loot = g.loot.find((l) => l.source === caches[i])
  assert.ok(loot && insideShelter(loot, p))
  assert.ok(!g.empty(loot.area))
  Object.assign(g.hero, wall)
  assert.ok(!g.seesLoot(loot))
  Object.assign(g.hero, door, { yaw: Math.PI })
  g.enemies = []
  g.keys = new Set(['KeyW', 'KeyD'])
  for (let n = 0; n < 17; n++) g.tick(0.05)
  assert.ok(insideShelter(g.hero, p))
  g.aimAt(point(loot.x - g.hero.x, loot.z - g.hero.z))
  assert.ok(g.seesLoot(loot))
  assert.equal(g.near, loot)
  g.press('KeyE')
  assert.equal(g.panel, loot.area)
  g.panel = null
  g.hero.yaw += Math.PI
  assert.equal(g.near, undefined)
  assert.ok(!g.seesLoot(loot))
  g.keys = new Set(['KeyS', 'KeyA'])
  for (let n = 0; n < 17; n++) g.tick(0.05)
  assert.ok(!insideShelter(g.hero, p))
}
assert.ok(new Raid(migrate(), () => {}).enemies.some((e) => insideShelter(e, shelters[1])))
console.log('OK · Turn, cover, fan, windows, doors, interiors, loot and guard')
