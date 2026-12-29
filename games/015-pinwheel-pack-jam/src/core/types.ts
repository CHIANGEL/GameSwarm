export interface Point {
  x: number;
  y: number;
}
export interface InteractiveTarget extends Point {
  id: string;
  label: string;
  radius: number;
  kind?: number;
  legal?: boolean;
  packs?: number;
}
export type Order = number[];
export type Status = 'playing' | 'won' | 'lost';
export interface Board {
  level: number;
  goal: number;
  packed: number;
  moves: number;
  limit: number;
  cells: Order[];
  locks: number[];
  hidden: number[];
  stock: number[];
  reserve: Order[];
  wave: number;
  waveStart?: number;
  priority: number;
  status: Status;
}
export type Move = { cell: number; hand: Order };
export type Change =
  | { type: 'fly'; from: number; to: number; kind: number; count: number }
  | { type: 'pack'; cell: number; kind: number; bonus: boolean }
  | { type: 'unlock'; cell: number }
  | { type: 'refill' };
export interface Outcome {
  next: Board;
  events: Change[];
  move: Move;
}
