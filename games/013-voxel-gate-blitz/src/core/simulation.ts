import {
  BARREL_LABELS, BOSS_IMPACT_Z, BOSS_STANDOFF_Z, BULLET_MAX_RANGE, MAX_CAMPAIGN_LEVELS,
  MAX_PROJECTILES, PLAYER_FIRE_Y, PLAYER_MAX_X, PLAYER_MIN_X, SPLIT_SEAM_HYSTERESIS_X,
  TRACK_HALF_WIDTH, WEAPON_SPECS, computeDroneCount, computePowerMultiplier,
} from './constants';
import { CAMPAIGN_LEVELS, generateEndlessWave, RESCUE_GATE, rescueBarrel } from './levels';
import type {
  CoreState, GameEvent, GatePanel, GateRow, LevelBarrelDef, LevelDef, LevelGateDef, LossReason,
  VoxelCell, VoxelStructure, WeaponBarrel, WeaponTier,
} from './types';
import { createBossStructure, createWallStructure } from './voxelTemplates';

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const laneX = (x: number) => clamp(x, PLAYER_MIN_X, PLAYER_MAX_X);
const endlessSeed = 0x5018;

function createRow(def: LevelGateDef, index: number | 'rescue'): GateRow {
  const id = 'gate-' + index;
  const splitX = def.splitX ?? 0;
  const panels = def.panels.map((p): GatePanel => ({
    id: id + '-' + p.side, side: p.side, op: p.op, value: p.value,
    minValue: p.value,
    maxValue: p.maxValue ?? (p.op === 'mul' ? 3 : def.kind === 'single' ? 8 : p.value < 0 ? 16 : 12),
    shotsPerIncrement: p.op === 'mul' ? 12 : p.shotsPerIncrement ?? 2,
    shotProgress: 0, isPositive: p.op !== 'div' && p.value >= 0,
    hitFlashTimer: 0, flipAnimTimer: 0,
    minX: p.minX ?? (p.side === 'right' ? splitX : -TRACK_HALF_WIDTH),
    maxX: p.maxX ?? (p.side === 'left' ? splitX : TRACK_HALF_WIDTH),
  }));
  return {
    id, z: def.z, kind: def.kind, panels, splitX, dynamicSplit: !!def.dynamicSplit,
    splitPushPerDmg: def.splitPushPerDmg ?? 0.055,
    moveAmp: def.moveAmp ?? 0, moveSpeed: def.moveSpeed ?? 0, movePhase: 0,
    consumed: false, consumedPanelId: null,
  };
}

function createBarrel(b: LevelBarrelDef, index: number | 'rescue'): WeaponBarrel {
  return {
    id: 'barrel-' + index, x: b.x, z: b.z, radius: 0.6, hp: b.hp, maxHp: b.hp,
    reward: b.reward, label: BARREL_LABELS[b.reward], rollSpeed: b.rollSpeed ?? 4,
    rollAngle: 0, destroyed: false, passed: false, hitFlashTimer: 0,
  };
}

function setDivider(row: GateRow, x: number): void {
  row.splitX = clamp(x, -2.35, 2.35);
  row.panels[0].maxX = row.panels[1].minX = row.splitX;
}

function panelAt(row: GateRow, x: number, padding: number): GatePanel | undefined {
  if (x < row.panels[0].minX - padding || x > row.panels[row.panels.length - 1].maxX + padding) return;
  return row.panels[row.kind === 'pair' && x > row.splitX ? 1 : 0];
}

// Targets are stationary along the track. Sort their collision planes on spawn;
// sweeping a bolt across several planes also handles low frame rates and piercing.
type Plane =
  | { z: number; row: GateRow }
  | { z: number; barrel: WeaponBarrel }
  | { z: number; structure: VoxelStructure; cells: VoxelCell[] };

