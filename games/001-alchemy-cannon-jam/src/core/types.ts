export type AlchemyColor = 'red' | 'green' | 'blue' | 'amber';
export type GameStatus = 'playing' | 'won' | 'lost';
export type GateSide = 'top' | 'bottom' | 'left' | 'right';
export type AxisLock = 'horizontal' | 'vertical' | null;
export interface Position { r: number; c: number }
export interface CellOffset { dr: number; dc: number }
/** An empty gateId indicates a setup slide to the target anchor. */
export interface HintMove { blockId: string; gateId: string; targetR: number; targetC: number }
export interface MoveRequest extends HintMove {
  path?: Position[];
  viaDrag?: boolean;
  /** Solver choices retain the BFS distance without the waypoint array. */
  distance?: number;
}
export interface DrainPath extends Omit<HintMove, 'blockId'> { path: Position[] }

export interface BoardBlock extends Position {
  id: string;
  color: AlchemyColor;
  cells: CellOffset[];
  ammo: number;
  iceCount: number;
  hasKey: boolean;
  axisLock: AxisLock;
  draining?: boolean;
}

export interface BoardGate {
  id: string;
  side: GateSide;
  start: number;
  span: number;
  color: AlchemyColor;
  locked: boolean;
}

export interface CannonSlot {
  id: string;
  slotIndex: number;
  color: AlchemyColor;
  ammo: number;
  maxAmmo: number;
  fireCooldown: number;
  state: 'charging' | 'firing' | 'waiting';
  chargeProgress: number;
  chargeDuration?: number;
  sourceGateId: string;
  lastTargetVoxelId: string | null;
}

export interface GolemVoxel {
  id: string;
  gx: number;
  gy: number;
  gz: number;
  color: AlchemyColor;
  alive: boolean;
  hp: number;
  depthFromSurface: number;
  layer: number;
  part: 'head' | 'torso' | 'arm_l' | 'arm_r' | 'leg_l' | 'leg_r' | 'core' | 'ear' | 'accent' | 'base';
  accent?: 'eye' | 'nose' | 'cheek' | 'cherry' | 'flame' | 'sprinkle' | 'bill' | null;
}

type VoxelHit = { voxelId: string; color: AlchemyColor; gx: number; gy: number; gz: number };
export type SimEvent =
  | {
      type: 'block_moved'; blockId: string; fromR: number; fromC: number; toR: number; toC: number;
      path: Position[]; slideSec: number;
    }
  | {
      type: 'sand_drain'; blockId: string; gateId: string; color: AlchemyColor; slotIndex: number;
      cells: Position[]; cellsLocal: CellOffset[]; ammo: number; hasKey: boolean; axisLock: AxisLock;
      path: Position[]; exitSide: GateSide; exitVector: CellOffset; slideSec: number; suctionSec: number;
    }
  | { type: 'cannon_charged'; slotIndex: number; color: AlchemyColor }
  | ({ type: 'cannon_fire'; slotIndex: number; combo: number } & VoxelHit)
  | ({ type: 'voxel_shatter'; damagePopup: number } & VoxelHit)
  | { type: 'cannon_empty'; slotIndex: number; color: AlchemyColor }
  | { type: 'ice_melt'; blockId: string; remainingIce: number }
  | { type: 'gate_unlock'; gateId: string }
  | { type: 'slot_jam_warn'; occupiedSlots: number }
  | { type: 'level_won'; level: number; score: number }
  | { type: 'level_lost'; level: number };

export interface LevelDef {
  level: number;
  name: string;
  sculptureTheme: 'corgi' | 'cupcake' | 'sundae' | 'pineapple' | 'cake' | 'duck' | 'dino' | 'luckycat';
  bounds3d: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
  fireInterval: number;
  rows: number;
  cols: number;
  maxSlots: number;
  blocks: Array<Omit<BoardBlock, 'draining'>>;
  gates: BoardGate[];
  golemVoxels: Array<Omit<GolemVoxel, 'alive' | 'hp'>>;
  tutorialHint?: { blockId: string; gateId: string };
  tools: { undo: number; melt: number; hint: number };
}

export interface CoreState {
  level: number;
  maxLevels: number;
  levelName: string;
  sculptureTheme: LevelDef['sculptureTheme'];
  bounds3d: LevelDef['bounds3d'];
  fireInterval: number;
  turntableAngle: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  autoRotateResumeIn: number;
  needsRotate: boolean;
  status: GameStatus;
  score: number;
  moves: number;
  initialBlockCount: number;
  hintsUsed: number;
  undosUsed: number;
  meltsUsed: number;
  combo: number;
  maxCombo: number;
  idleSinceHitSec: number;
  efficiencyBonus: number;
  starsEarned: 0 | 1 | 2 | 3;
  elapsedSec: number;
  rows: number;
  cols: number;
  maxSlots: number;
  blocks: BoardBlock[];
  gates: BoardGate[];
  cannons: Array<CannonSlot | null>;
  golemVoxels: GolemVoxel[];
  totalVoxels: number;
  remainingVoxels: number;
  exposedColorCounts: Record<AlchemyColor, number>;
  frontFacingColorCounts: Record<AlchemyColor, number>;
  tools: LevelDef['tools'];
  hintMove: HintMove | null;
  tutorialActive: boolean;
  canUndo: boolean;
}

export interface Voxel3DStats {
  total: number;
  remaining: number;
  exposedByColor: Record<AlchemyColor, number>;
  frontFacingByColor: Record<AlchemyColor, number>;
  turntableAngle: number;
  autoRotate: boolean;
  needsRotate: boolean;
}

export interface InteractiveTarget {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface CoreActionResult {
  accepted: boolean;
  clearedCount: number;
  combo: number;
  status: GameStatus;
}
