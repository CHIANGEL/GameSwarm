import { effects, renderEffect, type Cue } from './effects'

const capacity = 16
interface Entry {
  timeMs: number
  sound: Cue
  freqHz: number
  combo: number
  gain: number
  muted: boolean
  pitch: number
  pitchStep: number
  concurrent: number
  masterPeak: number
}
interface Slot {
  volume: GainNode
  source?: AudioBufferSourceNode
  entry?: Entry
  end: number
}

export class ProceduralAudio {
  private ctx?: AudioContext
  private bus?: GainNode
  private analyser?: AnalyserNode
  private samples = new Float32Array(4096)
  private lastRead = 0
  private reads = 0
  private measuredSamples = 0
  private peak = 0
  private currentPeak = 0
  private frame?: number
  private maxVoices = 0
  private dropped = 0
  private stolen = 0
  private pool: Slot[] = []
  private buffers: Partial<Record<Cue, AudioBuffer>> = {}
  private log: Entry[] = []
  private last: Partial<Record<Cue, number>> = {}
  private chain: Partial<Record<Cue, number>> = {}
  private blocked = false
  private off = false

  get muted() {
    return this.off
  }
  set muted(v: boolean) {
    if (this.off === v) return
    this.off = v
    this.sync()
  }
  get state() {
    return this.ctx?.state ?? 'locked'
  }
  get silent() {
    return this.blocked || this.off || document.hidden || !document.hasFocus()
  }
  getLog() {
    this.measure()
    return this.log.map((entry) => ({ ...entry }))
  }
  metrics() {
    this.measure()
    return {
      state: this.state,
      muted: this.silent,
      poolSize: capacity,
      activeVoices: this.active(),
      maxVoices: this.maxVoices,
      dropped: this.dropped,
      stolen: this.stolen,
      masterPeak: this.peak,
      currentPeak: this.currentPeak,
      meter: 'post-limiter',
      meterReads: this.reads,
      measuredSamples: this.measuredSamples,
      meterActive: this.frame !== undefined,
      sampleRate: this.ctx?.sampleRate ?? 0,
    }
  }
  unlock() {
    if (this.silent) return
    try {
      if (!this.ctx) {
        const c = new AudioContext()
        const bus = c.createGain()
        // Memoryless soft knee with a bounded transfer at both endpoints.
        // No oversampling filter overshoot or look-ahead tail after suspension.
        const limiter = c.createWaveShaper()
        const curve = new Float32Array(4097)
        for (let i = 0; i < curve.length; i++) curve[i] = 0.89 * Math.tanh(2.3 * (i / 2048 - 1))
        limiter.curve = curve
        limiter.oversample = 'none'
        const analyser = c.createAnalyser()
        analyser.fftSize = this.samples.length
        bus.connect(limiter).connect(analyser).connect(c.destination)
        this.pool = Array.from({ length: capacity }, () => {
          const volume = c.createGain()
          volume.connect(bus)
          return { volume, end: 0 }
        })
        this.ctx = c
        this.bus = bus
        this.analyser = analyser
        c.addEventListener('statechange', () => {
          if (c.state !== 'running') return
          // A previous resume can resolve after blur has already suspended the
          // context. The bus is silent and sources stopped, so also stop its clock.
          if (this.silent) {
            void c.suspend().catch(() => {})
            return
          }
          if (this.active() && this.frame === undefined) {
            this.frame = requestAnimationFrame(this.tick)
          }
        })
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* Browsers may disallow sound in embedded views. */
    }
  }
  setBlocked(v: boolean) {
    this.blocked = v
    this.sync()
  }
  private sync() {
    const c = this.ctx
    if (!c || !this.bus) return
    if (!this.silent) {
      // Always queue resume after a rapid suspend, even if state still says running.
      if (!this.bus.gain.value) {
        this.bus.gain.value = 1
        void c.resume().catch(() => {})
      }
      return
    }
    if (this.frame !== undefined) cancelAnimationFrame(this.frame)
    this.frame = undefined
    this.currentPeak = 0
    this.last = {}
    this.chain = {}
    if (!this.bus.gain.value) return
    this.bus.gain.value = 0
    for (const slot of this.pool) this.release(slot)
    void c.suspend().catch(() => {})
  }

  private active() {
    let count = 0
    for (const slot of this.pool) if (slot.source) count++
    return count
  }
  private release(slot: Slot) {
    const src = slot.source
    if (!src) return
    src.onended = null
    src.stop()
    src.disconnect()
    slot.source = slot.entry = undefined
  }
  private acquire(priority: number, now: number) {
    let victim: Slot | undefined
    for (const slot of this.pool) {
      if (!slot.entry) return slot
      if (slot.end <= now) {
        this.release(slot)
        return slot
      }
      const rank = effects[slot.entry.sound][4]
      // Protect fresh attacks. An overloaded swarm can only replace a quieter
      // tail or a lower priority effect (never a shield crack with a pellet).
      if (rank > priority || (rank === priority && slot.end - now > 0.035)) continue
      if (!victim || slot.end < victim.end) victim = slot
    }
    if (victim) {
      this.release(victim)
      this.stolen++
    }
    return victim
  }

  play(sound: Cue, combo = 0) {
    const c = this.ctx
    if (!c || this.silent || !this.bus?.gain.value) return
    const timeMs = performance.now()
    if (sound === 'start') {
      this.last = {}
      this.chain = {}
    }
    const elapsed = timeMs - (this.last[sound] ?? -Infinity)
    const dense = sound === 'star' || sound === 'pop' || sound === 'impact'
    if (!dense && elapsed < (sound === 'shot' ? 20 : 36)) return
    const [base, , , level, priority] = effects[sound]
    // Close the previous measurement window before assigning the next attack.
    if (c.currentTime > this.lastRead) this.measure()
    const slot = this.acquire(priority, c.currentTime)
    if (!slot) {
      this.dropped++
      return
    }
    const buffer = (this.buffers[sound] ??= renderEffect(c, sound))
    const run = elapsed > (sound === 'star' ? 480 : 260) ? 0 : (this.chain[sound] ?? 0) + 1
    this.last[sound] = timeMs
    this.chain[sound] = run
    // Pickups have their own staircase: many stars may arrive on a single kill.
    // After one octave recycle the upper rungs to avoid a shrill runaway.
    const steps = sound === 'star' ? run : sound === 'pop' ? Math.max(0, combo) : 0
    const pitchStep =
      sound === 'shot' ? run % 5 : sound === 'impact' ? run % 8 : steps <= 12 ? steps : 7 + ((steps - 13) % 7)
    const spread = dense || sound === 'shot' ? 0.016 : 0
    const pitch = 2 ** (pitchStep / 12) * (spread ? 1 + (2 * Math.random() - 1) * spread : 1)
    const concurrent = this.active() + 1
    const gain =
      (level * (spread ? 0.91 + Math.random() * 0.18 : 1)) / Math.sqrt(1 + 0.085 * (concurrent - 1))
    const source = c.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = pitch
    slot.volume.gain.value = gain
    source.connect(slot.volume)
    const entry: Entry = {
      timeMs: Math.round(timeMs),
      sound,
      combo,
      gain,
      muted: false,
      pitch,
      pitchStep,
      freqHz: Math.round(base * pitch),
      concurrent,
      masterPeak: 0,
    }
    slot.entry = entry
    slot.source = source
    const now = c.currentTime
    slot.end = now + buffer.duration / pitch
    source.onended = () => {
      if (slot.source !== source) return
      this.measure()
      source.disconnect()
      slot.source = slot.entry = undefined
      if (!this.active()) {
        if (this.frame !== undefined) cancelAnimationFrame(this.frame)
        this.frame = undefined
        this.currentPeak = 0
      }
    }
    source.start(now)
    this.log.push(entry)
    if (this.log.length > 512) this.log.shift()
    this.maxVoices = Math.max(this.maxVoices, concurrent)
    if (this.frame === undefined) {
      this.lastRead = now
      this.frame = requestAnimationFrame(this.tick)
    }
  }

  private tick = () => {
    this.frame = undefined
    if (this.silent) {
      this.sync()
      return
    }
    this.measure()
    if (this.active() && this.state === 'running') this.frame = requestAnimationFrame(this.tick)
  }

  // Read only new PCM. Each live entry holds the measured mix peak during
  // its playback, not the gain setting or a prediction of individual loudness.
  private measure() {
    const c = this.ctx
    if (!c || !this.analyser || this.silent || c.state !== 'running' || !this.active()) return
    const now = c.currentTime
    const count = Math.min(this.samples.length, Math.round((now - this.lastRead) * c.sampleRate))
    if (count <= 0) return
    this.lastRead = now
    this.analyser.getFloatTimeDomainData(this.samples)
    let peak = 0
    for (let i = this.samples.length - count; i < this.samples.length; i++) {
      peak = Math.max(peak, Math.abs(this.samples[i]))
    }
    this.reads++
    this.measuredSamples += count
    this.currentPeak = peak
    this.peak = Math.max(this.peak, peak)
    for (const slot of this.pool) {
      if (slot.entry) slot.entry.masterPeak = Math.max(slot.entry.masterPeak, peak)
    }
  }
}
