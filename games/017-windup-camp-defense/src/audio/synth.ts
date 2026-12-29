// Peak levels are deliberately lower for sounds that repeat during a volley.
const cues = {
  tap: { hz: 620, ms: 55, gain: 0.12, gapMs: 45 },
  wind: { hz: 940, ms: 155, gain: 0.15, gapMs: 95 },
  ratchet: { hz: 1080, ms: 84, gain: 0.09, gapMs: 52 },
  snap: { hz: 460, ms: 130, gain: 0.16, gapMs: 65 },
  link: { hz: 700, ms: 190, gain: 0.15, gapMs: 90 },
  merge: { hz: 520, ms: 320, gain: 0.19, gapMs: 150 },
  fight: { hz: 300, ms: 260, gain: 0.2, gapMs: 240 },
  shot: { hz: 380, ms: 105, gain: 0.11, gapMs: 78 },
  salvo: { hz: 285, ms: 94, gain: 0.12, gapMs: 24 },
  whirr: { hz: 170, ms: 205, gain: 0.08, gapMs: 160 },
  zap: { hz: 830, ms: 115, gain: 0.08, gapMs: 95 },
  hit: { hz: 350, ms: 104, gain: 0.14, gapMs: 28 },
  crit: { hz: 580, ms: 175, gain: 0.16, gapMs: 72 },
  crack: { hz: 745, ms: 146, gain: 0.18, gapMs: 64 },
  shatter: { hz: 235, ms: 238, gain: 0.21, gapMs: 88 },
  coin: { hz: 980, ms: 200, gain: 0.1, gapMs: 115 },
  hurt: { hz: 240, ms: 235, gain: 0.16, gapMs: 180 },
  win: { hz: 590, ms: 510, gain: 0.21, gapMs: 420 },
  fail: { hz: 360, ms: 455, gain: 0.18, gapMs: 400 },
  blocked: { hz: 210, ms: 140, gain: 0.12, gapMs: 110 },
  roll: { hz: 530, ms: 240, gain: 0.13, gapMs: 160 },
}

type Sound = keyof typeof cues
const MAX_VOICES = 16
const CEILING = 0.88
const priorityBySound: Partial<Record<Sound, number>> = { crack: 1, shatter: 1, hurt: 1, win: 2, fail: 2 }

interface AudioEvent {
  timeMs: number
  sound: Sound
  freqHz: number
  combo: number
  gain: number
  muted: boolean
  pitch: number
  voices: number
  layers: number
}

