/**
 * Shared pure-TypeScript data contracts for Voxel Gate Blitz (013-voxel-gate-blitz).
 * ZERO browser DOM, Canvas, Web Audio, or Three.js dependencies allowed in src/core/.
 */

export type GameStatus = 'title' | 'playing' | 'paused' | 'won' | 'lost';
export type GameMode = 'campaign' | 'endless';
export type RunPhase = 'corridor' | 'boss_fight';
export type WeaponTier = 1 | 2 | 3 | 4;

export type WeaponId =
  | 'soda_blaster'
  | 'triple_spread'
  | 'rotary_minigun'
  | 'rainbow_laser';

export type GateOp = 'add' | 'mul' | 'div';

export type BarrelReward =
  | 'weapon_tier_2'
  | 'weapon_tier_3'
  | 'weapon_tier_4'
  | 'weapon_upgrade'
  | 'drones_3'
  | 'power_10';

export type LossReason = 'none' | 'power_depleted' | 'boss_survived';

export type OnboardingCueReason =
  | 'default'
  | 'collect_flipped_gate'
  | 'missed_gate_retry'
  | 'missed_barrel_retry'
  | 'boss_sweep'
  | 'boss_sweep_left'
  | 'boss_sweep_right';

export interface InteractiveTarget {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface GatePanel {
  id: string;
  side: 'single' | 'left' | 'right';
  op: GateOp;
  value: number;
  minValue: number;
  maxValue: number;
  shotsPerIncrement: number;
  shotProgress: number;
  isPositive: boolean;
  hitFlashTimer: number;
  flipAnimTimer: number;
  /** X bounds in track coordinates [-4, +4], dynamically updated for split gates */
  minX: number;
  maxX: number;
}

export interface GateRow {
  id: string;
  z: number;
  kind: 'single' | 'pair';
  dynamicSplit: boolean;
  /** Current divider X position for pair gates */
  splitX: number;
  splitPushPerDmg: number;
  /** Optional lateral oscillation for Lv 11+ moving gates */
  moveAmp: number;
  moveSpeed: number;
  movePhase: number;
  consumed: boolean;
  consumedPanelId: string | null;
  panels: GatePanel[];
}

export interface WeaponBarrel {
  id: string;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  reward: BarrelReward;
  label: string;
  rollSpeed: number;
  rollAngle: number;
  destroyed: boolean;
  passed: boolean;
  hitFlashTimer: number;
}

export interface VoxelCell {
  idx: number;
  gx: number;
  gy: number;
  gz: number;
  /** Local offset relative to structure (centerX, 0, z) */
  localX: number;
  localY: number;
  localZ: number;
  /** World coordinates */
  worldX: number;
  worldY: number;
  worldZ: number;
  hp: number;
  maxHp: number;
  /** Index into S018 toy voxel palette (0..7) */
  colorId: number;
  alive: boolean;
  hitFlash: number;
}

export interface VoxelStructure {
  id: string;
  kind: 'wall' | 'boss';
  name: string;
  centerX: number;
  z: number;
  voxelSize: number;
  width: number;
  height: number;
  depth: number;
  voxels: VoxelCell[];
  aliveCount: number;
  totalCount: number;
  remainingHp: number;
  maxHp: number;
  passed: boolean;
  hitFlashTimer: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  tier: WeaponTier;
  fromDrone: boolean;
  pierceLeft: number;
  life: number;
}

export type GameEvent =
  | { type: 'shot_fired'; tier: WeaponTier; x: number; z: number; fromDrone: boolean }
  | { type: 'gate_tick'; gateId: string; x: number; z: number; newValue: number; isPositive: boolean; delta: number }
  | { type: 'gate_flipped'; gateId: string; x: number; z: number; newValue: number }
  | { type: 'gate_passed'; gateId: string; x: number; z: number; isPositive: boolean; op: GateOp; value: number; powerAfter: number }
  | { type: 'barrel_hit'; barrelId: string; x: number; z: number; hpRatio: number }
  | { type: 'barrel_destroyed'; barrelId: string; x: number; z: number; reward: BarrelReward; label: string; newTier: WeaponTier }
  | { type: 'weapon_evolved'; tier: WeaponTier; weaponId: WeaponId; label: string }
  | { type: 'voxel_hit'; structureId: string; x: number; y: number; z: number; colorId: number; isBoss: boolean }
  | { type: 'voxel_destroyed'; structureId: string; x: number; y: number; z: number; colorId: number; isBoss: boolean }
  | { type: 'wall_impact'; structureId: string; x: number; z: number; powerLost: number }
  | { type: 'boss_phase_started'; bossName: string; totalVoxels: number }
  | { type: 'boss_defeated'; x: number; z: number; stars: number }
  | { type: 'player_lost'; reason: LossReason; bossRemainingPct: number }
  | { type: 'endless_wave_cleared'; wave: number };

export interface LevelGateDef {
  z: number;
  kind: 'single' | 'pair';
  dynamicSplit?: boolean;
  splitX?: number;
  splitPushPerDmg?: number;
  moveAmp?: number;
  moveSpeed?: number;
  panels: Array<{
    side: 'single' | 'left' | 'right';
    op: GateOp;
    value: number;
    shotsPerIncrement?: number;
    maxValue?: number;
    minX?: number;
    maxX?: number;
  }>;
}

export interface LevelBarrelDef {
  z: number;
  x: number;
  hp: number;
  reward: BarrelReward;
  rollSpeed?: number;
}

export interface LevelWallDef {
  z: number;
  centerX?: number;
  cols: number;
  rows: number;
  depth: number;
  voxelHp: number;
  pattern?: 'rainbow' | 'striped' | 'armored' | 'checker';
}

export type LevelTag = 'normal' | 'hard' | 'relief' | 'boss';

export interface LevelBossDef {
  name: string;
  z: number;
  preset: 'mini_bot' | 'soda_bot' | 'mega_bot' | 'titan_bot' | 'emperor_bot';
  voxelHp: number;
  advanceSpeed: number;
}

export interface LevelDef {
  level: number;
  chapter: 1 | 2 | 3 | 4;
  chapterName: string;
  tag: LevelTag;
  name: string;
  subtitle: string;
  startPower: number;
  startWeapon: WeaponTier;
  runSpeed: number;
  trackLength: number;
  gates: LevelGateDef[];
  barrels: LevelBarrelDef[];
  walls: LevelWallDef[];
  boss: LevelBossDef;
}

export interface CoreState {
  level: number;
  maxLevels: number;
  chapter: 1 | 2 | 3 | 4;
  chapterName: string;
  levelTag: LevelTag;
  mode: GameMode;
  endlessWave: number;
  status: GameStatus;
  phase: RunPhase;
  lossReason: LossReason;
  missedBarrelHpLeft: number | null;
  missedBarrelSide: 'left' | 'right' | null;
  lastPowerLossSource: 'gate' | 'wall' | 'barrel' | null;
  levelName: string;
  score: number;
  bestScore: number;
  moves: number;
  combo: number;
  maxCombo: number;
  stars: number;
  elapsedSec: number;

  // Player & Squad
  playerX: number;
  targetX: number;
  playerZ: number;
  trackLength: number;
  progress: number;
  power: number;
  drones: number;
  weaponTier: WeaponTier;
  weaponId: WeaponId;
  weaponLabel: string;
  fireCooldown: number;
  muzzleFlashTimer: number;

  // Entities
  gateRows: GateRow[];
  barrels: WeaponBarrel[];
  walls: VoxelStructure[];
  boss: VoxelStructure | null;
  projectiles: Projectile[];

  // Counters & Onboarding
  voxelsShattered: number;
  gatesFlipped: number;
  barrelsDestroyed: number;
  bossRemainingPct: number;
  /** 0: flip and collect red gate, 1: blast gold barrel, 2: shatter voxel wall & boss, 3: done */
  onboardingStep: 0 | 1 | 2 | 3;
  onboardingCue: OnboardingCueReason;
  onboardingAchieved: {
    gateFlipped: boolean;
    barrelBroken: boolean;
    bossSwept: boolean;
  };
  onboardingSkipped: boolean;
  rulesModalOpen: boolean;
}
