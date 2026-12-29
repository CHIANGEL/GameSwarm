// A hit from the automatic stream should never interrupt a player's gesture.
const feedback = {
  tap: { pattern: [10], gapMs: 80, priority: 1 },
  charge: { pattern: [12, 24, 14], gapMs: 200, priority: 2 },
  hit: { pattern: [16], gapMs: 240, priority: 0 },
  combo: { pattern: [22], gapMs: 200, priority: 2 },
  win: { pattern: [25, 45, 55], gapMs: 500, priority: 3 },
  fail: { pattern: [40, 30, 40], gapMs: 500, priority: 3 },
}

export interface HapticEvent {
  timeMs: number
  kind: keyof typeof feedback
  pattern: number[]
  supported: boolean
}

function vibrate(pattern: number | number[]): boolean {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false
    navigator.vibrate(pattern)
    return true
  } catch {
    // Some embedded browsers expose the method but disallow calling it.
    return false
  }
}

export class HapticsController {
  private enabled = true
  private autoMuted = false
  private nextMs = 0
  private priority = 0
  private readonly log: HapticEvent[] = []

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return
    this.enabled = enabled
    if (!enabled) this.stop()
  }

  isEnabled(): boolean {
    return this.enabled
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return
    this.autoMuted = muted
    if (muted) this.stop()
  }

  private stop(): void {
    this.nextMs = 0
    if (this.log.length) vibrate(0)
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map((entry) => ({ ...entry, pattern: entry.pattern.slice() }))
  }

  clearLog(): void {
    this.log.length = 0
  }

  trigger(kind: HapticEvent['kind'], pattern?: number[]): void {
    if (!this.enabled || this.autoMuted) return
    const { pattern: defaults, priority, gapMs } = feedback[kind]
    const now = typeof performance === 'undefined' ? Date.now() : performance.now()
    if (now < this.nextMs && priority <= this.priority) return
    const previous = this.log.at(-1)
    if (priority < 3 && previous && now - previous.timeMs < previous.pattern.reduce((a, b) => a + b, 0))
      return

    const pulse = (pattern ?? defaults).slice()
    this.priority = priority
    this.nextMs =
      now +
      Math.max(
        gapMs,
        pulse.reduce((sum, ms) => sum + ms, 0),
      )
    const supported = vibrate(pulse)
    // Keep the intended waveform on desktop too. Cancellation isn't a game event.
    this.log.push({ timeMs: Math.round(now), kind, pattern: pulse, supported })
    if (this.log.length > 120) this.log.shift()
  }
}