function collisionPlanes(s: CoreState): Plane[] {
  const planes: Plane[] = [];
  for (const row of s.gateRows) planes.push({ z: row.z, row });
  for (const barrel of s.barrels) planes.push({ z: barrel.z, barrel });
  for (const structure of [...s.walls, s.boss!]) {
    const layers = new Map<number, VoxelCell[]>();
    for (const cell of structure.voxels) {
      let cells = layers.get(cell.gz);
      if (!cells) {
        cells = [];
        layers.set(cell.gz, cells);
        planes.push({ z: cell.worldZ, structure, cells });
      }
      cells.push(cell);
    }
  }
  return planes.sort((a, b) => a.z - b.z);
}

export class GameSimulation {
  private state!: CoreState;
  private def!: LevelDef;
  private planes: Plane[] = [];
  private flashing: VoxelCell[] = [];
  private bonusDrones = 0;
  private shotId = 0;
  private inputX = 0;
  private gateRetry?: GateRow;
  private barrelRetry?: WeaponBarrel;
  private bossVisitedLeft = false;
  private bossVisitedRight = false;
  private bossOuterLeftHit = false;
  private bossOuterRightHit = false;
  private bossSteeredCount = 0;

  constructor(initialLevel = 1, startInTitle = true) {
    this.loadLevel(initialLevel, !startInTitle);
  }

  getState(): Readonly<CoreState> { return this.state; }

  startCampaign(level = 1): void { this.loadLevel(level); }
  startEndless(): void { this.setup(generateEndlessWave(1, endlessSeed), true, 1); }

  loadLevel(level: number, autoStart = true): void {
    const n = clamp(Math.trunc(level) || 1, 1, MAX_CAMPAIGN_LEVELS);
    this.setup(CAMPAIGN_LEVELS[n - 1], autoStart, 0);
  }

  resetLevel(autoStart = true): void {
    const s = this.state;
    this.setup(this.def, autoStart, s.endlessWave);
  }

  private setup(def: LevelDef, autoStart: boolean, wave: number): void {
    const previous = this.state;
    const onboardingSkipped = previous?.onboardingSkipped ?? false;
    const weapon = WEAPON_SPECS[def.startWeapon];
    this.def = def;
    this.inputX = this.bonusDrones = this.shotId = 0;
    this.flashing.length = 0;
    this.gateRetry = undefined;
    this.barrelRetry = undefined;
    this.bossVisitedLeft = this.bossVisitedRight = false;
    this.bossOuterLeftHit = this.bossOuterRightHit = false;
    this.bossSteeredCount = 0;
    this.state = {
      level: def.level, levelName: def.name, maxLevels: MAX_CAMPAIGN_LEVELS,
      chapter: def.chapter, chapterName: def.chapterName, levelTag: def.tag,
      mode: wave ? 'endless' : 'campaign', endlessWave: wave,
      status: autoStart ? 'playing' : 'title', phase: 'corridor', lossReason: 'none',
      missedBarrelHpLeft: null, missedBarrelSide: null, lastPowerLossSource: null,
      score: 0, bestScore: previous?.bestScore ?? 0, moves: 0, combo: 0, maxCombo: 0, stars: 0, elapsedSec: 0,
      playerX: 0, targetX: 0, playerZ: 0, trackLength: def.trackLength, progress: 0,
      power: def.startPower, drones: computeDroneCount(def.startPower, 0),
      weaponTier: weapon.tier, weaponId: weapon.id, weaponLabel: weapon.label,
      fireCooldown: 0, muzzleFlashTimer: 0,
      gateRows: def.gates.map(createRow),
      barrels: def.barrels.map(createBarrel),
      walls: def.walls.map((wall, i) => createWallStructure('wall-' + i, wall)),
      boss: createBossStructure('boss', def.boss), projectiles: [],
      voxelsShattered: 0, gatesFlipped: 0, barrelsDestroyed: 0, bossRemainingPct: 100,
      onboardingSkipped, onboardingStep: wave || def.level !== 1 || onboardingSkipped ? 3 : 0,
      onboardingCue: 'default',
      onboardingAchieved: { gateFlipped: false, barrelBroken: false, bossSwept: false },
      rulesModalOpen: false,
    };
    this.planes = collisionPlanes(this.state);
  }

  setPaused(paused: boolean): void {
    const s = this.state;
    if (s.status === 'paused' || s.status === 'playing') s.status = paused ? 'paused' : 'playing';
  }

