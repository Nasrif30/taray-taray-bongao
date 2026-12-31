import * as T from 'three'
import { Roads, angle, dist, move, clamp, closest, type P } from './graph'
import { environment, placard, texture } from './environment'
import { trike, trafficModel, person, animal, box, oval, weld } from './model'
import { Game, type Save } from './game'
function sky() {
  const obj = new T.Mesh(
    new T.SphereGeometry(3600, 24, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { day: { value: 1 } },
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float day; varying vec3 v;void main(){
 vec3 p=normalize(v);float t=pow(max(0.,p.y),.55);
 vec3 sky=mix(vec3(.82,.95,1.),vec3(.013,.41,.97),min(t*1.63,1.));
 float sun=pow(max(dot(p,normalize(vec3(-.6,.38,-.5))),0.),135.);
 gl_FragColor=vec4(mix(vec3(.035,.06,.19),sky+vec3(1.,.74,.3)*sun,day),1.);}`,
    }),
  )
  return obj
}
function pump() {
  const g = new T.Group()
  box(g, 0xf34132, 0, 1.05, 0, 1.08, 2.1, 0.78)
  box(g, 0xe8edde, 0, 1.59, 0, 1.116, 0.91, 0.83)
  box(g, 0x17243d, 0, 1.71, 0, 1.13, 0.45, 0.86)
  box(g, 0xf5412a, 0, 3.6, 0, 3.7, 0.29, 3.44)
  box(g, 0xffcb3e, 0, 3.39, 0, 3.66, 0.12, 3.42)
  for (const s of [-1, 1]) {
    box(g, 0xc0392a, s * 0.772, 1.68, 0, 0.12, 3.34, 0.18)
    const txt = placard('GAS • ₱95/L', '#d52a23', '#fffcea', 2.58, 0.623)
    txt.position.set(0, 3.62, 1.742 * s)
    txt.rotation.y = s < 0 ? Math.PI : 0
    g.add(txt)
  }
  return weld(g)
}
export class View {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(61, 1, 0.06, 4600)
  ambient = new T.HemisphereLight(0xfff8eb, 0xbfcde3, 1.69)
  sun = new T.DirectionalLight(0xfff1ca, 2.02)
  sky = sky()
  clouds = new T.Group()
  vehicle = trike()
  rival = trike()
  people: P[] = []
  pedestrians = Array.from({ length: 14 }, (_, i) =>
    person([0xf46644, 0x15abad, 0xffb313, 0x7156cb][i % 4]),
  )
  cars = [
    ...Array.from({ length: 12 }, (_, i) =>
      trafficModel(0, [0xfbc116, 0x18adbb, 0xf06549, 0x4384d0][i % 4]),
    ),
    trafficModel(1, 0),
    ...Array.from({ length: 4 }, () => trafficModel(2, 0)),
  ]
  chickens = [animal(), animal(true)]
  obstacles: T.Object3D[][] = []
  stop = person(0x08a676)
  marker: T.Mesh
  smoke: T.Mesh[] = []
  rain: T.LineSegments
  camera = 0
  pan = [-1364, 720]
  zoom = 4850
  frames = 0
  lazy = 0
  night = 1
  chevrons: T.Mesh[] = []
  orbit = 0
  constructor(
    canvas: HTMLCanvasElement,
    public map: Roads,
    raw: ArrayBuffer,
    public settings: Save,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    })
    const { world, people, stalls } = environment(map, raw)
    this.people = people
    stalls.forEach(({ p, yaw }, i) => {
      const q = move(p, yaw, 1.405)
      const o = placard(
        ['SARI-SARI', 'KAPE', 'GULAY', 'MERIENDA'][i % 4],
        ['#f3371f', '#055da2', '#009176'][i % 3],
        '#fff6d5',
        2.7,
        0.58,
      )
      this.place(o, q, 2.55)
      o.rotation.y = Math.PI - yaw
      this.scene.add(o)
    })
    this.sun.position.set(-90, 135, 60)
    const rivalSign = placard('RIVAL', '#7135c1', '#fffadd', 1.4, 0.32)
    rivalSign.position.set(0, 2.13, 0)
    this.rival.root.add(rivalSign)
    this.rival.root.traverse((o) => {
      if (o instanceof T.Light) o.visible = false
    })
    this.scene.add(this.rival.root)
    this.sun.castShadow = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    Object.assign(this.sun.shadow.camera, {
      left: -33,
      right: 33,
      top: 33,
      bottom: -33,
      near: 1,
      far: 260,
    })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.bias = -0.00038
    this.sun.shadow.normalBias = 0.044
    this.scene.add(this.sun.target)
    world.traverse((o) => {
      if (o instanceof T.Mesh && o.material.vertexColors) {
        o.receiveShadow = true
        o.castShadow = !o.material.polygonOffset
      }
    })
    for (const obj of [this.vehicle.root, this.stop, ...this.cars, ...this.pedestrians])
      obj.traverse((o) => {
        if (o instanceof T.Mesh && !o.material.transparent) o.castShadow = true
      })
    this.scene.add(
      this.sky,
      this.clouds,
      this.ambient,
      this.sun,
      world,
      this.vehicle.root,
      this.stop,
      ...this.cars,
      ...this.pedestrians,
    )
    this.scene.fog = new T.FogExp2(0xb3e6fa, 0.0029)
    for (let i = 0; i < 21; i++) {
      const x = Math.sin(i * 2.4) * 1400,
        z = Math.cos(i * 2.4) * 1400,
        y = 100 + Math.random() * 260
      for (let j = 0; j < 6; j++)
        oval(
          this.clouds,
          0xfff8dd,
          x + Math.random() * 220,
          y + Math.random() * 56,
          z + Math.random() * 140,
          242,
          58 + Math.random() * 105,
          188,
        )
    }
    weld(this.clouds)
    this.clouds.traverse((o) => {
      if (o instanceof T.Mesh) o.material = new T.MeshBasicMaterial({ color: 0xfffdf1, fog: false })
    })
    const target = new T.Mesh(
      new T.TorusGeometry(1.9, 0.097, 7, 48),
      new T.MeshBasicMaterial({ color: 0xffcd11 }),
    )
    target.rotation.x = Math.PI / 2
    this.marker = target
    this.scene.add(target)
    const arrow = texture(128, 128, (c) => {
      c.beginPath()
      c.moveTo(6, 57)
      c.lineTo(64, 12)
      c.lineTo(122, 57)
      c.lineTo(122, 97)
      c.lineTo(64, 58)
      c.lineTo(6, 97)
      c.closePath()
      c.lineWidth = 7
      c.lineJoin = 'round'
      c.strokeStyle = '#483127'
      c.stroke()
      c.fillStyle = '#ffdf19'
      c.fill()
    })
    const arrowMat = new T.MeshBasicMaterial({
      map: arrow,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    })
    for (let i = 0; i < 9; i++) {
      const o = new T.Mesh(new T.PlaneGeometry(0.95, 1.23), arrowMat)
      this.scene.add(o)
      this.chevrons.push(o)
    }
    const puff = new T.IcosahedronGeometry(1)
    for (let i = 0; i < 17; i++) {
      const o = new T.Mesh(puff, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }))
      this.smoke.push(o)
      this.scene.add(o)
    }
    const hole = new T.Mesh(new T.CircleGeometry(0.61, 9), new T.MeshBasicMaterial({ color: 0x2d3042 }))
    hole.rotation.x = -Math.PI / 2
    const group = new T.Group()
    group.add(hole)
    this.obstacles = [group, ...this.chickens].map((obj) =>
      Array.from({ length: 24 }, () => {
        const o = obj.clone()
        this.scene.add(o)
        return o
      }),
    )
    const drops = []
    for (let i = 0; i < 1300; i++) {
      const x = Math.random() * 32 - 16,
        z = Math.random() * 32 - 16,
        y = Math.random() * 16
      drops.push(x, y, z, x + 0.04, y - 0.49, z)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
    this.rain = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: 0xcaecff, transparent: true, opacity: 0.55 }),
    )
    this.scene.add(this.rain)
    this.resize()
  }
  place(o: T.Object3D, p: P, h = 0.185) {
    o.position.set(p[0], this.map.height(p) + h, p[1])
  }
  setup(g: Game) {
    const pumpModel = pump()
    for (const i of g.stations) {
      const p = this.map.nodes[i],
        r = this.map.nearest(p),
        q = move(p, r.yaw, 0, r.way.width * 0.5 + 1.66)
      const o = pumpModel.clone()
      o.rotation.y = -r.yaw
      this.place(o, q, 0.04)
      this.scene.add(o)
    }
    // Fictional shop fronts on a subset of mapped roadside walls.
    const shopNames = ['SARI-SARI', 'KAPE', 'MERIENDA', 'TINDahan'.toUpperCase(), 'MERYENDA', 'PANDESAL']
    const signs = shopNames.map((s, i) =>
      placard(s, ['#e53224', '#0264aa', '#19754f'][i % 3], '#fff4bd', 3, 0.74),
    )
    let count = 0
    for (const [poly] of this.map.data.buildings) {
      const p = poly[0]
      if (count++ % 3 || !this.map.buckets.has(Math.floor(p[0] / 40) * 1000 + Math.floor(p[1] / 40)))
        continue
      const road = this.map.nearest(p)
      if (road.d > 13 || road.d < road.way.width / 2) continue
      const o = signs[count % signs.length].clone(),
        q = move(road.q, angle(road.q, p), Math.max(road.d - 1.6, road.way.width * 0.5 + 1.3))
      this.place(o, q, 2.93)
      o.lookAt(road.q[0], o.position.y, road.q[1])
      this.scene.add(o)
    }
  }
  resize() {
    this.renderer.shadowMap.enabled = this.settings.quality > 0
    this.cam.aspect = innerWidth / innerHeight
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, [0.85, 1.25, 1.75][this.settings.quality]) * this.settings.scale,
    )
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.cam.updateProjectionMatrix()
  }
  draw(g: Game, dt: number, preview = false, previewRev = 0) {
    const { cam, vehicle, scene, map } = this,
      { p, yaw, time: t } = g,
      fp = this.camera === 1 && !preview,
      over = this.camera === 3 && !preview
    const v = vehicle.root
    this.sun.position.set(p[0] - 82, map.height(p) + 106, p[1] + 33)
    this.sun.target.position.set(p[0], map.height(p), p[1])
    this.place(v, p)
    v.rotation.order = 'YXZ'
    v.rotation.y = -yaw
    v.rotation.x = Math.atan((map.height(move(p, yaw, 0.77)) - map.height(move(p, yaw, -0.77))) / 1.54)
    v.rotation.z =
      g.roll + Math.atan((map.height(move(p, yaw, 0, 0.86)) - map.height(move(p, yaw, 0, -0.86))) / 1.72)
    vehicle.tick(g, dt, fp, preview)
    if (preview && previewRev > 0) v.rotation.z += 0.022 * Math.sin(previewRev * 46)
    let car = 0,
      cop = 13
    for (const o of this.cars) o.visible = false
    this.rival.root.visible = false
    for (const a of g.agents) {
      const rival = a.rival && g.event === 10
      const o = rival ? this.rival.root : this.cars[a.role === 1 ? 12 : a.role === 2 ? cop++ : car++]
      if (!o) continue
      if (rival) this.rival.tick(g, dt)
      this.place(o, a.p)
      o.visible = true
      o.rotation.y = -a.yaw
      if (a.role) {
        o.rotation.z = 0.033 * Math.sin(t * 14)
        const light = o.getObjectByName('beacon') as T.Mesh<T.BoxGeometry, T.MeshBasicMaterial>
        light.position.x = Math.sin(t * 19) > 0 ? 0.23 : -0.23
        light.material.color.setHex(light.position.x > 0 ? 0xff5230 : 0x41dcff)
      }
    }
    if (this.lazy-- <= 0) {
      let n = 0
      this.lazy = 10
      for (const o of this.pedestrians) o.visible = false
      for (const q of this.people)
        if (n < 14 && dist(p, q) < 92) {
          const o = this.pedestrians[n++]
          this.place(o, q)
          o.visible = true
        }
    }
    this.pedestrians.forEach((o, i) => {
      if (!o.visible) return
      o.rotation.y = t * 0.2 + i
      o.rotation.z =
        g.rhythm.flash && g.rhythm.combo > 1 ? Math.sin(14 * t) * 0.35 : Math.sin(t * 4 + i) * 0.04
    })
    for (const pool of this.obstacles) for (const o of pool) o.visible = false
    const count = [0, 0, 0]
    for (const a of g.hazards) {
      const o = this.obstacles[a.type][count[a.type]++]
      if (!o) continue
      this.place(o, a.p, a.type ? 0.21 + Math.abs(Math.sin(t * 7)) * 0.08 : 0.207)
      o.visible = true
      o.rotation.y = -a.yaw + Math.PI / 2
    }
    const goal = map.nodes[g.goal],
      row = map.nearest(goal)
    // Project the start of the route onto the segment under the trike.
    this.chevrons.forEach((o) => (o.visible = false))
    if (!over && !preview && dist(p, goal) > 9) {
      let route = [g.road.q, ...g.path.map((i) => map.nodes[i])]
      if (route.length > 2 && dist(closest(p, route[1], route[2]), p) < g.road.d + 0.1) route.splice(1, 1)
      let offset = 5 + ((g.time * 2.5) % 6),
        k = 0
      for (let i = 1; i < route.length && k < this.chevrons.length; i++) {
        const a = route[i - 1],
          b = route[i],
          l = dist(a, b),
          theta = angle(a, b)
        while (offset < l && k < this.chevrons.length) {
          const o = this.chevrons[k++],
            q = move(a, theta, offset)
          this.place(o, q, 0.265)
          o.visible = true
          const grade = map.height(move(q, theta, 0.5)) - map.height(move(q, theta, -0.5))
          o.rotation.set(-Math.PI / 2 + Math.atan(grade), -theta, 0, 'YXZ')
          offset += 6
        }
        offset -= l
      }
    }
    this.marker.visible = !preview
    this.place(this.marker, goal, 0.26)
    this.marker.scale.setScalar(1 + 0.11 * Math.cos(4 * t))
    this.stop.visible = !preview && g.passenger < 0 && !g.gasNav
    this.place(this.stop, move(goal, row.yaw, 0, -row.way.width * 0.45))
    this.stop.rotation.y = -yaw
    this.stop.rotation.z = Math.sin(t * 7) * 0.125
    for (let i = 0; i < this.smoke.length; i++) {
      const s = this.smoke[i],
        k = ((preview ? 2 - previewRev : t) * 1.3 + i / this.smoke.length) % 1
      const fire = g.pop > 0 && k < 0.28
      s.visible = preview
        ? previewRev > 0
        : !!fire || (i < (this.settings.quality + 1) * 5 && g.engine.rpm > 2300)
      if (!s.visible) continue
      const b = move(
        p,
        yaw,
        -1.13 - k * (2 + Math.abs(g.speed) * 0.27),
        0.84 + k * Math.sin(i * 14) * 0.4,
      )
      s.position.set(b[0], v.position.y + 0.45 + k * ((i % 3) + 1) * 0.35, b[1])
      s.scale.setScalar(0.063 + k * 0.33)
      const m = s.material as T.MeshBasicMaterial
      m.color.setHex(fire ? 0xff7920 : 0xfff5de)
      m.opacity = fire ? 1 : (1 - k) * 0.48
    }
    this.rain.visible = g.event === 7
    this.rain.position.set(p[0], v.position.y - ((t * 15) % 5), p[1])
    this.night += ((g.event === 6 ? 0.11 : g.event === 7 ? 0.52 : 1) - this.night) * Math.min(1, dt * 3)
    this.ambient.intensity = 1.69 * this.night
    this.sun.intensity = 2.02 * this.night
    this.sky.material.uniforms.day.value = this.night
    this.clouds.visible = !over && this.night > 0.55
    const fog = scene.fog as T.FogExp2
    fog.color.setHex(0xb3e6fa).multiplyScalar(this.night)
    fog.density = over ? 0 : g.event === 7 ? 0.011 : [0.005, 0.003, 0.0019][this.settings.quality]
    const shake = (g.rhythm.held && g.engine.rpm > 6100 ? 0.023 : 0) + 0.11 * clamp(g.bounce)
    const cameraAt = (q: P, h: number) =>
      cam.position.set(q[0], v.position.y + h + shake * Math.sin(t * 73), q[1])
    cam.up.set(0, 1, 0)
    cam.far = over ? 18000 : 3700
    cam.near = over ? 1 : 0.055
    cam.fov = preview ? 42 : over ? 55 : (innerHeight > innerWidth ? 74 : 58) + Math.abs(g.speed) * 0.55
    if (over) {
      cam.position.set(this.pan[0], this.zoom, this.pan[1])
      cam.up.set(0, 0, -1)
      cam.lookAt(this.pan[0], 0, this.pan[1])
    } else if (preview) {
      const wide = innerWidth > innerHeight
      cameraAt(move(p, yaw + this.orbit, wide ? -3.23 : -6.9, wide ? 2.5 : 4.3), wide ? 1.62 : 2.7)
      const q = move(p, yaw + this.orbit, 0, wide ? -1.35 : 0.12)
      cam.lookAt(q[0], v.position.y + (wide ? 0.82 : -0.57), q[1])
    } else if (fp) {
      cameraAt(move(p, yaw, -0.065, 0.51), 1.55)
      const q = move(p, yaw, 7, 0.51)
      cam.lookAt(q[0], map.height(q) + 1.39, q[1])
    } else {
      const cine = this.camera === 2,
        dir = yaw + (cine ? 1.45 + Math.sin(t * 0.33) * 1.32 : 0)
      cameraAt(move(p, dir, cine ? -5.6 : -4.65), cine ? 1.48 : 2.57)
      const q = move(p, yaw, cine ? 0.73 : 3.95)
      cam.lookAt(q[0], map.height(q) + (cine ? 1.18 : 1.12), q[1])
    }
    cam.updateProjectionMatrix()
    this.sky.position.copy(cam.position)
    this.clouds.position.set(cam.position.x, 0, cam.position.z)
    this.renderer.render(scene, cam)
    this.frames++
  }
}
