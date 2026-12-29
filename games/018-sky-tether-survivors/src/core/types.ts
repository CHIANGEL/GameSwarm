export interface Point {
  x: number
  y: number
}
export interface InteractiveTarget extends Point {
  id: string
  label: string
  radius: number
}
export type Status = 'ready' | 'playing' | 'choice' | 'won' | 'lost'
export type MobKind = 'pink' | 'small' | 'bee' | 'jelly' | 'elite' | 'king'
export interface Mob extends Point {
  kind: MobKind
  variant: number
  id: number
  hp: number
  max: number
  radius: number
  speed: number
  hit: number
  cd: number
  vx: number
  vy: number
  next: number
}
export interface Drop extends Point {
  value: number
  pull: boolean
  age: number
}
export interface Bullet extends Point {
  type: number
  life: number
  vx: number
  vy: number
  damage: number
  target: number
  turn: number
}
export type Effect =
  | 'start'
  | 'pop'
  | 'star'
  | 'hook'
  | 'dash'
  | 'hit'
  | 'rank'
  | 'pick'
  | 'evolve'
  | 'pulse'
  | 'warning'
  | 'boss'
  | 'won'
  | 'lost'
  | 'shot'
  | 'impact'
  | 'shatter'
  | 'cache'
export interface GameEvent extends Point {
  kind?: MobKind
  variant?: number
  type: Effect
  value: number
  combo: number
}
export interface Anchor extends Point {
  fast: boolean
}
export interface Upgrade {
  id: number
  tier: number
}
export interface Input extends Point {
  hold: boolean
  release: boolean
}
