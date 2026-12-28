import type { AlchemyColor, CannonSlot, CoreState, GolemVoxel, HintMove, LevelDef, SimEvent } from './types';

const CHARGE = 0.32;
const INTERVAL = 0.085;
const EPSILON = 1e-9;
const COMBO_IDLE_SECONDS = 3.5;

function emptyCounts(): Record<AlchemyColor, number> {
  return { red: 0, green: 0, blue: 0, amber: 0 };
}

/** Geometry stays fixed through every shot and every branch of a search. */
class Armor {
  readonly front: number[];
  readonly behind: number[];
  readonly priority: number[];

  constructor(voxels: GolemVoxel[]) {
    const adjacent = (v: GolemVoxel, delta: number) => voxels.findIndex(
      w => w.gx === v.gx && w.gy === v.gy && w.gz === v.gz + delta,
    );
    this.front = voxels.map(v => adjacent(v, 1));
    this.behind = voxels.map(v => adjacent(v, -1));
    const center = Math.max(...voxels.map(v => v.gx)) / 2;
    this.priority = voxels.map((_, i) => i).sort((i, j) => {
      const a = voxels[i], b = voxels[j];
      return b.gz - a.gz || Math.abs(a.gx - center) - Math.abs(b.gx - center) || a.gy - b.gy || a.gx - b.gx;
    });
  }
}

// Internally the shape offsets are immutable and shared by all search branches.
export function copyState(s: CoreState, copyShapes = false): CoreState {
  return {
    ...s,
    blocks: s.blocks.map(b => ({ ...b, cells: copyShapes ? b.cells.map(cell => ({ ...cell })) : b.cells })),
    gates: s.gates.map(g => ({ ...g })),
    cannons: s.cannons.map(c => c && { ...c }),
    golemVoxels: s.golemVoxels.map(v => ({ ...v })),
    exposedColorCounts: { ...s.exposedColorCounts },
    tools: { ...s.tools },
    hintMove: s.hintMove && { ...s.hintMove },
  };
}

/** Only validated coordinates enter this layer. Searches omit the event sink. */
export class Engine {
  readonly state: CoreState;
  private readonly armor: Armor;
  private readonly events?: SimEvent[];
  private warned = false;

  constructor(state: CoreState, events?: SimEvent[], armor = new Armor(state.golemVoxels)) {
    this.state = state;
    this.armor = armor;
    this.events = events;
  }

  static start(def: LevelDef, maxLevels: number, events?: SimEvent[]) {
    const { level, name, rows, cols, maxSlots, blocks, gates, golemVoxels, tools } = def;
    const engine = new Engine({
      level, maxLevels, levelName: name, status: 'playing',
      score: 0, moves: 0, combo: 0, elapsedSec: 0, rows, cols, maxSlots,
      initialBlockCount: blocks.length, hintsUsed: 0, undosUsed: 0, meltsUsed: 0,
      maxCombo: 0, idleSinceHitSec: 0, efficiencyBonus: 0, starsEarned: 0,
      blocks: blocks.map(b => ({ ...b, cells: b.cells.map(cell => ({ ...cell })) })),
      gates: gates.map(g => ({ ...g })),
      cannons: Array(maxSlots).fill(null),
      golemVoxels: golemVoxels.map(v => ({ ...v, alive: true, hp: 1 })),
      totalVoxels: golemVoxels.length, remainingVoxels: golemVoxels.length,
      exposedColorCounts: emptyCounts(), tools: { ...tools },
      hintMove: null, tutorialActive: !!def.tutorialHint, canUndo: false,
    }, events);
    for (const v of engine.exposed()) engine.state.exposedColorCounts[v.color]++;
    return engine;
  }

  fork(): Engine {
    return new Engine(copyState(this.state), undefined, this.armor);
  }

  exposed(): GolemVoxel[] {
    const voxels = this.state.golemVoxels;
    return voxels.filter((v, i) => v.alive && !voxels[this.armor.front[i]]?.alive);
  }

  move({ blockId, targetR, targetC, gateId }: HintMove) {
    const s = this.state;
    const index = s.blocks.findIndex(b => b.id === blockId);
    const block = s.blocks[index];
    const { color, r, c, ammo } = block;
    s.moves++;
    s.tutorialActive = false;
    s.hintMove = null;
    if (r !== targetR || c !== targetC) {
      this.events?.push({ type: 'block_moved', blockId, fromR: r, fromC: c, toR: targetR, toC: targetC });
      block.r = targetR;
      block.c = targetC;
    }
    if (!gateId) return;

    const slotIndex = s.cannons.indexOf(null);
    s.blocks.splice(index, 1);
    s.cannons[slotIndex] = {
      id: 'cannon-' + blockId, slotIndex, color, ammo, maxAmmo: ammo,
      fireCooldown: 0, state: 'charging', chargeProgress: 0, sourceGateId: gateId, lastTargetVoxelId: null,
    };
    this.events?.push({
      type: 'sand_drain', blockId, gateId, color, slotIndex,
      cells: block.cells.map(({ dr, dc }) => ({ r: targetR + dr, c: targetC + dc })),
    });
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
  }

