const patterns = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [16],
  combo: [22],
  win: [25, 45, 55],
  fail: [40, 30, 40],
}
type Kind = keyof typeof patterns
export interface HapticEvent {
  timeMs: number
  kind: Kind
  pattern: number[]
  supported: boolean
  accepted: boolean
}
export class HapticsController {
  enabled = true
  private blocked = false
  private last = -1000
  private log: HapticEvent[] = []
  getLog() {
    return this.log.slice()
  }
  stop() {
    try {
      if (this.last >= 0) navigator.vibrate?.(0)
    } catch {}
  }
  setBlocked(v: boolean) {
    this.blocked = v
    if (v) this.stop()
  }
  trigger(kind: Kind) {
    if (!this.enabled || this.blocked || document.hidden) return
    const timeMs = Math.round(performance.now())
    if ((kind === 'hit' || kind === 'combo') && timeMs - this.last < 480) return
    if (kind === 'charge' && timeMs - this.last < 70) return
    if (kind === 'tap' && timeMs - this.last < 110) return
    const pattern = patterns[kind],
      supported = typeof navigator.vibrate === 'function'
    let accepted = false
    try {
      if (supported) accepted = navigator.vibrate(pattern)
    } catch {}
    this.last = timeMs
    this.log.push({ timeMs, kind, pattern, supported, accepted })
    if (this.log.length > 300) this.log.shift()
  }
}