  setRulesModalOpen(open: boolean): void { this.state.rulesModalOpen = open; }

  skipOnboarding(): void {
    this.state.onboardingSkipped = true;
    this.state.onboardingStep = 3;
    this.state.onboardingCue = 'default';
  }

  replayOnboarding(): void {
    this.state.onboardingSkipped = false;
    this.startCampaign();
  }

  setTargetX(x: number): void {
    const s = this.state;
    if (!Number.isFinite(x) || s.rulesModalOpen || s.status !== 'playing') return;
    this.inputX = laneX(x);
    let target = this.inputX;
    const row = s.gateRows.find(g => !g.consumed);
    if (row?.kind === 'pair' && row.z - s.playerZ < 10 && Math.abs(target - row.splitX) < SPLIT_SEAM_HYSTERESIS_X) {
      target = row.splitX + (s.targetX <= row.splitX ? -1 : 1) * SPLIT_SEAM_HYSTERESIS_X;
    }
    if (target !== s.targetX) {
      s.moves++;
      if (s.phase === 'boss_fight' && Math.abs(target - s.targetX) >= 0.25) this.bossSteeredCount++;
    }
    s.targetX = target;
  }

  // Accumulate small key presses even inside the divider's dead band.
  nudgeTargetX(dx: number): void { this.setTargetX(this.inputX + dx); }

  setPlayerXImmediate(x: number): void {
    if (!Number.isFinite(x) || this.state.rulesModalOpen) return;
    this.state.playerX = this.state.targetX = this.inputX = laneX(x);
  }

  tick(dt: number): GameEvent[] {
    const s = this.state;
    const events: GameEvent[] = [];
    dt = clamp(dt, 0, 0.05);
    if (!dt || s.status !== 'playing' || s.rulesModalOpen) return events;
    s.elapsedSec += dt;
    s.playerX += clamp(s.targetX - s.playerX, -18 * dt, 18 * dt);
    this.updateTimers(dt);
    s.fireCooldown -= dt;
    if (s.fireCooldown <= 0) this.fire(events);
    this.moveBolts(dt, events);
    const boss = s.boss!;
    s.bossRemainingPct = 100 * boss.remainingHp / boss.maxHp;
    if (s.phase === 'corridor') {
      s.playerZ = Math.min(s.playerZ + dt * this.def.runSpeed, boss.z - BOSS_STANDOFF_Z);
      this.passObstacles(events);
      if (s.status === 'playing' && boss.aliveCount && s.playerZ >= boss.z - BOSS_STANDOFF_Z) {
        s.phase = 'boss_fight';
        events.push({ type: 'boss_phase_started', bossName: boss.name, totalVoxels: boss.totalCount });
      }
    } else {
      s.playerZ += dt * this.def.boss.advanceSpeed;
    }
    s.progress = Math.min(1, s.playerZ / (s.trackLength - BOSS_STANDOFF_Z));
    if (s.status === 'playing' && !boss.aliveCount) this.victory(events);
    else if (s.phase === 'boss_fight' && boss.z - s.playerZ <= BOSS_IMPACT_Z) this.lose('boss_survived', events);
    s.bestScore = Math.max(s.bestScore, s.score);
    if (s.onboardingStep < 3) this.updateOnboarding();
    return events;
  }

