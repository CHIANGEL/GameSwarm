import type {
  Anchor,
  Bullet,
  Drop,
  Effect,
  GameEvent,
  Input,
  Mob,
  MobKind,
  Point,
  Status,
  Upgrade,
} from './types'

export const STEP = 1 / 60
export const TAU = Math.PI * 2
export const RING = 114
import { MAX_STAGE, themeFor, flightPlan } from './flights'
export { MAX_STAGE, themeFor }
export const skies = ['Daybreak', 'Sunset Vale', 'Aurora Sea', 'Thunder Isles']

export const weapons = [
  ['Wind blades', 'Solar cyclone', 'Faster blades orbit you', 'Wide, blazing blade halo'],
  ['Star darts', 'Nova barrage', 'Extra auto-aiming shots', 'Pierce with twin comets'],
  ['Boomerang', 'Twin eclipses', 'Carve a returning arc', 'Three piercing arcs'],
  ['Thunder ring', 'Ion storm', 'Zap nearby bubbles', 'Double the shock radius'],
  ['Sun lance', 'Aurora fan', 'Skewer a line of foes', 'Fire a piercing fan'],
  ['Frost wave', 'Polar vortex', 'Chill the swarm', 'Freeze a wider area'],
  ['Shield', 'Shield', 'Mend two hearts', 'Mend two hearts'],
  ['Rocket boots', 'Rocket boots', 'Glide faster', 'Glide faster'],
  ['Star magnet', 'Star magnet', 'Pull stars from farther', 'Pull stars from farther'],
]
export const talents = ['Armor', 'Thrust', 'Magnet', 'Power', 'Sling', 'Fortune']
export const sq = (x: number, y: number) => x * x + y * y
export const dist = (a: Point, b: Point) => sq(a.x - b.x, a.y - b.y)
const GRID = 32,
  CELL = 100
const key = (x: number, y: number) => (x & 31) + ((y & 31) << 5)
const difficultyFan = (stage: number) => (stage <= 6 ? 2 : 3)
const threshold = (rank: number) => (rank === 1 ? 34 : Math.min(300, 17 + rank * 7))
const remove = <T>(array: T[], i: number, pool: T[]) => {
  const item = array[i]
  array[i] = array[array.length - 1]
  array.pop()
  pool.push(item)
}

