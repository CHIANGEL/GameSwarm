import { getDailyLevel, getLevel, LEVEL_COUNT } from './levels';
import { conflictKinds, cover, hasCell, nextPlacement, sameCell } from './solver';
import type {
  ActionResult, CellPos, ConflictInfo, CoreState, HarvestPreview, HintInfo, InputMode,
  LevelDefinition, SimEvent,
} from './types';

type Position = Pick<CoreState, 'pigs' | 'placementOrder' | 'conflicts' | 'ruledOut' | 'userMarks' | 'harvest'>;

function emptyPosition(): Position {
  return { pigs: [], placementOrder: [], conflicts: [], ruledOut: [], userMarks: [], harvest: 0 };
}

// State views and undo entries share unchanged arrays. Protect their contents
// across calls, including nested coordinates returned through the debug bridge.
function freeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item);
    Object.freeze(value);
  }
  return value;
}

function conflictsFor(regions: number[][], pigs: CellPos[]): ConflictInfo[] {
  const conflicts: ConflictInfo[] = [];
  for (const pig of pigs) {
    const { r, c } = pig;
    const relatedCells = pigs.filter(q => !sameCell(pig, q) && conflictKinds(regions, pig, q).length);
    if (!relatedCells.length) continue;
    const kinds = [...new Set(relatedCells.flatMap(q => conflictKinds(regions, pig, q)))];
    conflicts.push({
      r, c, kinds, relatedCells,
      conflictRows: kinds.includes('row') ? [r] : [],
      conflictCols: kinds.includes('col') ? [c] : [],
      conflictRegions: kinds.includes('region') ? [regions[r][c]] : [],
    });
  }
  return conflicts;
}

export class GameSimulation {
  private level: LevelDefinition;
  private board = emptyPosition();
  private undoStack: Position[] = [];
  private redoStack: Position[] = [];
  private mode: InputMode = 'pig';
  private autoX = true;
  private drag: 'idle' | 'started' | 'drawing' = 'idle';
  private hint: { shown: HintInfo; target: CellPos } | null = null;
  private lastEvent: SimEvent = { seq: 0, kind: 'reset' };
  private elapsedSec = 0;

  constructor(initialLevel = 1) {
    this.level = getLevel(initialLevel);
  }

  loadLevel(levelId: number): void {
    this.level = getLevel(levelId);
    this.reset();
  }

  loadDaily(dateStr?: string): void {
    this.level = getDailyLevel(dateStr);
    this.reset();
  }

  reset(): void {
    this.endDragStroke();
    this.board = emptyPosition();
    this.undoStack = [];
    this.redoStack = [];
    this.hint = null;
    this.elapsedSec = 0;
    this.emit({ kind: 'reset' });
  }

  setInputMode(mode: InputMode): void { this.mode = mode; }
  setAutoX(enabled: boolean): void { this.autoX = enabled; }

  tick(dt: number): void {
    if (!this.won && dt > 0 && Number.isFinite(dt)) this.elapsedSec += dt;
  }

  private get won(): boolean {
    return this.board.placementOrder.length === this.level.size && !this.board.conflicts.length;
  }

  private starsFor(score: number, complete: boolean): CoreState['stars'] {
    const [, two, three] = this.level.starThresholds;
    return score >= three ? 3 : score >= two ? 2 : complete ? 1 : 0;
  }

  getOptimalOrder() {
    const { optimalOrder, worstOrder, minScore, maxScore, starThresholds } = this.level;
    return freeze({ optimalOrder, worstOrder, minScore, maxScore, starThresholds });
  }

  getState(): Readonly<CoreState> {
    const level = this.level;
    const board = this.board;
    const guided = level.id === 1 && !level.isDaily && !board.conflicts.length &&
      board.placementOrder.every((p, i) => sameCell(p, level.optimalOrder[i]));
    return freeze<CoreState>({
      level: level.id, levelCount: LEVEL_COUNT, levelName: level.name,
      isDaily: !!level.isDaily, dailyDate: level.dailyDate ?? null, tier: level.tier,
      size: level.size, regions: level.regions, pinwheels: level.pinwheels, goldenCells: level.goldenCells,
      minScore: level.minScore, maxScore: level.maxScore, starThresholds: level.starThresholds,
      optimalOrder: level.optimalOrder,
      prePinwheelHarvest: level.prePinwheelHarvest, worstPrePinwheelHarvest: level.worstPrePinwheelHarvest,
      ...board, score: board.harvest, combo: board.placementOrder.length,
      status: this.won ? 'won' : 'playing', stars: this.won ? this.starsFor(board.harvest, true) : 0,
      moves: this.undoStack.length, undoDepth: this.undoStack.length, redoDepth: this.redoStack.length,
      inputMode: this.mode, autoX: this.autoX, autoMarks: this.autoX ? board.ruledOut : [],
      hint: this.hint?.shown ?? null, lastEvent: this.lastEvent, elapsedSec: this.elapsedSec,
      tutorialFocus: guided ? level.optimalOrder[board.placementOrder.length] ?? null : null,
    });
  }

