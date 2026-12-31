import { Game } from './game'
import { dist, type P, clamp } from './graph'
import type { View } from './view'
export function chart(canvas: HTMLCanvasElement, g: Game, v: View, full = false) {
  const ctx = canvas.getContext('2d')!,
    { nodes, data } = g.map
  if (full) {
    canvas.width = innerWidth
    canvas.height = innerHeight
  }
  const w = canvas.width,
    h = canvas.height,
    mid = full ? v.pan : g.p,
    scale = full ? h / (v.zoom * 2 * Math.tan((55 * Math.PI) / 360)) : 1.07
  const screen = ([x, z]: P) => [w / 2 + (x - mid[0]) * scale, h / 2 + (z - mid[1]) * scale]
  const line = (path: P[]) => {
    path.forEach((p, i) => {
      const [x, y] = screen(p)
      if (!i) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
  }
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (!full) {
    ctx.fillStyle = '#20accc'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#9bd280'
    for (const coast of data.coast) {
      ctx.beginPath()
      line(coast)
      ctx.fill()
    }
  }
  ctx.beginPath()
  for (const [a, b] of data.edges) {
    if (!full && dist(nodes[a], mid) > 420 && dist(nodes[b], mid) > 420) continue
    line([nodes[a], nodes[b]])
  }
  ctx.strokeStyle = '#26334d'
  ctx.lineWidth = full ? 3 : 13
  ctx.stroke()
  ctx.strokeStyle = '#fffbdf'
  ctx.lineWidth = full ? 1.3 : 8
  ctx.stroke()
  ctx.beginPath()
  line([g.p, ...g.path.map((i) => nodes[i]), nodes[g.goal]])
  ctx.lineWidth = full ? 6 : 14
  ctx.strokeStyle = '#443437'
  ctx.stroke()
  ctx.lineWidth = full ? 4 : 9
  ctx.strokeStyle = '#ffde18'
  ctx.stroke()
  function marker(p: P, c: string, r: number, txt = '') {
    const [x, y] = screen(p)
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#12223b'
    ctx.lineWidth = full ? 2 : 4
    ctx.stroke()
    ctx.textAlign = 'center'
    if (txt) {
      ctx.font = 'bold ' + r * 1.47 + 'px Arial'
      ctx.fillStyle = '#142241'
      ctx.fillText(txt, x, y + r * 0.49)
    }
  }
  for (const n of g.stations) marker(nodes[n], '#54fbb3', full ? 8 : 16, 'G')
  for (const a of g.agents) if (a.role) marker(a.p, '#ff4946', full ? 5 : 12, '!')
  for (const z of g.hazards) marker(z.p, z.type ? '#ffb157' : '#714733', full ? 2 : 5)
  if (full) {
    for (const [x, z, name, kind] of data.places) {
      if (
        v.zoom > 2400 &&
        !['hill', 'quarter', 'town', 'village', 'townhall', 'marketplace'].includes(kind)
      )
        continue
      const [a, b] = screen([x, z])
      ctx.font = 'bold 13px Arial'
      ctx.strokeStyle = '#102040'
      ctx.lineWidth = 3
      ctx.strokeText(name, a, b)
      ctx.fillStyle = 'white'
      ctx.fillText(name, a, b)
    }
    if (v.zoom < 1500)
      data.ways.forEach((way, i) => {
        if (way.name) {
          const e = data.edges.filter((e) => e[2] === i)
          if (e.length < 5) return
          const [a, b] = screen(nodes[e[Math.floor(e.length / 2)][0]])
          ctx.font = 'italic 12px Arial'
          ctx.fillStyle = '#14243b'
          ctx.strokeStyle = '#fff9d9'
          ctx.strokeText(way.name, a, b)
          ctx.fillText(way.name, a, b)
        }
      })
  } else {
    ctx.fillStyle = '#10203b'
    ctx.font = 'bold 26px Arial'
    ctx.fillText('N', 27, 36)
  }
  const q = nodes[g.goal],
    xy = screen(q)
  if (!full && Math.max(Math.abs(xy[0] - w / 2), Math.abs(xy[1] - h / 2)) > 172) {
    const f = 172 / Math.max(Math.abs(xy[0] - w / 2), Math.abs(xy[1] - h / 2))
    marker([mid[0] + (q[0] - mid[0]) * f, mid[1] + (q[1] - mid[1]) * f], '#ffcf19', 15, '★')
  } else marker(q, '#ffdb11', full ? 9 : 16, '★')
  const [x, z] = screen(g.p)
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(g.yaw)
  const r = full ? 11 : 22
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.lineTo(r * 0.72, r * 0.77)
  ctx.lineTo(0, r * 0.48)
  ctx.lineTo(-r * 0.72, r * 0.77)
  ctx.closePath()
  ctx.fillStyle = '#ff3944'
  ctx.fill()
  ctx.lineWidth = full ? 2 : 5
  ctx.strokeStyle = '#121837'
  ctx.stroke()
  ctx.restore()
}
