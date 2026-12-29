import { GUN, HALF, LINE, makeLevel, isObjective } from './levels'
import { advance, launch, reflect, sweep, snap } from './physics'
import type { Ball, Brick, CoreState, Effect, Impact, Peg, Point } from './types'

const HZ = 120,
  STEP = 1 / HZ,
  SPEED = 1140
// Run the existing 120 Hz physics clock faster without changing contacts or launch spacing.
export const PLAYBACK = 1.25
export const GOLD_THRESHOLD = 16
export const remaining = (s: CoreState) => s.bricks.filter((k) => k.hp && isObjective(s, k))
export const turnsLeft = (s: CoreState) =>
  s.shots
    ? s.shots - s.moves
    : Math.max(
        0,
        Math.ceil((LINE - HALF - Math.max(0, ...s.bricks.filter((b) => b.hp).map((b) => b.y))) / s.drop),
      )

export class GameSimulation {
  state: CoreState
  private accumulator = 0
  private ticks = 0
  private angle = 0
  private gap = 0
  private launched = 0
  private notify?: (event: Impact) => void

  constructor(level = 1, endless = false, score = 0, notify?: (event: Impact) => void) {
    this.state = makeLevel(level, endless, score)
    this.notify = notify
  }

  fire(angle: number) {
    const s = this.state
    if (s.status !== 'playing' || s.firing || !Number.isFinite(angle)) return false
    this.angle = snap(s, angle)
    this.accumulator = this.ticks = this.launched = 0
    this.gap = Math.max(5, 10 - Math.floor(s.ammo / 6))
    s.pending = s.ammo
    s.firing = true
    s.moves++
    s.combo = s.charge = s.flyingSec = 0
    s.damage = s.speed = 1
    this.emit('fire', GUN)
    this.spawn()
    return true
  }

  tick(dt: number) {
    const s = this.state
    if (s.status !== 'playing') return
    dt = Math.min(0.05, Math.max(0, dt))
    s.elapsedSec += dt
    if (!s.firing) return
    this.accumulator += dt * HZ * PLAYBACK
    while (this.accumulator >= 1 - 1e-9 && s.firing) {
      this.accumulator--
      // Change gears at a fixed clock boundary, independent of render cadence.
      s.speed = this.ticks >= HZ * 4 ? 3 : this.ticks >= HZ * 2.5 ? 2 : 1
      for (let i = 0; i < s.speed && s.firing; i++) this.step()
    }
  }

  private spawn() {
    const ball = { ...launch(this.angle), id: this.launched++, life: 0, next: null }
    this.state.balls.push(ball)
    if (ball.id) this.emit('launch', ball)
    this.state.pending--
  }

  private step() {
    const s = this.state
    if (s.pending && this.ticks === this.launched * this.gap) this.spawn()
    s.flyingSec = ++this.ticks * STEP
    let live = 0
    for (const b of s.balls) {
      if (++b.life < HZ * 5.5 && this.travel(b)) s.balls[live++] = b
      if (s.status !== 'playing') return
    }
    s.balls.length = live
    if (!live && !s.pending) this.settle()
  }

  private travel(b: Ball) {
    const s = this.state
    let distance = SPEED * STEP
    for (let bounce = 0; distance > 1e-8 && bounce < 8; bounce++) {
      // Destruction only removes colliders. Recast a ray if its cached target
      // disappeared. Restoring pegs explicitly invalidates every ray.
      if (!b.next || b.next.brick?.hp === 0 || b.next.peg?.active === false) b.next = sweep(s, b)
      const c = b.next
      const d = Math.min(distance, c.d)
      advance(b, d)
      distance -= d
      c.d -= d
      if (c.d > 0) break
      b.next = null
      if (c.exit) return false
      if (c.peg) {
        this.collect(c.peg)
        if (c.peg.kind === 'note') continue
      } else if (c.brick) this.damage(c.brick, false, c.ny)
      else this.emit('bounce', b)
      if (!s.firing) return false
      reflect(b, c)
    }
    return true
  }

