import { drainChoices, findSlidePath, nextSpawn } from './board';
import { OPEN_FACES, viewAt, VoxelGrid } from './voxelGrid';
import type { AlchemyColor, BoardGate, CannonSlot, CellOffset, CoreState, GateSide, GolemVoxel, LevelDef, MoveRequest, QueuedBlock, SimEvent } from './types';

export { SHOTS_PER_CELL } from './types';

const CHARGE = 0.32;
const SUCTION = 0.085;
const EXIT_VECTORS: Record<GateSide, CellOffset> = {
  top: { dr: -1, dc: 0 }, bottom: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 }, right: { dr: 0, dc: 1 },
};
const EPSILON = 1e-9;
const COMBO_IDLE_SECONDS = 3.5;

export const COLORS: readonly AlchemyColor[] = ['red', 'green', 'blue', 'amber', 'purple', 'cocoa'];

/** A same-color slot always takes priority, including on a full rail. */
export function slotForColor(s: Readonly<CoreState>, color: AlchemyColor) {
  const match = s.cannons.findIndex(c => c?.color === color);
  return match >= 0 ? match : s.cannons.indexOf(null);
}

export function cellCount(blocks: readonly QueuedBlock[]) {
  return blocks.reduce((n, b) => n + b.cells.length, 0);
}

function clonePiece<T extends QueuedBlock>(b: T): T {
  return { ...b, cells: b.cells.map(cell => ({ ...cell })) };
}

export function emptyCounts(): Record<AlchemyColor, number> {
  return { red: 0, green: 0, blue: 0, amber: 0, purple: 0, cocoa: 0 };
}

// At a terminal jam every loaded color is buried. Recommend a visible
// layer the player can actually reach, distinguishing locks from frost.
function jamTip(s: CoreState): string {
  const exposed = COLORS.filter(c => s.exposedColorCounts[c] > 0)
    .sort((a, b) => s.exposedColorCounts[b] - s.exposedColorCounts[a]);
  const routes = drainChoices(s);
  const ready = new Set(routes.map(m => s.blocks.find(b => b.id === m.blockId)!.color));
  const color = exposed.find(c => ready.has(c)) ?? exposed.find(c => s.blocks.some(b => b.color === c)) ?? exposed[0];
  const buried = s.cannons.find(c => c && !s.exposedColorCounts[c.color])?.color;
  if (!color || !buried) return 'CHECK EXPOSED 3D COLORS FIRST!';
  const name = color.toUpperCase();
  if (!s.gates.some(g => g.color === color && !g.locked) && s.blocks.some(b => b.hasKey)) {
    return `USE KEY TO UNLOCK ${name} GATE!`;
  }
  const blocks = s.blocks.filter(b => b.color === color);
  if (blocks.length && blocks.every(b => b.iceCount)) return `THAW ICE FOR ${name} FIRST!`;
  return `CLEAR ${name} FIRST. ${buried.toUpperCase()} IS BURIED!`;
}

const TAU = Math.PI * 2;
function normalizeAngle(angle: number) {
  const rad = angle % TAU;
  return rad < 0 ? (rad + TAU) % TAU : rad || 0;
}

// Search branches share shape offsets and immutable voxel records. Public
// snapshots get their own records, even for already shattered voxels.
export function copyState(s: CoreState, copyShapes = false, shareVoxels = false): CoreState {
  return {
    ...s,
    blocks: copyShapes ? s.blocks.map(clonePiece) : s.blocks.map(b => ({ ...b })),
    spawnQueue: copyShapes ? s.spawnQueue.map(clonePiece) : s.spawnQueue.slice(),
    gates: s.gates.map(g => ({ ...g })),
    cannons: s.cannons.map(c => c && { ...c }),
    golemVoxels: shareVoxels ? s.golemVoxels.slice() : s.golemVoxels.map(v => ({ ...v })),
    bounds3d: { ...s.bounds3d },
    exposedColorCounts: { ...s.exposedColorCounts },
    frontFacingColorCounts: { ...s.frontFacingColorCounts },
    tools: { ...s.tools },
    hintMove: s.hintMove && { ...s.hintMove },
  };
}

/** Only validated coordinates enter this layer. Searches omit the event sink. */
export class Engine {
  readonly state: CoreState;
  private readonly grid: VoxelGrid;
  private readonly masks: Uint8Array;
  private readonly occluded: Set<number>;
  private readonly facing: Uint8Array;
  private readonly shattered: GolemVoxel[];
  private readonly exposedIndices: Record<AlchemyColor, number[]>;
  private warned = false;

