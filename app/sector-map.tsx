import { useEffect, useRef } from 'react'
import { Map as MapIcon, X, LogOut } from 'lucide-react'
import { houses, trees, rails, cars, dist, limit, exits, road, seeded, type Point } from './world'
import type { Raid } from './raid'

// Rotate the chart to match the four screen movement keys, without camera foreshortening.
const span = limit * 2
const pos = (p: Point) => ({
  left: 50 + ((p.x - p.z) * 49) / span + '%',
  top: 50 + ((p.x + p.z) * 49) / span + '%',
})
function chart(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!,
    n = canvas.width
  const image = c.createImageData(n, n),
    rng = seeded(457)
  const scale = (0.49 * n) / span
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x - n / 2) / scale,
        v = (y - n / 2) / scale
      const a = (u + v) * 0.5,
        b = (v - u) * 0.5
      if (Math.max(Math.abs(a), Math.abs(b)) > limit) continue
      const h =
        Math.sin(0.14 * a + Math.sin(0.21 * b)) +
        Math.cos(0.17 * b - 0.07 * a) +
        0.3 * Math.sin((a + b) * 0.34)
      const f = (rng() - 0.5) * 12 + h * 4 + (Math.abs(h * 3 - Math.round(h * 3)) < 0.055 ? 14 : 0)
      const r = road(a, b)
      const color = r < 1.38 ? [139, 126, 91] : r < 1.83 ? [65, 66, 50] : [53, 74, 60]
      image.data.set([color[0] + f, color[1] + f, color[2] + f, 255], 4 * (x + y * n))
    }
  c.putImageData(image, 0, 0)
  c.translate(n / 2, n / 2)
  c.transform(scale, scale, -scale, scale, 0, 0)
  c.beginPath()
  c.rect(-limit, -limit, span, span)
  c.clip()
  for (const p of trees) {
    c.fillStyle = rng() > 0.5 ? '#112e2580' : '#17291f88'
    c.beginPath()
    c.arc(p.x, p.z, p.scale * 1.8, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#74856666'
    c.beginPath()
    c.arc(p.x - 0.35, p.z - 0.35, p.scale * 0.88, 0, 2 * Math.PI)
    c.fill()
  }
  c.lineWidth = 0.21
  c.strokeStyle = '#e2d5a040'
  for (let i = -limit; i <= limit; i += 16) {
    c.beginPath()
    c.moveTo(i, -limit)
    c.lineTo(i, limit)
    c.moveTo(-limit, i)
    c.lineTo(limit, i)
    c.stroke()
  }
  c.fillStyle = '#d5ccab'
  c.strokeStyle = '#20281e'
  c.lineWidth = 0.44
  for (const p of houses) {
    c.fillRect(p.x - 3.5, p.z - 2.5, 7, 5)
    c.strokeRect(p.x - 3.5, p.z - 2.5, 7, 5)
  }
  c.fillStyle = '#ad7960'
  for (const p of cars) c.fillRect(p.x - 1, p.z - 2.2, 2, 4.4)
  c.fillStyle = '#95896b'
  for (const p of rails) c.fillRect(p.x - 2, p.z, 4, 0.5)
  c.strokeStyle = '#d2c19d'
  c.lineWidth = 0.65
  c.strokeRect(-limit, -limit, span, span)
}
export function SectorMap({ raid, close }: { raid: Raid; close: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    chart(ref.current!)
  }, [])
  const hero = raid.hero
  return (
    <div role="dialog" aria-modal="true" aria-label="Mapa del sector" className="atlas">
      <section>
        <div className="mapHeading">
          <MapIcon size={22} />
          Bosque de Ceniza
          <button onClick={close} aria-label="Cerrar mapa">
            <X />
          </button>
        </div>
        <div className="mapBody">
          <div className="chart">
            <canvas width={1050} height={1050} ref={ref} />
            {exits.map((e) => (
              <span className="exitPin" key={e.code} style={pos(e)}>
                {e.code}
              </span>
            ))}
            <div className="playerPin" aria-label="Tu ubicación" style={pos(hero)}>
              <i style={{ transform: 'rotate(' + (Math.PI * 0.75 - hero.yaw) + 'rad)' }} />
            </div>
          </div>
          <div className="mapKey">
            <div className="where">
              <i /> Tu ubicación
            </div>
            <h3>Extracciones</h3>
            {exits.map((e) => (
              <div key={e.code} className="exitRow">
                <span>{e.code}</span>
                <b>{e.name}</b>
                <small>{Math.ceil(dist(hero, e))} m</small>
              </div>
            ))}
            <p>
              <LogOut size={15} /> La flecha indica la salida más cercana.
            </p>
          </div>
        </div>
        <footer>
          <span>Sector 01 · 128 × 128 m</span>
          <span>
            En pausa &nbsp; <kbd>M</kbd> Cerrar
          </span>
        </footer>
      </section>
    </div>
  )
}
