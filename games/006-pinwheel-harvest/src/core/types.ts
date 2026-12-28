export interface CellPos {
  r: number;
  c: number;
}

export type InputMode = 'pig' | 'mark' | 'cycle';

export type GameStatus = 'playing' | 'won';

export type ConflictKind = 'row' | 'col' | 'region' | 'adjacent';

export interface ConflictInfo {
  r: number;
  c: number;
  kinds: ConflictKind[];
  relatedCells: CellPos[];
  conflictRows: number[];
  conflictCols: number[];
  conflictRegions: number[];
}

export interface LevelDefinition {
  id: number;
  name: string;
  size: number;
  /** N x N matrix of region IDs in [0, size - 1] */
  regions: number[][];
  /** Coordinates of pinwheel (x2) tiles */
  pinwheels: CellPos[];
  /** Coordinates of golden harvest (+2 grain) tiles */
  goldenCells: CellPos[];
  /** Unique valid pig placement solution (length === size) */
  solution: CellPos[];
  /** Optimal placement order achieving maxScore */
  optimalOrder: CellPos[];
  /** Worst valid placement order achieving minScore */
  worstOrder: CellPos[];
  /** Stored wheat immediately before the first spin in each order. */
  prePinwheelHarvest: number;
  worstPrePinwheelHarvest: number;
  minScore: number;
  maxScore: number;
  /** [star1, star2, star3] thresholds; star1 = 0 (completing board always gives >= 1 star) */
  starThresholds: [number, number, number];
  /** Human zero-guess difficulty tier */
  tier: 'tutorial' | 'meadow' | 'orchard' | 'harvest';
  isDaily?: boolean;
  dailyDate?: string;
}

export type HintRuleKey =
  | 'fix_conflict'
  | 'single_cell_region'
  | 'single_candidate_row'
  | 'single_candidate_col'
  | 'region_locked_line'
  | 'adjacent_elimination'
  | 'subset_elimination';

export interface HintInfo {
  stage: 1 | 2;
  ruleKey: HintRuleKey;
  badgeText: string;
  highlightRegion?: number;
  highlightRow?: number;
  highlightCol?: number;
  highlightCells: CellPos[];
  /** Candidates ruled out by the deduction chain inside this highlighted unit. */
  eliminated?: CellPos[];
  targetCell?: CellPos;
}

export interface HarvestPreview {
  r: number;
  c: number;
  canPlace: boolean;
  isConflict: boolean;
  conflictKinds: ConflictKind[];
  newlyExcluded: CellPos[];
  baseGain: number;
  goldenCount: number;
  isPinwheel: boolean;
  preHarvest: number;
  postHarvest: number;
  deltaHarvest: number;
  projectedStars: 0 | 1 | 2 | 3;
}

export type SimEventKind =
  | 'none'
  | 'pig_placed'
  | 'pig_pinwheel'
  | 'pig_conflict'
  | 'pig_removed'
  | 'mark_added'
  | 'mark_removed'
  | 'undo'
  | 'redo'
  | 'hint'
  | 'win'
  | 'reset';

export interface SimEvent {
  seq: number;
  kind: SimEventKind;
  r?: number;
  c?: number;
  newlyExcluded?: CellPos[];
  goldenExcluded?: CellPos[];
  baseGain?: number;
  isPinwheel?: boolean;
  preHarvest?: number;
  postHarvest?: number;
  deltaHarvest?: number;
  combo?: number;
  starsEarned?: 0 | 1 | 2 | 3;
  crossedStar?: 0 | 1 | 2 | 3;
}

export interface ActionResult {
  accepted: boolean;
  event: SimEvent;
  combo: number;
}

export interface CoreState {
  level: number;
  levelCount: number;
  levelName: string;
  isDaily: boolean;
  dailyDate: string | null;
  tier: LevelDefinition['tier'];
  size: number;
  status: GameStatus;
  /** Alias of harvest for generic QA harnesses */
  score: number;
  harvest: number;
  minScore: number;
  maxScore: number;
  starThresholds: [number, number, number];
  stars: 0 | 1 | 2 | 3;
  combo: number;
  moves: number;
  undoDepth: number;
  redoDepth: number;
  inputMode: InputMode;
  autoX: boolean;
  regions: number[][];
  pinwheels: CellPos[];
  goldenCells: CellPos[];
  /** Placed pigs (both valid and currently conflicting) */
  pigs: CellPos[];
  /** Valid (non-conflicting) pigs in exact placement order */
  placementOrder: CellPos[];
  /** Conflicting pigs with detailed violation metadata */
  conflicts: ConflictInfo[];
  /** Cells logically ruled out by valid placed pigs ONLY (never manual marks) */
  ruledOut: CellPos[];
  /** Cells manually marked with X by the player (never scores, never enters ruledOut) */
  userMarks: CellPos[];
  /** Active visual auto-X cells (same as ruledOut when autoX is true, empty when false) */
  autoMarks: CellPos[];
  /** Active 2-stage hint state, or null */
  hint: HintInfo | null;
  /** Next pig while the Lv 1 placements still match the optimal order. */
  tutorialFocus: CellPos | null;
  /** Last simulation event for renderer animations & audio triggers */
  lastEvent: SimEvent;
  /** Elapsed time in seconds on current level */
  elapsedSec: number;
  /** Optimal score target for quick reference */
  optimalOrder: CellPos[];
  prePinwheelHarvest: number;
  worstPrePinwheelHarvest: number;
}

export interface InteractiveTarget {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind?: 'cell' | 'control' | 'overlay';
  r?: number;
  c?: number;
}
