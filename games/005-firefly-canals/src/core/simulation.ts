import { CHARMS, LEGACY_CHARMS, MAX_CHARMS, evaluateBridgeStep, initialScore, rollCharmChoices } from './charms';
import { LEVELS } from './levels';
import { destination, solveFromCurrentState, solveLevelExact } from './solver';
import type {
  CampaignCheckpoint, CanalEdge, CharmDef, CharmId, CoreActionResult, CoreState, JunctionPreview, LevelDef, StepRecord,
} from './types';

function offersCharm(level: number, equipped: CharmId[]) {
  return (level % 3 === 0 || level % 10 === 0) && level < LEVELS.length && equipped.length < MAX_CHARMS;
}

// Replay can put an experienced player back on Night 1. A pending draft
// also proves its Night was cleared, even in saves predating star records.
function inferredUnlock({ level, status, bestStarsByLevel, crownedLevels = [] }: CampaignCheckpoint) {
  let completed = Math.max(status === 'playing' ? 0 : level, ...crownedLevels);
  for (const [night, stars] of Object.entries(bestStarsByLevel ?? {})) {
    if (stars > 0) completed = Math.max(completed, Number(night));
  }
  return Math.max(level, Math.min(LEVELS.length, completed + 1));
}

function isCheckpoint(value: unknown): value is CampaignCheckpoint {
  if (!value || typeof value !== 'object') return false;
  const checkpoint = value as CampaignCheckpoint;
  const {
    version, level, maxUnlockedLevel, status, equippedCharms, charmChoices,
    bestStarsByLevel = {}, crownedLevels = [], completedState,
  } = checkpoint;
  if (version !== 1 || !Number.isInteger(level) || level < 1 || level > LEVELS.length) return false;
  if (!Array.isArray(crownedLevels) || crownedLevels.length > LEVELS.length) return false;
  let previous = 0;
  for (const night of crownedLevels) {
    if (!Number.isInteger(night) || night <= previous || night > LEVELS.length) return false;
    previous = night;
  }
  if (!Array.isArray(equippedCharms) || equippedCharms.length > MAX_CHARMS || !Array.isArray(charmChoices)) return false;
  if (status === 'charm_select') {
    if (!offersCharm(level, equippedCharms) || charmChoices.length !== 3) return false;
  } else if ((status !== 'playing' && status !== 'won') || charmChoices.length) return false;
  // Older v1 deals contain the pending choices but no completed board.
  if (status === 'won' && !completedState) return false;
  if (completedState !== undefined) {
    const count = LEVELS[level - 1].edges.length;
    if (!completedState || status === 'playing' ||
        !Array.isArray(completedState.visitedEdgeIds) || completedState.visitedEdgeIds.length !== count ||
        !Array.isArray(completedState.steps) || completedState.steps.length !== count) return false;
  }
  const ids = [...equippedCharms, ...charmChoices];
  if (new Set(ids).size !== ids.length || ids.some(id => typeof id !== 'string' || !Object.hasOwn(CHARMS, id))) {
    return false;
  }
  return !!bestStarsByLevel && typeof bestStarsByLevel === 'object' && !Array.isArray(bestStarsByLevel)
    && Object.entries(bestStarsByLevel).every(([key, stars]) =>
      LEVELS.some(def => String(def.level) === key) && Number.isInteger(stars) && stars >= 0 && stars <= 3)
    && (maxUnlockedLevel === undefined || (Number.isInteger(maxUnlockedLevel)
      && maxUnlockedLevel >= inferredUnlock(checkpoint) && maxUnlockedLevel <= LEVELS.length));
}

function noHint() {
  return { hintMode: 'none' as const, hintRewindCount: 0, hintEdgeIds: [], hintVisible: false };
}

// A restored win can use an older circuit for the same Night, so cache by
// level definition and charm set. One search covers every launch and retry.
type DockScores = Map<string, number>;
const dockScores = new WeakMap<LevelDef, Map<string, DockScores>>();

