import * as T from 'three'
import { visible } from './vision'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { actor, Actor, Raid } from './raid'
import { posture, legPose, hipHeight, viewHalfHeight } from './pose'
import {
  cars,
  exits,
  houses,
  point,
  rails,
  road,
  seeded,
  trees,
  patrols,
  boxes,
  caches,
  shelters,
  shelterWalls,
  insideShelter,
  dist,
  terrain,
  limit,
} from './world'

const models = [
  'refugio',
  'familiar',
  'viajero',
  'stalker',
  'muslo',
  'espinilla',
  'bota',
  'caja',
  'abeto',
  'm1911',
  'hoja',
]
const rand = seeded(281)
function texture(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = el.height = size
  draw(el.getContext('2d')!)
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  return map
}
function soil() {
  const size = 2304
  return texture(size, (c) => {
    const data = c.createImageData(size, size)
    for (let i = 0; i < size ** 2; i++) {
      const x = ((i % size) / size - 0.5) * terrain,
        z = (Math.floor(i / size) / size - 0.5) * terrain
      const f =
        Math.sin(x * 3 + Math.cos(z * 4)) + Math.sin(z * 1.6) + Math.sin(z * 7 + x * 5) * 0.4
      const d = road(x, z) + f * 0.08 + rand() * 0.21
      const track = Math.max(0, Math.min(1, (2.25 - d) * 2.8))
      const n =
        (rand() - 0.5) * 24 +
        f * 3 +
        Math.sin(z * 0.7 + x * 0.56) * 6 +
        Math.cos(z * 1.3 - x) * 5 -
        (Math.abs(d - 0.98) < 0.15 ? 14 : 0)
      data.data.set([64 + track * 60 + n, 72 + track * 30 + n, 57 + track * 22 + n, 255], i * 4)
    }
    c.putImageData(data, 0, 0)
    for (let i = 0; i < 150000; i++) {
      const x = rand() * size,
        y = rand() * size
      c.fillStyle = ['#a1946955', '#2a282065', '#b67a455e', '#101a1f33'][i % 4]
      c.beginPath()
      c.ellipse(x, y, rand() * 3 + 0.4, 0.8 + rand(), rand() * 4, 0, Math.PI * 2)
      c.fill()
    }
  })
}
function halo() {
  return texture(128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(0.24, '#ffffffaa')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
export async function makeView(canvas: HTMLCanvasElement) {
  const loader = new GLTFLoader()
  const geo: Record<string, T.BufferGeometry> = {}
  await Promise.all(
    models.map(async (n) => {
      const { scene } = await loader.loadAsync('/models/' + n + '.glb')
      scene.traverse((m) => {
        if (m instanceof T.Mesh) geo[n] = m.geometry
      })
      if (!geo[n]?.attributes.color) throw Error(n)
    }),
  )
  canvas.dataset.assets = models.join(',')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.BasicShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene(),
    base = new T.Group(),
    field = new T.Group()
  scene.add(base, field)
  const menu = new T.PerspectiveCamera(36, 1, 0.05, 110)
  const cam = new T.OrthographicCamera(-12, 12, 8, -8, 0.1, 95)
  cam.position.set(18, 22.7, 18)
  cam.lookAt(0, 0.8, 0)
  const key = new T.DirectionalLight(0xffdfaa, 2.25)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    near: 1,
    far: 106,
  })
  key.shadow.normalBias = 0.036
  key.shadow.bias = -0.0002
  const ambient = new T.HemisphereLight(0xd0edf7, 0x787263, 1.56)
  scene.add(key, ambient)
  const glowMap = halo(),
    plane = new T.PlaneGeometry(1, 1)
  const mix = new T.MeshLambertMaterial({ vertexColors: true })
  const shade = new T.MeshBasicMaterial({
    map: glowMap,
    color: 0x070b0e,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  })
  const decorations = new Map<T.Group, T.BufferGeometry[]>()
  function decorate(
    root: T.Group,
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    c: string,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    g.rotateX(rx)
    g.rotateY(ry)
    g.rotateZ(rz)
    g.translate(x, y, z)
    const col = new T.Color(c),
      arr = []
    for (let i = 0; i < g.attributes.position.count; i++) arr.push(col.r, col.g, col.b)
    g.setAttribute('color', new T.Float32BufferAttribute(arr, 3))
    if (!decorations.has(root)) decorations.set(root, [])
    decorations.get(root)!.push(g.index ? g.toNonIndexed() : g)
  }
  function box(
    root: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    rz = 0,
  ) {
    decorate(root, new T.BoxGeometry(w, h, d), x, y, z, c, 0, 0, rz)
  }
  function shadow(root: T.Object3D, x: number, z: number, w: number, d: number) {
    const m = new T.Mesh(plane, shade)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, 0.023, z)
    m.scale.set(w, d, 1)
    root.add(m)
    return m
  }
  function flare(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    size: number,
    color: string,
    opacity = 0.55,
  ) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        color,
        transparent: true,
        depthWrite: false,
        opacity,
        blending: T.AdditiveBlending,
      }),
    )
    s.scale.setScalar(size)
    s.position.set(x, y, z)
    root.add(s)
    return s
  }
  function obj(root: T.Object3D, n: string, x = 0, z = 0, scale = 1) {
    const m = new T.Mesh(geo[n], mix)
    m.castShadow = true
    m.receiveShadow = true
    m.position.set(x, 0, z)
    m.scale.setScalar(scale)
    root.add(m)
    return m
  }
  function cabin(root: T.Group, x: number, z: number) {
    const house = obj(root, 'refugio', x, z)
    house.position.y = 0.015
    shadow(root, x, z, 12, 9)
    flare(root, x + 0.83, 2.38, z + 2.93, 2.3, '#ff912a', 0.9)
    for (const s of [-1, 1]) flare(root, x + s * 2, 1.87, z + 2.79, 2.7, '#ff9023', 0.48)
    return house
  }
  function pole(root: T.Group, x: number, z: number) {
    box(root, x, 3.63, z, 0.155, 7.26, 0.165, '#544436')
    for (const y of [6.26, 6.86]) {
      box(root, x, y, z, 1.93, 0.115, 0.15, '#413832')
      for (const s of [-1, 1]) box(root, x + s * 0.84, y + 0.13, z, 0.127, 0.21, 0.115, '#292a28')
    }
    for (const i of [-1, 0, 1]) {
      const points = []
      for (let j = 0; j <= 18; j++)
        points.push(
          new T.Vector3(
            x + i * 0.84 - j * 0.71,
            7 + Math.abs(i) * 0.08 - Math.sin((j * Math.PI) / 18) * (0.95 + i * 0.18),
            z - j * 0.71,
          ),
        )
      root.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({ color: 0x15181b }),
        ),
      )
    }
  }
  function person(root: T.Group, n: string) {
    const group = new T.Group()
    root.add(group)
    const torso = new T.Group()
    const gear = new T.Group()
    torso.add(gear)
    group.add(torso)
    gear.position.y = -hipHeight
    const body = obj(gear, n),
      gun = obj(gear, 'm1911'),
      blade = obj(gear, 'hoja')
    const legs = [-1, 1].map((side) => {
      const thigh = obj(group, 'muslo'),
        shin = obj(group, 'espinilla'),
        boot = obj(group, 'bota')
      thigh.scale.x = side
      boot.rotation.y = 0.07 * side
      return { side, thigh, shin, boot }
    })
    if (root === field)
      group.traverse((o) => {
        o.castShadow = false
      })
    gun.position.set(-0.414, -0.031, 0.012)
    blade.position.x = -0.414
    const fire = flare(gear, -0.22, 1.28, 0.88, 1.44, '#ffab48', 1)
    fire.visible = blade.visible = false
    const contact = shadow(group, 0, 0, 1.64, 1.65)
    const down = new T.Vector3(0, -1, 0),
      dir = new T.Vector3()
    function sync(a: Actor, hasGun = true, hasKnife = true) {
      group.position.set(a.x, 0, a.z)
      group.rotation.y = a.yaw
      const pose = posture(a)
      contact.scale.set(1.64 - a.rise * 0.5, 1.65 + 1.9 * pose.fall - a.rise * 0.5, 1)
      // Compress the pack as the torso comes to rest on its back.
      gear.scale.z = 1 - 0.38 * pose.fall
      torso.position.set(0, pose.hipY, pose.hipZ)
      torso.rotation.set(
        pose.lean,
        a.slash > 0 ? Math.sin(a.slash * 21) * 0.87 : pose.sine * 0.063 + a.rise * 0.38,
        pose.sine * 0.038 + pose.fall * 0.16 + a.rise * 0.19,
      )
      gun.visible = a.hp > 0 && !a.rise && hasGun && a.slash <= 0
      blade.visible = a.hp > 0 && !a.rise && hasKnife && !gun.visible
      fire.visible = a.flash > 0
      for (const { side, thigh, shin, boot } of legs) {
        const { x, kneeX, kneeY, kneeZ, ankleX, ankleY, ankleZ } = legPose(a, pose, side)
        thigh.position.set(x, pose.hipY, pose.hipZ)
        shin.position.set(kneeX, kneeY, kneeZ)
        boot.position.set(ankleX, ankleY, ankleZ)
        boot.rotation.x = -1.32 * pose.fall + 0.49 * a.rise
        boot.rotation.z = side * 0.48 * pose.fall
        thigh.quaternion.setFromUnitVectors(
          down,
          dir.subVectors(shin.position, thigh.position).normalize(),
        )
        shin.quaternion.setFromUnitVectors(
          down,
          dir.subVectors(boot.position, shin.position).normalize(),
        )
      }
    }
    return { group, sync, body, torso }
  }
  const cover: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[] = []
  const floor = new T.Mesh(plane, new T.MeshLambertMaterial({ map: soil() }))
  floor.rotation.x = -Math.PI / 2
  floor.scale.setScalar(terrain)
  floor.receiveShadow = true
  scene.add(floor)
  function forest(root: T.Group, rows: typeof trees) {
    const batch = new T.InstancedMesh(geo.abeto, mix, rows.length)
    const temp = new T.Object3D()
    batch.castShadow = batch.receiveShadow = true
    root.add(batch)
    rows.forEach(({ x, z, scale }, i) => {
      temp.position.set(x, 0, z)
      temp.scale.setScalar(scale)
      temp.rotation.y = rand() * 6.28
      temp.updateMatrix()
      batch.setMatrixAt(i, temp.matrix)
      batch.setColorAt(i, new T.Color().setScalar(0.46 + rand() * 0.78))
      if (root === field && Math.abs(x) < 22 && Math.abs(z) < 22)
        shadow(root, x, z, 4 * scale, 4 * scale)
    })
    return batch
  }
  const regions = new Map<string, typeof trees>()
  for (const tree of trees) {
    const id = Math.floor(tree.x / 12) + ',' + Math.floor(tree.z / 12)
    if (!regions.has(id)) regions.set(id, [])
    regions.get(id)!.push(tree)
  }
  const pines = Array.from(regions.values(), (rows) => ({ batch: forest(field, rows), rows }))
  // Keep the playable border visible even in the outer forest.
  const border = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, z]) => new T.Vector3(x * limit, 0.1, z * limit)),
    ),
    new T.LineDashedMaterial({ color: 0xd9a65a, dashSize: 0.8, gapSize: 0.45 }),
  )
  border.computeLineDistances()
  field.add(border)
  scene.add(key.target)
  for (const p of houses) if (!shelters.includes(p)) cover.push(cabin(field, p.x, p.z))
  const rooms = shelters.map((p) => {
    const roof = new T.Group(),
      upper = new T.Group()
    field.add(roof, upper)
    const { x, z } = p
    shadow(field, x, z, 10, 8)
    for (let i = 0; i < 14; i++)
      box(field, x - 3.25 + i * 0.5, 0.014, z, 0.485, 0.055, 5, i % 2 ? '#69543f' : '#735d46')
    for (const wall of shelterWalls.filter((w) => w.house === p)) {
      const { x: wx, z: wz, w, d } = wall
      box(field, wx, 0.17, wz, 2 * w, 0.34, 2 * d, '#504937')
      const root = wx > x + 3 || wz > z + 2 ? upper : field
      if (wall.window) {
        box(root, wx, 0.62, wz, 2 * w, 0.56, 2 * d, '#856947')
        box(root, wx, 0.9, wz, 2 * w, 0.09, 0.32, '#c89e66')
        box(root, wx, 2.25, wz, 2 * w, 0.7, 2 * d, '#795b43')
      } else {
        box(root, wx, 1.47, wz, 2 * w, 2.26, 2 * d, '#826449')
        for (let i = 0; i < 6; i++)
          box(root, wx, 0.42 + 0.4 * i, wz, 2 * w + 0.018, 0.035, 2 * d + 0.018, '#5e4936')
      }
    }
    for (const side of [-1, 1]) {
      box(upper, x + 0.78 * side, 1.25, z + 2.5, 0.11, 2.5, 0.24, '#c29b61')
      decorate(
        roof,
        new T.BoxGeometry(7.7, 0.2, 3.32),
        x,
        3.3,
        z + 1.4 * side,
        '#41494a',
        side * 0.49,
      )
      for (let j = -3; j <= 3; j++)
        decorate(
          roof,
          new T.BoxGeometry(0.045, 0.23, 3.34),
          x + j,
          3.32,
          z + 1.4 * side,
          '#666959',
          side * 0.49,
        )
    }
    box(upper, x, 2.47, z + 2.5, 1.6, 0.24, 0.25, '#553e2d')
    box(roof, x, 4.1, z, 7.85, 0.22, 0.28, '#363e3d')
    box(roof, x + 2.2, 3.72, z - 0.8, 0.58, 1.6, 0.6, '#735142')
    box(roof, x + 2.2, 4.56, z - 0.8, 0.78, 0.15, 0.8, '#413e39')
    return { p, roof, upper }
  })
  for (const p of cars) {
    cover.push(obj(field, 'familiar', p.x, p.z))
    shadow(field, p.x, p.z, 4, 7)
  }
  for (const m of cover) m.material = mix.clone()
  for (const { x, z } of rails) {
    for (let i = -1; i <= 1; i++) box(field, x + i * 1.86, 0.58, z, 0.14, 1.17, 0.145, '#4e4236')
    for (const y of [0.4, 0.9])
      box(field, x, y, z, 3.98, 0.171, 0.09, '#7f6951', rand() * 0.07 - 0.035)
  }
  for (let i = -4; i <= 5; i++) pole(field, 3.95 + i * 12.78, -1.07 + i * 12.78)
  function wild(root: T.Group, n: number, range: number, ox = 0, oz = 0) {
    const blade = new T.BufferGeometry()
    const vertices = [],
      colors = []
    for (let i = 0; i < n; i++) {
      const x = ox + (rand() - 0.5) * range,
        z = oz + (rand() - 0.5) * range
      if (root === field && (road(x, z) < 1.86 || shelters.some((p) => insideShelter({ x, z }, p))))
        continue
      const col = new T.Color(['#868257', '#4a593d', '#8c7449', '#677252', '#545034'][i % 5])
      const h = rand() * 0.42 + 0.11
      for (let j = 0; j < 7; j++) {
        const a = x + rand() * 0.41,
          b = z + rand() * 0.41
        vertices.push(
          a - 0.046,
          0,
          b,
          a + 0.047,
          0,
          b,
          a + rand() * 0.31 - 0.12,
          h * (rand() + 0.48),
          b + rand() * 0.2,
        )
        for (const t of [0.45, 0.45, 1.25]) colors.push(col.r * t, col.g * t, col.b * t)
      }
    }
    blade.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    blade.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    blade.computeVertexNormals()
    const mat = mix.clone()
    mat.side = T.DoubleSide
    const grass = new T.Mesh(blade, mat)
    grass.receiveShadow = true
    root.add(grass)
    for (let i = 0; i < n / 23; i++) {
      const x = ox + (rand() - 0.5) * range,
        z = oz + (rand() - 0.5) * range
      if (root === field && shelters.some((p) => insideShelter({ x, z }, p))) continue
      const s = rand() * (road(x, z) < 2 ? 0.107 : 0.4) + 0.04
      decorate(
        root,
        new T.DodecahedronGeometry(s, 0).scale(1, 0.66, 1.27),
        x,
        0,
        z,
        i % 3 ? '#64645b' : '#48483f',
        rand(),
        rand(),
      )
    }
  }
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) wild(field, 1280, 22, i * 22, j * 22)
  const beacons = exits.map((exit) => {
    const y = exit.z
    const zone = new T.Mesh(
      new T.RingGeometry(1.94, 2.02, 80),
      new T.MeshBasicMaterial({ color: 0x79ffcc }),
    )
    zone.rotation.x = -Math.PI / 2
    zone.position.set(exit.x, 0.045, y)
    field.add(zone)
    for (const s of [-1, 1]) {
      box(field, exit.x + s * 1.4, 0.51, y + s * 1.4, 0.11, 1.02, 0.11, '#484743')
      flare(field, exit.x + s * 1.4, 1.12, y + s * 1.4, 1.64, '#3effba', 1)
    }
    return flare(field, exit.x, 1.6, y, 3, '#49ffb7', 0.38)
  })
  const player = person(field, 'viajero')
  const bots = Array.from({ length: patrols.length }, () => person(field, 'stalker'))
  const crates = [...boxes, ...caches].map(() => {
    const m = obj(field, 'caja')
    const halo = flare(field, 0, 0.91, 0, 1.27, '#ffbb40')
    return { m, halo }
  })
  const shotLines = Array.from({ length: 6 }, () => {
    const l = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
      new T.LineBasicMaterial(),
    )
    l.frustumCulled = false
    field.add(l)
    return l
  })
  // Separate perspective portrait in the operations screen.
  const portrait = person(base, 'viajero')
  portrait.sync(actor(point(0, 0)))
  portrait.group.rotation.y = 0.91
  portrait.group.position.z = 0.42
  const backTrees = []
  for (let i = 0; i < 158; i++) {
    const x = rand() * 66 - 33,
      z = rand() * -44 - 2
    if (z > -15 && Math.abs(x) < (z > -7 ? 3.5 : 5.3)) continue
    backTrees.push({ x, z, scale: 0.94 + rand() * 1.76 })
  }
  forest(base, backTrees)
  cabin(base, 1.6, -14)
  const car = obj(base, 'familiar', -1, -4, 0.79)
  car.rotation.y = 1.21
  shadow(base, -1, -4, 6, 5)
  pole(base, 3, -7)
  pole(base, -9.78, -19.78)
  wild(base, 1400, 17)
  const rim = new T.DirectionalLight(0xffaa4c, 3.1)
  rim.position.set(1, 2, -3)
  base.add(rim)
  const lantern = new T.PointLight(0xff912e, 16, 6)
  lantern.position.set(2.4, 2.33, -10.7)
  base.add(lantern)
  for (const [root, geos] of decorations) {
    const m = new T.Mesh(mergeGeometries(geos), mix)
    m.castShadow = m.receiveShadow = true
    root.add(m)
    geos.forEach((g) => g.dispose())
  }
  const fog = new T.FogExp2(0x9eb7af, 0.066)
  scene.fog = fog
  scene.background = fog.color
  let prev: boolean | undefined
  const mat = new T.Matrix4(),
    v = new T.Vector3()
  function resize() {
    const a = innerWidth / innerHeight
    renderer.setPixelRatio(Math.min(1.55, devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
    menu.aspect = a
    menu.position.set(0, 1.405, 3.16)
    menu.lookAt(0, 1.05, -8)
    portrait.group.position.x = -0.398 * a
    menu.updateProjectionMatrix()
    const s = viewHalfHeight(a)
    Object.assign(cam, { left: -s * a, right: s * a, top: s, bottom: -s })
    cam.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
  }
  resize()
  window.addEventListener('resize', resize)
  function draw(game: Raid | null, t: number) {
    if (!game && prev === false && !renderer.shadowMap.needsUpdate) return
    if (prev !== !!game) {
      prev = !!game
      base.visible = !game
      field.visible = !!game
      fog.color.set(game ? 0x869e9b : 0xa7bab2)
      fog.density = game ? 0 : 0.066
      scene.fog = game ? new T.Fog(0x819995, 28, 47) : fog
      key.target.position.set(0, 0, 0)
      key.position.set(game ? -23 : -9, game ? 29 : 19, game ? -14 : 12)
      key.intensity = game ? 2.36 : 1.29
      ambient.intensity = game ? 1.57 : 1.2
      renderer.shadowMap.needsUpdate = true
    }
    if (!game) {
      renderer.render(scene, menu)
      return
    }
    const a = game.hero
    player.sync(a, !!game.weapon, !!game.knife)
    bots.forEach((b, i) => {
      const enemy = game.enemies[i]
      b.group.visible = visible(a, enemy)
      if (b.group.visible) b.sync(enemy)
    })
    for (const { p, roof, upper } of rooms) {
      const cut =
        insideShelter(a, p) ||
        (dist(a, p) < 8 && p.x + p.z > a.x + a.z) ||
        game.loot.some((l) => insideShelter(l, p) && game.seesLoot(l)) ||
        game.enemies.some((e) => insideShelter(e, p) && visible(a, e))
      if (roof.visible === cut) renderer.shadowMap.needsUpdate = true
      roof.visible = !cut
      upper.visible = !cut
    }
    crates.forEach(({ m, halo }, i) => {
      const p = game.loot[i]
      m.visible = !!p && game.seesLoot(p)
      halo.visible = m.visible && !game.empty(p.area)
      if (!p) return
      m.position.set(p.x, -0.012, p.z)
      m.scale.set(1, game.empty(p.area) ? 0.38 : 1, 1)
      halo.position.set(p.x, 0.92, p.z)
    })
    shotLines.forEach((l, i) => {
      const p = game.traces[i]
      l.visible = !!p && (!p.hostile || visible(a, p.a))
      if (!p) return
      l.material.color.set(p.hostile ? 0xff6542 : 0xffe392)
      const attr = l.geometry.attributes.position
      attr.setXYZ(0, p.a.x, p.a.y, p.a.z)
      attr.setXYZ(1, p.b.x, p.b.y, p.b.z)
      attr.needsUpdate = true
    })
    for (const beacon of beacons) beacon.material.opacity = 0.35 + 0.1 * Math.sin(t * 4)
    const cx = a.x + game.look.x,
      cz = a.z + game.look.z
    cam.position.set(cx + 18, 22.7, cz + 18)
    cam.lookAt(cx, 0.8, cz)
    for (const m of cover) {
      const x = m.position.x - a.x,
        z = m.position.z - a.z
      const hide =
        x + z > 0 &&
        Math.abs(x - z) < (m.geometry === geo.refugio ? 6.6 : 3) &&
        x + z < (m.geometry === geo.refugio ? 12 : 5)
      m.material.transparent = hide
      m.material.opacity = hide ? 0.23 : 1
      m.material.depthWrite = !hide
    }
    if (Math.hypot(key.target.position.x - cx, key.target.position.z - cz) > 10) {
      key.target.position.set(cx, 0, cz)
      key.position.set(cx - 23, 29, cz - 14)
      renderer.shadowMap.needsUpdate = true
    }
    for (const { batch, rows } of pines) {
      rows.forEach(({ x, z, scale }, i) => {
        batch.getMatrixAt(i, mat)
        const d = x + z - a.x - a.z
        mat.elements[5] =
          d > 0 && d < 12 * scale && Math.abs(x - z - a.x + a.z) < 2.57 * scale ? 0.12 : scale
        batch.setMatrixAt(i, mat)
      })
      batch.instanceMatrix.needsUpdate = true
    }
    renderer.render(scene, cam)
  }
  function screen(p: { x: number; z: number }, h: number) {
    v.set(p.x, h, p.z).project(cam)
    return point(((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2)
  }
  const dir = new T.Vector3()
  function cursorOffset(x: number, y: number) {
    // Intersect the cursor ray with the horizontal plane at torso height.
    cam.getWorldDirection(dir)
    v.set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight, 0).unproject(cam)
    v.addScaledVector(dir, (1.24 - v.y) / dir.y)
    return point(v.x - (cam.position.x - 18), v.z - (cam.position.z - 18))
  }
  return {
    draw,
    screen,
    cursorOffset,
    dispose() {
      window.removeEventListener('resize', resize)
      scene.traverse((o) => {
        if (
          o instanceof T.Mesh ||
          o instanceof T.Sprite ||
          o instanceof T.Line ||
          o instanceof T.Points
        ) {
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
      key.shadow.dispose()
      renderer.dispose()
    },
  }
}
