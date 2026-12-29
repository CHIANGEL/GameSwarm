export type GameStatus = 'title' | 'playing' | 'won' | 'lost';

export interface InteractiveTarget {
  id: string;
  label: string;
  /** Normalized board coordinates or screen pixel coordinates mapped by renderer */
  x: number;
  y: number;
  radius: number;
}

export interface CoreState {
  level: number;
  maxLevels: number;
  status: GameStatus;
  score: number;
  moves: number;
  combo: number;
  elapsedSec: number;
}

export interface CoreActionResult {
  accepted: boolean;
  clearedCount: number;
  combo: number;
  status: GameStatus;
}
