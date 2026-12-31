import { blank } from './game'
import { clamp } from './graph'
export function steering(x: number, left: number, w: number) {
  return clamp((x - left - w * 0.5) / (0.36 * w), -1, 1)
}
export function bind(action: (a: string) => void, live: () => boolean) {
  const keys = new Set<string>(),
    touch = blank(),
    stick = document.querySelector<HTMLElement>('#steer')!
  const commands: Record<string, string> = {
    KeyE: 'interact',
    KeyH: 'horn',
    KeyC: 'camera',
    KeyM: 'map',
    Escape: 'back',
    KeyG: 'gas',
    Enter: 'enter',
  }
  function reset() {
    keys.clear()
    Object.assign(touch, blank())
    stick.style.removeProperty('--x')
    document.querySelectorAll('.held').forEach((e) => e.classList.remove('held'))
  }
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
      if (e.code === 'Escape') action('back')
      return
    }
    if (e.repeat) return
    if (e.code === 'Space' && live()) e.preventDefault()
    if (e.code === 'Enter' && e.target instanceof HTMLButtonElement) return
    keys.add(e.code)
    if (commands[e.code]) action(commands[e.code])
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    reset()
    if (live()) action('pause')
  })
  const adjust = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect()
    touch.steer = steering(e.clientX, r.left, r.width)
    stick.style.setProperty('--x', touch.steer * 79 + '%')
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    adjust(e)
  }
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) adjust(e)
  }
  stick.onlostpointercapture = () => {
    touch.steer = 0
    stick.style.removeProperty('--x')
  }
  document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((btn) => {
    const k = btn.dataset.key as 'hand' | 'gas' | 'brake' | 'bomba'
    function set(n: number) {
      if (k === 'hand') touch.hand = !!n
      else touch[k] = n
      btn.classList.toggle('held', n > 0)
    }
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId)
      set(1)
    }
    btn.onpointermove = (e) => {
      if (btn.hasPointerCapture(e.pointerId) && k !== 'hand') {
        const r = btn.getBoundingClientRect()
        set(clamp((r.bottom - e.clientY) / r.height + 0.5, 0.12, 1))
      }
    }
    btn.onlostpointercapture = () => set(0)
  })
  const key = (k: string) => Number(keys.has(k))
  function read() {
    return {
      gas: touch.gas || key('KeyW'),
      brake: touch.brake || key('KeyS'),
      steer: touch.steer || key('KeyD') - key('KeyA'),
      hand: touch.hand || keys.has('Space'),
      bomba: touch.bomba || key('KeyB'),
    }
  }
  return { read, reset }
}