  constructor(state: CoreState, private readonly events?: SimEvent[], source?: Engine) {
    this.state = state;
    const voxels = state.golemVoxels;
    this.facing = new Uint8Array(voxels.length);
    if (source) {
      this.grid = source.grid;
      this.shattered = source.shattered;
      this.warned = source.warned;
      this.masks = source.masks.slice();
      this.occluded = new Set(source.occluded);
      const { red, green, blue, amber, purple, cocoa } = source.exposedIndices;
      this.exposedIndices = {
        red: red.slice(), green: green.slice(), blue: blue.slice(),
        amber: amber.slice(), purple: purple.slice(), cocoa: cocoa.slice(),
      };
      this.facing.set(source.facing);
      return;
    }

    this.grid = new VoxelGrid(voxels, state.bounds3d);
    this.shattered = voxels.map(v => ({ ...v, alive: false, hp: 0 }));
    this.masks = new Uint8Array(voxels.length);
    this.occluded = new Set();
    this.exposedIndices = { red: [], blue: [], green: [], amber: [], purple: [], cocoa: [] };
    state.exposedColorCounts = emptyCounts();
    for (let i = 0; i < voxels.length; i++) {
      if (!voxels[i].alive) continue;
      let mask = OPEN_FACES;
      for (let d = 0; d < 5; d++) {
        if (voxels[this.grid.neighbors[i * 6 + d]]?.alive) mask &= ~(1 << d);
      }
      this.masks[i] = mask;
      if (mask) this.expose(i);
    }
    this.refreshFacing();
  }

  static start(def: LevelDef, maxLevels: number, events?: SimEvent[]) {
    const { level, name, rows, cols, maxSlots, blocks, spawnQueue, gates, golemVoxels, tools } = def;
    return new Engine({
      sculptureTheme: def.sculptureTheme, bounds3d: { ...def.bounds3d },
      shotsPerCell: def.shotsPerCell, fireInterval: def.fireInterval,
      turntableAngle: 0, autoRotate: true, autoRotateSpeed: Math.PI / 9, autoRotateResumeIn: 0,
      frontFacingColorCounts: emptyCounts(), needsRotate: false,
      chapter: def.chapter, chapterName: def.chapterName, levelTag: def.levelTag, failTip: null,
      level, maxLevels, levelName: name, status: 'playing',
      score: 0, moves: 0, combo: 0, elapsedSec: 0, rows, cols, maxSlots,
      initialBlockCount: blocks.length, hintsUsed: 0, undosUsed: 0, meltsUsed: 0,
      maxCombo: 0, idleSinceHitSec: 0, efficiencyBonus: 0, starsEarned: 0,
      blocks: blocks.map(clonePiece), spawnQueue: spawnQueue.map(clonePiece),
      initialTotalCells: cellCount(blocks) + cellCount(spawnQueue), totalSpawnedCount: 0,
      gates: gates.map(g => ({ ...g })),
      cannons: Array(maxSlots).fill(null),
      golemVoxels: golemVoxels.map(v => ({ ...v, alive: true, hp: 1 })),
      totalVoxels: golemVoxels.length, remainingVoxels: golemVoxels.length,
      exposedColorCounts: emptyCounts(), tools: { ...tools },
      hintMove: null, tutorialActive: !!def.tutorialHint, canUndo: false,
    }, events);
  }

  fork(events?: SimEvent[]): Engine {
    return new Engine(copyState(this.state, false, true), events, this);
  }

  /** Free-turn volleys pop the most recently revealed matching target. Two
   * identical sets of survivors can therefore still have different futures. */
  exposureOrderKey() {
    return [...COLORS.map(color => this.exposedIndices[color]), [...this.occluded]].join('/');
  }

  private expose(i: number) {
    const voxels = this.state.golemVoxels;
    if (!this.grid.hasOpening(voxels[i], this.masks[i], voxels)) {
      this.occluded.add(i);
      return;
    }
    this.occluded.delete(i);
    const color = voxels[i].color;
    this.exposedIndices[color].push(i);
    this.state.exposedColorCounts[color]++;
  }

  exposed(): GolemVoxel[] {
    return this.state.golemVoxels.filter((_, i) => this.masks[i] && !this.occluded.has(i));
  }

  getTargetableVoxels(theta: number, color?: AlchemyColor) {
    if (!Number.isFinite(theta)) return [];
    const view = viewAt(theta), voxels = this.state.golemVoxels;
    return voxels.filter((v, i) => this.masks[i] && !this.occluded.has(i) && (!color || color === v.color)
      && this.grid.isFrontFacing(v, this.masks[i], view, voxels));
  }

