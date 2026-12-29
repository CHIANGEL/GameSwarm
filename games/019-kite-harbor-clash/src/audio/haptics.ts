// A hit from the automatic stream should never interrupt a player's gesture.
const feedback = {
  tap: { pattern: [10], gapMs: 80, priority: 1 },
  charge: { pattern: [12, 24, 14], gapMs: 200, priority: 2 },
  hit: { pattern: [16], gapMs: 240, priority: 0 },
  combo: { pattern: [22], gapMs: 200, priority: 2 },
  break: { pattern: [34, 24, 46], gapMs: 340, priority: 3 },
  win: { pattern: [25, 45, 55], gapMs: 500, priority: 4 },
  fail: { pattern: [40, 30, 40], gapMs: 500, priority: 4 },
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
    return navigator.vibrate(pattern)
  } catch {
    // Some embedded browsers expose the method but disallow calling it.
    return false
  }
}

export class HapticsController {
  private enabled = true
  private autoMuted = false
  private nextMs = 0
  private heavyMs = 0
  private quietUntil = 0
  private priority = 0
  private winPending = false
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
    this.winPending = false
    if (this.nextMs) vibrate(0)
    this.nextMs = this.heavyMs = this.quietUntil = 0
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map((entry) => ({ ...entry, pattern: entry.pattern.slice() }))
  }

  clearLog(): void {
    this.log.length = 0
  }

  // Flush only from the foreground game loop. No timer can fire over a
  // paused game, after changing stages or on returning from another tab.
  flushVictory(): void {
    if (this.winPending) this.trigger('win')
  }

  trigger(kind: HapticEvent['kind'], pattern?: number[]): void {
    if (!this.enabled || this.autoMuted) return
    const { pattern: defaults, priority, gapMs } = feedback[kind]
    const now = typeof performance === 'undefined' ? Date.now() : performance.now()
    if (now < this.nextMs && priority <= this.priority) return
    // The last hit may occupy the motor when the final tower falls.
    // Only a victory survives the protection window; no ordinary backlog.
    if (now < (priority >= feedback.break.priority ? this.heavyMs : this.quietUntil)) {
      if (kind === 'win') this.winPending = true
      return
    }
    if (kind === 'win') this.winPending = false

    const pulse = (pattern ?? defaults).slice()
    const length = pulse.reduce((sum, ms) => sum + ms, 0)
    this.priority = priority
    this.heavyMs = now + Math.max(55, length + 35)
    this.quietUntil = now + Math.max(90, length + 45)
    this.nextMs = Math.max(this.quietUntil, now + gapMs)
    const supported = vibrate(pulse)
    // Keep the intended waveform on desktop too. Cancellation isn't a game event.
    this.log.push({ timeMs: Math.round(now), kind, pattern: pulse, supported })
    if (this.log.length > 120) this.log.shift()
  }
}
