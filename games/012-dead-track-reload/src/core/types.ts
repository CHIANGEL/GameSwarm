/**
 * Canonical Shared Types for Dead-Track Reload v2.0 (012-dead-track-reload).
 * 40 Levels · 4 Chapters · Golden Sawtooth Flow · Multi-Phase Bosses · Moving Stalkers.
 * Zero DOM / Three.js dependencies — strictly importable by Node.js headless solvers.
 */

export type LaneIndex = 0 | 1 | 2;
export type WeaponTier = 1 | 2 | 3 | 4;
export type ChapterId = 1 | 2 | 3 | 4;

export type GamePhase = 'title' | 'playing' | 'paused' | 'won' | 'failed';
export type GameMode = 'campaign' | 'endless';
export type LevelFlowTag = 'intro' | 'standard' | 'hard' | 'relief' | 'boss';

export type EntityKind =
  | 'zombie'
  | 'shifter'
  | 'brute'
  | 'barrel'
  | 'crystal'
  | 'ammo_crate'
  | 'weapon_crate'
  | 'evo_gate'
  | 'barricade'
  | 'boss';

export type FailReason =
  | 'barricade'
  | 'zombie'
  | 'shifter'
  | 'brute'
  | 'barrel'
  | 'boss_dry'
  | 'boss_ram'
  | null;

export type TutorialStepId = 'dodge' | 'ricochet' | 'evolve';

export interface ChapterDefinition {
  id: ChapterId;
  name: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
}

export interface TrackEntity {
  id: string;
  kind: EntityKind;
  lane: LaneIndex;
  /** Smooth lateral position in lane units (-1..+1) for moving Stalkers / Boss */
  visualLaneX?: number;
  /** Forward distance along track in world units (player starts at z = 0 and moves toward +z) */
  z: number;
  hp: number;
  maxHp: number;
  /** Payload value (e.g. +3/+4 ammo for ammo_crate, target tier for evo_gate) */
  value: number;
  alive: boolean;
  /** Visual hit flash countdown (seconds) */
  hitFlash: number;
  /** Animation phase seed */
  animPhase: number;
  /** For boss: spans all 3 lanes as a wide target */
  wideTarget?: boolean;
  /** For 'shifter' lane-hopping enemy: target lane & hop trigger state */
  shiftTargetLane?: LaneIndex;
  shiftTriggerDist?: number;
  shiftTelegraph?: number; // 0..1 telegraph glow before hopping
  shifted?: boolean;
}

export interface Projectile {
  id: string;
  tier: WeaponTier;
  lane: LaneIndex;
  x: number;
  z: number;
  speed: number;
  damage: number;
  pierceRemaining: number;
  ricochetRemaining: number;
  hitEntityIds: string[];
  alive: boolean;
  /** Max z reach before expiring */
  maxZ: number;
}

export interface LevelEntitySpec {
  kind: EntityKind;
  lane: LaneIndex;
  z: number;
  hp?: number;
  value?: number;
  /** For 'shifter': destination lane to hop into when player approaches */
  shiftTargetLane?: LaneIndex;
  /** Distance from player when the shifter hops (default ~20u, telegraphed ~36u) */
  shiftTriggerDist?: number;
}

export interface LevelDefinition {
  level: number;
  chapter: ChapterId;
  chapterName: string;
  name: string;
  tier: 'intro' | 'standard' | 'tactical' | 'master';
  flowTag: LevelFlowTag;
  length: number;
  baseSpeed: number;
  startAmmo: number;
  maxAmmo: number;
  startWeaponTier: WeaponTier;
  bossHp: number;
  bossPhases: 1 | 2 | 3;
  threeStarTier: WeaponTier;
  entities: LevelEntitySpec[];
}

export type SimEventType =
  | 'lane_switch'
  | 'fire'
  | 'dry_fire'
  | 'hit_zombie'
  | 'kill_zombie'
  | 'hit_brute'
  | 'kill_brute'
  | 'shifter_hop'
  | 'barrel_explode'
  | 'crystal_ricochet'
  | 'ammo_pickup'
  | 'weapon_evolve'
  | 'barricade_clank'
  | 'hit_boss'
  | 'boss_phase_shift'
  | 'kill_boss'
  | 'player_hit'
  | 'level_won'
  | 'level_failed'
  | 'tutorial_advance';

