export type Kind = 'fan' | 'cannon' | 'coil' | 'shield' | 'frost' | 'magnet'
export type Bug = 'jelly' | 'rush' | 'armor' | 'spit' | 'boss' | 'split' | 'mini'
export type Point = { x: number; y: number }
export type Item = Point & { id: string; kind: Kind; rank: number }
export type Die = Point & {
  id: string
  pips: number
  pattern: 'cross' | 'row' | 'diagonal' | 'vertical' | 'horizontal'
  effect: 'speed' | 'crit' | 'pulse'
}
export type Enemy = {
  id: number
  kind: Bug
  p: number
  hp: number
  maxHp: number
  slow: number
  hit: number
  shot: boolean
}
export type GameEvent = {
  type: 'hit' | 'kill' | 'hurt' | 'block' | 'win' | 'fail' | 'shoot'
  p: number
  enemyId: number
  bug?: Bug
  id: string
  damage: number
  crit: boolean
  combo: number
}
export type Move = 'put' | 'merge' | 'bad' | 'return'
export interface CoreState {
  level: number
  wave: number
  maxLevels: number
  status: 'prep' | 'battle' | 'won' | 'lost'
  hearts: number
  coins: number
  score: number
  bounty: number
  streakPrize: number
  peakCombo: number
  campCombo: number
  missedCounters: number
  combo: number
  moves: number
  elapsedSec: number
  rows: number
  cols: number
  capacity: number
  locks: number
  perfect: number
  counters: number
  children: number
  slots: number
  items: Item[]
  dice: Die[]
  enemies: Enemy[]
  shots: number
  hits: number
  kills: number
  count: number
  spawned: number
  upcoming: Bug
  guards: number
  seed: number
  buys: number
}
export type InteractiveTarget = Point & { id: string; label: string; radius: number; w: number; h: number }
