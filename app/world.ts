export type Point = { x: number; z: number }
export const point = (x: number, z: number) => ({ x, z })
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export const limit = 64
export const terrain = 168
export const exits = [
  { x: 38, z: -38, name: 'The Bridge', code: '01' },
  { x: -51, z: -51, name: 'The Quarry', code: '02' },
  { x: -48, z: 48, name: 'The Sawmill', code: '03' },
]
export const houses = [
  point(-7, -1),
  point(5, 13),
  point(-6, -17),
  point(-43, -32),
  point(-33, -41),
  point(-48, -24),
  point(30, -39),
  point(24, -19),
  point(42, -30),
  point(38, 28),
  point(47, 37),
  point(30, 46),
  point(-38, 30),
  point(-28, 39),
  point(-47, 39),
  point(-7, 49),
  point(51, 4),
  point(-52, 3),
  point(6, -47),
]
// Walls, openings and windows are shared by navigation, sight and the renderer.
export const shelters = [houses[1], houses[15]]
export const insideShelter = (a: Point, p: Point) =>
  Math.abs(a.x - p.x) < 3.5 && Math.abs(a.z - p.z) < 2.5
export const shelterWalls = shelters.flatMap((p) => {
  const wall = (dx: number, dz: number, w: number, d: number, window = false) => ({
    x: p.x + dx,
    z: p.z + dz,
    w,
    d,
    window,
    house: p,
  })
  return [
    wall(0, -2.5, 3.55, 0.09),
    ...[-1, 1].flatMap((side) => [
      wall(side * 3.46, 0, 0.09, 2.5),
      wall(side * 3.2, 2.5, 0.35, 0.09),
      wall(side * 2.15, 2.5, 0.7, 0.09, true),
      wall(side * 1.1, 2.5, 0.35, 0.09),
    ]),
  ]
})
export const caches = shelters.map((p) => point(p.x - 1.6, p.z - 0.85))
export const cars = [
  point(1, -5.7),
  point(-12, 7),
  point(14, -12),
  point(-16, -11),
  point(24, -30),
  point(36, -27),
  point(44, -48),
  point(54, -2),
  point(42, 33),
  point(23, 27),
  point(34, 49),
  point(2, 39),
  point(-27, 32),
  point(-39, 39),
  point(-45, 29),
  point(-38, 4),
  point(-33, -36),
  point(-48, -42),
  point(-5, -41),
  point(32, 4),
]
export const boxes = [point(-2, -2), point(-40, -28), point(30, -34), point(-30, 43), point(39, 33)]
export const rails = [
  point(-9, 6),
  point(-4, 6),
  point(9, -4.5),
  point(-13, -3),
  point(11, 10),
  point(-36, -33),
  point(-40, -33),
  point(28, -32),
  point(32, -32),
  point(34, 33),
  point(30, 33),
  point(-42, 34),
  point(-38, 34),
  point(-34, 34),
  point(-10, 54),
  point(49, 10),
  point(-54, 9),
  point(4, -41),
]
export const patrols = [
  [-10, -10, -15, -15],
  [11, 1, 14, 4],
  [-8, 10, -10, 13],
  [0, -15, 3, -17],
  [-36, -27, -46, -38],
  [26, -26, 35, -35],
  [-39, 44, -26, 44],
  [31, 30, 44, 43],
  [-44, 0, -34, -6],
  [2, 43, -11, 39],
  [39, -2, 45, 9],
  [3, -39, -9, -35],
  [50, 51, 55, 43],
  [-38, -47, -46, -52],
  [-6, 48, -6, 50],
]
export function road(x: number, z: number) {
  const ring = Math.abs(Math.hypot(x, z) - 39 + 1.6 * Math.sin(x * 0.18 + z * 0.13))
  return Math.min(
    ring,
    Math.abs((x - z) * Math.SQRT1_2 + Math.sin((x + z) * 0.33) * 0.95),
    Math.abs((x + z) * Math.SQRT1_2 + Math.sin((x - z) * 0.26) * 0.65),
  )
}

