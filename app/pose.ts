import type { Actor } from './raid'

// Both limb meshes were authored down local Y, with the pivot at the upper joint.
export const link = 0.39
export const ankleHeight = 0.14
export const hipHeight = 0.875
export const viewHalfHeight = (aspect: number) => Math.max(7.65, 10.3 / aspect)

export function posture(a: Actor) {
  const run = a.rise ? 0 : Math.min(1, Math.max(0, (a.speed - 4) / 2.8))
  const motion = a.rise ? 0 : Math.min(1, a.speed / 1.6)
  const sine = Math.sin(a.walk) * motion
  const lift = Math.cos(a.walk) * motion
  const squat = a.crouch * (1 - a.rise)
  const fall = a.fall * a.fall * (3 - 2 * a.fall)
  const hipY =
    hipHeight -
    squat * 0.32 -
    motion * (0.04 + run * 0.04) +
    Math.abs(lift) * 0.028 +
    0.85 * a.rise -
    0.57 * fall
  const hipZ = -squat * 0.138
  const lean = squat * 0.29 + run * 0.19 + 0.036 * motion + 0.48 * a.rise - 1.61 * fall
  return { run, motion, sine, lift, squat, hipY, hipZ, lean, fall }
}

export function legPose(a: Actor, pose: ReturnType<typeof posture>, side: number) {
  const { sine, lift, squat, hipY, hipZ, run, fall } = pose
  const forward = a.dx * Math.sin(a.yaw) + a.dz * Math.cos(a.yaw)
  const lateral = a.dx * Math.cos(a.yaw) - a.dz * Math.sin(a.yaw)
  const stride = side * sine * (0.215 + 0.095 * run - 0.075 * squat)
  const x = side * 0.132
  const ankleX = x + side * (0.039 * squat + 0.16 * fall + 0.09 * a.rise) + stride * lateral * 0.44
  const ankleY =
    ankleHeight +
    Math.max(0, lift * side) * (0.105 + 0.105 * run - 0.046 * squat) +
    a.rise * (1.21 + side * 0.054)
  const ankleZ =
    side * 0.039 + stride * forward + a.rise * (side * 0.24 - 0.09) + fall * (0.65 + side * 0.04)
  const dx = ankleX - x,
    dy = ankleY - hipY,
    dz = ankleZ - hipZ
  const reach = Math.hypot(dx, dy, dz)
  // Place the knee on the intersection of two equal length links. Bend toward the toes.
  const bend = Math.sqrt(Math.max(0, link * link - (reach * reach) / 4)) / Math.hypot(dy, dz)
  return {
    x,
    ankleX,
    ankleY,
    ankleZ,
    kneeX: x + dx / 2,
    kneeY: hipY + dy / 2 + dz * bend,
    kneeZ: hipZ + dz / 2 - dy * bend,
  }
}