  private inBounds(r: number, c: number): boolean {
    const n = this.level.size;
    return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0 && r < n && c < n;
  }

  private emit(details: Omit<SimEvent, 'seq'>): ActionResult {
    const combo = this.board.placementOrder.length;
    this.lastEvent = freeze({ seq: this.lastEvent.seq + 1, combo, ...details });
    return { accepted: true, event: this.lastEvent, combo };
  }

  private ignore(): ActionResult {
    return { accepted: false, event: { seq: this.lastEvent.seq, kind: 'none' }, combo: this.board.placementOrder.length };
  }

  private update(next: Position, stroke = false): void {
    if (!stroke) this.endDragStroke();
    if (this.drag !== 'drawing') this.undoStack.push(this.board);
    this.redoStack.length = 0;
    if (stroke) this.drag = 'drawing';
    this.board = next;
    this.hint = null;
  }

  undo(): ActionResult { return this.restore('undo', this.undoStack, this.redoStack); }
  redo(): ActionResult { return this.restore('redo', this.redoStack, this.undoStack); }

  private restore(kind: 'undo' | 'redo', from: Position[], to: Position[]): ActionResult {
    this.endDragStroke();
    const snapshot = from.pop();
    if (!snapshot) return this.ignore();
    const preHarvest = this.board.harvest;
    to.push(this.board);
    this.board = snapshot;
    // Combo, completion and stars are derived from this same snapshot.
    this.hint = null;
    return this.emit({
      kind, preHarvest, postHarvest: snapshot.harvest, deltaHarvest: snapshot.harvest - preHarvest,
    });
  }

  tapCell(r: number, c: number): ActionResult {
    const p = { r, c };
    if (this.mode === 'mark') return this.toggleMark(r, c);
    if (hasCell(this.board.pigs, p)) return this.removePig(r, c);
    if (this.mode === 'cycle' && !hasCell(this.board.userMarks, p)
        && !(this.autoX && hasCell(this.board.ruledOut, p))) {
      return this.toggleMark(r, c, true);
    }
    return this.placePig(r, c);
  }

  private mark(r: number, c: number, value: boolean | undefined, stroke: boolean): ActionResult {
    const p = { r, c };
    if (this.won || !this.inBounds(r, c) || hasCell(this.board.pigs, p)) return this.ignore();
    const marks = this.board.userMarks;
    const marked = hasCell(marks, p);
    if (value === marked) return this.ignore();
    const userMarks = marked ? marks.filter(q => !sameCell(p, q)) : [...marks, p];
    this.update({ ...this.board, userMarks }, stroke);
    return this.emit({ kind: marked ? 'mark_removed' : 'mark_added', r, c });
  }

  toggleMark(r: number, c: number, forceValue?: boolean): ActionResult {
    return this.mark(r, c, forceValue, false);
  }

  beginDragStroke(): void { this.drag = 'started'; }
  endDragStroke(): void { this.drag = 'idle'; }

  applyDragCell(r: number, c: number, value: boolean): ActionResult {
    return this.mark(r, c, value, this.drag !== 'idle');
  }

  applyDragMark(cells: CellPos[], value: boolean): ActionResult {
    this.beginDragStroke();
    let result = this.ignore();
    for (const { r, c } of cells) {
      const step = this.applyDragCell(r, c, value);
      if (step.accepted) result = step;
    }
    this.endDragStroke();
    return result;
  }

  // The same transition is used by preview, placement, and removal replay.
  private gain(p: CellPos, ruledOut: CellPos[], preHarvest: number) {
    // Distinct pigs in a valid prefix cannot cover one another.
    const newlyExcluded = cover(this.level.regions, p).filter(q => !hasCell(ruledOut, q));
    const goldenExcluded = newlyExcluded.filter(q => hasCell(this.level.goldenCells, q));
    const baseGain = newlyExcluded.length + goldenExcluded.length;
    const isPinwheel = hasCell(this.level.pinwheels, p);
    const postHarvest = (isPinwheel ? 2 : 1) * preHarvest + baseGain;
    return {
      newlyExcluded, goldenExcluded, baseGain, isPinwheel,
      preHarvest, postHarvest, deltaHarvest: postHarvest - preHarvest,
    };
  }

