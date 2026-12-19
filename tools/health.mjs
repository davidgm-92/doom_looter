import assert from 'node:assert/strict'
import { actor, Raid } from '../app/raid.ts'
import { point, seeded } from '../app/world.ts'
import { migrate, total, moveItem, at, settle } from '../app/inventory.ts'
import { intersect, aimSurface } from '../app/hit.ts'
import { bleed, wound, treat, mobility, protection, zones } from '../app/health.ts'
const fresh = () => new Raid(migrate(), () => {}, undefined, undefined, seeded(71))
const dummy = () => actor(point(0, 0))
const a = dummy()
const targets = {
  head: [0, 1.71],
  torso: [0, 1.22],
  dominant: [-0.31, 1.2],
  offhand: [0.31, 1.2],
  leftLeg: [0.12, 0.4],
  rightLeg: [-0.12, 0.4],
}
for (const zone of zones) {
  const [x, y] = targets[zone]
  const hit = intersect({ x, y, z: 2 }, { x, y, z: -2 }, [a])
  assert.equal(hit.hit?.zone, zone)
  const r = fresh()
  const e = r.enemies[0]
  Object.assign(e, { x: 2, z: 2, yaw: -Math.PI * 0.75 })
  r.enemies = [e]
  // Use the isometric projection of the intended front surface.
  const front = zone === 'head' ? 0.18 : zone === 'torso' ? 0.16 : y < 1 ? 0.145 : 0.26
  const shift = ((y - 1.24) * 18) / 21.9
  const cursor = point(
    2 - (x + front) * Math.SQRT1_2 - shift,
    2 + (x - front) * Math.SQRT1_2 - shift,
  )
  const projected = aimSurface(cursor, [e])
  assert.ok(projected.y > 0)
  r.attack(false, cursor)
  assert.ok(e.body[zone].vitality < 100, zone + ' in raid')
}
assert.equal(intersect({ x: -2, y: 1.2, z: 0 }, { x: 2, y: 1.2, z: 0 }, [a]).hit.zone, 'dominant')
a.yaw = Math.PI
assert.equal(intersect({ x: -2, y: 1.2, z: 0 }, { x: 2, y: 1.2, z: 0 }, [a]).hit.zone, 'offhand')
a.crouch = 1
assert.equal(intersect({ x: 0, y: 1.71, z: 2 }, { x: 0, y: 1.71, z: -2 }, [a]).hit, undefined)
const far = actor(point(0, 3))
assert.equal(intersect({ x: 0, y: 1.2, z: -1 }, { x: 0, y: 1.2, z: 4 }, [far, a]).hit.actor, a)
assert.equal(
  intersect({ x: -7, y: 1.7, z: -5 }, { x: -7, y: 1.7, z: 5 }, [actor(point(-7, 4))]).hit,
  undefined,
)
const guard = actor(point(-4, 7))
for (const y of [0.4, 1.25, 1.7]) {
  const result = intersect({ x: -3.88, y, z: 5 }, { x: -3.88, y, z: 8 }, [guard])
  assert.equal(result.hit?.zone, y === 0.4 ? undefined : y === 1.25 ? 'torso' : 'head')
  if (y === 0.4) assert.ok(result.end.z < 6)
}
assert.equal(
  intersect({ x: -4, y: 1.25, z: 5 }, { x: -4, y: 1.25, z: 8 }, [guard], true, true).hit,
  undefined,
)

