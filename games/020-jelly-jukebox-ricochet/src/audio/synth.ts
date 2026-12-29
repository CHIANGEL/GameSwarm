import type { AudioLogEntry } from '../debug/debugBridge'

const cooldownMs = {
  tap: 55,
  charge: 145,
  fire: 95,
  hit: 52,
  break: 77,
  star: 90,
  refresh: 320,
  note: 110,
  bolt: 165,
  armor: 98,
  boss: 110,
  win: 550,
  fail: 480,
}

export type Sound = keyof typeof cooldownMs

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
function layers(sound: Sound, combo: number): Tone[] {
  // Climb two octaves, then repeat in the upper register without getting shrill.
  const step = combo <= 10 ? combo : 6 + ((combo - 11) % 5)
  const pitch = key(step)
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
    case 'hit':
      return [
        { hz: pitch, gain: 0.122 - step * 0.003, ms: 109, from: 1.23, glide: 16 },
        { hz: pitch * 2.01, gain: 0.024, ms: 48, triangle: true },
        ...(combo >= 5 ? [{ hz: pitch / 2, gain: 0.042, ms: 126 }] : []),
      ]
    case 'break':
      return [
        { hz: pitch, gain: 0.143, ms: 158, from: 1.48, triangle: true },
        { hz: 137, gain: 0.096, ms: 99, from: 2.4 },
        { hz: key(step + 2), gain: 0.062, ms: 114, delay: 28, from: 0.8 },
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
        { hz: 494, gain: 0.107, ms: 112, from: 1.12, triangle: true },
        { hz: 1371, gain: 0.058, ms: 177 },
        { hz: 2118, gain: 0.029, ms: 89, delay: 14 },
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

// Memoryless soft saturation keeps overlapping transients below 0.8 full scale.
// No delay/reverb buffer can leak a tail after a pause.
function outputBus(ctx: AudioContext): WaveShaperNode {
  const bus = ctx.createWaveShaper()
  bus.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.8 * Math.tanh((i / 512 - 1) / 0.8))
  bus.connect(ctx.destination)
  return bus
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private bus?: WaveShaperNode
  private userMuted = false
  private autoMuted = false
  private readonly active = new Map<OscillatorNode, GainNode>()
  private readonly nextAllowed = new Map<Sound, number>()
  private readonly log: Required<AudioLogEntry>[] = []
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
        const ctx = new AudioCtx()
        this.bus = outputBus(ctx)
        this.ctx = ctx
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
    this.waking = this.pending = undefined
    this.nextAllowed.clear()
    // Disconnect first, including all future starts. Suspending alone freezes them.
    for (const [osc, envelope] of this.active) {
      envelope.disconnect()
      osc.disconnect()
      osc.onended = null
      osc.stop()
    }
    this.active.clear()
    void this.ctx.suspend().catch(() => {})
  }

  getLog(): ReadonlyArray<Required<AudioLogEntry>> {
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
    const tones = layers(sound, combo)
    // A dense volley must leave room for a refill followed by a result.
    const limit = sound === 'win' || sound === 'fail' ? 30 : sound === 'refresh' ? 24 : 20
    if (this.active.size + tones.length > limit) return

    const now = ctx.currentTime
    for (const tone of tones) this.schedule(ctx, this.bus, now, tone)
    this.nextAllowed.set(sound, timeMs + cooldownMs[sound])
    // Give accented collisions space before the next ordinary rebound.
    if (sound === 'break' || sound === 'boss' || sound === 'armor') {
      this.nextAllowed.set('hit', timeMs + cooldownMs.hit)
    }
    this.log.push({ timeMs, sound, freqHz: tones[0].hz, gain: tones[0].gain, combo, muted: this.isMuted() })
    if (this.log.length > 512) this.log.shift()
  }

  private schedule(ctx: AudioContext, bus: AudioNode, now: number, tone: Tone): void {
    const osc = ctx.createOscillator()
    const envelope = ctx.createGain()
    const start = now + (tone.delay ?? 0) / 1000
    const end = start + tone.ms / 1000
    osc.type = tone.triangle ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(tone.hz * (tone.from ?? 1), start)
    if (tone.from) osc.frequency.exponentialRampToValueAtTime(tone.hz, start + (tone.glide ?? 22) / 1000)
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(tone.gain, start + (tone.attack ?? 4) / 1000)
    envelope.gain.exponentialRampToValueAtTime(tone.gain * 0.008, end - 0.006)
    envelope.gain.linearRampToValueAtTime(0, end)
    osc.connect(envelope)
    envelope.connect(bus)
    this.active.set(osc, envelope)
    osc.onended = () => {
      this.active.delete(osc)
      osc.disconnect()
      envelope.disconnect()
    }
    osc.start(start)
    osc.stop(end)
  }
}
