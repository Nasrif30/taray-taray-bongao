import { expect, it, describe, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {
  Engine,
  Game,
  Rhythm,
  blank,
  purchase,
  load,
  persist,
  defaults,
  fare,
  events,
  upgrades,
  pipes,
} from '../src/game'
import { Roads, project, inverse, dist, move, angle } from '../src/graph'
import { steering } from '../src/input'
const read = (f: string) => readFileSync(f, 'utf8')
const data = JSON.parse(read('public/map.json')),
  map = new Roads(data)
const game = () => new Game(map, { ...defaults, owned: [] })
const run = (g: Game, time: number, u = {}) => {
  for (let i = 0; i < time * 60; i++) g.step(1 / 60, { ...blank(), ...u })
}
describe('Tank & cash', () => {
  it.each([25, 50, 100, 200])('buys %i pesos at 95/litre', (pay) => {
    const { fuel, cash } = purchase(600, 1.5, pay)
    expect(fuel).toBeCloseTo(1.5 + pay / 95)
    expect(cash).toBe(600 - pay)
  })
  it('charges only what fits and is affordable', () => {
    expect(purchase(1000, 1.5, 380)).toEqual({ fuel: 4, cash: 762.5, cost: 237.5 })
    expect(purchase(10, 1.5, 200).cash).toBe(0)
    expect(purchase(8, 4, 100).cash).toBe(8)
    expect(purchase(0, 0, 100).fuel).toBe(0)
    expect(purchase(50, 0, -25).cash).toBe(50)
  })
  it('starts properly and cannot buy upgrades twice or on credit', () => {
    const g = game()
    expect(g.fuel).toBe(1.5)
    expect(g.cash).toBe(150)
    expect(g.buy(0)).toBe(true)
    expect(g.cash).toBe(10)
    expect(g.buy(0)).toBe(false)
    expect(g.buy(2)).toBe(false)
  })
  it('pays distance fares within limits', () => {
    expect([0, 325, 99999].map(fare)).toEqual([15, 20, 60])
    const g = game()
    g.interact()
    const pay = g.price
    g.p = map.nodes[g.target]
    g.interact()
    expect(g.rides).toBe(1)
    expect(g.cash).toBe(150 + pay)
  })
  it('persists settings, upgrades, best and pipe with invalid-save fallback', () => {
    let save = 'invalid'
    const s = {
      getItem: () => save,
      setItem: (_: string, t: string) => {
        save = t
      },
    }
    const a = load(s)
    expect(a.best).toBe(0)
    a.best = 95
    a.owned.push(1)
    a.pipe = 2
    a.mute = true
    persist(a, s)
    expect(load(s)).toEqual(a)
  })
})
describe('Motor and patterns', () => {
  it('responds continuously to fractional throttle, load and neutral', () => {
    const e = new Engine()
    let light = 0,
      loaded = 0
    for (let i = 0; i < 60; i++) light += e.step(1 / 60, 0.4, 0, 0, 0)
    expect(e.throttle).toBeCloseTo(0.4)
    expect(e.rpm).toBeGreaterThan(1900)
    for (let i = 0; i < 60; i++) loaded += e.step(1 / 60, 1, 0, 0, 1)
    expect(loaded).toBeGreaterThan(light)
    let limited = false
    for (let i = 0; i < 150; i++) {
      e.step(1 / 60, 0, 1, 0, 0)
      limited ||= e.limiter
    }
    expect(limited).toBe(true)
    expect(e.rpm).toBeLessThan(9600)
    expect(e.heat).toBeGreaterThan(8)
    for (let i = 0; i < 60; i++) e.step(1 / 60, 0, 0, 0, 0)
    expect(e.rpm).toBeLessThan(1600)
  })
  const names = [
    'Single Bomba',
    'Double Bomba',
    'Triple Bomba',
    'Rapid Bomba',
    'Long Bomba',
    'Mixed Bomba',
    'Bomba Combo',
    'Overrev Chaos',
  ]
  it.each(names)('recognizes %s', (name) => {
    const r = new Rhythm()
    for (const n of [
      [0.1],
      [0.1, 0.1],
      [0.1, 0.1, 0.1],
      [0.1, 0.1, 0.1, 0.1],
      [1],
      [0.1, 0.9],
      Array(6).fill(0.1),
      [3],
    ][names.indexOf(name)]) {
      r.step(n, true)
      expect(r.step(0.15, false)).toBeGreaterThan(0)
    }
    expect(r.label).toBe(name)
    r.step(2, false)
    expect(r.combo).toBe(1)
  })
  it('advances wanted levels, without accelerating in neutral', () => {
    const g = game(),
      seen = new Set()
    for (let i = 0; i < 440; i++) {
      run(g, 1 / 60, { bomba: 1 })
      seen.add(g.level)
    }
    expect(seen.size).toBe(6)
    expect(g.speed).toBe(0)
    expect(g.fuel).toBeLessThan(1.5)
  })
  it('changes both points and attention for the four pipes', () => {
    const results = pipes.map((_, i) => {
      const g = game()
      g.save.pipe = i
      run(g, 0.25, { bomba: 1 })
      run(g, 0.1)
      return [g.score, g.wanted]
    })
    expect(new Set(results.map((a) => a[0])).size).toBe(4)
    expect(results[3][1]).toBeGreaterThan(results[2][1])
  })
})
describe('World and controller', () => {
  it('stops, reverses and steers asymmetrically', () => {
    const g = game(),
      a = g.yaw
    run(g, 0.5, { brake: 1, steer: -1 })
    expect(g.speed).toBeLessThan(0)
    expect(g.yaw).not.toBe(a)
    run(g, 1, { hand: true })
    expect(g.speed).toBe(0)
    expect([0, 50, 100].map((x) => steering(x, 0, 100))).toEqual([-1, 0, 1])
  })
  it('hits the shoulder and applies cooldown', () => {
    const g = game()
    g.save.assist = false
    g.yaw += Math.PI / 2
    g.speed = 18
    run(g, 0.42)
    expect(g.hp).toBeLessThan(100)
    const n = g.hp
    g.bump(4)
    expect(g.hp).toBe(n)
  })
  it('ends on empty, damage, surrender or a capture', () => {
    const a = game()
    a.fuel = 0.000001
    run(a, 1)
    expect(a.fuel).toBe(0)
    expect(a.engine.running).toBe(false)
    const b = game()
    b.hp = 1
    b.bump(5)
    run(b, 0.1)
    expect(b.end).toBe('Trike down!')
    const c = game()
    c.cash = 5
    c.finish('Surrendered')
    expect(c.cash).toBe(0)
    const d = game()
    d.wanted = 70
    d.capture = 2.799
    d.agents = [
      { p: d.p, from: d.target, to: map.adj[d.target][0], t: 0, speed: 0, role: 1, wait: 0, yaw: 0 },
    ]
    run(d, 0.1)
    expect(d.end).toBe('Caught!')
  })
  it('activates event consequences', () => {
    const g = game()
    g.trigger(0)
    expect(g.hazards.some((a) => a.type === 1)).toBeTruthy()
    g.trigger(9)
    expect(g.fill(100)).toBe(25)
    g.interact()
    g.trigger(2)
    g.p = map.nodes[g.target]
    g.interact()
    expect(g.cash).toBe(125)
    for (let i = 0; i < events.length; i++) {
      g.trigger(i)
      run(g, 0.1)
      expect(g.event).toBe(i)
    }
  })
  it('can drive the first trip using only the pedals and route assist', () => {
    const g = game()
    g.interact()
    g.agents = []
    g.nextSpawn = 500
    g.countdown = 500
    for (let i = 0; i < 2600 && !g.atStop; i++) run(g, 1 / 60, { gas: 1 })
    expect(g.atStop).toBeTruthy()
  })
})
describe('Real extract checks', () => {
  const xml = gunzipSync(readFileSync('public/town.osm.gz')).toString()
  const nodes = new Map(
    Array.from(xml.matchAll(/<node id="(\d+)"[^>]*lat="([\d.]+)" lon="([\d.]+)"/g), (a) => [
      +a[1],
      [+a[3], +a[2]],
    ]),
  )
  const ways = new Map(
    Array.from(xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g), (a) => [
      +a[1],
      Array.from(a[2].matchAll(/<nd ref="(\d+)"/g), (b) => +b[1]),
    ]),
  )
  it('round trips every OSM node and preserves the original XY locations', () => {
    let error = 0,
      round = 0
    for (const p of map.nodes) {
      const src = nodes.get(p[2])!
      error = Math.max(error, dist(project(data.origin, src), p))
      round = Math.max(round, dist(src, inverse(data.origin, project(data.origin, src))))
    }
    console.log('Maximum horizontal rounding error', error)
    expect(error).toBeLessThan(0.0071)
    expect(round).toBeLessThan(1e-11)
  })
  it('preserves shared intersections, original segments and directed access', () => {
    const index = new Map(map.nodes.map((p, i) => [p[2], i]))
    const original = new Set<string>(),
      generated = new Set<string>(),
      incidence = new Map()
    for (const [i, w] of map.data.ways.entries()) {
      const source = ways.get(w.id)!
      for (let j = 1; j < source.length; j++) {
        const a = index.get(source[j - 1]),
          b = index.get(source[j])
        if (a === undefined || b === undefined) continue
        original.add([a, b, i].join())
        for (const k of [a, b]) incidence.set(k, (incidence.get(k) || new Set()).add(i))
      }
    }
    for (const [a, b, i] of data.edges) {
      generated.add([a, b, i].join())
      if (data.ways[i].dir >= 0) expect(map.adj[a]).toContain(b)
      if (data.ways[i].dir <= 0) expect(map.adj[b]).toContain(a)
    }
    console.log('Shared way nodes', [...incidence.values()].filter((a) => a.size > 1).length)
    expect(generated).toEqual(original)
    expect(index.size).toEqual(map.nodes.length)
  })
  it('proves every spawn can return to start using directed edges', () => {
    const reverse = map.adj.map(() => [] as number[])
    map.adj.forEach((ns, i) => ns.forEach((n) => reverse[n].push(i)))
    for (const edges of [map.adj, reverse]) {
      const reached = new Set([game().target])
      for (const n of reached) edges[n].forEach((x) => reached.add(x))
      expect(reached.size).toEqual(map.nodes.length)
    }
  })
  it('routes between mapped places and generates reachable pickups', () => {
    for (const name of [
      'Bongao Public Market',
      'Bongao Municipal Hall',
      'Masjid Jamih',
      'Port Bongao Lighthouse',
      'Bud Bongao',
      'Wet Market',
    ]) {
      const place = data.places.find((p: any) => p[2] === name),
        n = map.node(place),
        route = map.route(map.node([0, 0]), n)
      expect(route.length).toBeGreaterThan(1)
      console.log(
        name,
        'approach distance',
        Math.round(dist(place, map.nodes[n])),
        'route m',
        Math.round(map.length(route)),
      )
    }
    const g = game()
    for (let i = 0; i < 50; i++) {
      g.p = map.nodes[g.target]
      g.road = map.nearest(g.p)
      g.interact()
      expect(map.route(g.road.node, g.target).length).toBeGreaterThan(0)
    }
  })
  it('matches terrain mesh heights, coastline and draped road surface samples', () => {
    const bytes = readFileSync('public/land.bin')
    const xyz = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4)
    let max = 0,
      maxGrade = 0
    const shore = new Map<number, number[][]>()
    for (let i = 0; i < xyz.length; i += 3) {
      const x = xyz[i],
        z = xyz[i + 2]
      max = Math.max(max, Math.abs(map.height([x, z]) - xyz[i + 1]))
      const k = Math.floor(x) * 10000 + Math.floor(z)
      if (!shore.has(k)) shore.set(k, [])
      shore.get(k)!.push([x, z])
    }
    for (const [a, b] of data.edges) {
      const p = map.nodes[a],
        q = map.nodes[b],
        d = dist(p, q),
        yaw = angle(p, q),
        n = Math.ceil(d / 3)
      for (let j = 0; j < n; j++) {
        const h = (i: number) => map.height(move(p, yaw, (i * d) / n))
        maxGrade = Math.max(maxGrade, (Math.abs(h(j + 1) - h(j)) * n) / d)
        expect(Math.abs((h(j) + h(j + 1)) / 2 + 0.135 - h(j + 0.5))).toBeLessThan(0.32)
      }
    }
    const gaps = map.data.coast.flat().map((p) => {
      const k = Math.floor(p[0]) * 10000 + Math.floor(p[1])
      let gap = Infinity
      for (const x of [-10000, 0, 10000])
        for (const z of [-1, 0, 1])
          for (const q of shore.get(k + x + z) || []) gap = Math.min(gap, dist(p, q))
      return gap
    })
    console.log({ maxGrade, max, maxShoreGap: Math.max(...gaps), total: gaps.length })
    expect(Math.max(...gaps)).toBeLessThan(0.001)
    expect(max).toBeLessThan(0.002)
    expect(maxGrade).toBeLessThan(0.15)
  })
  it('includes attribution and access to source and derivation', () => {
    expect(read('index.html')).toContain('© OpenStreetMap contributors')
    expect(read('MAP_SOURCES.md')).toContain('ODbL')
    expect(read('THIRD_PARTY_ASSETS.md')).toContain('CC0')
    expect(read('index.html')).toContain('https://www.openstreetmap.org/copyright')
  })
})
