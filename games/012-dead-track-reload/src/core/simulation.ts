import { ENDLESS_WAVE_LENGTH, generateEndlessWave, getLevelDefinition, TOTAL_LEVELS } from './levels';
import { CHAPTERS, WEAPON_NAMES } from './types';
import type {
  CoreState, FailReason, FireResult, LaneIndex, LaneResult, LevelEntitySpec, Projectile, SimEvent,
  SimEventType, TrackEntity, TutorialState, TutorialStepId,
} from './types';

const STEP = 1 / 60;
const CONTACT = 2;
export const BOSS_DIRECT_HIT_RANGE = 44;
const guns = {
  1: { rate: 8.5, gain: 0.14, damage: 1, range: BOSS_DIRECT_HIT_RANGE, pierce: 0, barrels: [-0.28, 0.28] },
  2: { rate: 11.5, gain: 0.14, damage: 1.5, range: 44, pierce: 0, barrels: [-0.42, 0, 0.42] },
  3: { rate: 15.5, gain: 0.09, damage: 2, range: 48, pierce: 1, barrels: [-0.5, -0.18, 0.18, 0.5] },
  4: { rate: 20, gain: 0.045, damage: 3, range: 54, pierce: 2, barrels: [-0.48, 0.48] },
};

function fireRate(s: CoreState) {
  const gun = guns[s.weaponTier];
  return Math.min(36, gun.rate * (1 + (s.firepower - 1) * gun.gain) * (s.overdriveActive ? 2 : 1));
}

export function bossDirectRange(s: Readonly<CoreState>) {
  return guns[s.weaponTier].range;
}

export function bossTarget(s: Readonly<CoreState>) {
  const boss = s.entities[s.entities.length - 1];
  const distance = boss.z - s.z;
  if (!boss.alive || distance > bossDirectRange(s) + 8) return null;
  return distance <= bossDirectRange(s) ? 'shoot' : 'ahead';
}

const hazardTips = {
  barricade: 'Striped walls stop every gun. Switch lanes early!',
  shifter: 'Stalker ambush! Watch the arrow and dodge its landing lane.',
  brute: 'Armor held! Evolve first or blast a nearby barrel.',
  zombie: 'Stay in lane to mow down the pack before crossing.',
  barrel: 'Rammed a barrel! Line up early to ignite it.',
  penalty_gate: 'Red gate hit! Keep firing until it flips blue or dodge.',
};

function failureTip(s: CoreState, reason: NonNullable<FailReason>) {
  if (reason !== 'boss_ram') return hazardTips[reason];
  const def = getLevelDefinition(s.level);
  const needsUpgrade = s.weaponTier < def.threeStarTier;
  const lanes = ['left', 'center', 'right'];
  if (s.bossMaxPhases >= 2 && s.bossWeakLane !== null) {
    const aim = `Phase ${s.bossPhase}! Follow the glow (${lanes[s.bossWeakLane]}) for 2× DPS.`;
    return needsUpgrade ? `${aim} Take Blue Evo Gates to LV.${def.threeStarTier}.`
      : `${aim} Shatter prisms for Overdrive!`;
  }
  if (needsUpgrade && s.weaponTier < 3) {
    return `Boss armor held at ${s.weaponName}! Shoot & drive through Blue Evo Gates to reach LV.${def.threeStarTier}.`;
  }
  // A minigun has already evolved twice. Point out the specific missed
  // final upgrade, even on tracks where three stars require the Gatling.
  const missed = needsUpgrade && def.entities.find(e => e.gateTier === def.threeStarTier);
  const gates = missed ? `the ${lanes[missed.lane]} LV.${missed.gateTier} gate` : 'blue/red gates';
  return `Boss armor held at ${s.weaponName} (PWR ×${s.firepower})! Pump ${gates} for PWR and shatter prisms for 2× Overdrive!`;
}

interface Lesson {
  id: TutorialStepId;
  kind: TrackEntity['kind'];
  range: number;
  prompt: string;
  subHint: string;
}

