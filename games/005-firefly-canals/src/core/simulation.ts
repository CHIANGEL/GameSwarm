import { CHARMS, MAX_CHARMS, evaluateBridgeStep, initialScore, rollCharmChoices } from './charms';
import { LEVELS } from './levels';
import { destination, solveFromCurrentState } from './solver';
import type {
  CanalEdge, CharmDef, CharmId, CoreActionResult, CoreState, JunctionPreview, LevelDef, StepRecord,
} from './types';

function newNight(level: number, equippedCharms: CharmId[], seq: number): CoreState {
  const index = Math.max(1, Math.min(Math.trunc(level) || 1, LEVELS.length)) - 1;
  const def = LEVELS[index];
  const score = initialScore(def.baseScore, equippedCharms);
  return {
    level: def.level, maxLevels: LEVELS.length, status: 'playing', lossReason: 'none', otterMood: 'idle',
    score, baseScore: def.baseScore, targetScore: def.targetScore,
    star2Score: def.star2Score, star3Score: def.star3Score, starsEarned: 0,
    moves: 0, combo: 0, elapsedSec: 0,
    currentNodeId: def.startNodeId, startNodeId: def.startNodeId,
    visitedEdgeIds: [], totalEdges: def.edges.length, steps: [],
    equippedCharms, charmChoices: [], hintEdgeIds: [], hintVisible: false,
    lastEvent: { seq, type: seq === 0 ? 'none' : 'reset' },
  };
}

export class GameSimulation {
  private state: CoreState;
  private speedingUntil = 0;

  // The starter's legacy second argument must not cut the campaign short.
  constructor(initialLevel = 1, _maxLevels = 20) {
    this.state = newNight(initialLevel, [], 0);
  }

  getState(): Readonly<CoreState> {
    return this.state;
  }

  getCurrentLevel(): Readonly<LevelDef> {
    return LEVELS[this.state.level - 1];
  }

  getAllLevels(): readonly LevelDef[] {
    return LEVELS;
  }

  getEquippedCharmDefs(): CharmDef[] {
    return this.state.equippedCharms.map(id => CHARMS[id]);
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
    const edges = this.getCurrentLevel().edges;
    const effects = evaluateBridgeStep({
      bridge: edge.bridge, scoreBefore: s.score, stepIndex: s.steps.length, totalEdges: s.totalEdges,
      charms: s.equippedCharms,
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
      const { edgeId, toNodeId, scoreBefore, scoreAfter, deltaLabel } = this.evaluate(edge);
      const willExceedTarget = scoreAfter >= this.state.targetScore;
      return {
        edgeId, toNodeId, bridge: edge.bridge, scoreBefore, scoreAfter, willExceedTarget,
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
      steps: [...s.steps, step], hintVisible: false, hintEdgeIds: [],
      status: won ? 'won' : lost ? 'lost' : 'playing',
      lossReason: deadEnd ? 'dead_end' : lost ? 'score_short' : 'none',
      otterMood: won ? 'win' : lost ? 'dizzy' : 'speeding',
      starsEarned: !won ? 0 : score >= s.star3Score ? 3 : score >= s.star2Score ? 2 : 1,
      lastEvent: {
        seq: s.lastEvent.seq + 1, type: won ? 'win' : lost ? 'lose' : 'move',
        edgeId, bridgeOp: edge.bridge.op, deltaLabel: step.deltaLabel, scoreAfter: score, combo: moves,
      },
    };
    return this.result(true, edge);
  }

  selectStartNode(nodeId: string): boolean {
    const s = this.state;
    if (s.status !== 'playing' || s.visitedEdgeIds.length || s.currentNodeId === nodeId) return false;
    if (!this.getCurrentLevel().nodes.some(n => n.id === nodeId)) return false;
    this.state = {
      ...s, startNodeId: nodeId, currentNodeId: nodeId, hintVisible: false, hintEdgeIds: [],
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
      lossReason: 'none', otterMood: 'idle', hintVisible: false, hintEdgeIds: [],
      lastEvent: { seq: s.lastEvent.seq + 1, type: 'undo', edgeId: step.edgeId, scoreAfter: step.scoreBefore },
    };
    return true;
  }

  requestHint(): string[] {
    const s = this.state;
    if (s.status === 'won' || s.status === 'charm_select') return [];
    const route = solveFromCurrentState(
      this.getCurrentLevel(), s.currentNodeId, s.visitedEdgeIds, s.score, s.moves, s.equippedCharms, s.startNodeId,
    );
    const hintEdgeIds = route?.edgeIds.slice(0, 3) ?? [];
    this.state = {
      ...s, hintEdgeIds, hintVisible: hintEdgeIds.length > 0,
      lastEvent: { seq: s.lastEvent.seq + 1, type: 'hint' },
    };
    return [...hintEdgeIds];
  }

  pickCharm(charmId: CharmId): boolean {
    const s = this.state;
    if (s.status !== 'charm_select' || !s.charmChoices.includes(charmId) || s.equippedCharms.length >= MAX_CHARMS) {
      return false;
    }
    this.state = newNight(s.level + 1, [...s.equippedCharms, charmId], s.lastEvent.seq + 1);
    this.state.lastEvent.type = 'charm';
    return true;
  }

  advanceLevel(): void {
    const s = this.state;
    if (s.status !== 'won' || s.level === s.maxLevels) return;
    if (s.level % 3 === 0 && s.equippedCharms.length < MAX_CHARMS) {
      this.state = {
        ...s, status: 'charm_select', charmChoices: rollCharmChoices(s.equippedCharms, s.level),
        lastEvent: { seq: s.lastEvent.seq + 1, type: 'charm' },
      };
    } else {
      this.reset(s.level + 1);
    }
  }

  reset(level = this.state.level, clearCharms = false): void {
    const s = this.state;
    this.state = newNight(level, clearCharms ? [] : s.equippedCharms, s.lastEvent.seq + 1);
  }

  applyAction(actionId: string): CoreActionResult {
    if (actionId.startsWith('edge:')) return this.tryTraverseEdge(actionId.slice(5));
    if (actionId.startsWith('node:')) return this.tryMoveToNode(actionId.slice(5));
    if (actionId.startsWith('charm:')) return this.result(this.pickCharm(actionId.slice(6) as CharmId));
    switch (actionId) {
      case 'ui_undo': return this.result(this.undoLastStep());
      case 'ui_hint': return this.result(this.requestHint().length > 0);
      case 'ui_reset':
        this.reset();
        return this.result(true);
      case 'ui_next': {
        const before = this.state;
        this.advanceLevel();
        return this.result(this.state !== before);
      }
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