function dockState(level: LevelDef, charms: CharmId[], startNodeId: string, score: number, won = false) {
  let byCharms = dockScores.get(level);
  if (!byCharms) {
    byCharms = new Map();
    dockScores.set(level, byCharms);
  }
  const key = [...charms].sort().join(',');
  let scores = byCharms.get(key);
  if (!scores) {
    scores = solveLevelExact(level, charms).bestScoreByStart;
    byCharms.set(key, scores);
  }
  const validStartNodeIds = [...scores.keys()];
  let alternateDockBestScore: number | null = null;
  let alternateDockNodeId: string | null = null;
  for (const [id, best] of scores) {
    if (id !== startNodeId && best >= level.targetScore && best > (alternateDockBestScore ?? score)) {
      alternateDockBestScore = best;
      alternateDockNodeId = id;
    }
  }
  // Beating every other dock can still leave a better route from this one.
  const isMasterDock = won && startNodeId !== level.startNodeId && alternateDockBestScore === null &&
    score === scores.get(startNodeId);
  return { validStartNodeIds, startDockBestScore: scores.get(startNodeId) ?? 0, alternateDockBestScore, alternateDockNodeId, isMasterDock };
}

type Progress = Pick<CoreState, 'maxUnlockedLevel' | 'bestStarsByLevel' | 'crownedLevels'>;

function newNight(level: number, equippedCharms: CharmId[], seq: number, progress?: Progress, dock?: string): CoreState {
  const index = Math.max(1, Math.min(Math.trunc(level) || 1, LEVELS.length)) - 1;
  const def = LEVELS[index];
  const startNodeId = dock ?? def.startNodeId;
  const score = initialScore(def.baseScore, equippedCharms, def.legacyCharms);
  const { maxUnlockedLevel = 1, bestStarsByLevel = {}, crownedLevels = [] } = progress ?? {};
  return {
    level: def.level, chapter: def.chapter, levelTag: def.tag, maxLevels: LEVELS.length,
    maxUnlockedLevel: Math.max(def.level, maxUnlockedLevel), bestStarsByLevel, crownedLevels,
    status: 'playing', lossReason: 'none', otterMood: 'idle',
    score, baseScore: def.baseScore, targetScore: def.targetScore,
    star2Score: def.star2Score, star3Score: def.star3Score, starsEarned: 0,
    moves: 0, combo: 0, elapsedSec: 0,
    currentNodeId: startNodeId, startNodeId, masteryTargetScore: null, totalCrowns: crownedLevels.length,
    ...dockState(def, equippedCharms, startNodeId, score),
    visitedEdgeIds: [], totalEdges: def.edges.length, steps: [],
    equippedCharms, charmChoices: [], ...noHint(),
    lastEvent: { seq, type: dock ? 'start_change' : seq === 0 ? 'none' : 'reset' },
  };
}

export class GameSimulation {
  private state: CoreState;
  private speedingUntil = 0;

  // The starter's legacy second argument must not cut the campaign short.
  constructor(initialLevel = 1, _maxLevels = 40) {
    this.state = newNight(initialLevel, [], 0);
  }

  getState(): Readonly<CoreState> {
    return this.state;
  }

  // Resume at the Night boundary. A pending deal belongs to the just-completed Night.
  getCheckpoint(): CampaignCheckpoint {
    const { level, maxUnlockedLevel, status, equippedCharms, charmChoices } = this.state;
    const checkpoint: CampaignCheckpoint = {
      version: 1, level, maxUnlockedLevel, status: status === 'lost' ? 'playing' : status,
      equippedCharms: [...equippedCharms], charmChoices: [...charmChoices],
      bestStarsByLevel: { ...this.state.bestStarsByLevel },
      crownedLevels: [...this.state.crownedLevels],
    };
    if (checkpoint.status !== 'playing' && this.state.moves === this.state.totalEdges) {
      const { startNodeId, currentNodeId, visitedEdgeIds, steps, score, starsEarned } = this.state;
      checkpoint.completedState = structuredClone({
        startNodeId, currentNodeId, visitedEdgeIds, steps, score, starsEarned,
      });
    }
    return checkpoint;
  }