const lessons: Partial<Record<number, Lesson[]>> = {
  1: [
    { id: 'dodge', kind: 'barricade', range: 28, prompt: 'DRAG LEFT — DODGE BARRICADE!', subHint: 'AUTO-FIRE IS ON! JUST STEER.' },
    { id: 'shoot_gate', kind: 'evo_gate', range: 46, prompt: 'HOLD LANE — PUMP BLUE GATE!', subHint: 'BULLETS UPGRADE YOUR GUN!' },
    // Leave the evolution visible at full speed before calling for the next swipe.
    { id: 'overdrive', kind: 'crystal', range: 21, prompt: 'DRAG RIGHT — SHATTER PRISM!', subHint: '3-LANE ZAP + 2X OVERDRIVE!' },
    { id: 'boss_melt', kind: 'boss', range: 46, prompt: 'FULL AUTO — MELT THE BOSS!', subHint: 'STEER & UNLEASH THE STORM!' },
  ],
  2: [
    { id: 'flip_gate', kind: 'penalty_gate', range: 46, prompt: 'SHOOT RED GATE TO FLIP IT BLUE!', subHint: 'DRIVE THROUGH BLUE FOR POWER!' },
    { id: 'barrel_chain', kind: 'barrel', range: 40, prompt: 'BLAST BARREL — WIPE ALL LANES!', subHint: 'LINE UP WITH THE BARREL.' },
  ],
  10: [{ id: 'boss_weak', kind: 'boss', range: 52, prompt: 'GLOWING LANE = 2X BOSS DPS!', subHint: 'FOLLOW THE GLOW WHEN IT MOVES!' }],
  11: [{ id: 'stalker', kind: 'shifter', range: 40, prompt: 'WATCH ARROW — STALKER HOPS LANES!', subHint: 'TRACK ITS LANDING LANE.' }],
  21: [{ id: 'brute', kind: 'brute', range: 40, prompt: 'HEAVY BRUTE — BOOST DPS OR BLAST!', subHint: 'DODGE IF ARMOR HOLDS!' }],
};

function tutorialState(level: number, skipped = false): TutorialState {
  const totalSteps = lessons[level]?.length ?? 0;
  return {
    active: false, completed: skipped || !totalSteps, skipped, stepIndex: 0, totalSteps,
    stepId: null, prompt: '', subHint: '', highlightLane: null, dangerLanes: [], targetEntityId: null,
    dragDirection: null, highlightFire: false, slowMoFactor: 1, spotlightActive: false, blocking: false,
  };
}

function spawn(specs: LevelEntitySpec[], prefix: string): TrackEntity[] {
  return specs.map((spec, i) => {
    const hp = spec.hp ?? 1;
    const shifter = spec.kind === 'shifter';
    return {
      kind: spec.kind, z: spec.z, lane: spec.lane, subX: spec.subX,
      id: `${prefix}-${i}`, hp, maxHp: hp, value: spec.value ?? 0,
      gateTier: spec.gateTier, gateHits: 0, gateHitsPerTick: spec.gateHitsPerTick, maxGateValue: spec.maxGateValue,
      alive: true, hitFlash: 0, animPhase: (i * 2.4 + spec.z) % (2 * Math.PI),
      wideTarget: spec.kind === 'boss',
      shiftTriggerDist: spec.shiftTriggerDist, shiftTargetLane: spec.shiftTargetLane,
      shifted: shifter ? false : undefined, shiftTelegraph: shifter ? 0 : undefined,
      visualLaneX: shifter ? spec.lane - 1 : undefined,
    };
  });
}

