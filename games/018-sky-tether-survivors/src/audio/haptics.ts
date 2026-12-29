// Pattern, minimum repeat interval (ms), priority. Only the strongest pending
// accent survives a collision. Boss defeat supersedes damage, which outranks a rank-up.
const cues = {
  tap: [[10], 150, 0],
  charge: [[12, 24, 14], 230, 2],
  hit: [[16], 240, 0],
  combo: [[22], 290, 1],
  burst: [[9, 19, 12], 320, 1],
  shatter: [[18, 22, 28], 290, 3],
  boss: [[32, 28, 18, 32, 54], 620, 6],
  win: [[25, 45, 55], 420, 2],
  fail: [[40, 30, 40], 350, 5],
} as const
type Kind = keyof typeof cues
export interface HapticEvent {
  timeMs: number
  kind: Kind
  pattern: number[]
  supported: boolean
  accepted: boolean
}
export class HapticsController {
  private on = true
  private blocked = false
  private last: Partial<Record<Kind, number>> = {}
  private next = 0
  private pending?: Kind
  private timer?: number
  private vibrating = false
  private log: HapticEvent[] = []

  get enabled() {
    return this.on
  }
  set enabled(v: boolean) {
    this.on = v
    if (!v) this.stop()
  }
  getLog() {
    return this.log.slice()
  }
  stop() {
    window.clearTimeout(this.timer)
    this.timer = this.pending = undefined
    if (this.vibrating) {
      try {
        navigator.vibrate?.(0)
      } catch {}
      this.vibrating = false
    }
    this.next = 0
    this.last = {}
  }
  setBlocked(v: boolean) {
    this.blocked = v
    if (v) this.stop()
  }
  trigger(kind: Kind) {
    if (!this.on || this.blocked || document.hidden || !document.hasFocus()) return
    const now = performance.now()
    const [, repeat, priority] = cues[kind]
    if (now - (this.last[kind] ?? -Infinity) < repeat) return
    if (this.pending && cues[this.pending][2] >= priority) return
    if (now < this.next) {
      if (priority < 2) return
      this.pending = kind
      this.timer ??= window.setTimeout(
        () => {
          const cue = this.pending
          this.timer = this.pending = undefined
          // A stalled tab must not replay an old hit on waking.
          if (cue && performance.now() < this.next + 90) this.trigger(cue)
        },
        Math.ceil(this.next - now),
      )
      return
    }
    window.clearTimeout(this.timer)
    this.timer = this.pending = undefined
    const pattern = [...cues[kind][0]]
    const supported = typeof navigator.vibrate === 'function'
    let accepted = false
    try {
      if (supported) accepted = navigator.vibrate(pattern)
    } catch {}
    this.vibrating = accepted
    this.last[kind] = now
    const duration = pattern.reduce<number>((total, ms) => total + ms, 0)
    this.next = now + Math.max(priority < 2 ? 145 : 185, duration + 35)
    this.log.push({ timeMs: Math.round(now), kind, pattern, supported, accepted })
    if (this.log.length > 300) this.log.shift()
  }
}
