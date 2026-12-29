import type { AudioLogEntry } from '../debug/debugBridge'

const VOICE_LIMIT = 16
// Several balls can leave the barrel or strike different bricks in one simulation frame.
const cues = {
  tap:     { gap: 55,  priority: 1 },
  charge:  { gap: 145, priority: 1 },
  fire:    { gap: 95,  priority: 3 },
  launch:  { gap: 0,   priority: 1 },
  hit:     { gap: 0,   priority: 0 },
  break:   { gap: 0,   priority: 2 },
  star:    { gap: 40,  priority: 2 },
  refresh: { gap: 320, priority: 3 },
  note:    { gap: 48,  priority: 2 },
  bolt:    { gap: 65,  priority: 2 },
  armor:   { gap: 38,  priority: 1 },
  boss:    { gap: 105, priority: 3 },
  win:     { gap: 550, priority: 4 },
  fail:    { gap: 480, priority: 4 },
}

export type Sound = keyof typeof cues

interface Tone {
  hz: number
  gain: number
  ms: number
  delay?: number
  attack?: number
  from?: number // Ratio of attack pitch to settled pitch
  glide?: number
  triangle?: boolean
}

const scale = [0, 2, 4, 7, 9]
function key(step: number): number {
  return 440 * 2 ** (Math.floor(step / 5) + (scale[step % 5] - 9) / 12)
}

// The first layer is the audible lead reported by the debug bridge.
function layers(sound: Sound, step: number): Tone[] {
  const pitch = key(0) * 2 ** (step / 12)
  const high = step / 24
  switch (sound) {
    case 'tap':
      return [
        { hz: key(4), gain: 0.091, ms: 58, from: 1.4 },
        { hz: key(9), gain: 0.031, ms: 34, triangle: true },
      ]
    case 'charge':
      return [
        { hz: key(3), gain: 0.094, ms: 192, attack: 64, from: 0.5, glide: 115, triangle: true },
        { hz: key(5), gain: 0.067, ms: 155, delay: 66, attack: 39, from: 0.75, glide: 70 },
      ]
    case 'fire':
      return [
        { hz: 125, gain: 0.185, ms: 166, from: 3.2, glide: 56 },
        { hz: key(8), gain: 0.072, ms: 115, from: 0.28, glide: 80, triangle: true },
        { hz: key(10), gain: 0.038, ms: 85, delay: 39, from: 0.55 },
      ]
    case 'launch':
      return [
        { hz: pitch * 0.75, gain: 0.063, ms: 68, attack: 2, from: 0.56, glide: 22 },
        { hz: pitch * 1.5, gain: 0.028, ms: 34, attack: 1, from: 1.45, glide: 9 },
      ]
    case 'hit':
      // A short mallet tick and inharmonic tine above a longer rubbery body.
      // Transfer energy down an octave before the pitch ladder wraps.
      return [
        { hz: pitch, gain: 0.143 - high * 0.048, ms: 166, attack: 2, from: 1.13, glide: 9 },
        { hz: pitch * 2.008, gain: 0.049 - high * 0.025, ms: 76, attack: 1 },
        { hz: pitch * 3.94, gain: 0.025 - high * 0.016, ms: 28, attack: 1, from: 1.14, glide: 5 },
        { hz: pitch / 2, gain: 0.021 + high * 0.053, ms: 138, from: 1.35, glide: 21 },
      ]
    case 'break':
      return [
        { hz: pitch, gain: 0.158 - high * 0.038, ms: 192, attack: 2, from: 1.31, glide: 14, triangle: true },
        { hz: 137, gain: 0.115, ms: 108, from: 2.4 },
        { hz: pitch * 1.5, gain: 0.072, ms: 137, delay: 21, from: 0.8 },
        { hz: pitch * 3.01, gain: 0.039 - high * 0.02, ms: 46, attack: 1 },
      ]
    case 'star':
      return [
        { hz: key(8), gain: 0.116, ms: 208 },
        { hz: key(13), gain: 0.026, ms: 96 },
        { hz: key(10), gain: 0.085, ms: 195, delay: 61 },
      ]
    case 'refresh':
      return [
        { hz: key(5), gain: 0.154, ms: 335, from: 0.85, triangle: true },
        // Seven beats per second between these two bells give the refill a shimmer.
        { hz: key(8), gain: 0.105, ms: 432, delay: 93 },
        { hz: key(8) + 7, gain: 0.066, ms: 397, delay: 93 },
        { hz: key(11), gain: 0.068, ms: 290, delay: 166 },
      ]
    case 'note':
      return [
        { hz: key(7), gain: 0.125, ms: 144, from: 0.78, triangle: true },
        { hz: key(9), gain: 0.09, ms: 206, delay: 68, from: 0.88 },
      ]
    case 'bolt':
      return [
        { hz: 194, gain: 0.127, ms: 148, from: 6.5, glide: 96, triangle: true },
        { hz: 982, gain: 0.063, ms: 72, delay: 31, from: 0.3 },
        { hz: 116, gain: 0.123, ms: 176, delay: 68, from: 2.5 },
      ]
    case 'armor':
      return [
        { hz: 494, gain: 0.119, ms: 112, from: 1.12, triangle: true },
        { hz: 1371, gain: 0.052, ms: 103, attack: 1 },
        { hz: 2118, gain: 0.032, ms: 53, delay: 12 },
      ]
    case 'boss':
      return [
        { hz: key(0) / 2, gain: 0.181, ms: 235, from: 2.7, glide: 42 },
        { hz: key(3) / 2, gain: 0.097, ms: 196, triangle: true },
        { hz: pitch, gain: 0.072, ms: 154, delay: 19 },
      ]
    case 'win':
      return [
        { hz: key(0), gain: 0.168, ms: 437, triangle: true },
        ...[3, 5, 7, 9, 10].map((degree, index) => ({
          hz: key(degree),
          gain: 0.119,
          ms: index === 4 ? 475 : 284,
          delay: 47 + index * 69,
        })),
      ]
    case 'fail':
      return [
        { hz: key(1), gain: 0.13, ms: 228, from: 1.21, glide: 93, triangle: true },
        { hz: key(0) / 2, gain: 0.157, ms: 398, delay: 135, from: 1.5, glide: 160 },
        { hz: key(0) / 2 + 4, gain: 0.063, ms: 348, delay: 135 },
      ]
  }
}

