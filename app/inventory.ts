export const slots = ['Weapon', 'Blade', 'Helmet', 'Vest', 'Backpack'] as const
export type Slot = (typeof slots)[number]
type Definition = {
  name: string
  w: number
  h: number
  slot?: Slot
  protection?: number
  rows?: number
  supply?: 'ammo' | 'nine' | 'shells'
  capacity?: number
  power?: number
}
const catalog = {
  guns: { name: 'M1911', w: 2, h: 1, slot: 'Weapon', supply: 'ammo', capacity: 7, power: 34 },
  pistol: {
    name: 'Wisp · 9 mm',
    w: 2,
    h: 1,
    slot: 'Weapon',
    supply: 'nine',
    capacity: 9,
    power: 28,
  },
  shotgun: {
    name: 'Ashfall shotgun',
    w: 4,
    h: 2,
    slot: 'Weapon',
    supply: 'shells',
    capacity: 4,
    power: 56,
  },
  knives: { name: 'Knife', w: 2, h: 1, slot: 'Blade' },
  ammo: { name: 'M1911 ammo', w: 1, h: 1 },
  nine: { name: '9 mm ammo', w: 1, h: 1 },
  shells: { name: 'Shells', w: 1, h: 1 },
  meds: { name: 'Medkit', w: 2, h: 1 },
  bandage: { name: 'Bandage', w: 1, h: 1 },
  parts: { name: 'Parts', w: 1, h: 1 },
  cap: { name: 'Mist helmet', w: 2, h: 2, slot: 'Helmet', protection: 20 },
  helm: { name: 'Ironwood helmet', w: 2, h: 2, slot: 'Helmet', protection: 40 },
  vest: { name: 'Trail vest', w: 2, h: 2, slot: 'Vest', protection: 25 },
  coat: { name: 'Warden vest', w: 3, h: 2, slot: 'Vest', protection: 50 },
  bag: { name: 'Field pack', w: 2, h: 2, slot: 'Backpack', rows: 5 },
  large: { name: 'Expedition pack', w: 3, h: 2, slot: 'Backpack', rows: 7 },
} satisfies Record<string, Definition>
export type Kind = keyof typeof catalog
export const defs: Record<Kind, Definition> = catalog
export type Grid = 'pack' | `stash:${number}` | `loot:${number}`
type Area = Grid | 'worn'
export type Place = { area: Area; x: number; y: number; turned: boolean }
export type Piece = Place & { id: number; kind: Kind; qty: number; loaded: number }
export type Store = { items: Piece[]; next: number; wins: number; pages: number }
export const saveKey = 'umbria.stash.2'
export const legacyKey = 'umbria.stash.1'
export const at = (area: Area, x = 0, y = 0, turned = false): Place => ({ area, x, y, turned })
export const worn = (s: Store, slot: Slot) =>
  s.items.find((p) => p.area === 'worn' && defs[p.kind].slot === slot)
export const total = (s: Store, kind: Kind, area: Area = 'pack') =>
  s.items.reduce((n, p) => (p.area === area && p.kind === kind ? n + p.qty : n), 0)
