import type { Bug, CoreState, Die, Enemy, GameEvent, Item, Kind, Move, Point } from './types'

export const PRICE = 25
const STEP = 1 / 30
const shape: Record<Kind, number[][]> = {
  cannon: [
    [0, 0],
    [1, 0],
  ],
  fan: [
    [0, 0],
    [1, 0],
  ],
  shield: [
    [0, 0],
    [0, 1],
    [1, 1],
  ],
  coil: [[0, 0]],
  frost: [
    [0, 0],
    [0, 1],
  ],
  magnet: [[0, 0]],
}
export function cells(i: Item): Point[] {
  return shape[i.kind].map(([dx, dy]) => ({ x: i.x + dx, y: i.y + dy }))
}
// Extend the bottom row first, then open column five top to bottom.
// A width change cannot put an equipped toy back behind a lock.
export function unlocked(s: CoreState, x: number, y: number) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x < s.cols &&
    y < s.rows &&
    (x < 4 ? 4 * y + x : 20 + y) < s.capacity
  )
}
export function pointsAt(d: Die, p: Point) {
  const dx = Math.abs(d.x - p.x),
    dy = Math.abs(d.y - p.y)
  switch (d.pattern) {
    case 'row':
      return dy === 0 && dx > 0
    case 'vertical':
      return !dx && dy === 1
    case 'horizontal':
      return !dy && dx === 1
    case 'cross':
      return dx + dy === 1
    case 'diagonal':
      return dx === 1 && dy === 1
  }
}
export function isAttack(i: Item) {
  return i.kind !== 'magnet' && i.kind !== 'shield'
}
export const attack: Record<Kind, [number, number]> = {
  cannon: [18, 1.08],
  fan: [7, 0.6],
  coil: [12, 0.93],
  frost: [9, 0.79],
  shield: [0, 0],
  magnet: [0, 0],
}
export const boost = (d: Die) => 1 + d.pips / 6
export const dieLabel = (d: Die) =>
  d.effect === 'speed'
    ? d.pips === 6
      ? '×2 SPD'
      : '+' + Math.round((100 * d.pips) / 6) + '% SPD'
    : d.effect === 'crit'
      ? '×2 CRIT'
      : 'PULSE'
export const bossStrikes = [0.32, 0.55] as const
export function movement(kind: Bug) {
  return kind === 'rush' ? 0.173 : kind === 'boss' ? 0.071 : kind === 'armor' ? 0.093 : 0.117
}
type Gun = { i: Item; power: number; delay: number; cd: number; crit: number; pulse: number }
type Missile = { g: Gun; enemy: Enemy; ttl: number }
function emptyState(level: number, seed: number): CoreState {
  return {
    level,
    wave: 1,
    maxLevels: 20,
    status: 'prep',
    hearts: 3,
    coins: 0,
    score: 0,
    combo: 0,
    moves: 0,
    elapsedSec: 0,
    rows: 4,
    cols: 4,
    capacity: 16,
    slots: 1,
    items: [{ kind: 'shield', id: 'shield', rank: 1, x: 0, y: 2 }],
    dice: [],
    enemies: [],
    kills: 0,
    count: 0,
    spawned: 0,
    upcoming: 'jelly',
    guards: 0,
    seed,
    buys: 0,
  }
}

