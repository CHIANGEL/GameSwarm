import type { AudioLogEntry } from '../debug/debugBridge'

// Root frequency, decay in seconds, nominal gain, minimum time between
// triggers, priority when the bank fills. A gulp is never debounced.
const tones = {
  tap: [400, 0.085, 0.085, 76, 0],
  sand: [860, 0.128, 0.13, 34, 0],
  clink: [528, 0.26, 0.104, 10, 1],
  gulp: [279, 0.38, 0.179, 0, 3],
  light: [1160, 0.24, 0.077, 17, 1],
  grow: [147, 0.55, 0.32, 0, 5],
  bounce: [241, 0.23, 0.13, 38, 1],
  double: [925, 0.23, 0.087, 28, 2],
  open: [540, 0.32, 0.15, 30, 4],
  plug: [115, 0.29, 0.22, 30, 4],
  egg: [185, 0.41, 0.26, 0, 4],
  spill: [190, 0.21, 0.099, 61, 1],
  win: [528, 0.72, 0.23, 0, 6],
  lose: [265, 0.53, 0.19, 0, 6],
} as const
export type Sound = keyof typeof tones
type Voice = {
  input: GainNode
  source?: AudioBufferSourceNode
  start: number
  end: number
  priority: number
}
const channels = 16
const limit = 0.86

