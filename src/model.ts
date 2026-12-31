import * as T from 'three'
import { placard, texture } from './environment'
import { Game } from './game'
import { clamp } from './graph'
const navy = 0x172034,
  black = 0x1e1b28,
  red = 0xef302e,
  blue = 0x096bdb,
  steel = 0xcedeee,
  skin = 0xc97440,
  yellow = 0xffbf16
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 12, 9),
  rod = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const mats = new Map<number, T.MeshPhongMaterial>()
function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  tint: number,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = 1,
  d = 1,
) {
  if (!mats.has(tint))
    mats.set(
      tint,
      new T.MeshPhongMaterial({
        color: tint,
        shininess: 35,
        specular: tint === steel ? 0xbac5dc : 0x32323b,
      }),
    )
  const obj = new T.Mesh(geo, mats.get(tint)!)
  obj.position.set(x, y, z)
  obj.scale.set(w, h, d)
  parent.add(obj)
  return obj
}
export const box = (
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => mesh(p, cube, c, x, y, z, w, h, d)
export const oval = (
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => mesh(p, ball, c, x, y, z, w, h, d)
function bar(p: T.Object3D, c: number, w: number, a: number[], b: number[]) {
  const u = new T.Vector3(...a),
    v = new T.Vector3(...b),
    m = u.clone().lerp(v, 0.5)
  const o = mesh(p, rod, c, m.x, m.y, m.z, w, u.distanceTo(v), w)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize())
  return o
}
function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
// Combine rigid components with per-vertex paint, leaving the animated joints separate.
export function weld(g: T.Group) {
  const pos: number[] = [],
    colors: number[] = [],
    normal: number[] = []
  for (const o of [...g.children]) {
    if (!(o instanceof T.Mesh) || o.material.map || !o.material.color) continue
    o.updateMatrix()
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    geo.applyMatrix4(o.matrix)
    pos.push(...geo.attributes.position.array)
    normal.push(...geo.attributes.normal.array)
    const { r, g: green, b } = o.material.color
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(r, green, b)
    g.remove(o)
  }
  if (!pos.length) return g
  const geo = new T.BufferGeometry()
  for (const [k, a] of Object.entries({ position: pos, color: colors, normal }))
    geo.setAttribute(k, new T.Float32BufferAttribute(a, 3))
  g.add(new T.Mesh(geo, new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide })))
  return g
}
export function person(shirt = yellow, seated = false, driver = false, style = 0) {
  const g = new T.Group()
  oval(g, shirt, 0, 0.99, 0, 0.51, 0.68, 0.35)
  oval(g, navy, 0, 0.72, 0, 0.44, 0.25, 0.34)
  bar(g, skin, 0.16, [0, 1.18, 0], [0, 1.39, 0])
  oval(g, skin, 0, 1.46, 0, 0.345, 0.405, 0.35)
  oval(g, black, 0, 1.58, 0.023, 0.38, 0.25, 0.39)
  oval(g, skin, 0, 1.44, -0.166, 0.07, 0.075, 0.06)
  bar(g, navy, 0.018, [-0.08, 1.5, -0.179], [0.08, 1.5, -0.179])
  for (const s of [-1, 1]) {
    oval(g, skin, s * 0.166, 1.435, 0, 0.056, 0.087, 0.063)
    oval(g, navy, s * 0.079, 1.489, -0.157, 0.152, 0.111, 0.052)
    oval(g, 0xa6dfff, s * 0.077, 1.508, -0.181, 0.065, 0.012, 0.006).rotation.z = 0.36
    bar(g, navy, 0.017, [s * 0.142, 1.5, -0.153], [s * 0.17, 1.492, 0.01])
  }
  oval(g, 0x62252a, 0, 1.378, -0.153, 0.128, 0.064, 0.024)
  oval(g, 0xfffaf0, 0, 1.39, -0.161, 0.105, 0.03, 0.013)
  if (driver) {
    const number = placard('07', '#fcb51a', '#172034', 0.192, 0.112)
    number.position.set(0, 1.025, 0.178)
    g.add(number)
    for (const s of [-1, 1]) bar(g, red, 0.02, [s * 0.155, 1.195, -0.081], [s * 0.155, 1.195, 0.081])
  }
  for (let i = -2; i <= 2; i++)
    oval(g, black, i * 0.066, 1.67, 0, 0.1, 0.23 - Math.abs(i) * 0.04, 0.23).rotation.z = -0.5
  if (style === 1 || style === 5) {
    oval(g, black, 0, 1.38, 0.121, 0.407, 0.46, 0.202)
    oval(g, black, 0, 1.653, 0.19, 0.232, 0.222, 0.21)
  }
  if ([2, 3, 4, 6].includes(style)) {
    bar(g, style === 2 ? navy : 0xffd784, 0.43, [0, 1.63, 0], [0, 1.8, 0])
    bar(g, style === 2 ? navy : 0xdb8138, 0.52, [0, 1.62, -0.035], [0, 1.666, -0.035])
  }
  if (style === 5) {
    for (let i = -2; i <= 2; i++)
      oval(g, 0x77b836, 0.055 * i, 0.848, -0.291, 0.097, 0.237, 0.121).rotation.z = -0.27 * i
  }
  for (const s of [-1, 1]) {
    const k = [s * 0.15, seated ? 0.62 : 0.39, seated ? -0.35 : 0],
      foot = [s * 0.16, seated ? 0.22 : 0.08, seated ? -0.28 : 0]
    bar(g, 0x284377, 0.186, [s * 0.1, 0.72, 0], k)
    bar(g, 0x28385c, 0.15, k, foot)
    oval(g, black, foot[0], foot[1], foot[2] - 0.05, 0.19, 0.14, 0.32)
    const elbow = [s * 0.275, driver ? 1.04 : 0.89, driver ? -0.21 : 0.02]
    bar(g, shirt, 0.174, [s * 0.17, 1.2, 0], elbow)
    bar(g, skin, 0.126, elbow, [
      s * (driver ? 0.33 : 0.25),
      driver ? 1.13 : 0.72,
      driver ? -0.48 : seated ? -0.23 : -0.09,
    ])
  }
  return weld(g)
}
export function animal(goat = false) {
  const g = new T.Group(),
    body = goat ? 0xbd7845 : 0xfff8df
  oval(g, body, 0, goat ? 0.47 : 0.25, 0, 0.39, goat ? 0.48 : 0.37, goat ? 0.86 : 0.47)
  oval(g, body, 0, goat ? 0.76 : 0.44, -0.21, 0.245, 0.32, 0.28)
  for (const s of [-1, 1]) {
    oval(g, black, 0.085 * s, goat ? 0.78 : 0.46, -0.305, 0.05, 0.05, 0.05)
    if (goat) bar(g, navy, 0.05, [0.07 * s, 0.85, -0.2], [0.115 * s, 1, -0.13])
    for (const z of goat ? [-0.28, 0.28] : [0])
      bar(g, goat ? black : yellow, 0.045, [s * 0.09, 0, z], [s * 0.09, 0.32, z])
  }
  if (!goat) {
    oval(g, red, 0, 0.6, -0.2, 0.1, 0.17, 0.18)
    oval(g, 0xff9624, 0, 0.41, -0.365, 0.13, 0.075, 0.17)
  }
  return weld(g)
}
function wheel(g: T.Group, x: number, z: number) {
  const w = group(g, x, 0.34, z)
  mesh(w, new T.TorusGeometry(0.274, 0.064, 9, 28), black, 0, 0, 0).rotation.y = Math.PI / 2
  mesh(w, new T.TorusGeometry(0.223, 0.022, 7, 28), steel, 0, 0, 0).rotation.y = Math.PI / 2
  for (let i = 0; i < 10; i++) {
    const y = 0.22 * Math.sin((i * Math.PI) / 10),
      z = 0.22 * Math.cos((i * Math.PI) / 10)
    bar(w, steel, 0.009, [0, y, z], [0, -y, -z])
  }
  bar(w, 0x7a899d, 0.134, [-0.1, 0, 0], [0.1, 0, 0])
  return weld(w)
}
function tube(i: number) {
  const g = new T.Group(),
    c = [steel, 0xe83824, 0x252945, 0x175dd0][i],
    length = [1.14, 0.88, 1.32, 1.15][i],
    r = [0.14, 0.17, 0.25, 0.132][i]
  for (const offset of i === 3 ? [0, 0.155] : [0]) {
    const a = [0.805, 0.265 + offset, 0.33],
      b = [0.83, 0.425 + offset, length]
    bar(g, c, r, a, b)
    bar(g, steel, r + 0.025, [0.83, b[1] - 0.02, length - 0.09], b)
    bar(g, black, r * 0.77, b, [0.83, b[1] + 0.007, length + 0.026])
    bar(g, steel, r + 0.016, [0.81, a[1] + 0.03, 0.46], [0.812, a[1] + 0.04, 0.5])
  }
  return weld(g)
}
const shadowTex = () =>
  texture(64, 64, (c) => {
    const f = c.createRadialGradient(32, 32, 7, 32, 32, 32)
    f.addColorStop(0, '#141528de')
    f.addColorStop(1, '#15132c00')
    c.fillStyle = f
    c.fillRect(0, 0, 64, 64)
  })