// Bake all partials, glides and delayed attacks into one reusable mono sample.
// At most 25 steps per pitched cue. Random detuning happens only at playback.
function renderClip(ctx: AudioContext, tones: Tone[]) {
  const rate = 24000
  const frames = (ms: number) => Math.round((ms * rate) / 1000)
  const length = Math.max(...tones.map((t) => frames((t.delay ?? 0) + t.ms)))
  const buffer = ctx.createBuffer(1, length, rate)
  const data = buffer.getChannelData(0)
  const release = frames(5)
  for (const tone of tones) {
    const offset = frames(tone.delay ?? 0)
    const attack = frames(tone.attack ?? 4)
    const glide = frames(tone.glide ?? 22)
    const n = frames(tone.ms)
    const decay = 0.008 ** (1 / (n - attack))
    const bend = (tone.from ?? 1) ** (-1 / glide)
    let delta = ((2 * Math.PI * tone.hz) / rate) * (tone.from ?? 1)
    let phase = 0
    let amplitude = tone.gain
    for (let i = 0; i < n; i++) {
      const envelope = i < attack ? (tone.gain * i) / attack : amplitude
      const wave = Math.sin(phase)
      // Keep the triangle's third partial, without the aliasing of sharp corners.
      const sample = tone.triangle ? 0.9 * wave - 0.1 * Math.sin(3 * phase) : wave
      data[offset + i] += sample * envelope * Math.min(1, (n - 1 - i) / release)
      phase += delta
      if (i < glide) delta *= bend
      if (i >= attack) amplitude *= decay
    }
  }
  return { buffer, hz: tones[0].hz, gain: tones[0].gain, layers: tones.length }
}

