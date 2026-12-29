// One voice plays a complete percussive attack. Its pitched body, rim and
// breath share a cached mono buffer, even when the game is rendering slowly.
const cues = {
  gust: { hz: 329.63, gain: 0.24, ms: 440, gap: 400, priority: 2 },
  tap: { hz: 440, gain: 0.17, ms: 95, gap: 70, priority: 2 },
  snap: { hz: 587.33, gain: 0.22, ms: 245, gap: 90, priority: 2 },
  gate: { hz: 392, gain: 0.21, ms: 225, gap: 42, priority: 2 },
  pop: { hz: 440, gain: 0.14, ms: 142, gap: 30, priority: 1 },
  hit: { hz: 164.81, gain: 0.24, ms: 210, gap: 42, priority: 2 },
  whale: { hz: 196, gain: 0.23, ms: 590, gap: 460, priority: 2 },
  break: { hz: 130.81, gain: 0.42, ms: 465, gap: 130, priority: 4 },
  win: { hz: 523.25, gain: 0.22, ms: 455, gap: 750, priority: 5 },
  fail: { hz: 329.63, gain: 0.2, ms: 410, gap: 650, priority: 5 },
  blocked: { hz: 220, gain: 0.17, ms: 123, gap: 160, priority: 2 },
  wind: { hz: 783.99, gain: 0.13, ms: 470, gap: 520, priority: 1 },
}
type Sound = keyof typeof cues
const VOICES = 16
const CEILING = 0.88
const MAX_GESTURE_AGE_MS = 150
const GATE_STEPS = [0, 2, 4, 7, 9, 12]

interface WakeRequest {
  firstCue?: { timeMs: number; sound: Sound; combo: number; n: number }
}

export interface AudioLogEntry {
  timeMs: number
  audioTimeMs: number
  sound: Sound
  patch: Sound
  freqHz: number
  combo: number
  gain: number
  muted: boolean
  burstId: number
  index: number
  n: number
  baseHz: number
  semitones: number
  detuneCents: number
  pitch: number
}

interface Note {
  source: AudioBufferSourceNode
  entry: AudioLogEntry
  endMs: number
  priority: number
  logged: boolean
}

interface Voice {
  gain: GainNode
  note?: Note
}

function nowMs(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

// Render each timbre once, on demand. Exponential pitch sweeps keep the
// initial contact sharp while leaving space for the next kite in the flock.
function render(ctx: AudioContext, sound: Sound): AudioBuffer {
  const { hz, ms } = cues[sound]
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil((rate * ms) / 1000), rate)
  const data = buffer.getChannelData(0)
  const layer = (level: number, length: number, from: number, to = from, attack = 2, noise = false) => {
    const count = Math.min(data.length, Math.round((rate * length) / 1000))
    const rise = Math.max(1, Math.round((rate * attack) / 1000))
    const decay = 0.002 ** (1 / (count - rise))
    const slide = (to / from) ** (1 / count)
    let step = (2 * Math.PI * from) / rate
    let phase = 0,
      low = 0,
      gain = level
    for (let i = 0; i < count; i++) {
      if (i > rise) gain *= decay
      if (noise) {
        // Band-limited rush of air and paper. The cutoff follows the sweep.
        low += Math.min(0.95, step) * (Math.random() * 2 - 1 - low)
      } else phase += step
      data[i] += (noise ? low : Math.sin(phase)) * (i < rise ? (level * i) / rise : gain)
      step *= slide
    }
  }
  const air = (level: number, length: number, from: number, to: number, attack = 1) =>
    layer(level, length, from, to, attack, true)
  switch (sound) {
    case 'gate':
      // A bamboo click and a bright, pitched hollow ring on each pass.
      layer(0.86, ms, hz)
      layer(0.34, 96, hz * 2.01)
      layer(0.24, 42, hz * 3.58, hz * 3.2, 0.6)
      air(0.5, 29, 6400, 1900)
      break
    case 'pop':
      layer(0.82, ms, hz, hz * 1.52)
      layer(0.55, 55, hz * 2.6, hz * 0.9, 0.8)
      air(0.83, 69, 5700, 1300)
      break
    case 'hit':
    case 'break':
      layer(0.95, ms, hz, sound === 'break' ? 42 : 73, 3)
      layer(0.47, ms * 0.45, hz * 2.7, hz * 0.8)
      air(1.14, ms * 0.8, 3200, 130, 2)
      air(0.7, 55, 6900, 1800)
      break
    case 'tap':
    case 'blocked':
      layer(0.86, ms, hz, hz * 0.83)
      layer(0.46, 39, hz * 2.72, hz * 2.4, 0.8)
      break
    case 'snap':
    case 'win':
      if (sound === 'snap') {
        air(0.95, 85, 4300, 900)
        layer(0.74, 92, hz * 0.64, hz * 0.41)
      }
      layer(0.85, ms, hz, hz * 1.04, 12)
      layer(0.18, ms * 0.65, hz * 2.01, hz * 2.08, 8)
      air(0.36, ms * 0.5, hz * 3, hz, 8)
      break
    case 'gust':
    case 'wind':
      air(1.7, ms, 480, 4200, 85)
      layer(sound === 'gust' ? 0.8 : 0.34, ms, hz * 0.75, hz * 2.4, 84)
      break
    case 'whale':
      layer(0.9, ms, hz * 0.65, hz * 1.6, 74)
      layer(0.43, ms, hz * 1.3, hz * 3, 69)
      break
    case 'fail':
      layer(0.92, ms, hz, hz * 0.64, 13)
      layer(0.26, ms, hz * 2.98, hz * 1.91, 10)
      break
  }
  return buffer
}