export function trike() {
  const root = new T.Group(),
    chassis = group(root),
    car = group(root),
    fork = group(chassis, 0.51, 0, -0.7)
  const wheels = [wheel(fork, 0, 0), wheel(root, 0.51, 0.67), wheel(root, -0.945, 0.385)]
  const driver = person(yellow, true, true)
  chassis.add(driver)
  driver.position.set(0.51, 0.067, 0.105)
  driver.rotation.x = -0.09
  const riders = [0xee5053, 0xe13d84, 0xfdffdc, 0x00ab93, 0x058acd, 0xff7432, 0xb65fed].map((t, i) =>
    person(t, true, false, i),
  )
  for (const rider of riders) {
    car.add(rider)
    rider.position.set(-0.37, 0.02, 0.27)
  }
  const cargoBird = animal()
  car.add(cargoBird)
  cargoBird.position.set(-0.53, 0.855, 0.64)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.2, 3.1),
    new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity: 0.83, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.041
  root.add(shadow)
  const lamp = new T.SpotLight(0xfff7cb, 24, 22, 0.42, 0.48, 1)
  lamp.position.set(0, 1, -0.25)
  lamp.target.position.set(0, 0.14, -8)
  fork.add(lamp, lamp.target)
  box(fork, blue, 0, 1.015, -0.11, 0.395, 0.29, 0.185)
  box(fork, navy, 0, 1.01, -0.205, 0.346, 0.228, 0.02)
  box(fork, 0xfff9b2, 0, 1.01, -0.23, 0.31, 0.189, 0.024)
  bar(fork, navy, 0.052, [-0.415, 1.18, 0.24], [0.415, 1.18, 0.24])
  for (const s of [-1, 1]) {
    bar(fork, steel, 0.062, [s * 0.098, 0.32, 0], [s * 0.098, 1.15, 0.225])
    bar(fork, navy, 0.037, [s * 0.322, 1.18, 0.21], [s * 0.42, 1.44, 0.15])
    oval(fork, steel, s * 0.42, 1.45, 0.15, 0.185, 0.125, 0.07)
    oval(fork, 0xff781c, s * 0.24, 1, -0.08, 0.108, 0.098, 0.146)
    bar(chassis, steel, 0.065, [0.51 + s * 0.09, 0.33, 0.7], [0.51 + s * 0.09, 0.74, 0.36])
  }
  const wrist = group(fork, 0.335, 1.185, 0.24)
  oval(wrist, skin, 0, 0, 0, 0.139, 0.13, 0.165)
  box(wrist, navy, 0, 0.052, 0.04, 0.107, 0.04, 0.055)
  for (const [parent, x, z] of [
    [fork, 0, 0],
    [car, -0.945, 0.385],
  ] as const) {
    for (let i = -6; i < 6; i++) {
      const a = i * 0.19,
        b = a + 0.19
      const f = box(
        parent,
        steel,
        x,
        0.34 + 0.397 * Math.cos((a + b) / 2),
        z + 0.397 * Math.sin((a + b) / 2),
        0.188,
        0.034,
        0.085,
      )
      f.rotation.x = (a + b) / 2
    }
  }
  oval(chassis, blue, 0.51, 0.852, -0.25, 0.41, 0.372, 0.606)
  box(chassis, navy, 0.51, 0.764, 0.366, 0.34, 0.156, 0.969)
  box(chassis, blue, 0.51, 0.655, 0.52, 0.29, 0.156, 0.694)
  box(chassis, red, 0.51, 0.712, 0.887, 0.254, 0.108, 0.055)
  box(chassis, 0x495162, 0.51, 0.457, -0.067, 0.35, 0.32, 0.43)
  for (let i = 0; i < 6; i++) box(chassis, steel, 0.51, 0.36 + i * 0.042, -0.15, 0.383, 0.016, 0.32)
  bar(chassis, steel, 0.08, [0.63, 0.39, -0.27], [0.804, 0.24, 0.345])
  const pipes = [0, 1, 2, 3].map(tube)
  chassis.add(...pipes)
  const plate = placard('TARAY 07', '#fff3c7', '#192239', 0.348, 0.095)
  plate.position.set(0.51, 0.583, 0.928)
  chassis.add(plate)
  for (const z of [-0.41, 0.59]) bar(chassis, red, 0.075, [-1, 0.314, z], [0.56, 0.314, z])
  for (let i = 0; i < 7; i++) box(car, 0xaf693f, -0.33, 0.414, -0.473 + i * 0.216, 1.01, 0.062, 0.205)
  for (const x of [-0.848, 0.179]) {
    for (const z of [-0.59, 0.94]) bar(car, red, 0.047, [x, 0.365, z], [x, 0.996, z])
    for (const y of [0.39, 0.686, 0.978]) bar(car, red, 0.05, [x, y, -0.6], [x, y, 0.95])
  }
  for (const z of [-0.59, 0.94])
    for (const h of [0.39, 0.695, 0.978]) bar(car, red, 0.048, [-0.87, h, z], [0.201, h, z])
  box(car, black, -0.361, 0.644, 0.339, 0.812, 0.105, 0.412)
  oval(car, 0x0096ec, -0.314, 0.65, -0.327, 0.974, 0.483, 0.58)
  oval(car, 0x22a7ef, 0.088, 0.812, -0.32, 0.126, 0.144, 0.144)
  for (const [x, y, z] of [
    [-0.561, 0.65, 0.654],
    [-0.115, 0.634, 0.689],
    [-0.108, 1.016, 0.694],
  ]) {
    box(car, 0xd99447, x, y, z, 0.405, 0.39, 0.402)
    box(car, 0xffda94, x, y, z, 0.072, 0.395, 0.41)
  }
  const sign = placard('TARAY TARAY', '#eb2b2c', '#fff1ab', 0.85, 0.182)
  sign.position.set(-0.33, 0.544, 0.964)
  car.add(sign)
  for (const x of [-0.814, 0.146]) box(car, 0xff8236, x, 0.49, 0.969, 0.069, 0.078, 0.045)
  const led = group(car)
  box(led, 0x19faf4, -0.34, 0.361, 0.96, 1.12, 0.042, 0.052)
  weld(fork)
  weld(car)
  weld(chassis)
  function tick(g: Game, dt: number, fp = false, preview = false) {
    driver.visible = !fp
    riders.forEach((r, i) => {
      r.visible = g.passenger === i
    })
    cargoBird.visible = g.passenger === 6 || g.passenger < 0
    pipes.forEach((o, i) => (o.visible = i === g.save.pipe && (preview || g.event !== 4)))
    lamp.intensity = g.event === 6 ? 108 : 14
    for (const w of wheels) w.rotation.x -= (g.speed * dt) / 0.34
    fork.rotation.y = -g.steer * 0.42
    wrist.rotation.x = g.engine.throttle * 1.6
    const rumble = Math.sin(g.time * 38) * (0.003 + g.engine.throttle * 0.009),
      bump = clamp(g.bounce)
    chassis.position.y = rumble + bump * 0.45
    driver.rotation.x = -0.092 - g.engine.throttle * 0.088 + rumble
    car.position.y = 0.013 * Math.cos(g.time * 13) * Math.min(1, Math.abs(g.speed) * 0.12) + bump * 0.63
    car.rotation.z = g.roll * 0.7 + rumble
    if (g.passenger >= 0)
      riders[g.passenger].rotation.z = -g.roll + 0.1 * Math.sin(g.time * 9) * Number(g.talkTime > 0)
    led.visible = g.has(5) && Math.cos(g.time * 10) > -0.5
  }
  return { root, tick }
}
export function trafficModel(role: number, tint: number) {
  const g = new T.Group(),
    body = role ? 0xeae9da : tint
  box(g, body, 0, 0.54, 0, 1.51, 0.6, 2.88)
  box(g, 0x294260, 0, 1.025, 0.12, 1.365, 0.56, 1.89)
  box(g, body, 0, 1.346, 0.12, 1.466, 0.095, 1.99)
  for (const s of [-1, 1]) {
    for (const z of [-0.93, 0.93]) bar(g, black, 0.531, [0.63 * s, 0.286, z], [0.83 * s, 0.286, z])
    box(g, red, s * 0.497, 0.57, 1.456, 0.307, 0.148, 0.04)
    box(g, 0xffefb1, s * 0.497, 0.59, -1.456, 0.307, 0.148, 0.04)
    if (role) {
      box(g, 0x164497, s * 0.76, 0.693, 0, 0.04, 0.169, 2.882)
      box(g, s > 0 ? red : blue, s * 0.234, 1.48, 0, 0.42, 0.163, 0.312)
    }
  }
  if (role) {
    const sign = placard(role === 1 ? 'LTO' : 'POLICE', '#0c3978', '#ffffff', 0.8, 0.185)
    sign.position.set(0, 1.04, 1.074)
    g.add(sign)
  }
  weld(g)
  if (role) {
    const beacon = new T.Mesh(
      new T.BoxGeometry(0.415, 0.15, 0.39),
      new T.MeshBasicMaterial({ color: 0xff1d22 }),
    )
    beacon.name = 'beacon'
    beacon.position.y = 1.5
    g.add(beacon)
    const officer = person(0x305ab6, true, false, 2)
    officer.position.set(-0.64, -0.291, -0.091)
    officer.rotation.z = 0.17
    g.add(officer)
  }
  return g
}
