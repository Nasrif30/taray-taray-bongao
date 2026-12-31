import { Game, pipes, type Save } from './game'
import { clamp } from './graph'
export class MotorAudio {
  ctx?: AudioContext
  master!: GainNode
  fx!: GainNode
  filter!: BiquadFilterNode
  layers: { source: AudioBufferSourceNode; gain: GainNode; key: number; base: number }[] = []
  siren!: OscillatorNode
  alarm!: GainNode
  sea!: GainNode
  skid!: GainNode
  noise!: AudioBuffer
  constructor(public save: Save) {}
  init() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    if (typeof AudioContext === 'undefined') return
    const c = (this.ctx = new AudioContext())
    this.master = c.createGain()
    this.master.gain.value = 0
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.knee.value = 8
    limiter.ratio.value = 14
    limiter.attack.value = 0.003
    limiter.release.value = 0.18
    this.master.connect(limiter).connect(c.destination)
    this.fx = c.createGain()
    this.fx.connect(this.master)
    this.filter = c.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.Q.value = 2.6
    this.filter.connect(this.fx)
    this.siren = c.createOscillator()
    this.siren.type = 'triangle'
    this.alarm = c.createGain()
    this.alarm.gain.value = 0
    this.siren.connect(this.alarm).connect(this.fx)
    this.siren.start()
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const hiss = (hz: number) => {
      const noise = c.createBufferSource()
      noise.buffer = this.noise
      noise.loop = true
      const f = c.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = hz
      f.Q.value = 1.5
      const gain = c.createGain()
      gain.gain.value = 0
      noise.connect(f).connect(gain).connect(this.fx)
      noise.start()
      return gain
    }
    this.sea = hiss(480)
    this.skid = hiss(2300)
    // Four separate looping combustion waveforms. Even if media decoding fails all pitches work.
    for (const key of [1200, 3200, 5700, 8700]) {
      const len = Math.round(((c.sampleRate * 120) / key) * 8)
      const b = c.createBuffer(1, len, c.sampleRate),
        a = b.getChannelData(0)
      for (let i = 0; i < len; i++) {
        const phase = (i / len) * 8 * Math.PI * 2,
          f = phase % (2 * Math.PI)
        a[i] = Math.tanh(
          0.46 * Math.sin(phase * 2) +
            0.29 * Math.sin(phase * 4) +
            (0.8 * Math.sin(f * 7) + Math.random() * 0.48) * Math.exp(-f * 0.98) +
            0.26 * Math.sin(phase * 3) +
            0.1 * Math.sin(phase * 0.5),
        )
      }
      this.add(b, key, 0.145)
    }
    for (const [id, start, len, key] of [
      [361407, 5, 0.85, 1600],
      [517605, 4, 0.66, 4700],
      [536730, 1.4, 0.45, 7800],
    ]) {
      void fetch('./' + id + '.mp3')
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .then((b) => {
          // Mono loop with a short overlap at the seam, normalised to a bounded peak.
          const size = Math.floor(len * c.sampleRate),
            overlap = Math.floor(0.045 * c.sampleRate)
          const clip = c.createBuffer(1, size, c.sampleRate),
            x = b.getChannelData(0),
            y = clip.getChannelData(0),
            offset = Math.floor(start * c.sampleRate)
          let peak = 0.02
          for (let i = 0; i < size; i++) {
            const f = clamp(i / overlap)
            y[i] = x[offset + i] * f + x[offset + i + size] * (1 - f)
            peak = Math.max(peak, Math.abs(y[i]))
          }
          for (let i = 0; i < size; i++) y[i] /= peak
          this.add(clip, key, 0.165)
        })
        .catch(() => {})
    }
    this.volume()
    void c.resume()
  }
  add(b: AudioBuffer, key: number, base: number) {
    const c = this.ctx!,
      source = c.createBufferSource(),
      gain = c.createGain()
    source.loop = true
    source.buffer = b
    gain.gain.value = 0
    source.connect(gain).connect(this.filter)
    source.start()
    this.layers.push({ source, gain, key, base })
  }
  volume() {
    if (!this.ctx) return
    this.master.gain.setTargetAtTime(
      this.save.mute ? 0 : clamp(this.save.volume),
      this.ctx.currentTime,
      0.03,
    )
    this.fx.gain.setTargetAtTime(clamp(this.save.sfx), this.ctx.currentTime, 0.03)
  }
  play(name: string) {
    const c = this.ctx
    if (!c) return
    const tone = (
      hz: number,
      to: number,
      len: number,
      amp: number,
      type: OscillatorType | 'noise' = 'triangle',
      delay = 0,
    ) => {
      const n = c.currentTime + delay,
        g = c.createGain()
      g.gain.setValueAtTime(0.0001, n)
      g.gain.linearRampToValueAtTime(amp, n + 0.007)
      g.gain.exponentialRampToValueAtTime(0.0001, n + len)
      g.connect(this.fx)
      if (type === 'noise') {
        const noise = c.createBufferSource()
        noise.buffer = this.noise
        noise.connect(g)
        noise.start(n)
        noise.stop(n + len)
      } else {
        const o = c.createOscillator()
        o.type = type
        o.frequency.setValueAtTime(hz, n)
        o.frequency.exponentialRampToValueAtTime(to, n + len)
        o.connect(g)
        o.start(n)
        o.stop(n + len)
      }
    }
    switch (name) {
      case 'pop':
        tone(145, 42, 0.18, 0.32)
        tone(1, 1, 0.076, 0.19, 'noise')
        break
      case 'crash':
        tone(1, 1, 0.33, 0.17, 'noise')
        tone(153, 39, 0.41, 0.23, 'sawtooth')
        break
      case 'start':
        tone(41, 124, 0.46, 0.16, 'sawtooth')
        break
      case 'stop':
        tone(172, 28, 1.23, 0.2, 'sawtooth')
        break
      case 'cash':
        tone(1450, 1710, 0.24, 0.1, 'sine')
        break
      case 'voice':
        tone(360, 775, 0.17, 0.104)
        tone(680, 409, 0.2, 0.08, 'triangle', 0.14)
        break
      case 'goat':
        tone(427, 256, 0.6, 0.1, 'sawtooth')
        tone(343, 380, 0.45, 0.055, 'sawtooth', 0.1)
        break
      case 'chicken':
        for (let i = 0; i < 4; i++) tone(1100, 615, 0.115, 0.09, 'triangle', 0.11 * i)
        break
      case 'premium':
        tone(312, 313, 0.67, 0.09, 'square')
        tone(467, 466, 0.65, 0.08, 'square')
        break
      default:
        tone(412, 398, 0.32, 0.096, 'square')
    }
  }
  update(g: Game, live: boolean, preview = 0) {
    if (!this.ctx) return
    const c = this.ctx,
      n = c.currentTime,
      e = g.engine,
      rpm = preview || e.rpm + Math.sin(n * 17) * 35
    const pipe = pipes[this.save.pipe] || pipes[0]
    const power = (live && e.running) || preview ? 1 : 0
    for (const { source, gain, key, base } of this.layers) {
      const fade = clamp(1 - Math.abs(rpm - key) / (key < 3000 ? 2500 : 3350))
      source.playbackRate.setTargetAtTime(clamp(rpm / key, 0.42, 2.7) * pipe.tone, n, 0.028)
      gain.gain.setTargetAtTime(
        power *
          fade *
          base *
          (0.6 + e.throttle * 0.55 + e.load * 0.38 + (preview ? 0.48 : 0)) *
          (e.limiter ? 0.48 : 1),
        n,
        0.018,
      )
    }
    this.filter.frequency.setTargetAtTime(
      (400 + rpm * 0.285 + e.load * 410) * pipe.tone * (g.event === 4 ? 2 : 1),
      n,
      0.032,
    )
    this.alarm.gain.setTargetAtTime(live && g.level >= 2 ? 0.056 : 0, n, 0.08)
    this.siren.frequency.setTargetAtTime(710 + Math.sin(n * 5) * 277, n, 0.028)
    this.sea.gain.setTargetAtTime(
      live ? (g.event === 7 ? 0.115 : 0.023 + 0.009 * Math.sin(n)) : 0,
      n,
      0.15,
    )
    this.skid.gain.setTargetAtTime(
      live && Math.abs(g.speed) > 8 && Math.abs(g.steer) > 0.61 ? 0.088 : 0,
      n,
      0.05,
    )
  }
}
