export interface HapticEvent {
  timeMs: number
  kind: 'tap' | 'charge' | 'hit' | 'combo' | 'win' | 'fail'
  pattern: number[]
  supported: boolean
}

type Kind = HapticEvent['kind']

// Hits and combos share a cooldown. Input can interrupt combat, and
// victory or defeat can interrupt either without losing its second pulse.
const pulses: Record<Kind, { pattern: number[]; priority: number; gapMs: number }> = {
  hit: { pattern: [16], priority: 0, gapMs: 200 },
  combo: { pattern: [22], priority: 0, gapMs: 240 },
  tap: { pattern: [10], priority: 1, gapMs: 65 },
  charge: { pattern: [12, 24, 14], priority: 2, gapMs: 100 },
  win: { pattern: [25, 45, 55], priority: 3, gapMs: 180 },
  fail: { pattern: [40, 30, 40], priority: 3, gapMs: 180 },
}

function vibrate(pattern: number | number[]): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (navigator.userActivation?.hasBeenActive === false) return false
      if (window.top !== window && window.top?.location.origin !== location.origin) return false
      return navigator.vibrate(pattern)
    }
  } catch {
    // Embedded browsers may expose the API but disallow its use.
  }
  return false
}

export class HapticsController {
  private enabled = true
  private autoMuted = false
  private nextAt = 0
  private vibrating = false
  private priority = 0
  private log: HapticEvent[] = []

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return
    this.enabled = enabled
    if (!enabled) this.cancel()
  }

  isEnabled(): boolean {
    return this.enabled
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return
    this.autoMuted = muted
    if (muted) this.cancel()
  }

  private cancel(): void {
    this.nextAt = 0
    if (this.vibrating) vibrate(0)
    this.vibrating = false
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map((event) => ({ ...event, pattern: event.pattern.slice() }))
  }

  clearLog(): void {
    this.log = []
  }

  trigger(kind: Kind, pattern?: number[]): void {
    if (!this.enabled || this.autoMuted) return

    const timeMs = performance.now()
    const pulse = pulses[kind]
    if (timeMs < this.nextAt && pulse.priority <= this.priority) return

    const pat = (pattern ?? pulse.pattern).slice()
    const duration = pat.reduce((total, ms) => total + ms, 0)
    this.nextAt = timeMs + Math.max(duration, pulse.gapMs)
    this.priority = pulse.priority

    // Retain the intended pattern for playtest telemetry even on desktop.
    this.vibrating = vibrate(pat)
    this.log.push({ timeMs, kind, pattern: pat, supported: this.vibrating })
    if (this.log.length > 120) this.log.shift()
  }
}
