import { cursorHeight, originalSlope } from './camera.ts'
import type { Actor } from './raid.ts'
import type { Zone } from './health.ts'
import { coverEntry, entry, type Position, type Point } from './world.ts'
import { posture } from './pose.ts'

function interpolate(a: Position, b: Position, t: number): Position {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
}
export const origin = (a: Actor): Position => ({ x: a.x, y: posture(a).hipY + 0.365, z: a.z })
// Transform the segment into each actor's local space. The negative X side holds the weapon.
export function intersect<T extends Actor>(
  a: Position,
  b: Position,
  actors: T[],
  cover = true,
  melee = false,
) {
  let t = cover ? coverEntry(a, b, melee) : Infinity
  let hit: { actor: T; zone: Zone } | undefined
  for (const actor of actors) {
    if (actor.hp <= 0) continue
    const { hipY, hipZ, lean } = posture(actor)
    const cos = Math.cos(actor.yaw),
      sin = Math.sin(actor.yaw)
    function local(p: Position) {
      const x = p.x - actor.x,
        z = p.z - actor.z
      return { x: x * cos - z * sin, y: p.y, z: z * cos + x * sin }
    }
    const start = local(a),
      end = local(b)
    function check(zone: Zone, x: number, y: number, z: number, w: number, h: number, d: number) {
      const at = entry(start, end, { x, y, z }, w, h, d)
      if (at < t) {
        t = at
        hit = { actor, zone }
      }
    }
    const shift = Math.sin(lean)
    check('head', 0, hipY + 0.84, hipZ + 0.84 * shift, 0.18, 0.18, 0.18)
    check('torso', 0, hipY + 0.33, hipZ + 0.33 * shift, 0.21, 0.33, 0.16)
    for (const side of [-1, 1]) {
      check(
        side < 0 ? 'dominant' : 'offhand',
        side * 0.31,
        hipY + 0.37,
        hipZ + 0.37 * shift + 0.08,
        0.098,
        0.26,
        0.18,
      )
      const foot = actor.rise * 1.1
      check(
        side < 0 ? 'rightLeg' : 'leftLeg',
        side * 0.123,
        (foot + hipY) / 2,
        hipZ / 2,
        0.112,
        (hipY - foot) / 2,
        0.145,
      )
    }
  }
  return { hit, end: interpolate(a, b, Math.min(1, t)) }
}
// Pick the surface under the current cursor. A second segment from the actor
// resolves intervening bodies and cover independently of camera visibility.
export function aimSurface(p: Point, actors: Actor[], slope = originalSlope) {
  const at = (y: number) => {
    const shift = (y - cursorHeight) * slope
    return { x: p.x + shift, y, z: p.z + shift }
  }
  const pick = intersect(at(4), at(0), actors, false)
  return pick.hit ? pick.end : at(cursorHeight)
}
export function extend(a: Position, b: Position, range: number) {
  const distance = Math.hypot(b.x - a.x, b.z - a.z)
  return interpolate(a, b, range / Math.max(0.001, distance))
}