// Difficulty scales health; speed, armor and spawn order depend on the wave.
export function difficulty(level: number) {
  if (level <= 5) return 3.2 + (level - 1) * 0.12
  if (level <= 12) return 3.85 + (level - 6) * 0.012
  return 4.31 + (level - 13) * 0.011 + Math.max(0, level - 20) * 0.22
}
export class GameSimulation {
  s: CoreState
  onEvent?: (e: GameEvent) => void
  private rng = 1
  private guns: Gun[] = []
  private missiles: Missile[] = []
  private nextSpawn = 0
  private residue = 0
  private comboTime = 0
  private coinsPerKill = 2
  private order: string[] = []
  private checkpoint?: string
  snapshot() {
    return JSON.stringify({ state: this.s, rng: this.rng, order: this.order })
  }
  restore(text: string) {
    const { state, rng, order } = JSON.parse(text)
    if (
      state.status !== 'prep' ||
      !Array.isArray(order) ||
      !Number.isInteger(rng) ||
      !Number.isInteger(state.wave) ||
      state.wave < 1 ||
      state.wave > 8 ||
      state.capacity !== Math.min(25, 16 + (state.wave - 1) * 2) ||
      state.cols !== (state.capacity > 20 ? 5 : 4) ||
      state.rows !== Math.ceil(state.capacity / state.cols) ||
      !Array.isArray(state.enemies) ||
      state.enemies.length > 0 ||
      state.count !== (state.wave === 1 ? 9 : 10 + 2 * state.wave) ||
      !Number.isInteger(state.level) ||
      state.level < 1 ||
      !Array.isArray(state.dice) ||
      state.dice.length !== 3 ||
      !state.dice.every(
        (d: Die, k: number) =>
          d.id === 'die' + k &&
          d.effect === ['speed', 'crit', 'pulse'][k] &&
          ['cross', 'vertical', 'horizontal', 'row', 'diagonal'].includes(d.pattern) &&
          Number.isInteger(d.pips) &&
          d.pips >= 3 &&
          d.pips <= 6,
      ) ||
      !Array.isArray(state.items) ||
      !state.items.every((i: Item) => Object.hasOwn(shape, i.kind) && [1, 2, 3].includes(i.rank))
    )
      throw Error('Invalid save')
    const taken = new Set<number>()
    for (const gear of [...state.items, ...state.dice]) {
      if (gear.x === -1 && gear.y === -1) continue
      for (const p of gear.kind ? cells(gear) : [gear]) {
        const k = p.y * state.cols + p.x
        if (!unlocked(state, p.x, p.y) || taken.has(k)) throw Error('Invalid equipment placement')
        taken.add(k)
      }
    }
    this.s = state
    this.order = order
    this.rng = rng
    this.residue = 0
  }