function initialState(level: number, bestScore: number, tutorial: TutorialState): CoreState {
  const def = getLevelDefinition(level);
  return {
    mode: 'campaign', phase: 'title', level: def.level, totalLevels: TOTAL_LEVELS, maxLevels: TOTAL_LEVELS,
    chapter: def.chapter, chapterName: def.chapterName, flowTag: def.flowTag,
    levelName: def.name, difficultyTier: def.tier, z: 0, length: def.length,
    progress: 0, speed: def.baseSpeed, baseSpeed: def.baseSpeed,
    lane: 1, targetLane: 1, laneVisualX: 0, laneTilt: 0, hp: 2, maxHp: 2,
    invulnTimer: 0, fireCooldown: 0, muzzleFlashTimer: 0, recoilTimer: 0,
    autoFireActive: false, firepower: def.startFirepower, maxFirepower: 10,
    fireRate: guns[def.startWeaponTier].rate, overdriveActive: false, overdriveTimer: 0, overdriveMax: 3.5,
    overdriveCharge: 0, ammo: 0, maxAmmo: 100, weaponTier: def.startWeaponTier,
    weaponName: WEAPON_NAMES[def.startWeaponTier],
    score: 0, bestScore, combo: 0, maxCombo: 0, comboTimer: 0, kills: 0, shotsFired: 0,
    hitsLanded: 0, gatesFlipped: 0, crystalsTriggered: 0, barrelsDetonated: 0, dodgesCount: 0, hitsTaken: 0, starsEarned: 0,
    bossDefeated: false, bossHp: def.bossHp, bossMaxHp: def.bossHp, endlessWave: 0,
    bossPhase: 1, bossMaxPhases: def.bossPhases, bossWeakLane: def.bossPhases > 1 ? 1 : null,
    failReason: null, failTip: '',
    elapsedTime: 0, firstRewardTime: null, hitStopTimer: 0,
    entities: spawn(def.entities, `L${def.level}`), projectiles: [], tutorial, lastEventId: 0,
  };
}

function isMob(e: TrackEntity) {
  return e.kind === 'zombie' || e.kind === 'brute' || e.kind === 'shifter';
}

function hazard(e: TrackEntity): e is TrackEntity & { kind: NonNullable<FailReason> } {
  return isMob(e) || e.kind === 'barricade' || e.kind === 'barrel' || (e.kind === 'penalty_gate' && e.value < 0);
}

function decay(value: number, dt: number) {
  return value <= dt + 1e-9 ? 0 : value - dt;
}

export class DeadTrackSimulation {
  private state: CoreState;
  private events: SimEvent[] = [];
  private remainder = 0;
  private front = 0; // First depth-sorted entity still within the contact range.

  constructor(initialLevel = 1, bestScore = 0) {
    this.state = initialState(initialLevel, bestScore, tutorialState(initialLevel));
    this.state.fireRate = fireRate(this.state);
  }

  getState(): Readonly<CoreState> {
    const s = this.state;
    return {
      ...s, tutorial: { ...s.tutorial, dangerLanes: [...s.tutorial.dangerLanes] },
      entities: s.entities.map(e => ({ ...e })),
      projectiles: s.projectiles.map(p => ({ ...p, hitEntityIds: [...p.hitEntityIds] })),
    };
  }

  fork(): DeadTrackSimulation {
    const branch = new DeadTrackSimulation();
    branch.state = this.getState();
    branch.remainder = this.remainder;
    branch.front = this.front;
    return branch;
  }

  drainEvents(): SimEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  private emit(type: SimEventType, source: { lane: LaneIndex; z: number } = this.state,
               data?: Partial<SimEvent>) {
    const s = this.state;
    this.events.push({
      id: ++s.lastEventId, type, time: s.elapsedTime, lane: source.lane, z: source.z,
      tier: s.weaponTier, combo: s.combo, overdrive: s.overdriveActive, ...data,
    });
  }

  startCampaign(level = 1, enableTutorial?: boolean): void {
    this.loadLevel(level, { replayTutorial: enableTutorial });
  }