export interface SimEvent {
  id: number;
  type: SimEventType;
  time: number;
  lane: LaneIndex;
  z: number;
  tier?: WeaponTier;
  amount?: number;
  combo?: number;
  /** Optional target positions for ricochet lightning / saw bounce / explosion VFX */
  arcPoints?: Array<{ lane: LaneIndex; z: number }>;
  label?: string;
}

export interface TutorialState {
  active: boolean;
  completed: boolean;
  skipped: boolean;
  stepIndex: number; // 0, 1, 2
  stepId: TutorialStepId | null;
  prompt: string;
  subHint: string;
  highlightLane: LaneIndex | null;
  highlightFire: boolean;
  slowMoFactor: number;
}

export interface CoreState {
  mode: GameMode;
  phase: GamePhase;
  level: number;
  totalLevels: number;
  /** Alias for shared persistence QA harness (`qa/test_persistence.mjs`) */
  maxLevels: number;
  chapter: ChapterId;
  chapterName: string;
  levelName: string;
  difficultyTier: LevelDefinition['tier'];
  flowTag: LevelFlowTag;

  /** Forward track progression */
  z: number;
  length: number;
  progress: number; // 0..1 (in endless: current wave progress)
  speed: number;
  baseSpeed: number;

  /** Hero buggy state */
  lane: LaneIndex;
  targetLane: LaneIndex;
  laneVisualX: number; // smoothly interpolated -1..+1 (multiplied by LANE_WIDTH in renderer)
  laneTilt: number; // roll angle during lane switch
  hp: number;
  maxHp: number;
  invulnTimer: number;
  fireCooldown: number;
  muzzleFlashTimer: number;
  recoilTimer: number;

  /** Ammo & Weapons */
  ammo: number;
  maxAmmo: number;
  weaponTier: WeaponTier;
  weaponName: string;

  /** Scoring & stats */
  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  comboTimer: number;
  kills: number;
  shotsFired: number;
  crystalsTriggered: number;
  barrelsDetonated: number;
  dodgesCount: number;
  hitsTaken: number;
  starsEarned: 0 | 1 | 2 | 3;

  /** Boss & Multi-Phase state */
  bossDefeated: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2 | 3;
  bossMaxPhases: 1 | 2 | 3;
  /** Exposed weak lane on multi-phase Chapter Bosses (+1 bonus damage when shooting from weak lane!) */
  bossWeakLane: LaneIndex | null;
  endlessWave: number;

  /** Precise Failure Diagnosis for <300ms retry coaching */
  failReason: FailReason;
  failTip: string;

  /** Timing */
  elapsedTime: number;
  firstRewardTime: number | null;
  hitStopTimer: number;

  /** Entities & Projectiles */
  entities: TrackEntity[];
  projectiles: Projectile[];

  /** Interactive Lv 1 Onboarding */
  tutorial: TutorialState;

  /** Recent events emitted since last drain */
  lastEventId: number;
}

export interface InteractiveTarget {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface FireResult {
  fired: boolean;
  reason?: 'ok' | 'no_ammo' | 'cooldown' | 'not_playing';
  ammoLeft: number;
  tier: WeaponTier;
}

export interface LaneResult {
  moved: boolean;
  lane: LaneIndex;
}

export const LANE_WIDTH = 3.1;
export const WEAPON_NAMES: Record<WeaponTier, string> = {
  1: 'PISTOL',
  2: 'SHOTGUN',
  3: 'SAW',
  4: 'LASER',
};
export const WEAPON_BADGE_LABELS: Record<WeaponTier, string> = {
  1: 'LV.1 PISTOL',
  2: 'LV.2 SHOTGUN',
  3: 'LV.3 SAW',
  4: 'LV.4 LASER',
};
export const CHAPTERS: ReadonlyArray<ChapterDefinition> = [
  { id: 1, name: 'REDROCK HIGHWAY', subtitle: 'Canyon Foundations', startLevel: 1, endLevel: 10 },
  { id: 2, name: 'COPPER MESA', subtitle: 'Stalker Raiders', startLevel: 11, endLevel: 20 },
  { id: 3, name: 'SUNSET BADLANDS', subtitle: 'Heavy Armor Gauntlet', startLevel: 21, endLevel: 30 },
  { id: 4, name: 'OBSIDIAN GORGE', subtitle: 'Final Reload Mastery', startLevel: 31, endLevel: 40 },
];