function outputBus(ctx: AudioContext) {
  // Leave headroom at the shaper input for coherent attacks from all 16 voices.
  const input = ctx.createGain()
  input.gain.value = 0.2
  const limiter = ctx.createWaveShaper()
  limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.89 * Math.tanh(6 * (i / 1024 - 1)))
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 4096
  input.connect(limiter).connect(analyser).connect(ctx.destination)
  return { input, analyser, data: new Float32Array(analyser.fftSize) }
}

interface Voice {
  source?: AudioBufferSourceNode
  end: number
  priority: number
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private bus?: ReturnType<typeof outputBus>
  private userMuted = false
  private autoMuted = false
  private readonly clips: Partial<Record<Sound, ReturnType<typeof renderClip>[]>> = {}
  private readonly pool: Voice[] = Array.from({ length: VOICE_LIMIT }, () => ({ end: 0, priority: 0 }))
  private readonly nextAllowed = new Map<Sound, number>()
  private readonly log: AudioLogEntry[] = []
  private readFrom?: number
  private peak = 0
  private currentPeak = 0
  private samples = 0
  private maxVoices = 0
  private activeFrames = 0
  private voiceSum = 0
  private played = 0
  private stolen = 0
  private dropped = 0
  private waking?: Promise<void>
  private pending?: { sound: Sound; combo: number; timeMs: number }