const s = migrate()
const protectedActor = dummy()
assert.equal(protection(s, 'head'), 20)
assert.equal(
  wound(protectedActor, 'head', 32, 20, () => 0.19),
  false,
)
assert.deepEqual(protectedActor, dummy())
assert.ok(wound(protectedActor, 'head', 32, 20, () => 0.2))
assert.equal(protectedActor.hp, 0)
const better = moveItem(s, s.items.find((p) => p.kind === 'helm').id, at('worn'), 'Helmet')
assert.equal(
  wound(dummy(), 'head', 32, protection(better, 'head'), () => 0.2),
  false,
)
const cloth = moveItem(s, s.items.find((p) => p.kind === 'coat').id, at('worn'), 'Vest')
for (const [gear, damage] of [
  [s, 24],
  [cloth, 16],
  [null, 32],
]) {
  const patient = dummy()
  wound(patient, 'torso', 32, gear ? protection(gear, 'torso') : 0)
  assert.equal(patient.hp, 100 - damage)
}
const g = fresh()
g.enemies = []
g.held = true
g.aim = 1
const spread = g.spread
wound(g.hero, 'offhand', 32)
assert.equal(g.spread, spread)
assert.equal(mobility(g.hero), 1)
wound(g.hero, 'dominant', 32)
assert.ok(g.spread > spread + 50)
g.held = false
g.keys.add('KeyW')
for (const [z, speed] of [
  ['leftLeg', 2.8],
  ['rightLeg', 1.96],
]) {
  wound(g.hero, z, 32)
  g.tick(0.05)
  assert.ok(Math.abs(g.hero.speed - speed) < 1e-6)
}
const patient = dummy()
const medicine = migrate()
assert.equal(treat(patient, medicine, 'head', 'bandage'), false)
assert.equal(treat(patient, medicine, 'torso', 'meds'), false)
wound(patient, 'leftLeg', 32)
const blood = patient.hp
bleed(patient, 2)
assert.equal(patient.hp, blood - 3)
assert.equal(patient.body.leftLeg.vitality, 65)
assert.equal(treat(patient, medicine, 'leftLeg', 'meds'), false)
assert.equal(treat(patient, medicine, 'leftLeg', 'bandage'), true)
assert.equal(treat(patient, medicine, 'leftLeg', 'bandage'), false)
bleed(patient, 3)
assert.equal(patient.body.leftLeg.vitality, 65)
assert.equal(treat(patient, medicine, 'leftLeg', 'meds'), true)
assert.equal(patient.body.leftLeg.vitality, 80)
assert.equal(patient.hp, blood - 3)
assert.equal(treat(patient, medicine, 'leftLeg', 'meds'), false)
assert.equal(total(medicine, 'meds'), 1)
assert.equal(total(medicine, 'bandage'), 2)
const zero = dummy()
wound(zero, 'rightLeg', 98)
bleed(zero, 2)
assert.equal(zero.body.rightLeg.vitality, 0)
assert.ok(zero.hp > 0)
for (const item of ['meds', 'bandage']) assert.equal(treat(zero, medicine, 'rightLeg', item), false)
wound(zero, 'offhand', 32)
assert.equal(treat(zero, settle(medicine, false), 'offhand', 'bandage'), false)
assert.ok(zero.body.offhand.bleeding)
assert.equal(total(medicine, 'meds'), 1)
assert.equal(total(medicine, 'bandage'), 2)
const fatal = fresh()
fatal.hero.hp = 20
wound(fatal.hero, 'dominant', 32)
fatal.tick(4)
assert.equal(fatal.hero.hp, 0)
assert.ok(fatal.done)
const npc = fresh()
const target = npc.enemies[0]
npc.enemies = [target]
target.hp = 2
target.body.torso.bleeding = true
npc.tick(1.5)
npc.tick(0.5)
assert.equal(npc.kills, 1)
assert.equal(npc.loot.filter((p) => p.corpse).length, 1)
const paused = fresh()
paused.press('KeyH')
paused.tick(2)
assert.equal(paused.time, 0)
assert.equal(paused.panel, 'health')
console.log(
  'OK · Six zones, cover, orientation, armour, blood, treatment, irreversible injuries and death',
)

// Exercise the hostile attack path. The endpoint varies continuously, with no zone input.
for (const zone of zones) {
  const raid = fresh()
  const e = raid.enemies[0]
  Object.assign(e, { x: 0, z: 3, yaw: Math.PI, seen: true, cd: 0 })
  raid.enemies = [e]
  raid.hero.yaw = 0
  const [x, y] = targets[zone]
  const lateral = 0.26 / (0.87 - 0.043 * 3)
  const vertical = ((y - 1.14) / 0.92 + 1) / 2
  const stream = [0.5, (1 - x / lateral) / 2, vertical, vertical, 0.95]
  raid.random = () => stream.shift()
  raid.tick(0.01)
  assert.ok(raid.hero.body[zone].vitality < 100, 'Incoming ' + zone)
  assert.equal(raid.done, zone === 'head')
  assert.equal(raid.traces.length, 1)
  assert.ok(raid.traces[0].hostile)
}
console.log('OK · All incoming surfaces through Raid.tick')
