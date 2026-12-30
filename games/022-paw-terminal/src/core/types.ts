import type { Review } from './boarding.ts';
import type { WaveTier } from './levels.ts';
export interface Pet {
  id: number;
  color: number; // -1 is a VIP
  species: number;
}
export interface Plane {
  id: number;
  lane: number;
  color: number;
  capacity: number;
  seats: number;
  reserved: number;
  gate: number;
  sent: number;
  lastSeat: number;
  captain?: Pet;
}
export interface Runner {
  pet: Pet;
  plane: Plane;
  from: number;
  start: number;
}
export interface CoreState {
  level: number;
  maxLevels: number;
  status: 'playing' | 'won' | 'lost';
  waveTier: WaveTier;
  history: number[];
  spare: number[];
  review?: Review;
  time: number;
  start: number;
  lanes: Plane[][];
  moved: number[];
  queue: Pet[];
  apron: Plane[];
  running: Runner[];
  flights: number;
  boarded: number;
  total: number;
  fleet: number;
  combo: number;
  best: number;
  lastFlight: number;
  vip: number;
}
export interface InteractiveTarget {
  capacity: number;
  id: number;
  x: number;
  y: number;
  radius: number;
  color: number;
  lane: number;
}
export type GameEvent =
  | {
      kind: 'taxi' | 'dock' | 'run' | 'seat' | 'launch';
      plane: Plane;
      pet?: Pet;
    }
  | { kind: 'win' | 'lose' };