export function describe(p: Piece) {
  const d = defs[p.kind]
  if (d.rows) return '6 × ' + d.rows + ' cells'
  if (d.protection) return d.protection + '% ' + (d.slot === 'Helmet' ? 'block' : 'reduction')
  if (d.supply) return defs[d.supply].name + ' · ' + p.loaded + '/' + d.capacity
  return d.slot || '×' + p.qty
}
export function size(p: Pick<Piece, 'kind' | 'turned'>) {
  const { w, h } = defs[p.kind]
  return p.turned ? { w: h, h: w } : { w, h }
}
export function dimensions(s: Store, area: Grid) {
  const pack = worn(s, 'Backpack')
  return area === 'pack'
    ? { w: 6, h: pack ? defs[pack.kind].rows! : 3 }
    : area.startsWith('stash:')
      ? { w: 8, h: 7 }
      : { w: 6, h: 6 }
}
function fits(s: Store, p: Piece) {
  const { area, x, y } = p
  if (area === 'worn') return !!defs[p.kind].slot && worn(s, defs[p.kind].slot!) === p
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) return false
  const grid = dimensions(s, area),
    { w, h } = size(p)
  return (
    x + w <= grid.w &&
    y + h <= grid.h &&
    !s.items.some((q) => {
      if (q === p || q.area !== area) return false
      const other = size(q)
      return x < q.x + other.w && q.x < x + w && y < q.y + other.h && q.y < y + h
    })
  )
}
function space(s: Store, p: Piece, area: Grid) {
  const { w, h } = dimensions(s, area)
  for (const turned of [p.turned, !p.turned])
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const candidate = { ...p, ...at(area, x, y, turned) }
        if (fits(s, candidate)) return candidate
      }
}
// A drag never removes its source. Preview and commit use the same transaction.
export function moveItem(s: Store, id: number, to: Place, slot?: Slot): Store | undefined {
  const p = s.items.find((q) => q.id === id)
  if (!p) return
  const next = { ...s, items: s.items.filter((q) => q !== p) }
  if (to.area === 'worn') {
    if (!slot || defs[p.kind].slot !== slot || p.area === 'worn') return
    const old = worn(next, slot)
    if (old) next.items = next.items.filter((q) => q !== old)
    next.items.push({ ...p, ...at('worn') })
    if (old) {
      const back = { ...old, ...at(p.area, p.x, p.y, p.turned) }
      const placement = fits(next, back) ? back : space(next, old, p.area)
      if (!placement) return
      next.items.push(placement)
    }
  } else {
    if (to.area.startsWith('stash:') && Number(to.area.slice(6)) >= s.pages) return
    next.items.push({ ...p, ...at(to.area, to.x, to.y, to.turned) })
  }
  // Removing or replacing a pack can invalidate a previously legal row.
  if (next.items.every((q) => fits(next, q))) return next
}
export function take(s: Store, kind: Kind, n: number) {
  if (n <= 0 || !Number.isSafeInteger(n) || total(s, kind) < n) return false
  for (const p of s.items) {
    if (p.area !== 'pack' || p.kind !== kind) continue
    const used = Math.min(n, p.qty)
    p.qty -= used
    n -= used
    if (!n) break
  }
  s.items = s.items.filter((p) => p.qty)
  return true
}
export function add(s: Store, kind: Kind, area: Area, qty = 1) {
  const p = { ...at(area), id: s.next, kind, qty, loaded: 0 }
  if (qty <= 0 || !Number.isSafeInteger(qty) || (defs[kind].slot && qty !== 1)) return false
  const placed =
    area === 'worn'
      ? !worn(s, defs[kind].slot!) && defs[kind].slot
        ? p
        : undefined
      : space(s, p, area)
  if (!placed) return false
  s.items.push(placed)
  s.next++
  return true
}
export function resupply(s: Store, kind: Kind, qty = 1) {
  const next = { ...s, items: [...s.items] }
  for (let i = 0; i < s.pages; i++) if (add(next, kind, `stash:${i}`, qty)) return next
}
const original = { guns: 3, knives: 3, ammo: 42, meds: 6, parts: 0, wins: 0 }
const natural = (x: number) => Number.isSafeInteger(x) && x >= 0
export function migrate(legacy = original): Store {
  const s: Store = { items: [], next: 1, pages: 1, wins: legacy.wins }
  for (const key of Object.keys(original) as (keyof typeof original)[]) {
    if (!natural(legacy[key])) throw Error('Invalid legacy stash')
    if (key === 'wins') continue
    let left = legacy[key]
    const group = key === 'ammo' ? 14 : key === 'meds' ? 2 : key === 'parts' ? Math.max(1, left) : 1
    while (left) {
      const n = Math.min(left, group)
      if (left === legacy[key] && key !== 'parts') add(s, key, defs[key].slot ? 'worn' : 'pack', n)
      else if (!add(s, key, `stash:${s.pages - 1}`, n)) {
        s.pages++
        continue
      }
      left -= n
    }
  }
  for (const kind of ['bag', 'cap', 'vest'] as const) add(s, kind, 'worn')
  add(s, 'bandage', 'pack', 3)
  for (const kind of [
    'shotgun',
    'shells',
    'pistol',
    'nine',
    'helm',
    'coat',
    'large',
    'bandage',
  ] as const) {
    const qty = defs[kind].slot ? 1 : kind === 'bandage' ? 3 : 12
    if (!add(s, kind, `stash:${s.pages - 1}`, qty)) add(s, kind, `stash:${s.pages++}`, qty)
  }
  return s
}
export function readStore(storage: Pick<Storage, 'getItem'>): Store {
  const raw = storage.getItem(saveKey)
  if (raw === null) {
    const old = storage.getItem(legacyKey)
    return migrate(old === null ? original : JSON.parse(old))
  }
  const s: Store = JSON.parse(raw)
  const ids = new Set<number>()
  if (
    !natural(s.pages) ||
    !s.pages ||
    !natural(s.next) ||
    !s.next ||
    !natural(s.wins) ||
    !Array.isArray(s.items)
  )
    throw Error('Invalid stash')
  for (const p of s.items) {
    const d = defs[p.kind]
    if (
      !Object.hasOwn(defs, p.kind) ||
      !natural(p.id) ||
      !p.id ||
      p.id >= s.next ||
      ids.has(p.id) ||
      !natural(p.qty) ||
      !p.qty ||
      (d.slot && p.qty !== 1) ||
      !natural(p.loaded) ||
      p.loaded > (d.capacity || 0) ||
      typeof p.turned !== 'boolean' ||
      (p.area !== 'worn' &&
        p.area !== 'pack' &&
        (!/^stash:(0|[1-9]\d*)$/.test(p.area) || Number(p.area.slice(6)) >= s.pages)) ||
      !fits(s, p)
    )
      throw Error('Invalid inventory item')
    ids.add(p.id)
  }
  return s
}
export function settle(s: Store, escaped: boolean): Store {
  return {
    ...s,
    wins: s.wins + Number(escaped),
    items: s.items.filter(
      (p) => p.area.startsWith('stash:') || (escaped && (p.area === 'worn' || p.area === 'pack')),
    ),
  }
}
