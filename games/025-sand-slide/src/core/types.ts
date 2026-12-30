export type Point = { x: number; y: number };
export type Side = 'left' | 'right' | 'top' | 'bottom';
export type Gate = { side: Side; start: number; size: number };
export type Piece = Point & {
  id: number;
  color: number;
  cells: Point[];
  w: number;
  h: number;
};
export interface Board {
  cols: number;
  rows: number;
  pieces: Piece[];
  gates: Gate[];
}
export interface Route {
  park?: boolean;
  id: number;
  path: Point[];
  turns: number;
}
export interface InteractiveTarget extends Point {
  id: number;
  radius: number;
  color: number;
  path: Point[];
  gate: Point;
  park: boolean;
}
export type Pour = {
  piece: Piece;
  outlet: Point;
  age: number;
  duration: number;
  combo: number;
};
export type CoreState = Board & {
  level: number;
  waveTier: 'intro' | 'peaked' | 'threshold' | 'breather';
  maxLevels: number;
  status: 'playing' | 'draining' | 'won';
  moves: number;
  total: number;
  combo: number;
  bestCombo: number;
  elapsed: number;
  score: number;
  pours: Pour[];
};
