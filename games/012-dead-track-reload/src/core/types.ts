/**
 * Canonical Shared Types for Dead-Track Reload v3.0 (012-dead-track-reload).
 * 1-Finger Auto-Fire Bullet-Storm · Shootable Flip/Evo Gates · 40 Levels · 4 Chapters · Flashing Onboarding.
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
  | 'supply_crate'
  | 'evo_gate'
  | 'penalty_gate'
  | 'barricade'
  | 'boss';

export type FailReason =
  | 'barricade'
  | 'zombie'
  | 'shifter'
  | 'brute'
  | 'barrel'
  | 'penalty_gate'
  | 'boss_ram'
  | null;

export type TutorialStepId =
  | 'dodge'
  | 'shoot_gate'
  | 'overdrive'
  | 'boss_melt'
  | 'flip_gate'
  | 'barrel_chain'
  | 'stalker'
  | 'brute'
  | 'boss_weak';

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
  /** Lateral sub-offset within lane (-0.85..+0.85 world units) for dense zombie horde packs */
  subX?: number;
  /** Forward distance along track in world units (player starts at z = 0 and moves toward +z) */
  z: number;
  hp: number;
  maxHp: number;
  /**
   * Payload value:
   * - evo_gate: firepower boost (+1..+5), pumped upward as bullets hit it
   * - penalty_gate: starts negative (-3..-1 RED); shooting ticks it up to +1..+3 (FLIPS BLUE!)
   * - supply_crate: firepower bonus (+1..+2) on break
   */
  value: number;
  /** For evo_gate: optional weapon tier upgrade (T2/T3/T4) claimed on pass-through */
  gateTier?: WeaponTier;
  /** Accumulated bullet hits toward the next +1 value tick on shootable gates */
  gateHits?: number;
  /** Bullet hits required per +1 value tick on shootable gates */
  gateHitsPerTick?: number;
  /** Maximum value a shootable gate can be pumped to */
  maxGateValue?: number;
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
  /** Lateral barrel offset in world units (-0.55..+0.55) for visible twin/triple/quad streams */
  barrelOffset: number;
  speed: number;
  damage: number;
  pierceRemaining: number;
  ricochetRemaining: number;
  overdrive: boolean;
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
  subX?: number;
  gateTier?: WeaponTier;
  gateHitsPerTick?: number;
  maxGateValue?: number;
  /** For 'shifter': destination lane to hop into when player approaches */
  shiftTargetLane?: LaneIndex;
  /** Distance from player when the shifter hops */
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
  startFirepower: number;
  startWeaponTier: WeaponTier;
  bossHp: number;
  bossPhases: 1 | 2 | 3;
  threeStarTier: WeaponTier;
  entities: LevelEntitySpec[];
}

export type SimEventType =
  | 'lane_switch'
  | 'auto_fire'
  | 'hit_zombie'
  | 'kill_zombie'
  | 'hit_brute'
  | 'kill_brute'
  | 'shifter_hop'
  | 'gate_charge'
  | 'gate_flip'
  | 'gate_claim_blue'
  | 'gate_hit_red'
  | 'weapon_evolve'
  | 'crate_hit'
  | 'crate_break'
  | 'barrel_hit'
  | 'barrel_explode'
  | 'crystal_hit'
  | 'crystal_ricochet'
  | 'overdrive_start'
  | 'overdrive_end'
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
  gateValue?: number;
  flippedToBlue?: boolean;
  overdrive?: boolean;
  barrelIndex?: number;
  weakHit?: boolean;
  /** Optional target positions for ricochet lightning / chain explosion VFX */
  arcPoints?: Array<{ lane: LaneIndex; z: number }>;
  label?: string;
}

export interface TutorialState {
  active: boolean;
  completed: boolean;
  skipped: boolean;
  stepIndex: number;
  totalSteps: number;
  stepId: TutorialStepId | null;
  prompt: string;
  subHint: string;
  /** Lane to flood with pulsing neon-gold runway chevrons */
  highlightLane: LaneIndex | null;
  /** Lanes to flash with crimson danger chevrons */
  dangerLanes: LaneIndex[];
  /** Entity id that should display a pulsing 3D halo ring + bouncing down-arrow */
  targetEntityId: string | null;
  /** Animated on-screen sliding hand / directional flash cue */
  dragDirection: 'left' | 'right' | 'hold' | null;
  /** Kept for compatibility (always false in v3.0 — auto-fire is always active) */
  highlightFire: boolean;
  slowMoFactor: number;
  spotlightActive: boolean;
  blocking: boolean;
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

  /** Continuous Auto-Fire, Firepower & Overdrive Fever */
  autoFireActive: boolean;
  firepower: number; // 1..10 live multi-barrel power level
  maxFirepower: number; // 10
  fireRate: number; // live rounds/sec (e.g. 8.5..40)
  overdriveTimer: number; // remaining seconds of 2x Golden Overdrive
  overdriveMax: number; // 3.5s
  overdriveCharge: number; // 0..100 visual charge meter
  overdriveActive: boolean;
  /** Mirrors rounded overdriveCharge (0..100) for legacy telemetry compatibility */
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
  hitsLanded: number;
  gatesFlipped: number;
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
  /** Exposed weak lane on multi-phase Chapter Bosses (2x DPS when firing from weak lane!) */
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

  /** Rich Flashing Interactive Onboarding */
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
  reason?: 'ok' | 'auto_fire' | 'not_playing';
  ammoLeft: number;
  tier: WeaponTier;
}

export interface LaneResult {
  moved: boolean;
  lane: LaneIndex;
}

export const LANE_WIDTH = 3.1;
export const WEAPON_NAMES: Record<WeaponTier, string> = {
  1: 'TWIN SMG',
  2: 'TRIPLE SHOTGUN',
  3: 'HYPER MINIGUN',
  4: 'PLASMA GATLING',
};
export const WEAPON_BADGE_LABELS: Record<WeaponTier, string> = {
  1: 'LV.1 TWIN SMG',
  2: 'LV.2 SHOTGUN',
  3: 'LV.3 MINIGUN',
  4: 'LV.4 GATLING',
};
export const CHAPTERS: ReadonlyArray<ChapterDefinition> = [
  { id: 1, name: 'REDROCK HIGHWAY', subtitle: 'Auto-Fire Basics', startLevel: 1, endLevel: 10 },
  { id: 2, name: 'COPPER MESA', subtitle: 'Flip Gates & Stalkers', startLevel: 11, endLevel: 20 },
  { id: 3, name: 'SUNSET BADLANDS', subtitle: 'Armored Horde Rush', startLevel: 21, endLevel: 30 },
  { id: 4, name: 'OBSIDIAN GORGE', subtitle: 'Bullet-Storm Mastery', startLevel: 31, endLevel: 40 },
];
