import assert from 'node:assert/strict'
import {
  migrate,
  readStore,
  saveKey,
  legacyKey,
  defs,
  settle,
  at,
  total,
  worn,
  moveItem,
  dimensions,
  resupply,
  add,
} from '../app/inventory.ts'
import { Raid } from '../app/raid.ts'
import { exits, seeded } from '../app/world.ts'
const old = { guns: 39, knives: 4, ammo: 90, meds: 22, parts: 500, wins: 8 }
const storage = new Map([[legacyKey, JSON.stringify(old)]])
const migrated = readStore({ getItem: (k) => storage.get(k) ?? null })
assert.ok(migrated.pages > 1)
assert.equal(storage.get(legacyKey), JSON.stringify(old))
for (const [kind, n] of Object.entries(old)) {
  if (kind === 'wins') assert.equal(migrated.wins, n)
  else
    assert.equal(
      migrated.items.filter((p) => p.kind === kind).reduce((a, p) => a + p.qty, 0),
      n,
    )
}
storage.set(saveKey, JSON.stringify(migrated))
assert.deepEqual(readStore({ getItem: (k) => storage.get(k) }), migrated)
assert.throws(() =>
  readStore({
    getItem: () => JSON.stringify({ ...migrated, items: [...migrated.items, migrated.items[0]] }),
  }),
)
let s = migrate()
const piece = (kind) => s.items.find((p) => p.kind === kind)
const pristine = structuredClone(s)
const gun = piece('shotgun')
for (const place of [at('pack', 0, 0), at('pack', 4, 4), at('pack', -1, 2), at('pack', 0, 2, true)])
  assert.equal(moveItem(s, gun.id, place), undefined)
assert.equal(moveItem(s, gun.id, at('worn'), 'Vest'), undefined)
assert.deepEqual(s, pristine)
s = moveItem(s, gun.id, at('pack', 1, 1, true))
assert.ok(piece('shotgun').turned)
assert.equal(moveItem(s, piece('shotgun').id, at('pack', 5, 4)), undefined)
s = moveItem(s, piece('large').id, at('worn'), 'Backpack')
assert.equal(dimensions(s, 'pack').h, 7)
s = moveItem(s, gun.id, at('pack', 1, 5))
assert.equal(moveItem(s, piece('bag').id, at('worn'), 'Backpack'), undefined)
assert.equal(moveItem(s, piece('large').id, at('pack', 0, 1)), undefined)
for (const [kind, slot] of [
  ['helm', 'Helmet'],
  ['coat', 'Vest'],
  ['shotgun', 'Weapon'],
]) {
  s = moveItem(s, piece(kind).id, at('worn'), slot)
  assert.equal(worn(s, slot).kind, kind)
}
assert.deepEqual(s.items.map((p) => p.id).sort(), pristine.items.map((p) => p.id).sort())
for (const kind of ['shotgun', 'pistol', 'guns']) {
  s = migrate()
  const { supply, capacity } = defs[kind]
  if (kind !== 'guns') {
    s = moveItem(s, piece(kind).id, at('worn'), 'Weapon')
    const empty = new Raid(s, () => {})
    assert.equal(empty.mag, 0)
    empty.press('KeyR')
    assert.equal(empty.reload, 0)
    s = moveItem(s, piece(supply).id, at('pack', 0, 2))
  }
  const r = new Raid(s, () => {})
  const initial = total(s, supply)
  assert.equal(r.mag, capacity)
  r.attack()
  r.press('KeyR')
  r.tick(1.3)
  assert.equal(r.mag, capacity)
  assert.equal(r.reserve + capacity, initial - 1)
  if (kind !== 'guns') assert.equal(total(r.store, 'ammo'), 14)
}
const g = new Raid(migrate(), () => {})
Object.assign(g.hero, { x: -1, z: -1 })
g.press('KeyE')
assert.equal(g.panel, 'loot:0')
const loot = g.store.items.find((p) => p.area === g.panel && p.kind === 'parts')
g.store = moveItem(g.store, loot.id, at('pack', 0, 1))
g.panel = null
g.press('KeyE')
assert.equal(total(g.store, 'parts', g.panel), 0)
assert.equal(total(g.store, 'shells', g.panel), 6)
assert.equal(total(g.store, 'parts'), 2)
g.panel = null
Object.assign(g.hero, exits[0])
g.enemies = []
for (let i = 0; i < 61; i++) g.tick(0.05)
assert.ok(g.done && g.hero.hp)
const returned = settle(g.store, true)
assert.equal(returned.wins, 1)
assert.equal(total(returned, 'parts'), 2)
assert.ok(!returned.items.some((p) => p.area.startsWith('loot:')))
assert.deepEqual(settle(g.store, false).items, settle(migrate(), false).items)
const full = { items: [], pages: 1, next: 1, wins: 0 }
for (let i = 0; i < 56; i++) assert.ok(add(full, 'ammo', 'stash:0'))
assert.equal(resupply(full, 'ammo'), undefined)
console.log('OK · Migration, full grids, rotation, gear, ammo, containers, survival and loss')

// Long mixed sequences preserve every ID, quantity and load, including rejected swaps.
const rng = seeded(912)
const signature = (store) =>
  store.items
    .map(({ id, kind, qty, loaded }) => [id, kind, qty, loaded])
    .sort((a, b) => a[0] - b[0])
const state = new Raid(migrate(), () => {})
const expected = signature(state.store)
let moved = 0
for (let n = 0; n < 800; n++) {
  const p = state.store.items[Math.floor(rng() * state.store.items.length)]
  const slot = defs[p.kind].slot
  const area = slot && rng() < 0.25 ? 'worn' : ['pack', 'stash:0', 'loot:0'][Math.floor(rng() * 3)]
  const before = JSON.stringify(state.store)
  const result = moveItem(
    state.store,
    p.id,
    at(area, Math.floor(rng() * 9) - 1, Math.floor(rng() * 8) - 1, rng() < 0.5),
    slot,
  )
  assert.equal(JSON.stringify(state.store), before)
  if (result) {
    state.store = result
    moved++
  }
  assert.deepEqual(signature(state.store), expected)
}
assert.ok(moved > 30 && moved < 700)
console.log('OK · 800 mixed moves, swaps and rejections', moved, 'accepted')
