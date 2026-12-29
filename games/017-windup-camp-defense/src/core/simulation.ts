import { chapter, comboGoal, counter, counterPower, dieNames, formation, LEVELS, mission } from './campaign'
export { counter, mission } from './campaign'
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
    !(s.locks & (1 << (5 * y + x)))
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
// One wound-up charge is metered into individual projectiles. Eight health
// units per original unit keep armor and splash rounding at pellet precision.
export const rounds = { cannon: 8, fan: 6, coil: 7, frost: 6, shield: 0, magnet: 0 }
const HP_SCALE = 8
export const FLIGHT = 4 * STEP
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
  return kind === 'mini'
    ? 0.145
    : kind === 'rush'
      ? 0.208
      : kind === 'boss'
        ? 0.071
        : kind === 'armor'
          ? 0.093
          : 0.117
}
type Gun = { i: Item; bonus: boolean; power: number; delay: number; cd: number; crit: number; pulse: number }
type Missile = { g: Gun; enemy: Enemy; ttl: number }
function emptyState(level: number, seed: number): CoreState {
  return {
    level,
    wave: 1,
    maxLevels: LEVELS,
    status: 'prep',
    hearts: 3,
    coins: level % 5 === 0 && level <= LEVELS ? PRICE : 0,
    score: 0,
    bounty: 0,
    streakPrize: 0,
    peakCombo: 0,
    campCombo: 0,
    missedCounters: 0,
    combo: 0,
    moves: 0,
    elapsedSec: 0,
    rows: 4,
    cols: 4,
    capacity: 16,
    locks: 0,
    perfect: 0,
    counters: 0,
    children: 0,
    slots: 1,
    items: [{ kind: 'shield', id: 'shield', rank: 1, x: 0, y: 2 }],
    dice: [],
    enemies: [],
    shots: 0,
    hits: 0,
    kills: 0,
    count: 0,
    spawned: 0,
    upcoming: 'jelly',
    guards: 0,
    seed,
    buys: 0,
  }
}

// A fixed set of rivets per route plus new pockets opened in order.
// Positions use a permanent five-column stride, even while the pack is 4x4.
export function packSize(level: number, wave: number) {
  const tag = mission(level).tag
  const pins = level <= 2 || tag === 'BONUS' ? 0 : tag === 'HARD' ? 3 : level >= 11 ? 2 : 1
  const rim = [3, 13, 2, 18, 11, 17, 5, 12]
  let locks = 0
  for (let i = 0; i < pins; i++) locks |= 1 << rim[(level + i * 3) % rim.length]
  const size = Math.min(25, 16 + (wave - 1) * (pins ? 1 : 2))
  for (let i = size; i < 25; ++i) locks |= 1 << (i < 20 ? 20 + i - 16 : 4 + 5 * (i - 20))
  return { locks, capacity: size - pins, cols: size > 20 ? 5 : 4, rows: size > 16 ? 5 : 4 }
}
export const difficulty = (level: number) => mission(level).pressure
// The first king arrives at the bend with two 16 HP plates. Each mounted
// weapon knocks one off before FIGHT. Derive this from the pack so undo,
// re-packing, retries and restored checkpoints cannot farm extra damage.
export const atGate = (s: CoreState) => s.level === 1 && s.wave === 1
export const GATE_POSITION = 0.57
export function gatePlates(s: CoreState) {
  return atGate(s) ? Math.max(0, 2 - s.items.filter((i) => i.x >= 0 && isAttack(i)).length) : 0
}
const waveCount = (level: number, wave: number) => (level < 3 ? 6 + wave : wave === 1 ? 9 : 10 + wave * 2)
export const countersWave = (sim: GameSimulation) =>
  sim.s.items.some((i) => isAttack(i) && sim.links(i).some((d) => d.effect === counter(sim.s)))
