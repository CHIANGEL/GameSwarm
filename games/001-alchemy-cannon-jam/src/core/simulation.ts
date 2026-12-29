import { drainPath, findSlidePath, matchingGate, reachable, smartSlide } from './board';
import { getLevel, LEVELS } from './levels';
import { COLORS, copyState, emptyCounts, Engine, SHOTS_PER_CELL, slotForColor } from './rules';
import { computeHintMove, type SlideOrigin } from './solver';
import type { AlchemyColor, BoardBlock, CoreActionResult, CoreState, DrainPath, MoveRequest, Position, SimEvent, Voxel3DStats, WaveQueueState } from './types';

export function railTemporarilyFull(s: Readonly<CoreState>, color?: AlchemyColor): boolean {
  if (color && s.cannons.some(c => c?.color === color)) return false;
  return !s.cannons.includes(null) && (s.needsRotate || s.cannons.some(c => c && c.state !== 'waiting'));
}

/** Preview and application share gate priority and the same board-order tie break. */
export function meltTarget(s: Readonly<CoreState>): { gateId: string } | { blockId: string } | null {
  if (!s.tools.melt || s.status !== 'playing') return null;
  const gate = s.gates.find(g => g.locked);
  if (gate) return { gateId: gate.id };
  let frozen: BoardBlock | undefined;
  for (const b of s.blocks) if (b.iceCount > (frozen?.iceCount ?? 0)) frozen = b;
  return frozen ? { blockId: frozen.id } : null;
}

// Advance a silent fork with the restored view. Instant solver volleys could
// shoot through the back even when the player has disabled auto-rotation.
function wouldAutoLose(snapshot: Engine): boolean {
  if (snapshot.state.cannons.includes(null)) return false;
  const probe = snapshot.fork(), s = probe.state;
  const turn = s.autoRotate ? s.autoRotateResumeIn + 2 * Math.PI / s.autoRotateSpeed : 0;
  let idle = 0;
  while (s.status === 'playing' && !s.cannons.includes(null)) {
    const before = s.remainingVoxels;
    // Half a second covers any pending charge or cooldown. A whole quiet
    // revolution after that cannot reveal another target without input.
    probe.advance(0.5);
    idle = s.remainingVoxels === before ? idle + 0.5 : 0;
    if (idle >= turn + 0.5) break;
  }
  return s.status === 'lost';
}

// With no intervening shots or loads, equal timers mean the same outcome
// at the restored angle. Board-only slides cannot change a cannon's aim.
function sameVolley(a: CoreState, b: CoreState) {
  return a.remainingVoxels === b.remainingVoxels && a.cannons.every((c, i) => {
    const other = b.cannons[i];
    return c && other && c.ammo === other.ammo && c.fireCooldown === other.fireCooldown
      && c.chargeProgress === other.chargeProgress;
  });
}

export class GameSimulation {
  private engine: Engine;
  private lastSlide?: SlideOrigin;
  private readonly history: { engine: Engine; lastSlide?: SlideOrigin }[] = [];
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
    this.lastSlide = undefined;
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

  getTurntableAngle(): number {
    return this.engine.state.turntableAngle;
  }

  setTurntableAngle(rad: number, pauseAutoSec = 0): void {
    this.engine.setTurntableAngle(rad, pauseAutoSec);
  }

  rotateTurntableBy(deltaRad: number): void {
    this.setTurntableAngle(this.getTurntableAngle() + deltaRad, 1.8);
  }

  setAutoRotate(enabled: boolean): void {
    this.engine.state.autoRotate = enabled;
  }

  getTargetableVoxels(theta = this.getTurntableAngle(), color?: AlchemyColor) {
    return this.engine.getTargetableVoxels(theta, color).map(v => ({ ...v }));
  }

  getWaveQueueState(): WaveQueueState {
    const { blocks, spawnQueue, initialTotalCells, totalSpawnedCount, cannons, golemVoxels, shotsPerCell } = this.engine.state;
    const balance = emptyCounts();
    let valid = shotsPerCell === SHOTS_PER_CELL;
    const countCells = (pieces: typeof spawnQueue) => {
      let cells = 0;
      for (const b of pieces) {
        const shots = b.cells.length * SHOTS_PER_CELL;
        if (b.ammo !== shots) valid = false;
        balance[b.color] += shots;
        cells += b.cells.length;
      }
      return cells;
    };
    const onBoardCells = countCells(blocks), queueRemainingCells = countCells(spawnQueue);
    for (const c of cannons) if (c) balance[c.color] += c.ammo;
    for (const v of golemVoxels) if (v.alive) balance[v.color]--;
    return {
      shotsPerCell, initialTotalCells, totalSpawnedCount,
      queueRemainingBlocks: spawnQueue.length, queueRemainingCells,
      onBoardBlocks: blocks.length, onBoardCells,
      nextPreview: spawnQueue.slice(0, 3).map(({ id, color, cells, ammo, hasKey, iceCount, axisLock }) =>
        ({ id, color, cells: cells.map(cell => ({ ...cell })), ammo, hasKey, iceCount, axisLock })),
      exact1to1Verified: valid && COLORS.every(c => balance[c] === 0),
    };
  }