  private shoot(cannon: CannonSlot) {
    const s = this.state;
    const { color, slotIndex } = cannon;
    const voxels = s.golemVoxels;
    const i = this.armor.priority.find(k => {
      const v = voxels[k];
      return v.alive && v.color === color && !voxels[this.armor.front[k]]?.alive;
    })!;
    const voxel = voxels[i];
    voxel.alive = false;
    voxel.hp = 0;
    s.remainingVoxels--;
    s.exposedColorCounts[color]--;
    const next = voxels[this.armor.behind[i]];
    if (next?.alive) s.exposedColorCounts[next.color]++;
    cannon.lastTargetVoxelId = voxel.id;
    cannon.fireCooldown = INTERVAL;
    s.idleSinceHitSec = 0;
    s.maxCombo = Math.max(s.maxCombo, ++s.combo);
    const damagePopup = 10 + Math.min(20, s.combo);
    s.score += damagePopup;
    if (this.events) {
      const { id: voxelId, gx, gy, gz } = voxel;
      this.events.push(
        { type: 'cannon_fire', slotIndex, color, voxelId, gx, gy, gz, combo: s.combo },
        { type: 'voxel_shatter', voxelId, color, gx, gy, gz, damagePopup },
      );
    }
    if (--cannon.ammo === 0) {
      s.cannons[slotIndex] = null;
      this.events?.push({ type: 'cannon_empty', slotIndex, color });
    }
  }

  private win() {
    const s = this.state;
    const par = s.initialBlockCount + 2;
    const assists = s.hintsUsed + s.undosUsed;
    s.status = 'won';
    s.starsEarned = assists === 0 && s.moves <= par ? 3
      : assists <= 1 || s.moves <= par + 2 ? 2 : 1;
    s.efficiencyBonus = (s.hintsUsed ? 0 : 150) + (s.undosUsed ? 0 : 100)
      + 50 * Math.max(0, par - s.moves);
    s.score += s.efficiencyBonus;
    this.events?.push({ type: 'level_won', level: s.level, score: s.score });
  }

  /** Jump to the next charge or shot, preserving fractional time across frame boundaries.
   * Without a time budget the very same loop runs until idle, without advancing the clock. */
  advance(seconds?: number) {
    const s = this.state;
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
      for (const cannon of s.cannons) {
        if (!cannon || cannon.state === 'charging') continue;
        if (s.exposedColorCounts[cannon.color] && cannon.fireCooldown <= EPSILON) {
          this.shoot(cannon);
          fired = true;
        }
      }
      if (!s.remainingVoxels) {
        this.win();
        return;
      }
      if (fired) continue;

      let next = Infinity, waiting = 0;
      for (const cannon of s.cannons) {
        if (!cannon) continue;
        if (cannon.state === 'charging') {
          next = Math.min(next, (1 - cannon.chargeProgress) * CHARGE);
        } else if (s.exposedColorCounts[cannon.color]) {
          cannon.state = 'firing';
          next = Math.min(next, cannon.fireCooldown);
        } else {
          cannon.state = 'waiting';
          waiting++;
        }
      }
      if (waiting === s.maxSlots) {
        s.status = 'lost';
        this.events?.push({ type: 'level_lost', level: s.level });
        return;
      }
      if (waiting === s.maxSlots - 1 && !this.warned) {
        this.events?.push({ type: 'slot_jam_warn', occupiedSlots: waiting });
      }
      this.warned = waiting === s.maxSlots - 1;
      if (budget <= 0) return;
      const dt = Math.min(next, budget);
      if (seconds !== undefined) s.elapsedSec += dt;
      if (next === Infinity) {
        // Only unused real time counts as idle. Solver flushes have no wall clock.
        if (seconds !== undefined) {
          s.idleSinceHitSec += dt;
          if (s.idleSinceHitSec > COMBO_IDLE_SECONDS + EPSILON) s.combo = 0;
        }
        return;
      }
      for (const cannon of s.cannons) {
        if (cannon?.state === 'charging') cannon.chargeProgress += dt / CHARGE;
        else if (cannon?.state === 'firing') cannon.fireCooldown -= dt;
      }
      budget -= dt;
    }
  }
}
