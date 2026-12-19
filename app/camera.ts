import type { OrthographicCamera } from 'three'
import { point } from './world.ts'

// A common diagonal bearing keeps WASD, the map and positional audio aligned.
const originalPitch = Math.atan2(21.9, 18 * Math.SQRT2)
const boom = Math.hypot(18, 21.9, 18)
const pivot = 0.8
export const cursorHeight = 1.24
export const originalSlope = 18 / 21.9
export const views = [
  { name: 'Isometric', pitch: originalPitch, half: 8.45 },
  { name: 'Tactical', pitch: (74 * Math.PI) / 180, half: 9.9 },
  { name: 'Low angle', pitch: (28 * Math.PI) / 180, half: 7.05 },
  { name: 'Close follow', pitch: (55 * Math.PI) / 180, half: 5.25 },
]

export class RaidCamera {
  index = 0
  pitch = views[0].pitch
  half = views[0].half
  pull = 0
  private from = views[0]
  private elapsed = 1
  get name() {
    return views[this.index].name
  }
  get slope() {
    return Math.SQRT1_2 / Math.tan(this.pitch)
  }

  cycle() {
    this.from = { name: this.name, pitch: this.pitch, half: this.half }
    this.index = (this.index + 1) % views.length
    this.elapsed = 0
  }
  advance(dt: number, aiming: boolean) {
    this.elapsed = Math.min(1, this.elapsed + dt / 0.38)
    const t = this.elapsed * this.elapsed * (3 - 2 * this.elapsed)
    const to = views[this.index]
    this.pitch = this.from.pitch + (to.pitch - this.from.pitch) * t
    this.half = this.from.half + (to.half - this.from.half) * t
    this.pull += ((aiming ? 0.16 : 0) - this.pull) * (1 - Math.exp(-9 * dt))
  }
  halfHeight(aspect: number, zoomed = true) {
    // Even the tightest frame has room for the full 4.2-unit pan plus the avatar.
    return this.half * Math.max(1, 1.35 / aspect) * (zoomed ? 1 + this.pull : 1)
  }
  apply(cam: OrthographicCamera, cx: number, cz: number, aspect: number) {
    const half = this.halfHeight(aspect)
    const side = Math.cos(this.pitch) * boom * Math.SQRT1_2
    cam.position.set(cx + side, pivot + Math.sin(this.pitch) * boom, cz + side)
    cam.lookAt(cx, pivot, cz)
    if (cam.top !== half || cam.right !== half * aspect) {
      Object.assign(cam, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
      cam.updateProjectionMatrix()
    }
    cam.updateMatrixWorld()
  }
  // Inverse orthographic projection, relative to the camera pivot in the ground plane.
  offset(x: number, y: number, width: number, height: number, zoomed = true) {
    const units = (2 * this.halfHeight(width / height, zoomed)) / height
    const right = (x - width / 2) * units * Math.SQRT1_2
    const forward =
      ((y - height / 2) * units * Math.SQRT1_2) / Math.sin(this.pitch) +
      (cursorHeight - pivot) * this.slope
    return point(forward + right, forward - right)
  }
}
