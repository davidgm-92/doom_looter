import { defs, take, worn, type Store } from './inventory.ts'
export const zones = ['head', 'torso', 'dominant', 'offhand', 'leftLeg', 'rightLeg'] as const
export type Zone = (typeof zones)[number]
export const labels: Record<Zone, string> = {
  head: 'Head',
  torso: 'Torso',
  dominant: 'Dominant arm',
  offhand: 'Non-dominant arm',
  leftLeg: 'Left leg',
  rightLeg: 'Right leg',
}
type Wound = { vitality: number; bleeding: boolean }
export function body() {
  return Object.fromEntries(zones.map((z) => [z, { vitality: 100, bleeding: false }])) as Record<
    Zone,
    Wound
  >
}
export type Health = { hp: number; body: ReturnType<typeof body> }
export const bleeding = (a: Health) => zones.some((z) => a.body[z].bleeding)
export const injured = (a: Health, z: Zone) => a.body[z].vitality < 100
export const mobility = (a: Health) =>
  (injured(a, 'leftLeg') ? 0.7 : 1) * (injured(a, 'rightLeg') ? 0.7 : 1)
export function protection(store: Store, zone: Zone) {
  const p =
    zone === 'head' ? worn(store, 'Helmet') : zone === 'torso' ? worn(store, 'Vest') : undefined
  return p ? (defs[p.kind].protection ?? 0) : 0
}
// The only defence roll happens after the geometry has selected the first surface.
export function wound(a: Health, z: Zone, power: number, armor = 0, random = Math.random) {
  if (a.hp <= 0 || power <= 0) return false
  const part = a.body[z]
  if (z === 'head') {
    if (armor && random() * 100 < armor) return false
    a.hp = part.vitality = 0
    return true
  }
  const loss = z === 'torso' ? power * (1 - armor / 100) : power * 0.45
  a.hp = Math.max(0, a.hp - loss)
  part.vitality = Math.max(0, part.vitality - (z === 'torso' ? loss : power))
  part.bleeding = part.vitality > 0
  return true
}
export function bleed(a: Health, dt: number) {
  if (!a.hp || dt <= 0) return
  for (const z of zones) {
    const part = a.body[z]
    if (!part.bleeding) continue
    const amount = Math.min(part.vitality, dt * 1.5)
    part.vitality -= amount
    a.hp = Math.max(0, a.hp - amount)
    if (!part.vitality) part.bleeding = false
  }
}
export const healCap = 80
export type Remedy = 'bandage' | 'meds'
export function eligible(a: Health, z: Zone, item: Remedy) {
  const p = a.body[z]
  return (
    a.hp > 0 &&
    p.vitality > 0 &&
    (item === 'bandage' ? p.bleeding : !p.bleeding && p.vitality < healCap)
  )
}
export function treat(a: Health, s: Store, z: Zone, item: Remedy) {
  if (!eligible(a, z, item) || !take(s, item, 1)) return false
  const p = a.body[z]
  if (item === 'bandage') p.bleeding = false
  else p.vitality = Math.min(healCap, p.vitality + 40)
  return true
}