  restoreCheckpoint(value: unknown): boolean {
    if (!isCheckpoint(value)) return false;
    const { level, equippedCharms, status, charmChoices, completedState: saved } = value;
    const fresh = newNight(level, [...equippedCharms], this.state.lastEvent.seq + 1, {
      maxUnlockedLevel: value.maxUnlockedLevel ?? inferredUnlock(value),
      bestStarsByLevel: { ...value.bestStarsByLevel },
      crownedLevels: [...(value.crownedLevels ?? [])],
    });
    let restored = fresh;
    if (saved) {
      // Replay in isolation so malformed saves cannot change this run. Rebuild
      // the step arithmetic, charm effects and mood through the normal rules.
      const replay = new GameSimulation(level);
      replay.state = fresh;
      if (saved.startNodeId !== fresh.startNodeId && !replay.selectStartNode(saved.startNodeId)) return false;
      for (const [i, id] of saved.visitedEdgeIds.entries()) {
        // A revised puzzle can have the same IDs and final score by chance.
        const step = saved.steps[i];
        if (!step || step.edgeId !== id || step.fromNodeId !== replay.state.currentNodeId ||
            step.scoreBefore !== replay.state.score || !replay.tryTraverseEdge(id).accepted ||
            step.toNodeId !== replay.state.currentNodeId || step.scoreAfter !== replay.state.score) return false;
      }
      restored = replay.state;
      if (restored.status !== 'won' || saved.currentNodeId !== restored.currentNodeId ||
          saved.score !== restored.score || saved.starsEarned !== restored.starsEarned) return false;
    }
    this.state = { ...restored, status, charmChoices: [...charmChoices], lastEvent: fresh.lastEvent };
    return true;
  }

  getCurrentLevel(): Readonly<LevelDef> {
    return LEVELS[this.state.level - 1];
  }

  getAllLevels(): readonly LevelDef[] {
    return LEVELS;
  }

  getEquippedCharmDefs(): CharmDef[] {
    const definitions = this.getCurrentLevel().legacyCharms ? LEGACY_CHARMS : CHARMS;
    return this.state.equippedCharms.map(id => definitions[id]);
  }

  getCharmChoiceDefs(): CharmDef[] {
    return this.state.charmChoices.map(id => CHARMS[id]);
  }

  getAvailableOutgoingEdges(): CanalEdge[] {
    const s = this.state;
    if (s.status !== 'playing') return [];
    return this.getCurrentLevel().edges.filter(edge =>
      !s.visitedEdgeIds.includes(edge.id) && destination(edge, s.currentNodeId) !== undefined);
  }

  canTraverseEdge(edgeId: string): boolean {
    return this.getAvailableOutgoingEdges().some(edge => edge.id === edgeId);
  }

  private evaluate(edge: CanalEdge): StepRecord {
    const s = this.state;
    const { edges, legacyCharms } = this.getCurrentLevel();
    const effects = evaluateBridgeStep({
      bridge: edge.bridge, scoreBefore: s.score, stepIndex: s.steps.length, totalEdges: s.totalEdges,
      charms: s.equippedCharms, legacyCharms,
      hasMultiplied: edges.some(e => e.bridge.op === 'mul' && s.visitedEdgeIds.includes(e.id)),
      previousWasAdd: edges.find(e => e.id === s.visitedEdgeIds.at(-1))?.bridge.op === 'add',
    });
    return {
      edgeId: edge.id, fromNodeId: s.currentNodeId, toNodeId: destination(edge, s.currentNodeId)!,
      scoreBefore: s.score, ...effects,
    };
  }

  getJunctionPreviews(): JunctionPreview[] {
    return this.getAvailableOutgoingEdges().map(edge => {
      const { edgeId, toNodeId, scoreBefore, scoreAfter, deltaLabel, breakdown } = this.evaluate(edge);
      const willExceedTarget = scoreAfter >= this.state.targetScore;
      return {
        edgeId, toNodeId, bridge: edge.bridge, scoreBefore, scoreAfter, breakdown, willExceedTarget,
        deltaText: `${deltaLabel} → ${scoreAfter}${willExceedTarget ? '!' : ''}`,
      };
    });
  }

  private result(accepted: boolean, crossed?: CanalEdge): CoreActionResult {
    const { status, score, combo, lastEvent } = this.state;
    return {
      accepted, status, score, combo, clearedCount: crossed ? 1 : 0,
      ...(crossed && { deltaLabel: lastEvent.deltaLabel, bridgeOp: crossed.bridge.op }),
    };
  }

  tryMoveToNode(targetNodeId: string): CoreActionResult {
    const s = this.state;
    if (s.steps.at(-1)?.fromNodeId === targetNodeId) return this.result(this.undoLastStep());
    const edge = this.getAvailableOutgoingEdges().find(e => destination(e, s.currentNodeId) === targetNodeId);
    if (edge) return this.tryTraverseEdge(edge.id);
    return this.result(this.selectStartNode(targetNodeId));
  }