  private collect(p: Peg) {
    const s = this.state
    p.active = false
    s.score += 75
    this.emit(p.kind, p, p.id)
    if (p.kind === 'note') {
      s.ammo = Math.min(60, s.ammo + 3)
      return
    }
    s.damage = Math.max(2, s.damage)
    if (p.kind === 'refresh') {
      s.locked = false
      s.refreshes++
      for (const pin of s.pegs) if (pin.kind === 'star' || pin.kind === 'bolt') pin.active = true
      for (const ball of s.balls) ball.next = null
    }
    if (p.kind === 'bolt') {
      s.bolts++
      const row = Math.max(...s.bricks.filter((k) => k.hp).map((k) => k.y))
      for (const k of s.bricks)
        if (k.y === row && k.hp && s.firing && !isObjective(s, k)) this.damage(k, true)
    }
  }

  private damage(k: Brick, bolt = false, ny = 0) {
    const s = this.state
    if (
      (isObjective(s, k) && s.locked) ||
      (k.plate && (bolt || ny > 0.55)) ||
      (k.kind === 'anchor' && s.damage < 2)
    ) {
      s.blocked++
      this.emit('armor', k, k.id, 4)
      return
    }
    if (k.plate) {
      k.plate = false
      s.bankHits++
      this.emit('armor', k, k.id, 5)
    }
    if (k.shield) {
      if (s.damage >= 2) k.shield = false
      this.emit('armor', k, k.id, 4)
      if (k.shield) return
    }
    const before = k.hp
    k.hp = Math.max(0, k.hp - (bolt ? k.hp : s.damage))
    s.bestCombo = Math.max(++s.combo, s.bestCombo)
    s.score += (before - k.hp) * 10 + Math.min(50, s.combo) * 5 + (k.hp ? 0 : 100)
    const stage = k.kind === 'boss' && Math.ceil((before * 3) / k.max) > Math.ceil((k.hp * 3) / k.max)
    this.emit(!k.hp ? 'break' : stage ? 'boss' : 'hit', k, k.id, k.color)
    if (s.goal === 'boss' && ++s.charge === GOLD_THRESHOLD) {
      s.damage *= 2
      this.emit('gold', k)
    }
    if (!k.hp && !remaining(s).length) {
      const spare = s.shots ? turnsLeft(s) : 6 - s.moves
      s.stars = spare >= 2 || (spare === 1 && s.bestCombo >= GOLD_THRESHOLD) ? 3 : spare >= 1 ? 2 : 1
      s.score += s.stars * 500
      this.finish('won')
    }
  }

  private settle() {
    const s = this.state
    s.firing = false
    s.speed = 1
    // Rainbow targets rearm each turn. Regular stars stay hollow until struck by a refresh.
    for (const p of s.pegs) if (p.kind === 'refresh') p.active = true
    if (!s.shots) {
      for (const k of s.bricks) if (k.hp) k.y += s.drop
      this.emit('drop', GUN)
    }
    if (turnsLeft(s) <= 0) this.finish('lost')
  }

  private finish(status: 'won' | 'lost') {
    const s = this.state
    s.status = status
    s.firing = false
    s.speed = 1
    s.pending = s.balls.length = 0
    this.emit(status === 'won' ? 'win' : 'fail', GUN)
  }

  private emit(type: Effect, p: Point, target = -1, color = 0) {
    this.notify?.({ type, x: p.x, y: p.y, combo: this.state.combo, target, color })
  }
}

// Aiming uses the same contacts and turn transitions as release. Only settled
// boards can be forked. No callbacks, input timers or mutable items are shared.
export function forecast(s: CoreState, angle: number) {
  const sim = new GameSimulation()
  sim.state = {
    ...s,
    bricks: s.bricks.map((b) => ({ ...b })),
    pegs: s.pegs.map((p) => ({ ...p })),
    balls: [],
  }
  if (!sim.fire(angle)) return s
  while (sim.state.firing) sim.tick(0.05)
  return sim.state
}