function createBus(ctx: AudioContext) {
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -14
  compressor.knee.value = 10
  compressor.ratio.value = 5
  compressor.attack.value = 0.003
  compressor.release.value = 0.095
  const limiter = ctx.createWaveShaper()
  // The shaper clamps out-of-domain inputs to the end samples. No oversampling
  // filter after it can overshoot the ceiling. Measure the actual output.
  limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => CEILING * Math.tanh(1.6 * (i / 1024 - 1)))
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 4096
  compressor.connect(limiter).connect(analyser).connect(ctx.destination)
  const pool: Voice[] = Array.from({ length: VOICES }, () => {
    const gain = ctx.createGain()
    gain.connect(compressor)
    return { gain }
  })
  return { compressor, analyser, pool, samples: new Float32Array(analyser.fftSize) }
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private bus?: ReturnType<typeof createBus>
  private readonly buffers = new Map<Sound, AudioBuffer>()
  private userMuted = false
  private autoMuted = false
  private waking?: WakeRequest
  private readonly nextMs = new Map<Sound, number>()
  private readonly log: AudioLogEntry[] = []
  private burstId = 0
  private peak = 0
  private peakHighWater = 0
  private voiceHighWater = 0
  private lastSampleMs = -1
  private readonly peaks: { ms: number; value: number }[] = []
  private dropped = 0
  private stolen = 0

  unlock(): void {
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          globalThis.AudioContext ||
          (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AudioCtx) return
        this.ctx = new AudioCtx()
        this.waking = this.bus = undefined
        this.buffers.clear()
        this.nextMs.clear()
        this.log.length = this.peaks.length = 0
        this.peak = this.peakHighWater = this.voiceHighWater = 0
        if (this.isMuted()) this.syncMute()
      }
      // A previous automatic resume may be waiting for a real user gesture.
      if (!this.isMuted() && this.ctx.state !== 'running') void this.wake(this.ctx)
    } catch {
      // Web Audio may be unavailable or denied by the embedding page.
    }
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return
    this.userMuted = muted
    if (!this.autoMuted) this.syncMute()
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return
    this.autoMuted = muted
    if (!this.userMuted) this.syncMute()
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted
  }

  private syncMute(): void {
    if (!this.ctx) return
    if (!this.isMuted()) {
      void this.wake(this.ctx)
      return
    }
    this.waking = undefined
    this.nextMs.clear()
    if (this.bus) {
      this.sample()
      // Drop the compressor's look-ahead buffer as well as all future notes.
      this.bus.analyser.disconnect()
      for (const { note } of this.bus.pool) note?.source.stop()
      this.bus = undefined
    }
    this.peak = 0
    this.lastSampleMs = -1
    this.peaks.length = 0
    try {
      void this.ctx.suspend().catch(() => {})
    } catch {
      // The entire graph is already disconnected.
    }
  }

  private async wake(ctx: AudioContext): Promise<void> {
    const request: WakeRequest = {}
    this.waking = request
    try {
      await ctx.resume()
    } catch {
      request.firstCue = undefined
    }
    if (this.waking !== request) {
      if (this.ctx === ctx && this.isMuted() && ctx.state === 'running') this.syncMute()
      return
    }
    this.waking = undefined
    const cue = request.firstCue
    if (cue && nowMs() - cue.timeMs < MAX_GESTURE_AGE_MS) this.play(cue.sound, cue.combo, cue.n)
  }

  // Web Audio, not setTimeout/rAF, times the strikes. Publish an onset only
  // after its render quantum has run. A suspended context can't advance this.
  private collect(ms: number): void {
    if (!this.bus) return
    const pool = this.bus.pool
    const due: Note[] = []
    for (const { note } of pool) {
      if (note && !note.logged && note.entry.audioTimeMs < ms) due.push(note)
    }
    if (due.length) {
      const now = nowMs()
      due.sort((a, b) => a.entry.audioTimeMs - b.entry.audioTimeMs)
      for (const note of due) {
        const { entry } = note
        note.logged = true
        entry.timeMs = Math.max(this.log.at(-1)?.timeMs ?? 0, Math.floor(now - (ms - entry.audioTimeMs)))
        this.log.push(entry)
        if (this.log.length > 512) this.log.shift()
        // Count overlapping attacks, never reservations for later strikes.
        let voices = 0
        for (const { note: other } of pool) {
          if (other && other.entry.audioTimeMs <= entry.audioTimeMs && other.endMs > entry.audioTimeMs)
            voices++
        }
        this.voiceHighWater = Math.max(this.voiceHighWater, voices)
      }
    }
    for (const voice of pool) {
      if (voice.note && voice.note.endMs <= ms) {
        voice.note.source.disconnect()
        voice.note = undefined
      }
    }
  }

  sample(): void {
    const ctx = this.ctx
    if (!ctx || !this.bus || ctx.state !== 'running') return
    const ms = ctx.currentTime * 1000
    if (ms === this.lastSampleMs) return
    this.collect(ms)
    const { analyser, samples } = this.bus
    analyser.getFloatTimeDomainData(samples)
    // Adjacent analyser frames overlap. Count each sample once, so an old
    // spike leaves the two-second window when its actual timestamp expires.
    const first = Math.max(0, samples.length - Math.round(((ms - this.lastSampleMs) * ctx.sampleRate) / 1000))
    this.lastSampleMs = ms
    let peak = 0
    let peakMs = ms
    for (let i = first; i < samples.length; i++) {
      const value = Math.abs(samples[i])
      if (value > peak) {
        peak = value
        peakMs = ms - ((samples.length - i) * 1000) / ctx.sampleRate
      }
    }
    this.peak = peak
    this.peakHighWater = Math.max(this.peakHighWater, peak)
    while (this.peaks.length && this.peaks[0].ms <= ms - 2000) this.peaks.shift()
    while (this.peaks.length && this.peaks.at(-1)!.value <= peak) this.peaks.pop()
    this.peaks.push({ ms: peakMs, value: peak })
  }

  getTelemetry() {
    this.sample()
    const audioTimeMs = (this.ctx?.currentTime ?? 0) * 1000
    let activeVoices = 0,
      pendingVoices = 0,
      attacks2s = 0
    if (this.bus) {
      for (const { note } of this.bus.pool) {
        if (note?.logged) activeVoices++
        else if (note) pendingVoices++
      }
    }
    for (const entry of this.log) if (entry.audioTimeMs > audioTimeMs - 2000) attacks2s++
    return {
      state: this.ctx?.state ?? 'locked',
      muted: this.isMuted(),
      audioTimeMs,
      attacks2s,
      voiceLimit: VOICES,
      activeVoices,
      pendingVoices,
      voiceHighWater: this.voiceHighWater,
      dropped: this.dropped,
      stolen: this.stolen,
      peak: this.peak,
      peak2s: this.peaks[0]?.value ?? 0,
      peakHighWater: this.peakHighWater,
      ceiling: CEILING,
      reductionDb: this.bus?.compressor.reduction ?? 0,
    }
  }

  getLog(): ReadonlyArray<AudioLogEntry> {
    if (this.ctx) this.collect(this.ctx.currentTime * 1000)
    return this.log.map((entry) => ({ ...entry }))
  }

  play(sound: Sound, combo = 1, n = 1): void {
    const ctx = this.ctx
    if (!ctx || this.isMuted()) return
    if (this.waking) {
      this.waking.firstCue ??= { timeMs: nowMs(), sound, combo, n }
      return
    }
    if (ctx.state !== 'running' || ctx.currentTime * 1000 < (this.nextMs.get(sound) ?? 0)) return
    combo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 1
    n = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 1
    const cue = cues[sound]
    const rises = sound === 'gate' || sound === 'snap' || sound === 'hit' || sound === 'pop'
    // Return to the lower octave on long chains. Each individual run still
    // climbs through the full burst, even across an octave boundary.
    const steps = rises && combo ? ((combo - 1) % 12) + 1 : 0
    const burstId = ++this.burstId
    if (!this.bus) {
      try {
        this.bus = createBus(ctx)
      } catch {
        // Some hosts expose an incomplete Web Audio implementation.
        return
      }
    }
    const bus = this.bus
    const now = ctx.currentTime * 1000
    this.collect(now)
    this.nextMs.set(sound, now + cue.gap)
    let index = 0
    const strike = (delay: number, offset = 0, level = 1, patch = sound) => {
      // Prefer an empty channel. At saturation only replace lesser accents,
      // preserving the leading edge of a collapse or a result cue.
      const attack = index++
      const priority = cue.priority + (attack === 0 ? 1 : 0)
      let slot = bus.pool.find((v) => !v.note)
      if (!slot) {
        const weakest = bus.pool.reduce((a, b) => {
          const x = a.note!,
            y = b.note!
          if (x.priority !== y.priority) return x.priority < y.priority ? a : b
          if (x.logged !== y.logged) return x.logged ? b : a
          return x.endMs <= y.endMs ? a : b
        })
        if (weakest.note!.priority >= priority) {
          this.dropped++
          return
        }
        slot = weakest
        slot.note!.source.disconnect()
        slot.note!.source.stop()
        this.stolen++
      }
      let buffer = this.buffers.get(patch)
      if (!buffer) {
        buffer = render(ctx, patch)
        this.buffers.set(patch, buffer)
      }
      const semitones = steps + offset
      const detuneCents = (Math.random() - 0.5) * 14
      const baseHz = cues[patch].hz
      const ratio = 2 ** (semitones / 12 + detuneCents / 1200)
      const freqHz = baseHz * ratio
      const gain = cue.gain * level
      const audioTimeMs = Math.max(now + delay, ctx.currentTime * 1000)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = ratio
      source.connect(slot.gain)
      slot.gain.gain.value = gain
      source.start(audioTimeMs / 1000)
      slot.note = {
        source,
        priority,
        endMs: audioTimeMs + (1000 * buffer.duration) / ratio,
        logged: false,
        entry: {
          timeMs: 0,
          audioTimeMs,
          sound,
          patch,
          freqHz,
          combo,
          gain,
          muted: false,
          burstId,
          index: attack,
          n,
          baseHz,
          semitones,
          detuneCents,
          pitch: freqHz,
        },
      }
    }

    switch (sound) {
      case 'gate': {
        // The simulation sends the post-multiplier flock size, not the multiplier.
        const count = Math.min(6, 3 + Math.floor(n / 6))
        for (let i = 0; i < count; i++) {
          strike(i * 44, GATE_STEPS[i], i === 0 || i === count - 1 ? 1 : 0.79)
        }
        break
      }
      case 'pop':
        strike(0)
        strike(7, -9, 0.8, 'tap')
        if (n >= 3) strike(37, 4, 0.75)
        if (n >= 6) strike(73, 7, 0.65)
        break
      case 'hit':
        strike(0)
        strike(5, -2, 0.63, 'tap')
        if (n >= 5) strike(41, 3, 0.54, 'pop')
        break
      case 'break':
        strike(0)
        strike(9, -5, 0.58, 'tap')
        strike(44, 2, 0.43, 'blocked')
        strike(81, 4, 0.38, 'pop')
        strike(124, 3, 0.33, 'snap')
        break
      case 'tap':
        strike(0)
        strike(23, -5, 0.48)
        break
      case 'blocked':
        strike(0)
        strike(71, -2, 0.8)
        break
      case 'whale':
      case 'gust':
        strike(0)
        strike(112, 0, 0.52, 'win')
        break
      case 'win':
        strike(0)
        strike(82, 4)
        strike(164, 7)
        strike(246, 12, 1.1)
        break
      case 'fail':
        strike(0)
        strike(157, -5)
        break
      default:
        strike(0)
    }
  }

  playPop(combo = 1): void {
    this.play('pop', combo)
  }
  playWin(): void {
    this.play('win')
  }
}