  loadLevel(level: number, options: { autoPlay?: boolean; replayTutorial?: boolean } = {}): void {
    const def = getLevelDefinition(level);
    const skip = options.replayTutorial === false ||
      (options.replayTutorial === undefined && this.state.mode === 'campaign' && this.state.level === def.level && this.state.tutorial.completed);
    this.state = initialState(def.level, this.state.bestScore, tutorialState(def.level, skip));
    this.events = [];
    this.front = this.remainder = 0;
    const s = this.state;
    s.fireRate = fireRate(s);
    if (options.autoPlay !== false) {
      s.phase = 'playing';
      s.autoFireActive = true;
      this.updateTutorial();
    }
  }

  startEndless(): void {
    this.state = initialState(1, this.state.bestScore, tutorialState(0));
    this.state.mode = 'endless';
    this.state.phase = 'playing';
    this.state.autoFireActive = true;
    this.state.length = 0;
    this.events = [];
    this.remainder = 0;
    this.nextWave();
  }

  private nextWave() {
    const s = this.state;
    const wave = generateEndlessWave(++s.endlessWave, s.length);
    s.levelName = `Endless Wave ${s.endlessWave}`;
    s.difficultyTier = getLevelDefinition(s.endlessWave).tier;
    const chapter = CHAPTERS[Math.floor((s.endlessWave - 1) / 2) % CHAPTERS.length];
    s.chapter = chapter.id;
    s.chapterName = chapter.name;
    s.flowTag = 'standard';
    s.progress = (s.z - s.length) / wave.waveLength;
    s.length += wave.waveLength;
    s.baseSpeed = s.speed = wave.speed;
    s.bossHp = s.bossMaxHp = wave.bossHp;
    s.bossDefeated = false;
    s.bossPhase = s.bossMaxPhases = 1;
    s.bossWeakLane = null;
    s.entities = spawn(wave.entities, `W${s.endlessWave}`);
    s.projectiles = [];
    this.front = 0;
  }

  resetLevel(): void {
    if (this.state.mode === 'endless') this.startEndless();
    else this.startCampaign(this.state.level);
  }

  setPaused(paused: boolean): void {
    const s = this.state;
    if (paused && s.phase === 'playing') s.phase = 'paused';
    else if (!paused && s.phase === 'paused') s.phase = 'playing';
    s.autoFireActive = s.phase === 'playing';
  }

  skipTutorial(): void {
    const s = this.state;
    if (s.mode !== 'campaign' || s.tutorial.completed) return;
    s.tutorial = tutorialState(s.level, true);
    s.speed = s.baseSpeed;
  }

  replayTutorial(): void {
    this.startCampaign(1, true);
  }

  private updateTutorial() {
    const s = this.state;
    const t = s.tutorial;
    if (t.completed) return;
    const lesson = lessons[s.level]![t.stepIndex];
    const target = s.entities.find(e => e.kind === lesson.kind)!;
    const distance = target.z - s.z;
    if (distance > lesson.range) return;
    const dodge = lesson.id === 'dodge';
    if (!target.alive || distance < -CONTACT || (dodge && s.lane === 0)
        || (lesson.id === 'flip_gate' && target.value > 0) || target.shifted
        || (lesson.id === 'brute' && distance < 10)) {
      const next = tutorialState(s.level);
      next.stepIndex = t.stepIndex + 1;
      next.completed = next.stepIndex === next.totalSteps;
      s.tutorial = next;
      s.speed = s.baseSpeed;
      this.emit('tutorial_advance', s, { amount: next.stepIndex });
      if (!next.completed) this.updateTutorial();
      return;
    }
    if (!t.active) {
      t.active = t.spotlightActive = true;
      t.stepId = lesson.id;
      t.prompt = lesson.prompt;
      t.subHint = lesson.subHint;
      t.targetEntityId = target.id;
      if (dodge) t.dangerLanes = [1];
    }
    const lane = dodge ? 0 : lesson.id === 'boss_weak' ? s.bossWeakLane! : target.shiftTargetLane ?? target.lane;
    t.highlightLane = lane;
    t.dragDirection = s.lane > lane ? 'left' : s.lane < lane ? 'right' : 'hold';
    const steer = s.level === 1 && (dodge || lesson.id === 'overdrive');
    t.blocking = steer && s.lane !== lane;
    t.slowMoFactor = t.blocking ? 0.35 : 1;
    if (steer) s.speed = s.baseSpeed * t.slowMoFactor;
  }

