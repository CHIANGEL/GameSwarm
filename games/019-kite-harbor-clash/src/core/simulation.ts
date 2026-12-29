// One flight is a formation of individual one-hit kites sharing a route.
// All times controlling combat are integer ticks, including moving gates.
export const HZ = 60,
  GATE = 0.38,
  RING = 0.6
import { missions, LEVELS, rank } from './campaign.ts'
export { missions, LEVELS }
export type Status = 'playing' | 'won' | 'lost'
export type Flight = {
  id: number
  lane: number
  raid: boolean
  red: boolean
  count: number
  p: number
  speed: number
  gate: number
  whale: boolean
  charged: boolean
  route: number
}
export type EventName =
  'gust' | 'snap' | 'gate' | 'pop' | 'hit' | 'whale' | 'break' | 'win' | 'fail' | 'wind' | 'blocked'
export type Effect = { kind: EventName; lane: number; p: number; n: number; combo: number }

export class GameSimulation {
  readonly level: number
  readonly maxLevels = LEVELS
  readonly maxHp: number[]
  readonly maxHull: number
  readonly period: number
  readonly anchors: string[]
  readonly slots: number[]
  hp: number[]
  hull: number
  wind: number
  lane: number
  remaining: number
  turn = 0
  flights: Flight[] = []
  effects: Effect[] = []
  ticks = 0
  score = 0
  moves = 0
  combo = 0
  bestCombo = 0
  boosted = 0
  kills = 0
  whales = 0
  // The opening school only gets one crown per tower. The second one
  // rewards reacting to a collapse, without locking out a slower player.
  private switchAt = -1
  get crownWindow() {
    return this.level === 1 ? 120 : this.level === 2 ? 96 : 0
  }
  get crownLeft() {
    if (!this.crownWindow || this.switchAt < 0 || this.snapped === this.turn || this.status !== 'playing')
      return 0
    return Math.max(0, this.switchAt + this.crownWindow - this.ticks)
  }
  swapTicks = -1
  passed = 0
  gustCharge = 0
  gusts = 0
  rescued = 0
  readonly chapter: number
  readonly badge: string
  readonly leaks: number[]
  readonly order: string
  readonly raidSize: number
  private cursor = 0
  private snapped = -1
  earlyMoves = 0
  counters = 0
  lateSwaps = 0
  badDrops = 0
  missedGates = 0
  intercepted = 0
  lastLeak = -1
  lastDamage = 0
  get whaleCharge() {
    return this.charge % 3
  }
  get gustReady() {
    return this.gustCharge === 5 && this.status === 'playing'
  }

  // A clear rope conducts a charged gust. Weight both raid strength
  // and proximity to port. The player's only action is routing.
  private autoGust() {
    if (!this.gustReady || this.crossed) return
    const pressure = this.danger()
    for (const f of this.flights) if (f.red) pressure[f.lane] += f.count * (1 - f.p)
    const lane = pressure.indexOf(Math.max(...pressure))
    if (pressure[lane] < 8 && this.hp.filter(Boolean).length > 1) return
    this.sweep(this.hp[lane] ? lane : this.lane)
  }

