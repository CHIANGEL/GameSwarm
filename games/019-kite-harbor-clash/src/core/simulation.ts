// One flight is a formation of individual one-hit kites sharing a route.
// All times controlling combat are integer ticks, including moving gates.
export const HZ = 60,
  GATE = 0.38,
  RING = 0.6,
  LEVELS = 20
export type Status = 'playing' | 'won' | 'lost'
export type Flight = {
  id: number
  lane: number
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

export const missions = [
  // tower HP (left to right), hull, red wave, interval, wind period, first tailwind
  [[140, 65], 65, 3, 68, 0, 1],
  [[90, 132], 62, 4, 66, 0, 0],
  [[138, 98], 60, 4, 60, 0, 1],
  [[126, 149], 58, 5, 59, 0, 0],
  [[154, 132], 58, 5, 57, 6, 1],
  [[166, 155], 55, 6, 55, 6, 0],
  [[179, 167], 55, 6, 53, 6, 1],
  [[180, 192], 56, 6, 52, 6, 0],
  [[230, 208], 56, 7, 51, 8, 1],
  [[212, 246], 53, 7, 50, 7, 0],
  [[252, 228], 53, 7, 48, 7, 1],
  [[252, 255], 55, 7, 48, 8, 0],
  [[115, 135, 110], 72, 6, 52, 7, 2],
  [[132, 136, 118], 71, 6, 52, 7, 0],
  [[132, 152, 128], 70, 6, 49, 6, 2],
  [[134, 160, 130], 68, 6, 47, 6, 0],
  [[145, 164, 136], 68, 7, 51, 6, 2],
  [[138, 185, 152], 66, 7, 49, 6, 0],
  [[153, 188, 146], 65, 7, 47, 5, 2],
  [[162, 220, 162], 65, 7, 46, 5, 0],
] as const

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
  passed = 0
  gustCharge = 0
  gusts = 0
  lastLeak = -1
  lastDamage = 0
  get whaleCharge() {
    return this.charge % 3
  }
  get gustReady() {
    return this.gustCharge === 5 && this.status === 'playing'
  }

  // Five gate passes buy one tactical sweep. Spend it to protect a weak
  // lane, or to send the escort directly towards a nearly captured tower.
  gust(lane: number) {
    if (!this.gustReady || !this.hp[lane]) return false
    this.gustCharge = 0
    this.gusts++
    let cleared = 0
    for (const f of this.flights) {
      if (!f.red || f.lane !== lane) continue
      cleared += f.count
      f.count = 0
    }
    this.flights = this.flights.filter((f) => f.count > 0)
    this.kills += cleared
    this.score += cleared * 2
    this.launch(lane, false, 8, 0.68)
    this.emit('gust', lane, 0.68, cleared)
    return true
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
    const [hp, hull, , , period, wind] = missions[this.level - 1]
    this.hp = [...hp]
    this.maxHp = [...hp]
    this.maxHull = this.hull = hull
    this.period = this.remaining = period * HZ
    this.wind = wind
    this.lane = wind ? 0 : hp.length - 1
    this.anchors =
      this.level >= 13
        ? ['', 'red', '', 'red', '']
        : this.level >= 5
          ? ['', 'red', 'iron', '']
          : ['', 'red', '']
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
  }
  get elapsedSec() {
    return this.ticks / HZ
  }
  get crossed() {
    return this.lane !== this.wind
  }
  get storm() {
    return this.level >= 13 && (this.turn % 3 === 2 || this.hp.filter((h) => h > 0).length === 1)
  }
  get rings() {
    return this.level >= 8
  }
  get moving() {
    return this.level >= 5
  }
  get started() {
    return this.moves > 0
  }
  get hurry() {
    return this.remaining > 0 && this.remaining <= 2 * HZ && this.hp.filter((h) => h > 0).length > 1
  }
  get nextWind() {
    const dir = this.level % 2 ? -1 : 1
    for (let j = 1; j < this.hp.length; j++) {
      const i = (this.wind + j * dir + this.hp.length) % this.hp.length
      if (this.hp[i] > 0) return i
    }
    return this.wind
  }
  gate(lane: number) {
    if (lane === this.wind) return 3
    return this.level >= 6 && (this.hp.length === 2 || lane === this.nextWind) ? -5 : 2
  }
  private emit(kind: EventName, lane = this.lane, p = 0.5, n = 1) {
    this.effects.push({ kind, lane, p, n, combo: this.combo })
  }
  private launch(lane: number, red: boolean, count: number, p = 0) {
    const f: Flight = {
      id: ++this.nextId,
      lane,
      red,
      count,
      p,
      whale: false,
      charged: p >= RING,
      speed: red ? -1 / (HZ * 5) : (lane === this.wind ? 1 : 0.5) / (HZ * 3.1),
      gate: p >= GATE ? 1 : 0,
      route: this.wind,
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
    if (!this.crossed) {
      this.boosted = 125
      this.nextBlue = this.ticks + 1
      this.emit('snap', lane, 0)
    } else {
      this.boosted = 0
      this.emit('blocked', lane, 0)
    }
    return true
  }
  private shift(to: number) {
    this.wind = to
    this.remaining = this.period
    this.turn++
    this.boosted = 0
    this.emit('wind', to, 0)
  }
  private finish(won: boolean) {
    this.status = won ? 'won' : 'lost'
    this.stars = won
      ? 1 + Number(this.hull >= 0.32 * this.maxHull) + Number(this.hull >= 0.68 * this.maxHull)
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
      if (this.nextWind !== this.wind) this.shift(this.nextWind)
      else this.remaining = this.period
    }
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
        this.score += n * 2
        this.emit('pop', b.lane, b.p, n)
        if (!b.count) break
      }
    }
    for (const f of this.flights) {
      if (!f.count) continue
      if (f.red && f.p <= 0) {
        this.lastLeak = f.lane
        this.lastDamage = f.count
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
          for (const g of this.flights) if (g.lane === i) g.count = 0
          if (!this.hp.some(Boolean)) return this.finish(true)
          if (i === this.wind) this.shift(this.nextWind)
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
      status: this.status,
      started: this.started,
      score: this.score,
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
      whaleCharge: this.whaleCharge,
      lastLeak: this.lastLeak,
      lastDamage: this.lastDamage,
      whales: this.whales,
      passed: this.passed,
      kills: this.kills,
      flights: this.flights.map((f) => ({ ...f })),
    }
  }
}
