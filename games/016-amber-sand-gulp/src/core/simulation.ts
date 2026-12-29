import { LEVELS, makeLevel, type Level, type Route } from './levels'
import { Terrain } from './terrain'
import {
  clamp,
  dist2,
  MOUTH_Y,
  NECK,
  point,
  WIDTH,
  type Ball,
  type Circle,
  type CoreState,
  type EventType,
  type Kind,
  type Point,
  type Pulse,
} from './types'

const STEP = 1 / 120
const gravity = 970
const radius = { amber: 8.5, pearl: 8.5, egg: 22.5, medium: 15, stone: 20 }
const count = (b: Ball) => b.kind === 'amber' || b.kind === 'pearl'
const fresh = (level: number): CoreState => ({
  level,
  maxLevels: LEVELS,
  status: 'playing',
  moves: 0,
  combo: 0,
  bestCombo: 0,
  score: 0,
  elapsedSec: 0,
  remainingSec: null,
  size: 1,
  mouth: { x: 200, y: MOUTH_Y, r: 14 },
  energy: 0,
  goal: 0,
  eggs: 0,
  firstEggSec: 0,
  eggGoal: 0,
  missed: 0,
  stars: 0,
  reason: '',
})

export class GameSimulation {
  readonly map: Level
  state: CoreState
  terrain = new Terrain()
  balls: Ball[] = []
  events: Pulse[] = []
  plugged = false
  charge: number[]
  private fraction = 0
  private lastHit = -1
  private hazard = ''
  private nextBounce = 0
  private lastClink = -120
  private rolling = 0
  private brush = 0
  private previous: Point | null = null
  private lossDelay = 0
  private ticks = 0

  constructor(index = 1) {
    const m = (this.map = makeLevel(index))
    const s = (this.state = fresh(m.level))
    s.goal = m.quota
    s.eggGoal = m.eggs
    s.remainingSec = m.limit || null
    this.charge = m.mills.map((p) => p.need)
    if (m.split) {
      this.pocket('amber', 3, 3)
      this.pocket('amber', 3, 3, 1)
      this.pocket('pearl', 3, 3)
      this.pocket('pearl', 3, 3, 1)
    } else {
      this.pocket('amber', 6, 3)
      this.pocket('pearl', 4, 3)
    }
    if (m.middle) this.pocket('medium', 3, 2)
    if (m.stone) this.pocket('stone', 1, 1)
    for (let i = 0; i < m.eggs; i++) this.add('egg', m.flip ? 50 + i * 48 : 350 - i * 48, 141)
    this.terrain.resolve()
  }

  private add(kind: Kind, x: number, y: number) {
    const ball: Ball = {
      kind,
      id: this.balls.length,
      bank: 0,
      passed: 0,
      x,
      y,
      r: radius[kind],
      vx: 0,
      vy: 0,
      angle: 0,
      awake: false,
      gone: false,
      lit: kind !== 'pearl',
      doubled: false,
    }
    this.balls.push(ball)
    return ball
  }

  private pocket(kind: Kind, cols: number, rows: number, bank = 0) {
    const r = radius[kind],
      step = 2 * r + 1,
      w = step * (cols - 1) * 0.5,
      h = step * (rows - 1) * 0.5
    const { x, y } = this.map.sources[bank ? (kind === 'amber' ? 'second' : 'white') : kind]
    for (let i = 0; i < rows; i++) {
      const yy = y - h + i * step
      for (let j = 0; j < cols; j++) this.add(kind, x - w + j * step, yy).bank = bank
      this.terrain.carve(point(x - w, yy), point(x + w, yy), r + 4)
    }
    if (cols > 1) {
      this.terrain.carve(point(x - w, y + h), point(x, y + h + 14), r + 3)
      this.terrain.carve(point(x + w, y + h), point(x, y + h + 14), r + 3)
    }
  }