  constructor(level = 1, seed = 1) {
    this.s = emptyState(Math.max(1, Math.floor(level)), seed)
    this.prepare()
  }
  private random() {
    this.rng = (Math.imul(1664525, this.rng) + 1013904223) >>> 0
    return this.rng / 4294967296
  }
  private prepare() {
    const s = this.s,
      w = s.wave
    this.rng = (s.seed + Math.imul(w, 0x7bb267) + Math.imul(s.level, 0x1f17)) >>> 0
    const hard = s.level >= 6
    this.order = []
    s.status = 'prep'
    s.hearts = 3
    s.guards = s.kills = s.spawned = s.elapsedSec = s.combo = s.buys = 0
    s.enemies = []
    s.slots = s.level >= 13 ? 2 : 1
    s.capacity = Math.min(25, 16 + (w - 1) * 2)
    s.cols = s.capacity > 20 ? 5 : 4
    s.rows = Math.ceil(s.capacity / s.cols)
    s.count = w === 1 ? 9 : 10 + 2 * w
    s.upcoming =
      w === 8
        ? 'boss'
        : w === 4
          ? 'rush'
          : w % 2 === 0
            ? 'armor'
            : hard && w >= 3
              ? 'spit'
              : w > 1
                ? 'rush'
                : 'jelly'
    s.items = s.items.filter((i) => i.x >= 0)
    const other: Kind[] = hard
      ? ['coil', 'frost', 'magnet', 'fan', 'cannon', 'shield']
      : ['coil', 'fan', 'cannon', 'shield']
    const kits: Kind[][] = [
      ['cannon', 'fan'],
      ['cannon', 'cannon'],
      ['coil', 'fan'],
      [hard ? 'frost' : 'coil', 'cannon'],
      ['cannon', hard ? 'magnet' : 'shield'],
      ['fan', 'coil'],
      [hard ? 'frost' : 'cannon', 'fan'],
      ['cannon', 'coil'],
    ]
    const kit = kits[w - 1].slice()
    if (w >= 5 && this.random() > 0.45) kit[1] = other[Math.floor(this.random() * other.length)]
    kit.forEach((kind, k) =>
      s.items.push({ kind, x: -1, y: -1, id: 'gear' + w + '-' + k, rank: w >= 6 && k === 0 ? 2 : 1 }),
    )
    s.dice = Array.from({ length: 3 }, (_, k): Die => {
      const pips = w === 1 && k === 0 ? 6 : 3 + Math.floor(this.random() * 4)
      const r = this.random()
      const pattern =
        k === 0
          ? w > 1 && hard && r < 0.36
            ? 'diagonal'
            : 'cross'
          : k === 1
            ? hard && r < 0.65
              ? 'row'
              : 'horizontal'
            : hard && r < 0.48
              ? 'diagonal'
              : r < 0.65
                ? 'cross'
                : 'vertical'
      return { x: -1, y: -1, id: 'die' + k, pips, pattern, effect: k === 0 ? 'speed' : k === 1 ? 'crit' : 'pulse' }
    })
  }
  links(i: Item) {
    if (i.x < 0) return []
    const tiles = cells(i)
    return this.s.dice.filter((d) => d.x >= 0 && tiles.some((p) => pointsAt(d, p)))
  }
  itemAt(x: number, y: number) {
    return this.s.items.find((i) => i.x >= 0 && shape[i.kind].some(([a, b]) => i.x + a === x && i.y + b === y))
  }
  valid(x: number, y: number) {
    return unlocked(this.s, x, y)
  }
  check(id: string, x: number, y: number): Move {
    const s = this.s
    if (s.status !== 'prep') return 'bad'
    const i = s.items.find((a) => a.id === id)
    const d = s.dice.find((a) => a.id === id)
    if (!i && !d) return 'bad'
    if (x === -1 && y === -1 && (i ?? d)!.x >= 0) return 'return'
    if (!this.valid(x, y)) return 'bad'
    const target = this.itemAt(x, y)
    if (i && target && i !== target && target.kind === i.kind && target.rank === i.rank && i.rank < 3)
      return 'merge'
    const tiles = i ? cells({ ...i, x, y }) : [{ x, y }]
    for (const t of tiles) {
      if (!this.valid(t.x, t.y)) return 'bad'
      const occupant = this.itemAt(t.x, t.y)
      if (occupant && occupant !== i) return 'bad'
      if (i && s.dice.some((a) => a.x === t.x && a.y === t.y)) return 'bad'
    }
    return 'put'
  }
  place(id: string, x: number, y: number): Move {
    const move = this.check(id, x, y)
    if (move === 'bad') return move
    const s = this.s,
      i = s.items.find((a) => a.id === id)
    if (move === 'merge') {
      this.itemAt(x, y)!.rank++
      s.items = s.items.filter((a) => a !== i)
    } else if (i) {
      i.x = x
      i.y = y
    } else {
      this.order = this.order.filter((v) => v !== id)
      const d = s.dice.find((a) => a.id === id)!
      const old = s.dice.find((a) => a !== d && a.x === x && a.y === y)
      if (x >= 0) {
        const drop = old?.id ?? (this.order.length >= s.slots ? this.order[0] : null)
        if (drop) {
          const out = s.dice.find((a) => a.id === drop)!
          out.x = out.y = -1
          this.order = this.order.filter((v) => v !== drop)
        }
        this.order.push(id)
      }
      d.x = x
      d.y = y
    }
    s.moves++
    return move
  }
  buy() {
    const s = this.s
    if (s.status !== 'prep' || s.coins < PRICE || s.items.filter((i) => i.x < 0).length >= 3 || s.buys >= 2)
      return false
    s.coins -= PRICE
    const kind: Kind = s.buys === 0 ? 'cannon' : 'coil'
    s.items.push({ id: 'extra' + s.wave + '-' + s.buys++, kind, rank: 1, x: -1, y: -1 })
    return true
  }
  start() {
    const s = this.s
    if (s.status !== 'prep' || !s.items.some((i) => i.x >= 0 && isAttack(i))) return false
    this.checkpoint = this.snapshot()
    this.guns = []
    this.missiles = []
    this.coinsPerKill = 2
    this.residue = this.nextSpawn = this.comboTime = 0
    for (const i of s.items) {
      if (i.x < 0) continue
      const links = this.links(i)
      const resonance = links.length > 1 && i.rank === 3
      if (i.kind === 'shield') {
        s.guards += i.rank + links.length
        continue
      }
      if (i.kind === 'magnet') {
        this.coinsPerKill += i.rank + links.length
        continue
      }
      let power = attack[i.kind][0] * [0, 1, 2.3, 5.2][i.rank],
        delay = attack[i.kind][1],
        crit = 0.12,
        pulse = 0
      for (const d of links) {
        if (d.effect === 'speed') delay /= boost(d)
        if (d.effect === 'crit') crit += 0.1 * d.pips
        if (d.effect === 'pulse') pulse += 0.12 * d.pips
      }
      if (resonance) {
        power *= 1.5
        delay *= 0.7
      }
      this.guns.push({ i, power, delay, crit, pulse, cd: 0.12 + this.guns.length * 0.065 })
    }
    s.status = 'battle'
    return true
  }
  retry() {
    if (!this.checkpoint) return
    this.restore(this.checkpoint)
  }
  next() {
    if (this.s.status !== 'won') return false
    if (this.s.wave === 8) {
      this.s = emptyState(this.s.level + 1, this.s.seed)
    } else this.s.wave++
    this.prepare()
    return true
  }
  private emit(type: GameEvent['type'], e?: Enemy, g?: Gun, damage = 0, crit = false) {
    this.onEvent?.({ type, p: e?.p ?? 0, id: g?.i.id ?? '', damage, crit, combo: this.s.combo })
  }
  // Let the renderer queue the correct enemies before they enter firing range.
  incoming(n: number): Bug {
    const s = this.s,
      w = s.wave
    let kind: Bug = n % 3 === 1 ? 'jelly' : s.upcoming
    if (w === 8) kind = n === s.count - 5 ? 'boss' : n % 3 === 0 ? 'armor' : 'rush'
    if (n % 5 === 3 && w > 2 && s.level >= 6) kind = 'rush'
    return kind
  }
  interval() {
    return this.s.wave === 1 ? 1.1 : 1.24 - 0.065 * this.s.wave
  }
  private spawn() {
    const s = this.s,
      w = s.wave,
      n = s.spawned++,
      kind = this.incoming(n)
    const factor = { boss: s.level >= 13 ? 8.4 : 4, armor: 1.44, rush: 0.76, jelly: 1, spit: 1.05 }[kind]
    const hp = Math.ceil(
      (w === 1 ? 23 : 26 + 12 * (w - 2)) *
        factor *
        (w === 1 ? 1 + Math.min(19, s.level - 1) * 0.065 : difficulty(s.level)),
    )
    s.enemies.push({ kind, p: 0.09, id: n, hp, maxHp: hp, slow: 0, hit: 0, shot: false })
    this.nextSpawn += this.interval()
  }
  private hurt(e: Enemy, amount: number, g: Gun, crit: boolean) {
    const s = this.s
    if (e.hp <= 0) return
    e.hit = 1
    if (g.i.kind === 'frost') e.slow = 1.8
    if (g.i.kind === 'fan' && !(s.level >= 13 && e.kind === 'boss')) e.p = Math.max(0.1, e.p - 0.012)
    e.hp -= amount
    if (e.hp <= 0) {
      s.kills++
      s.coins += this.coinsPerKill
      s.score += 10
      s.combo = this.comboTime > 0 ? s.combo + 1 : 1
      this.comboTime = 1.85
      this.emit('kill', e, g, this.coinsPerKill, crit)
    }
    this.emit('hit', e, g, amount, crit)
  }
  private impact(g: Gun, e: Enemy) {
    if (e.hp <= 0) return
    const crit = this.random() < g.crit
    const amount = Math.round(g.power * (crit ? 2 : 1))
    this.hurt(e, amount, g, crit)
    const splash = g.pulse + (g.i.kind === 'coil' ? 0.5 : 0)
    if (splash > 0) {
      let hits = 0
      for (const other of this.s.enemies) {
        if (other !== e && other.hp > 0 && Math.abs(e.p - other.p) < 0.32) {
          this.hurt(other, Math.round(amount * splash), g, false)
          if (++hits === 2) break
        }
      }
    }
  }
  private step() {
    const s = this.s
    s.elapsedSec += STEP
    this.nextSpawn -= STEP
    this.comboTime -= STEP
    if (this.nextSpawn <= 0 && s.spawned < s.count) this.spawn()
    for (let n = this.missiles.length - 1; n >= 0; n--) {
      const m = this.missiles[n]
      if ((m.ttl -= STEP) <= 0) {
        this.impact(m.g, m.enemy)
        this.missiles.splice(n, 1)
      }
    }
    let front: Enemy | undefined
    for (let k = s.enemies.length - 1; k >= 0; k--) {
      const e = s.enemies[k]
      if (e.hp <= 0) {
        s.enemies.splice(k, 1)
        continue
      }
      const was = e.p
      e.p += movement(e.kind) * STEP * (e.slow > 0 ? (e.kind === 'boss' && s.level >= 13 ? 0.85 : 0.48) : 1)
      e.slow = Math.max(0, e.slow - STEP)
      e.hit = Math.max(0, e.hit - STEP * 7)
      // Armored kings wind up two piercing attacks. A quick kill preserves all hearts.
      if (s.level >= 13 && e.kind === 'boss' && bossStrikes.some((at) => was < at && e.p >= at)) {
        s.hearts--
        this.emit('hurt', e, undefined, 1)
        if (!s.hearts) {
          s.status = 'lost'
          this.emit('fail', e)
          return
        }
      }
      if (e.p >= 1 || (e.kind === 'spit' && e.p >= 0.72 && !e.shot)) {
        if (s.guards > 0 && e.kind !== 'boss') {
          s.guards--
          this.emit('block', e)
        } else {
          s.hearts = Math.max(0, s.hearts - (e.kind === 'boss' ? 3 : 1))
          this.emit('hurt', e, undefined, e.kind === 'boss' ? 3 : 1)
        }
        if (s.hearts === 0) {
          s.status = 'lost'
          this.emit('fail', e)
          return
        }
        e.shot = true
        if (e.p >= 1) {
          e.hp = 0
          s.enemies.splice(k, 1)
          continue
        }
      }
      if (!front || e.p > front.p) front = e
    }
    for (const g of this.guns) {
      g.cd = Math.max(-STEP, g.cd - STEP)
      if (front && g.cd <= 0) {
        this.emit('shoot', front, g)
        this.missiles.push({ g, enemy: front, ttl: 0.14 })
        g.cd += g.delay
      }
    }
    if (!front && s.spawned === s.count) {
      s.status = 'won'
      s.coins += 10
      s.score += s.hearts === 3 ? 150 : 100
      this.emit('win')
    }
  }
  tick(dt: number) {
    if (this.s.status !== 'battle') return
    this.residue += Math.min(0.05, Math.max(0, dt))
    while (this.residue + 1e-10 >= STEP && this.s.status === 'battle') {
      this.residue -= STEP
      this.step()
    }
  }
}
