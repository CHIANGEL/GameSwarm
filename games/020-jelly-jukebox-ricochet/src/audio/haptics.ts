const patterns = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [16],
  combo: [22],
  armor: [17, 17, 8],
  burst: [11, 24, 20],
  boss: [29, 36, 32],
  refresh: [9, 25, 13, 25, 21],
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
  armor: 205,
  burst: 245,
  boss: 330,
  refresh: 320,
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
  private streak = 0
  private readonly log: HapticEvent[] = []

  private stop() {
    // Even a zero-length cancellation requires user activation in Chromium.
    if (this.started) vibrate(0)
    this.started = false
    this.streak = 0
  }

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
    if (typeof document !== 'undefined' && (document.hidden || !document.hasFocus())) return
    if (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === false) return
    const timeMs = performance.now()
    const last = this.log.at(-1)
    const result = kind === 'win' || kind === 'fail'
    if (last) {
      const elapsed = timeMs - last.timeMs
      const wasResult = last.kind === 'win' || last.kind === 'fail'
      // Rare milestones can replace a routine pulse even in the same physics tick.
      const milestone = kind === 'boss' || kind === 'refresh'
      const wasMilestone = last.kind === 'boss' || last.kind === 'refresh'
      const accent =
        (last.kind === 'tap' && kind === 'charge') ||
        (last.kind === 'hit' && kind === 'combo') ||
        ((last.kind === 'hit' || last.kind === 'combo') && (kind === 'armor' || kind === 'burst')) ||
        (last.kind === 'armor' && kind === 'burst')
      let gap = gapMs[last.kind]
      if (!wasResult && (result || (milestone && !wasMilestone))) gap = 0
      else if (accent) gap = 65
      // Ease off after a sustained volley, including alternating hits and accents.
      if (gap && this.streak >= 5) gap += 85
      if (elapsed < gap) return
      if (elapsed > 500) this.streak = 0
    }

    this.streak = result ? 0 : this.streak + 1
    const pattern = kind === 'combo' && this.streak % 3 === 0 ? [8, 26, 11] : [...patterns[kind]]
    const feedback = vibrate(pattern)
    if (feedback.accepted) this.started = true
    this.log.push({ timeMs, kind, pattern, ...feedback })
    if (this.log.length > 256) this.log.shift()
  }
}