  setTurntableAngle(rad: number, pauseAutoSec = 0) {
    if (!Number.isFinite(rad)) return;
    const s = this.state;
    s.turntableAngle = normalizeAngle(rad);
    if (Number.isFinite(pauseAutoSec)) s.autoRotateResumeIn = Math.max(s.autoRotateResumeIn, pauseAutoSec);
    this.refreshFacing();
  }

  private refreshFacing() {
    const s = this.state, voxels = s.golemVoxels, view = viewAt(s.turntableAngle);
    const counts = s.frontFacingColorCounts;
    for (const color of COLORS) {
      let visible = 0;
      for (const i of this.exposedIndices[color]) {
        this.facing[i] = this.grid.isFrontFacing(voxels[i], this.masks[i], view, voxels) ? 1 : 0;
        visible += this.facing[i];
      }
      counts[color] = visible;
    }
    s.needsRotate = false;
    for (const c of s.cannons) {
      if (!c || c.state === 'charging') continue;
      c.state = counts[c.color] ? 'firing' : 'waiting';
      if (c.state === 'waiting' && s.exposedColorCounts[c.color]) s.needsRotate = true;
    }
  }

  move({ blockId, targetR, targetC, gateId, path, viaDrag, distance }: MoveRequest) {
    const s = this.state;
    const index = s.blocks.findIndex(b => b.id === blockId);
    const block = s.blocks[index];
    const { color, r, c, ammo } = block;
    const slotIndex = gateId ? slotForColor(s, color) : -1;
    if (gateId && slotIndex < 0) throw new Error('Cannot load a full rail');
    // Search branches already know the distance and never render a path.
    if (this.events || distance === undefined) {
      path ??= findSlidePath(s, block, targetR, targetC)!;
      distance = Math.max(0, path.length - 1);
    }
    const slideSec = viaDrag && distance === 0 ? 0 : Math.min(0.29, Math.max(0.15, distance * 0.048));
    s.moves++;
    s.tutorialActive = false;
    s.hintMove = null;
    if (r !== targetR || c !== targetC) {
      if (this.events && path) this.events.push({
        type: 'block_moved', blockId, fromR: r, fromC: c, toR: targetR, toC: targetC, path, slideSec,
      });
      block.r = targetR;
      block.c = targetC;
    }
    if (!gateId) return;

    const existing = s.cannons[slotIndex];
    const exit = s.gates.find(g => g.id === gateId)!;
    s.blocks.splice(index, 1);
    if (existing) {
      existing.ammo += ammo;
      existing.maxAmmo += ammo;
    } else {
      s.cannons[slotIndex] = {
        id: 'cannon-' + blockId, slotIndex, color, ammo, maxAmmo: ammo,
        fireCooldown: 0, state: 'charging', chargeProgress: 0, sourceGateId: gateId, lastTargetVoxelId: null,
        chargeDuration: Math.max(CHARGE, slideSec + SUCTION),
      };
    }
    if (this.events && path) {
      const exitSide = exit.side;
      this.events.push({
        type: 'sand_drain', merged: !!existing, blockId, gateId, color, slotIndex,
        cells: block.cells.map(({ dr, dc }) => ({ r: targetR + dr, c: targetC + dc })),
        cellsLocal: block.cells.map(cell => ({ ...cell })), ammo, hasKey: block.hasKey, axisLock: block.axisLock,
        path, exitSide, exitVector: { ...EXIT_VECTORS[exitSide] }, slideSec, suctionSec: SUCTION,
      });
    }
    for (const other of s.blocks) {
      if (other.iceCount <= 0) continue;
      other.iceCount--;
      this.events?.push({ type: 'ice_melt', blockId: other.id, remainingIce: other.iceCount });
    }
    if (block.hasKey) {
      for (const gate of s.gates) {
        if (!gate.locked) continue;
        gate.locked = false;
        this.events?.push({ type: 'gate_unlock', gateId: gate.id });
      }
    }
    this.replenish(exit);
  }

  private replenish(exit: BoardGate) {
    const s = this.state;
    let area = cellCount(s.blocks);
    for (let n = 0; n < 3 && s.spawnQueue.length && area < s.rows * s.cols * 0.78; n++) {
      const placement = nextSpawn(s, exit);
      if (!placement) break;
      const { index, block } = placement;
      s.spawnQueue.splice(index, 1);
      s.blocks.push(block);
      s.totalSpawnedCount++;
      area += block.cells.length;
      if (this.events) {
        const { id: blockId, color, r, c, cells, ammo, hasKey, iceCount, axisLock } = clonePiece(block);
        this.events.push({
          type: 'block_spawned', blockId, color, r, c, cells, ammo, hasKey, iceCount, axisLock,
          queueRemainingBlocks: s.spawnQueue.length, queueRemainingCells: cellCount(s.spawnQueue),
        });
      }
    }
  }