export function recap(sim: GameSimulation) {
  const s = sim.s
  const effect = dieNames[counter(s)]
  if (!countersWave(sim)) return 'Aim ' + effect + ' at your strongest cannon'
  if (
    s.items.some(
      (i) =>
        i.rank < 3 &&
        isAttack(i) &&
        s.items.some((j) => j !== i && j.x >= 0 && j.kind === i.kind && j.rank === i.rank),
    )
  )
    return 'Merge matching weapons for more firepower'
  if (s.slots === 2 && !s.items.some((i) => i.rank === 3 && sim.links(i).length === 2 && isAttack(i)))
    return 'Aim both dice at a rank 3 weapon'
  if (s.coins >= PRICE && s.buys < 2) return 'Shop for a spare, then merge it'
  if (s.upcoming === 'boss') return 'Piercing ignores shields. Boost more guns'
  if (s.upcoming === 'split') return 'Boost a coil to hit both halves'
  return 'Move ' + effect + ' to link more weapons'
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
      !Object.entries(packSize(state.level, state.wave)).every(([key, value]) => state[key] === value) ||
      !Array.isArray(state.enemies) ||
      state.enemies.length > 0 ||
      state.count !== waveCount(state.level, state.wave) ||
      state.upcoming !== formation(state.level, state.wave) ||
      state.slots !== (state.level >= 21 ? 2 : 1) ||
      order.length > state.slots ||
      new Set(order).size !== order.length ||
      !order.every((id: string) => state.dice.some((d: Die) => d.id === id && d.x >= 0)) ||
      state.dice.filter((d: Die) => d.x >= 0).length !== order.length ||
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

  // Reconstruct derived fields instead of trusting an older pack shape.
  restoreProgress(text: string) {
    const { state, rng, order } = JSON.parse(text)
    const { level, seed, wave } = state
    if (![level, seed, wave].every(Number.isSafeInteger) || level < 1 || wave < 1 || wave > 8)
      throw Error('Invalid progress')
    const fresh = new GameSimulation(level, seed)
    fresh.s.wave = wave
    fresh.prepare()
    const s = fresh.s
    for (const key of [
      'moves',
      'buys',
      'score',
      'coins',
      'perfect',
      'counters',
      'campCombo',
      'missedCounters',
    ] as const)
      if (Number.isSafeInteger(state[key]) && state[key] >= 0) s[key] = state[key]
    const items: Item[] = state.items
    const dice: Die[] = state.dice
    if (
      new Set(items.map((i) => i.id)).size !== items.length ||
      items.some((i) => !/^(shield|(gear|extra)[1-8]-[01])$/.test(i.id) || !Object.hasOwn(shape, i.kind))
    )
      throw Error('Invalid gear')
    const saved = items.map(({ id, x, y }) => ({ id, x, y }))
    const packed = [...order].map((id) => dice.find((d) => d.id === id)!)
    s.items = items.map((i) => ({ ...i, x: -1, y: -1 }))
    s.dice = dice.map((d) => ({ ...d, x: -1, y: -1 }))
    const reflow = []
    for (const p of saved)
      if (p.x >= 0) {
        if (fresh.check(p.id, p.x, p.y) === 'put') fresh.place(p.id, p.x, p.y)
        else reflow.push(p.id)
      }
    for (const id of reflow) {
      let placed = false
      for (let i = 0; i < 25; i++) {
        const x = i % 5,
          y = Math.floor(i / 5)
        if (fresh.check(id, x, y) === 'put') {
          fresh.place(id, x, y)
          placed = true
          break
        }
      }
      if (!placed && s.items.filter((i) => i.x < 0).length > 3) {
        // Old packs could be larger. Refund overflow instead of hiding tray items.
        const item = s.items.find((i) => i.id === id)!
        s.items.splice(s.items.indexOf(item), 1)
        s.coins += PRICE * 2 ** (item.rank - 1)
      }
    }
    for (const d of packed.slice(-s.slots)) fresh.place(d.id, d.x, d.y)
    if (s.items.filter((i) => i.x < 0).length > 3) throw Error('Tray overflow')
    s.moves = state.moves ?? 0
    this.restore(JSON.stringify({ state: s, rng, order: fresh.order }))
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
    const hard = s.level >= 11
    this.order = []
    s.status = 'prep'
    s.hearts = 3
    s.bounty = s.peakCombo = s.streakPrize = 0
    s.guards = s.shots = s.hits = s.kills = s.spawned = s.elapsedSec = s.combo = s.buys = 0
    s.enemies = []
    s.slots = s.level >= 21 ? 2 : 1
    Object.assign(s, packSize(s.level, w))
    s.count = waveCount(s.level, w)
    s.children = 0
    s.upcoming = formation(s.level, w)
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
          ? w > 1 && s.level >= 6 && r < 0.36
            ? 'diagonal'
            : 'cross'
          : k === 1
            ? s.level >= 6 && r < 0.65
              ? 'row'
              : 'horizontal'
            : s.level >= 6 && r < 0.48
              ? 'diagonal'
              : r < 0.65
                ? 'cross'
                : 'vertical'
      return {
        x: -1,
        y: -1,
        id: 'die' + k,
        pips,
        pattern,
        effect: k === 0 ? 'speed' : k === 1 ? 'crit' : 'pulse',
      }
    })
  }
  links(i: Item) {
    if (i.x < 0) return []
    const tiles = cells(i)
    return this.s.dice.filter((d) => d.x >= 0 && tiles.some((p) => pointsAt(d, p)))
  }
  itemAt(x: number, y: number) {
    return this.s.items.find(
      (i) => i.x >= 0 && shape[i.kind].some(([a, b]) => i.x + a === x && i.y + b === y),
    )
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
    if (x === -1 && y === -1 && (i ?? d)!.x >= 0)
      return i && s.items.filter((j) => j.x < 0).length >= 3 ? 'bad' : 'return'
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
  // A targeted swap wins over the oldest socket. Share the decision with
  // the drag preview so it never promises a third link.
  displacedDie(id: string, x: number, y: number) {
    if (x < 0) return
    const other = this.s.dice.find((a) => a.id !== id && a.x === x && a.y === y)
    if (other) return other
    if (this.order.includes(id) || this.order.length < this.s.slots) return
    return this.s.dice.find((a) => a.id === this.order[0])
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
      const out = this.displacedDie(id, x, y)
      this.order = this.order.filter((v) => v !== id)
      const d = s.dice.find((a) => a.id === id)!
      if (x >= 0) {
        if (out) {
          out.x = out.y = -1
          this.order = this.order.filter((v) => v !== out.id)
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
        if (d.effect === counter(s)) power *= counterPower(s)
        if (d.effect === 'speed') delay /= boost(d)
        if (d.effect === 'crit') crit += 0.1 * d.pips
        if (d.effect === 'pulse') pulse += 0.12 * d.pips
      }
      if (resonance) {
        power *= 1.2
        delay *= 0.85
      }
      const n = rounds[i.kind]
      this.guns.push({
        i,
        bonus: links.some((d) => d.effect === counter(s)),
        power: (power * HP_SCALE) / n,
        delay: delay / n,
        crit,
        pulse,
        cd: 0.04 + (this.guns.length % 5) * 0.017,
      })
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
    this.onEvent?.({
      type,
      enemyId: e?.id ?? -1,
      bug: e?.kind,
      p: e?.p ?? 0,
      id: g?.i.id ?? '',
      damage,
      crit,
      combo: this.s.combo,
    })
  }
  // Let the renderer queue the correct enemies before they enter firing range.
  incoming(n: number): Bug {
    const s = this.s,
      w = s.wave
    if (atGate(s)) return n === 0 ? 'boss' : n % 3 === 1 ? 'rush' : 'jelly'
    // Split escorts raise the attainable streak from 21 to 25 and finally 28.
    if (comboGoal(s)) return n % 2 ? 'split' : 'armor'
    if (w === 8) {
      if (n === s.count - 5) return 'boss'
      if (s.level === 1 && n % 2 === 0) return 'split'
      if (s.level >= 11 && n % 6 === 2) return 'spit'
      if (s.level >= 21 && n % 6 === 4) return 'split'
      return n % 3 === 0 ? 'armor' : 'rush'
    }
    if (n % 3 !== 1) return s.upcoming
    if (w > 1 && s.level >= 11) return formation(s.level, w - 1)
    if (s.level >= 6 && w > 2) return n % 2 === 0 ? 'rush' : 'jelly'
    return 'jelly'
  }
  interval() {
    if (this.s.level <= 2) return 0.66
    return this.s.wave === 1 ? 0.86 : 1.13 - 0.06 * this.s.wave
  }
  private spawn() {
    const s = this.s,
      w = s.wave,
      n = s.spawned++,
      kind = this.incoming(n)
    const factor = {
      boss: (s.level % 10 === 0 ? 6 : 4) + chapter(s.level),
      armor: 1.48,
      rush: 0.75,
      jelly: 1,
      spit: 0.97,
      split: 0.61,
      mini: 0.24,
    }[kind]
    const hp =
      HP_SCALE *
      Math.ceil(
        (w === 1
          ? s.level < 3
            ? 16
            : 9 * Math.min(3.9, difficulty(s.level))
          : (26 + 12 * (w - 2)) * difficulty(s.level)) * factor,
      )
    const leader = kind === 'boss' && atGate(s)
    s.enemies.push({
      kind,
      p: leader ? GATE_POSITION : 0.09,
      id: n,
      hp: leader ? (32 + 16 * gatePlates(s)) * HP_SCALE : hp,
      maxHp: hp,
      slow: 0,
      hit: 0,
      shot: false,
    })
    this.nextSpawn += this.interval()
  }
  private hurt(e: Enemy, amount: number, g: Gun, crit: boolean) {
    const s = this.s
    if (e.hp <= 0) return
    s.hits++
    e.hit = 1
    if (e.kind === 'armor' && !crit) amount = Math.max(1, Math.round(amount * 0.82))
    if (g.i.kind === 'frost') e.slow = 1.8
    if (g.i.kind === 'fan' && !(s.level >= 10 && e.kind === 'boss'))
      e.p = Math.max(0.1, e.p - 0.012 / rounds.fan)
    e.hp -= amount
    if (e.hp <= 0) {
      if (e.kind === 'split') {
        for (const offset of [-0.035, 0.035]) {
          const hp = Math.ceil(e.maxHp * 0.22)
          s.enemies.push({
            kind: 'mini',
            p: e.p + offset,
            id: s.count + s.children++,
            hp,
            maxHp: hp,
            slow: 0,
            hit: 0,
            shot: false,
          })
        }
      }
      s.kills++
      s.coins += this.coinsPerKill
      // The kill belongs to the firing toy, including its splash damage.
      // An adjacent counter on an idle toy cannot earn a bounty.
      if (g.bonus) s.bounty += 10
      s.score += g.bonus ? 20 : 10
      s.combo = this.comboTime > 0 ? s.combo + 1 : 1
      s.peakCombo = Math.max(s.peakCombo, s.combo)
      const goal = comboGoal(s)
      if (goal && !s.streakPrize && s.combo === goal && this.guns.some((gun) => gun.bonus)) {
        s.streakPrize = goal * 10
        s.score += s.streakPrize
      }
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
      if ((m.ttl -= STEP) <= 1e-10) {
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
      e.p += movement(e.kind) * STEP * (e.slow > 0 ? (e.kind === 'boss' && s.level >= 10 ? 0.85 : 0.48) : 1)
      e.slow = Math.max(0, e.slow - STEP)
      e.hit = Math.max(0, e.hit - STEP * 7)
      // Armored kings wind up two piercing attacks. A quick kill preserves all hearts.
      if (s.level >= 10 && e.kind === 'boss' && bossStrikes.some((at) => was < at && e.p >= at)) {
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
        s.shots++
        this.emit('shoot', front, g)
        this.missiles.push({ g, enemy: front, ttl: FLIGHT })
        g.cd += g.delay
      }
    }
    if (!front && s.spawned === s.count) {
      s.status = 'won'
      if (s.hearts === 3) s.perfect++
      if (countersWave(this)) s.counters++
      else s.missedCounters |= 1 << (s.wave - 1)
      s.campCombo = Math.max(s.campCombo, s.peakCombo)
      s.coins += 15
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