  previewPlacement(r: number, c: number): HarvestPreview {
    const p = { r, c };
    const { pigs, placementOrder, conflicts, harvest, ruledOut } = this.board;
    const empty = this.inBounds(r, c) && !hasCell(pigs, p);
    const kinds = empty ? [...new Set(pigs.flatMap(q => conflictKinds(this.level.regions, p, q)))] : [];
    if (!empty || this.won || kinds.length) {
      return {
        r, c, canPlace: false, isConflict: kinds.length > 0, conflictKinds: kinds,
        newlyExcluded: [], baseGain: 0, goldenCount: 0, isPinwheel: hasCell(this.level.pinwheels, p),
        preHarvest: harvest, postHarvest: harvest, deltaHarvest: 0,
        projectedStars: this.starsFor(harvest, this.won),
      };
    }
    const { goldenExcluded, ...gain } = this.gain(p, ruledOut, harvest);
    const complete = placementOrder.length + 1 === this.level.size && !conflicts.length;
    return {
      r, c, canPlace: true, isConflict: false, conflictKinds: [], ...gain,
      goldenCount: goldenExcluded.length, projectedStars: this.starsFor(gain.postHarvest, complete),
    };
  }

  private scoreEvent(preHarvest: number, event: Omit<SimEvent, 'seq'>): ActionResult {
    const postHarvest = this.board.harvest;
    const stars = this.starsFor(postHarvest, this.won);
    // Resolving a conflict can lower the score and still complete a 1-star board.
    const crossedStar = stars === 1 || stars > this.starsFor(preHarvest, false) ? stars : 0;
    return this.emit({
      ...event, kind: this.won ? 'win' : event.kind,
      preHarvest, postHarvest, deltaHarvest: postHarvest - preHarvest,
      crossedStar, starsEarned: this.won ? stars : 0,
    });
  }

  placePig(r: number, c: number): ActionResult {
    const p = { r, c };
    const board = this.board;
    if (this.won || !this.inBounds(r, c) || hasCell(board.pigs, p)) return this.ignore();
    const pigs = [...board.pigs, p];
    const userMarks = board.userMarks.filter(q => !sameCell(p, q));
    if (board.pigs.some(q => conflictKinds(this.level.regions, p, q).length)) {
      // Conflicts are visible on both endpoints, but cannot invalidate or
      // re-award the already scored prefix.
      this.update({ ...board, pigs, userMarks, conflicts: conflictsFor(this.level.regions, pigs) });
      return this.emit({
        kind: 'pig_conflict', r, c, preHarvest: board.harvest, postHarvest: board.harvest, deltaHarvest: 0,
      });
    }
    const gain = this.gain(p, board.ruledOut, board.harvest);
    this.update({
      ...board, pigs, userMarks, placementOrder: [...board.placementOrder, p],
      ruledOut: [...board.ruledOut, ...gain.newlyExcluded], harvest: gain.postHarvest,
    });
    return this.scoreEvent(board.harvest, { kind: gain.isPinwheel ? 'pig_pinwheel' : 'pig_placed', r, c, ...gain });
  }

  removePig(r: number, c: number): ActionResult {
    const p = { r, c };
    const board = this.board;
    if (!hasCell(board.pigs, p)) return this.ignore();
    const pigs = board.pigs.filter(q => !sameCell(p, q));
    const conflicts = conflictsFor(this.level.regions, pigs);
    const placementOrder = board.placementOrder.filter(q => !sameCell(p, q));
    // Keep scored pigs in their original order. Promote newly resolved pigs
    // at the end, in the order in which they appeared on the board.
    for (const q of pigs) {
      if (!hasCell(conflicts, q) && !hasCell(placementOrder, q)) placementOrder.push(q);
    }
    const ruledOut: CellPos[] = [];
    let harvest = 0;
    for (const q of placementOrder) {
      const gain = this.gain(q, ruledOut, harvest);
      ruledOut.push(...gain.newlyExcluded);
      harvest = gain.postHarvest;
    }
    this.update({ ...board, pigs, placementOrder, conflicts, ruledOut, harvest });
    return this.scoreEvent(board.harvest, { kind: 'pig_removed', r, c });
  }

  private planHint(): (Omit<HintInfo, 'stage'> & { targetCell: CellPos }) | null {
    const { conflicts, placementOrder } = this.board;
    if (conflicts.length) {
      const { r, c } = conflicts[conflicts.length - 1];
      return {
        targetCell: { r, c }, ruleKey: 'fix_conflict', badgeText: 'FIX CONFLICT',
        highlightCells: conflicts.map(({ r, c }) => ({ r, c })),
      };
    }
    const forced = nextPlacement(this.level, placementOrder);
    if (forced) return forced;
    // A legal-looking pig may have stranded another field.
    const error = placementOrder.find(p => !hasCell(this.level.solution, p));
    return error ? {
      targetCell: error, ruleKey: 'fix_conflict', badgeText: 'CHECK PIG', highlightCells: placementOrder,
    } : null;
  }

  requestHint(): HintInfo | null {
    if (this.won) return null;
    if (this.hint?.shown.stage === 1) {
      const { shown, target } = this.hint;
      this.hint.shown = freeze({ ...shown, stage: 2, targetCell: target });
    } else {
      const plan = this.planHint();
      if (!plan) return null;
      const { targetCell, ...reason } = plan;
      this.hint = { shown: freeze({ ...reason, stage: 1 }), target: targetCell };
    }
    this.emit({ kind: 'hint' });
    return this.hint.shown;
  }
}
