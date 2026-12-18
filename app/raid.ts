import {
  type Point,
  point,
  boxes,
  blocked,
  crossing,
  dist,
  limit,
  exits,
  line,
  patrols,
  route,
  walkable,
} from './world.ts'
export { type Point, point, dist } from './world.ts'
export type Stock = {
  guns: number
  knives: number
  ammo: number
  meds: number
  parts: number
  wins: number
}
export const initial: Stock = { guns: 3, knives: 3, ammo: 42, meds: 6, parts: 0, wins: 0 }
export type Kit = Pick<Stock, 'guns' | 'knives' | 'ammo' | 'meds'>
export const pack = (s: Stock): Kit => ({
  guns: +!!s.guns,
  knives: +!!s.knives,
  ammo: Math.min(14, s.ammo),
  meds: Math.min(2, s.meds),
})
export const subtract = (s: Stock, k: Kit) => ({
  ...s,
  guns: s.guns - k.guns,
  knives: s.knives - k.knives,
  ammo: s.ammo - k.ammo,
  meds: s.meds - k.meds,
})
export type Actor = Point & {
  yaw: number
  walk: number
  hp: number
  flash: number
  slash: number
  stride: number
  speed: number
  crouch: number
  rise: number
  fall: number
  dx: number
  dz: number
}
export function actor(p: Point): Actor {
  return {
    ...p,
    yaw: 0,
    walk: 0,
    hp: 100,
    flash: 0,
    slash: 0,
    stride: 0.22,
    speed: 0,
    crouch: 0,
    rise: 0,
    fall: 0,
    dx: 0,
    dz: 0,
  }
}
export const pace = {
  crouch: { speed: 1.9, noise: 2.1, volume: 0.047, stride: 0.98 },
  walk: { speed: 4, noise: 8.5, volume: 0.24, stride: 1.38 },
  sprint: { speed: 6.8, noise: 17, volume: 0.54, stride: 1.52 },
}
export type Gait = keyof typeof pace
export function hitChance(distance: number, speed: number) {
  return Math.max(0.12, 0.87 - 0.043 * distance - 0.073 * Math.min(speed, pace.sprint.speed))
}
type Mode = 'patrol' | 'chase' | 'investigate' | 'search'
const sentry = (x: number, z: number, dx: number, dz: number) => ({
  ...actor(point(x, z)),
  hp: 66,
  mode: 'patrol' as Mode,
  yaw: Math.atan2(dx - x, dz - z),
  path: [] as Point[],
  searchIndex: 0,
  scan: 0,
  remaining: 0,
  seen: false,
  cd: 0,
  home: point(x, z),
  end: point(dx, dz),
  back: false,
  last: point(x, z),
})
type Sentry = ReturnType<typeof sentry>
export type Trace = { a: Point; b: Point; time: number; hostile: boolean }
export function sees(e: Sentry, p: Point) {
  const d = dist(e, p)
  const front = (p.x - e.x) * Math.sin(e.yaw) + (p.z - e.z) * Math.cos(e.yaw)
  return (
    d <= (e.mode === 'patrol' ? 10 : 13) &&
    front >= d * Math.cos((55 * Math.PI) / 180) &&
    line(e, p)
  )
}
export function hears(e: Point, p: Point, radius: number) {
  const d = dist(e, p)
  return d <= radius && (line(e, p) || d <= radius * 0.45)
}
function remember(e: Sentry, p: Point, mode: 'chase' | 'investigate') {
  if (mode !== e.mode || dist(p, e.last) > 0.75 || line(e, p, 0.3)) e.path = []
  e.mode = mode
  e.last = point(p.x, p.z)
  e.scan = 0
  e.remaining = 17
}
function face(e: Sentry, target: Point, dt: number) {
  const diff = Math.atan2(target.x - e.x, target.z - e.z) - e.yaw
  const turn = Math.atan2(Math.sin(diff), Math.cos(diff))
  e.yaw += Math.max(-4 * dt, Math.min(4 * dt, turn))
}
function move(a: Actor, dx: number, dz: number, step: number) {
  const l = Math.hypot(dx, dz)
  if (!l) return 0
  const ox = a.x,
    oz = a.z
  const x = ox + (dx / l) * step,
    z = oz + (dz / l) * step
  if (Math.abs(x) < limit && !blocked(x, a.z, 0.3)) a.x = x
  if (Math.abs(z) < limit && !blocked(a.x, z, 0.3)) a.z = z
  const travel = Math.hypot(a.x - ox, a.z - oz)
  if (travel) {
    a.dx = (a.x - ox) / travel
    a.dz = (a.z - oz) / travel
  }
  return travel
}
function navigate(e: Sentry, target: Point, speed: number, dt: number) {
  if (!e.path.length) e.path = route(e, target)
  while (e.path.length > 1 && line(e, e.path[1], 0.3)) e.path.shift()
  const next = e.path[0]
  if (!next) return 0
  face(e, next, dt)
  const travel = move(e, next.x - e.x, next.z - e.z, Math.min(speed * dt, dist(e, next)))
  if (dist(e, next) < 0.02) e.path.shift()
  if (!travel) e.path = []
  return travel
}
function search(e: Sentry) {
  e.mode = 'search'
  e.scan = 0.8
  e.remaining = 11
  e.searchIndex = 0
  e.path = []
}
function resumePatrol(e: Sentry) {
  e.mode = 'patrol'
  e.path = []
  e.scan = 0
  e.back = dist(e, e.home) < dist(e, e.end)
}
export function sampleReticle(radius: number, random = Math.random) {
  const angle = random() * 2 * Math.PI
  const r = Math.sqrt(random()) * Math.max(0, radius - 1)
  return point(Math.cos(angle) * r, Math.sin(angle) * r)
}
// Fictional balance values in map units. Camera reach and precision share the same range.
const pistol = { reach: 19, close: 2.5, effective: 10, pan: 4.2 }
export class Raid {
  hero = actor(point(0, 0))
  enemies = patrols.map(([x, z, a, b]) => sentry(x, z, a, b))
  mapOpen = false
  get exit() {
    return exits.reduce((best, p) => (dist(this.hero, p) < dist(this.hero, best) ? p : best))
  }
  loot = boxes.map((p, i) => ({
    ...p,
    corpse: false,
    open: false,
    ammo: 3 + (i % 3),
    meds: i % 2,
    parts: 2 + i,
    guns: +(i === 2),
    knives: +(i === 3),
  }))
  traces: Trace[] = []
  keys = new Set<string>()
  held = false
  aim = 0
  look = point(0, 0)
  distance = 0
  moving = false
  recoil = 0
  cooldown = 0
  reload = 0
  progress = 0
  time = 0
  damage = 0
  hit = 0
  message = ''
  until = 0
  done = false
  crouched = false
  sprinting = false
  vault: { from: Point; to: Point; duration: number; elapsed: number } | null = null
  get jumpTarget() {
    if (this.vault || this.done) return
    const target = crossing(this.hero)
    if (target && !this.enemies.some((e) => e.hp > 0 && dist(e, target.to) < 0.6)) return target
  }
  get gait(): Gait {
    return this.sprinting ? 'sprint' : this.crouched ? 'crouch' : 'walk'
  }
  mag: number
  bag: Kit & { parts: number }
  kills = 0
  constructor(
    k: Kit,
    public sound: (hz: number, duration: number, noise?: boolean) => void,
    public shot: (source?: Point) => void = () => {},
    public step: (source: Point, gait: Gait) => void = () => {},
  ) {
    this.mag = k.guns ? Math.min(k.ammo, 7) : 0
    this.bag = { ...k, ammo: k.ammo - this.mag, parts: 0 }
    this.hero.yaw = -2.36
  }
  get near() {
    return this.loot.find((p) => !p.open && dist(p, this.hero) < 1.9)
  }
  get inside() {
    return dist(this.exit, this.hero) < 2.02
  }
  // Use the unshifted cursor to drive the camera, so it cannot feed back on itself.
  // Add the current shift only when finding the actual world point under the cursor.
  aimAt(cursor: Point, dt = 0) {
    const d = Math.hypot(cursor.x, cursor.z)
    const push =
      this.held && !this.sprinting && !this.vault && this.bag.guns
        ? pistol.pan *
          Math.min(1, Math.max(0, (d - pistol.close) / (pistol.effective - pistol.close)))
        : 0
    const amount = push / (d || 1)
    const ease = 1 - Math.exp(-dt * 9)
    this.look.x += (cursor.x * amount - this.look.x) * ease
    this.look.z += (cursor.z * amount - this.look.z) * ease
    const x = cursor.x + this.look.x,
      z = cursor.z + this.look.z
    this.distance = Math.hypot(x, z)
    if (!this.vault && this.distance > 0.01) this.hero.yaw = Math.atan2(x, z)
  }
  get deviation() {
    const focus = this.held && !this.sprinting ? this.aim : 0
    const far = Math.max(0, this.distance - pistol.close) / pistol.effective
    const aimed = 0.013 + 0.235 * far
    const unaimed = 0.59 + 0.19 * far
    return (
      unaimed * (1 - focus) +
      aimed * focus +
      this.recoil +
      (this.sprinting ? 0.36 : this.moving ? 0.14 : 0)
    )
  }
  get spread() {
    // Keep the visual radius on screen even when firing wildly from the hip.
    return Math.round(4 + 128 * (1 - Math.exp(-this.deviation * (0.85 + this.distance * 0.102))))
  }
  say(text: string) {
    this.message = text
    this.until = this.time + 2.35
  }
  press(code: string) {
    if (this.done || this.mapOpen || this.vault) return
    if (code === 'Space') {
      const target = this.jumpTarget
      if (!target) return
      const { x, z } = this.hero
      const { to, kind } = target
      this.vault = { from: point(x, z), to, duration: kind === 'rail' ? 0.62 : 0.82, elapsed: 0 }
      this.hero.yaw = Math.atan2(to.x - x, to.z - z)
      this.hero.flash = this.hero.slash = this.aim = this.reload = 0
      this.sprinting = false
      return
    }
    const b = this.bag
    if (code === 'KeyC') this.crouched = !this.crouched
    if (code === 'KeyE' && this.near) {
      const p = this.near
      p.open = true
      b.parts += p.parts
      b.ammo += p.ammo
      b.meds += p.meds
      b.guns += p.guns
      b.knives += p.knives
      this.say(
        '+' +
          p.parts +
          ' piezas   +' +
          p.ammo +
          ' balas' +
          (p.meds ? '   +1 cura' : '') +
          (p.guns ? '   +1 M1911' : '') +
          (p.knives ? '   +1 cuchillo' : ''),
      )
      this.sound(780, 0.15)
    }
    if (code === 'KeyF') this.attack(true)
    if (code === 'KeyR' && b.guns && this.reload <= 0 && this.mag < 7) {
      if (!b.ammo) return this.say('Sin munición de reserva')
      this.reload = 1.25
      this.sound(386, 0.09)
    }
    if (code === 'KeyH') {
      if (!b.meds) return this.say('Sin curas')
      if (this.hero.hp === 100) return this.say('Salud completa')
      b.meds--
      this.hero.hp = Math.min(100, this.hero.hp + 42)
      this.sound(610, 0.19)
    }
  }
  private noise(radius: number) {
    for (const e of this.enemies) {
      if (e.hp > 0 && !e.seen && hears(e, this.hero, radius)) remember(e, this.hero, 'investigate')
    }
  }
  private footfall(a: Actor, travel: number) {
    if (!travel) return
    const gait = a === this.hero ? this.gait : 'walk'
    const stride = a === this.hero ? pace[gait].stride : 0.93
    a.walk += (travel * Math.PI) / stride
    a.stride -= travel
    if (a.stride > 0) return
    a.stride += stride
    if (a === this.hero) this.noise(pace[gait].noise)
    if (dist(a, this.hero) < 11) this.step(a, gait)
  }
  attack(melee = false, offset?: Point) {
    if (this.done || this.vault || this.cooldown > 0 || this.reload > 0) return
    const a = this.hero,
      b = this.bag
    if (melee && !b.knives) return this.say('Sin cuchillo')
    if (!melee && !b.guns) return this.say('Sin pistola')
    if (!melee && !this.mag) return this.say(b.ammo ? 'R  ·  Recarga' : 'Sin munición')
    this.cooldown = melee ? 0.54 : 0.26
    const yaw =
      offset && !melee ? Math.atan2(offset.x + this.look.x, offset.z + this.look.z) : a.yaw
    if (melee) a.slash = 0.26
    else {
      this.mag--
      this.recoil = Math.min(0.52, this.recoil + 0.215)
      a.flash = 0.09
      this.noise(22)
    }
    if (melee) this.sound(250, 0.09, true)
    else this.shot()
    let end: Point = a
    for (let i = 0.1; i < (melee ? 1.67 : pistol.reach); i += 0.1) {
      end = point(a.x + Math.sin(yaw) * i, a.z + Math.cos(yaw) * i)
      if (blocked(end.x, end.z, 0, !melee)) break
      const victim = this.enemies.find((e) => e.hp > 0 && dist(e, end) < (melee ? 0.85 : 0.46))
      if (victim) {
        victim.hp -= melee ? 38 : 34
        remember(victim, a, 'investigate')
        this.hit = 0.2
        if (victim.hp <= 0) {
          victim.seen = false
          victim.flash = 0
          victim.speed = 0
          this.kills++
          this.say('Stalker abatido')
          this.loot.push({
            ...point(victim.x, victim.z),
            corpse: true,
            open: false,
            parts: 2,
            meds: 1,
            guns: 1,
            knives: 0,
            ammo: 4,
          })
        }
        break
      }
    }
    if (!melee) this.traces.push({ a: { ...a }, b: end, time: 0.11, hostile: false })
  }
  private updateEnemy(e: Sentry, dt: number) {
    if (e.hp <= 0) {
      e.fall = Math.min(1, e.fall + dt / 0.46)
      return
    }
    const a = this.hero,
      d = dist(a, e)
    e.cd -= dt
    e.flash -= dt
    const hadSight = e.seen
    e.seen = sees(e, a)
    if (e.seen) {
      if (!hadSight) e.cd = Math.max(e.cd, 0.82)
      remember(e, a, 'chase')
      if (d >= 5.9) {
        this.footfall(e, navigate(e, e.last, 2.45, dt))
      } else {
        face(e, a, dt)
        if (e.cd <= 0) {
          e.cd = 1.32 + Math.random() * 0.42
          e.flash = 0.11
          this.shot(e)
          const hit = Math.random() < hitChance(d, a.speed)
          const miss = (Math.random() < 0.5 ? -1 : 1) * (0.68 + Math.random() * 0.85)
          this.traces.push({
            a: point(e.x, e.z),
            b: hit
              ? point(a.x, a.z)
              : point(a.x + Math.cos(e.yaw) * miss, a.z - Math.sin(e.yaw) * miss),
            time: 0.14,
            hostile: true,
          })
          if (hit) {
            a.hp = Math.max(0, a.hp - 18)
            this.damage = 0.48
          }
        }
      }
      return
    }
    // Without a fresh sighting or sound only the saved location may guide the search.
    if (e.mode === 'chase') e.mode = 'investigate'
    if (e.mode !== 'patrol' && (e.remaining -= dt) <= 0) resumePatrol(e)
    if (e.mode === 'investigate') {
      if (dist(e, e.last) < 0.28) search(e)
      else this.footfall(e, navigate(e, e.last, 2.35, dt))
    } else if (e.mode === 'search') {
      if (e.scan > 0) {
        e.scan -= dt
        e.yaw += dt * 3.1
        return
      }
      while (!e.path.length && e.searchIndex < 5) {
        const index = e.searchIndex++
        const angle = index * 2.4 + e.home.x
        const r = 2.3 + index * 0.48
        const p = point(e.last.x + Math.sin(angle) * r, e.last.z + Math.cos(angle) * r)
        if (walkable(p)) e.path = route(e, p)
      }
      if (!e.path.length) {
        resumePatrol(e)
        return
      }
      this.footfall(e, navigate(e, e.path[e.path.length - 1], 1.6, dt))
      if (!e.path.length) e.scan = 0.85
    } else {
      const target = e.back ? e.home : e.end
      if (dist(e, target) < 0.18) {
        e.back = !e.back
        e.path = []
      } else this.footfall(e, navigate(e, target, 0.85, dt))
    }
  }
  private advanceVault(dt: number) {
    const jump = this.vault!,
      a = this.hero
    const t = Math.min(1, (jump.elapsed += dt) / jump.duration)
    const x = a.x,
      z = a.z
    // Rise before travelling over the near edge, then settle past the far edge.
    const along = t * t * (3 - 2 * t)
    a.x = jump.from.x + (jump.to.x - jump.from.x) * along
    a.z = jump.from.z + (jump.to.z - jump.from.z) * along
    a.rise = 1 - (2 * t - 1) ** 4
    if (t === 1) {
      this.vault = null
      a.stride = pace[this.gait].stride
      this.noise(pace.sprint.noise)
      this.step(a, 'sprint')
    }
    return Math.hypot(a.x - x, a.z - z)
  }
  tick(dt: number) {
    if (this.mapOpen) return
    this.time += dt
    const k = this.keys,
      a = this.hero
    const u = +k.has('KeyD') - +k.has('KeyA'),
      v = +k.has('KeyS') - +k.has('KeyW')
    const run = k.has('ShiftLeft') || k.has('ShiftRight')
    const speed = run
      ? pace.sprint.speed
      : this.crouched
        ? pace.crouch.speed
        : this.held
          ? 2.15
          : pace.walk.speed
    const jumping = !!this.vault
    const travel = jumping ? this.advanceVault(dt) : move(a, u + v, v - u, dt * speed)
    a.speed = dt > 0 ? travel / dt : 0
    this.sprinting = !jumping && run && travel > 0
    a.crouch += ((this.gait === 'crouch' ? 1 : 0) - a.crouch) * (1 - Math.exp(-14 * dt))
    this.aim = this.held && !this.sprinting && !jumping ? Math.min(1, this.aim + dt * 1.1) : 0
    this.recoil = Math.max(0, this.recoil - dt * 0.46)
    this.moving = travel > 0
    if (!jumping) this.footfall(a, travel)
    this.damage -= dt
    this.hit -= dt
    a.flash -= dt
    a.slash -= dt
    this.cooldown -= dt
    const reloading = this.reload > 0
    this.reload = Math.max(0, this.reload - dt)
    if (reloading && !this.reload) {
      const count = Math.min(this.bag.ammo, 7 - this.mag)
      this.mag += count
      this.bag.ammo -= count
      this.sound(520, 0.09)
    }
    this.traces = this.traces.filter((t) => (t.time -= dt) > 0)
    for (const e of this.enemies) {
      const x = e.x,
        z = e.z
      this.updateEnemy(e, dt)
      e.speed = dt > 0 ? Math.hypot(e.x - x, e.z - z) / dt : 0
    }
    this.progress = this.inside ? Math.min(1, this.progress + dt / 3) : 0
    this.done = this.progress >= 1 || !a.hp
  }
}