  /** Select in world space. Only compare lateral aim within the nearest plane. */
  private aim(cannon: CannonSlot, candidates: number[]) {
    const s = this.state, view = viewAt(s.turntableAngle);
    const slotX = (cannon.slotIndex - (s.maxSlots - 1) / 2) * 2;
    let best = -1, bestZ = -Infinity, bestDistance = Infinity, bestY = -Infinity;
    for (let k = 0; k < candidates.length; k++) {
      const i = candidates[k];
      if (!this.facing[i]) continue;
      const v = s.golemVoxels[i], x = v.gx - this.grid.cx, z = v.gz - this.grid.cz;
      const worldZ = x * view.x + z * view.z;
      const distance = Math.abs(x * view.z - z * view.x - slotX);
      if (worldZ > bestZ + EPSILON || (Math.abs(worldZ - bestZ) <= EPSILON
        && (distance < bestDistance - EPSILON || (Math.abs(distance - bestDistance) <= EPSILON && v.gy > bestY)))) {
        best = k;
        bestZ = worldZ;
        bestDistance = distance;
        bestY = v.gy;
      }
    }
    return best;
  }

  private shoot(cannon: CannonSlot, instant: boolean) {
    const s = this.state;
    const { color, slotIndex } = cannon;
    const voxels = s.golemVoxels, candidates = this.exposedIndices[color];
    const k = instant ? candidates.length - 1 : this.aim(cannon, candidates);
    const i = candidates[k];
    candidates[k] = candidates[candidates.length - 1];
    candidates.pop();
    const voxel = voxels[i];
    voxels[i] = this.shattered[i];
    this.masks[i] = 0;
    s.remainingVoxels--;
    s.exposedColorCounts[color]--;
    // Only immediate neighbors gain faces. Skip the voxel above this one,
    // whose newly opened underside is outside the firing rules.
    for (let d = 0; d < 6; d++) {
      if (d === 4) continue;
      const j = this.grid.neighbors[i * 6 + d];
      if (j < 0 || !voxels[j].alive) continue;
      const wasBuried = !this.masks[j];
      this.masks[j] |= 1 << (d ^ 1);
      if (wasBuried) this.expose(j);
    }
    // Removing a distant blocker can uncover a recess on the same floor,
    // or directly below it, even when none of its adjacent cells changed.
    for (const j of this.occluded) {
      const v = voxels[j];
      if (v.gy === voxel.gy || (v.gx === voxel.gx && v.gz === voxel.gz)) this.expose(j);
    }
    cannon.lastTargetVoxelId = voxel.id;
    cannon.fireCooldown = s.fireInterval;
    s.idleSinceHitSec = 0;
    s.maxCombo = Math.max(s.maxCombo, ++s.combo);
    const damagePopup = 10 + Math.min(20, s.combo);
    s.score += damagePopup;
    if (this.events) {
      const { id: voxelId, gx, gy, gz } = voxel;
      // A frame may carry several shots. Report their simulation times
      // independently of frame batching and floating-point summation noise.
      const elapsedSec = Math.round(s.elapsedSec * 1e9) / 1e9;
      this.events.push(
        { type: 'cannon_fire', slotIndex, color, voxelId, gx, gy, gz, combo: s.combo, elapsedSec },
        { type: 'voxel_shatter', voxelId, color, gx, gy, gz, damagePopup },
      );
    }
    if (--cannon.ammo === 0) {
      s.cannons[slotIndex] = null;
      this.events?.push({ type: 'cannon_empty', slotIndex, color });
    }
    if (!instant) this.refreshFacing();
  }

  private win() {
    const s = this.state;
    const par = s.initialBlockCount + s.totalSpawnedCount + 2;
    const assists = s.hintsUsed + s.undosUsed;
    s.status = 'won';
    s.starsEarned = assists === 0 && s.moves <= par ? 3
      : assists <= 1 || s.moves <= par + 2 ? 2 : 1;
    s.efficiencyBonus = (s.hintsUsed ? 0 : 150) + (s.undosUsed ? 0 : 100)
      + 50 * Math.max(0, par - s.moves);
    s.score += s.efficiencyBonus;
    this.events?.push({ type: 'level_won', level: s.level, score: s.score });
  }

  /** Time-free searches can turn to any exposed target between shots. Real
   * volleys recheck the actual sight line after every shot, even in one tick. */
  advance(seconds?: number) {
    this.step(seconds);
    if (seconds === undefined) this.refreshFacing();
  }