  setLane(target: LaneIndex): LaneResult {
    const s = this.state;
    if (s.phase !== 'playing' || target === s.lane || (target !== 0 && target !== 1 && target !== 2)) {
      return { moved: false, lane: s.lane };
    }
    const dodge = s.entities.some(e => e.alive && e.lane === s.lane && hazard(e)
      && e.z - s.z >= CONTACT && e.z - s.z <= 26);
    if (dodge) s.dodgesCount++;
    s.laneTilt = (target - s.lane) * 0.18;
    s.lane = s.targetLane = target;
    this.emit('lane_switch', s, dodge ? { label: 'NICE DODGE!' } : {});
    this.updateTutorial();
    return { moved: true, lane: target };
  }

  switchLane(delta: -1 | 1): LaneResult {
    return this.setLane((this.state.lane + delta) as LaneIndex);
  }

  fire(): FireResult {
    const s = this.state;
    return { fired: false, reason: 'auto_fire', ammoLeft: s.ammo, tier: s.weaponTier };
  }

  private launch() {
    const s = this.state;
    const gun = guns[s.weaponTier];
    const barrelIndex = s.shotsFired % gun.barrels.length;
    s.shotsFired++;
    s.fireCooldown += 1 / s.fireRate;
    s.muzzleFlashTimer = 0.045;
    s.recoilTimer = 0.065;
    s.projectiles.push({
      id: `P${s.shotsFired}`, tier: s.weaponTier, lane: s.lane, x: s.lane - 1, z: s.z,
      barrelOffset: gun.barrels[barrelIndex], speed: 108, damage: gun.damage,
      pierceRemaining: gun.pierce + (s.overdriveActive ? 2 : 0),
      ricochetRemaining: 0, overdrive: s.overdriveActive, hitEntityIds: [], alive: true, maxZ: s.z + gun.range,
    });
    this.emit('auto_fire', s, { barrelIndex });
  }

  private reward(points: number) {
    const s = this.state;
    s.firstRewardTime ??= s.elapsedTime;
    s.comboTimer = 3.5;
    s.maxCombo = Math.max(s.maxCombo, ++s.combo);
    s.score += points * Math.min(s.combo, 8);
  }

  private pump(e: TrackEntity) {
    if (e.value >= e.maxGateValue!) return;
    e.gateHits = e.gateHits! + 1;
    if (e.gateHits < e.gateHitsPerTick!) return;
    e.gateHits = 0;
    const flipped = e.value === -1;
    e.value = flipped ? 1 : e.value + 1;
    this.reward(25);
    this.emit('gate_charge', e, { gateValue: e.value, flippedToBlue: false });
    if (flipped) {
      this.state.gatesFlipped++;
      this.emit('gate_flip', e, { gateValue: 1, flippedToBlue: true, label: 'FLIPPED!' });
    }
  }

  private claim(e: TrackEntity) {
    const s = this.state;
    e.alive = false;
    const before = s.firepower;
    s.firepower = Math.min(s.maxFirepower, Math.max(1, before + e.value));
    if (e.value < 0) {
      this.emit('gate_hit_red', e, { gateValue: e.value, amount: before - s.firepower });
      if (before === 1 && !s.invulnTimer) this.playerHit('penalty_gate');
      return;
    }
    this.reward(100);
    this.emit('gate_claim_blue', e, { gateValue: e.value, amount: s.firepower - before, label: `+${e.value} POWER` });
    if (e.gateTier && e.gateTier > s.weaponTier) {
      s.weaponTier = e.gateTier;
      s.weaponName = WEAPON_NAMES[s.weaponTier];
      this.emit('weapon_evolve', e, { label: `EVOLVED: ${s.weaponName}!` });
    }
  }