type Block = Point & { w: number; d: number; low: boolean; source: Point }
const cells = new Map<number, Block[]>()
const cell = (x: number) => Math.floor(x / 5)
function addBlock(p: Point, w: number, d: number, low = false) {
  const block = { ...p, w, d, low, source: p }
  for (let i = cell(p.x - w); i <= cell(p.x + w); i++)
    for (let j = cell(p.z - d); j <= cell(p.z + d); j++) {
      const k = i * 200 + j
      if (!cells.has(k)) cells.set(k, [])
      cells.get(k)!.push(block)
    }
}
for (const p of houses) {
  if (shelters.includes(p)) continue
  addBlock(p, 3.55, 2.58)
  addBlock(point(p.x, p.z + 3.3), 1.1, 0.78)
}
for (const wall of shelterWalls) addBlock(wall, wall.w, wall.d, wall.window)
for (const p of caches) addBlock(p, 0.58, 0.41)
for (const p of cars) addBlock(p, 1.05, 2.24)
for (const p of boxes) addBlock(p, 0.58, 0.41)
for (const p of rails) addBlock(p, 1.94, 0.09, true)

export function blocked(x: number, z: number, pad: number, aboveRails = false) {
  for (let i = cell(x - pad); i <= cell(x + pad); i++)
    for (let j = cell(z - pad); j <= cell(z + pad); j++) {
      const row = cells.get(i * 200 + j)
      if (
        row?.some(
          (b) =>
            !(aboveRails && b.low) &&
            Math.abs(x - b.x) < b.w + pad &&
            Math.abs(z - b.z) < b.d + pad,
        )
      )
        return true
    }
  return false
}

// Segment against the two slabs of each nearby obstacle. Movement includes body clearance.
export function line(a: Point, b: Point, pad = 0, ignore?: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  for (let i = cell(Math.min(a.x, b.x) - pad); i <= cell(Math.max(a.x, b.x) + pad); i++)
    for (let j = cell(Math.min(a.z, b.z) - pad); j <= cell(Math.max(a.z, b.z) + pad); j++) {
      const row = cells.get(i * 200 + j)
      if (!row) continue
      for (const o of row) {
        if ((o.low && !pad) || o.source === ignore) continue
        const x = o.x - a.x,
          z = o.z - a.z,
          w = o.w + pad,
          h = o.d + pad
        if ((!dx && Math.abs(x) > w) || (!dz && Math.abs(z) > h)) continue
        const tx = dx ? x / dx : 0,
          tz = dz ? z / dz : 0
        const u = dx ? w / Math.abs(dx) : Infinity,
          v = dz ? h / Math.abs(dz) : Infinity
        if (Math.max(0, tx - u, tz - v) <= Math.min(1, tx + u, tz + v)) return false
      }
    }
  return true
}
export const trees: (Point & { scale: number })[] = []
const rng = seeded(71)
for (let i = 0; i < 4980; i++) {
  const x = (rng() - 0.5) * terrain,
    z = (rng() - 0.5) * terrain
  if (
    road(x, z) < 2.7 ||
    blocked(x, z, 1.35) ||
    shelters.some((p) => Math.abs(p.x - x) < 4.9 && Math.abs(p.z - z) < 4.7) ||
    Math.hypot(x, z) < 5 ||
    exits.some((p) => dist(p, { x, z }) < 3.6) ||
    patrols.some(([a, b, c, d]) => Math.hypot(x - a, z - b) < 1.3 || Math.hypot(x - c, z - d) < 1.3)
  )
    continue
  if (Math.sin(x * 0.2) + Math.cos(z * 0.27) > 1.24 && rng() < 0.82) continue
  trees.push({ x, z, scale: 0.55 + rng() * 0.91 })
  addBlock({ x, z }, 0.17, 0.17)
}
export const walkable = (p: Point) =>
  Math.abs(p.x) < limit && Math.abs(p.z) < limit && !blocked(p.x, p.z, 0.31)