  tryTraverseEdge(edgeId: string): CoreActionResult {
    const edge = this.getAvailableOutgoingEdges().find(e => e.id === edgeId);
    if (!edge) return this.result(false);

    const s = this.state;
    const step = this.evaluate(edge);
    const visitedEdgeIds = [...s.visitedEdgeIds, edgeId];
    const moves = visitedEdgeIds.length;
    const complete = moves === s.totalEdges;
    const score = step.scoreAfter;
    const won = complete && score >= s.targetScore;
    const deadEnd = !complete && !this.getCurrentLevel().edges.some(e =>
      !visitedEdgeIds.includes(e.id) && destination(e, step.toNodeId) !== undefined);
    const lost = deadEnd || (complete && !won);
    this.speedingUntil = s.elapsedSec + 0.32;
    this.state = {
      ...s, score, moves, combo: moves, currentNodeId: step.toNodeId, visitedEdgeIds,
      ...dockState(this.getCurrentLevel(), s.equippedCharms, s.startNodeId, score, won),
      steps: [...s.steps, step], ...noHint(),
      status: won ? 'won' : lost ? 'lost' : 'playing',
      lossReason: deadEnd ? 'dead_end' : lost ? 'score_short' : 'none',
      otterMood: won ? 'win' : lost ? 'dizzy' : 'speeding',
      starsEarned: !won ? 0 : score >= s.star3Score ? 3 : score >= s.star2Score ? 2 : 1,
      lastEvent: {
        seq: s.lastEvent.seq + 1, type: won ? 'win' : lost ? 'lose' : 'move',
        edgeId, bridgeOp: edge.bridge.op, deltaLabel: step.deltaLabel, scoreAfter: score, combo: moves,
      },
    };
    if (won) {
      this.state.maxUnlockedLevel = Math.max(s.maxUnlockedLevel, Math.min(LEVELS.length, s.level + 1));
      if (this.state.starsEarned > (s.bestStarsByLevel[s.level] ?? 0)) {
        this.state.bestStarsByLevel = { ...s.bestStarsByLevel, [s.level]: this.state.starsEarned };
      }
      if (this.state.isMasterDock && !s.crownedLevels.includes(s.level)) {
        this.state.crownedLevels = [...s.crownedLevels, s.level].sort((a, b) => a - b);
        this.state.totalCrowns = this.state.crownedLevels.length;
      }
    }
    return this.result(true, edge);
  }

  selectStartNode(nodeId: string): boolean {
    const s = this.state;
    if (s.status !== 'playing' || s.visitedEdgeIds.length || s.currentNodeId === nodeId) return false;
    if (!s.validStartNodeIds.includes(nodeId)) return false;
    this.state = {
      ...s, startNodeId: nodeId, currentNodeId: nodeId, ...noHint(),
      ...dockState(this.getCurrentLevel(), s.equippedCharms, nodeId, s.score),
      lastEvent: { seq: s.lastEvent.seq + 1, type: 'start_change' },
    };
    return true;
  }

  undoLastStep(): boolean {
    const s = this.state;
    const step = s.steps.at(-1);
    if (!step || s.status === 'charm_select') return false;
    const steps = s.steps.slice(0, -1);
    this.state = {
      ...s, steps, visitedEdgeIds: s.visitedEdgeIds.slice(0, -1), moves: steps.length, combo: steps.length,
      currentNodeId: step.fromNodeId, score: step.scoreBefore, starsEarned: 0, status: 'playing',
      ...dockState(this.getCurrentLevel(), s.equippedCharms, s.startNodeId, step.scoreBefore),
      lossReason: 'none', otterMood: 'idle', ...noHint(),
      lastEvent: { seq: s.lastEvent.seq + 1, type: 'undo', edgeId: step.edgeId, scoreAfter: step.scoreBefore },
    };
    return true;
  }