  private sweep(lane: number) {
    this.gustCharge = 0
    this.gusts++
    let cleared = 0
    for (const f of this.flights) {
      if (!f.red || f.lane !== lane) continue
      if (f.raid) this.intercepted++
      cleared += f.count
      f.count = 0
    }
    this.flights = this.flights.filter((f) => f.count > 0)
    this.kills += cleared
    // Returning while the second crown still glows triples one escort.
    // A late switch still fires the regular eight-fish gust.
    const extra = this.level === 2 && this.whales === 2 && !this.rescued ? 16 : 0
    this.rescued += extra
    this.launch(lane, false, 8 + extra, 0.68)
    this.emit('gust', lane, 0.68, cleared)
  }
  stars = 0
  status: Status = 'playing'
  private nextId = 0
  private accumulator = 0
  private nextBlue = 34
  private nextRed = 45
  private lastReward = -999
  private lastMove = -999
  private lastBlocked = -999
  private charge = 0
  constructor(level = 1) {
    this.level = Math.max(1, Math.min(LEVELS, Math.trunc(level) || 1))
    const [hp, hull, , , period, order, raid] = missions[this.level - 1]
    this.order = order
    this.raidSize = raid
    this.badge = rank(this.level)
    this.chapter = Math.ceil(this.level / 10)
    this.leaks = hp.map(() => 0)
    const wind = Number(order[0])
    this.hp = [...hp]
    this.maxHp = [...hp]
    this.maxHull = this.hull = hull
    this.period = this.remaining = period * (HZ / 10)
    this.wind = wind
    this.lane = wind ? 0 : hp.length - 1
    this.anchors =
      this.level < 3
        ? ['', 'red', '']
        : this.level % 2
          ? ['', 'red', '', 'iron', 'red', '']
          : ['', 'red', 'iron', '', 'red', '']
    this.slots = this.anchors.flatMap((a, i) => (a ? [] : [i]))
    // A visible skirmish at first paint. No damage before the first move.
    for (let i = 0; i < hp.length; i++) {
      for (let j = 0; j < 2; j++) {
        const f = this.launch(i, true, i === wind ? 4 : 3, 0.94 - j * 0.17)
        f.route = i
        this.launch(i, false, 4, 0.1 + j * 0.16)
      }
    }
    this.launch(wind, false, 12, 0.49)
    this.launch(this.lane, false, 7, 0.62)
    if (raid) {
      this.gustCharge = 5
      this.flank()
    }
  }
  get elapsedSec() {
    return this.ticks / HZ
  }
  get crossed() {
    return this.lane !== this.route
  }
  get storm() {
    return (
      this.badge === 'BONUS' ||
      (this.badge === 'BOSS' && this.hp.some((h) => !h)) ||
      (this.chapter >= 3 && (this.turn % 3 === 2 || this.hp.filter(Boolean).length === 1))
    )
  }
  get rings() {
    return this.level >= 8
  }
  get moving() {
    return this.level >= 3
  }
  get started() {
    return this.moves > 0
  }
  get hurry() {
    return this.remaining > 0 && this.remaining <= 2 * HZ && this.hp.filter((h) => h > 0).length > 1
  }
  // The old flight travels for 71 ticks before crossing a gate. During
  // the last 69 ticks the player can launch into the incoming multiplier.
  get counterRisk() {
    return this.badge === 'HARD' || this.badge === 'BOSS' || (this.chapter >= 3 && !this.badge)
  }
  get forecast() {
    return this.hurry && this.remaining <= 69 ? this.nextWind : -1
  }
  get route() {
    return this.forecast >= 0 ? this.forecast : this.wind
  }
  get knots() {
    return Math.abs(this.route - this.lane)
  }
  private nextIndex() {
    for (let j = 1; j <= this.order.length; j++) {
      const idx = (this.cursor + j) % this.order.length
      const i = Number(this.order[idx])
      if (i !== this.wind && this.hp[i]) return idx
    }
    return this.cursor
  }
  get nextWind() {
    return Number(this.order[this.nextIndex()])
  }
  // Fast bird formations strike a flank. If both sides are alive the
  // order alternates between the coming wind lane and the rear flank.
  private flank() {
    if (!this.raidSize) return
    const other = this.hp.findIndex((h, i) => h && i !== this.wind && i !== this.nextWind)
    if (this.nextWind === this.wind) return
    const side = other >= 0 && (this.turn + this.level) % 2 ? other : this.nextWind
    const strike = (lane: number, n: number, position: number) => {
      const f = this.launch(lane, true, n, position)
      f.raid = true
      f.speed = -1 / (HZ * 3.7)
    }
    strike(side, this.raidSize, this.turn ? 0.975 : 0.81)
    if (this.chapter === 5 && other >= 0)
      strike(side === other ? this.nextWind : other, Math.ceil(this.raidSize / 2), 1)
  }
  danger() {
    const hits = this.hp.map(() => 0)
    for (const f of this.flights) if (f.red && f.raid) hits[f.lane] += f.count
    return hits
  }
  gate(lane: number) {
    if (lane === this.wind) return 3
    return this.moving && (this.chapter === 4 || lane === this.nextWind) ? -5 : 2
  }
  private emit(kind: EventName, lane = this.lane, p = 0.5, n = 1) {
    this.effects.push({ kind, lane, p, n, combo: this.combo })
  }
  private launch(lane: number, red: boolean, count: number, p = 0) {
    const f: Flight = {
      id: ++this.nextId,
      lane,
      raid: false,
      red,
      count,
      p,
      whale: false,
      charged: p >= RING,
      speed: red ? -1 / (HZ * 5) : 1 / (1 + Math.abs(this.route - lane)) / (HZ * 3.1),
      gate: p >= GATE ? 1 : 0,
      route: this.route,
    }
    this.flights.push(f)
    return f
  }
  // Decisions are by lane. Only the input layer knows pixel coordinates.
  move(lane: number) {
    if (this.status !== 'playing' || !this.hp[lane] || lane === this.lane || this.ticks - this.lastMove < 8)
      return false
    this.lane = lane
    this.moves++
    this.lastMove = this.ticks
    if (lane === this.route) {
      const turn = this.turn + Number(lane === this.forecast)
      if (turn > this.snapped) {
        if (this.crownWindow) {
          if (this.switchAt >= 0) this.swapTicks = this.ticks - this.switchAt
          if (!turn || this.crownLeft) {
            const lead = this.launch(lane, false, 22, 0.26)
            lead.whale = true
            this.whales++
          }
        }
        this.snapped = turn
        this.boosted = 125
        this.nextBlue = this.ticks + 1
        if (lane === this.forecast) this.earlyMoves++
      }
      this.emit('snap', lane, 0)
    } else {
      this.boosted = 0
      // Putting a pin across a live line opens the unguarded approach.
      // A blocked gesture or the wind changing on its own never does.
      // Let beginners recover their first miss. A repeated mistake opens
      // the gate itself: twice the flock and less time to intercept it.
      const breach = this.badDrops > 0 && this.badge !== 'BONUS'
      const raiders = this.moving ? (4 + 2 * this.knots) * (breach ? 2 : 1) : 0
      if (raiders) {
        this.badDrops++
        const f = this.launch(this.route, true, raiders, breach ? GATE : 0.55)
        f.raid = true
        f.speed = -1 / (HZ * 3.5)
      }
      this.emit('blocked', lane, 0, raiders)
    }
    return true
  }
  private shift() {
    this.cursor = this.nextIndex()
    const to = Number(this.order[this.cursor])
    // Missing a telegraphed rotation lets the old tower counterattack.
    // A tower destroyed ahead of schedule can never counter.
    const missed = this.moving && !this.remaining && this.lane !== to
    const counter = this.counterRisk && missed
    if (missed) {
      // A missed forecast exposes the old lane near port for 0.83s.
      // Untangling in time can still release a banked gust to save it.
      this.lateSwaps++
      const flock = Math.ceil(this.raidSize * (counter ? 2 : 1.85))
      const birds = this.launch(this.wind, true, flock, 0.26)
      birds.speed = -1 / (HZ * 3.2)
      birds.raid = true
      if (counter) this.counters++
    }
    if (this.crownWindow) this.switchAt = this.ticks
    this.wind = to
    this.remaining = this.period
    this.turn++
    if (this.lane !== to) this.boosted = 0
    this.flank()
    this.emit('wind', to, 0, counter ? 1 : missed ? -1 : 0)
  }
  // Killing extra birds by stalling or repeatedly knotting cannot earn points.
  // A missed gate costs a second of the speed bonus, a knot or counter costs two.
  get speedBonus() {
    const penalties = this.missedGates + 2 * (this.badDrops + this.counters)
    return Math.max(0, Math.floor(((60 - penalties) * HZ - this.ticks) / 3))
  }
  private finish(won: boolean) {
    if (won) this.score += this.hull * 4 + this.speedBonus
    this.status = won ? 'won' : 'lost'
    this.stars = won
      ? 1 +
        Number(this.hull >= 0.32 * this.maxHull) +
        Number(this.hull >= 0.68 * this.maxHull && this.counters <= 1)
      : 0
    this.emit(won ? 'win' : 'fail')
  }
  tick(dt: number) {
    if (!this.started || this.status !== 'playing' || !(dt > 0)) return
    this.accumulator += Math.min(dt, 0.05) * HZ
    while (this.accumulator >= 1 - 1e-9 && this.status === 'playing') {
      this.accumulator--
      this.step()
    }
  }
  private step() {
    this.ticks++
    const [, , strength, interval] = missions[this.level - 1]
    if (this.period && --this.remaining === 0) {
      if (this.nextWind !== this.wind) this.shift()
      else this.remaining = this.period
    }
    this.autoGust()
    if (this.boosted > 0) this.boosted--
    if (this.ticks - this.lastReward > HZ * 1.7) this.combo = 0
    if (this.ticks >= this.nextBlue) {
      if (this.hp[this.lane]) this.launch(this.lane, false, this.storm ? 8 : this.level >= 6 ? 6 : 5)
      this.nextBlue = this.ticks + (this.boosted ? 23 : 39)
    }
    if (this.ticks >= this.nextRed) {
      this.hp.forEach((h, lane) => {
        if (h) {
          const reinforcements = Math.max(0, Math.floor((this.elapsedSec - 54) / 6))
          this.launch(
            lane,
            true,
            (lane === this.wind ? strength + 1 : Math.ceil(strength * 0.54)) + reinforcements,
            1,
          )
        }
      })
      this.nextRed = this.ticks + interval
    }
    for (const f of this.flights) {
      f.p += f.speed
      if (f.red || !f.count) continue
      if (!f.gate && f.p >= GATE) {
        f.gate = this.gate(f.lane)
        if (f.gate < 0) {
          this.missedGates++
          f.count = Math.max(0, f.count + f.gate)
          if (this.ticks - this.lastBlocked > HZ) {
            this.emit('blocked', f.lane, GATE)
            this.lastBlocked = this.ticks
          }
        } else {
          f.count *= f.gate
          this.passed++
          if (this.level >= 2) this.gustCharge = Math.min(5, this.gustCharge + 1)
          this.lastReward = this.ticks
          this.combo++
          this.bestCombo = Math.max(this.combo, this.bestCombo)
          this.emit('gate', f.lane, GATE, f.count)
          if (f.whale) this.emit('whale', f.lane, GATE, f.count)
        }
      }
      if (this.rings && !f.charged && f.p >= RING && f.count > 0) {
        f.charged = true
        if (f.gate > 1 && ++this.charge % 3 === 0) {
          f.whale = true
          f.count += 15
          this.whales++
          this.emit('whale', f.lane, RING, f.count)
        }
      }
    }
    // Resolve a pair only once. The overlap exceeds the largest relative step.
    for (const b of this.flights) {
      if (b.red || !b.count) continue
      for (const r of this.flights) {
        if (!r.red || !r.count || b.lane !== r.lane || Math.abs(r.p - b.p) > 0.026) continue
        const n = Math.min(b.count, r.count)
        b.count -= n
        r.count -= n
        this.kills += n
        this.emit('pop', b.lane, b.p, n)
        if (!b.count) break
      }
    }
    for (const f of this.flights) {
      if (!f.count) continue
      if (f.red && f.p <= 0) {
        this.lastLeak = f.lane
        this.lastDamage = f.count
        this.leaks[f.lane] += f.count
        this.hull = Math.max(0, this.hull - f.count)
        this.emit('hit', f.lane, 0, f.count)
        f.count = 0
        if (!this.hull) return this.finish(false)
      } else if (!f.red && f.p >= 1) {
        const i = f.lane
        this.score += Math.min(this.hp[i], f.count) * 5
        this.hp[i] = Math.max(0, this.hp[i] - f.count)
        this.emit('hit', i, 1, f.count)
        f.count = 0
        if (!this.hp[i]) {
          this.emit('break', i, 1)
          if (this.badge === 'BOSS' || this.badge === 'BONUS') this.gustCharge = 5
          for (const g of this.flights) if (g.lane === i) g.count = 0
          if (!this.hp.some(Boolean)) return this.finish(true)
          if (i === this.wind) this.shift()
        }
      }
    }
    let live = 0
    for (const f of this.flights) if (f.count > 0) this.flights[live++] = f
    this.flights.length = live
  }
  getState() {
    return {
      level: this.level,
      maxLevels: LEVELS,
      chapter: this.chapter,
      badge: this.badge,
      counters: this.counters,
      lateSwaps: this.lateSwaps,
      badDrops: this.badDrops,
      counterRisk: this.counterRisk,
      raid: this.danger(),
      knots: this.knots,
      forecast: this.forecast,
      nextWind: this.nextWind,
      earlyMoves: this.earlyMoves,
      intercepted: this.intercepted,
      missedGates: this.missedGates,
      leaks: [...this.leaks],
      status: this.status,
      started: this.started,
      score: this.score,
      speedBonus: this.status === 'won' ? this.speedBonus : 0,
      moves: this.moves,
      combo: this.combo,
      bestCombo: this.bestCombo,
      elapsedSec: this.elapsedSec,
      ticks: this.ticks,
      stars: this.stars,
      hp: [...this.hp],
      maxHp: [...this.maxHp],
      hull: this.hull,
      maxHull: this.maxHull,
      wind: this.wind,
      windSec: this.remaining / HZ,
      lane: this.lane,
      crossed: this.crossed,
      storm: this.storm,
      gates: this.hp.map((_, i) => this.gate(i)),
      slots: [...this.slots],
      gustCharge: this.gustCharge,
      gustReady: this.gustReady,
      gusts: this.gusts,
      rescued: this.rescued,
      whaleCharge: this.whaleCharge,
      lastLeak: this.lastLeak,
      lastDamage: this.lastDamage,
      whales: this.whales,
      crownLeft: this.crownLeft,
      swapTicks: this.swapTicks,
      passed: this.passed,
      kills: this.kills,
      flights: this.flights.map((f) => ({ ...f })),
    }
  }
}
