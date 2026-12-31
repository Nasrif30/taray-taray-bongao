import { Roads, angle, dist, delta, clamp, pick, move, mix, type P } from './graph'
import lines from './lines.json'
export const upgrades = [
  ['Racing Sidecar', 140, '+20% acceleration'],
  ['Legendary Tambutso', 120, '+50% Bomba points'],
  ['Reinforced Tires', 85, 'Halves collision damage'],
  ['Improved Suspension', 70, 'Absorbs pothole damage'],
  ['Fuel-Efficient Engine', 110, 'Uses 28% less gasoline'],
  ['Disco LED Lights', 75, 'Night lights and ₱5 tips'],
  ['Premium Horn', 60, 'Clears traffic for 4 seconds'],
  ['Passenger Comfort Package', 95, '₱8 tips and calmer passengers'],
] as const
export const events = [
  'Chicken invasion',
  'Goat crossing',
  'No fare!',
  'Big bill • ₱1,000',
  'Loose exhaust',
  'Wobbly sidecar',
  'Brownout',
  'Tropical rain',
  'Pothole festival',
  'Gasoline crisis',
  'Rival • score 500 in 15s',
  'Angry auntie',
  'Traffic jam',
]
export const levels = [
  'Peaceful',
  'Suspicious',
  'LTO alerted',
  'Police pursuit',
  'Bongao Chaos',
  'Municipality-wide madness',
]
export const passengers = [
  'Late student',
  'Talkative auntie',
  'Office worker',
  'Market vendor',
  'Island tourist',
  'Veggie seller',
  'Chicken courier',
]
export const pipes = [
  { name: 'Street Chrome', note: 'Balanced • warm rumble', tone: 1, heat: 1, score: 1 },
  {
    name: 'Shorty',
    note: 'Sharp bark • +10% points, +15% attention',
    tone: 1.24,
    heat: 1.15,
    score: 1.1,
  },
  {
    name: 'Bass Cannon',
    note: 'Deep growl • −20% attention, −10% points',
    tone: 0.79,
    heat: 0.8,
    score: 0.9,
  },
  {
    name: 'Twin Thunder',
    note: 'Twin roar • +20% points, +30% attention',
    tone: 1.1,
    heat: 1.3,
    score: 1.2,
  },
]
export const defaults = {
  best: 0,
  pipe: 0,
  owned: [] as number[],
  volume: 0.65,
  sfx: 0.8,
  mute: false,
  quality: 1,
  scale: 1,
  locale: 'mix',
  assist: true,
}
export type Save = typeof defaults
export function load(storage: Pick<Storage, 'getItem'>): Save {
  try {
    const data = JSON.parse(storage.getItem('bomba-v1') || '{}')
    return { ...defaults, ...data, owned: Array.isArray(data.owned) ? data.owned : [] }
  } catch {
    return { ...defaults, owned: [] }
  }
}
export function persist(s: Save, storage: Pick<Storage, 'setItem'>) {
  try {
    storage.setItem('bomba-v1', JSON.stringify(s))
  } catch {}
}
export function fare(distance: number) {
  return clamp(15 + Math.floor(distance / 65), 15, 60)
}
export function purchase(cash: number, fuel: number, payment: number) {
  const cost = Number(Math.min(cash, Math.max(0, payment), Math.max(0, (4 - fuel) * 95)).toFixed(8))
  return { fuel: clamp(fuel + cost / 95, 0, 4), cash: Math.max(0, cash - cost), cost }
}
export class Engine {
  throttle = 0
  rpm = 1250
  load = 0
  heat = 0
  limiter = false
  running = true
  step(dt: number, gas: number, neutral: number, speed: number, weight: number) {
    if (!this.running) {
      this.rpm = 0
      this.throttle = 0
      return 0
    }
    this.throttle = mix(this.throttle, clamp(neutral || gas), 1 - Math.exp(-dt * (neutral ? 17 : 9)))
    this.load = neutral ? 0 : clamp(gas * (1 - speed / 31) + weight * 0.1)
    this.limiter = this.rpm >= 9250 || (this.limiter && this.rpm > 8420)
    const target = this.limiter
      ? 6800
      : 1220 +
        Math.min(
          8450,
          neutral ? 8600 * this.throttle : Math.max(speed * 315, 3000 * this.throttle + speed * 180),
        )
    this.rpm = mix(this.rpm, target, 1 - Math.exp(-dt * (this.limiter ? 10 : neutral ? 5.1 : 3.4)))
    this.heat = clamp(
      this.heat + dt * (this.rpm > 8000 ? (neutral ? 13 : 1.6) : this.rpm > 6200 ? 0.8 : -5),
      0,
      100,
    )
    return (
      dt *
      (0.00045 +
        0.0022 * this.throttle +
        0.0024 * this.load +
        0.005 * (this.rpm / 9500) ** 3 +
        (neutral ? 0.007 * neutral : 0)) *
      (1 + weight * 0.15)
    )
  }
}
export class Rhythm {
  held = 0
  gap = 9
  last = 0
  count = 0
  label = ''
  combo = 1
  flash = 0
  chain = 0
  step(dt: number, pressed: boolean) {
    this.flash = Math.max(0, this.flash - dt)
    let points = 0
    if (pressed) {
      if (!this.held && this.gap > 1.45) {
        this.chain = this.count = this.last = 0
        this.combo = 1
      }
      this.held += dt
      if (this.held > 2.3) {
        this.label = 'Overrev Chaos'
        this.flash = 0.5
        points = dt * 35
      } else if (this.held > 0.72) {
        this.label = 'Long Bomba'
        this.flash = 0.5
      }
    } else if (this.held) {
      this.count++
      this.chain++
      this.combo = clamp(this.chain, 1, 8)
      this.label =
        this.held > 2.3
          ? 'Overrev Chaos'
          : this.chain >= 6
            ? 'Bomba Combo'
            : this.last && Math.abs(this.held - this.last) > 0.42
              ? 'Mixed Bomba'
              : this.held > 0.72
                ? 'Long Bomba'
                : this.count >= 4 && this.gap < 0.38
                  ? 'Rapid Bomba'
                  : this.count >= 3
                    ? 'Triple Bomba'
                    : this.count === 2
                      ? 'Double Bomba'
                      : 'Single Bomba'
      points = (20 + Math.min(80, this.held * 60)) * this.combo
      this.last = this.held
      this.held = 0
      this.gap = 0
      this.flash = 1.38
    } else {
      this.gap += dt
      if (this.gap > 1.45) this.combo = 1
    }
    return points
  }
}
export const blank = () => ({ gas: 0, brake: 0, steer: 0, bomba: 0, hand: false })
export type Input = ReturnType<typeof blank>
export type Agent = {
  p: P
  from: number
  to: number
  t: number
  yaw: number
  role: number
  wait: number
  speed: number
  rival?: boolean
}
export type Obstacle = { p: P; yaw: number; type: number; t: number }
export class Game {
  p: P
  yaw: number
  speed = 0
  steer = 0
  roll = 0
  bounce = 0
  time = 0
  fuel = 1.5
  cash = 150
  hp = 100
  engine = new Engine()
  rhythm = new Rhythm()
  score = 0
  wanted = 0
  capture = 0
  cool = 0
  get level() {
    return Math.min(5, Math.floor(this.wanted / 20))
  }
  end = ''
  fine = 0
  notice = ''
  noticeTime = 0
  speech = ''
  talkTime = 0
  pop = 0
  blast = 0
  passenger = -1
  target: number
  tripTime = 0
  price = 0
  rides = 0
  nextPassenger = pick([0, 1, 2, 3, 4, 5, 6])
  agents: Agent[] = []
  hazards: Obstacle[] = []
  stations: number[]
  event = -1
  duration = 0
  countdown = 25
  eventScore = 0
  honk = 0
  path: number[] = []
  routeTime = 0
  road
  gasNav = false
  nextSpawn = 0
  payEvent = -1
  fx: (name: string) => void = () => {}
  onSave: () => void = () => {}
  constructor(
    public map: Roads,
    public save: Save,
  ) {
    this.target = map.node([160, 19])
    this.p = map.nodes[this.target].slice(0, 2)
    this.yaw = angle(this.p, map.nodes[map.node([238, 87])])
    this.road = map.nearest(this.p)
    this.stations = [
      [323, 153],
      [-80, -21],
      [-1200, 55],
      [-3300, 400],
      [-703, 1890],
      [660, 520],
      [-3170, -925],
      [-2480, 2270],
    ].map((p) => map.node(p))
    this.reroute()
    for (let i = 0; i < 10; i++) this.spawn(0)
    this.scatter(0, 9)
  }
  has(i: number) {
    return this.save.owned.includes(i)
  }
  buy(i: number) {
    if (!upgrades[i] || this.has(i) || this.cash < upgrades[i][1]) return false
    this.cash -= upgrades[i][1]
    this.save.owned.push(i)
    this.onSave()
    this.fx('cash')
    return true
  }
  get station() {
    return this.stations.reduce((a, b) =>
      dist(this.p, this.map.nodes[a]) < dist(this.p, this.map.nodes[b]) ? a : b,
    )
  }
  get goal() {
    return this.gasNav ? this.station : this.target
  }
  get atFuel() {
    return dist(this.p, this.map.nodes[this.station]) < 13
  }
  get atStop() {
    return dist(this.p, this.map.nodes[this.target]) < 13
  }
  get prompt() {
    return this.atStop
      ? this.passenger >= 0
        ? 'Drop off • ₱' + this.price
        : 'Pick up • ' + passengers[this.nextPassenger]
      : this.atFuel
        ? 'Gas & repairs • ₱95/L'
        : ''
  }
  fill(pay: number) {
    const { cash, fuel, cost } = purchase(
      this.cash,
      this.fuel,
      this.event === 9 ? Math.min(pay, 25) : pay,
    )
    this.cash = cash
    this.fuel = fuel
    this.gasNav = false
    this.reroute()
    if (cost) this.fx('cash')
    return cost
  }
  repair() {
    if (this.hp < 100 && this.cash >= 30) {
      this.hp = 100
      this.cash -= 30
      this.fx('cash')
    }
  }
  say(i: number) {
    if (this.passenger < 0 || (this.talkTime > 0 && i < 7)) return
    const l = (this.save.locale === 'mix' ? pick(['tl', 'en']) : this.save.locale) as keyof typeof lines
    this.speech = lines[l]?.[i] || lines.en[i]
    this.talkTime = 2.8
    this.fx('voice')
  }
  tell(text: string, t = 2.6) {
    this.notice = text
    this.noticeTime = t
  }
  near(min: number, max: number) {
    return this.map.data.core.filter((n) => {
      const d = dist(this.p, this.map.nodes[n])
      return d >= min && d < max
    })
  }
  reroute() {
    this.path = this.map.route(this.road.node, this.goal)
    this.routeTime = 0.45
  }
  interact() {
    if (this.end) return
    if (Math.abs(this.speed) > 3.6) {
      this.tell('Slow down to stop!')
      return
    }
    if (!this.atStop) {
      if (this.atFuel) return 'pump'
      this.tell('Follow the yellow route')
      return
    }
    this.gasNav = false
    this.speed = 0
    if (this.passenger < 0) {
      this.passenger = this.nextPassenger
      this.tripTime = 0
      this.talkTime = 0
      this.speech = ''
      const pool = this.near(190, 1150).filter((n) => !this.stations.includes(n))
      this.target = this.rides
        ? pick(pool.length ? pool : this.map.data.core)
        : this.map.node(
            pick([
              [389, 194],
              [465, 237],
              [500, 259],
            ]),
          )
      this.reroute()
      this.price = fare(this.map.length(this.path))
      this.tell(passengers[this.passenger] + ' • ₱' + this.price)
      this.fx('cash')
      if (this.passenger === 6) this.fx('chicken')
    } else {
      const tip = (this.has(5) ? 5 : 0) + (this.has(7) ? 8 : 0)
      let pay = this.price + tip,
        bonus = ''
      if (this.payEvent === 2) {
        pay = 0
        bonus = ' • Utang muna!'
      }
      if (this.payEvent === 3) {
        if (this.cash < 1000 - this.price) {
          pay += 15
          bonus = ' • No change! ₱15 tip'
        } else bonus = ' • Gave ₱' + (1000 - this.price) + ' change'
      }
      this.cash += pay
      this.score += 100
      this.rides++
      this.fx('cash')
      this.say(8)
      this.tell('+₱' + pay + bonus + ' • +100', 3.4)
      this.passenger = -1
      this.payEvent = -1
      this.nextPassenger = pick([0, 1, 2, 3, 4, 5, 6])
      const stops = this.near(30, 220).filter((n) => !this.stations.includes(n))
      const ahead = stops.filter(
        (n) => Math.abs(delta(angle(this.p, this.map.nodes[n]), this.yaw)) < 1.24,
      )
      this.target = pick(ahead.length ? ahead : stops) ?? this.road.node
      this.reroute()
    }
  }
  finish(reason: string) {
    if (this.end) return
    this.end = reason
    this.engine.running = false
    this.engine.rpm = 0
    this.speed = 0
    if (reason === 'Caught!' || reason === 'Surrendered') {
      this.fine = Math.min(this.cash, 25 + 10 * this.level)
      this.cash -= this.fine
    }
    this.save.best = Math.max(this.save.best, Math.floor(this.score))
    this.onSave()
    this.fx('stop')
  }
  bump(power: number) {
    if (this.cool > 0) return
    this.hp = Math.max(0, this.hp - power * (this.has(2) ? 0.5 : 1))
    this.speed *= -0.19
    this.cool = 1.1
    this.bounce = 0.32
    this.say(3)
    this.fx('crash')
  }
  horn() {
    this.honk = this.has(6) ? 4 : 1.35
    this.fx(this.has(6) ? 'premium' : 'horn')
  }
  spawn(role: number) {
    const pool = this.near(role ? 70 : 45, role ? 180 : 290).filter((n) =>
      this.agents.every((a) => dist(a.p, this.map.nodes[n]) > 12),
    )
    if (!pool.length) return
    const from = pick(pool),
      to = pick(this.map.adj[from]),
      p = this.map.nodes[from]
    this.agents.push({
      from,
      to,
      p,
      t: 0,
      yaw: angle(p, this.map.nodes[to]),
      role,
      speed: role ? 11 + this.level * 1.8 : 5 + Math.random() * 5,
      wait: 0,
    })
  }
  traffic(dt: number) {
    const cops = this.level < 2 ? 0 : this.level - 1
    let retained = 0
    this.agents = this.agents.filter((a) => dist(a.p, this.p) < 420 && (!a.role || retained++ < cops))
    if ((this.nextSpawn -= dt) < 0) {
      this.nextSpawn = 0.65
      if (this.agents.filter((a) => a.role).length < cops) this.spawn(this.level === 2 ? 1 : 2)
      if (this.agents.filter((a) => !a.role).length < 11) this.spawn(0)
    }
    let close = false
    for (const a of this.agents) {
      let { from, to } = a
      const x = this.map.nodes[from],
        z = this.map.nodes[to],
        d = dist(x, z) || 1
      const jam = !a.role && this.event === 12 && this.honk <= 0
      const waiting = this.agents.some(
        (b) => b !== a && dist(b.p, a.p) < 4.4 && Math.abs(delta(angle(a.p, b.p), a.yaw)) < 0.65,
      )
      a.wait = waiting ? a.wait + dt : 0
      const flee = this.honk > 0 && !a.role
      const caught = a.role && dist(this.p, a.p) < 5.5
      a.t +=
        (dt * a.speed * (caught ? 0 : jam ? 0.12 : waiting && a.wait < 1.6 ? 0.09 : flee ? 1.4 : 1)) / d
      a.yaw = angle(x, z)
      a.p = move(x, a.yaw, Math.min(1, a.t) * d, a.role ? 0.2 : flee ? 2.65 : 1.35)
      if (a.t >= 1) {
        const options = this.map.adj[to].filter((k) => k !== from)
        a.from = to
        a.to =
          (a.role ? this.map.route(to, this.road.node, 0.4)[1] : undefined) ??
          pick(options.length ? options : this.map.adj[to])
        a.t = 0
      }
      if (a.role && dist(this.p, a.p) < 7) close = true
      if (!a.role && dist(this.p, a.p) < 1.65 && Math.abs(this.speed) > 3 && !flee) this.bump(6)
    }
    this.capture = clamp(this.capture + dt * (close ? 1 : -0.75), 0, 2.8)
    if (this.capture >= 2.8) this.finish('Caught!')
  }
  scatter(type: number, count: number) {
    const near = this.near(24, 320)
    for (let j = 0; j < count; j++) {
      const i = pick(near) ?? this.road.node
      let p = this.map.nodes[i],
        yaw = this.map.nearest(p).yaw
      if (this.event >= 0 && j < 7) {
        p = this.map.nearest(move(this.p, this.yaw, 16 + j * 3)).q
        yaw = this.map.nearest(p).yaw
      }
      this.hazards.push({ p: move(p, yaw, 0, Math.random() * 3 - 1.5), type, yaw, t: Math.random() * 6 })
    }
  }
  trigger(id: number) {
    this.event = id
    this.eventScore = this.score
    this.duration = id === 10 ? 15 : 13
    this.countdown = 33 + Math.random() * 19
    if (id === 0 || id === 1) {
      this.scatter(id + 1, 9)
      this.fx(id ? 'goat' : 'chicken')
    }
    if (id === 8) this.scatter(0, 14)
    if (id === 2 || id === 3) this.payEvent = id
    if (id === 11) {
      this.wanted += 12
      this.fx('voice')
      this.tell('“Kuya! May natutulog!”')
    }
    if (id === 10) {
      const from = this.path.find((i) => dist(this.p, this.map.nodes[i]) > 12) ?? this.road.node
      const to = this.map.adj[from][0],
        p = this.map.nodes[from]
      this.agents.push({
        from,
        to,
        p,
        t: 0,
        yaw: angle(p, this.map.nodes[to]),
        role: 0,
        rival: true,
        speed: 4.5,
        wait: 0,
      })
    }
  }
  director(dt: number) {
    this.duration -= dt
    if (this.event >= 0 && this.duration <= 0) {
      if (this.event === 10) {
        const ok = this.score - this.eventScore >= 500
        if (ok) {
          this.cash += 40
          this.fx('cash')
        }
        this.tell(ok ? 'Bomba champ! +₱40' : 'Rival wins this round')
      }
      this.event = -1
    }
    if ((this.countdown -= dt) <= 0)
      this.trigger(
        pick(
          events
            .map((_, i) => i)
            .filter(
              (i) => ![2, 3].includes(i) || (this.rides > 0 && this.passenger >= 0 && this.payEvent < 0),
            ),
        ),
      )
    this.hazards = this.hazards.filter((h) => {
      h.t += dt
      if (dist(h.p, this.p) > 450 || (h.type && h.t > 22)) return false
      if (h.type) h.p = move(h.p, h.yaw, 0, dt * (this.honk > 0 ? 3 : Math.cos(h.t) * 1.9))
      if (dist(this.p, h.p) < 1.5) {
        if (h.type) {
          this.fx(h.type === 1 ? 'chicken' : 'goat')
          this.speed *= 0.55
          this.score += 5
          this.tell('Animal crossing! +5')
        } else {
          this.fx('crash')
          this.say(2)
          this.bounce = this.has(3) ? 0.09 : 0.3
          this.hp = Math.max(0, this.hp - (this.has(3) ? 0 : 3))
          this.speed *= 0.79
        }
        return false
      }
      return true
    })
    if (this.hazards.length < 5) this.scatter(0, 4)
  }
  drive(dt: number, u: Input) {
    const map = this.map,
      s = Math.abs(this.speed),
      reverse = this.speed < 0
    const gas = u.bomba ? 0 : u.gas,
      weight = this.passenger >= 0 ? 1 : 0
    const fuel = this.engine.step(dt, gas, u.bomba, s, weight)
    this.fuel = Math.max(0, this.fuel - fuel * (this.has(4) ? 0.72 : 1))
    const old = this.rhythm.held
    const pipe = pipes[this.save.pipe] || pipes[0]
    this.score +=
      this.rhythm.step(dt, !!u.bomba) *
      (this.has(1) ? 1.5 : 1) *
      (this.event === 4 ? 0.55 : 1) *
      pipe.score
    const release = old && !u.bomba
    if (
      release ||
      (this.engine.limiter && this.pop <= 0) ||
      (this.engine.rpm > 6500 && Math.random() < dt * 0.6)
    ) {
      this.pop = 0.12
      this.fx('pop')
    }
    this.wanted = clamp(
      this.wanted +
        (u.bomba ? dt * pipe.heat * (12 + this.engine.rpm / 1400) : this.rhythm.gap > 3 ? -dt * 2.6 : 0) +
        (release ? 4.5 * pipe.heat : 0),
      0,
      119,
    )
    if (this.engine.heat >= 99) this.hp = Math.max(0, this.hp - dt * 3)
    const accel = gas * (reverse ? 12 : 6.8) * (this.has(0) ? 1.2 : 1) * (weight ? 0.9 : 1)
    this.speed += dt * (accel - u.brake * (this.speed > 0 ? 12 : 4))
    const loss = dt * (u.hand ? 18 : this.event === 7 ? 0.3 : 0.66) + dt * s * 0.084
    this.speed =
      Math.sign(this.speed) *
      clamp(Math.abs(this.speed) - loss, 0, this.speed < 0 ? 6 : this.hp < 25 ? 11 : 23)
    if (this.road.d > this.road.way.width / 2) this.speed *= Math.exp(-dt * 1.45)
    this.steer = mix(this.steer, u.steer, 1 - Math.exp(-dt * (this.event === 7 ? 4 : 11)))
    const turn = this.steer * (1 + this.steer * 0.09) * (u.hand ? 1.45 : 1)
    this.yaw +=
      dt *
      Math.sign(this.speed) *
      clamp(s / 3) *
      (turn * (2.05 - 0.035 * s) + 0.008 + (this.event === 5 ? 0.58 * Math.sin(this.time * 6) : 0))
    // Gentle assistance follows the highlighted route when the wheel is released.
    if (Math.abs(this.steer) < 0.09 && s > 0.2) {
      let hd = this.road.yaw
      if (Math.abs(delta(hd, this.yaw)) > Math.PI / 2) hd += Math.PI
      if (this.save.assist && !reverse && this.path.length > 1) {
        const aim =
          this.path.find((i, j) => j > 0 && dist(this.p, map.nodes[i]) > Math.max(6, s * 0.48)) ??
          this.goal
        const target = angle(this.p, map.nodes[aim])
        if (Math.abs(delta(target, this.yaw)) < 1.95) hd = target
      }
      const diff = delta(hd, this.yaw)
      if (Math.abs(diff) < (this.save.assist ? 1.95 : 0.25))
        this.yaw += clamp(diff, -0.6, 0.6) * Math.min(dt * 6, 1)
    }
    const next = move(this.p, this.yaw, this.speed * dt),
      r = map.nearest(next)
    const limit = r.way.width / 2 + 0.7
    if (r.d > limit) {
      this.p = move(r.q, angle(r.q, next), limit - 0.05)
      if (s > 7 && Math.abs(Math.sin(this.yaw - r.yaw)) > 0.48) this.bump(5)
      else {
        this.speed *= Math.exp(-4 * dt)
        this.yaw +=
          delta(r.yaw + (Math.cos(r.yaw - this.yaw) < 0 ? Math.PI : 0), this.yaw) * Math.min(1, dt * 5)
      }
    } else this.p = next
    if (r.node !== this.road.node) this.routeTime = 0
    this.road = r
    this.roll = mix(
      this.roll,
      turn * s * 0.009 + (this.event === 5 ? Math.sin(this.time * 11) * 0.12 : 0),
      dt * 7,
    )
    if (this.passenger >= 0) {
      this.tripTime += dt
      if (this.level >= 3) this.say(5)
      else if (u.brake && s > 9) this.say(1)
      else if (this.rhythm.held > (this.has(7) ? 1.7 : 0.7) || this.rhythm.combo > (this.has(7) ? 4 : 2))
        this.say(this.has(7) ? 6 : 0)
      else if (this.tripTime > 65 && this.tripTime % 25 < dt) this.say(4)
      else if (this.atStop && s > 4) this.say(7)
    }
  }
  step(dt: number, u: Input) {
    if (this.end) return
    this.time += dt
    for (const k of ['pop', 'cool', 'honk', 'bounce', 'noticeTime', 'talkTime', 'routeTime'] as const)
      this[k] -= dt
    this.drive(dt, u)
    if (this.routeTime <= 0) this.reroute()
    this.traffic(dt)
    this.director(dt)
    if (this.fuel <= 0) this.finish('Ubos ang gas!')
    if (this.hp <= 0) this.finish('Trike down!')
    if (Math.floor(this.score) > this.save.best) {
      this.save.best = Math.floor(this.score)
      if (this.rhythm.held === 0) this.onSave()
    }
  }
}