  requestHint(): string[] {
    const s = this.state;
    if (s.status === 'won' || s.status === 'charm_select') return [];
    // Walk back through the exact ordered prefixes. Different histories at
    // the same dock can have different scores and different charm triggers.
    let hintRewindCount = 0;
    const hintEdgeIds: string[] = [];
    for (let n = s.steps.length; n >= 0; n--) {
      const removed = s.steps[n];
      const route = solveFromCurrentState(
        this.getCurrentLevel(), removed?.fromNodeId ?? s.currentNodeId, s.visitedEdgeIds.slice(0, n),
        removed?.scoreBefore ?? s.score, n, s.equippedCharms,
      );
      hintRewindCount = s.steps.length - n;
      if (route?.edgeIds.length) {
        if (!hintRewindCount) hintEdgeIds.push(route.edgeIds[0]);
        break;
      }
    }
    this.state = {
      ...s, hintEdgeIds, hintRewindCount, hintVisible: true,
      hintMode: hintEdgeIds.length ? 'continue' : 'rewind',
      lastEvent: { seq: s.lastEvent.seq + 1, type: 'hint' },
    };
    return [...hintEdgeIds];
  }

  rewindToViableState(): boolean {
    const { hintMode, hintRewindCount } = this.state;
    if (hintMode !== 'rewind') return false;
    for (let i = 0; i < hintRewindCount; i++) this.undoLastStep();
    if (this.requestHint().length) return true;
    // Even the player's chosen starting dock may have no winning path.
    this.reset();
    return this.requestHint().length > 0;
  }

  pickCharm(charmId: CharmId): boolean {
    const s = this.state;
    if (s.status !== 'charm_select' || !s.charmChoices.includes(charmId) || s.equippedCharms.length >= MAX_CHARMS) {
      return false;
    }
    this.state = newNight(s.level + 1, [...s.equippedCharms, charmId], s.lastEvent.seq + 1, s);
    this.state.lastEvent.type = 'charm';
    return true;
  }

  advanceLevel(): boolean {
    const s = this.state;
    if (s.status !== 'won' || s.level === s.maxLevels) return false;
    if (offersCharm(s.level, s.equippedCharms)) {
      this.state = {
        ...s, status: 'charm_select', charmChoices: rollCharmChoices(s.equippedCharms, s.level),
        lastEvent: { seq: s.lastEvent.seq + 1, type: 'charm' },
      };
    } else {
      this.reset(s.level + 1);
    }
    return true;
  }

  reset(level = this.state.level, clearCharms = false): void {
    const s = this.state;
    this.state = newNight(level, clearCharms ? [] : s.equippedCharms, s.lastEvent.seq + 1, s);
  }

  selectLevel(level: number): boolean {
    if (!Number.isInteger(level) || level < 1 || level > this.state.maxUnlockedLevel) return false;
    this.reset(level);
    return true;
  }

  applyAction(actionId: string): CoreActionResult {
    if (/^level:[1-9]\d*$/.test(actionId)) return this.result(this.selectLevel(Number(actionId.slice(6))));
    if (actionId.startsWith('edge:')) return this.tryTraverseEdge(actionId.slice(5));
    if (actionId.startsWith('start:')) return this.result(this.selectStartNode(actionId.slice(6)));
    if (actionId.startsWith('node:')) return this.tryMoveToNode(actionId.slice(5));
    if (actionId.startsWith('charm:')) return this.result(this.pickCharm(actionId.slice(6) as CharmId));
    switch (actionId) {
      case 'ui_undo': return this.result(this.undoLastStep());
      case 'ui_hint':
        this.requestHint();
        return this.result(this.state.hintVisible);
      case 'ui_rewind_hint': return this.result(this.rewindToViableState());
      case 'ui_retry_alt_dock': {
        const s = this.state;
        if (s.status !== 'won' || s.starsEarned !== 3 || !s.alternateDockNodeId) return this.result(false);
        this.state = newNight(s.level, s.equippedCharms, s.lastEvent.seq + 1, s, s.alternateDockNodeId);
        this.state.masteryTargetScore = s.alternateDockBestScore;
        return this.result(true);
      }
      case 'ui_reset':
        if (this.state.status === 'charm_select') return this.result(false);
        this.reset();
        return this.result(true);
      case 'ui_next': return this.result(this.advanceLevel());
      default: return this.result(false);
    }
  }

  tick(dt: number): void {
    const s = this.state;
    if (s.status !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
    const elapsedSec = s.elapsedSec + Math.min(dt, 0.05);
    const settled = s.otterMood === 'speeding' && elapsedSec >= this.speedingUntil;
    this.state = { ...s, elapsedSec, otterMood: settled ? 'idle' : s.otterMood };
  }
}