  private updateOnboarding(): void {
    const s = this.state;
    const achieved = s.onboardingAchieved;
    // A barrel can be shot while the player is still deciding whether to retry the gate.
    // Colliding with a barrel also marks it destroyed, but awards no upgrade.
    achieved.gateFlipped = s.gatesFlipped > 0;
    achieved.barrelBroken = s.barrelsDestroyed > 0;
    switch (s.onboardingStep) {
      case 0: {
        const row = this.gateRetry ?? s.gateRows[0];
        const target = row.panels[0];
        if (!row.consumed) {
          // The first gate can flip before the player's first swipe. Keep
          // pointing at the current reward all the way to the crossing.
          if (target.isPositive) s.onboardingCue = 'collect_flipped_gate';
        } else if (!this.gateRetry && (!achieved.gateFlipped || row.consumedPanelId !== target.id)) {
          this.gateRetry = createRow(RESCUE_GATE, 'rescue');
          s.gateRows.push(this.gateRetry);
          this.planes = collisionPlanes(s);
          s.onboardingCue = 'missed_gate_retry';
        } else {
          // Skipping the rescue can leave a clear shot at gold before crossing.
          s.onboardingStep = achieved.barrelBroken ? 2 : 1;
          s.onboardingCue = achieved.barrelBroken ? 'boss_sweep' : 'default';
        }
        break;
      }
      case 1:
        if (achieved.barrelBroken || this.barrelRetry?.passed) {
          s.onboardingStep = 2;
          s.onboardingCue = achieved.barrelBroken ? 'boss_sweep' : 'missed_barrel_retry';
        } else if (s.barrels[0].passed && !this.barrelRetry) {
          this.barrelRetry = createBarrel(rescueBarrel(s.playerX), 'rescue');
          s.barrels.push(this.barrelRetry);
          this.planes = collisionPlanes(s);
          s.onboardingCue = 'missed_barrel_retry';
        }
        break;
      case 2:
        if (s.status === 'won') {
          achieved.bossSwept = true;
          s.onboardingStep = 3;
        } else if (s.phase === 'boss_fight') {
          this.updateBossSweep();
        }
        break;
    }
  }

  private updateBossSweep(): void {
    const s = this.state;
    if (s.moves > 0) {
      if (s.playerX <= -1.15) this.bossVisitedLeft = true;
      if (s.playerX >= 1.15) this.bossVisitedRight = true;
    }
    // A sweep can earn credit while cubes remain. Keep guiding until victory.
    s.onboardingAchieved.bossSwept = this.bossSteeredCount >= 2 &&
      this.bossVisitedLeft && this.bossVisitedRight && this.bossOuterLeftHit && this.bossOuterRightHit;

    let minAliveX = Infinity, maxAliveX = -Infinity;
    for (const v of s.boss!.voxels) {
      if (!v.alive) continue;
      minAliveX = Math.min(minAliveX, v.worldX);
      maxAliveX = Math.max(maxAliveX, v.worldX);
    }
    if (maxAliveX < s.playerX - 0.85) s.onboardingCue = 'boss_sweep_left';
    else if (minAliveX > s.playerX + 0.85) s.onboardingCue = 'boss_sweep_right';
    else s.onboardingCue = 'boss_sweep';
  }

  private updateTimers(dt: number): void {
    const s = this.state;
    s.muzzleFlashTimer = Math.max(0, s.muzzleFlashTimer - dt);
    for (const row of s.gateRows) {
      if (row.consumed) continue;
      if (row.moveAmp) {
        const prev = Math.sin(row.movePhase);
        row.movePhase += dt * row.moveSpeed;
        const dx = row.moveAmp * (Math.sin(row.movePhase) - prev);
        if (row.kind === 'pair') setDivider(row, row.splitX + dx);
        else {
          row.panels[0].minX += dx;
          row.panels[0].maxX += dx;
        }
      }
      for (const p of row.panels) {
        p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
        p.flipAnimTimer = Math.max(0, p.flipAnimTimer - dt);
      }
    }
    for (const b of s.barrels) {
      if (b.passed || b.destroyed) continue;
      b.rollAngle += b.rollSpeed * dt;
      b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
    }
    for (const w of s.walls) w.hitFlashTimer = Math.max(0, w.hitFlashTimer - dt);
    const boss = s.boss!;
    boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
    let count = 0;
    for (const v of this.flashing) {
      v.hitFlash = Math.max(0, v.hitFlash - dt);
      if (v.hitFlash > 0) this.flashing[count++] = v;
    }
    this.flashing.length = count;
  }

