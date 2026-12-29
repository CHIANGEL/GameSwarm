// Quieter, less frequent cues for events repeated by the kite stream.
const cues = {
  gust: { hz: 329.63, gain: 0.22, gapMs: 450 },
  tap: { hz: 440, gain: 0.14, gapMs: 70 },
  snap: { hz: 587.33, gain: 0.21, gapMs: 105 },
  gate: { hz: 392, gain: 0.105, gapMs: 470 },
  pop: { hz: 440, gain: 0.064, gapMs: 305 },
  hit: { hz: 164.81, gain: 0.11, gapMs: 185 },
  whale: { hz: 196, gain: 0.2, gapMs: 620 },
  break: { hz: 130.81, gain: 0.26, gapMs: 260 },
  win: { hz: 523.25, gain: 0.22, gapMs: 750 },
  fail: { hz: 329.63, gain: 0.19, gapMs: 650 },
  blocked: { hz: 220, gain: 0.15, gapMs: 200 },
  wind: { hz: 783.99, gain: 0.1, gapMs: 560 },
}

type Sound = keyof typeof cues

const MAX_GESTURE_AGE_MS = 150
interface WakeRequest {
  firstCue?: { timeMs: number; sound: Sound; combo: number }
}

export interface AudioLogEntry {
  timeMs: number
  sound: Sound
  freqHz: number
  combo: number
  gain: number
  muted: boolean
}

interface Tone {
  delay?: number
  attack?: number
  from?: number
  to?: number
  wave?: OscillatorType
}

