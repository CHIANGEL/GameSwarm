export interface Point {
  x: number
  y: number
}
export interface InteractiveTarget extends Point {
  id: string
  label: string
  radius: number
}

export type Kind = 'jelly' | 'core' | 'boss' | 'ice' | 'ramp' | 'anchor'
export interface Brick extends Point {
  id: number
  hp: number
  max: number
  kind: Kind
  color: number
  flip: boolean
  plate: boolean
  shield: boolean
}
export interface Peg extends Point {
  id: number
  kind: 'star' | 'refresh' | 'note' | 'bolt'
  active: boolean
}
export interface Ball extends Point {
  id: number
  dx: number
  dy: number
  life: number
  next: Contact | null
}
export interface Contact {
  d: number
  nx: number
  ny: number
  brick?: Brick
  peg?: Peg
  exit?: boolean
}
export interface CoreState {
  level: number
  chapter: number
  badge: string
  locked: boolean
  blocked: number
  refreshes: number
  bankHits: number
  bolts: number
  maxLevels: number
  status: 'playing' | 'won' | 'lost'
  endless: boolean
  goal: 'clear' | 'core' | 'boss'
  shots: number
  drop: number
  moves: number
  score: number
  combo: number
  bestCombo: number
  elapsedSec: number
  firing: boolean
  ammo: number
  pending: number
  flyingSec: number
  speed: number
  charge: number
  damage: number
  stars: number
  balls: Ball[]
  bricks: Brick[]
  pegs: Peg[]
}
export type Effect =
  | 'fire'
  | 'launch'
  | 'hit'
  | 'break'
  | 'star'
  | 'refresh'
  | 'note'
  | 'bolt'
  | 'armor'
  | 'boss'
  | 'win'
  | 'fail'
  | 'bounce'
  | 'gold'
  | 'drop'
export interface Impact extends Point {
  type: Effect
  combo: number
  target: number
  color: number
}