// Only skip the selected obstacle, and only for this crossing. The landing must be clear.
export function crossing(a: Point) {
  for (const rail of rails) {
    const dz = a.z - rail.z
    if (Math.abs(a.x - rail.x) > 1.98 || Math.abs(dz) > 1.23 || Math.abs(dz) < 0.38) continue
    const to = point(a.x, rail.z - Math.sign(dz) * 0.92)
    if (walkable(to) && line(a, to, 0.3, rail)) return { to, kind: 'rail' as const }
  }
  // The GLB has its headlights on +Z. Approach either wing or the front bumper.
  for (const car of cars) {
    const dx = a.x - car.x,
      dz = a.z - car.z
    if (Math.abs(dx) > 2.16 || dz < 1.45 || dz > 3.18) continue
    const side = Math.abs(dx) >= 1.35
    if (!side && dz < 2.54) continue
    const sign = Math.sign(dx) || 1
    const to = point(car.x - sign * 1.8, car.z + 1.93)
    if (walkable(to) && line(a, to, 0.3, car)) return { to, kind: 'hood' as const }
  }
}

// Only route around obstacles when the straight walk is blocked. Cache static grid edges.
const edges = new Map<number, Point[]>()
const index = (p: Point) => p.x * 256 + p.z
function neighbors(p: Point) {
  const key = index(p)
  if (!edges.has(key)) {
    const list: Point[] = []
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const n = point(p.x + dx, p.z + dz)
        if ((dx || dz) && walkable(n) && line(p, n, 0.3)) list.push(n)
      }
    edges.set(key, list)
  }
  return edges.get(key)!
}
export function route(a: Point, b: Point) {
  if (line(a, b, 0.3)) return [b]
  const queue: Point[] = [],
    parents = new Map<number, Point>()
  function add(p: Point, from: Point) {
    if (parents.has(index(p))) return
    parents.set(index(p), from)
    queue.push(p)
  }
  for (let x = Math.round(a.x) - 1; x <= Math.round(a.x) + 1; x++)
    for (let z = Math.round(a.z) - 1; z <= Math.round(a.z) + 1; z++) {
      const p = point(x, z)
      if (walkable(p) && line(a, p, 0.3)) add(p, a)
    }
  for (let i = 0; i < queue.length; i++) {
    let p = queue[i]
    if (dist(p, b) < 9 && line(p, b, 0.3)) {
      const result = [b]
      while (p !== a) {
        result.push(p)
        p = parents.get(index(p))!
      }
      return result.reverse()
    }
    for (const n of neighbors(p)) add(n, p)
  }
  return []
}

export type Position = Point & { y: number }
// Parametric entry into a box. A parallel segment must already lie in that slab.
export function entry(a: Position, b: Position, c: Position, w: number, h: number, d: number) {
  let first = 0,
    last = 1
  for (const axis of ['x', 'y', 'z'] as const) {
    const delta = b[axis] - a[axis],
      offset = c[axis] - a[axis]
    const half = axis === 'x' ? w : axis === 'y' ? h : d
    if (!delta) {
      if (Math.abs(offset) > half) return Infinity
      continue
    }
    first = Math.max(first, offset / delta - half / Math.abs(delta))
    last = Math.min(last, offset / delta + half / Math.abs(delta))
    if (first > last) return Infinity
  }
  return first
}
export function coverEntry(a: Position, b: Position, melee = false) {
  let t = Infinity
  for (let i = cell(Math.min(a.x, b.x)); i <= cell(Math.max(a.x, b.x)); i++)
    for (let j = cell(Math.min(a.z, b.z)); j <= cell(Math.max(a.z, b.z)); j++) {
      const row = cells.get(i * 200 + j)
      if (!row) continue
      for (const o of row) {
        const h = o.low && !melee ? 0.45 : 4
        t = Math.min(t, entry(a, b, { x: o.x, y: h, z: o.z }, o.w, h, o.d))
      }
    }
  return t
}