// Render each toy once. A whole gesture, including its delayed clicks, then
// costs one source per play and can be cancelled without any JS timers.
function renderCue(ctx: AudioContext, sound: Sound) {
  const { hz, ms, gain } = cues[sound]
  const rate = 24000
  const buffer = ctx.createBuffer(1, (ms * rate) / 1000, rate)
  const samples = buffer.getChannelData(0)
  const rad = (2 * Math.PI) / rate
  let layers = 0

  // Fast, rounded attack and a quadratic release. The spring oscillates
  // around its falling pitch with progressively less travel.
  function tone(atMs: number, lengthMs: number, from: number, level: number, to = from, spring = 0) {
    layers++
    const start = (atMs * rate) / 1000
    const count = Math.round((lengthMs * rate) / 1000)
    let phase = 0
    for (let i = 0; i < count; i++) {
      const decay = (1 - i / (count - 1)) ** 2
      const wobble = spring && spring * decay * Math.sin(rad * 24 * i)
      const freq = to + (from - to) * decay
      phase += rad * freq * (1 + wobble)
      samples[start + i] += level * Math.min(1, i / 36) * decay * Math.sin(phase)
    }
  }

  // Filtered air, from a short ratchet scrape to pulsing fan blades.
  let seed = hz
  function air(atMs: number, lengthMs: number, level: number, filter: number, fan = false) {
    layers++
    const start = (atMs * rate) / 1000
    const count = (lengthMs * rate) / 1000
    let noise = 0
    for (let i = 0; i < count; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      noise += (seed / 2147483648 - noise) * filter
      const p = i / (count - 1)
      const envelope = fan
        ? Math.sin(Math.PI * p) * (0.64 + 0.36 * Math.sin(rad * i * (24 + 11 * p)))
        : Math.min(1, i / 12) * (1 - p) ** 2
      samples[start + i] += noise * level * envelope
    }
  }

  function clack(at: number, freq: number, level: number) {
    tone(at, 36, freq, level, freq * 0.68)
    tone(at, 18, freq * 2.4, level * 0.36)
    air(at, 11, level * 0.65, 0.65)
  }

  function brass(at: number, length: number, freq: number, level: number) {
    tone(at, length, freq, level)
    tone(at, length * 0.6, freq * 2.43, level * 0.24)
  }

  switch (sound) {
    case 'tap':
      clack(0, hz, 0.8)
      tone(0, 55, 315, 0.6, 250)
      break
    case 'wind':
      air(0, 110, 0.4, 0.23)
      tone(0, 120, 225, 0.42, 610, 0.22)
      clack(0, hz, 0.65)
      clack(49, hz * 1.14, 0.8)
      clack(87, hz * 1.33, 1)
      tone(88, 67, 430, 0.68, 290)
      break
    case 'ratchet':
      // Gear tooth, pawl return and the spring underneath both clicks.
      clack(0, hz, 0.9)
      clack(24, hz * 0.72, 0.58)
      air(4, 32, 0.48, 0.38)
      tone(8, 76, 315, 0.45, 470, 0.18)
      break
    case 'snap':
      clack(0, 1050, 0.6)
      clack(21, hz, 1)
      tone(21, 109, 315, 0.85, 175, 0.33)
      break
    case 'link':
      clack(0, 550, 0.8)
      brass(8, 100, hz, 0.65)
      brass(55, 135, hz * 1.5, 0.8)
      break
    case 'merge':
      tone(0, 180, 210, 1, hz, 0.24)
      air(0, 125, 0.48, 0.2)
      brass(58, 180, hz, 0.8)
      brass(116, 200, hz * 2, 0.64)
      break
    case 'fight':
      air(0, 140, 0.95, 0.4)
      tone(0, 160, hz, 1, 82)
      tone(62, 198, 265, 0.78, 580, 0.13)
      brass(82, 145, 790, 0.4)
      break
    case 'shot':
      tone(0, 74, 235, 1, 92)
      air(0, 38, 0.7, 0.5)
      tone(5, 100, hz, 0.72, 215, 0.48)
      break
    case 'salvo':
      tone(0, 78, hz, 1, 88)
      air(0, 24, 0.88, 0.52)
      tone(3, 48, 735, 0.4, 305, 0.32)
      tone(16, 78, 176, 0.42, 123)
      break
    case 'whirr':
      air(0, 205, 1.6, 0.19, true)
      tone(0, 205, hz, 0.35, 330, 0.13)
      tone(0, 162, hz * 2, 0.19, 630, 0.16)
      break
    case 'zap':
      tone(0, 95, hz, 0.8, 230, 0.22)
      tone(16, 99, 1340, 0.48, 390)
      air(0, 55, 0.55, 0.78)
      break
    case 'hit':
      tone(0, 104, hz, 1, 138, 0.16)
      clack(0, 880, 0.62)
      tone(10, 56, 475, 0.45, 750)
      air(0, 42, 0.8, 0.35)
      break
    case 'crack':
      // Brittle snap, a second split, then two dissonant plate resonances.
      air(0, 38, 1.22, 0.88)
      tone(0, 85, 440, 1, 164)
      clack(17, 1320, 0.67)
      brass(4, 142, hz, 0.76)
      tone(19, 81, hz * 1.74, 0.42, hz * 1.55)
      break
    case 'shatter':
      // Deep collapse followed by staggered, increasingly small fragments.
      tone(0, 183, hz, 1.25, 69)
      air(0, 148, 1.5, 0.44)
      air(8, 58, 0.92, 0.87)
      clack(14, 530, 0.88)
      brass(29, 138, 945, 0.63)
      brass(54, 116, 1375, 0.48)
      clack(82, 760, 0.52)
      brass(118, 120, 1610, 0.29)
      break
    case 'crit':
      tone(0, 115, 270, 1, 85)
      air(0, 95, 1.2, 0.52)
      brass(10, 125, hz, 0.8)
      brass(45, 130, hz * 1.5, 0.56)
      break
    case 'coin':
      brass(0, 80, hz, 0.8)
      brass(42, 158, hz * 1.34, 1)
      break
    case 'hurt':
      air(0, 125, 0.8, 0.3)
      tone(0, 175, hz, 1, 105, 0.22)
      tone(68, 167, 260, 0.68, 120)
      break
    case 'win':
      tone(0, 210, 240, 0.85, hz, 0.21)
      brass(36, 225, hz, 0.8)
      brass(112, 250, hz * 1.5, 0.82)
      brass(195, 315, hz * 2, 0.68)
      air(165, 190, 0.3, 0.4)
      break
    case 'fail':
      tone(0, 280, hz, 0.9, 220, 0.14)
      tone(135, 320, 270, 1, 95, 0.2)
      clack(344, 185, 0.5)
      break
    case 'blocked':
      clack(0, hz, 1)
      clack(68, hz * 0.85, 0.9)
      tone(68, 72, 156, 0.58, 135)
      break
    case 'roll':
      clack(0, hz, 1)
      clack(29, 740, 0.84)
      clack(66, 405, 0.93)
      clack(122, 660, 0.78)
      clack(199, 450, 0.66)
      break
  }

  let peak = 0
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]))
  const scale = gain / peak
  for (let i = 0; i < samples.length; i++) samples[i] *= scale
  return { buffer, layers }
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private bus?: GainNode
  private meter?: AnalyserNode
  // Retain 341 ms at 48 kHz even when a slow frame delays the next poll.
  private waveform = new Float32Array(16384)
  private lastSampleAt = 0
  private currentPeak = 0
  private peak = 0
  private sampleWindows = 0
  private sampledFrames = 0
  private missedFrames = 0
  private peakVoices = 0
  private played = 0
  private polyphonicPlays = 0
  private throttled = 0
  private dropped = 0
  private stolen = 0
  private userMuted = false
  private autoMuted = false
  private buffers = new Map<Sound, ReturnType<typeof renderCue>>()
  private active = new Map<AudioBufferSourceNode, { end: number; priority: number }>()
  private lastPlayed = new Map<Sound, number>()
  private log: AudioEvent[] = []
  private seed = 0x5173a9

  unlock(): void {
    if (typeof window === 'undefined') return
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (
          window as Window & {
            webkitAudioContext?: typeof AudioContext
          }
        ).webkitAudioContext
      if (!AudioCtx) return
      try {
        const ctx = new AudioCtx({ latencyHint: 'interactive' })
        const bus = ctx.createGain()
        const limiter = ctx.createWaveShaper()
        // Fit even 16 coincident 0.21 peaks inside the shaper's [-1, 1] input.
        // Undo the trim inside the curve, then smoothly compress above 0.5.
        const headroom = 4
        bus.gain.value = 1 / headroom
        limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => {
          const x = (i / 2048 - 1) * headroom
          if (Math.abs(x) <= 0.5) return x
          const width = CEILING - 0.5
          return Math.sign(x) * (0.5 + width * Math.tanh((Math.abs(x) - 0.5) / width))
        })
        const meter = ctx.createAnalyser()
        meter.fftSize = this.waveform.length
        bus.connect(limiter).connect(meter).connect(ctx.destination)
        this.active.clear()
        this.lastPlayed.clear()
        this.lastSampleAt = 0
        this.currentPeak = 0
        this.ctx = ctx
        this.bus = bus
        this.meter = meter
        this.warmVolley(ctx)
      } catch {
        // Some embedded players disable Web Audio.
        return
      }
    }
    if (!this.isMuted() && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {})
    }
  }

  private cue(ctx: AudioContext, sound: Sound) {
    let cue = this.buffers.get(sound)
    if (!cue) {
      cue = renderCue(ctx, sound)
      this.buffers.set(sound, cue)
    }
    return cue
  }

  // Use spare prep time for the first volley. A missing idle API or an
  // immediate fight is fine, play() can still render any missing cue.
  private warmVolley(ctx: AudioContext): void {
    const pending: Sound[] = [
      'salvo', 'ratchet', 'hit', 'shot', 'whirr', 'crit', 'crack', 'shatter', 'coin', 'zap',
    ]
    const warm = (idle: IdleDeadline) => {
      if (this.isMuted() || this.ctx !== ctx || ctx.state === 'closed') return
      if (idle.timeRemaining() > 4) this.cue(ctx, pending.shift()!)
      if (pending.length) window.requestIdleCallback(warm)
    }
    window.requestIdleCallback?.(warm)
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return
    if (muted) this.sample()
    this.userMuted = muted
    this.syncMute()
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return
    if (muted) this.sample()
    this.autoMuted = muted
    this.syncMute()
  }

  private syncMute(): void {
    if (!this.ctx) return
    if (this.isMuted()) {
      // Suspending alone would replay the remaining samples on focus.
      for (const source of this.active.keys()) this.stop(source)
      this.lastPlayed.clear()
      this.currentPeak = 0
      void this.ctx.suspend().catch(() => {})
    } else {
      this.lastSampleAt = this.ctx.currentTime
      void this.ctx.resume().catch(() => {})
    }
  }

  private stop(source: AudioBufferSourceNode): void {
    source.onended = null
    source.disconnect()
    source.stop()
    this.active.delete(source)
  }

  // The main thread can be several render quanta late delivering onended.
  private retireEnded(now: number): void {
    for (const [source, voice] of this.active) {
      if (voice.end <= now) this.stop(source)
    }
  }

  // Web Audio buffer sources are single-use. Reclaim the shortest remaining
  // lower-priority tail only when a more important cue needs the last slot.
  private reserve(priority: number): boolean {
    if (this.active.size < MAX_VOICES) return true
    let victim: AudioBufferSourceNode | undefined
    let earliest = Infinity
    for (const [source, voice] of this.active) {
      if (voice.priority < priority && voice.end < earliest) {
        earliest = voice.end
        victim = source
      }
    }
    if (!victim) {
      this.dropped++
      return false
    }
    this.stop(victim)
    this.stolen++
    return true
  }

  private pitch(sound: Sound, combo: number): number {
    // Separate from the game's RNG. ±12 cents keeps adjacent semitones distinct.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0
    const jitter = (this.seed / 2147483648) * 0.12
    switch (sound) {
      case 'salvo':
      case 'ratchet':
      case 'hit':
      case 'crit':
      case 'crack':
      case 'shatter':
      case 'coin':
      case 'link':
      case 'merge':
        return 2 ** ((Math.min(combo, 16) + jitter) / 12)
      case 'wind':
      case 'shot':
      case 'whirr':
      case 'zap':
      case 'roll':
        return 2 ** (jitter / 12)
      default:
        return 1
    }
  }

  play(sound: Sound, combo = 1): void {
    if (this.isMuted() || !this.ctx || !this.bus || this.ctx.state === 'closed') return
    // A browser can withhold audio permission while resume() is pending.
    // Keep the unlock gesture, but never accumulate a backlog of combat sounds.
    if (this.ctx.state !== 'running' && this.active.size > 0) return
    const timeMs = performance.now()
    const { hz, gain, gapMs } = cues[sound]
    if (timeMs - (this.lastPlayed.get(sound) ?? -Infinity) < gapMs) {
      this.throttled++
      return
    }
    const priority = priorityBySound[sound] ?? 0
    this.retireEnded(this.ctx.currentTime)
    if (!this.reserve(priority)) return

    const { buffer, layers } = this.cue(this.ctx, sound)
    combo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 1
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = this.pitch(sound, combo)
    const pitch = source.playbackRate.value
    source.connect(this.bus)
    source.onended = () => {
      source.disconnect()
      this.active.delete(source)
    }
    const now = this.ctx.currentTime
    source.start(now)
    this.active.set(source, { end: now + buffer.duration / pitch, priority })
    const voices = this.active.size
    this.peakVoices = Math.max(this.peakVoices, voices)
    this.played++
    if (voices > 1) this.polyphonicPlays++
    this.lastPlayed.set(sound, timeMs)
    this.log.push({ timeMs, sound, freqHz: hz * pitch, combo, gain, muted: false, pitch, voices, layers })
    if (this.log.length > 512) this.log.shift()
  }

  // Call once per frame. Only inspect fresh post-limiter PCM, so the analyser's
  // history cannot leak into the first reading after a pause.
  sample(): void {
    if (this.isMuted() || !this.meter || this.ctx?.state !== 'running') return
    const now = this.ctx.currentTime
    if (now === this.lastSampleAt) return
    const frames = Math.round((now - this.lastSampleAt) * this.ctx.sampleRate)
    this.lastSampleAt = now
    const count = Math.min(frames, this.waveform.length)
    this.meter.getFloatTimeDomainData(this.waveform)
    let peak = 0
    for (let i = this.waveform.length - count; i < this.waveform.length; i++) {
      peak = Math.max(peak, Math.abs(this.waveform[i]))
    }
    this.currentPeak = peak
    this.peak = Math.max(this.peak, peak)
    this.sampleWindows++
    this.sampledFrames += count
    this.missedFrames += frames - count
  }

  // peak is the session high-water mark. currentPeak covers the latest poll.
  getStats() {
    this.sample()
    if (this.ctx) this.retireEnded(this.ctx.currentTime)
    return {
      peak: this.peak,
      currentPeak: this.currentPeak,
      ceiling: CEILING,
      sampleRate: this.ctx?.sampleRate ?? 0,
      sampleWindows: this.sampleWindows,
      sampledFrames: this.sampledFrames,
      missedFrames: this.missedFrames,
      voices: this.active.size,
      peakVoices: this.peakVoices,
      maxVoices: MAX_VOICES,
      played: this.played,
      polyphonicPlays: this.polyphonicPlays,
      throttled: this.throttled,
      dropped: this.dropped,
      stolen: this.stolen,
      muted: this.isMuted(),
    }
  }

  getLog(): ReadonlyArray<AudioEvent> {
    return this.log.map((event) => ({ ...event }))
  }

  playPop(combo = 1): void {
    this.play('hit', combo)
  }

  playWin(): void {
    this.play('win')
  }
}
