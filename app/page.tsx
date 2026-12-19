'use client'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUp,
  Backpack,
  Box,
  Check,
  ChevronRight,
  Cross,
  Footprints,
  Keyboard,
  MapPin,
  Skull,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { dist, point, Raid, sampleReticle } from './raid'
import { visible, sightFan } from './vision'
import { SectorMap } from './sector-map'
import { makeView } from './scene'
import { loadShot, playShot, playStep } from './audio'
import { Art } from './items'
import { Aid } from './aid'
import { injured, bleeding } from './health'
import { Locker } from './locker'
import {
  saveKey,
  migrate,
  readStore,
  settle,
  slots,
  defs,
  describe,
  worn,
  total,
  type Store,
} from './inventory'
type View = Awaited<ReturnType<typeof makeView>>
const controls = [
  ['W A S D', 'Move'],
  ['Mouse', 'Turn'],
  ['Right click', 'Hold to aim'],
  ['Left click', 'Attack'],
  ['C', 'Toggle crouch'],
  ['Shift', 'Hold to sprint'],
  ['Space', 'Vault a fence or hood'],
  ['R', 'Reload / Rotate held item'],
  ['F', 'Knife'],
  ['H', 'Field care'],
  ['I', 'Inventory'],
  ['V', 'Cycle camera'],
  ['E', 'Search a crate or corpse'],
  ['M', 'Sector map and exits'],
  ['Esc', 'Pause / Cancel move'],
]
function Logo() {
  return (
    <div className="logo">
      <svg width="48" height="42" viewBox="0 0 48 42" fill="currentColor">
        <path d="M1 38L22 2H30L9 38ZM14 38L31 9L46 38H38L31 24L23 38Z" />
        <path d="M27 38L31 31L34 38Z" />
      </svg>
      UMBRÍA
    </div>
  )
}
const count = (n: number) => String(n).padStart(2, '0')
function clock(t: number) {
  return count(Math.floor(t / 60)) + ':' + count(Math.floor(t % 60))
}
function Hud({ g, v, cursor }: { g: Raid; v: View; cursor: { x: number; z: number } }) {
  const exit = g.exit
  const fan = sightFan(g.hero)
    .map((p) => {
      const s = v.screen(p, 0.85)
      return Math.round(s.x) + ',' + Math.round(s.z)
    })
    .join(' ')
  const center = v.screen(g.hero, 0.85)
  const a = g.hero
  const origin = v.screen(a, 1.3),
    target = v.screen(exit, 1.3),
    dx = target.x - innerWidth / 2,
    dz = target.z - innerHeight / 2
  const factor = Math.min(
    1,
    (innerWidth / 2 - 114) / Math.abs(dx),
    (innerHeight / 2 - 110) / Math.abs(dz),
  )
  const markerX = innerWidth / 2 + dx * factor
  const markerY = innerHeight / 2 + dz * factor
  const overExit =
    Math.abs(markerX - cursor.x) < g.spread + 85 && Math.abs(markerY - cursor.z) < g.spread + 38
  const rangeTop =
    cursor.z + g.spread + 36 > innerHeight ? cursor.z - g.spread - 30 : cursor.z + g.spread + 14
  const near = g.near,
    jump = g.jumpTarget
  const status = g.vault
    ? 'Vaulting · Weapon stowed'
    : g.reload > 0
      ? 'Reloading…'
      : near
        ? near.corpse
          ? '[ E ] Search corpse'
          : '[ E ] Search crate'
        : jump
          ? '[ Space ] Vault ' + (jump.kind === 'rail' ? 'fence' : 'hood')
          : g.until > g.time
            ? g.message
            : ''
  return (
    <div
      className="hud"
      data-x={a.x}
      data-z={a.z}
      data-spread={g.spread}
      data-hp={a.hp}
      data-gait={g.gait}
      data-speed={a.speed.toFixed(2)}
      data-crouch={a.crouch.toFixed(2)}
      data-distance={g.distance.toFixed(2)}
      data-camera={g.camera.name}
      data-pitch={g.camera.pitch}
      data-frame={g.camera.halfHeight(innerWidth / innerHeight)}
      data-yaw={a.yaw}
      data-player-x={center.x}
      data-player-y={center.z}
      data-pan={Math.hypot(g.look.x, g.look.z).toFixed(2)}
      data-mag={g.mag}
      data-slash={a.slash > 0}
      data-vault={!!g.vault}
      data-rise={a.rise.toFixed(2)}
      data-ready={!g.vault && g.cooldown <= 0 && g.reload === 0}
    >
      <svg className="sight" width="100%" height="100%" aria-hidden>
        <defs>
          <mask id="unseen">
            <rect width="100%" height="100%" fill="white" />
            <polygon points={fan} fill="black" />
            <circle cx={center.x} cy={center.z} r={innerHeight * 0.066} fill="black" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="#061012" opacity=".69" mask="url(#unseen)" />
      </svg>
      <div className="blood" style={{ opacity: Math.max(g.damage * 2, a.hp < 35 ? 0.36 : 0) }} />
      <div className="location">
        <MapPin size={19} />
        Ash Forest <span>{clock(g.time)}</span>
      </div>
      <div className="viewName" aria-live="polite">
        <kbd>V</kbd>
        {g.camera.name}
      </div>
      <div className="tips">
        <kbd>M</kbd> Map <kbd>I</kbd> Inventory <kbd>H</kbd> Care <kbd>ESC</kbd> Pause
      </div>
      <div className="legend">
        <kbd>WASD</kbd> Move <kbd>C</kbd> Crouch <kbd>Shift</kbd> Sprint <kbd>E</kbd> Search{' '}
        <kbd>RMB</kbd> Aim <kbd>LMB</kbd> Attack
      </div>
      {!g.inside && (
        <div
          className="marker"
          style={{ left: markerX, top: markerY, opacity: overExit ? 0.12 : 1 }}
        >
          <ArrowUp
            size={19}
            style={{
              transform:
                'rotate(' +
                (Math.atan2(target.z - origin.z, target.x - origin.x) + Math.PI / 2) +
                'rad)',
            }}
          />
          {exit.code} · {Math.ceil(dist(exit, a))} m
        </div>
      )}
      {g.loot.map((p, i) => {
        if (g.empty(p.area) || dist(a, p) > 9 || !g.seesLoot(p)) return null
        const s = v.screen(p, p.corpse ? 1.06 : 1.39)
        const Icon = p.corpse ? Skull : Box
        return <Icon className="tag" size={18} key={i} style={{ left: s.x, top: s.z }} />
      })}
      {g.enemies.map((e, i) => {
        if (e.hp <= 0 || dist(e, a) > 12 || !visible(a, e)) return null
        const s = v.screen(e, 2.24)
        return (
          <div key={i} className="enemy" style={{ left: s.x, top: s.z }}>
            {e.seen ? '!' : e.mode === 'patrol' ? '◆' : '?'}
            <i style={{ width: (e.hp / 66) * 100 + '%' }} />
          </div>
        )
      })}
      <div className="vitals">
        <div>
          <Cross size={18} fill="currentColor" />
          {Math.ceil(a.hp)}
          <span>/ 100 Blood</span>
          {!g.vault && g.gait !== 'walk' && (
            <span className={'posture ' + g.gait}>
              <Footprints size={15} />
              {g.sprinting ? 'Sprint' : 'Crouched'}
            </span>
          )}
        </div>
        <div className="hp">
          <i style={{ width: a.hp + '%' }} />
        </div>
        <small>
          <b className={bleeding(a) ? 'bleeding' : ''}>
            {bleeding(a) ? 'H · Bleeding' : 'H · Field care'}
          </b>{' '}
          · Parts ×{total(g.store, 'parts')}
        </small>
      </div>
      <div className="rounds">
        <b>{g.spec?.name ?? (g.knife ? 'Knife' : 'Unarmed')}</b>
        <strong>{count(g.mag)}</strong> / {count(g.reserve)}
        <small>
          {g.spec?.supply && defs[g.spec.supply].name} · Loaded / spare · R Reload · F Knife
        </small>
      </div>
      {g.inside ? (
        <div className="prompt extracting">
          Extracting · {Math.ceil((1 - g.progress) * 3)} s
          <div className="hp">
            <i style={{ width: g.progress * 100 + '%' }} />
          </div>
        </div>
      ) : status ? (
        <div className="prompt">{status}</div>
      ) : null}
      <div
        hidden={!!g.vault}
        className={
          'crosshair ' + (injured(a, 'dominant') ? 'impaired ' : '') + (g.hit > 0 ? 'hit' : '')
        }
        style={{ left: cursor.x, top: cursor.z, width: g.spread * 2, height: g.spread * 2 }}
      >
        <i />
        <i />
        <i />
        <i />
        <b />
      </div>
      {g.held && !g.sprinting && !g.vault && !!g.weapon && (
        <span
          className="range"
          style={{ left: Math.max(32, Math.min(innerWidth - 32, cursor.x)), top: rangeTop }}
        >
          {g.distance.toFixed(1)} m
        </span>
      )}
    </div>
  )
}
export default function Game() {
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<View | null>(null),
    game = useRef<Raid | null>(null)
  const [loaded, setLoaded] = useState(false),
    [error, setError] = useState('')
  const [stock, setStock] = useState<Store>(() => migrate())
  const [stash, setStash] = useState(false),
    [help, setHelp] = useState(false),
    [muted, setMuted] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const [result, setResult] = useState<Raid | null>(null)
  const [, redraw] = useState(0)
  const pause = useRef(false),
    audio = useRef<AudioContext | null>(null),
    sample = useRef<AudioBuffer | null>(null),
    silent = useRef(false)
  const cursor = useRef(point(0, 0))
  const g = game.current
  function persist(s: Store) {
    try {
      localStorage.setItem(saveKey, JSON.stringify(s))
    } catch {
      setError('Could not save your stash. Check browser storage.')
      return false
    }
    setStock(s)
    setError('')
    return true
  }
  function closePanel() {
    if (game.current) game.current.panel = null
    setStash(false)
    redraw((n) => n + 1)
  }
  function sound(freq: number, dur: number, noise = false) {
    const ctx = audio.current
    if (!ctx || silent.current) return
    const env = ctx.createGain(),
      t = ctx.currentTime
    env.gain.setValueAtTime(0.14, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    env.connect(ctx.destination)
    if (noise) {
      const n = ctx.createBufferSource(),
        buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
      const arr = buf.getChannelData(0)
      for (let i = 0; i < arr.length; i++) arr[i] = Math.random() * 2 - 1
      n.buffer = buf
      n.connect(env)
      n.start()
    }
    const osc = ctx.createOscillator()
    osc.frequency.value = freq
    osc.connect(env)
    osc.start()
    osc.stop(t + dur)
  }
  function toggleHelp(open: boolean) {
    pause.current = open
    setHelp(open)
    if (game.current) {
      game.current.mapOpen = false
      game.current.held = false
      game.current.keys.clear()
    }
  }
  function toggleMap() {
    const r = game.current
    if (!r || pause.current) return
    r.mapOpen = !r.mapOpen
    r.held = false
    r.aim = 0
    r.keys.clear()
    redraw((n) => n + 1)
  }
  function start() {
    if (!loaded || game.current) return
    if (window.AudioContext) audio.current ??= new AudioContext()
    sound(188, 0.23)
    cursor.current = point(innerWidth / 2, innerHeight * 0.32)
    void audio.current?.resume()
    const raid = new Raid(
      stock,
      sound,
      (source) => {
        if (silent.current || !audio.current || !game.current) return
        if (sample.current) playShot(audio.current, sample.current, game.current.hero, source)
        else sound(85, 0.21, true)
      },
      (source, gait) => {
        if (audio.current && !silent.current && game.current)
          playStep(audio.current, game.current.hero, source, gait)
      },
    )
    if (!persist(settle(stock, false))) return
    game.current = raid
    setStash(false)
  }
  useEffect(() => {
    let active = true,
      frame = 0,
      last = 0
    try {
      const s = readStore(localStorage)
      persist(s)
    } catch {
      setError('Could not read the local stash. Your existing save is unchanged.')
    }
    const updateAim = (dt = 0) => {
      const r = game.current
      if (!r || r.panel || r.mapOpen) return
      const { x, z } = cursor.current
      r.camera.advance(dt, r.aimingCamera)
      // Base scale drives pan, current scale drives the cursor and the reticle.
      r.aimAt(
        r.camera.offset(x, z, innerWidth, innerHeight),
        dt,
        r.camera.offset(x, z, innerWidth, innerHeight, false),
      )
    }
    const draw = (now: number) => {
      const r = game.current,
        v = view.current!
      const dt = Math.min(0.09, (now - last) / 1000)
      frame = requestAnimationFrame(draw)
      if ((!r && dt < 1 / 30) || pause.current || r?.mapOpen || r?.panel) {
        if (pause.current || r?.mapOpen || r?.panel) last = now
        return
      }
      last = now
      if (r) {
        updateAim(dt)
        r.tick(dt)
        if (r.done) {
          if (r.hero.hp) setUnsaved(!persist(settle(r.store, true)))
          sound(r.hero.hp ? 640 : 76, 0.66)
          setResult(r)
          game.current = null
        }
        redraw((n) => n + 1)
      }
      v.draw(game.current, now / 1000)
    }
    Promise.all([
      makeView(canvas.current!),
      loadShot().catch((e) => {
        console.warn('Fallback audio', e)
        return null
      }),
    ])
      .then(([v, buffer]) => {
        if (!active) return v.dispose()
        sample.current = buffer
        view.current = v
        v.draw(null, 0)
        setLoaded(true)
        frame = requestAnimationFrame(draw)
      })
      .catch((e) => {
        console.error(e)
        if (active) setError('Could not start Three.js. Check WebGL 2 and reload.')
      })
    const move = (e: MouseEvent) => {
      if (game.current?.panel || game.current?.mapOpen || pause.current) return
      cursor.current = point(e.clientX, e.clientY)
      updateAim()
    }
    const down = (e: MouseEvent) => {
      const r = game.current
      if (!r || r.panel || r.mapOpen || pause.current || e.target !== canvas.current) return
      move(e)
      if (e.button === 2) r.held = true
      if (!e.button && view.current) {
        // Sample inside the visible circle in CSS pixels before unprojection.
        const offset = sampleReticle(r.spread)
        r.attack(
          false,
          r.camera.offset(e.clientX + offset.x, e.clientY + offset.z, innerWidth, innerHeight),
        )
      }
    }
    const up = (e: MouseEvent) => {
      if (game.current && e.button === 2) {
        game.current.held = false
        game.current.aim = 0
      }
    }
    const keydown = (e: KeyboardEvent) => {
      if (
        game.current?.panel === 'health' &&
        (e.code === 'KeyH' || e.code === 'Escape') &&
        !e.repeat
      )
        return closePanel()
      if (document.querySelector('.locker') || game.current?.panel) return
      if (e.code === 'Space' && game.current && !game.current.mapOpen && !pause.current)
        e.preventDefault()
      if (e.repeat) return
      if (e.code === 'KeyM' || (e.code === 'Escape' && game.current?.mapOpen)) {
        toggleMap()
        return
      }
      if (game.current?.mapOpen) return
      if (e.code === 'Escape') {
        toggleHelp(!pause.current)
        return
      }
      if (game.current && !pause.current) {
        game.current.keys.add(e.code)
        game.current.press(e.code)
        if (game.current.panel) redraw((n) => n + 1)
      }
    }
    const keyup = (e: KeyboardEvent) => game.current?.keys.delete(e.code)
    const blur = () => {
      if (game.current && !game.current.panel) toggleHelp(true)
    }
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('mousedown', down)
    window.addEventListener('mouseup', up)
    window.addEventListener('mousemove', move)
    window.addEventListener('blur', blur)
    return () => {
      active = false
      cancelAnimationFrame(frame)
      view.current?.dispose()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('mousedown', down)
      window.removeEventListener('mouseup', up)
      window.removeEventListener('mousemove', move)
      window.removeEventListener('blur', blur)
    }
  }, [])
  return (
    <main className={g ? 'raid' : ''} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvas} />
      <div className="veil" />
      {!g ? (
        <>
          <header>
            <Logo />
            <div className="divider" /> <span>Operations base</span>
            <div className="actions">
              <small>
                <i /> Local
              </small>
              <button
                aria-label="Sound"
                onClick={() => {
                  silent.current = !muted
                  setMuted(!muted)
                }}
              >
                {muted ? <VolumeX /> : <Volume2 />}
              </button>
              <button onClick={() => toggleHelp(true)}>
                <Keyboard /> Controls
              </button>
            </div>
          </header>
          <section className="base">
            <div className="intro">
              <div className="eyebrow">
                <MapPin size={17} /> Sector 01 <i />
              </div>
              <h1>Ash Forest</h1>
              <p>Gather supplies and reach an extraction point.</p>
            </div>
            <aside>
              <div className="content">
                <div className="sub">
                  Loadout <span>Extractions · {stock.wins}</span>
                </div>
                {slots.map((slot) => {
                  const p = worn(stock, slot)
                  return (
                    <div key={slot} className="item">
                      {p ? <Art id={p.kind} /> : <Box className="art" />}
                      <div>
                        <b>{p ? defs[p.kind].name : slot}</b>
                        <small>
                          {p ? describe(p) : 'Empty'}
                          {p && defs[p.kind].supply
                            ? ' + ' + total(stock, defs[p.kind].supply!) + ' carried'
                            : ''}
                        </small>
                      </div>
                      <span className="equipped">{slot}</span>
                    </div>
                  )
                })}
                <button
                  className="manage"
                  onClick={() => setStash(true)}
                  disabled={!loaded || !!error}
                >
                  <Backpack />
                  Stash & equipment <ChevronRight />
                </button>
                <p className="hint">
                  {!stock.items.some((p) => p.area === 'pack')
                    ? 'Empty pack · Open Stash & equipment to prepare.'
                    : 'Death or leaving the raid costs all carried gear.'}
                </p>
                <button className="enter" onClick={start} disabled={!loaded || !!error}>
                  {loaded ? 'Start raid' : 'Preparing sector…'} <ArrowRight />
                </button>
              </div>
            </aside>
          </section>
        </>
      ) : (
        <Hud g={g} v={view.current!} cursor={cursor.current} />
      )}
      {g?.panel === 'health' ? (
        <Aid game={g} close={closePanel} />
      ) : (
        (stash || g?.panel) && (
          <Locker
            source={g?.panel ?? 'base'}
            corpse={g?.loot.find((p) => p.area === g.panel)?.corpse}
            store={g?.store ?? stock}
            change={(s) => {
              if (g) {
                g.changeInventory(s)
                redraw((n) => n + 1)
              } else persist(s)
            }}
            close={closePanel}
          />
        )
      )}
      {g?.mapOpen && <SectorMap raid={g} close={toggleMap} />}
      {result && (
        <div className="overlay">
          <article className={result.hero.hp ? '' : 'lost'}>
            {result.hero.hp ? <Check /> : <Skull />}
            <h2>{result.hero.hp ? 'Extraction complete' : 'You died'}</h2>
            <p>
              {unsaved
                ? 'Loot is still in memory. Retry saving before closing this page.'
                : result.hero.hp
                  ? 'Your loadout and loot are back at base.'
                  : 'You lost your carried gear and loot.'}
            </p>
            {!unsaved && (
              <div className="stats">
                {clock(result.time)} · {result.kills} kills ·{' '}
                {result.hero.hp ? total(result.store, 'parts') : 0} parts saved
              </div>
            )}
            {unsaved ? (
              <button
                className="enter"
                onClick={() => setUnsaved(!persist(settle(result.store, true)))}
              >
                Retry save
              </button>
            ) : (
              <button className="enter" onClick={() => setResult(null)}>
                Return to base <ChevronRight />
              </button>
            )}
          </article>
        </div>
      )}
      {help && (
        <div className="overlay">
          <article>
            <button aria-label="Close" className="close" onClick={() => toggleHelp(false)}>
              <X />
            </button>
            <h2>{g ? 'Paused' : 'Controls'}</h2>
            {controls.map(([k, a]) => (
              <div key={k} className="key">
                <kbd>{k}</kbd>
                {a}
              </div>
            ))}
            <p>
              Turn toward loot to reveal it. Stand still and hold right click to focus. Press E at
              the amber crate and drag loot to your pack. Follow the green arrow and stay inside the
              exit for 3 seconds.
            </p>
            <button className="enter" onClick={() => toggleHelp(false)}>
              {g ? 'Resume' : 'Got it'}
              <ArrowRight />
            </button>
            {g && (
              <button
                className="abandon"
                onClick={() => {
                  if (game.current) {
                    game.current.hero.hp = 0
                    toggleHelp(false)
                  }
                }}
              >
                Leave and lose gear
              </button>
            )}
          </article>
        </div>
      )}
      {error && <div className="error">{error}</div>}
    </main>
  )
}