  get par() {
    return 2 + Number(this.map.middle) + Number(this.map.split) + Number(this.map.stone)
  }
  get gateOpen() {
    return (!this.map.stone || this.plugged) && this.charge.every((n) => n <= 0)
  }
  // A moving group should finish falling before we suggest another cut.
  // The opening shelf only releases one egg, with the rest still asleep.
  get eggsFalling() {
    let rolling = false
    for (const b of this.balls) {
      if (b.gone || b.kind !== 'egg') continue
      if (!b.awake) return false
      if (Math.abs(b.vx) + Math.abs(b.vy) > 26) rolling = true
    }
    return rolling
  }

  get route(): Route {
    const m = this.map,
      s = this.state
    if (m.stone && !this.plugged) return 'stone'
    if (s.size === 1 || m.mills.some((p, i) => !p.teal && this.charge[i] > 0)) {
      if (m.split) {
        const left = this.balls.filter((b) => count(b) && b.bank === 0 && !b.gone)
        const right = this.balls.some((b) => count(b) && b.bank === 1 && !b.gone)
        if (right && (left.length <= 6 || !left.some((b) => b.lit))) return 'second'
      }
      return 'amber'
    }
    if (s.size === m.maxSize && this.gateOpen) return 'egg'
    return 'medium'
  }

  // Pointer-down snapshots also preserve the timing of contact feedback.
  snapshot() {
    return {
      state: { ...this.state, mouth: { ...this.state.mouth } },
      balls: this.balls.map((b) => ({ ...b })),
      mask: this.terrain.mask.slice(),
      stamps: this.terrain.stamps.length,
      ticks: this.ticks,
      lastClink: this.lastClink,
      rolling: this.rolling,
      nextBounce: this.nextBounce,
      fraction: this.fraction,
      lastHit: this.lastHit,
      hazard: this.hazard,
      plugged: this.plugged,
      charge: this.charge.slice(),
    }
  }
  restore(save: ReturnType<GameSimulation['snapshot']>) {
    this.endStroke()
    this.state = save.state
    this.balls = save.balls
    this.terrain.stamps.length = save.stamps
    this.terrain.mask.set(save.mask)
    this.terrain.rebuild()
    this.ticks = save.ticks
    this.fraction = save.fraction
    this.lastHit = save.lastHit
    this.hazard = save.hazard
    this.plugged = save.plugged
    this.charge = save.charge
    this.lastClink = save.lastClink
    this.rolling = save.rolling
    this.nextBounce = save.nextBounce
    this.lossDelay = 0
    this.events.length = 0
  }

  beginStroke(p: Point) {
    const s = this.state
    if (s.status !== 'playing' || this.lossDelay || p.y < 93 || p.y > 630 || p.x < 0 || p.x > WIDTH)
      return false
    s.moves++
    this.brush = s.size === this.map.maxSize || p.y < 188 ? 42 : this.map.brush
    this.previous = p
    this.dig(p)
    return true
  }
  // Re-enter after leaving the board without cutting across the map.
  resumeStroke(p: Point) {
    if (this.previous) this.previous = p
  }
  dig(p: Point) {
    if (!this.previous || this.state.status !== 'playing' || this.lossDelay) return 0
    const a = this.previous,
      b = point(clamp(p.x, 0, WIDTH), clamp(p.y, 98, 615))
    this.previous = b
    const dx = b.x - a.x,
      dy = b.y - a.y,
      k = 1 / (dx * dx + dy * dy || 1)
    for (const ball of this.balls) {
      if (ball.awake || ball.gone || !ball.lit) continue
      const u = clamp(((ball.x - a.x) * dx + (ball.y - a.y) * dy) * k, 0, 1)
      if ((ball.x - a.x - u * dx) ** 2 + (ball.y - a.y - u * dy) ** 2 < (this.brush + ball.r + 5) ** 2) {
        if (ball.kind === 'egg' && !this.gateOpen) continue
        for (const other of this.balls)
          if (other.kind === ball.kind && other.bank === ball.bank) other.awake = true
      }
    }
    return this.terrain.carve(a, b, this.brush)
  }
  endStroke() {
    this.previous = null
  }
  get brushRadius() {
    return this.brush
  }

