export type GameStatus = 'playing' | 'won' | 'lost' | 'charm_select';
export type OtterMood = 'idle' | 'speeding' | 'dizzy' | 'win';
export type LossReason = 'none' | 'dead_end' | 'score_short';
export type LevelTag = 'normal' | 'hard' | 'relief' | 'boss';

export type BridgeKind =
  | 'add_coral'      // +2, +3, +4 (Coral Lantern Bridge)
  | 'add_honey'      // +5, +6, +7 (Honey Bakery Bridge)
  | 'mul_windmill'   // x2 (Berry-Violet Windmill Bridge)
  | 'mul_lighthouse' // x3 (Lighthouse Arch Bridge)
  | 'sub_fog'        // -2, -3 (clamped at zero)
  | 'div_whirlpool'; // ÷2, ÷3 (rounded down)

export interface Point2D {
  x: number; // Normalized board space [0.08 .. 0.92]
  y: number; // Normalized board space [0.10 .. 0.90]
}

export interface BridgeDef {
  kind: BridgeKind;
  op: 'add' | 'mul' | 'sub' | 'div';
  value: number; // Positive integer (e.g. 3 for +3, 2 for x2, 2 for -2)
  label: string; // e.g. '+3', '+5', '×2', '×3', '-2', '÷3'
}

export interface CanalNode {
  id: string;
  x: number;
  y: number;
}

export interface CanalEdge {
  id: string;
  from: string;
  to: string;
  /** Quadratic Bezier control point in normalized board space for smooth curved canals */
  ctrl: Point2D;
  /** If true, boat can only travel from -> to (shown with animated current chevrons) */
  directed?: boolean;
  bridge: BridgeDef;
}

export interface CottageDef {
  id: string;
  x: number;
  y: number;
  /** Edge IDs whose traversal lights up this cottage (or lights up proportionally with score) */
  nearEdgeIds: string[];
  roofVariant: 'coral' | 'amber' | 'plum';
}

export interface TreeDef {
  x: number;
  y: number;
  scale: number;
}

export interface ChapterDef {
  id: number;
  name: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
}

export interface LevelDef {
  /** Replay completed saves from before the charm rebalance. */
  legacyCharms?: boolean;
  level: number;        // 1..40
  chapter: number;      // 1..4
  tag: LevelTag;
  title: string;        // Short playful title (not shown as long text, metadata/debug)
  baseScore: number;    // Starting bow-lantern brightness (e.g. 2 or 3)
  targetScore: number;  // Brightness needed to light up the village & win
  star2Score: number;   // 2-star threshold
  star3Score: number;   // 3-star threshold (near optimal)
  startNodeId: string;  // Default dock where Otter Captain begins
  nodes: CanalNode[];
  edges: CanalEdge[];
  cottages: CottageDef[];
  trees: TreeDef[];
}

export type CharmId =
  | 'golden_oar'
  | 'echo_bell'
  | 'firefly_jar'
  | 'rainbow_lantern'
  | 'twin_windmill'
  | 'clover_compass';

export interface CharmDef {
  id: CharmId;
  name: string;
  /** Ultra-short pure-symbol formula shown on the wooden plaque (no sentences!) */
  badge: string;
  example: string;
  /** Short tag for tooltip/debug */
  shortEffect: string;
  accentColor: string;
}

export interface CampaignCheckpoint {
  version: 1;
  level: number;
  /** Absent from v1/v2 saves. Infer from the current Night and past wins. */
  maxUnlockedLevel?: number;
  status: 'playing' | 'won' | 'charm_select';
  equippedCharms: CharmId[];
  charmChoices: CharmId[];
  bestStarsByLevel?: Record<number, number>;
  /** Unique mastered Nights in ascending order, retained across Replay. */
  crownedLevels?: number[];
  completedState?: Pick<CoreState,
    'startNodeId' | 'currentNodeId' | 'visitedEdgeIds' | 'steps' | 'score' | 'starsEarned'>;
}

export interface ScoreBeat {
  label: string;
  scoreAfter: number;
  charmId?: CharmId;
}

export interface StepRecord {
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  scoreBefore: number;
  scoreAfter: number;
  deltaLabel: string;   // e.g. '+3', '+4+1', '×3×3'
  breakdown: ScoreBeat[];
  triggeredCharms: CharmId[];
}

export interface JunctionPreview {
  edgeId: string;
  toNodeId: string;
  bridge: BridgeDef;
  scoreBefore: number;
  scoreAfter: number;
  breakdown: ScoreBeat[];
  deltaText: string; // e.g. '+3 → 8' or '×2 → 16!'
  willExceedTarget: boolean;
}

export interface DragTrackingTelemetry {
  samplesCount: number;
  maxLagT: number;
  maxJumpDeltaT: number;
  commitProgressT: number | null;
  lastCommitProgressT: number | null;
  activeEdgeId: string | null;
  activePointerT: number | null;
  activeBoatT: number | null;
}

export interface InteractiveTarget {
  id: string;
  kind?: 'node' | 'edge' | 'ui_undo' | 'ui_reset' | 'ui_hint' | 'ui_rewind_hint' | 'ui_mute' |
    'ui_help' | 'ui_help_close' | 'ui_replay_tutorial' | 'ui_tutorial_skip' |
    'ui_levels' | 'ui_levels_close' | 'ui_levels_resume' | 'ui_chapter' | 'ui_select_level' |
    'ui_haptics' | 'ui_next' | 'ui_retry_alt_dock' | 'charm_option' | 'charm_tag';
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface CoreState {
  level: number;
  chapter: number;
  levelTag: LevelTag;
  maxLevels: number;
  maxUnlockedLevel: number;
  bestStarsByLevel: Record<number, number>;
  crownedLevels: number[];
  status: GameStatus;
  lossReason: LossReason;
  otterMood: OtterMood;
  score: number;
  baseScore: number;
  targetScore: number;
  star2Score: number;
  star3Score: number;
  starsEarned: number;
  moves: number;
  combo: number;
  elapsedSec: number;
  currentNodeId: string;
  startNodeId: string;
  /** Docks with at least one complete trail, regardless of its score. */
  validStartNodeIds: readonly string[];
  startDockBestScore: number;
  alternateDockBestScore: number | null;
  alternateDockNodeId: string | null;
  /** The accepted offer stays fixed as the other docks' scores change. */
  masteryTargetScore: number | null;
  isMasterDock: boolean;
  totalCrowns: number;
  visitedEdgeIds: string[];
  totalEdges: number;
  steps: StepRecord[];
  equippedCharms: CharmId[];
  charmChoices: CharmId[]; // Non-empty when status === 'charm_select'
  hintMode: 'none' | 'continue' | 'rewind';
  hintRewindCount: number;
  hintEdgeIds: string[];   // Only immediately traversable winning moves from this dock
  hintVisible: boolean;
  lastEvent: {
    seq: number;
    type: 'none' | 'move' | 'undo' | 'win' | 'lose' | 'charm' | 'reset' | 'start_change' | 'hint';
    edgeId?: string;
    bridgeOp?: BridgeDef['op'];
    deltaLabel?: string;
    scoreAfter?: number;
    combo?: number;
  };
}

export interface CoreActionResult {
  accepted: boolean;
  clearedCount: number;
  combo: number;
  status: GameStatus;
  score: number;
  deltaLabel?: string;
  bridgeOp?: BridgeDef['op'];
}