  unlock(): void {
    if (typeof window === 'undefined') return
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      try {
        this.silence()
        const ctx = new AudioCtx()
        this.bus = outputBus(ctx)
        this.ctx = ctx
        if (this.isMuted()) void ctx.suspend().catch(() => {})
      } catch {
        return // Web Audio may be disabled by the host.
      }
    }
    // A real gesture can unblock an earlier focus-based resume that is still pending.
    if (!this.isMuted() && this.ctx.state !== 'running') this.resume()
  }

  private resume(): void {
    if (!this.ctx) return
    const request = (this.waking = this.ctx.resume())
    void request.then(
      () => {
        if (this.waking !== request) return
        this.waking = undefined
        const cue = this.pending
        this.pending = undefined
        if (cue && performance.now() - cue.timeMs < 120) this.play(cue.sound, cue.combo)
      },
      () => {
        if (this.waking === request) this.waking = this.pending = undefined
      },
    )
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted
  }

  setUserMuted(muted: boolean): void {
    const before = this.isMuted()
    this.userMuted = muted
    if (before !== this.isMuted()) this.syncMute()
  }

  setAutoMuted(muted: boolean): void {
    const before = this.isMuted()
    this.autoMuted = muted
    if (before !== this.isMuted()) this.syncMute()
  }

  private syncMute(): void {
    if (!this.ctx) return
    if (!this.isMuted()) {
      this.resume()
      return
    }
    this.silence()
    void this.ctx.suspend().catch(() => {})
  }

  private silence(): void {
    this.waking = this.pending = undefined
    this.nextAllowed.clear()
    this.readFrom = undefined
    this.currentPeak = 0
    // Suspending alone would freeze delayed notes and replay them on focus.
    for (const voice of this.pool) {
      voice.source?.disconnect()
      voice.source?.stop()
      voice.source = undefined
    }
  }

  // Use the audio clock, including rate-adjusted tails. JS onended callbacks
  // can arrive many frames late when the board is busy.
  private activeVoices(now: number): number {
    let count = 0
    for (const voice of this.pool) {
      if (!voice.source) continue
      if (voice.end > now) count++
      else {
        voice.source.disconnect()
        voice.source = undefined
      }
    }
    return count
  }

  sample(): void {
    const { ctx, bus } = this
    if (!bus || ctx?.state !== 'running' || this.isMuted() || this.readFrom === undefined) {
      this.currentPeak = 0
      return
    }
    const now = ctx.currentTime
    // The analyser retains pre-suspend audio. Only read samples rendered since
    // the last poll or the first new attack following silence.
    const frames = Math.round((now - this.readFrom) * ctx.sampleRate)
    if (frames <= 0) return
    const voices = this.activeVoices(now)
    this.readFrom = voices ? now : undefined
    if (voices) {
      this.activeFrames++
      this.voiceSum += voices
    }
    bus.analyser.getFloatTimeDomainData(bus.data)
    let peak = 0
    for (let i = Math.max(0, bus.data.length - frames); i < bus.data.length; i++) {
      peak = Math.max(peak, Math.abs(bus.data[i]))
    }
    this.currentPeak = peak
    this.peak = Math.max(this.peak, peak)
    this.samples++
  }

  getStats() {
    return {
      state: this.ctx?.state ?? 'locked',
      muted: this.isMuted(),
      peak: this.peak,
      currentPeak: this.currentPeak,
      samples: this.samples,
      voiceLimit: VOICE_LIMIT,
      activeVoices: this.ctx?.state === 'running' ? this.activeVoices(this.ctx.currentTime) : 0,
      maxVoices: this.maxVoices,
      avgActiveVoices: this.activeFrames ? this.voiceSum / this.activeFrames : 0,
      played: this.played,
      stolen: this.stolen,
      dropped: this.dropped,
    }
  }

  getLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.map((entry) => ({ ...entry }))
  }

  play(sound: Sound, combo = 0): void {
    const ctx = this.ctx
    if (this.isMuted() || !ctx || !this.bus) return
    const timeMs = performance.now()
    if (this.waking) {
      // Keep only a fresh gesture while the browser unlocks, never a backlog.
      this.pending = { sound, combo, timeMs }
      return
    }
    if (ctx.state !== 'running' || timeMs < (this.nextAllowed.get(sound) ?? 0)) return
    combo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 0
    const { gap, priority } = cues[sound]
    const now = ctx.currentTime
    this.activeVoices(now)
    const voice =
      this.pool.find((v) => !v.source) ??
      this.pool.reduce((a, b) =>
        b.priority < a.priority || (b.priority === a.priority && b.end < a.end) ? b : a,
      )
    if (voice.source) {
      // Let new strikes recycle quiet tails, but never churn through a full
      // bank of fresh attacks received from the same physics frame.
      if (priority < voice.priority || (priority === voice.priority && voice.end - now > 0.055)) {
        this.dropped++
        return
      }
      voice.source.disconnect()
      voice.source.stop()
      this.stolen++
    }

    const pitched = sound === 'hit' || sound === 'break' || sound === 'launch' || sound === 'boss'
    // Rise for two octaves, then re-enter one octave down on the next semitone.
    const step = !pitched ? 0 : combo <= 24 ? combo : 13 + ((combo - 25) % 12)
    const bank = (this.clips[sound] ??= [])
    const clip = (bank[step] ??= renderClip(ctx, layers(sound, step)))
    const source = ctx.createBufferSource()
    source.buffer = clip.buffer
    if (pitched || sound === 'armor' || sound === 'star') {
      source.playbackRate.value = 2 ** ((Math.random() * 12 - 6) / 1200)
    }
    const rate = source.playbackRate.value
    const pitch = clip.hz * rate
    const duration = clip.buffer.duration / rate
    source.connect(this.bus.input)
    const start = ctx.currentTime
    source.start(start)
    this.readFrom ??= start
    voice.source = source
    voice.priority = priority
    voice.end = start + duration
    const voices = this.activeVoices(start)
    this.maxVoices = Math.max(this.maxVoices, voices)
    this.played++
    if (gap) this.nextAllowed.set(sound, timeMs + gap)
    this.log.push({
      timeMs,
      sound,
      freqHz: pitch,
      pitch,
      gain: clip.gain,
      combo,
      muted: false,
      voices,
      layers: clip.layers,
      durationMs: duration * 1000,
    })
    if (this.log.length > 512) this.log.shift()
  }
}