  private charge(e: TrackEntity, amount: number) {
    const s = this.state;
    s.overdriveCharge = Math.min(100, s.overdriveCharge + amount);
    if (s.overdriveCharge === 100) {
      s.overdriveActive = true;
      s.overdriveTimer = s.overdriveMax;
      this.emit('overdrive_start', e, { label: '2X OVERDRIVE!' });
    } else if (s.overdriveActive) {
      // During fever the meter shows remaining time. Preserve a crate's
      // partial refill when the next tick derives charge from that timer.
      s.overdriveTimer = s.overdriveMax * s.overdriveCharge / 100;
    }
  }

  private damageMob(e: TrackEntity, amount: number) {
    const s = this.state;
    const brute = e.kind === 'brute';
    e.hp = Math.max(0, e.hp - amount);
    e.alive = e.hp > 0;
    if (e.alive) this.emit(brute ? 'hit_brute' : 'hit_zombie', e, { amount });
    else {
      s.kills++;
      this.reward(brute ? 150 : e.kind === 'shifter' ? 130 : 100);
      this.emit(brute ? 'kill_brute' : 'kill_zombie', e, { amount });
    }
  }

  private damageBoss(e: TrackEntity, p: Projectile) {
    const s = this.state;
    const weakHit = p.lane === s.bossWeakLane;
    const amount = p.damage * (weakHit ? 2 : 1);
    e.hp = s.bossHp = Math.max(0, e.hp - amount);
    this.emit('hit_boss', e, { lane: p.lane, amount, weakHit, tier: p.tier, overdrive: p.overdrive });
    if (!e.hp) {
      e.alive = false;
      s.bossDefeated = true;
      s.kills++;
      this.reward(500);
      s.hitStopTimer = 0.067;
      this.emit('kill_boss', e, { amount, weakHit, label: 'BOSS SHATTERED!' });
    } else if (s.bossPhase < s.bossMaxPhases &&
      e.hp * s.bossMaxPhases <= s.bossMaxHp * (s.bossMaxPhases - s.bossPhase)) {
      s.bossPhase = s.bossPhase === 1 ? 2 : 3;
      s.bossWeakLane = s.bossPhase === 2 ? 0 : 2;
      s.hitStopTimer = 0.05;
      this.emit('boss_phase_shift', e, { lane: s.bossWeakLane, label: `PHASE ${s.bossPhase}!` });
    }
  }

  private explode(e: TrackEntity) {
    const s = this.state;
    // Mark spent before visiting neighbours. Barrels may ignite one another.
    e.alive = false;
    e.hp = 0;
    const crystal = e.kind === 'crystal';
    this.reward(crystal ? 150 : 75);
    s.hitStopTimer = Math.max(s.hitStopTimer, crystal ? 0.045 : 0.035);
    const arcPoints = [{ lane: e.lane, z: e.z }];
    if (crystal) {
      s.crystalsTriggered++;
      arcPoints.push({ lane: 0, z: e.z + 3 }, { lane: 2, z: e.z + 6 },
        { lane: 1, z: e.z + 13 }, { lane: 0, z: e.z + 20 }, { lane: 2, z: e.z + 23 });
      this.emit('crystal_ricochet', e, { arcPoints, label: 'PRISM ZAP!' });
      this.charge(e, 100);
    } else {
      s.barrelsDetonated++;
      this.emit('barrel_explode', e, { label: 'BOOM!', arcPoints });
    }
    for (const target of s.entities) {
      if (!target.alive) continue;
      const dz = target.z - e.z;
      if (crystal ? dz < -12 || dz > 26 : Math.abs(dz) > 12) continue;
      if (!crystal && (isMob(target) || target.kind === 'barrel')) {
        arcPoints.push({ lane: target.lane, z: target.z });
      }
      if (isMob(target)) this.damageMob(target, target.hp);
      else if (target.kind === 'barrel') this.explode(target);
    }
  }

