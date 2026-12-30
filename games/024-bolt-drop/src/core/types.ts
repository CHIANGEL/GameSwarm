export type Point = { x: number; y: number };
export type Color = 0 | 1 | 2 | 3 | 4;
export type Shape = 'bar' | 'star' | 'heart' | 'coin' | 'cloud' | 'hex';
export interface Bolt extends Point {
  id: number;
  color: Color;
  removed: boolean;
  covers: number;
}
export interface Plate extends Point {
  id: number;
  layer: number;
  shape: Shape;
  tint: number;
  width: number;
  height: number;
  angle: number;
  outline: Point[];
  bolts: Bolt[];
  inertia: number;
  left: number;
  pivot?: Point;
  omega: number;
  vx: number;
  vy: number;
  age: number;
}
export interface Target extends Point {
  id: number;
  color: Color;
  plate: number;
}
export interface InteractiveTarget extends Target {
  radius: number;
}
export type Box = { color: Color; count: number };
export type Delivery = { color: Color; box: number; hole: number; from?: number; seal?: boolean };
export interface CoreState {
  level: number;
  maxLevels: number;
  layers: number;
  waveTier: 'intro' | 'peaked' | 'threshold' | 'breather';
  status: 'playing' | 'won' | 'full';
  time: number;
  plates: Plate[];
  boxes: (Box | null)[];
  queue: Color[];
  spare: Color[];
  removed: number;
  total: number;
  packed: number;
  drops: number;
  combo: number;
  bestCombo: number;
}