  private fire(events: GameEvent[]): void {
    const s = this.state;
    const spec = WEAPON_SPECS[s.weaponTier];
    const mult = computePowerMultiplier(s.power);
    s.fireCooldown += 1 / spec.fireRate;
    s.muzzleFlashTimer = 0.065;
    for (let i = 0; i < spec.boltsPerVolley + s.drones && s.projectiles.length < MAX_PROJECTILES; i++) {
      const drone = i - spec.boltsPerVolley;
      const fromDrone = drone >= 0;
      const offset = fromDrone ? (drone % 2 ? 1 : -1) * (1 + (drone >> 1)) * 0.54 : 0;
      const x = clamp(s.playerX + offset, -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
      const angle = fromDrone ? 0 : spec.spreadAngle * (i - (spec.boltsPerVolley - 1) / 2);
      s.projectiles.push({
        id: ++this.shotId, x, y: PLAYER_FIRE_Y + (fromDrone ? 0.35 + 0.1 * (drone >> 1) : 0),
        z: s.playerZ, vx: spec.boltSpeed * Math.sin(angle), vz: spec.boltSpeed * Math.cos(angle),
        damage: (fromDrone ? 0.45 : spec.damagePerBolt) * mult,
        tier: spec.tier, fromDrone, pierceLeft: fromDrone ? 1 : spec.pierce, life: 1.25,
      });
      if (fromDrone || i === 0) events.push({ type: 'shot_fired', tier: spec.tier, x, z: s.playerZ, fromDrone });
    }
  }

  private moveBolts(dt: number, events: GameEvent[]): void {
    const s = this.state;
    let count = 0;
    for (const bolt of s.projectiles) {
      const end = bolt.z + bolt.vz * dt;
      const limit = Math.min(end, s.playerZ + BULLET_MAX_RANGE);
      const width = WEAPON_SPECS[bolt.tier].hitWidth;
      for (const plane of this.planes) {
        if (plane.z < bolt.z) continue;
        if (plane.z >= limit) break;
        const x = bolt.x + bolt.vx * (plane.z - bolt.z) / bolt.vz;
        if ('row' in plane) {
          if (plane.row.consumed) continue;
          const panel = panelAt(plane.row, x, width);
          if (!panel) continue;
          this.hitGate(plane.row, panel, bolt.damage, x, events);
          bolt.pierceLeft = 0;
        } else if ('barrel' in plane) {
          const b = plane.barrel;
          // In First Fizz the outer wingman needs a direct hit. Extra aim
          // padding would auto-collect the barrel even on the far right rail.
          const padding = bolt.fromDrone && s.mode === 'campaign' && s.level === 1 ? 0 : width;
          if (b.destroyed || b.passed || Math.abs(b.x - x) > b.radius + padding) continue;
          this.hitBarrel(b, bolt.damage, events);
          bolt.pierceLeft = 0;
        } else {
          const { structure, cells } = plane;
          if (structure.passed || !structure.aliveCount) continue;
          // A layer is ordered bottom-up. Prefer the closest lane in the bolt's
          // vertical band, then carve upwards as the lower cells disappear.
          const reach = width + structure.voxelSize / 2;
          while (bolt.pierceLeft > 0) {
            let nearest: VoxelCell | undefined;
            let distance = Infinity;
            for (const v of cells) {
              if (!v.alive) continue;
              const dx = Math.abs(v.worldX - x);
              if (dx > reach) continue;
              const d = dx + Math.abs(v.worldY - bolt.y);
              if (d < distance) { nearest = v; distance = d; }
            }
            if (!nearest) break;
            this.damageCell(structure, nearest, bolt.damage, events);
            bolt.pierceLeft--;
            if (nearest.alive) break;
          }
        }
        if (!bolt.pierceLeft) break;
      }
      bolt.life -= dt;
      if (bolt.pierceLeft && bolt.life > 0 && end <= limit) {
        bolt.x += bolt.vx * dt;
        bolt.z = end;
        s.projectiles[count++] = bolt;
      }
    }
    s.projectiles.length = count;
  }

  private addCombo(): void {
    const s = this.state;
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
  }

  private hitGate(row: GateRow, p: GatePanel, damage: number, x: number, events: GameEvent[]): void {
    if (row.dynamicSplit) {
      setDivider(row, row.splitX + (p.side === 'left' ? 1 : -1) * damage * row.splitPushPerDmg);
    }
    p.hitFlashTimer = 0.08;
    p.shotProgress += damage;
    // Division keeps the displayed divisor until all four increments are paid.
    while (p.value < p.maxValue) {
      const cost = p.shotsPerIncrement * (p.op === 'div' ? 4 : 1);
      if (p.shotProgress < cost) break;
      p.shotProgress -= cost;
      const before = p.value;
      if (p.op === 'div') {
        p.op = 'add';
        p.value = 4;
      } else p.value++;
      if (!p.isPositive && p.value >= 0) {
        p.isPositive = true;
        p.flipAnimTimer = 0.55;
        this.state.gatesFlipped++;
        this.addCombo();
        this.state.score += 100;
        events.push({ type: 'gate_flipped', gateId: p.id, x, z: row.z, newValue: p.value });
      }
      this.addCombo();
      events.push({
        type: 'gate_tick', gateId: p.id, x, z: row.z, newValue: p.value,
        isPositive: p.isPositive, delta: p.value - before,
      });
    }
    if (p.value === p.maxValue) p.shotProgress = 0;
  }

  private hitBarrel(b: WeaponBarrel, damage: number, events: GameEvent[]): void {
    const s = this.state;
    b.hitFlashTimer = 0.08;
    b.hp = Math.max(0, b.hp - damage);
    events.push({ type: 'barrel_hit', barrelId: b.id, x: b.x, z: b.z, hpRatio: b.hp / b.maxHp });
    if (b.hp > 0) return;
    b.destroyed = true;
    s.barrelsDestroyed++;
    this.addCombo();
    s.score += 150;
    const prev = s.weaponTier;
    switch (b.reward) {
      case 'drones_3': this.bonusDrones += 3; s.power += 6; break;
      case 'power_10': s.power += 10; break;
      case 'weapon_upgrade':
        if (prev === 4) s.power += 5;
        else s.weaponTier = (prev + 1) as WeaponTier;
        break;
      default: {
        const target = b.reward === 'weapon_tier_2' ? 2 : b.reward === 'weapon_tier_3' ? 3 : 4;
        s.weaponTier = clamp(prev + 1, target, 4) as WeaponTier;
      }
    }
    s.drones = computeDroneCount(s.power, this.bonusDrones);
    events.push({
      type: 'barrel_destroyed', barrelId: b.id, x: b.x, z: b.z,
      reward: b.reward, label: b.label, newTier: s.weaponTier,
    });
    if (prev !== s.weaponTier) {
      const spec = WEAPON_SPECS[s.weaponTier];
      s.weaponId = spec.id;
      s.weaponLabel = spec.label;
      events.push({ type: 'weapon_evolved', tier: spec.tier, weaponId: spec.id, label: spec.label });
    }
  }

  private damageCell(w: VoxelStructure, v: VoxelCell, damage: number, events: GameEvent[]): void {
    const s = this.state;
    w.remainingHp = Math.max(0, w.remainingHp - Math.min(v.hp, damage));
    v.hp = Math.max(0, v.hp - damage);
    w.hitFlashTimer = 0.06;
    if (v.hp === 0) {
      v.alive = false;
      w.aliveCount--;
      if (!w.aliveCount) w.remainingHp = 0;
      s.voxelsShattered++;
      if (w.kind === 'boss' && s.onboardingStep === 2) {
        if (v.localX <= -1.2 && s.playerX <= -0.8) this.bossOuterLeftHit = true;
        if (v.localX >= 1.2 && s.playerX >= 0.8) this.bossOuterRightHit = true;
      }
      s.score += w.kind === 'boss' ? 15 : 5;
      this.addCombo();
    } else {
      if (!v.hitFlash) this.flashing.push(v);
      v.hitFlash = 0.08;
    }
    events.push({
      type: v.alive ? 'voxel_hit' : 'voxel_destroyed', structureId: w.id,
      x: v.worldX, y: v.worldY, z: v.worldZ, colorId: v.colorId, isBoss: w.kind === 'boss',
    });
  }

  private changePower(power: number, source: NonNullable<CoreState['lastPowerLossSource']>, events: GameEvent[]): void {
    const s = this.state;
    if (power < s.power) {
      s.combo = 0;
      s.lastPowerLossSource = source;
    }
    s.power = Math.max(0, power);
    s.drones = computeDroneCount(s.power, this.bonusDrones);
    if (!s.power) this.lose('power_depleted', events);
  }

  private passObstacles(events: GameEvent[]): void {
    const s = this.state;
    for (const row of s.gateRows) {
      if (row.consumed || row.z > s.playerZ) continue;
      row.consumed = true;
      const p = panelAt(row, s.playerX, 0.35);
      if (!p) continue;
      row.consumedPanelId = p.id;
      const power = p.op === 'add' ? s.power + p.value :
        p.op === 'mul' ? Math.min(180, s.power * p.value) : Math.floor(s.power / p.value);
      events.push({
        type: 'gate_passed', gateId: p.id, x: s.playerX, z: row.z,
        isPositive: p.isPositive, op: p.op, value: p.value, powerAfter: Math.max(0, power),
      });
      this.changePower(power, 'gate', events);
      if (!s.power) return;
    }
    for (const b of s.barrels) {
      if (b.passed || b.z - s.playerZ >= 0.75) continue;
      const collided = Math.abs(b.z - s.playerZ) < 0.75 && Math.abs(b.x - s.playerX) < b.radius + 0.45;
      if (s.playerZ < b.z && (b.destroyed || !collided)) continue;
      b.passed = true;
      if (b.destroyed) continue;
      // A collision consumes the can without awarding it. Remember HP before impact.
      const hitsLeft = Math.ceil(b.hp);
      if (s.missedBarrelHpLeft === null || hitsLeft < s.missedBarrelHpLeft) {
        s.missedBarrelHpLeft = hitsLeft;
        s.missedBarrelSide = b.x >= 0 ? 'right' : 'left';
      }
      if (collided) {
        b.destroyed = true;
        b.hp = 0;
        this.changePower(s.power - 3, 'barrel', events);
        if (!s.power) return;
      }
    }
    for (const w of s.walls) {
      if (w.passed || s.playerZ < w.z - 0.45) continue;
      w.passed = true;
      let blocked = 0;
      for (const v of w.voxels) {
        if (!v.alive || Math.abs(v.worldX - s.playerX) > 0.65) continue;
        this.damageCell(w, v, v.hp, events);
        blocked++;
      }
      if (!blocked) continue;
      const cost = Math.min(s.power, Math.max(2, Math.ceil(blocked * 0.6)));
      events.push({ type: 'wall_impact', structureId: w.id, x: s.playerX, z: w.z, powerLost: cost });
      this.changePower(s.power - cost, 'wall', events);
      if (!s.power) return;
    }
  }

  private lose(reason: LossReason, events: GameEvent[]): void {
    const s = this.state;
    s.status = 'lost';
    s.lossReason = reason;
    events.push({ type: 'player_lost', reason, bossRemainingPct: s.bossRemainingPct });
  }

  private victory(events: GameEvent[]): void {
    const s = this.state;
    const boss = s.boss!;
    const margin = (boss.z - s.playerZ - BOSS_IMPACT_Z) / (BOSS_STANDOFF_Z - BOSS_IMPACT_Z);
    s.stars = margin >= 0.35 || s.power >= 18 ? 3 : margin >= 0.15 ? 2 : 1;
    s.score += 500 * s.stars;
    s.progress = 1;
    s.status = 'won';
    events.push({ type: 'boss_defeated', x: boss.centerX, z: boss.z, stars: s.stars });
    if (s.mode === 'endless') {
      events.push({ type: 'endless_wave_cleared', wave: s.endlessWave });
      const wave = s.endlessWave + 1;
      this.setup(generateEndlessWave(wave, endlessSeed), true, wave);
      this.state.score = s.score;
      this.state.maxCombo = s.maxCombo;
      this.state.bestScore = Math.max(s.bestScore, s.score);
      this.state.elapsedSec = s.elapsedSec;
      this.state.playerX = this.state.targetX = this.inputX = s.playerX;
    }
  }
}
