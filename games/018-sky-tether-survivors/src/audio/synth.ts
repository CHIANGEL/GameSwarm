import type { Effect } from '../core/types'
type Voice = Effect | 'tap'
interface Entry {
  timeMs: number
  sound: Voice
  freqHz: number
  combo: number
  gain: number
  muted: boolean
}
// Start frequency, end ratio, duration, peak amplitude. Short envelopes keep
// rapid pops distinct. The shared compressor catches bursts on evolution.
const timbres: Record<Voice, number[]> = {
  tap: [490, 1.35, 0.07, 0.09],
  start: [360, 2, 0.18, 0.11],
  shot: [490, 0.32, 0.09, 0.024],
  pop: [285, 1.85, 0.105, 0.097],
  star: [710, 1.05, 0.15, 0.054],
  hook: [440, 2, 0.26, 0.125],
  dash: [760, 0.23, 0.39, 0.11],
  hit: [180, 0.26, 0.28, 0.14],
  rank: [587, 1, 0.32, 0.12],
  pick: [622, 1.5, 0.18, 0.11],
  evolve: [493, 1.12, 0.52, 0.13],
  pulse: [244, 0.42, 0.26, 0.08],
  warning: [225, 1.2, 0.14, 0.067],
  boss: [150, 0.57, 0.55, 0.145],
  won: [523, 1, 0.42, 0.14],
  lost: [330, 0.75, 0.42, 0.12],
  cache: [660, 1.83, 0.31, 0.08],
}
export class ProceduralAudio {
  private ctx?: AudioContext
  private bus?: GainNode
  private noise?: AudioBuffer
  private voices = new Set<AudioScheduledSourceNode>()
  private log: Entry[] = []
  private last: Partial<Record<Voice, number>> = {}
  private blocked = false
  muted = false
  getLog() {
    return this.log.slice()
  }
  get state() {
    return this.ctx?.state ?? 'locked'
  }
  get silent() {
    return this.blocked || this.muted || document.hidden
  }
  unlock() {
    if (this.silent) return
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext())
        const limiter = c.createDynamicsCompressor()
        limiter.threshold.value = -14
        limiter.ratio.value = 12
        this.bus = c.createGain()
        this.bus.connect(limiter).connect(c.destination)
        this.noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* Browsers may disallow sound in embedded views. */
    }
  }
  setBlocked(v: boolean) {
    this.blocked = v
    const c = this.ctx
    if (!c || !this.bus) return
    this.bus.gain.value = this.silent ? 0 : 1
    if (this.silent) {
      for (const voice of this.voices) {
        voice.disconnect()
        voice.stop()
      }
      this.voices.clear()
      void c.suspend().catch(() => {})
    } else void c.resume().catch(() => {})
  }
  play(sound: Voice, combo = 0) {
    const c = this.ctx
    if (!c || this.silent || !this.bus) return
    const timeMs = Math.round(performance.now())
    const spacing = sound === 'star' ? 93 : sound === 'pop' ? 64 : sound === 'shot' ? 300 : 36
    if (timeMs - (this.last[sound] ?? -1000) < spacing) return
    this.last[sound] = timeMs
    const [base, bend, duration, gain] = timbres[sound]
    // Preserve the initial rise. For sustained streaks cycle within a bounded
    // range and shorten the pop tail so dense groups still sound distinct.
    const streak = combo > 14
    const accent = streak ? 12 + ((combo - 15) % 7) : combo
    const pitch = sound === 'star' || sound === 'pop' ? accent : 0
    const freqHz = base * 2 ** (pitch / 21)
    const ratios =
      sound === 'won' || sound === 'evolve'
        ? [1, 1.25, 1.5, 2]
        : sound === 'rank'
          ? [1, 1.25, 1.5]
          : sound === 'lost'
            ? [1, 0.8, 0.6]
            : sound === 'hook' || sound === 'pick'
              ? [1, 1.5]
              : [1]
    ratios.forEach((ratio, i) => {
      const t = c.currentTime + i * 0.076,
        f = ratio * freqHz
      const voice = c.createOscillator()
      voice.type = ['dash', 'hit', 'boss', 'shot', 'lost'].includes(sound) ? 'triangle' : 'sine'
      voice.frequency.setValueAtTime(f, t)
      voice.frequency.exponentialRampToValueAtTime(f * bend, t + duration * 0.76)
      this.envelope(voice, voice, t, streak && sound === 'pop' ? duration * 0.84 : duration, gain)
      this.log.push({ timeMs: timeMs + 76 * i, sound, freqHz: Math.round(f), combo, gain, muted: false })
    })
    if (sound === 'dash' || sound === 'hit' || sound === 'evolve') {
      const airy = c.createBufferSource(),
        filter = c.createBiquadFilter()
      airy.buffer = this.noise!
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(2800, c.currentTime)
      filter.frequency.exponentialRampToValueAtTime(290, c.currentTime + 0.37)
      airy.connect(filter)
      this.envelope(airy, filter, c.currentTime, 0.4, 0.17)
    }
    if (this.log.length > 500) this.log.splice(0, this.log.length - 500)
  }
  private envelope(
    src: AudioScheduledSourceNode,
    output: AudioNode,
    t: number,
    duration: number,
    peak: number,
  ) {
    const volume = this.ctx!.createGain()
    volume.gain.setValueAtTime(0.0001, t)
    volume.gain.linearRampToValueAtTime(peak, t + 0.009)
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    output.connect(volume).connect(this.bus!)
    this.voices.add(src)
    src.onended = () => {
      this.voices.delete(src)
      src.disconnect()
      volume.disconnect()
    }
    src.start(t)
    src.stop(t + duration + 0.01)
  }
}
