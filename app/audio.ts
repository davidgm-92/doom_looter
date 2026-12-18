import { dist, pace, type Gait, type Point } from './raid'
import { line, road, seeded } from './world'

// Two heel impacts, a soft low thud and individual grains of dirt or leaves.
const steps = new WeakMap<AudioContext, AudioBuffer[]>()
function makeStep(ctx: AudioContext, variant: number) {
  const rand = seeded(281 + variant)
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.32), ctx.sampleRate)
  const data = buf.getChannelData(0)
  const leaves = variant >= 3
  let low = 0,
    mid = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate
    const n = rand() * 2 - 1
    low += (n - low) * 0.042
    mid += (n - mid) * 0.26
    const heel = Math.min(1, t * 280) * Math.exp(-t * 27)
    const toe = t < 0.069 ? 0 : Math.min(1, (t - 0.069) * 95) * Math.exp(-18 * (t - 0.069))
    data[i] = (low * 2.35 + mid * 0.28) * heel + (mid * 0.38 + n * (leaves ? 0.125 : 0.055)) * toe
  }
  for (let j = 0; j < (leaves ? 73 : 35); j++) {
    const start = Math.floor(rand() ** 1.5 * ctx.sampleRate * 0.182)
    const amp = 0.16 * rand()
    for (let i = 0; i < 320; i++) data[start + i] += (rand() * 2 - 1) * amp * Math.exp(-i / 55)
  }
  return buf
}
export function playStep(ctx: AudioContext, listener: Point, source: Point, gait: Gait) {
  if (!steps.has(ctx))
    steps.set(
      ctx,
      Array.from({ length: 6 }, (_, i) => makeStep(ctx, i)),
    )
  const d = dist(listener, source)
  const node = ctx.createBufferSource(),
    gain = ctx.createGain(),
    pan = ctx.createStereoPanner()
  const index = (road(source.x, source.z) < 2 ? 0 : 3) + Math.floor(Math.random() * 3)
  node.buffer = steps.get(ctx)![index]
  node.playbackRate.value = (gait === 'sprint' ? 0.86 : 0.93) + Math.random() * 0.14
  const own = listener === source
  gain.gain.value = own
    ? pace[gait].volume
    : 0.19 * Math.max(0, 1 - d / 11) * (line(source, listener) ? 1 : 0.35)
  pan.pan.value = own
    ? 0
    : (0.68 * (source.x - listener.x - (source.z - listener.z))) / (Math.SQRT2 * Math.max(d, 1))
  node.connect(pan).connect(gain).connect(ctx.destination)
  node.start()
}

// Weapons_Handun_Shot by unfa, CC0. See README for the original source.
export async function loadShot() {
  const response = await fetch('/audio/disparo.mp3')
  if (!response.ok) throw Error('Audio HTTP ' + response.status)
  const decoder = new OfflineAudioContext(2, 1, 48000)
  return decoder.decodeAudioData(await response.arrayBuffer())
}

export function playShot(ctx: AudioContext, buffer: AudioBuffer, listener: Point, source?: Point) {
  const d = source ? dist(listener, source) : 0
  // Project the relative position onto the horizontal axis of the isometric view.
  const pan = source
    ? (source.x - listener.x - (source.z - listener.z)) / (Math.SQRT2 * Math.max(d, 1))
    : 0
  const shot = ctx.createBufferSource()
  shot.buffer = buffer
  shot.playbackRate.value = (source ? 0.93 : 1) + (Math.random() - 0.5) * 0.054
  const volume = source ? 0.57 / (1 + d * 0.1) : 0.76
  function tap(seconds: number, level: number, side: number, hz: number) {
    const delay = ctx.createDelay(0.5)
    delay.delayTime.value = seconds
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = hz
    const pos = ctx.createStereoPanner()
    pos.pan.value = side
    const gain = ctx.createGain()
    gain.gain.value = volume * level
    shot.connect(delay).connect(filter).connect(pos).connect(gain).connect(ctx.destination)
  }
  tap(0, 1, pan * 0.76, source ? 7300 : 18500)
  // Short, progressively darker outdoor reflections.
  tap(0.074, 0.16, -0.52, 4700)
  tap(0.136, 0.102, 0.63, 3050)
  tap(0.231, 0.057, -0.22, 1700)
  shot.start()
}
