const pulses = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [16],
  roll: [7],
  gate: [14, 18, 21],
  egg: [18, 16, 24],
  rush: [11, 17, 16],
  combo: [22],
  grow: [24, 26, 32],
  win: [25, 45, 55],
  fail: [40, 30, 40],
}
export interface HapticEvent {
  timeMs: number
  kind: keyof typeof pulses
  pattern: number[]
  supported: boolean
}
export class HapticsController {
  enabled = true
  paused = false
  private log: HapticEvent[] = []
  private next = 0
  private lastTap = -200
  getLog() {
    return this.log.slice()
  }
  cancel() {
    try {
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(0)
    } catch {
      /* restricted embed */
    }
  }
  trigger(kind: HapticEvent['kind']) {
    if (!this.enabled || this.paused || document.hidden) return false
    const timeMs = Math.round(performance.now())
    if (kind === 'tap' && timeMs - this.lastTap < 145) return false
    if (timeMs < this.next && !['grow', 'fail', 'win'].includes(kind)) return false
    if (kind === 'tap') this.lastTap = timeMs
    this.next =
      timeMs +
      (kind === 'tap'
        ? 55
        : kind === 'charge'
          ? 165
          : kind === 'roll'
            ? 105
            : kind === 'grow' || kind === 'win'
              ? 190
              : 135)
    const pattern = pulses[kind]
    let supported = false
    try {
      supported = navigator.vibrate?.(pattern) === true
    } catch {
      /* hardware is optional */
    }
    this.log.push({ timeMs, kind, pattern, supported })
    if (this.log.length > 320) this.log.shift()
    return true
  }
}
