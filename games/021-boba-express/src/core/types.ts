import type {WaveTier} from './levels.ts';
export type Direction = -1 | 0 | 1;
export interface Tray {
  id: number;
  color: number;
  cap: number;
  col: number;
  row: number;
  dir: Direction;
  moved: number;
}
export interface Order extends Tray {
  slot: number;
  start: number;
  sent: number;
  filled: number;
  lastHit: number;
  sealed: number;
}
export interface Flight {
  order: Order;
  lane: number;
  start: number;
}
export interface CoreState {
  level: number;
  waveTier: WaveTier;
  maxLevels: number;
  chapter: number;
  cols: number;
  rows: number;
  total: number;
  board: Tray[];
  lanes: number[][];
  feeds: number[];
  orders: Order[];
  flights: Flight[];
  status: 'playing' | 'won' | 'jammed';
  tick: number;
  elapsed: number;
  started: boolean;
  speed: number;
  served: number;
  pearls: number;
  combo: number;
  peak: number;
  rush: number;
  rushes: number;
  lastSeal: number;
  score: number;
}
export type GameEvent = {
  kind: 'tap' | 'blocked' | 'full' | 'pour' | 'hit' | 'snap' | 'rush' | 'send' | 'win' | 'jammed';
  tray?: Tray;
  order?: Order;
};
export interface InteractiveTarget {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  open: boolean;
}