  private impact(e: TrackEntity, p: Projectile) {
    const s = this.state;
    s.hitsLanded++;
    e.hitFlash = 0.075;
    const amount = p.damage;
    switch (e.kind) {
      case 'barricade':
        this.emit('barricade_clank', e, { amount: 0 });
        break;
      case 'evo_gate': case 'penalty_gate':
        this.pump(e);
        break;
      case 'boss':
        this.damageBoss(e, p);
        break;
      case 'supply_crate': case 'crystal': case 'barrel':
        e.hp = Math.max(0, e.hp - amount);
        this.emit(e.kind === 'supply_crate' ? 'crate_hit' : e.kind === 'barrel' ? 'barrel_hit' : 'crystal_hit', e, { amount });
        if (e.hp) break;
        if (e.kind === 'supply_crate') {
          e.alive = false;
          this.reward(75);
          s.firepower = Math.min(s.maxFirepower, s.firepower + e.value);
          this.emit('crate_break', e, { amount: e.value, label: `+${e.value} POWER` });
          this.charge(e, 35);
        } else this.explode(e);
        break;
      default:
        this.damageMob(e, amount);
    }
  }

  private advanceCombat() {
    const s = this.state;
    const entities = s.entities;
    while (this.front < entities.length && entities[this.front].z < s.z - CONTACT) this.front++;
    for (let i = this.front; i < entities.length; i++) {
      const e = entities[i];
      const distance = e.z - s.z;
      if (distance > 55) break;
      if (e.hitFlash) e.hitFlash = decay(e.hitFlash, STEP);
      if (!e.alive || e.kind !== 'shifter') continue;
      if (!e.shifted) {
        const trigger = e.shiftTriggerDist!;
        if (distance > trigger + 16) continue;
        e.shiftTelegraph = 1 - (distance - trigger) / 16;
        if (distance > trigger) continue;
        e.lane = e.shiftTargetLane!;
        e.shifted = true;
        e.shiftTelegraph = 0;
        this.emit('shifter_hop', e);
      }
      e.visualLaneX! += (e.lane - 1 - e.visualLaneX!) * (1 - Math.exp(-18 * STEP));
    }
    // All rounds travel at the same speed. Visit the oldest (furthest)
    // first, moving the end of the candidate interval back down the track.
    // Every segment is (previousZ, nextZ], including the very last fraction.
    let end = this.front;
    let live = 0;
    for (let i = 0; i < s.projectiles.length; i++) {
      const p = s.projectiles[i];
      const next = Math.min(p.maxZ, p.z + p.speed * STEP);
      if (!i) while (end < entities.length && entities[end].z <= next) end++;
      while (end > this.front && entities[end - 1].z > next) end--;
      let first = end;
      while (first > this.front && entities[first - 1].z > p.z) first--;
      for (let j = first; j < end; j++) {
        const e = entities[j];
        if (!e.alive || (!e.wideTarget && p.lane !== e.lane)) continue;
        if (e.maxGateValue !== undefined && e.value === e.maxGateValue) continue;
        p.hitEntityIds.push(e.id);
        this.impact(e, p);
        if (!p.pierceRemaining || e.kind === 'barricade' || e.kind === 'boss' || e.gateHitsPerTick) {
          p.alive = false;
          break;
        }
        p.pierceRemaining--;
      }
      p.z = next;
      if (p.alive && next < p.maxZ) s.projectiles[live++] = p;
    }
    s.projectiles.length = live;
  }

  private playerHit(reason: NonNullable<FailReason>, fatal = false) {
    const s = this.state;
    const amount = fatal ? s.hp : 1;
    s.hp -= amount;
    s.hitsTaken++;
    s.invulnTimer = 0.85;
    s.combo = s.comboTimer = 0;
    this.emit('player_hit', s, { amount });
    if (!s.hp) {
      s.phase = 'failed';
      s.autoFireActive = false;
      s.failReason = reason;
      s.failTip = failureTip(s, reason);
      s.bestScore = Math.max(s.score, s.bestScore);
      this.emit('level_failed');
    }
  }

