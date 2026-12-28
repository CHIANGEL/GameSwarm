import { drainPath, matchingGate, reachable, smartSlide } from './board';
import { getLevel, LEVELS } from './levels';
import { copyState, Engine } from './rules';
import { computeHintMove } from './solver';
import type { BoardBlock, CoreActionResult, CoreState, DrainPath, HintMove, Position, SimEvent } from './types';

export class GameSimulation {
  private engine: Engine;
  private readonly history: CoreState[] = [];
  private readonly events: SimEvent[] = [];

  constructor(level = 1, maxLevels = LEVELS.length) {
    const limit = getLevel(maxLevels).level;
    this.engine = Engine.start(getLevel(Math.min(level, limit)), limit, this.events);
  }

  getState(): Readonly<CoreState> {
    return copyState(this.engine.state, true);
  }

  reset(level = this.engine.state.level): void {
    const { maxLevels } = this.engine.state;
    this.history.length = this.events.length = 0;
    this.engine = Engine.start(getLevel(Math.min(level, maxLevels)), maxLevels, this.events);
  }

  tick(dt: number): void {
    if (Number.isFinite(dt) && dt > 0) this.engine.advance(dt);
  }

  flushAnimations(): void {
    this.engine.advance();
  }

  drainEvents(): SimEvent[] {
    return this.events.splice(0);
  }

  getExposedVoxels() {
    return this.engine.exposed().map(v => ({ ...v }));
  }

  getExposedColors() {
    return { ...this.engine.state.exposedColorCounts };
  }

  getReachablePositions(blockId: string): Position[] {
    const s = this.engine.state;
    const block = s.blocks.find(b => b.id === blockId);
    return block ? reachable(s, block).map(({ r, c }) => ({ r, c })) : [];
  }

  canSlideTo(blockId: string, targetR: number, targetC: number): boolean {
    return this.getReachablePositions(blockId).some(p => p.r === targetR && p.c === targetC);
  }

  findMatchingGateAt(block: BoardBlock, r: number, c: number) {
    const gate = matchingGate(this.engine.state, block, r, c);
    return gate && { ...gate };
  }

  findDrainPath(blockId: string, gateId?: string): DrainPath | null {
    const s = this.engine.state;
    const block = s.blocks.find(b => b.id === blockId);
    return block ? drainPath(s, block, gateId) : null;
  }

  private snapshot() {
    const s = this.engine.state;
    if (!s.tools.undo) return;
    this.history.push(copyState(s));
    if (this.history.length > s.tools.undo) this.history.shift();
    s.canUndo = true;
  }

  private undo(): boolean {
    const tools = this.engine.state.tools;
    const previous = this.history.pop();
    if (!tools.undo || !previous) return false;
    previous.tools = { ...tools, undo: tools.undo - 1 };
    previous.canUndo = previous.tools.undo > 0 && this.history.length > 0;
    previous.hintMove = null;
    this.events.length = 0;
    this.engine = new Engine(previous, this.events);
    return true;
  }

  private melt(): boolean {
    const s = this.engine.state;
    if (!s.tools.melt) return false;
    const gate = s.gates.find(g => g.locked);
    const frozen = s.blocks.filter(b => b.iceCount).sort((a, b) => b.iceCount - a.iceCount)[0];
    if (!gate && !frozen) return false;
    this.snapshot();
    if (gate) {
      gate.locked = false;
      this.events.push({ type: 'gate_unlock', gateId: gate.id });
    } else {
      frozen.iceCount = 0;
      this.events.push({ type: 'ice_melt', blockId: frozen.id, remainingIce: 0 });
    }
    s.tools.melt--;
    s.hintMove = null;
    return true;
  }

  private resolveMove(actionId: string): HintMove | null {
    const s = this.engine.state;
    const [kind, blockId, a, b, extra] = actionId.split(':');
    if (extra !== undefined) return null;
    const block = s.blocks.find(piece => piece.id === blockId);
    if (!block || block.draining || block.iceCount > 0) return null;
    const free = s.cannons.includes(null);
    let target: Position | null;
    if (kind === 'slide' && /^\d+$/.test(a) && /^\d+$/.test(b)) {
      target = { r: Number(a), c: Number(b) };
      if (!this.canSlideTo(blockId, target.r, target.c)) return null;
    } else if (kind === 'drain' && a && b === undefined && free) {
      const path = drainPath(s, block, a);
      return path && { blockId, ...path };
    } else if (kind === 'tap_block' && a === undefined) {
      const path = free && drainPath(s, block);
      if (path) return { blockId, ...path };
      target = smartSlide(s, block);
      if (!target) return null;
    } else {
      return null;
    }
    const gateId = free ? matchingGate(s, block, target.r, target.c)?.id ?? '' : '';
    if (!gateId && target.r === block.r && target.c === block.c) return null;
    return { blockId, gateId, targetR: target.r, targetC: target.c };
  }

  applyAction(actionId: string): CoreActionResult {
    const before = this.engine.state;
    const result = (accepted: boolean): CoreActionResult => {
      const { combo, status } = this.engine.state;
      return { accepted, clearedCount: 0, combo, status };
    };
    if (actionId === 'ui:retry') {
      this.reset();
      return result(true);
    }
    if (actionId === 'ui:next' && before.level < before.maxLevels) {
      this.reset(before.level + 1);
      return result(true);
    }
    if (actionId === 'tool:undo') return result(this.undo());
    if (before.status !== 'playing') return result(false);
    if (actionId === 'tool:melt') return result(this.melt());
    if (actionId === 'tool:hint') {
      if (!before.tools.hint) return result(false);
      const hint = computeHintMove(before);
      if (!hint) return result(false);
      before.hintMove = hint;
      before.tools.hint--;
      return result(true);
    }
    const move = this.resolveMove(actionId);
    if (!move) return result(false);
    this.snapshot();
    this.engine.move(move);
    return result(true);
  }
}
