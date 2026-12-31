import './style.css'
import {
  createIcons,
  Trophy,
  Play,
  Gamepad2,
  Wrench,
  ChevronsRight,
  Settings,
  Volume2,
  VolumeX,
  Maximize,
  MapPin,
  Info,
  Pause,
  Banknote,
  Camera,
  Fuel,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide'
import { Game, events, levels, load, persist, pipes, upgrades } from './game'
import { Roads, dist, clamp } from './graph'
import { MotorAudio } from './audio'
import { chart } from './chart'
import { bind } from './input'
import type { View } from './view'
const $ = (s: string) => document.getElementById(s)!
const save = load(localStorage)
const store = () => {
  persist(save, localStorage)
  $('best').textContent = save.best.toLocaleString()
}
const motor = new MotorAudio(save)
function icons() {
  createIcons({
    nameAttr: 'data-i',
    icons: {
      Trophy,
      Play,
      Settings,
      Volume2,
      VolumeX,
      Maximize,
      MapPin,
      Info,
      Pause,
      Camera,
      Banknote,
      Fuel,
      ChevronLeft,
      ChevronRight,
      X,
      Wrench,
      Gamepad2,
      ChevronsRight,
    },
  })
}
function soundIcon() {
  const b = document.querySelector<HTMLButtonElement>('[data-act=mute]')!
  b.innerHTML = '<i data-i="' + (save.mute ? 'volume-x' : 'Volume2') + '"></i>'
  b.title = save.mute ? 'Enable sound' : 'Mute sound'
  b.ariaLabel = b.title
  icons()
}
store()
soundIcon()
let view: View, g: Game, map: Roads
let page = 'home',
  started = false,
  loading = false,
  rev = 0,
  last = 0,
  acc = 0,
  chartTime = 0
const mini = $('mini') as HTMLCanvasElement,
  charts = $('charts') as HTMLCanvasElement
const assets = Promise.all([
  fetch('./map.json').then((r) => r.json()),
  fetch('./land.bin').then((r) => r.arrayBuffer()),
  import('./view'),
])
const money = (n: number) => '₱' + Number(n.toFixed(2)).toLocaleString('en')
function newRun() {
  g = new Game(map, save)
  g.fx = (n) => motor.play(n)
  g.onSave = store
}
async function boot(start: boolean) {
  if (loading) return
  loading = true
  motor.init()
  const b = $('start').querySelector('span')!
  b.textContent = 'Loading…'
  try {
    if (!view) {
      const [data, raw, mod] = await assets
      map = new Roads(data)
      view = new mod.View($('world') as HTMLCanvasElement, map, raw, save)
      newRun()
      view.setup(g)
    }
    if (start) {
      newRun()
      started = true
      view.camera = 0
      motor.play('start')
      show('drive')
    } else {
      view.orbit = 0
      show('pipes')
    }
  } catch (e) {
    console.error(e)
    panel(
      'Engine trouble',
      '<p>Couldn’t start the game. Check WebGL 2 and serve this folder using Vite or a static HTTP server.</p><button data-act="reload">Retry</button>',
    )
  }
  loading = false
  b.textContent = 'Start Game'
}
function panel(title: string, html: string) {
  $('shade').hidden = false
  $('panel').innerHTML =
    '<header><h2>' +
    title +
    '</h2><button data-act="back" title="Back"><i data-i="X"></i></button></header>' +
    html
  $('panel').scrollTop = 0
  icons()
}
const btn = (a: string, l: string, c = '') =>
  '<button class="' + c + '" data-act="' + a + '">' + l + '</button>'
const pair = (a: string, b: string) => '<div class="pair">' + a + b + '</div>'
const list = (a: string[]) => '<div class="list">' + a.join('') + '</div>'
const opts = (names: string[], values: (number | string)[], k: 'locale' | 'quality' | 'scale') =>
  '<select data-setting="' +
  k +
  '">' +
  names
    .map(
      (n, i) =>
        '<option value="' +
        values[i] +
        '" ' +
        (save[k] === values[i] ? 'selected' : '') +
        '>' +
        n +
        '</option>',
    )
    .join('') +
  '</select>'
function show(p: string) {
  page = p
  inputs.reset()
  rev = 0
  $('home').hidden = started || p === 'pipes'
  $('hud').hidden = p !== 'drive'
  $('over').hidden = p !== 'map'
  $('shade').hidden = true
  $('shade').className = p === 'pipes' ? 'garage' : ''
  if (g) motor.update(g, p === 'drive')
  if (p === 'home') {
    store()
    return
  }
  if (p === 'drive') {
    if (view.camera === 3) view.camera = 0
    chartTime = 0
    return
  }
  if (p === 'map') {
    view.camera = 3
    return
  }
  if (p === 'pause') {
    panel(
      'Pit stop',
      list([
        btn('drive', 'Resume'),
        btn('pipes', 'Garage • change pipe'),
        btn('shop', 'Upgrades • ' + money(g.cash)),
        btn('help', 'How to play'),
        btn('settings', 'Settings'),
        btn('map', 'Overhead map'),
      ]) + pair(btn('home', 'Title screen'), btn('giveup', 'Surrender', 'warn')),
    )
  }
  if (p === 'pipes') {
    panel(
      'Change pipe',
      '<p>Drag the trike to look around.</p>' +
        list(
          pipes.map(({ name, note }, i) =>
            btn(
              'pipe' + i,
              '<span>' + name + '<small>' + note + '</small></span>' + (save.pipe === i ? '✓' : ''),
              save.pipe === i ? 'chosen' : '',
            ),
          ),
        ) +
        pair(btn('rev', 'Test rev'), btn('back', 'Back')) +
        btn(started ? 'drive' : 'start', started ? 'Ride on' : 'Start game', 'gold'),
    )
  }
  if (p === 'shop') {
    panel(
      'Garage • ' + money(g.cash),
      list(
        upgrades.map(
          ([name, cost, note], i) =>
            '<button data-act="buy' +
            i +
            '" ' +
            (g.has(i) || g.cash < cost ? 'disabled' : '') +
            '><span>' +
            name +
            '<small>' +
            note +
            '</small></span>' +
            (g.has(i) ? 'OWNED' : '₱' + cost) +
            '</button>',
        ),
      ) + btn('drive', 'Ride on', 'gold'),
    )
  }
  if (p === 'pump') {
    panel(
      'Gas • ₱95/L',
      '<p>' +
        money(g.cash) +
        ' &nbsp; / &nbsp; ' +
        g.fuel.toFixed(3) +
        ' L of 4 L</p>' +
        (g.event === 9 ? '<p>Fuel shortage • ₱25 per visit</p>' : '') +
        list(
          [25, 50, 100, 200, 380].map(
            (n) =>
              '<button data-act="fill' +
              n +
              '" ' +
              (g.fuel >= 4 || g.cash <= 0 ? 'disabled' : '') +
              '>' +
              (n === 380 ? 'Full tank' : '₱' + n) +
              '<span>+' +
              (Math.min(g.cash, n, 95 * (4 - g.fuel), g.event === 9 ? 25 : 380) / 95).toFixed(3) +
              ' L</span></button>',
          ),
        ) +
        '<p>Only pay for the fuel you receive.</p>' +
        pair(
          '<button data-act="repair" ' +
            (g.cash < 30 || g.hp >= 100 ? 'disabled' : '') +
            '>Repair ₱30</button>',
          btn('drive', 'Drive'),
        ),
    )
  }
  if (p === 'settings') {
    panel(
      'Settings',
      '<label>Master volume<input data-setting="volume" type="range" step=".01" min="0" max="1" value="' +
        save.volume +
        '"></label><label>Effects<input data-setting="sfx" type="range" step=".01" min="0" max="1" value="' +
        save.sfx +
        '"></label><label>Mute<input type="checkbox" data-setting="mute" ' +
        (save.mute ? 'checked' : '') +
        '></label><label>Graphics' +
        opts(['Low', 'Medium', 'High'], [0, 1, 2], 'quality') +
        '</label><label>Resolution' +
        opts(['60%', '80%', '100%'], [0.6, 0.8, 1], 'scale') +
        '</label><label>Route steering assist<input type="checkbox" data-setting="assist" ' +
        (save.assist ? 'checked' : '') +
        '></label><label>Passenger lines' +
        opts(
          ['Taglish', 'Tagalog', 'English', 'Tausug • EN fallback', 'Sinama • EN fallback'],
          ['mix', 'tl', 'en', 'tsg', 'ssb'],
          'locale',
        ) +
        '</label>' +
        btn('back', 'Done', 'gold'),
    )
  }
  if (p === 'help') {
    panel(
      'How to play',
      '<p>Pick up the waiting passenger, follow the yellow line and slow to a stop at the star. Interact again to collect your fare.</p><p>Tap B in bursts or mix long and short revs to chain points. Overheat and the engine takes damage. Stay near a pursuer for 2.8 seconds and the ride is over.</p>' +
        [
          ['Accelerate • brake or reverse', 'W / S'],
          ['Steer • handbrake', 'A D / Space'],
          ['Bomba • horn', 'B / H'],
          ['Pickup • drop-off • pump', 'E'],
          ['Route to gas • map', 'G / M'],
          ['Camera • pause', 'C / Esc'],
        ]
          .map(([a, b]) => '<div class="line">' + a + '<kbd>' + b + '</kbd></div>')
          .join('') +
        '<p>Touch controls work best in landscape. Drag the steering pad. Slide down a pedal to ease off. Tap the yellow prompt to interact. Find upgrades in Pause.</p>' +
        btn('back', 'Got it', 'gold'),
    )
  }
  if (p === 'credits') {
    panel(
      'Tawi-Tawi',
      '<p>TARAY TARAY BOMBA • Fictional arcade satire set on Bongao’s roads. All characters, stops, fuel pumps, scenery and enforcement are stylized or invented.</p><p><a target="_blank" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> • ODbL 1.0</p><p><a href="./overview.png" target="_blank">North-up overview</a> &nbsp; <a href="./map.json" download>Road database</a> &nbsp; <a download href="./town.osm.gz">Source XML</a></p><p>Mapzen terrain • SRTM data courtesy of the U.S. Geological Survey.</p><p>CC0 motorcycle effects by richwise & egomassive. Original title art created with OpenAI image generation.</p><p><a href="./THIRD_PARTY_ASSETS.md" target="_blank">Licenses & credits</a> &nbsp; <a href="./MAP_SOURCES.md" target="_blank">Map sources</a></p>' +
        btn('back', 'Back', 'gold'),
    )
  }
  if (p === 'end') {
    panel(
      g.end,
      '<p>' +
        (g.fine
          ? '“Lisensya po.” You handed over a grocery list.'
          : 'Time to push. At least that’s free.') +
        '</p><p>Bomba score &nbsp; ' +
        Math.floor(g.score) +
        ' &nbsp; • &nbsp; ' +
        g.rides +
        ' rides</p><p>Fine ' +
        money(g.fine) +
        ' &nbsp; • &nbsp; Cash left ' +
        money(g.cash) +
        '</p>' +
        btn('start', 'Ride again', 'gold') +
        pair(btn('pipes', 'Pipes'), btn('home', 'Title screen')),
    )
  }
}
function action(a: string) {
  if (loading) return
  if (a === 'reload') return location.reload()
  if (a === 'mute') {
    save.mute = !save.mute
    motor.volume()
    store()
    soundIcon()
    return
  }
  if (a === 'screen') {
    if (document.fullscreenElement) void document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
    return
  }
  if (a === 'start' || (a === 'enter' && page === 'home')) {
    void boot(true)
    return
  }
  if (a === 'pipes') {
    void boot(false)
    return
  }
  if (a === 'home') {
    started = false
    show('home')
    return
  }
  if (a === 'back') {
    if (page === 'home') return
    if (page === 'map' || page === 'pump' || page === 'pause') return show('drive')
    if (page === 'drive') return show('pause')
    if (page === 'end') return action('home')
    return show(started ? (g.end ? 'end' : 'pause') : 'home')
  }
  if (a === 'rev' || a.startsWith('pipe')) {
    if (a !== 'rev') {
      save.pipe = Number(a.slice(4))
      store()
      show('pipes')
    }
    motor.init()
    rev = 1.55
    motor.play('start')
    return
  }
  if (a === 'zoom' || a === 'out') {
    view.zoom = clamp(view.zoom * (a === 'zoom' ? 0.66 : 1.5), 85, 7600)
    return
  }
  if (a === 'map' && ['drive', 'pause', 'map'].includes(page)) {
    show(page === 'map' ? 'drive' : 'map')
    return
  }
  if (a === 'camera' && ['drive', 'map'].includes(page)) {
    if (page === 'map') return show('drive')
    view.camera = (view.camera + 1) % 4
    if (view.camera === 3) show('map')
    else g.tell(['Chase', 'Driver', 'Cinematic'][view.camera], 1.1)
    return
  }
  if (a === 'giveup') {
    g.finish('Surrendered')
    return show('end')
  }
  if (a.startsWith('buy')) {
    g.buy(Number(a.slice(3)))
    return show('shop')
  }
  if (a.startsWith('fill')) {
    const cost = g.fill(Number(a.slice(4)))
    g.tell('Gas • −' + money(cost))
    return show('drive')
  }
  if (a === 'repair') {
    g.repair()
    return show('pump')
  }
  if (['home', 'help', 'settings', 'credits', 'pause', 'drive', 'shop'].includes(a)) {
    show(a)
    return
  }
  if (page !== 'drive') return
  if (a === 'interact' && g.interact() === 'pump') show('pump')
  if (a === 'horn') g.horn()
  if (a === 'gas') {
    g.gasNav = !g.gasNav
    g.reroute()
  }
}
const inputs = bind(action, () => page === 'drive')
const shade = $('shade')
shade.onpointerdown = (e) => {
  if (page === 'pipes' && e.target === shade) shade.setPointerCapture(e.pointerId)
}
shade.onpointermove = (e) => {
  if (page === 'pipes' && shade.hasPointerCapture(e.pointerId)) view.orbit -= e.movementX * 0.011
}
document.addEventListener('click', (e) => {
  const target = (e.target as Element).closest<HTMLButtonElement>('[data-act]')
  if (target) {
    target.blur()
    action(target.dataset.act!)
  }
})
$('panel').addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement,
    k = el.dataset.setting!
  Object.assign(save, {
    [k]: el.type === 'checkbox' ? el.checked : k === 'locale' ? el.value : Number(el.value),
  })
  store()
  motor.volume()
  soundIcon()
  if (view) view.resize()
})
charts.onpointerdown = (e) => charts.setPointerCapture(e.pointerId)
charts.onpointermove = (e) => {
  if (charts.hasPointerCapture(e.pointerId)) {
    view.pan[0] -= (e.movementX * view.zoom * 1.04) / innerHeight
    view.pan[1] -= (e.movementY * view.zoom * 1.04) / innerHeight
  }
}
charts.onwheel = (e) => {
  view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 85, 7600)
}
window.addEventListener('resize', () => {
  view?.resize()
  chartTime = 0
})
function put(k: string, v: string) {
  if ($(k).textContent !== v) $(k).textContent = v
}
const bars = Array.from({ length: 19 }, (_, i) => {
  const el = document.createElement('i')
  el.style.height = 0.29 + 0.014 * i + 'em'
  $('rpm').append(el)
  return el
})
function hud() {
  put(
    'speed',
    Math.round(Math.abs(g.speed) * 3.6)
      .toString()
      .padStart(2, '0'),
  )
  put('heat', Math.round(g.engine.rpm) + ' RPM\n' + Math.floor(g.engine.heat) + '% HEAT')
  put('cash', money(g.cash))
  put('score', Math.floor(g.score).toString().padStart(6, '0'))
  put('liters', g.fuel.toFixed(2) + ' L')
  put('hp', Math.ceil(g.hp) + '%')
  $('fuel').style.width = g.fuel * 25 + '%'
  $('fuel').style.background = g.fuel < 0.48 ? '#ff4735' : '#ffdb26'
  $('health').style.width = g.hp + '%'
  bars.forEach(
    (e, i) =>
      (e.style.background = g.engine.rpm > i * 500 ? (i >= 15 ? '#ff4133' : '#ffda29') : '#536382'),
  )
  const n = g.level
  $('wanted').classList.toggle('hot', n >= 2)
  const wanted =
    '<b>' +
    '★'.repeat(n) +
    '☆'.repeat(5 - n) +
    '</b> ' +
    (g.capture > 0 ? 'Caught ' + Math.round((g.capture / 2.8) * 100) + '%' : levels[n])
  if ($('wanted').innerHTML !== wanted) $('wanted').innerHTML = wanted
  put('mode', g.gasNav ? 'Gas • ₱95/L' : g.passenger >= 0 ? 'Drop off • ₱' + g.price : 'Pickup')
  const d = dist(g.p, map.nodes[g.goal])
  put('goal', map.label(g.goal) + ' • ' + Math.round(d) + ' m')
  put('street', g.road.way.name || map.label(g.road.node))
  put('interact', g.prompt ? (Math.abs(g.speed) > 3.6 ? 'Slow down!' : 'E • ' + g.prompt) : '')
  put('event', g.event >= 0 ? events[g.event] + ' • ' + Math.ceil(g.duration) + 's' : '')
  put(
    'pop',
    g.rhythm.flash > 0
      ? g.rhythm.label + ' ×' + g.rhythm.combo
      : g.noticeTime > 0
        ? g.notice
        : g.fuel < 0.35
          ? 'Low fuel! • G'
          : '',
  )
  put('say', g.talkTime > 0 ? g.speech : '')
  put('route', g.gasNav ? 'Back to fare' : 'Find gas • G')
}
function frame(now: number) {
  const dt = Math.min(0.2, (now - last) / 1000)
  last = now
  if (view && ['drive', 'pipes', 'map'].includes(page)) {
    const live = page === 'drive',
      garage = page === 'pipes'
    if (live) {
      acc += dt
      const u = inputs.read()
      while (acc >= 1 / 60) {
        g.step(1 / 60, u)
        acc -= 1 / 60
      }
      hud()
      if (g.end) {
        show('end')
        requestAnimationFrame(frame)
        return
      }
    }
    if (garage && rev > 0) {
      rev = Math.max(0, rev - dt)
      if (!rev) motor.play('pop')
    }
    motor.update(g, live, garage && rev ? 1300 + Math.sin((rev / 1.55) * Math.PI) * 7020 : 0)
    view.draw(g, dt, garage, rev)
    chartTime -= dt
    if (page === 'map') chart(charts, g, view, true)
    else if (live && chartTime <= 0) {
      chart(mini, g, view)
      chartTime = 0.075
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
