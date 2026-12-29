export type Point = { x: number; y: number }
export interface Circle extends Point {
  r: number
}
export type Kind = 'amber' | 'pearl' | 'egg' | 'medium' | 'stone'
export interface Ball extends Circle {
  id: number
  bank: number
  passed: number
  kind: Kind
  vx: number
  vy: number
  angle: number
  lit: boolean
  awake: boolean
  doubled: boolean
  gone: boolean
}
export type EventType =
  | 'clink'
  | 'gulp'
  | 'grow'
  | 'light'
  | 'bounce'
  | 'double'
  | 'open'
  | 'plug'
  | 'spill'
  | 'win'
  | 'lose'
  | 'reject'
export interface Pulse extends Point {
  type: EventType
  kind?: Kind
  ballId?: number
  strength?: number
  combo: number
}
export interface InteractiveTarget extends Point {
  id: string
  label: string
  radius: number
}
export type Status = 'playing' | 'won' | 'lost'
export interface CoreState {
  level: number
  maxLevels: number
  status: Status
  moves: number
  combo: number
  bestCombo: number
  score: number
  elapsedSec: number
  remainingSec: number | null
  size: number
  mouth: Circle
  energy: number
  goal: number
  eggs: number
  firstEggSec: number
  eggGoal: number
  missed: number
  stars: number
  reason: string
}
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
export const point = (x: number, y: number): Point => ({ x, y })
export function dist2(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2
}
export const WIDTH = 400,
  MOUTH_Y = 592,
  NECK = 532
