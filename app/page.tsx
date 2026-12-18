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
  Minus,
  Plus,
  Radio,
  Skull,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { dist, initial, Kit, pack, point, Raid, Stock, subtract, sampleReticle } from './raid'
import { line } from './world'
import { SectorMap } from './sector-map'
import { makeView } from './scene'
import { loadShot, playShot, playStep } from './audio'
import { Art, Item, names } from './items'

const key = 'umbria.stash.1'
type View = Awaited<ReturnType<typeof makeView>>
const controls = [
  ['W A S D', 'Moverse'],
  ['Ratón', 'Orientar al personaje'],
  ['Clic derecho', 'Mantener para apuntar'],
  ['Clic izquierdo', 'Disparar'],
  ['C', 'Agacharse o levantarse'],
  ['Mayús', 'Mantener para esprintar'],
  ['Espacio', 'Saltar una valla o un capó'],
  ['R', 'Recargar'],
  ['F', 'Usar cuchillo'],
  ['H', 'Curarse'],
  ['E', 'Recoger botín o registrar cadáver'],
  ['M', 'Mapa y salidas'],
  ['Esc', 'Pausa y controles'],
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
  const a = g.hero,
    b = g.bag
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
    ? 'Saltando · Arma guardada'
    : g.reload > 0
      ? 'Recargando…'
      : near
        ? near.corpse
          ? '[ E ]  Registrar cadáver'
          : '[ E ]  Recoger botín'
        : jump
          ? '[ Espacio ]  Saltar ' + (jump.kind === 'rail' ? 'valla' : 'capó')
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
      data-pan={Math.hypot(g.look.x, g.look.z).toFixed(2)}
      data-mag={g.mag}
      data-slash={a.slash > 0}
      data-vault={!!g.vault}
      data-rise={a.rise.toFixed(2)}
      data-ready={!g.vault && g.cooldown <= 0 && g.reload === 0}
    >
      <div className="blood" style={{ opacity: Math.max(g.damage * 2, a.hp < 35 ? 0.36 : 0) }} />
      <div className="location">
        <MapPin size={19} />
        Bosque de Ceniza <span>{clock(g.time)}</span>
      </div>
      <div className="tips">
        <kbd>M</kbd> Mapa <kbd>ESC</kbd> Pausa y controles
      </div>
      <div className="legend">
        <kbd>WASD</kbd> Mover <kbd>C</kbd> Agacharse <kbd>Mayús</kbd> Esprintar <kbd>E</kbd> Botín{' '}
        <kbd>Der.</kbd> Apuntar <kbd>Izq.</kbd> Disparar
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
        if (p.open || dist(a, p) > 9) return null
        const s = v.screen(p, p.corpse ? 1.06 : 1.39)
        const Icon = p.corpse ? Skull : Box
        return <Icon className="tag" size={18} key={i} style={{ left: s.x, top: s.z }} />
      })}
      {g.enemies.map((e, i) => {
        if (e.hp <= 0 || dist(e, a) > 12 || !line(e, a)) return null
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
          {a.hp}
          <span>/ 100</span>
          {!g.vault && g.gait !== 'walk' && (
            <span className={'posture ' + g.gait}>
              <Footprints size={15} />
              {g.sprinting ? 'Esprint' : 'Agachado'}
            </span>
          )}
        </div>
        <div className="hp">
          <i style={{ width: a.hp + '%' }} />
        </div>
        <small>
          H &nbsp; Curas ×{b.meds} &nbsp; · &nbsp; Piezas ×{b.parts}
        </small>
      </div>
      <div className="rounds">
        <b>{b.guns ? 'M1911' : b.knives ? 'Cuchillo' : 'Sin arma'}</b>
        <strong>{count(g.mag)}</strong> / {count(b.ammo)}
        <small>R &nbsp; Recargar &nbsp; · &nbsp; F &nbsp; Cuchillo</small>
      </div>
      {g.inside ? (
        <div className="prompt extracting">
          Extrayendo · {Math.ceil((1 - g.progress) * 3)} s
          <div className="hp">
            <i style={{ width: g.progress * 100 + '%' }} />
          </div>
        </div>
      ) : status ? (
        <div className="prompt">{status}</div>
      ) : null}
      <div
        hidden={!!g.vault}
        className={'crosshair ' + (g.hit > 0 ? 'hit' : '')}
        style={{ left: cursor.x, top: cursor.z, width: g.spread * 2, height: g.spread * 2 }}
      >
        <i />
        <i />
        <i />
        <i />
        <b />
      </div>
      {g.held && !g.sprinting && !g.vault && !!b.guns && (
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
  const [stock, setStock] = useState(initial),
    [kit, setKit] = useState<Kit>(pack(initial))
  const [stash, setStash] = useState(false),
    [help, setHelp] = useState(false),
    [muted, setMuted] = useState(false)
  const [result, setResult] = useState<Raid | null>(null)
  const [, redraw] = useState(0)
  const pause = useRef(false),
    audio = useRef<AudioContext | null>(null),
    sample = useRef<AudioBuffer | null>(null),
    silent = useRef(false)
  const cursor = useRef(point(0, 0))
  const g = game.current
  function persist(s: Stock, nextKit = pack(s)) {
    try {
      localStorage.setItem(key, JSON.stringify(s))
    } catch {
      setError('Activa el almacenamiento local para guardar el alijo.')
      return false
    }
    setStock(s)
    setKit(nextKit)
    return true
  }
  function restock(id: 'ammo' | 'knives' | 'guns') {
    const updated = { ...stock, [id]: stock[id] + (id === 'ammo' ? 14 : 1) }
    // Only auto-equip an item that was out of stock. Keep the rest of the loadout.
    persist(updated, stock[id] === 0 ? { ...kit, [id]: pack(updated)[id] } : kit)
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
    if (!loaded || game.current || !persist(subtract(stock, kit))) return
    if (window.AudioContext) audio.current ??= new AudioContext()
    sound(188, 0.23)
    cursor.current = point(innerWidth / 2, innerHeight * 0.32)
    void audio.current?.resume()
    game.current = new Raid(
      kit,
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
    setStash(false)
  }
  useEffect(() => {
    let active = true,
      frame = 0,
      last = 0
    try {
      const s: Stock = JSON.parse(localStorage.getItem(key) || 'null') || initial
      setStock(s)
      setKit(pack(s))
    } catch {
      setError('No se pudo leer el alijo local.')
    }
    const updateAim = (dt = 0) => {
      const r = game.current
      if (!r || r.mapOpen) return
      if (view.current) r.aimAt(view.current.cursorOffset(cursor.current.x, cursor.current.z), dt)
    }
    const draw = (now: number) => {
      const r = game.current,
        v = view.current!
      const dt = Math.min(0.09, (now - last) / 1000)
      frame = requestAnimationFrame(draw)
      if ((!r && dt < 1 / 30) || pause.current || r?.mapOpen) {
        if (pause.current || r?.mapOpen) last = now
        return
      }
      last = now
      if (r) {
        updateAim(dt)
        r.tick(dt)
        if (r.done) {
          if (r.hero.hp) {
            const s: Stock = JSON.parse(localStorage.getItem(key)!)
            persist({
              guns: s.guns + r.bag.guns,
              knives: s.knives + r.bag.knives,
              ammo: s.ammo + r.bag.ammo + r.mag,
              meds: s.meds + r.bag.meds,
              parts: s.parts + r.bag.parts,
              wins: s.wins + 1,
            })
          }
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
        console.warn('Audio de reserva', e)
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
        if (active) setError('No se pudo iniciar Three.js. Comprueba WebGL 2 y vuelve a cargar.')
      })
    const move = (e: MouseEvent) => {
      cursor.current = point(e.clientX, e.clientY)
      updateAim()
    }
    const down = (e: MouseEvent) => {
      const r = game.current
      if (!r || r.mapOpen || pause.current || e.target !== canvas.current) return
      move(e)
      if (e.button === 2) r.held = true
      if (!e.button && view.current) {
        // Sample inside the visible circle in CSS pixels before isometric unprojection.
        const offset = sampleReticle(r.spread)
        r.attack(false, view.current.cursorOffset(e.clientX + offset.x, e.clientY + offset.z))
      }
    }
    const up = (e: MouseEvent) => {
      if (game.current && e.button === 2) {
        game.current.held = false
        game.current.aim = 0
      }
    }
    const keydown = (e: KeyboardEvent) => {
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
      }
    }
    const keyup = (e: KeyboardEvent) => game.current?.keys.delete(e.code)
    const blur = () => {
      if (game.current) toggleHelp(true)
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
            <div className="divider" /> <span>Base de operaciones</span>
            <div className="actions">
              <small>
                <i /> Local
              </small>
              <button
                aria-label="Sonido"
                onClick={() => {
                  silent.current = !muted
                  setMuted(!muted)
                }}
              >
                {muted ? <VolumeX /> : <Volume2 />}
              </button>
              <button onClick={() => toggleHelp(true)}>
                <Keyboard /> Controles
              </button>
            </div>
          </header>
          <section className="base">
            <div className="intro">
              <div className="eyebrow">
                <MapPin size={17} /> Sector 01 <i />
              </div>
              <h1>Bosque de Ceniza</h1>
              <p>Recoge suministros y alcanza la zona de extracción.</p>
            </div>
            <aside>
              <nav>
                <button className={!stash ? 'selected' : ''} onClick={() => setStash(false)}>
                  <Backpack />
                  Equipo
                </button>
                <button className={stash ? 'selected' : ''} onClick={() => setStash(true)}>
                  <Box />
                  Alijo
                </button>
              </nav>
              <div className="content">
                <div className="sub">
                  <span>{stash ? 'Reservas en base' : 'Equipo de salida'}</span>
                  <span>{stash ? 'Total' : 'Cantidad'}</span>
                </div>
                {(Object.keys(names) as Item[])
                  .filter((id) => stash || id !== 'parts')
                  .map((id) => {
                    const equipped = id === 'parts' ? 0 : kit[id]
                    const adjustable = id === 'ammo' || id === 'meds'
                    const change = (n: number) => setKit({ ...kit, [id]: equipped + n })
                    return (
                      <div key={id} className="item">
                        <Art id={id} />
                        <div>
                          <b>{names[id]}</b>
                          <small>
                            {stash
                              ? id === 'parts'
                                ? 'Material recuperado'
                                : 'Disponible'
                              : id === 'guns'
                                ? 'Pistola'
                                : id === 'knives'
                                  ? 'Cuerpo a cuerpo'
                                  : stock[id] + ' en alijo'}
                          </small>
                        </div>
                        {stash ? (
                          <div className="reserve">
                            {(id === 'ammo' ||
                              id === 'knives' ||
                              (id === 'guns' && !stock.guns)) && (
                              <button
                                aria-label={
                                  id === 'ammo'
                                    ? 'Añadir 14 balas al alijo'
                                    : id === 'knives'
                                      ? 'Añadir un cuchillo al alijo'
                                      : 'Añadir una M1911 al alijo'
                                }
                                onClick={() => restock(id)}
                              >
                                <Plus /> {id === 'ammo' ? '14 balas' : '1'}
                              </button>
                            )}
                            <strong aria-live="polite">{count(stock[id])}</strong>
                          </div>
                        ) : adjustable ? (
                          <div className="step">
                            <button
                              aria-label={'Quitar ' + names[id]}
                              disabled={!equipped}
                              onClick={() => change(-1)}
                            >
                              <Minus />
                            </button>
                            {count(equipped)}
                            <button
                              aria-label={'Añadir ' + names[id]}
                              disabled={equipped >= Math.min(stock[id], id === 'ammo' ? 21 : 4)}
                              onClick={() => change(1)}
                            >
                              <Plus />
                            </button>
                          </div>
                        ) : equipped ? (
                          <span className="equipped">
                            <Check size={15} /> Equipado
                          </span>
                        ) : (
                          <small>Agotado</small>
                        )}
                      </div>
                    )
                  })}
                {stash ? (
                  <div className="stats">
                    <Radio size={16} /> Extracciones completadas <b>{stock.wins}</b>
                  </div>
                ) : (
                  <>
                    <p className="hint">Si mueres o abandonas, pierdes lo que llevas.</p>
                    <button className="enter" onClick={start} disabled={!loaded || !!error}>
                      {loaded ? 'Iniciar incursión' : 'Preparando sector…'}
                      <ArrowRight />
                    </button>
                  </>
                )}
              </div>
            </aside>
          </section>
        </>
      ) : (
        <Hud g={g} v={view.current!} cursor={cursor.current} />
      )}
      {g?.mapOpen && <SectorMap raid={g} close={toggleMap} />}
      {result && (
        <div className="overlay">
          <article className={result.hero.hp ? '' : 'lost'}>
            {result.hero.hp ? <Check /> : <Skull />}
            <h2>{result.hero.hp ? 'Extracción completa' : 'Has muerto'}</h2>
            <p>
              {result.hero.hp
                ? 'El equipo y el botín están en tu alijo.'
                : 'Has perdido el equipo y el botín de la incursión.'}
            </p>
            <div className="stats">
              {clock(result.time)} · {result.kills} bajas · {result.hero.hp ? result.bag.parts : 0}{' '}
              piezas guardadas
            </div>
            <button className="enter" onClick={() => setResult(null)}>
              Volver a la base <ChevronRight />
            </button>
          </article>
        </div>
      )}
      {help && (
        <div className="overlay">
          <article>
            <button aria-label="Cerrar" className="close" onClick={() => toggleHelp(false)}>
              <X />
            </button>
            <h2>{g ? 'Pausa' : 'Controles'}</h2>
            {controls.map(([k, a]) => (
              <div key={k} className="key">
                <kbd>{k}</kbd>
                {a}
              </div>
            ))}
            <p>
              La retícula se cierra al apuntar sin moverte. Sigue la flecha verde y permanece 3 s en
              el círculo para salir.
            </p>
            <button className="enter" onClick={() => toggleHelp(false)}>
              {g ? 'Continuar' : 'Entendido'}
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
                Abandonar y perder equipo
              </button>
            )}
          </article>
        </div>
      )}
      {error && <div className="error">{error}</div>}
    </main>
  )
}