  private contacts() {
    const s = this.state;
    for (let i = this.front; i < s.entities.length; i++) {
      const e = s.entities[i];
      if (e.z - s.z > CONTACT) break;
      if (!e.alive) continue;
      if (e.kind === 'boss') {
        this.playerHit('boss_ram', true);
        return;
      }
      if (e.lane !== s.lane) continue;
      if (e.kind === 'evo_gate' || e.kind === 'penalty_gate') this.claim(e);
      else if (hazard(e)) {
        if (e.kind !== 'barricade') e.alive = false;
        if (!s.invulnTimer) this.playerHit(e.kind);
      }
      if (!s.hp) return;
    }
  }

  private finish() {
    const s = this.state;
    if (s.mode === 'endless') {
      s.score += 500 * s.endlessWave;
      s.bestScore = Math.max(s.bestScore, s.score);
      s.hp = Math.min(s.maxHp, s.hp + 1);
      this.nextWave();
      return;
    }
    s.phase = 'won';
    s.autoFireActive = false;
    s.z = s.length;
    s.progress = 1;
    const evolved = s.weaponTier >= getLevelDefinition(s.level).threeStarTier;
    s.starsEarned = s.hitsTaken ? 1 : evolved && s.crystalsTriggered ? 3 : 2;
    s.score += s.firepower * 50 + (s.hitsTaken ? 0 : 300);
    s.bestScore = Math.max(s.score, s.bestScore);
    this.emit('level_won', s, { amount: s.starsEarned });
  }

  private advance() {
    const s = this.state;
    if (s.fireCooldown <= 1e-9) this.launch();
    s.fireCooldown -= STEP; // Carry the fractional period even at 36 rounds/sec.
    s.elapsedTime += STEP;
    s.invulnTimer = decay(s.invulnTimer, STEP);
    s.muzzleFlashTimer = decay(s.muzzleFlashTimer, STEP);
    s.recoilTimer = decay(s.recoilTimer, STEP);
    s.comboTimer = decay(s.comboTimer, STEP);
    if (!s.comboTimer) s.combo = 0;
    if (s.overdriveActive) {
      s.overdriveTimer = decay(s.overdriveTimer, STEP);
      s.overdriveCharge = 100 * s.overdriveTimer / s.overdriveMax;
      if (!s.overdriveTimer) {
        s.overdriveActive = false;
        this.emit('overdrive_end');
      }
    }

    // Impact stops affect only forward travel. Steering and fire never stall.
    s.laneVisualX += (s.targetLane - 1 - s.laneVisualX) * (1 - Math.exp(-16 * STEP));
    s.laneTilt *= Math.exp(-9 * STEP);
    const moving = Math.max(0, STEP - s.hitStopTimer);
    s.hitStopTimer = decay(s.hitStopTimer, STEP);
    const sprint = s.bossDefeated && !s.entities.some(e => e.alive && e.z > s.z && hazard(e));
    // Give the final volleys room to land just before a boss ram.
    const boss = s.entities[s.entities.length - 1];
    const approach = Math.max(0, 1 - (boss.z - s.z) / 22);
    s.speed = s.baseSpeed * (sprint ? 2.15 : (1 - 0.24 * approach) * s.tutorial.slowMoFactor);
    s.z += s.speed * moving;
    s.progress = s.mode === 'endless' ? 1 - (s.length - s.z) / ENDLESS_WAVE_LENGTH : s.z / s.length;
    this.advanceCombat();
    this.contacts();
    s.ammo = Math.round(s.overdriveCharge);
    s.fireRate = fireRate(s);
    if (s.phase !== 'playing') return;
    this.updateTutorial();
    if (s.z >= s.length) this.finish();
  }

  step(dt: number): void {
    if (this.state.phase !== 'playing' || !(dt > 0)) return;
    this.remainder += Math.min(dt, 0.05);
    while (this.remainder + 1e-10 >= STEP && this.state.phase === 'playing') {
      this.remainder -= STEP;
      this.advance();
    }
  }
}
