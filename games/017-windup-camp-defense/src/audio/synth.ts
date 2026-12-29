// Peak levels are deliberately lower for sounds that repeat during a volley.
const cues = {
  tap: { hz: 620, ms: 55, gain: 0.12, gapMs: 45 },
  wind: { hz: 940, ms: 135, gain: 0.13, gapMs: 95 },
  snap: { hz: 460, ms: 130, gain: 0.16, gapMs: 65 },
  link: { hz: 700, ms: 190, gain: 0.15, gapMs: 90 },
  merge: { hz: 520, ms: 320, gain: 0.19, gapMs: 150 },
  fight: { hz: 300, ms: 260, gain: 0.2, gapMs: 240 },
  shot: { hz: 380, ms: 105, gain: 0.08, gapMs: 78 },
  whirr: { hz: 170, ms: 205, gain: 0.08, gapMs: 160 },
  zap: { hz: 830, ms: 115, gain: 0.08, gapMs: 95 },
  hit: { hz: 350, ms: 90, gain: 0.1, gapMs: 70 },
  crit: { hz: 580, ms: 175, gain: 0.14, gapMs: 108 },
  coin: { hz: 980, ms: 200, gain: 0.1, gapMs: 115 },
  hurt: { hz: 240, ms: 235, gain: 0.16, gapMs: 180 },
  win: { hz: 590, ms: 510, gain: 0.21, gapMs: 420 },
  fail: { hz: 360, ms: 455, gain: 0.18, gapMs: 400 },
  blocked: { hz: 210, ms: 140, gain: 0.12, gapMs: 110 },
  roll: { hz: 530, ms: 240, gain: 0.13, gapMs: 160 },
}

type Sound = keyof typeof cues
interface AudioEvent {
  timeMs: number
  sound: Sound
  freqHz: number
  combo: number
  gain: number
  muted: boolean
}

// Render each toy once. A whole gesture, including its delayed clicks, then
// costs one source per play and can be cancelled without any JS timers.
function renderCue(ctx: AudioContext, sound: Sound): AudioBuffer {
  const { hz, ms, gain } = cues[sound]
  const rate = 24000
  const buffer = ctx.createBuffer(1, (ms * rate) / 1000, rate)
  const samples = buffer.getChannelData(0)
  const rad = (2 * Math.PI) / rate

  // Fast, rounded attack and a quadratic release. The spring oscillates
  // around its falling pitch with progressively less travel.
  function tone(atMs: number, lengthMs: number, from: number, level: number, to = from, spring = 0) {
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
      air(0, 95, 0.28, 0.23)
      clack(0, hz, 0.65)
      clack(49, hz * 1.14, 0.8)
      clack(87, hz * 1.33, 1)
      tone(88, 47, 430, 0.55, 290)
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
      tone(0, 90, hz, 1, 142, 0.2)
      tone(10, 48, 475, 0.45, 750)
      air(0, 36, 0.85, 0.35)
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
  return buffer
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private output?: WaveShaperNode
  private userMuted = false
  private autoMuted = false
  private buffers = new Map<Sound, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  private lastPlayed = new Map<Sound, number>()
  private log: AudioEvent[] = []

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
        const output = ctx.createWaveShaper()
        // Unity below 0.5, with a soft knee for coincident volleys and rewards.
        output.curve = Float32Array.from({ length: 1025 }, (_, i) => {
          const x = i / 512 - 1
          if (Math.abs(x) <= 0.5) return x
          return Math.sign(x) * (0.5 + 0.26 * Math.tanh((Math.abs(x) - 0.5) / 0.26))
        })
        output.connect(ctx.destination)
        this.ctx = ctx
        this.output = output
      } catch {
        // Some embedded players disable Web Audio.
        return
      }
    }
    if (!this.isMuted() && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {})
    }
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return
    this.userMuted = muted
    this.syncMute()
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return
    this.autoMuted = muted
    this.syncMute()
  }

  private syncMute(): void {
    if (!this.ctx) return
    if (this.isMuted()) {
      // Suspending alone would replay the remaining samples on focus.
      for (const source of this.active) {
        source.disconnect()
        source.stop()
      }
      this.active.clear()
      this.lastPlayed.clear()
      void this.ctx.suspend().catch(() => {})
    } else {
      void this.ctx.resume().catch(() => {})
    }
  }

  play(sound: Sound, combo = 1): void {
    if (this.isMuted() || !this.ctx || !this.output || this.ctx.state === 'closed') return
    // A browser can withhold audio permission while resume() is pending.
    // Keep the unlock gesture, but never accumulate a backlog of combat sounds.
    if (this.ctx.state !== 'running' && this.active.size > 0) return
    const timeMs = performance.now()
    const { hz, gain, gapMs } = cues[sound]
    if (timeMs - (this.lastPlayed.get(sound) ?? -Infinity) < gapMs) return

    let buffer = this.buffers.get(sound)
    if (!buffer) {
      buffer = renderCue(this.ctx, sound)
      this.buffers.set(sound, buffer)
    }
    combo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 1
    let rate = 1
    switch (sound) {
      case 'hit':
      case 'crit':
      case 'coin':
      case 'link':
      case 'merge':
        rate = 2 ** (Math.min(combo - 1, 16) / 16)
        break
      case 'shot':
      case 'whirr':
      case 'zap':
      case 'roll':
        // Vary the mechanical sounds without consuming the simulation's RNG.
        rate += 0.035 * Math.sin(timeMs * 0.023)
        break
    }

    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    source.connect(this.output)
    source.onended = () => this.active.delete(source)
    source.start()
    this.active.add(source)
    this.lastPlayed.set(sound, timeMs)
    this.log.push({ timeMs, sound, freqHz: hz * rate, combo, gain, muted: false })
    if (this.log.length > 512) this.log.shift()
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
