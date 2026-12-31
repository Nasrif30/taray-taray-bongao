import * as T from 'three'
import { angle, dist, move, mix, clamp, type P, Roads } from './graph'
const palette = new Map<string, T.Color>()
function color(c: string) {
  if (!palette.has(c)) palette.set(c, new T.Color(c))
  return palette.get(c)!
}
export function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
export function placard(txt: string, bg: string, ink: string, w: number, h: number) {
  const map = texture(512, 128, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = ink
    c.font = 'italic 900 89px Arial'
    c.textAlign = 'center'
    c.fillText(txt, 256, 96, 488)
  })
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
}
class Batch {
  pos: number[] = []
  col: number[] = []
  uv: number[] = []
  tri(a: P, b: P, c: P, shade: string) {
    const s = color(shade)
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2])
      this.col.push(s.r, s.g, s.b)
    }
  }
  quad(a: P, b: P, c: P, d: P, s: string) {
    this.tri(a, b, c, s)
    this.tri(a, c, d, s)
  }
  face(a: P, b: P, c: P, d: P, s: string, w: number, h: number, k: number) {
    this.quad(a, b, c, d, s)
    this.uv.push(0, k, w, k, w, k + h, 0, k, w, k + h, 0, k + h)
  }
  bake(scene: T.Group, mat: T.Material) {
    if (!this.pos.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3))
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, mat)
    scene.add(mesh)
  }
}
export const xyz = (p: P, y: number) => [p[0], y, p[1]]
export function environment(map: Roads, raw: ArrayBuffer) {
  const world = new T.Group(),
    { ways, edges, points, buildings } = map.data
  let seed = 705
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const any = <A>(a: A[]) => a[Math.floor(rand() * a.length)]
  const plain = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  const paving = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const facades = texture(512, 2048, (c) => {
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(0, i * 512)
      c.fillStyle = '#ffffff'
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#a8aeb8'
      c.fillRect(0, 0, 512, 24)
      c.fillRect(0, 464, 512, 48)
      c.fillStyle = '#ccd3d6'
      c.fillRect(1, 0, 27, 512)
      c.fillStyle = '#676d80'
      c.fillRect(85, 102, 350, 253)
      c.fillStyle = '#1a3d55'
      c.fillRect(100, 115, 320, 220)
      c.fillStyle = '#5391ac'
      c.fillRect(106, 126, 311, 146)
      c.fillStyle = '#85bbc4'
      c.beginPath()
      c.moveTo(110, 130)
      c.lineTo(330, 130)
      c.lineTo(110, 222)
      c.fill()
      c.fillStyle = '#f7f1dd'
      c.fillRect(252, 115, 15, 220)
      c.fillRect(86, 343, 350, 14)
      if (i === 1) {
        c.fillStyle = '#616775'
        c.fillRect(60, 90, 391, 380)
        c.fillStyle = '#9396a6'
        for (let j = 0; j < 12; j++) c.fillRect(70, 100 + j * 29, 375, 24)
      }
      if (i === 2) {
        c.fillStyle = '#445366'
        c.fillRect(80, 100, 358, 362)
        c.fillStyle = '#98cada'
        c.fillRect(99, 112, 147, 330)
        c.fillRect(269, 112, 150, 330)
        c.fillStyle = '#e2e7f3'
        c.fillRect(80, 200, 358, 18)
      }
      if (i === 3) {
        c.fillStyle = '#4a3846'
        c.fillRect(81, 82, 360, 318)
        for (let j = 0; j < 3; j++) {
          c.fillStyle = ['#77624b', '#ceb482', '#92abaa'][j]
          for (let k = 0; k < 10; k++) c.fillRect(96 + j * 113, 100 + 28 * k, 101, 22)
        }
      }
      c.restore()
    }
  })
  const faceMat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, map: facades })
  const tiles = new Map<string, { wall: Batch; detail: Batch; road: Batch }>()
  function tile(p: P) {
    const key = Math.floor(p[0] / 145) + ',' + Math.floor(p[1] / 145)
    if (!tiles.has(key)) tiles.set(key, { wall: new Batch(), detail: new Batch(), road: new Batch() })
    return tiles.get(key)!
  }
  const at = (p: P, l = 0) => xyz(p, map.height(p) + l)
  const clear = (p: P, margin = 0.4) => {
    const near = map.nearest(p)
    return near.d > near.way.width / 2 + margin
  }
  const dry = (p: P) =>
    map.data.coast.some((ring) => {
      let result = false
      for (let i = 1; i < ring.length; i++) {
        const [x, z] = ring[i - 1],
          [u, v] = ring[i]
        if (z > p[1] !== v > p[1] && p[0] < ((u - x) * (p[1] - z)) / (v - z) + x) result = !result
      }
      return result
    })
  const land = new Batch(),
    arr = new Float32Array(raw)
  for (let i = 0; i < arr.length; i += 9) {
    const p = Array.from(arr.slice(i, i + 9)),
      h = p[1]
    land.tri(
      p.slice(0, 3),
      p.slice(3, 6),
      p.slice(6, 9),
      h > 50
        ? any(['#36865a', '#4b9961', '#468a4e'])
        : h > 13
          ? any(['#88b84e', '#6bb34e', '#74b354'])
          : any(['#b3cb64', '#b5ca69', '#afc85d']),
    )
  }
  for (const c of map.data.coast)
    for (let i = 1; i < c.length; i++) {
      const a = c[i - 1],
        b = c[i]
      land.quad(at(a), at(b), xyz(b, -2), xyz(a, -2), '#edd290')
    }
  land.bake(world, plain)
  const water = new T.Mesh(
    new T.PlaneGeometry(18000, 18000),
    new T.MeshBasicMaterial({ color: 0x13bdd0 }),
  )
  water.rotation.x = -Math.PI / 2
  world.add(water)
  const ocean = new Batch()
  for (let i = 0; i < 6200; i++) {
    const x = rand() * 6800 - 4800,
      z = rand() * 5400 - 1900,
      w = rand() * 7 + 2
    ocean.tri(
      [x, 0.05, z],
      [x + w, 0.05, z],
      [x + 1, 0.05, z + rand() * 0.55],
      any(['#a2f7ea', '#54dfdc', '#4bcedc']),
    )
  }
  ocean.bake(world, paving)
  // Local pieces of road furniture share one instanced box.
  const dummy = new T.Object3D(),
    objects: { m: T.Matrix4; c: T.Color }[] = []
  function prop(a: P, b: P, r: number, shade: string, width = r) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      d = to.clone().sub(from)
    if (d.length() < 0.001) return
    dummy.position.copy(from).lerp(to, 0.5)
    dummy.scale.set(r, width, d.length())
    dummy.lookAt(to)
    dummy.updateMatrix()
    objects.push({ m: dummy.matrix.clone(), c: color(shade) })
  }
  const paint = ['#fc4147', '#00c7ba', '#ffe032', '#ff7541', '#0a669c']
  function palm(p: P) {
    const b = tile(p).detail,
      y = map.height(p),
      h = 5 + rand() * 5,
      head = move(p, rand() * 6, rand() * 1.25)
    prop(xyz(p, y - 0.3), xyz(head, y + h), 0.26, '#9c6949')
    for (let j = 0; j < 9; j++) {
      const a = j * 0.698 + rand() * 0.22,
        l = 2 + rand() * 1.8,
        mid = move(head, a, l * 0.46),
        tip = move(head, a, l)
      const left = xyz(move(mid, a, 0, -0.56), y + h + 0.62),
        right = xyz(move(mid, a, 0, 0.56), y + h + 0.62),
        ridge = xyz(mid, y + h + 1),
        end = xyz(tip, y + h + rand() * 2 - 1.45)
      const shade = any(['#52ac46', '#9cce32', '#6fb235', '#369958'])
      for (const side of [left, right]) {
        b.tri(xyz(head, y + h), ridge, side, shade)
        b.tri(end, side, ridge, shade)
      }
    }
  }
  const palms: P[] = [],
    people: P[] = [],
    stalls: { p: P; yaw: number }[] = []
  // Fictional produce stalls. Leave space between the canopy and the travel lanes.
  function stall(p: P, yaw: number) {
    const b = tile(p).detail,
      c = any(paint),
      h = map.height(p)
    const pt = (x: number, y: number, z: number) => xyz(move(p, yaw, z, x), h + y)
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        prop(pt(s * 1.85, -0.18, t * 0.83), pt(s * 1.85, t === 1 ? 2.8 : 3, 0.83 * t), 0.093, '#935641')
    for (let i = 0; i < 10; i++) {
      const x = -2.2 + i * 0.44,
        t = i % 2 ? c : '#fff5cb'
      b.quad(
        pt(x, 3.21, -1.22),
        pt(x + 0.44, 3.21, -1.22),
        pt(x + 0.44, 2.75, 1.38),
        pt(x, 2.75, 1.38),
        t,
      )
      b.quad(pt(x, 2.75, 1.38), pt(x + 0.44, 2.75, 1.38), pt(x + 0.44, 2.48, 1.38), pt(x, 2.48, 1.38), t)
    }
    b.quad(
      pt(-1.85, 0.06, -0.82),
      pt(1.85, 0.06, -0.82),
      pt(1.85, 2.98, -0.82),
      pt(-1.85, 2.98, -0.82),
      '#654030',
    )
    b.quad(pt(-1.85, 0.04, 0.82), pt(1.85, 0.04, 0.82), pt(1.85, 0.91, 0.82), pt(-1.85, 0.91, 0.82), c)
    b.quad(pt(-1.9, 0.92, 1), pt(1.9, 0.92, 1), pt(1.9, 0.92, 0.23), pt(-1.9, 0.92, 0.23), '#dc954e')
    for (let i = 0; i < 4; i++) {
      const x = i * 0.875 - 1.32
      prop(
        pt(x - 0.38, 1.04, 0.61),
        pt(x + 0.38, 1.04, 0.61),
        0.42,
        any(['#9ed530', '#ef352b', '#ffa700', '#66a532']),
        0.24,
      )
      prop(
        pt(x - 0.38, 1.23, 0.62),
        pt(x + 0.38, 1.23, 0.62),
        0.27,
        any(['#9ed530', '#ef352b', '#ffa700', '#66a532']),
        0.17,
      )
    }
    stalls.push({ p, yaw })
    people.push(move(p, yaw, 1.5, 1.53))
  }
  for (const [x, z] of [
    [160.29, 19.41],
    [238.51, 86.92],
  ]) {
    const dir = angle([160, 19], [238, 87])
    for (const d of [10, 16, 22, 28]) {
      const p = move([x, z], dir, d, -7.81)
      if (map.nearest(p).d > 6.6) stall(p, dir + Math.PI / 2)
    }
  }
  // Low-poly shrubs and clustered shade trees on the verges.
  function leaves(p: P, h: number, size: number, c: string) {
    const y = map.height(p) + h,
      b = tile(p).detail
    for (let j = 0; j < 7; j++) {
      const a = xyz(move(p, j * 0.898, size), y),
        z = xyz(move(p, (j + 1) * 0.898, size), y)
      b.tri(a, z, xyz(p, y + size * 0.86), c)
      b.tri(a, z, xyz(p, y - size * 0.95), '#32844c')
    }
  }
  for (const [i, j, w] of edges) {
    const way = ways[w],
      a = points[i],
      b = points[j],
      len = dist(a, b),
      dir = angle(a, b),
      half = way.width / 2
    const { road, detail } = tile(a),
      steps = Math.ceil(len / 3)
    function strip(s: number, e: number, l: number, r: number, height: number, c: string) {
      const q = (t: number, o: number) => at(move(a, dir, t, o), height)
      road.quad(q(s, l), q(s, r), q(e, r), q(e, l), c)
    }
    for (let n = 0; n < steps; n++) {
      const s = (n * len) / steps,
        e = ((n + 1) * len) / steps
      strip(s, e, -half - 1.25, half + 1.25, 0.075, way.sidewalk || half >= 3.8 ? '#d3c8b2' : '#d7bc87')
      strip(s, e, -half, half, 0.135, '#535e73')
      if (half >= 3.8) {
        for (const sign of [-1, 1])
          strip(s, e, sign * (half - 0.25), sign * (half - 0.34), 0.18, '#f6e8bf')
        if (n % 3 === 0) strip(s, e, -0.075, 0.075, 0.19, '#ffcb4f')
      }
    }
    for (const center of [a, b]) {
      for (let n = 0; n < 10; n++) {
        const x = (n * Math.PI) / 5,
          y = x + Math.PI / 5
        road.tri(
          at(center, 0.146),
          at(move(center, x, half), 0.146),
          at(move(center, y, half), 0.146),
          '#535e73',
        )
      }
    }
    if (way.bridge)
      for (const sign of [-1, 1]) {
        prop(
          at(move(a, dir, 0, sign * (half + 0.6)), 0.85),
          at(move(b, dir, 0, sign * (half + 0.6)), 0.85),
          0.19,
          '#f9e4c0',
        )
        for (let t = 0; t < len; t += 4) {
          const p = move(a, dir, t, sign * (half + 0.6))
          prop(at(p), at(p, 0.9), 0.19, '#cab792')
        }
      }
    if (way.bridge) continue
    for (let d = 5; d < len; d += 16 + rand() * 20) {
      const p = move(a, dir, d, half + 1.85),
        q = move(a, dir, d, -half - 2.1)
      if (clear(p) && dry(p) && rand() < 0.7) {
        palm(p)
        palms.push(p)
      }
      if (clear(q) && dry(q) && rand() < 0.74) palm(q)
      const sidewalk = move(a, dir, d, half + 0.66)
      if (rand() < 0.33 && clear(sidewalk) && dry(sidewalk)) people.push(sidewalk)
      const tree = move(a, dir, d, (rand() < 0.5 ? -1 : 1) * (half + 6 + rand() * 6))
      if (clear(tree, 4) && dry(tree)) {
        const h = rand() * 4 + 4
        prop(at(tree, -0.3), at(tree, h), 0.42, '#735146')
        for (let v = 0; v < 4; v++)
          leaves(
            move(tree, v * 2.09, v === 3 ? 0 : 1.62),
            h + (v === 3 ? 1.5 : 0),
            2.2 + rand(),
            any(['#298e4a', '#47a740', '#6abb40', '#81be35']),
          )
      }
      if (rand() < 0.65 && dry(p))
        for (let k = 0; k < 4; k++) {
          const bush = move(p, dir, k * 0.72, -0.44)
          if (clear(bush, 1))
            leaves(bush, 0.47, 0.63 + rand() * 0.27, any(['#6fae32', '#94c934', '#419639']))
        }
    }
    if (len > 16 && half >= 3 && rand() < 0.58) {
      const p = move(a, dir, 3, -half - 1),
        q = move(a, dir, 3, half + 1)
      if (!clear(p) || !clear(q) || !dry(p) || !dry(q)) continue
      prop(at(p), at(p, 7.6), 0.15, '#765548')
      prop(at(q), at(q, 6.8), 0.13, '#865d45')
      prop(at(move(p, dir, 0, -1), 7), at(move(p, dir, 0, 1), 7), 0.15, '#58474f')
      const bun = (t: number) => at(move(p, dir, 0, t * (way.width + 2)), 6 - 3.6 * t * (1 - t))
      for (let t = 0; t < 0.99; t += 0.05) {
        prop(bun(t), bun(t + 0.05), 0.022, '#4b373b')
        if (t % 0.1 < 0.05) {
          const base = bun(t + 0.025)
          base[1] -= 0.48
          detail.tri(bun(t), base, bun(t + 0.05), any(paint))
        }
      }
      prop(at(p, 7), at(move(p, dir, len), 6.8), 0.04, '#302a3e')
    }
  }
  const walls = [
    '#ffdc94',
    '#9de0cb',
    '#faf1d9',
    '#ffd6b0',
    '#addbdf',
    '#ffa580',
    '#ffd65a',
    '#f7e6cc',
    '#e49385',
  ]
  const roofs = ['#e8553d', '#227795', '#479aa3', '#ce4e3e', '#7895a3', '#dd7849']
  for (const [poly, height, kind] of buildings) {
    const center = poly.reduce((p, q) => [p[0] + q[0] / poly.length, p[1] + q[1] / poly.length], [0, 0])
    const { wall, detail } = tile(center)
    const h0 = map.height(center),
      floors = height ? Math.max(1, Math.round(height / 3.2)) : rand() < 0.29 ? 2 : 1
    const h = h0 + (height || floors * 3.25),
      roof = any(roofs),
      shade = any(walls)
    const triangles = T.ShapeUtils.triangulateShape(
      poly.map((p) => new T.Vector2(...p)),
      [],
    )
    for (const [a, b, c] of triangles)
      detail.tri(xyz(poly[a], h + 0.09), xyz(poly[b], h + 0.09), xyz(poly[c], h + 0.09), roof)
    const shop = kind === 'commercial' || rand() < 0.24
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        w = dist(a, b)
      if (w < 0.25) continue
      for (let j = 0; j < floors; j++) {
        const y = mix(h0, h, j / floors),
          top = mix(h0, h, (j + 1) / floors)
        wall.face(
          xyz(a, y),
          xyz(b, y),
          xyz(b, top),
          xyz(a, top),
          shade,
          Math.max(1, Math.round(w / 3.7)),
          0.249,
          shop && !j ? 0.25 : rand() < 0.35 ? 0.5 : 0,
        )
      }
      detail.quad(xyz(a, h0), xyz(b, h0), xyz(b, h0 - 3.5), xyz(a, h0 - 3.5), '#a08370')
      detail.quad(xyz(a, h - 0.36), xyz(b, h - 0.36), xyz(b, h + 0.12), xyz(a, h + 0.12), roof)
      if (w > 3 && shop) {
        const aa = move(a, angle(center, a), 1.12),
          bb = move(b, angle(center, b), 1.12)
        detail.quad(xyz(a, h0 + 3), xyz(b, h0 + 3), xyz(bb, h0 + 2.58), xyz(aa, h0 + 2.58), roof)
      }
    }
  }
  for (const t of tiles.values()) {
    t.road.bake(world, paving)
    t.detail.bake(world, plain)
    t.wall.bake(world, faceMat)
  }
  const inst = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), objects.length)
  objects.forEach(({ m, c }, i) => {
    inst.setMatrixAt(i, m)
    inst.setColorAt(i, c)
  })
  world.add(inst)
  const boats = new Batch()
  for (const c of map.data.coast)
    for (let i = 0; i < c.length - 2; i += 31) {
      const p = c[i],
        a = rand() * 6,
        center = move(p, a, 18)
      if (dry(center) || map.nearest(center).d < 8) continue
      const bow = xyz(move(center, a, 3), 0.86),
        stern = xyz(move(center, a, -3), 0.8)
      for (const side of [1, -1]) {
        const s = xyz(move(center, a, 0, side * 0.74), 0.78)
        boats.tri(bow, stern, s, '#ffae35')
        boats.tri(bow, s, xyz(center, 0), '#d65734')
        boats.tri(stern, s, xyz(center, 0), '#d65734')
      }
      boats.tri(xyz(center, 0.85), xyz(center, 4.6), xyz(move(center, a, 2.6), 1.1), '#fffed4')
    }
  boats.bake(world, plain)
  return { world, people, stalls }
}
