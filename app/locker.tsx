import {
  useEffect,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { RotateCw, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { Art } from './items'
import {
  at,
  defs,
  describe,
  dimensions,
  moveItem,
  resupply,
  size,
  slots,
  worn,
  type Grid,
  type Store,
  type Piece,
  type Slot,
  type Kind,
} from './inventory'

type Drag = {
  piece: Piece
  turned: boolean
  left: number
  top: number
  dx: number
  dy: number
  startX: number
  startY: number
  held: boolean
}
function target(store: Store, d: Drag) {
  const el = document
    .elementFromPoint(d.left, d.top)
    ?.closest<HTMLElement>('[data-grid],[data-slot]')
  if (!el) return
  const slot = el.dataset.slot as Slot | undefined
  if (slot) return { slot, next: moveItem(store, d.piece.id, at('worn'), slot) }
  const area = el.dataset.grid as Grid
  const rect = el.getBoundingClientRect(),
    { w, h } = dimensions(store, area)
  const x = Math.floor(((d.left - rect.left) * w) / rect.width) - d.dx
  const y = Math.floor(((d.top - rect.top) * h) / rect.height) - d.dy
  const place = at(area, x, y, d.turned)
  return { place, next: moveItem(store, d.piece.id, place) }
}
function bounds(p: Pick<Piece, 'x' | 'y' | 'kind' | 'turned'>, grid: { w: number; h: number }) {
  const { w, h } = size(p)
  return {
    left: (p.x / grid.w) * 100 + '%',
    top: (p.y / grid.h) * 100 + '%',
    width: (w / grid.w) * 100 + '%',
    height: (h / grid.h) * 100 + '%',
  }
}
const supplies: Kind[] = ['guns', 'knives', 'ammo', 'shells', 'nine', 'bandage', 'meds', 'bag']
export function Locker({
  store,
  change,
  close,
  source,
  corpse = false,
}: {
  store: Store
  change: (s: Store) => void
  close: () => void
  source: 'base' | 'pack' | `loot:${number}`
  corpse?: boolean
}) {
  const [page, setPage] = useState(0)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [notice, setNotice] = useState('')
  const [hover, setHover] = useState<Piece>()
  const base = source === 'base'
  const preview = drag && target(store, drag)
  const feedback = preview?.next ? 'valid' : 'invalid'
  function cancel() {
    setDrag(null)
    setNotice('Move cancelled')
  }
  function rotate() {
    setDrag((d) => d && { ...d, turned: !d.turned, dx: d.dy, dy: d.dx })
  }
  function pick(e: ReactPointerEvent, p: Piece) {
    if (e.button || drag) return
    const r = e.currentTarget.getBoundingClientRect(),
      { w, h } = size(p)
    const x = e.clientX,
      y = e.clientY
    setHover(undefined)
    setNotice('')
    setDrag({
      piece: p,
      turned: p.turned,
      left: x,
      top: y,
      dx: p.area === 'worn' ? 0 : Math.floor(((x - r.left) * w) / r.width),
      dy: p.area === 'worn' ? 0 : Math.floor(((y - r.top) * h) / r.height),
      startX: x,
      startY: y,
      held: true,
    })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.code === 'Escape' || e.code === 'KeyI' || e.code === 'KeyE') {
        e.stopImmediatePropagation()
        if (drag) cancel()
        else close()
      }
      if (e.code === 'KeyR' && !e.repeat) rotate()
    }
    const move = (e: PointerEvent) => setDrag((d) => d && { ...d, left: e.clientX, top: e.clientY })
    function up(e: PointerEvent) {
      if (!drag || e.button) return
      const el = document.elementFromPoint(e.clientX, e.clientY)
      if (el?.closest('[data-rotate]')) {
        // Releasing a held drag over Rotate also picks it up for click-to-place.
        if (drag.held) {
          rotate()
          setDrag((d) => d && { ...d, held: false })
        }
        return
      }
      if (drag.held && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) {
        setDrag({ ...drag, held: false })
        return
      }
      const next = target(store, { ...drag, left: e.clientX, top: e.clientY })?.next
      if (next) change(next)
      setNotice(next ? 'Item moved' : 'Cannot place here · Item returned')
      setDrag(null)
    }
    function reset() {
      if (drag) cancel()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', reset)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', reset)
      window.removeEventListener('blur', reset)
    }
  })
  function handlers(p: Piece) {
    return {
      onPointerDown: (e: ReactPointerEvent) => pick(e, p),
      onPointerEnter: () => setHover(p),
      onPointerLeave: () => setHover(undefined),
      'data-kind': p.kind,
      'aria-label': defs[p.kind].name + ' · ' + describe(p),
    }
  }
  function grid(area: Grid, title: string) {
    const dim = dimensions(store, area)
    const list = store.items.filter((p) => p.area === area)
    const free = dim.w * dim.h - list.reduce((n, p) => n + size(p).w * size(p).h, 0)
    const place = preview?.place
    return (
      <section>
        <div className="sub">
          {title}{' '}
          <span>
            {dim.w} × {dim.h} · {free} free
          </span>
        </div>
        <div
          data-grid={area}
          className="cells"
          style={{ '--cols': dim.w, '--rows': dim.h } as CSSProperties}
        >
          {list.map((p) => {
            const d = defs[p.kind]
            return (
              <button
                key={p.id}
                {...handlers(p)}
                className={'piece ' + (drag?.piece.id === p.id ? 'moving' : '')}
                style={bounds(p, dim)}
              >
                <Art id={p.kind} />
                <span>{d.name}</span>
                {(!d.slot || d.protection || d.rows) && (
                  <b>{d.protection ? d.protection + '%' : d.rows ? '6×' + d.rows : '×' + p.qty}</b>
                )}
              </button>
            )
          })}
          {drag && place?.area === area && (
            <div
              className={'preview ' + feedback}
              style={bounds({ ...drag.piece, ...place }, dim)}
            />
          )}
        </div>
      </section>
    )
  }
  const selected = drag?.piece || hover
  return (
    <div
      className="overlay"
      onContextMenu={(e) => {
        e.preventDefault()
        cancel()
      }}
    >
      <article className="locker" role="dialog" aria-label="Inventory">
        <div className="lockerTop">
          <h2>
            {base
              ? 'Base stash'
              : source === 'pack'
                ? 'Inventory'
                : corpse
                  ? 'Fallen stalker'
                  : 'Supply crate'}
          </h2>
          <button data-rotate disabled={!drag} onClick={rotate}>
            <RotateCw />
            Rotate <kbd>R</kbd>
          </button>
          <button aria-label="Close inventory" onClick={close}>
            <X />
          </button>
        </div>
        <div className="boards">
          {base
            ? grid(`stash:${page}`, 'Stash ' + (page + 1) + ' / ' + store.pages)
            : source !== 'pack'
              ? grid(source, corpse ? 'Corpse' : 'Crate')
              : null}
          {grid('pack', worn(store, 'Backpack') ? 'Backpack' : 'Pockets')}
          <section>
            <div className="sub">Equipment</div>
            {slots.map((slot) => {
              const p = worn(store, slot)
              return (
                <button
                  key={slot}
                  data-slot={slot}
                  className={'gear ' + (preview?.slot === slot ? feedback : '')}
                  {...(p ? handlers(p) : {})}
                >
                  {p && <Art id={p.kind} />}
                  <span>
                    {slot}
                    <strong>{p ? defs[p.kind].name : 'Empty'}</strong>
                    {p && describe(p)}
                  </span>
                </button>
              )
            })}
          </section>
        </div>
        <div className="readout" role="status">
          {selected
            ? defs[selected.kind].name + ' · ' + describe(selected)
            : notice || 'Drag items between grids or onto equipment slots.'}
          {drag && (
            <b className={preview?.next ? 'good' : ''}>
              {preview?.next ? ' Fits' : ' Cannot place'}
            </b>
          )}
        </div>
        <p>
          Drag or click to pick up · R to rotate · Esc to cancel · Drop gear on a matching slot to
          swap.
        </p>
        {base && (
          <div className="refill">
            {store.pages > 1 && (
              <>
                <button disabled={page === 0 || !!drag} onClick={() => setPage(page - 1)}>
                  <ChevronLeft />
                </button>
                <button
                  disabled={page === store.pages - 1 || !!drag}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight />
                </button>
              </>
            )}
            Restock
            {supplies.map((kind) => (
              <button
                key={kind}
                disabled={!!drag}
                onClick={() => {
                  const next = resupply(
                    store,
                    kind,
                    defs[kind].supply || defs[kind].slot
                      ? 1
                      : kind === 'meds' || kind === 'bandage'
                        ? 2
                        : 14,
                  )
                  if (next) {
                    change(next)
                    setPage(Number(next.items.at(-1)!.area.split(':')[1]))
                  }
                  setNotice(next ? 'Added to stash' : 'Stash full')
                }}
              >
                + {defs[kind].name}
              </button>
            ))}
          </div>
        )}
        {drag && (
          <div className="floating" style={{ left: drag.left + 14, top: drag.top + 14 }}>
            {defs[drag.piece.kind].name} · {size({ ...drag.piece, turned: drag.turned }).w}×
            {size({ ...drag.piece, turned: drag.turned }).h}
          </div>
        )}
      </article>
    </div>
  )
}
