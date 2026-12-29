import type { AudioLogEntry } from '../debug/debugBridge'

const tones = {
  tap: [400, 0.08, 0.065],
  sand: [860, 0.105, 0.095],
  gulp: [349, 0.25, 0.097],
  light: [1420, 0.22, 0.038],
  grow: [147, 0.49, 0.16],
  bounce: [241, 0.16, 0.068],
  double: [990, 0.22, 0.052],
  open: [540, 0.25, 0.07],
  plug: [115, 0.22, 0.14],
  egg: [185, 0.36, 0.15],
  spill: [190, 0.23, 0.09],
  win: [586, 0.65, 0.115],
  lose: [265, 0.46, 0.11],
} as const
export type Sound = keyof typeof tones

export class ProceduralAudio {
  private ctx?: AudioContext
  private output?: GainNode
  private grains?: AudioBuffer
  private log: AudioLogEntry[] = []
  private last = new Map<Sound, number>()
  private voices = new Set<AudioScheduledSourceNode>()
  muted = false
  paused = false
  getLog() {
    return this.log.slice()
  }
  get state() {
    return this.ctx?.state ?? 'locked'
  }
  unlock() {
    if (this.paused || this.muted || document.hidden) return
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext())
        const compressor = ctx.createDynamicsCompressor()
        compressor.threshold.value = -12
        compressor.ratio.value = 5
        this.output = ctx.createGain()
        this.output.gain.value = 0.78
        this.output.connect(compressor).connect(ctx.destination)
        this.grains = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.15), ctx.sampleRate)
        const a = this.grains.getChannelData(0)
        for (let i = 0; i < a.length; i++)
          a[i] = (2 * Math.random() - 1) * (0.55 + 0.45 * Math.sin(i * 0.0017))
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* allow play with audio disabled */
    }
  }
  silence() {
    for (const v of this.voices) v.stop()
    this.voices.clear()
    this.last.clear()
  }
  sync() {
    if (this.muted || this.paused) {
      this.silence()
      if (this.output) this.output.gain.value = 0
      if (this.ctx) void this.ctx.suspend().catch(() => {})
    } else if (this.ctx && this.output) {
      this.output.gain.value = 0.78
      void this.ctx.resume().catch(() => {})
    }
  }

  play(sound: Sound, combo = 0) {
    const c = this.ctx
    if (!c || this.paused || this.muted || document.hidden || !this.output) return
    const timeMs = Math.round(performance.now())
    const interval = sound === 'sand' ? 62 : sound === 'gulp' ? 37 : sound === 'egg' ? 26 : 80
    if (timeMs - (this.last.get(sound) ?? -1000) < interval) return
    this.last.set(sound, timeMs)
    const [base, life, gain] = tones[sound]
    const pitch =
      sound === 'gulp'
        ? 1 + 3.5 * (1 - Math.exp((1 - combo) / 25))
        : sound === 'egg'
          ? 1 + 0.09 * combo
          : 1
    const freqHz = Math.round(base * pitch)
    const now = c.currentTime
    this.log.push({ timeMs, sound, freqHz, combo, gain, muted: false })
    if (this.log.length > 512) this.log.shift()

    const voice = (
      src: AudioScheduledSourceNode,
      amp: number,
      duration: number,
      delay = 0,
      filter?: AudioNode,
    ) => {
      const env = c.createGain(),
        t = now + delay
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(amp, t + 0.009)
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      if (filter) src.connect(filter).connect(env)
      else src.connect(env)
      env.connect(this.output!)
      this.voices.add(src)
      src.onended = () => {
        this.voices.delete(src)
        src.disconnect()
        env.disconnect()
      }
      src.start(t)
      src.stop(t + duration + 0.01)
    }
    if (sound === 'sand') {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter()
      source.buffer = this.grains!
      source.playbackRate.value = 0.87 + Math.random() * 0.39
      filter.type = 'bandpass'
      filter.frequency.value = freqHz * 3
      filter.Q.value = 0.54
      voice(source, gain, life, 0, filter)
      return
    }

    const tone = (
      ratio: number,
      end: number,
      amp: number,
      length: number,
      delay = 0,
      type: OscillatorType = 'sine',
    ) => {
      const osc = c.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freqHz * ratio, now + delay)
      osc.frequency.exponentialRampToValueAtTime(freqHz * end, now + delay + length * 0.62)
      voice(osc, gain * amp, length, delay)
    }
    switch (sound) {
      case 'gulp':
      case 'light':
      case 'double':
        tone(1, 1.014, 1, life)
        tone(2.71, 2.69, 0.24, life * 0.45)
        tone(0.51, 0.25, 0.48, 0.085)
        break
      case 'egg':
      case 'plug':
        tone(1, 0.32, 1, life)
        tone(3.1, 3.2, 0.58, life * 0.8, 0.025)
        break
      case 'grow':
      case 'win':
        tone(1, 1.98, 1, life, 0, 'triangle')
        tone(1.49, 3, 0.64, life, 0.045)
        tone(2, 4, 0.37, life, 0.105)
        tone(0.5, 0.25, 0.9, life * 0.86)
        break
      case 'lose':
      case 'spill':
        tone(1, 0.39, 0.83, life, 0, 'triangle')
        tone(0.66, 0.25, 0.7, life, 0.05)
        break
      default:
        tone(1, 1.82, 1, life)
    }
  }
}