  /** Search-only branches never render or tick in real time. Skip projecting
   * the surface at an unused angle after every board move. */
  settleForSearch() {
    this.step();
  }

  private step(seconds?: number) {
    const s = this.state;
    const instant = seconds === undefined;
    const targets = instant ? s.exposedColorCounts : s.frontFacingColorCounts;
    let budget = seconds ?? Infinity;
    while (s.status === 'playing') {
      for (const cannon of s.cannons) {
        if (cannon?.state === 'charging' && cannon.chargeProgress >= 1 - EPSILON) {
          cannon.chargeProgress = 1;
          cannon.state = 'waiting';
          this.events?.push({ type: 'cannon_charged', slotIndex: cannon.slotIndex, color: cannon.color });
        }
      }
      // A shot in a later slot may wake an earlier slot at this same instant.
      let fired = false;
      let lead: CannonSlot | undefined;
      for (const cannon of s.cannons) {
        if (!cannon || cannon.state === 'charging' || !targets[cannon.color] || cannon.fireCooldown > EPSILON) continue;
        if (!instant && !cannon.lastTargetVoxelId) {
          // Align the first visible shot to the ongoing volley. This also
          // staggers cannons that finished charging behind the same wall.
          lead ??= s.cannons.find(c => c?.lastTargetVoxelId && targets[c.color]) ?? cannon;
          const offset = (cannon.slotIndex - lead.slotIndex) * s.fireInterval * 0.25;
          const phase = (lead.fireCooldown + offset + s.fireInterval) % s.fireInterval;
          if (phase > EPSILON && phase < s.fireInterval - EPSILON) {
            cannon.fireCooldown = phase;
            continue;
          }
        }
        this.shoot(cannon, instant);
        lead ??= cannon;
        fired = true;
      }
      if (!s.remainingVoxels) {
        this.win();
        break;
      }
      if (fired) continue;

      let next = Infinity, buried = 0;
      s.needsRotate = false;
      for (const cannon of s.cannons) {
        if (!cannon) continue;
        if (cannon.state === 'charging') {
          next = Math.min(next, (1 - cannon.chargeProgress) * (cannon.chargeDuration ?? CHARGE));
        } else if (targets[cannon.color]) {
          cannon.state = 'firing';
          next = Math.min(next, cannon.fireCooldown);
        } else {
          cannon.state = 'waiting';
          if (s.exposedColorCounts[cannon.color]) s.needsRotate = true;
          else buried++;
        }
      }
      if (buried === s.maxSlots) {
        s.status = 'lost';
        s.failTip = jamTip(s);
        this.events?.push({ type: 'level_lost', level: s.level });
        break;
      }
      if (buried === s.maxSlots - 1 && !this.warned) {
        this.events?.push({ type: 'slot_jam_warn', occupiedSlots: buried });
      }
      this.warned = buried === s.maxSlots - 1;
      if (budget <= EPSILON || (instant && next === Infinity)) break;
      let dt = Math.min(next, budget);
      if (!instant) {
        // Split at resume time. When waiting for a rotating target, sample
        // inside long ticks so that a whole firing opportunity can't slip by.
        if (s.autoRotateResumeIn > 0) {
          dt = Math.min(dt, s.autoRotateResumeIn);
          s.autoRotateResumeIn -= dt;
        } else if (s.autoRotate) {
          if (s.needsRotate) {
            // Sample newly visible targets on the simulation clock. Retain
            // the time until the check across partial frames or other shots.
            const sample = Math.floor((s.elapsedSec + EPSILON) * 120) + 1;
            for (const c of s.cannons) {
              if (c?.state !== 'waiting' || !s.exposedColorCounts[c.color]) continue;
              if (c.fireCooldown <= EPSILON) c.fireCooldown = sample / 120 - s.elapsedSec;
              dt = Math.min(dt, c.fireCooldown);
            }
          }
          this.setTurntableAngle(s.turntableAngle + s.autoRotateSpeed * dt);
        }
        s.elapsedSec += dt;
        if (next === Infinity) {
          s.idleSinceHitSec += dt;
          if (s.idleSinceHitSec > COMBO_IDLE_SECONDS + EPSILON) s.combo = 0;
        }
      }
      for (const cannon of s.cannons) {
        if (cannon?.state === 'charging') cannon.chargeProgress += dt / (cannon.chargeDuration ?? CHARGE);
        else if (cannon) cannon.fireCooldown = Math.max(0, cannon.fireCooldown - dt);
      }
      budget -= dt;
    }
  }
}
