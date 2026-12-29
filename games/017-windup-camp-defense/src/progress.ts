import { SaveManager, type SaveDebug } from '../../../shared/save-sdk'
import { GameSimulation } from './core/simulation'
import type { CoreState } from './core/types'

const emptyRun = {
  runLevel: 0,
  wave: 1,
  coins: 0,
  score: 0,
  perfect: 0,
  counters: 0,
  campCombo: 0,
  missedCounters: 0,
  moves: 0,
  buys: 0,
  seed: 1,
  rng: 0,
  gear: '',
  dice: '',
  order: '',
}
const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  stars: '0'.repeat(40),
  campRecords: '0'.repeat(40 * 5),
  ...emptyRun,
}
export type Progress = typeof defaults
type Snapshot = { state: CoreState; rng: number; order: string[] }

// Keep just the mutable prep fields. The core rebuilds wave rules and board dimensions.
function pack({ state: s, rng, order }: Snapshot) {
  return {
    currentLevel: s.level,
    runLevel: s.level,
    wave: s.wave,
    coins: s.coins,
    score: s.score,
    perfect: s.perfect ?? 0,
    counters: s.counters ?? 0,
    campCombo: s.campCombo ?? 0,
    missedCounters: s.missedCounters ?? 0,
    moves: s.moves,
    buys: s.buys,
    seed: s.seed,
    rng,
    gear: s.items.map((i) => [i.id, i.kind, i.rank, i.x, i.y].join(',')).join(';'),
    dice: s.dice.map((d) => [d.id, d.effect, d.pattern, d.pips, d.x, d.y].join(',')).join(';'),
    order: order.join(','),
  }
}

const integer = (value: number, min = 0) => Math.max(min, Math.min(Number.MAX_SAFE_INTEGER, Math.trunc(value)))

export const save = new SaveManager<Progress>({
  gameId: '017-windup-camp-defense',
  schemaVersion: 1,
  defaults,
  legacyMigrate(readLocal) {
    const raw = readLocal('windup-camp-v1')
    if (!raw) return null
    const old = JSON.parse(raw)
    const snapshot: Snapshot = JSON.parse(old.game)
    const s = snapshot.state
    if (s.status !== 'prep' || !Number.isSafeInteger(s.level) || s.level < 1) return null
    return {
      ...pack(snapshot),
      soundEnabled: old.muted !== true,
      hapticsEnabled: old.haptics !== false,
      tutorialCompleted: old.skipped === true,
    }
  },
  normalize(p) {
    p.currentLevel = integer(p.currentLevel, 1)
    p.highestUnlockedLevel = Math.max(p.currentLevel, integer(p.highestUnlockedLevel))
    p.stars = p.stars.slice(0, 40).replace(/[^0-3]/g, '0').padEnd(40, '0')
    // Five decimal digits per camp. Old saves inherit empty personal bests.
    p.campRecords = p.campRecords.slice(0, 200).replace(/[^0-9]/g, '0').padEnd(200, '0')
    // A patch to the level alone must not carry over the previous level's loadout.
    if (p.runLevel && p.runLevel !== p.currentLevel) Object.assign(p, emptyRun)
    p.wave = integer(p.wave, 1)
    p.coins = integer(p.coins)
    p.score = integer(p.score)
    p.bestScore = Math.max(p.score, integer(p.bestScore))
    p.perfect = integer(p.perfect)
    p.counters = integer(p.counters)
    p.campCombo = Math.min(255,integer(p.campCombo))
    p.missedCounters = integer(p.missedCounters) & 255
    p.moves = integer(p.moves)
    p.buys = integer(p.buys)
    if (!Number.isSafeInteger(p.seed)) p.seed = defaults.seed
    p.rng = p.rng >>> 0
    return p
  },
})

export function readRun(): GameSimulation | undefined {
  const p = save.get()
  if (!p.runLevel && !p.coins) return
  // Bound work before splitting corrupt input. A full pack and its dice fit well under 2 KiB.
  if (p.gear.length + p.dice.length + p.order.length > 2048) return
  try {
    const sim = new GameSimulation(p.currentLevel, p.seed)
    sim.s.coins = p.coins
    if (!p.runLevel) return sim
    const { wave, score, perfect, counters, campCombo, missedCounters, moves, buys, rng } = p
    const items = p.gear.split(';').map((row) => {
      const [id, kind, rank, x, y] = row.split(',')
      return { id, kind, rank: Number(rank), x: Number(x), y: Number(y) }
    })
    const dice = p.dice.split(';').map((row) => {
      const [id, effect, pattern, pips, x, y] = row.split(',')
      return { id, effect, pattern, pips: Number(pips), x: Number(x), y: Number(y) }
    })
    const state = { ...sim.s, wave, score, perfect, counters, campCombo, missedCounters, moves, buys, items, dice }
    const order = p.order ? p.order.split(',') : []
    sim.restoreProgress(JSON.stringify({ state, rng, order }))
    // The core may have moved or refunded old gear. The SDK ignores identical checkpoints.
    writeRun(sim)
    return sim
  } catch {
    // A damaged checkpoint can still restart at save.get().currentLevel.
    return undefined
  }
}

export function writeRun(sim: GameSimulation): void {
  if (sim.s.status === 'prep') save.patch(pack(JSON.parse(sim.snapshot())))
}

export function saveDebug(apply: (reload: boolean) => void): SaveDebug<Progress> {
  const runKeys = Object.keys(emptyRun) as (keyof typeof emptyRun)[]
  // Let the core supply level-specific starting coins, loadout and dice.
  const fresh = (level: number) => pack(JSON.parse(new GameSimulation(integer(level, 1)).snapshot()))
  return {
    get: () => save.get(),
    meta: () => save.meta(),
    flush: () => save.flush(),
    jumpToLevel(currentLevel) {
      if (!Number.isFinite(currentLevel)) return
      save.patch(fresh(currentLevel))
      apply(true)
    },
    patch(changes) {
      const before = save.get()
      const n = changes?.currentLevel
      const level = n !== undefined && Number.isFinite(n) ? integer(n, 1) : before.currentLevel
      const startsRun = !before.runLevel && runKeys.some((k) => {
        const value = changes?.[k]
        return typeof value === typeof before[k] && value !== before[k] &&
          (typeof value === 'string' || Number.isFinite(value))
      })
      if (level !== before.currentLevel || startsRun) {
        changes = { ...fresh(level), ...changes }
      }
      if (!save.patch(changes)) return
      const after = save.get()
      apply(before.currentLevel !== after.currentLevel || runKeys.some((k) => before[k] !== after[k]))
    },
    reset() {
      save.reset()
      apply(true)
    },
  }
}