export class GameSimulation {
  readonly plan: ReturnType<typeof flightPlan>
  readonly stage: number
  phase = 1
  breaks = 0
  maxChain = 0
  tip = ''
  private healAt = 0
  private gateAt = 4
  gateEnd = 0
  chainGate = false
  private gateNo = 0
  private escort = 0
  private phaseAt = 0
  private volley = 0
  get rating() {
    return this.status !== 'won' ? 0 : this.maxChain < 2 ? 1 : this.firstEvo < 0 ? 2 : 3
  }
  get bossAge() {
    return this.time - this.bossAt
  }
  get bossName() {
    return this.plan.crown || this.endless
      ? ['Sun King', 'Ember King', 'Frost King', 'Storm King'][this.theme]
      : 'Bubble King'
  }
  theme: number
  readonly endless: boolean
  readonly difficulty: number
  readonly talents: number[]
  status: Status = 'ready'
  ticks = 0
  time = 0
  private carry = 0
  private seed: number
  x = 0
  y = 0
  vx = 0
  vy = 0
  hp: number
  maxHp: number
  rank = 1
  xp = 0
  goal = threshold(1)
  stars = 0
  score = 0
  kills = 0
  combo = 0
  moves = 0
  slings = 0
  // The warm-up's first launch carries a cutting wave and a star magnet.
  // Keep its age and counters in simulation time so pause and replays agree.
  private launchedAt = -100
  private startKills = 0
  private startStars = 0
  get surgeAge() {
    return this.time - this.launchedAt
  }
  get surgeRadius() {
    const t = Math.min(1, this.surgeAge / 0.76)
    return 110 + 320 * (2 * t - t * t)
  }
  get surgePops() {
    return this.kills - this.startKills
  }
  get surgeStars() {
    return this.stars - this.startStars
  }
  firstKill = -1
  firstRank = -1
  firstEvo = -1
  weapons = [1, 0, 0, 0, 0, 0, 0, 0, 0]
  choices: Upgrade[] = []
  private timers = [0, 0, 0, 0, 0, 0]
  anchors: Anchor[] = []
  hook: Anchor | null = null
  angle = 0
  spin = 1
  held = 0
  dash = 0
  invincible = 0
  chain = 0
  buff = 0
  freeze = 0
  lastDash = -100
  mobs: Mob[] = []
  drops: Drop[] = []
  bullets: Bullet[] = []
  boss: Mob | null = null
  events: GameEvent[] = []
  private mobPool: Mob[] = []
  private dropPool: Drop[] = []
  private shotPool: Bullet[] = []
  private grid = new Int32Array(GRID * GRID)
  private id = 0
  private spawnAt = 1
  private lastKill = -1
  private nextElite: number
  private lastWave = 0
  private col = NaN
  private row = NaN
  storm: Point | null = null
  strikeAt = 0
  private nextStorm: number
  private swingRadius = RING
  private doubleStars = 0
  private lastAim = 0
  shots = 0
  impacts = 0
  bladeAngle = 0
  private bossAt: number
  private targetCount = 0
  get cap() {
    return this.stage >= 3 || this.endless ? 6 : 4
  }
  get damage() {
    return (
      (1 + 0.09 * this.talents[3] + 0.105 * (this.rank - 1)) *
      (this.buff > 0 ? (this.chain > 1 ? 3 : 2) : 1)
    )
  }
  get magnet() {
    return (
      (this.dash > 0 ? 305 : this.buff > 0 ? 220 : 138) + this.weapons[8] * 28 + this.talents[2] * 14
    )
  }
  get bladeRadius() {
    return this.weapons[0] === 4 ? 148 : 109
  }
  get fireInterval() {
    return this.buff > 0 || this.weapons[1] === 4 ? 4 : this.rank >= 4 ? 5 : 6
  }
  get coins() {
    return Math.floor(
      (this.stars / 10 + this.kills / 15 + (this.status === 'won' ? (this.plan.reward ? 120 : 60) : 0)) *
        (1 + 0.15 * this.talents[5]),
    )
  }
  constructor(stage = 1, seed = 1, talents: number[] = []) {
    this.stage = Math.max(0, Math.min(MAX_STAGE, Math.floor(stage) || 0))
    this.endless = this.stage === 0
    this.theme = themeFor(this.stage)
    this.plan = flightPlan(this.stage)
    this.difficulty = this.plan.pressure
    if (this.plan.warmup) this.goal = 73
    this.bossAt = this.plan.bossAt
    this.nextElite = this.plan.warmup ? 14 : 8.5
    this.nextStorm = this.plan.warmup ? 16 : 10
    this.talents = Array.from({ length: 6 }, (_, i) => talents[i] || 0)
    this.maxHp = this.hp = 6 + this.talents[0]
    this.seed = seed >>> 0 || 1
    this.refreshAnchors()
    // An open corridor to the first buoy, flanked by two banks of bubbles.
    for (let i = 0; i < 42; i++) {
      const a = (TAU * i) / 42 + (this.random() - 0.5) * 0.09
      let r = 215 + this.random() * 210
      if (Math.abs(a - 5.53) < 0.55) r += 215
      if (i === 19) r = 145
      this.spawn(i % 3 ? 'pink' : 'small', Math.cos(a) * r, Math.sin(a) * r)
    }
    for (let i = 0; i < 18; i++) {
      const a = 2.3 - i * 0.21
      this.star(150 + Math.cos(a) * 141, -148 + Math.sin(a) * 141, 1)
    }
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        r = 198 + this.random() * 165
      this.star(Math.cos(a) * r, Math.sin(a) * r, 1)
    }
  }
  private random() {
    let n = this.seed
    n ^= n << 13
    n ^= n >>> 17
    n ^= n << 5
    this.seed = n >>> 0
    return this.seed / 4294967296
  }
  private emit(type: Effect, at: Point = this, value = 0) {
    const e: GameEvent = { type, x: at.x, y: at.y, value, combo: this.combo }
    if ('kind' in at) {
      e.kind = (at as Mob).kind
      e.variant = (at as Mob).variant
    }
    this.events.push(e)
  }
  start() {
    if (this.status === 'ready') {
      this.status = 'playing'
      this.emit('start')
    }
  }
  private refreshAnchors() {
    const c = Math.round((this.x - 150) / 620),
      r = Math.round((this.y + 148) / 510)
    if (c === this.col && r === this.row) return
    this.col = c
    this.row = r
    this.anchors = []
    for (let i = c - 2; i <= c + 2; i++)
      for (let j = r - 2; j <= r + 2; j++) {
        this.anchors.push({
          x: 150 + 620 * i + 210 * (j % 2),
          y: -148 + 510 * j,
          fast: this.endless
            ? (Math.floor(this.time / 60) + i + j) % 2 === 0
            : this.stage >= 3 && (i + j) % 2 !== 0,
        })
      }
  }
  private spawn(kind: MobKind, x: number, y: number, variant = 0) {
    const d = this.difficulty,
      progress = Math.min(1.5, this.time / this.plan.bossAt)
    const n = this.random()
    const boss = kind === 'king',
      elite = kind === 'elite'
    const radius = boss
      ? 76
      : variant === 4
        ? 25
        : elite
          ? 45
          : kind === 'small'
            ? 19 + n * 5
            : 25 + n * 10
    const strength = 1 + 0.12 * Math.min(5, d - 1) + 0.037 * Math.max(0, d - 6)
    const hp = boss
      ? (this.plan.warmup ? 75 + d * 16 : (195 + d * 21) * (this.plan.crown ? 1.45 : 1)) *
        (this.endless ? 1 + this.time / 240 : 1)
      : (elite ? 16 : kind === 'jelly' ? 3.2 : kind === 'small' ? 0.7 : 1) *
        (1 + progress * 4.4) *
        strength
    const speed = boss ? 87 : elite ? 82 : (kind === 'small' ? 75 : 48) + n * 20
    const m = this.mobPool.pop() || ({} as Mob)
    m.id = ++this.id
    m.hp = m.max = hp
    m.kind = kind
    m.variant = variant
    m.radius = radius
    m.x = x
    m.y = y
    m.hit = 0
    m.next = -1
    m.speed = speed * (0.84 + 0.42 * progress + 0.048 * Math.min(8, d) + 0.016 * Math.max(0, d - 8))
    m.vx = m.vy = 0
    m.cd = 1.4 + n * 2.1
    this.mobs.push(m)
    if (boss) {
      this.boss = m
      this.phase = 1
      this.phaseAt = this.time
      this.volley = 0
      this.bossAt = this.time
      m.cd = 0.85
      this.emit('boss', m)
    }
  }
  private wave() {
    const t = this.time,
      d = this.difficulty
    if (this.endless && t > 0 && this.ticks % 3600 === 0) {
      this.theme = (this.theme + 1) % 4
      this.col = NaN
      this.refreshAnchors()
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4
        this.spawn('elite', this.x + Math.cos(a) * 415, this.y + Math.sin(a) * 415, i)
      }
    }
    if (t >= this.nextStorm) {
      this.storm = { x: this.x, y: this.y }
      this.strikeAt = t + 1.48 - this.difficulty * 0.015
      this.nextStorm = t + Math.max(4.7, 9 - this.difficulty * 0.23)
      this.emit('warning', this.storm)
    }
    if (this.storm && t >= this.strikeAt) {
      if (dist(this.storm, this) < 112 ** 2)
        this.hurt(this.storm, 'Leave the red circle before lightning strikes.')
      this.emit('pulse', this.storm, -112)
      this.storm = null
    }
    if (!this.plan.warmup) this.pincer()
    if (t >= this.bossAt && !this.boss) this.spawn('king', this.x + 120, this.y - 300)
    if (t >= this.nextElite && !this.boss) {
      const escorts = this.plan.elites
      const count = this.plan.hard || (d > 12 && this.escort % 2) ? 2 : 1
      for (let i = 0; i < count; i++) {
        const a = i * Math.PI + this.escort * 1.1
        this.spawn(
          'elite',
          this.x + Math.cos(a) * 338,
          this.y + Math.sin(a) * 338,
          +escorts[this.escort++ % escorts.length],
        )
      }
      this.nextElite = t + 19 - 0.29 * d
    }
    const wave = Math.floor(t / (this.plan.warmup ? 10 : 8 - d * 0.12))
    if (wave !== this.lastWave) {
      this.lastWave = wave
      const wings = this.plan.wings
      const shape = +wings[(wave - 1) % wings.length]
      const count = shape === 4 ? 35 : 10 + Math.floor(d * 0.65)

      for (let i = 0; i < count && this.mobs.length < 245; i++) {
        const a =
          wave * 0.73 +
          (shape === 1
            ? Math.PI * (i % 2) + (i * 0.85) / count
            : shape === 2
              ? ((i % 4) * TAU) / 4 + (i * 0.45) / count
              : (i * TAU) / count)
        const r = shape === 3 ? 296 + i * 9 : shape === 4 ? 332 : 405
        const kind =
          shape === 4
            ? 'small'
            : shape === 2 && i % 4 === 0
              ? 'jelly'
              : shape === 1 && i % 3 === 0
                ? 'bee'
                : 'pink'
        this.spawn(kind, this.x + Math.cos(a) * r, this.y + Math.sin(a) * r)
      }
    }
    if (t < this.spawnAt) return
    this.spawnAt =
      t + 1 / ((4 + Math.min(12, t * 0.064) + Math.min(d, 10) * 0.35) * (this.boss ? 0.6 : 1))
    if (this.mobs.length >= 245) return
    const a = TAU * this.random(),
      r = 420 + this.random() * 190,
      n = this.random()
    const kind =
      d >= 3 && t > 8 && n < 0.09
        ? 'bee'
        : d >= 3 && t > 6 && n < 0.16 + 0.003 * Math.min(16, d - 3)
          ? 'jelly'
          : n < 0.43
            ? 'small'
            : 'pink'
    this.spawn(
      kind,
      this.x + r * Math.cos(a) + this.vx * 0.35,
      this.y + r * Math.sin(a) + this.vy * 0.35,
    )
  }
  // The shield ring follows the pilot. Momentum, not projectile damage,
  // opens it. A successful break vacuums XP and cuts through hostile fire.
  private pincer() {
    const t = this.time
    if (!this.gateEnd && t >= this.gateAt) {
      this.gateNo++
      this.chainGate = this.plan.chainGate && (this.plan.hard || this.gateNo % 2 === 0)
      this.gateEnd = t + (this.chainGate ? 5 : 4)
      const count = 8 + this.theme * 2
      for (let i = 0; i < count; i++) {
        this.spawn('elite', this.x, this.y, 4)
        this.mobs[this.mobs.length - 1].vx = (TAU * i) / count
      }
      this.emit('warning')
    }
    if (!this.gateEnd) return
    const opened = this.dash > 0 && (!this.chainGate || this.chain > 1)
    const left = this.gateEnd - t
    for (const m of this.mobs) {
      if (m.variant !== 4) continue
      const a = m.vx + t * 0.66
      const r = 75 + Math.min(1, left / 3.8) * 212
      m.x = this.x + Math.cos(a) * r
      m.y = this.y + Math.sin(a) * r
      if (opened || left <= 0) {
        m.hp = 0
        if (opened) {
          this.emit('pop', m, m.radius)
          this.star(m.x, m.y, 2)
        } else this.fire(-1 - this.theme, a + Math.PI, 175, 1, m, 1.8)
      }
    }
    if (opened) {
      this.breaks++
      if (!this.endless && this.theme < 3 && this.hp < this.maxHp && this.breaks === 1) {
        this.hp++
        this.emit('cache', this, 1)
      }
      for (const star of this.drops) star.pull = true
      for (const b of this.bullets) if (b.type < 0) b.life = 0
      for (const m of this.mobs)
        if (m.kind !== 'king' && dist(this, m) < 380 ** 2) this.damageMob(m, 500)
      this.emit('pulse', this, 380)
      this.emit('shatter', this, this.chain)
    } else if (left <= 0)
      this.hurt(
        this,
        this.chainGate
          ? 'Link two dashes in 4s to break shields.'
          : 'Dash from a gold ring to shatter shields.',
      )
    else return
    this.gateEnd = 0
    this.gateAt = t + this.plan.gateInterval - 4
  }
  private star(x: number, y: number, value: number) {
    if (this.drops.length >= 360) remove(this.drops, 0, this.dropPool)
    const s = this.dropPool.pop() || ({} as Drop)
    s.x = x
    s.y = y
    s.value = value
    s.age = 0
    s.pull = value > 1
    this.drops.push(s)
  }
  private move(input: Input) {
    const dt = STEP
    this.invincible = Math.max(0, this.invincible - dt)
    this.dash = Math.max(0, this.dash - dt)
    this.buff = Math.max(0, this.buff - dt)
    this.freeze -= dt
    this.bladeAngle =
      (this.bladeAngle + dt * (4.3 + this.weapons[0] * 0.73 + (this.buff > 0 ? 3 : 0))) % TAU
    const mag = Math.sqrt(sq(input.x, input.y))
    if (!this.hook && input.hold && this.time - this.lastDash > 0.56) {
      for (const a of this.anchors) {
        const r2 = dist(this, a)
        if (r2 > RING * RING) continue
        this.hook = a
        this.held = 0
        this.invincible = Math.max(this.invincible, Math.max(0.18, 0.72 - this.difficulty * 0.031))
        this.angle = Math.atan2(this.y - a.y, this.x - a.x)
        this.swingRadius = Math.sqrt(r2)
        this.spin = (this.x - a.x) * input.y - (this.y - a.y) * input.x > 0.001 ? 1 : -1
        if (this.plan.warmup && !this.slings && this.rank === 1) {
          // Close two staggered rows around the first buoy, leaving the swing lane free.
          for (let i = 0; i < 20; i++) {
            const angle = (i * TAU) / 20
            const r = i % 2 ? 365 : 294
            this.spawn(i % 3 ? 'pink' : 'small', a.x + Math.cos(angle) * r, a.y + Math.sin(angle) * r)
          }
        }
        this.emit('hook', a)
        break
      }
    }
    if (this.hook) {
      const a = this.hook
      this.held += dt
      const w = (2.95 + Math.min(1, this.held) * 1.75) * this.spin
      this.angle += w * dt
      this.swingRadius += (195 - this.swingRadius) * dt * 5.5
      this.x = a.x + this.swingRadius * Math.cos(this.angle)
      this.y = a.y + this.swingRadius * Math.sin(this.angle)
      this.vx = -Math.sin(this.angle) * w * this.swingRadius
      this.vy = Math.cos(this.angle) * w * this.swingRadius
      if (input.release || !input.hold || this.held >= 1.65) {
        const v = (a.fast ? 1240 : 990) + Math.min(1, this.held) * 140
        this.vx = -Math.sin(this.angle) * this.spin * v
        this.vy = Math.cos(this.angle) * this.spin * v
        this.chain = this.time - this.lastDash < 4 ? this.chain + 1 : 1
        this.hook = null
        this.slings++
        if (this.plan.warmup && this.slings === 1 && this.rank === 1) {
          this.launchedAt = this.time
          this.startKills = this.kills
          this.startStars = this.stars
        }
        this.maxChain = Math.max(this.maxChain, this.chain)
        this.lastDash = this.time
        if (a.fast) this.doubleStars = this.time + 1.8
        this.dash = 0.41 + 0.024 * this.talents[4]
        this.buff = 1.8
        this.invincible = Math.max(
          this.invincible,
          this.dash + (this.plan.warmup ? 0.75 : Math.max(0.1, 0.73 - this.difficulty * 0.041)),
        )
        this.emit('dash', this, this.chain)
      }
    } else {
      if (this.dash <= 0) {
        const v = (233 + this.talents[1] * 12 + this.weapons[7] * 18) / Math.max(1, mag)
        this.vx += (v * input.x - this.vx) * dt * 10
        this.vy += (v * input.y - this.vy) * dt * 10
      }
      this.x += this.vx * dt
      this.y += this.vy * dt
    }
    this.refreshAnchors()
  }
  private hurt(m: Point, tip: string) {
    if (this.invincible > 0 || this.status !== 'playing') return
    this.hp--
    this.invincible = this.plan.warmup
      ? 7.2
      : this.plan.reward
        ? 2.88
        : this.stage <= 10 && !this.endless
          ? 2.18
          : this.theme < 3
            ? 1.97
            : 1.54
    if (this.hp > 0) this.emit('hit', m)
    else {
      this.tip = tip
      this.status = 'lost'
      this.emit('lost')
    }
  }
  private damageMob(m: Mob, hit: number) {
    if (m.hp <= 0 || m.variant === 4 || this.status === 'lost') return
    if (m.kind === 'king') {
      if (this.phase > 1 && this.time - this.phaseAt < (this.plan.crown ? 2.8 : 1.35)) return
      m.hp -= hit * (this.bossAge > 19 ? 4 : 1)
      const floor = (m.max * (3 - this.phase)) / 3
      if (!this.plan.warmup && this.phase < 3 && m.hp <= floor) {
        m.hp = floor
        this.phase++
        this.phaseAt = this.time
        m.cd = 0.3
        this.emit('pulse', m, -175)
      }
    } else m.hp -= hit * (m.variant === 3 && this.buff <= 0 && this.firstEvo < 0 ? 0.18 : 1)
    this.impacts++
    m.hit = 0.105
    if (m.hp > 0) {
      this.emit('impact', m, m.radius)
      return
    }
    const boss = m.kind === 'king',
      elite = m.kind === 'elite'
    this.combo = this.time - this.lastKill < 0.82 ? this.combo + 1 : 1
    this.lastKill = this.time
    this.kills++
    if (this.firstKill < 0) this.firstKill = this.time
    this.score += (boss ? 1000 : elite ? 200 : 10) * Math.min(5, Math.ceil(this.combo / 5))
    this.emit('pop', m, m.radius)
    this.star(m.x, m.y, boss ? 60 : elite ? 16 : 1)
    if (elite || boss) {
      const heal = this.time >= this.healAt && this.hp < this.maxHp
      this.emit('cache', m, +heal)
      if (heal) {
        this.healAt =
          this.time +
          (this.plan.hard ? (this.theme ? 26 : 14) : this.theme === 3 ? 30 : this.theme > 0 ? 16 : 4)
        this.hp = Math.min(this.maxHp, this.hp + 1)
      }
      for (const s of this.drops) s.pull = true
    }
    if (boss) {
      this.boss = null
      if (this.endless) this.bossAt = this.time + 50
      else {
        this.status = 'won'
        this.emit('won')
      }
    }
  }
  private fire(
    type: number,
    angle: number,
    speed: number,
    damage: number,
    at: Point = this,
    life = 1.15,
  ) {
    if (this.bullets.length >= 340) return
    const b = this.shotPool.pop() || ({} as Bullet)
    b.type = type
    b.vx = speed * Math.cos(angle)
    b.vy = speed * Math.sin(angle)
    b.x = at.x
    b.y = at.y
    b.damage = damage
    b.life = life
    b.target = -1
    b.turn = type === -3 ? (at.x > this.x ? 0.012 : -0.012) : 0
    this.bullets.push(b)
  }
  private barrage(m: Mob, a: number) {
    const p = this.phase,
      crown = this.plan.crown || this.endless
    const n = this.plan.warmup ? 6 : 6 + p * 2 + this.theme * 2
    const type = -1 - this.theme
    const offset = this.volley++ * 0.42
    for (let k = 0; k < n; k++) {
      const aim = a + (k * TAU) / n
      this.fire(type, aim + (p === 1 ? 0 : offset), this.theme === 1 ? 248 : 158 + 14 * p, 1, m, 3)
      if (crown && p > 1 && k % 3 === 0) this.fire(-1, aim - offset, 212, 1, m, 2.6)
    }
    if (p === 3) for (let k = -2; k <= 2; k++) this.fire(-2, a + k * 0.18, 280, 1, m, 1.9)
    m.cd = this.plan.warmup ? 2.2 : 1.95 - p * 0.25 - (crown ? 0.23 : 0)
  }
  private enemies() {
    this.grid.fill(-1)
    let nearest = 1e8
    const power = this.damage,
      blades = this.weapons[0],
      reach = this.bladeRadius
    this.targetCount = 0
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i]
      // Keep indices stable for the grid until all projectile contacts are resolved.
      if (m.hp <= 0 || m.variant === 4) continue
      let dx = this.x - m.x,
        dy = this.y - m.y,
        r = Math.sqrt(dx * dx + dy * dy) || 0.001
      const boss = m.kind === 'king',
        heavy = boss || m.kind === 'elite'
      if (r > (heavy ? 680 : 840)) {
        const a = this.random() * TAU
        r = heavy ? 450 : 550
        dx = Math.cos(a) * r
        dy = Math.sin(a) * r
        m.x = this.x - dx
        m.y = this.y - dy
      }
      m.hit -= STEP
      m.cd -= STEP
      let speed = m.speed * (this.freeze > 0 && !boss ? 0.32 : 1)
      // A trailing boss must close the gap even against continuous circling.
      if (boss && !this.endless && this.bossAge > 10) {
        speed += Math.min(475, (this.bossAge - 10) * 24)
        if (r > 285) speed += 170
      }
      if (m.kind === 'bee' || m.variant === 1) {
        if (m.cd <= 0) {
          m.vx = (dx / r) * (m.variant === 1 ? 540 : 395)
          m.vy = (dy / r) * (m.variant === 1 ? 540 : 395)
          m.cd = 3.5
        }
        if (m.cd < 0.58) speed = 0
        if (m.cd > 3) {
          m.x += m.vx * STEP
          m.y += m.vy * STEP
          speed = 0
        }
      }
      if (m.kind === 'jelly' || m.variant === 2 || boss) {
        if (r < 210 && !(boss && this.bossAge > 14)) speed *= 0.17
        if (m.cd <= 0 && r < 520) {
          const a = Math.atan2(dy, dx)
          if (boss) this.barrage(m, a)
          else {
            const count = m.variant === 2 ? 7 : difficultyFan(this.difficulty)
            for (let k = 0; k < count; k++)
              this.fire(
                m.variant === 2 ? -3 : -1 - this.theme,
                a + (k - (count - 1) * 0.5) * 0.34,
                this.theme === 1 ? 220 : this.theme === 3 ? 200 : 153,
                1,
                m,
                3.1,
              )
            m.cd = m.variant === 2 ? 2.2 : 4.5
          }
        }
      }
      m.x += (dx / r) * speed * STEP
      m.y += (dy / r) * speed * STEP
      if (r < nearest || (boss && r < 680)) {
        nearest = boss ? 0 : r
        this.lastAim = Math.atan2(-dy, -dx)
      }
      if (r < 530 || boss) this.targetCount++
      if (!heavy && this.surgeAge < 0.76 && r < this.surgeRadius + m.radius) {
        this.damageMob(m, 200)
        continue
      }
      if (r < reach + m.radius + 10) {
        if (this.dash > 0) this.damageMob(m, boss ? power * 1.1 : 200)
        else if (m.hit <= 0 && Math.abs(r - reach) < m.radius + 15)
          this.damageMob(m, power * (0.4 + blades * 0.26))
        if (m.hp > 0 && r < m.radius + 23) {
          this.hurt(
            m,
            boss
              ? 'Dash across the King, then turn away.'
              : m.kind === 'bee' || m.variant === 1
                ? 'Sidestep when the bee flashes.'
                : m.variant === 3
                  ? 'Dash to crack armor or evolve a weapon.'
                  : 'Hold into a gold ring, then launch through crowds.',
          )
          if (!heavy) this.damageMob(m, 200)
          else if (!boss) {
            m.x -= (dx / r) * 80
            m.y -= (dy / r) * 80
          }
        }
      }
      const h = key(Math.floor(m.x / CELL), Math.floor(m.y / CELL))
      m.next = this.grid[h]
      this.grid[h] = i
    }
  }
  private attack() {
    for (let i = 1; i < 6; i++) this.timers[i] -= STEP
    const p = this.damage,
      a = this.lastAim,
      w = this.weapons
    // Base rotor fires on a fixed tick cadence, even while turning or
    // crossing an empty lane. Tailwind widens the spread into a fast fan.
    if (this.ticks >= this.timers[0]) {
      const interval = this.fireInterval
      this.timers[0] = this.ticks + interval
      const angle = a + Math.sin(this.shots * 2.4) * (this.buff > 0 ? 0.11 : 0.06)
      const damage = this.boss && !this.endless && this.bossAge > 19 ? 1.52 : 0.46
      this.fire(this.boss ? 4 : 0, angle, 745, damage * p)
      this.shots++
      this.emit('shot', this, angle)
    }
    if (!this.targetCount) return
    for (let i = 1; i < this.cap; i++) {
      const n = w[i]
      if (!n || this.timers[i] > 0) continue
      this.timers[i] = [0, 0.51, 1.24, 2.3, 0.92, 3.7][i] * (1.09 - 0.102 * n)
      if (i === 3 || i === 5) {
        const radius = i === 5 ? (n === 4 ? 440 : 255) : n === 4 ? 380 : 182
        if (i === 5) this.freeze = 1.55
        for (const m of this.mobs)
          if (dist(m, this) < radius * radius) this.damageMob(m, p * (1 + n * 0.56))
        this.emit('pulse', this, i === 5 ? -radius : radius)
      } else {
        const count = i === 1 ? n + 1 : n === 4 ? 3 : 1
        for (let j = 0; j < count; j++)
          this.fire(
            i === 1 && n === 4 ? 4 : i,
            a + (j - (count - 1) * 0.5) * 0.26,
            i === 2 ? 495 : 735,
            p * (1 + n * 0.36),
          )
      }
    }
  }
  private projectiles() {
    for (let j = this.bullets.length - 1; j >= 0; j--) {
      const b = this.bullets[j]
      b.life -= STEP
      if (b.type === 2 && b.life < 0.66) {
        const dx = this.x - b.x,
          dy = this.y - b.y,
          d = Math.sqrt(dx * dx + dy * dy) || 1
        b.vx = (dx / d) * 620
        b.vy = (dy / d) * 620
        if (d < 28) b.life = 0
      }
      if (b.turn) {
        const x = b.vx
        b.vx -= b.vy * b.turn
        b.vy += x * b.turn
      }
      b.x += b.vx * STEP
      b.y += b.vy * STEP
      if (b.type < 0) {
        if (b.life > 0 && dist(b, this) < (b.type === -4 ? 41 : 34) ** 2) {
          this.hurt(
            b,
            this.boss
              ? 'Dash through the volley between waves.'
              : b.type === -3
                ? 'Turn inside the curved ice shots.'
                : 'Glide sideways across the jelly shots.',
          )
          b.life = 0
        }
      } else {
        const x = Math.floor(b.x / CELL),
          y = Math.floor(b.y / CELL)
        for (let u = x - 1; u <= x + 1 && b.life > 0; u++)
          for (let v = y - 1; v <= y + 1 && b.life > 0; v++) {
            let index = this.grid[key(u, v)]
            while (index !== -1) {
              const m = this.mobs[index]
              if (m.hp > 0 && m.id !== b.target && dist(m, b) < (m.radius + 10) ** 2) {
                b.target = m.id
                this.damageMob(m, b.damage)
                if (b.type < 2) {
                  b.life = 0
                  break
                }
              }
              index = m.next
            }
          }
      }
      if (b.life <= 0) remove(this.bullets, j, this.shotPool)
    }
    for (let i = this.mobs.length - 1; i >= 0; i--)
      if (this.mobs[i].hp <= 0) remove(this.mobs, i, this.mobPool)
  }
  private collect() {
    const mag = this.magnet
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const s = this.drops[i]
      s.age += STEP
      const dx = this.x - s.x,
        dy = this.y - s.y,
        d2 = dx * dx + dy * dy
      if (d2 < mag * mag || this.surgeAge < 1.45) s.pull = true
      if (s.pull) {
        if (d2 < 35 ** 2) {
          const reward = s.value * (this.time < this.doubleStars ? 2 : 1)
          this.stars += reward
          this.xp += reward
          this.emit('star', s, reward)
          remove(this.drops, i, this.dropPool)
        } else {
          const k = Math.min(
            1,
            ((this.surgeAge < 1.65 ? 1350 : this.dash > 0 ? 1680 : 800) * STEP) / Math.sqrt(d2),
          )
          s.x += dx * k
          s.y += dy * k
        }
      } else if (d2 > 1200 ** 2 || s.age > 30) remove(this.drops, i, this.dropPool)
    }
    // Never interrupt a swing or its launch with a modal.
    if (this.surgeAge < 2.35) return
    if (this.status === 'playing' && this.xp >= this.goal && !this.hook && this.dash <= 0) this.upgrade()
  }
  private upgrade() {
    if (this.firstRank < 0) this.firstRank = this.time
    this.xp -= this.goal
    this.rank++
    this.goal = threshold(this.rank)
    const options: number[] = []
    for (let i = 0; i < this.cap; i++)
      if (this.weapons[i] < 3 || (this.time >= this.plan.evolveAt && this.weapons[i] === 3))
        options.push(i)
    if (this.rank > 2 || options.length < 3) {
      if (this.hp < this.maxHp || options.length < 3) options.push(6)
      if (this.weapons[7] < 12 || options.length < 3) options.push(7)
      if (this.weapons[8] < 12 || options.length < 3) options.push(8)
    }
    const ready = options.find((i) => i < 6 && this.weapons[i] === 3)
    if (ready !== undefined) options.splice(options.indexOf(ready), 1)
    this.choices = []
    const add = (id: number) => this.choices.push({ id, tier: this.weapons[id] + 1 })
    if (ready !== undefined) add(ready)
    else if (options.includes(0) && this.weapons[0] < 3) add(options.splice(options.indexOf(0), 1)[0])
    while (this.choices.length < 3) {
      const idx = Math.floor(this.random() * options.length)
      add(options.splice(idx, 1)[0])
    }
    this.carry = 0
    this.status = 'choice'
    this.emit('rank')
  }
  choose(index: number) {
    if (this.status !== 'choice' || !this.choices[index]) return
    const { id, tier } = this.choices[index]
    if (id === 6) {
      this.hp = Math.min(this.maxHp, this.hp + 2)
      this.invincible = 4
    } else if (tier > 12) this.buff += 6
    else this.weapons[id] = tier
    const evo = id < 6 && tier === 4
    if (evo) {
      if (this.firstEvo < 0) {
        this.firstEvo = this.time
        this.hp = Math.min(this.maxHp, this.hp + 1)
      }
      for (const m of this.mobs)
        if (m.kind !== 'king' && dist(m, this) < 510 ** 2) this.damageMob(m, 500)
    }
    this.emit(evo ? 'evolve' : 'pick', this, id)
    this.choices = []
    this.status = 'playing'
    this.invincible = Math.max(0.95, this.invincible)
  }
  tick(dt: number, input: Input) {
    if (this.status !== 'playing') return
    this.carry += Math.max(0, Math.min(dt, 0.05))
    while (this.carry + 1e-9 >= STEP && this.status === 'playing') {
      this.carry -= STEP
      this.ticks++
      this.time = this.ticks * STEP
      this.move(input)
      this.wave()
      this.enemies()
      if (this.status !== 'playing') break
      this.attack()
      this.projectiles()
      this.collect()
    }
  }
}