  tick(dt: number) {
    if (this.state.status !== 'playing' || !this.state.moves) return
    this.fraction += clamp(dt, 0, 0.05)
    this.terrain.resolve()
    while (this.fraction + 1e-10 >= STEP && this.state.status === 'playing') {
      this.fraction -= STEP
      this.step()
    }
  }

  private emit(type: EventType, p: Point, kind?: Kind) {
    this.events.push({ type, x: p.x, y: p.y, combo: this.state.combo, kind })
  }

  // Ignore resting contacts. Sample up to one hard impact every two
  // physics steps, independent of how many steps run per display frame.
  private clink(ball: Ball, speed: number) {
    const gap = this.ticks - this.lastClink
    if (gap < 2 || speed < 54 || !count(ball)) return
    this.lastClink = this.ticks
    this.rolling = gap > 28 ? 1 : this.rolling + 1
    this.events.push({
      type: 'clink',
      x: ball.x,
      y: ball.y,
      kind: ball.kind,
      ballId: ball.id,
      strength: Math.min(1, speed / 330),
      combo: this.rolling,
    })
  }

  private fail(reason: string) {
    if (this.lossDelay) return
    this.state.reason = reason
    this.lossDelay = 0.135
    this.endStroke()
  }

  private step() {
    const s = this.state,
      m = this.map
    if (this.lossDelay > 0) {
      this.lossDelay -= STEP
      if (this.lossDelay <= 0) {
        s.status = 'lost'
        this.emit('lose', s.mouth)
      }
      return
    }
    s.elapsedSec = ++this.ticks * STEP
    if (m.limit) {
      s.mouth.x = 200 + m.amplitude * Math.sin(s.elapsedSec * m.speed)
      s.remainingSec = Math.max(0, m.limit - s.elapsedSec)
      if (!s.remainingSec) {
        this.fail('Time ran out')
        return
      }
    }
    for (const b of this.balls) {
      if (b.gone || !b.awake) continue
      b.vy = Math.min(640, b.vy + gravity * STEP)
      b.vx *= 0.998
      b.x += b.vx * STEP
      b.y += b.vy * STEP
      b.angle += (b.vx * STEP) / b.r
      if (b.y > NECK && Math.abs(b.x - 200) < 100) {
        this.receive(b)
        continue
      }
      if (b.y > NECK + 23 || b.x < 0 || b.x > WIDTH) {
        this.spill(b, 'Lost to the tide')
        continue
      }
      if (m.plug && !this.plugged && dist2(b, m.plug) < (m.plug.r + b.r * 0.55) ** 2) {
        if (b.kind === 'stone') {
          this.plugged = b.gone = true
          this.emit('plug', m.plug)
          this.checkGate()
        } else this.spill(b, 'Plug the pit first')
        continue
      }
      if (m.pits.some((p) => dist2(b, p) < (p.r + b.r * 0.4) ** 2)) {
        this.spill(b, m.lava ? 'Watch the spikes' : 'Whirlpool')
        continue
      }
      for (let i = 0; i < m.mills.length; i++) {
        const wheel = m.mills[i]
        if (
          !this.charge[i] ||
          b.passed & (1 << i) ||
          !b.lit ||
          (wheel.teal ? b.kind !== 'medium' : !count(b))
        )
          continue
        if (dist2(b, wheel) < wheel.r ** 2) {
          b.passed |= 1 << i
          if (!--this.charge[i]) {
            this.emit('light', wheel)
            this.checkGate()
          }
        }
      }
      if (m.ring && !b.doubled && b.lit && count(b) && dist2(b, m.ring) < m.ring.r ** 2) {
        b.doubled = true
        const clone = this.add('amber', b.x, b.y - b.r * 1.65)
        clone.bank = b.bank
        clone.passed = b.passed
        clone.awake = clone.doubled = true
        clone.vx = b.vx - 48
        clone.vy = b.vy * 0.5
        b.vx += 48
        this.emit('double', b)
      }
    }
    // Position-based contacts, followed by a final wall projection.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i]
        if (a.gone || a.y > NECK) continue
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j]
          const r = a.r + b.r
          if (
            b.gone ||
            !(a.awake || b.awake) ||
            Math.abs(b.x - a.x) > r + 1 ||
            Math.abs(b.y - a.y) > r + 1 ||
            b.y > NECK
          )
            continue
          this.contact(a, b, r)
        }
      }
      for (const b of this.balls) {
        if (!b.awake || b.gone || b.y > NECK) continue
        for (const rock of m.rocks) this.rock(b, rock)
        this.wall(b)
      }
    }
    if (this.lossDelay || s.status !== 'playing') return
    for (let i = 0; i < m.mills.length; i++) {
      if (!this.charge[i]) continue
      const teal = m.mills[i].teal
      let supply = 0,
        lit = false
      for (const b of this.balls) {
        if (b.gone || b.passed & (1 << i) || (teal ? b.kind !== 'medium' : !count(b))) continue
        if (b.lit) lit = true
        supply += !teal && m.ring && !b.doubled ? 2 : 1
      }
      if (!lit || supply < this.charge[i]) {
        this.fail(teal ? 'Teal mill missed' : 'Gold mill missed')
        return
      }
    }
    if (s.size < m.maxSize) {
      let available = 0,
        lit = false
      for (const b of this.balls) {
        if (!b.gone && count(b) && b.lit) lit = true
        if (!b.gone && (s.size === 1 ? count(b) : b.kind === 'medium'))
          available += m.ring && !b.doubled && s.size === 1 ? 2 : 1
      }
      if (available + s.energy < s.goal || (!lit && s.size === 1))
        this.fail(this.hazard || (s.size === 1 ? 'Too few pearls left' : 'Save more big amber'))
    }
  }

  // The first expansion knocks the inner egg down to a sand lip next
  // to the stream. Use the ordinary terrain and collision solver so the
  // player can cut it free, and undo also restores the unbroken shelf.
  private loosenEgg() {
    const egg = this.balls.at(-1)!
    if (egg.awake || egg.gone) return
    const lip = point(221, 292)
    this.terrain.carve(point(egg.x, egg.y), lip, 29)
    this.terrain.resolve()
    egg.awake = true
    egg.vx = -98
    egg.vy = 125
  }

  private checkGate() {
    if (!this.gateOpen) return
    this.emit('open', this.map.sources.egg)
    for (const b of this.balls) if (b.kind === 'egg') b.awake = true
  }

  private wall(b: Ball) {
    const t = this.terrain,
      d = t.distance(b.x, b.y)
    if (d >= b.r) return
    const dx = t.distance(b.x + 3, b.y) - t.distance(b.x - 3, b.y)
    const dy = t.distance(b.x, b.y + 3) - t.distance(b.x, b.y - 3)
    const length = Math.sqrt(dx * dx + dy * dy)
    if (length < 0.001) return
    const nx = dx / length,
      ny = dy / length
    const push = b.r - d
    b.x += nx * push
    b.y += ny * push
    const dot = b.vx * nx + b.vy * ny
    if (dot < 0) {
      this.clink(b, -dot)
      const kick = dot * (dot < -165 ? 1.09 : 1)
      b.vx -= nx * kick
      b.vy -= ny * kick
    }
  }

  private rock(b: Ball, p: Circle) {
    const d2 = dist2(b, p),
      r = b.r + p.r
    if (d2 >= r * r) return
    const d = Math.sqrt(d2) || 1
    const nx = (b.x - p.x) / d,
      ny = (b.y - p.y) / d
    b.x += nx * (r - d)
    b.y += ny * (r - d)
    const dot = b.vx * nx + b.vy * ny
    if (dot >= 0) return
    const impulse = dot * (dot < -90 ? 1.56 : 1)
    b.vx -= nx * impulse
    b.vy -= ny * impulse
    if (dot < -120 && this.state.elapsedSec > this.nextBounce) {
      this.nextBounce = this.state.elapsedSec + 0.11
      this.emit('bounce', b)
    }
  }

  private contact(a: Ball, b: Ball, r: number) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d2 = dx * dx + dy * dy
    if (d2 > (r + 1) ** 2) return
    if (count(a) && count(b) && a.lit !== b.lit) {
      const lit = a.lit ? b : a
      lit.lit = lit.awake = true
      this.emit('light', lit)
    }
    if (d2 >= r * r) return
    // A heavy ball dislodges sleeping pearls without charging them.
    if ((!a.awake && !a.lit && b.r > radius.pearl) || (!b.awake && !b.lit && a.r > radius.pearl)) {
      for (const p of this.balls) if (!p.lit && p.bank === (a.lit ? b : a).bank) p.awake = true
    }
    const d = Math.sqrt(d2)
    const nx = d ? dx / d : 1,
      ny = d ? dy / d : 0
    const wa = !a.awake ? 0 : !b.awake ? 1 : (b.r * b.r) / (a.r * a.r + b.r * b.r)
    const wb = 1 - wa
    const overlap = r - d
    a.x -= nx * overlap * wa
    a.y -= ny * overlap * wa
    b.x += nx * overlap * wb
    b.y += ny * overlap * wb
    const impulse = Math.min(0, ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny) * 1.11)
    this.clink(a.awake ? a : b, -impulse)
    a.vx += nx * impulse * wa
    a.vy += ny * impulse * wa
    b.vx -= nx * impulse * wb
    b.vy -= ny * impulse * wb
  }

  private spill(b: Ball, reason: string) {
    const s = this.state
    b.gone = true
    s.missed++
    if (
      (reason === 'Whirlpool' || reason === 'Watch the spikes' || reason === 'Plug the pit first') &&
      (s.size === 1 ? count(b) : b.kind === 'medium')
    )
      this.hazard = reason
    this.emit('spill', b, b.kind)
    if (b.kind === 'egg' || b.kind === 'stone') this.fail(b.kind === 'stone' ? 'Stone missed' : reason)
    else if (b.kind === 'medium' && reason === 'Grow the ring first') this.fail('Teal too soon')
  }

  private receive(b: Ball) {
    const s = this.state,
      m = this.map,
      mouth = s.mouth
    // Inside the funnel, pull toward the physical aperture, including
    // lateral tracking. A moving catcher can drop balls on its far side.
    const dx = mouth.x - b.x,
      dy = mouth.y - b.y
    if (m.moving && Math.abs(dx) > 94) {
      this.spill(b, 'Aim ahead of the ring')
      return
    }
    const k = 1 - Math.exp(-15 * STEP)
    b.x += dx * k
    b.y += dy * k
    b.vx = b.vy = 0
    const d = Math.hypot(dx, dy)
    if (b.r > mouth.r && d < mouth.r + b.r) {
      this.emit('reject', b, b.kind)
      this.spill(b, 'Grow the ring first')
      return
    }
    if (d + b.r > mouth.r) return
    b.gone = true
    if (!b.lit || b.kind === 'stone') {
      this.spill(b, b.kind === 'stone' ? 'Drop the stone in the pit' : 'Light the pearls')
      return
    }
    s.combo = s.elapsedSec - this.lastHit < 0.58 ? s.combo + 1 : 1
    s.bestCombo = Math.max(s.combo, s.bestCombo)
    this.lastHit = s.elapsedSec
    s.score += (b.kind === 'egg' ? 100 : b.kind === 'medium' ? 30 : 10) * (m.bonus || m.boss ? 2 : 1)
    this.emit('gulp', mouth, b.kind)
    if (b.kind === 'egg') {
      if (!s.eggs) s.firstEggSec = s.elapsedSec
      if (++s.eggs === m.eggs) {
        s.status = 'won'
        s.stars = s.missed === 0 && s.moves <= this.par + 1 ? 3 : s.missed <= 4 ? 2 : 1
        this.endStroke()
        this.emit('win', mouth)
      }
    } else if (s.size < m.maxSize && (s.size === 1 ? count(b) : b.kind === 'medium')) {
      if (++s.energy >= s.goal) {
        s.size++
        this.hazard = ''
        mouth.r = s.size === m.maxSize ? 39 : 20
        s.energy = 0
        s.goal = s.size === m.maxSize ? m.eggs : m.mediumGoal
        this.emit('grow', mouth)
        if (m.level === 1) this.loosenEgg()
      }
    }
  }
}
