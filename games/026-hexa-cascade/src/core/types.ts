export interface InteractiveTarget {
  id: string; label: string; x: number; y: number; radius: number;
}
export type Stack = number[]; // bottom to top
export interface CoreState {
  level: number; maxLevels: number; status: 'playing' | 'won' | 'lost'; zen: boolean;
  score: number; goal: number; moves: number; combo: number; bestChain: number;
  flips: number; elapsedSec: number; seed: number; refills: number; shuffles: number;
  waveTier: import("./levels.ts").WaveTier | "zen";
  board: Stack[]; tray: Stack[]; queues: Stack[][]; initialStacks:number; maxPop:number; bonus:number; remainingTiles:number;
}
export type Group = {at:number; color:number; count:number}
export type Step =
  | ({kind:"finale"; index:number; total:number; seconds:number; groups:Group[]; piles:Stack[]} & Group)
  | {kind: 'drop'; at: number; stack: Stack}
  | {kind: 'fly'; at: number; from: number; color: number; count: number}
  | {kind: 'clear'; at: number; color: number; count: number}
  | {kind: 'deal'; additions: {at:number,stack:Stack}[]}
export type Point = {x: number; y: number}