// Render short, layered transients once. Playback only allocates the
// single-use source, even when many beads strike in the same frame.
function renderSound(ctx: AudioContext, key: Sound) {
  const [root, life] = tones[key]
  const rate = 24000
  const buffer = ctx.createBuffer(1, Math.ceil(rate * life), rate)
  const samples = buffer.getChannelData(0)
  let grit = 0,
    hiss = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      u = t / life
    const phase = Math.PI * 2 * t * root
    const attack = Math.min(1, t / 0.003)
    const envelope = attack * (1 - u) ** 3
    const drop = phase * (1 - 0.42 * u)
    const { sin, exp } = Math
    let wave = 0
    switch (key) {
      case 'sand': {
        // Band-limited grains with an uneven rasp.
        const n = Math.random() * 2 - 1
        grit += (n - grit) * 0.68
        hiss += (grit - hiss) * 0.22
        wave = (grit - hiss) * (0.7 + 0.26 * sin(145 * t) + 0.12 * sin(447 * t))
        break
      }
      case 'clink':
        wave =
          0.58 * sin(phase) +
          0.29 * sin(phase * 2.63) * exp(-11 * t) +
          0.13 * sin(phase * 4.17) * exp(-52 * t)
        break
      case 'gulp': {
        // A rounded down-scoop, a rising bubble, then a small glass tick.
        const bubble = phase * (0.83 + 0.56 * u) - 0.8 * sin(33 * t)
        wave =
          0.55 * sin(bubble) +
          0.31 * sin(drop * 0.5) * exp(-14 * t) +
          0.14 * sin(phase * 2.08) * exp(-28 * t)
        break
      }
      case 'light':
      case 'double':
        wave = 0.66 * sin(phase * (1 + u * 0.15)) + 0.22 * sin(phase * 1.996) + 0.12 * sin(phase * 3.15)
        break
      case 'egg':
      case 'plug':
      case 'bounce':
        wave = 0.68 * sin(drop) + 0.19 * sin(drop * 2.1) + 0.13 * sin(phase * 4.7) * exp(-37 * t)
        break
      case 'grow':
      case 'open':
      case 'win': {
        const rise = phase * (1 + u * 0.57)
        wave =
          0.47 * sin(rise) + 0.24 * sin(rise * 2.01) + 0.2 * sin(drop * 0.55) + 0.09 * sin(phase * 3.05)
        break
      }
      case 'spill':
      case 'lose':
        wave = 0.7 * sin(drop) + 0.3 * sin(drop * 0.54)
        break
      case 'tap':
        wave = sin(phase * (1 + 0.4 * u))
    }
    samples[i] = wave * envelope
  }
  return buffer
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private output?: GainNode
  private analyzer?: AnalyserNode
  private samples = new Float32Array(8192)
  private bank: Voice[] = []
  private buffers = new Map<Sound, AudioBuffer>()
  private log: AudioLogEntry[] = []
  private last = new Map<Sound, number>()
  private peaks: { timeMs: number; peak: number; active: number }[] = []
  private masterPeak = 0
  private polyphony = 0
  private end = 0
  private nextGulp = 0
  muted = false
  paused = false

  get state() {
    return this.ctx?.state ?? 'locked'
  }
  getLog() {
    return this.log.slice()
  }
  getMixLog() {
    return this.peaks.slice()
  }
  stats() {
    const now = this.ctx?.currentTime ?? 0
    return {
      capacity: channels,
      active: this.bank.filter((v) => v.source && v.start <= now && now < v.end).length,
      maxActive: this.polyphony,
      masterPeak: this.masterPeak,
      limit,
      sampleRate: this.ctx?.sampleRate ?? 0,
    }
  }
  // The analyser taps the final mono output after compression, limiting
  // and muting. Overlap successive time-domain windows to catch transients.
  measure() {
    const ctx = this.ctx
    if (
      !ctx ||
      !this.analyzer ||
      this.paused ||
      this.muted ||
      ctx.state !== 'running' ||
      ctx.currentTime > this.end
    )
      return
    this.analyzer.getFloatTimeDomainData(this.samples)
    let peak = 0
    for (let i = 0; i < this.samples.length; i++) peak = Math.max(peak, Math.abs(this.samples[i]))
    const { active } = this.stats()
    this.polyphony = Math.max(this.polyphony, active)
    this.masterPeak = Math.max(this.masterPeak, peak)
    this.peaks.push({ timeMs: performance.now(), peak, active })
    if (this.peaks.length > 512) this.peaks.shift()
  }
  unlock() {
    if (this.paused || this.muted || document.hidden) return
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext())
        const compressor = ctx.createDynamicsCompressor()
        compressor.threshold.value = -13
        compressor.knee.value = 6
        compressor.ratio.value = 5
        compressor.attack.value = 0.002
        compressor.release.value = 0.095
        const shaper = ctx.createWaveShaper()
        shaper.curve = Float32Array.from(
          { length: 4097 },
          (_, i) => limit * Math.tanh((i / 2048 - 1) * 1.95),
        )
        this.output = ctx.createGain()
        this.analyzer = ctx.createAnalyser()
        this.analyzer.fftSize = this.samples.length
        compressor.connect(shaper).connect(this.output).connect(this.analyzer).connect(ctx.destination)
        for (let i = 0; i < channels; i++) {
          const input = ctx.createGain()
          input.connect(compressor)
          this.bank.push({ input, priority: 0, start: 0, end: 0 })
        }
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* A restricted embed can play silently. */
    }
  }
  silence() {
    for (const v of this.bank) {
      v.source?.stop()
      v.source?.disconnect()
      v.source = undefined
      v.start = v.end = 0
    }
    this.end = this.nextGulp = 0
    this.last.clear()
  }
  sync() {
    if (this.paused || this.muted) {
      if (this.output) this.output.gain.value = 0
      this.silence()
      if (this.ctx) void this.ctx.suspend().catch(() => {})
    } else if (this.ctx && this.output) {
      this.output.gain.value = 1
      void this.ctx.resume().catch(() => {})
    }
  }
  play(sound: Sound, combo = 0, strength = 1) {
    const ctx = this.ctx
    if (!ctx || !this.output || this.paused || this.muted || document.hidden) return
    const timeMs = performance.now()
    const [base, life, level, interval, priority] = tones[sound]
    if (timeMs - (this.last.get(sound) ?? -1000) < interval) return
    const now = ctx.currentTime
    let slot = this.bank.find((v) => !v.source || v.end <= now)
    if (!slot) {
      // Reuse the quietest tail in the lowest-priority class. Protect
      // growth and win cues from incoming collision and drag sounds.
      slot = this.bank.reduce((a, b) =>
        a.priority < b.priority || (a.priority === b.priority && a.end < b.end) ? a : b,
      )
      if (slot.priority > priority) return
    }
    const n = Math.max(0, combo - 1)
    const semitones =
      sound === 'gulp'
        ? Math.min(n, 17) + Math.log2(1 + Math.max(0, n - 17) / 12) * 2.6
        : sound === 'clink'
          ? Math.min(n, 13)
          : sound === 'egg'
            ? Math.min(n, 6) * 1.5
            : 0
    const variation = sound === 'sand' ? 0.16 : sound === 'clink' ? 0.012 : 0.002
    const pitch = 2 ** (semitones / 12) * (1 + (Math.random() * 2 - 1) * variation)
    const gain = level * (0.52 + 0.48 * strength)
    const source = ctx.createBufferSource()
    let clip = this.buffers.get(sound)
    if (!clip) {
      clip = renderSound(ctx, sound)
      this.buffers.set(sound, clip)
    }
    source.buffer = clip
    source.playbackRate.value = pitch
    slot.source?.stop()
    slot.source?.disconnect()
    slot.input.gain.value = gain
    source.connect(slot.input)
    const start = sound === 'gulp' ? Math.max(now, Math.min(this.nextGulp, now + 0.048)) : now
    if (sound === 'gulp') this.nextGulp = start + 0.009
    slot.start = start
    slot.end = start + life / pitch
    slot.priority = priority
    slot.source = source
    source.onended = () => {
      source.disconnect()
      if (slot.source === source) slot.source = undefined
    }
    source.start(start)
    this.end = Math.max(this.end, slot.end + 0.1)
    this.last.set(sound, timeMs)
    this.log.push({
      timeMs,
      sound,
      combo,
      freqHz: Math.round(base * pitch),
      pitch,
      gain,
      muted: false,
      voice: this.bank.indexOf(slot),
      startSec: start,
      endSec: slot.end,
      activeVoices: this.stats().active,
      masterPeak: this.masterPeak,
    })
    if (this.log.length > 768) this.log.shift()
  }
}
