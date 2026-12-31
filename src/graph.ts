export type P = number[]
export type Way = {
  id: number
  name: string
  width: number
  dir: number
  highway: string
  bridge?: string
  sidewalk?: string
  layer?: string
}
export type Data = {
  points: P[]
  ways: Way[]
  edges: P[]
  core: number[]
  bounds: P
  places: [number, number, string, string, string][]
  coast: P[][]
  buildings: [P[], number, string, number][]
  heights: number[]
  grid: P
  origin: P
}
export const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const angle = (a: P, b: P) => Math.atan2(b[0] - a[0], a[1] - b[1])
export const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const move = (p: P, yaw: number, len: number, right = 0) => [
  p[0] + Math.sin(yaw) * len + Math.cos(yaw) * right,
  p[1] - Math.cos(yaw) * len + Math.sin(yaw) * right,
]
export const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
export function project([lon, lat, sx, sz]: P, p: P) {
  return [(p[0] - lon) * sx, (lat - p[1]) * sz]
}
export function inverse([lon, lat, sx, sz]: P, p: P) {
  return [lon + p[0] / sx, lat - p[1] / sz]
}
export function closest(p: P, a: P, b: P) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))
  return [a[0] + t * dx, a[1] + t * dz]
}
export class Roads {
  nodes: P[]
  adj: number[][]
  buckets = new Map<number, P[]>()
  constructor(public data: Data) {
    this.nodes = data.points
    this.adj = this.nodes.map(() => [])
    for (const edge of data.edges) {
      const [i, j, w] = edge,
        way = data.ways[w],
        a = this.nodes[i],
        b = this.nodes[j]
      if (way.dir >= 0) this.adj[i].push(j)
      if (way.dir <= 0) this.adj[j].push(i)
      for (
        let x = Math.floor((Math.min(a[0], b[0]) - 20) / 40);
        x <= Math.floor((Math.max(a[0], b[0]) + 20) / 40);
        x++
      )
        for (
          let z = Math.floor((Math.min(a[1], b[1]) - 20) / 40);
          z <= Math.floor((Math.max(a[1], b[1]) + 20) / 40);
          z++
        ) {
          const k = x * 1000 + z
          if (!this.buckets.has(k)) this.buckets.set(k, [])
          this.buckets.get(k)!.push(edge)
        }
    }
  }
  nearest(p: P) {
    let d = Infinity,
      hit: P = [],
      q: P = []
    for (const edge of this.buckets.get(Math.floor(p[0] / 40) * 1000 + Math.floor(p[1] / 40)) ||
      this.data.edges) {
      const a = closest(p, this.nodes[edge[0]], this.nodes[edge[1]]),
        r = dist(p, a)
      if (r < d) {
        d = r
        hit = edge
        q = a
      }
    }
    const [i, j, w] = hit
    return {
      d,
      q,
      i,
      j,
      w,
      way: this.data.ways[w],
      node: dist(p, this.nodes[i]) < dist(p, this.nodes[j]) ? i : j,
      yaw: angle(this.nodes[i], this.nodes[j]),
    }
  }
  node(p: P) {
    let best = Infinity,
      n = 0
    for (const i of this.data.core) {
      const d = dist(p, this.nodes[i])
      if (d < best) {
        best = d
        n = i
      }
    }
    return n
  }
  // A* with a straight-line lower bound. Random cost variation for arcade pursuers.
  route(a: number, b: number, chaos = 0) {
    const open = new Set([a]),
      cost = new Map([[a, 0]]),
      f = new Map([[a, 0]]),
      prev = new Map<number, number>()
    while (open.size) {
      let n = a,
        score = Infinity
      for (const i of open)
        if (f.get(i)! < score) {
          score = f.get(i)!
          n = i
        }
      if (n === b) {
        const path = [b]
        while (n !== a) {
          n = prev.get(n)!
          path.push(n)
        }
        return path.reverse()
      }
      open.delete(n)
      for (const i of this.adj[n]) {
        const next = cost.get(n)! + dist(this.nodes[n], this.nodes[i]) * (1 + chaos * Math.random())
        if (next < (cost.get(i) ?? Infinity)) {
          cost.set(i, next)
          prev.set(i, n)
          f.set(i, next + dist(this.nodes[b], this.nodes[i]))
          open.add(i)
        }
      }
    }
    return []
  }
  length(path: number[]) {
    return path.reduce((s, n, i) => s + (i ? dist(this.nodes[n], this.nodes[path[i - 1]]) : 0), 0)
  }
  height([x, z]: P) {
    const {
      bounds,
      grid: [s, w, h],
      heights: H,
    } = this.data
    let u = clamp((x - bounds[0]) / s, 0, w - 1.001),
      v = clamp((z - bounds[1]) / s, 0, h - 1.001)
    const index = Math.floor(v) * w + Math.floor(u)
    u %= 1
    v %= 1
    const a = H[index],
      b = H[index + 1],
      c = H[index + w],
      d = H[index + w + 1]
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
  }
  label(n: number) {
    const p = this.nodes[n],
      rd = this.nearest(p).way.name
    let name = '',
      d = Infinity
    for (const [x, z, l, k] of this.data.places) {
      const r = Math.hypot(x - p[0], z - p[1])
      if (r < d && (['quarter', 'village', 'neighbourhood'].includes(k) || r < 60)) {
        name = l
        d = r
      }
    }
    return rd && d > 80 ? rd : name || 'Bongao'
  }
}