function nowMs(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private output?: WaveShaperNode
  private noise?: AudioBuffer
  private userMuted = false
  private autoMuted = false
  private waking?: WakeRequest
  private readonly active = new Map<AudioScheduledSourceNode, GainNode>()
  private readonly nextMs = new Map<Sound, number>()
  private readonly log: AudioLogEntry[] = []

  unlock(): void {
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          globalThis.AudioContext ||
          (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AudioCtx) return
        const ctx = new AudioCtx()
        this.ctx = ctx
        this.output = undefined
        this.noise = undefined
        this.waking = undefined
        this.active.clear()
        this.nextMs.clear()
        if (!ctx.createOscillator || !ctx.createGain || !ctx.createWaveShaper) return
        // Keep overlapping tower bursts and chords below full scale without lookahead.
        const limiter = ctx.createWaveShaper()
        limiter.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.84 * Math.tanh((i / 512 - 1) / 0.84))
        limiter.connect(ctx.destination)
        this.output = limiter
        if (this.isMuted()) this.syncMute()
      }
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
      // Resume even if a rapid pause/resume has not yet finished suspending.
      void this.wake(this.ctx)
      return
    }
    this.waking = undefined
    this.nextMs.clear()
    // Suspending alone freezes future notes, which would then play on focus.
    for (const [source, envelope] of this.active) {
      source.onended = null
      envelope.disconnect()
      source.stop()
    }
    this.active.clear()
    try {
      void this.ctx.suspend().catch(() => {})
    } catch {
      // All sources are already silent if the host disallows suspension.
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
      // A delayed resume may complete after a subsequent blur.
      if (this.ctx === ctx && this.isMuted() && ctx.state === 'running') this.syncMute()
      return
    }
    this.waking = undefined
    const cue = request.firstCue
    if (cue && nowMs() - cue.timeMs < MAX_GESTURE_AGE_MS) {
      this.play(cue.sound, cue.combo)
    }
  }

  getLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.map((entry) => ({ ...entry }))
  }

  play(sound: Sound, combo = 1): void {
    const ctx = this.ctx
    if (!ctx || !this.output || this.isMuted()) return
    const timeMs = nowMs()
    // Preserve the unlocking gesture, never queue a backlog of battle sounds.
    if (this.waking) {
      this.waking.firstCue ??= { timeMs, sound, combo }
      return
    }
    if (ctx.state !== 'running' || timeMs < (this.nextMs.get(sound) ?? 0)) return

    const { hz, gain, gapMs } = cues[sound]
    combo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 1
    const rises = sound === 'pop' || sound === 'hit' || sound === 'snap' || sound === 'gate'
    // Give long chains a breathing space before climbing again. Alternate
    // registers so fast repeated gates do not pin the whistle at its ceiling.
    const chain = Math.max(0, combo - 1)
    const steps = rises ? (chain % 10) + (Math.floor(chain / 10) % 2) * 3 : 0
    const freqHz = hz * 2 ** (steps / 12)
    this.nextMs.set(sound, timeMs + gapMs)
    this.synthesize(ctx, this.output, sound, freqHz, gain)
    this.log.push({ timeMs: Math.round(timeMs), sound, freqHz, combo, gain, muted: false })
    if (this.log.length > 200) this.log.shift()
  }

  playPop(combo = 1): void {
    this.play('pop', combo)
  }
  playWin(): void {
    this.play('win')
  }

  private synthesize(ctx: AudioContext, output: AudioNode, sound: Sound, hz: number, gain: number): void {
    // All layers share a sample clock. Delays, attacks and lengths below are in ms.
    const start = ctx.currentTime
    const layer = (
      source: AudioScheduledSourceNode,
      input: AudioNode,
      level: number,
      length: number,
      delay: number,
      attack: number,
    ) => {
      const t = start + delay / 1000
      const end = t + length / 1000
      const envelope = ctx.createGain()
      const peak = gain * level
      envelope.gain.setValueAtTime(0, t)
      envelope.gain.linearRampToValueAtTime(peak, t + attack / 1000)
      envelope.gain.exponentialRampToValueAtTime(peak * 0.003, end - 0.003)
      envelope.gain.linearRampToValueAtTime(0, end)
      input.connect(envelope)
      envelope.connect(output)
      source.onended = () => {
        envelope.disconnect()
        this.active.delete(source)
      }
      source.start(t)
      source.stop(end)
      this.active.set(source, envelope)
    }

    const tone = (pitch: number, level: number, length: number, options: Tone = {}) => {
      const { delay = 0, attack = 3, from = pitch, to = pitch, wave = 'sine' } = options
      const osc = ctx.createOscillator()
      const t = start + delay / 1000
      osc.type = wave
      osc.frequency.setValueAtTime(from, t)
      osc.frequency.exponentialRampToValueAtTime(pitch, t + attack / 1000)
      osc.frequency.exponentialRampToValueAtTime(to, t + length / 1000)
      layer(osc, osc, level, length, delay, attack)
    }

    const air = (center: number, to: number, level: number, length: number, attack: number, delay = 0) => {
      if (!ctx.createBuffer || !ctx.createBufferSource || !ctx.createBiquadFilter) return
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate)
        const samples = this.noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      const source = ctx.createBufferSource()
      source.buffer = this.noise
      const filter = ctx.createBiquadFilter()
      const t = start + delay / 1000
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(center, t)
      filter.frequency.exponentialRampToValueAtTime(to, t + length / 1000)
      source.connect(filter)
      layer(source, filter, level, length, delay, attack)
    }

    // A short breath, a pitched scoop and a faint overblown second harmonic.
    const whistle = (pitch: number, level: number, length: number, delay = 0) => {
      tone(pitch, level, length, { from: pitch * 0.93, attack: 14, delay })
      tone(pitch * 2.003, level * 0.15, length * 0.6, { attack: 9, delay })
      air(pitch * 3, pitch * 1.5, level * 0.36, length * 0.48, 8, delay)
    }
    const wood = (pitch: number, level: number, delay = 0) => {
      tone(pitch, level, 82, { wave: 'triangle', from: pitch * 1.35, to: pitch * 0.85, delay })
      tone(pitch * 2.72, level * 0.42, 35, { attack: 1, delay })
    }

    switch (sound) {
      case 'gust':
        air(480, 3200, 1.7, 420, 25)
        tone(hz, 0.8, 275, { from: hz / 2, to: hz * 2, attack: 70 })
        whistle(hz * 1.5, 0.51, 350, 102)
        break
      case 'tap':
        wood(hz, 0.9)
        wood(hz * 0.75, 0.48, 23)
        break
      case 'snap':
        wood(hz / 2, 0.86)
        air(4200, 900, 0.72, 85, 2)
        whistle(hz, 0.78, 245, 24)
        break
      case 'gate':
        whistle(hz, 0.64, 300)
        tone(hz * 1.25, 0.45, 255, { delay: 20, attack: 12 })
        tone(hz * 1.5, 0.5, 290, { delay: 42, attack: 15 })
        break
      case 'pop':
        tone(hz, 0.9, 112, { from: hz * 0.65, to: hz * 1.45, attack: 9 })
        tone(hz * 2, 0.17, 58, { to: hz * 2.9 })
        break
      case 'hit':
        tone(hz, 0.92, 125, { wave: 'triangle', from: hz * 1.7, to: hz * 0.48 })
        air(2300, 700, 0.6, 72, 2)
        break
      case 'whale':
        tone(hz, 0.87, 595, { from: hz / 2, to: hz * 1.5, attack: 72 })
        tone(hz * 2, 0.38, 535, { from: hz, to: hz * 3, attack: 72 })
        whistle(hz * 3, 0.41, 340, 154)
        break
      case 'break':
        tone(hz, 0.94, 400, { from: hz * 1.9, to: 43, wave: 'triangle' })
        air(2700, 180, 0.97, 380, 4)
        wood(hz * 2, 0.52, 45)
        wood(hz * 3, 0.39, 89)
        whistle(hz * 6, 0.31, 330, 125)
        break
      case 'win':
        ;[1, 1.25, 1.5, 2].forEach((ratio, i) => whistle(hz * ratio, 0.66, i === 3 ? 490 : 255, i * 82))
        tone(hz / 2, 0.56, 465, { attack: 18, delay: 246 })
        break
      case 'fail':
        tone(hz, 0.85, 315, { wave: 'triangle', to: hz * 0.84, attack: 12 })
        tone(hz * 0.75, 0.95, 465, { to: hz * 0.5, attack: 17, delay: 157 })
        break
      case 'blocked':
        wood(hz, 0.9)
        wood(hz * 0.87, 0.74, 71)
        break
      case 'wind':
        air(hz, 3600, 0.94, 470, 107)
        tone(hz, 0.25, 382, { from: hz / 2, to: hz * 1.5, attack: 108 })
        break
    }
  }
}