  get3DVoxelStats(): Voxel3DStats {
    const s = this.engine.state;
    return {
      total: s.totalVoxels, remaining: s.remainingVoxels,
      exposedByColor: { ...s.exposedColorCounts }, frontFacingByColor: { ...s.frontFacingColorCounts },
      turntableAngle: s.turntableAngle, autoRotate: s.autoRotate, needsRotate: s.needsRotate,
    };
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
    this.history.push({ engine: this.engine.fork(this.events), lastSlide: this.lastSlide });
    // Retain the full-tray sequence back to an open slot, even on the last
    // charge. Keep every step reachable through ordinary single-step Undos.
    const excess = this.history.length - s.tools.undo;
    if (excess > 0) {
      if (this.history[excess].engine.state.cannons.includes(null)) this.history.splice(0, excess);
      else if (sameVolley(this.history[excess - 1].engine.state, s)) this.history.splice(excess - 1, 1);
    }
    s.canUndo = true;
  }

  private undo(): boolean {
    const { status, tools, hintsUsed, undosUsed, autoRotate, turntableAngle, autoRotateResumeIn } = this.engine.state;
    if (!tools.undo || !this.history.length) return false;
    do {
      const { engine, lastSlide } = this.history.pop()!;
      this.engine = engine;
      this.lastSlide = lastSlide;
      engine.state.autoRotate = autoRotate;
      engine.state.autoRotateResumeIn = autoRotateResumeIn;
      engine.setTurntableAngle(turntableAngle);
    } while (status === 'lost' && this.history.length && wouldAutoLose(this.engine));
    const previous = this.engine.state;
    // Only Melt rolls back with the board. Charge once for the whole recovery.
    previous.tools = { ...tools, undo: tools.undo - 1, melt: previous.tools.melt };
    previous.hintsUsed = hintsUsed;
    previous.undosUsed = undosUsed + 1;
    previous.canUndo = previous.tools.undo > 0 && this.history.length > 0;
    // This exact board may already have a paid hint. Its snapshot is still valid.
    this.events.length = 0;
    return true;
  }

  private melt(): boolean {
    const s = this.engine.state;
    const target = meltTarget(s);
    if (!target) return false;
    this.snapshot();
    if ('gateId' in target) {
      const gate = s.gates.find(g => g.id === target.gateId)!;
      gate.locked = false;
      this.events.push({ type: 'gate_unlock', gateId: gate.id });
    } else {
      const frozen = s.blocks.find(b => b.id === target.blockId)!;
      frozen.iceCount = 0;
      this.events.push({ type: 'ice_melt', blockId: frozen.id, remainingIce: 0 });
    }
    s.tools.melt--;
    s.meltsUsed++;
    s.hintMove = null;
    return true;
  }

  private resolveMove(actionId: string): MoveRequest | null {
    const s = this.engine.state;
    const [kind, blockId, a, b, extra] = actionId.split(':');
    if (extra !== undefined) return null;
    const block = s.blocks.find(piece => piece.id === blockId);
    if (!block || block.draining || block.iceCount > 0) return null;
    const free = slotForColor(s, block.color) >= 0;
    let target: Position | null;
    if (kind === 'slide' && /^\d+$/.test(a) && /^\d+$/.test(b)) {
      target = { r: Number(a), c: Number(b) };
    } else if (kind === 'drain' && a && (b === undefined || b === 'drag') && free) {
      const path = drainPath(s, block, a);
      return path && { blockId, ...path, viaDrag: b === 'drag' };
    } else if (kind === 'tap_block' && a === undefined) {
      const path = drainPath(s, block);
      if (path && free) return { blockId, ...path };
      // A tap on an open route still means "load". Only an explicit drag may
      // reposition this block while the previous volley occupies every slot.
      if (path) return null;
      target = smartSlide(s, block);
      if (!target) return null;
    } else {
      return null;
    }
    const path = findSlidePath(s, block, target.r, target.c);
    if (!path) return null;
    const gateId = free ? matchingGate(s, block, target.r, target.c)?.id ?? '' : '';
    if (!gateId && target.r === block.r && target.c === block.c) return null;
    return { blockId, gateId, targetR: target.r, targetC: target.c, path };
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
    if (actionId === 'ui:autorotate') {
      this.setAutoRotate(!before.autoRotate);
      return result(true);
    }
    if (actionId === 'tool:melt') return result(this.melt());
    if (actionId === 'tool:hint') {
      if (before.hintMove) return result(true);
      if (!before.tools.hint) return result(false);
      const hint = computeHintMove(before, this.lastSlide);
      if (!hint) return result(false);
      before.hintMove = hint;
      before.tools.hint--;
      before.hintsUsed++;
      return result(true);
    }
    const move = this.resolveMove(actionId);
    if (!move) return result(false);
    this.snapshot();
    this.lastSlide = undefined;
    if (!move.gateId) {
      const block = before.blocks.find(b => b.id === move.blockId)!;
      this.lastSlide = { blockId: block.id, fromR: block.r, fromC: block.c };
    }
    this.engine.move(move);
    return result(true);
  }
}
