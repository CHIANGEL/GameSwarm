const patterns = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [16],
  combo: [22],
  win: [25, 45, 55],
  fail: [40, 30, 40],
}

export type HapticKind = keyof typeof patterns

export interface HapticEvent {
  timeMs: number
  kind: HapticKind
  pattern: number[]
  supported: boolean
  /** The API accepted the request. Hardware feedback cannot be detected. */
  accepted: boolean
}

// Leave quiet space after every pattern, even across different kinds of impact.
const gapMs: Record<HapticKind, number> = {
  tap: 80,
  charge: 175,
  hit: 135,
  combo: 190,
  win: 420,
  fail: 420,
}

function vibrate(pattern: number | number[]) {
  let supported = false
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      supported = true
      return { supported, accepted: navigator.vibrate(pattern) === true }
    }
  } catch {
    // A browser can expose vibration but deny it in an embedded frame.
  }
  return { supported, accepted: false }
}

export class HapticsController {
  private enabled = true
  private paused = false
  private started = false

  private stop() {
    // Even a zero-length cancellation requires user activation in Chromium.
    if (this.started) vibrate(0)
    this.started = false
  }
  private readonly log: HapticEvent[] = []

  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return
    this.enabled = enabled
    if (!enabled) this.stop()
  }

  isEnabled(): boolean {
    return this.enabled
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return
    this.paused = paused
    if (paused) this.stop()
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map((entry) => ({ ...entry, pattern: [...entry.pattern] }))
  }

  trigger(kind: HapticKind): void {
    if (!this.enabled || this.paused) return
    if (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === false) return
    const timeMs = performance.now()
    const last = this.log.at(-1)
    if (last) {
      // A result can replace a collision immediately. Protect the full double pulse.
      const result = kind === 'win' || kind === 'fail'
      const wasResult = last.kind === 'win' || last.kind === 'fail'
      const accent = (last.kind === 'hit' && kind === 'combo') || (last.kind === 'tap' && kind === 'charge')
      const gap = result && !wasResult ? 0 : accent ? 50 : gapMs[last.kind]
      if (timeMs - last.timeMs < gap) return
    }

    const pattern = [...patterns[kind]]
    const result = vibrate(pattern)
    if (result.accepted) this.started = true
    this.log.push({ timeMs, kind, pattern, ...result })
    if (this.log.length > 256) this.log.shift()
  }
}
