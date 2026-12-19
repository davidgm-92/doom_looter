import { coverEntry, dist, line, point, type Point } from './world.ts'
type Observer = Point & { yaw: number }
const radius = 15,
  halfAngle = (70 * Math.PI) / 180
export function visible(a: Observer, p: Point, ignore?: Point) {
  const d = dist(a, p)
  if (d > radius) return false
  const front = (p.x - a.x) * Math.sin(a.yaw) + (p.z - a.z) * Math.cos(a.yaw)
  return front >= d * Math.cos(halfAngle) && line(a, p, 0, ignore)
}
// The fog polygon is sampled, but entity visibility always uses an exact sight segment.
export function sightFan(a: Observer) {
  const start = { x: a.x, y: 1.24, z: a.z }
  const fan = [point(a.x, a.z)]
  for (let i = 0; i <= 180; i++) {
    const theta = a.yaw + halfAngle * (i / 90 - 1)
    const dx = Math.sin(theta) * radius,
      dz = Math.cos(theta) * radius
    const t = Math.min(1, coverEntry(start, { x: a.x + dx, y: start.y, z: a.z + dz }))
    fan.push(point(a.x + t * dx, a.z + t * dz))
  }
  return fan
}
