import { ENDLESS_WAVE_LENGTH, generateEndlessWave, getLevelDefinition, TOTAL_LEVELS } from './levels';
import { CHAPTERS, WEAPON_NAMES } from './types';
import type {
  CoreState, FailReason, FireResult, LaneIndex, LaneResult, LevelEntitySpec, Projectile, SimEvent,
  SimEventType, TrackEntity, TutorialState, WeaponTier,
} from './types';

const guns = {
  1: { speed: 95, damage: 1, range: 38, cooldown: 0.22 },
  2: { speed: 92, damage: 2, range: 34, cooldown: 0.22 },
  3: { speed: 86, damage: 2, range: 40, cooldown: 0.25 },
  4: { speed: 180, damage: 3, range: 52, cooldown: 0.28 },
};

export const BOSS_DIRECT_HIT_RANGE = 32;
const BOSS_CONTACT = 2.2;
const FINISHER_GAP = 8;

const hazardTips = {
  barricade: 'Hit a striped barricade! Swipe early — save bullets for brutes & crystals.',
  shifter: 'Ambushed by a Stalker! Watch its side arrow telegraph before switching.',
  brute: 'Blocked by an Armored Brute! Evolve to T2+ or blast a crystal/barrel.',
  zombie: 'Crashed into zombies! Dodge to save ammo or snipe a gold crystal.',
  barrel: 'Rammed a live fuel barrel! Shoot it early to wipe nearby enemies.',
};

function failureTip(s: Readonly<CoreState>, reason: NonNullable<FailReason>) {
  if (reason !== 'boss_dry' && reason !== 'boss_ram') return hazardTips[reason];
  if (s.bossMaxPhases >= 2 && s.bossWeakLane !== null) {
    return s.ammo === 0
      ? `Out of ammo on Boss Phase ${s.bossPhase}! Chain gold crystals (+2 AMMO) & fire from the glowing weak lane.`
      : 'Boss armor held! Switch to the glowing weak lane (+1 DMG) and fire early!';
  }
  if (s.ammo === 0) return 'Out of ammo at the Boss! Dodge early hazards & snipe gold crystals (+2 AMMO).';
  return s.weaponTier < getLevelDefinition(s.level).threeStarTier
    ? `Boss armor held with ${s.ammo} ammo left! Grab Blue Evo Gates & fire early when SHOOT THE BOSS! lights up.`
    : `Rammed the Boss with ${s.ammo} ammo left! Start firing as soon as SHOOT THE BOSS! lights up.`;
}

function introStage(s: Readonly<CoreState>) {
  return s.mode === 'campaign' && s.difficultyTier === 'intro';
}

export function bossDirectRange(s: Readonly<CoreState>) {
  return introStage(s) ? BOSS_DIRECT_HIT_RANGE : 38;
}

// Every map and wave ends with its wide boss. Use the same launch position
// for the banner and the projectile, even when a frame crosses the threshold.
export function bossTarget(s: Readonly<CoreState>) {
  const boss = s.entities.at(-1)!;
  const distance = boss.z - s.z;
  if (!boss.alive || distance > 48) return null;
  return distance <= bossDirectRange(s) ? 'shoot' : 'ahead';
}

export function finishingShot(s: Readonly<CoreState>) {
  if (!introStage(s) || s.bossDefeated) return;
  const boss = s.entities.at(-1)!;
  return s.projectiles.find(p => p.maxZ === boss.z && p.damage >= boss.hp);
}

const lessons = [
  { stepId: 'dodge', from: 14, to: 44, slowMoFactor: 0.30, highlightLane: null, highlightFire: false,
    prompt: 'SWIPE or A/D — Dodge & save ammo!', subHint: 'Move left or right.' },
  { stepId: 'ricochet', from: 66, to: 102, slowMoFactor: 0.28, highlightLane: 2, highlightFire: true,
    prompt: 'LINE UP RIGHT & FIRE — Shoot Crystal for +2 AMMO!', subHint: 'Line up on the right.' },
  { stepId: 'evolve', from: 128, to: 162, slowMoFactor: 0.34, highlightLane: 0, highlightFire: false,
    prompt: 'SWITCH LANE — Grab Shotgun Gate to evolve!', subHint: 'Drive through the blue gate.' },
] as const;

function tutorialState(completed: boolean, skipped = false): TutorialState {
  return {
    active: false, completed, skipped, stepIndex: 0, stepId: null, prompt: '', subHint: '',
    highlightLane: null, highlightFire: false, slowMoFactor: 1,
  };
}

function spawn(specs: LevelEntitySpec[], prefix: string): TrackEntity[] {
  // Keep the same field order for all spawns. Solver forks copy these records
  // on every decision, including the many entities that never change lanes.
  return specs.map((spec, i) => {
    const hp = spec.hp ?? (spec.kind === 'brute' ? 2 : 1);
    const shifter = spec.kind === 'shifter';
    return {
      kind: spec.kind, z: spec.z, lane: spec.lane,
      id: `${prefix}-${i}`, hp, maxHp: hp, value: spec.value ?? 0,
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
    ammo: def.startAmmo, maxAmmo: def.maxAmmo, weaponTier: def.startWeaponTier,
    weaponName: WEAPON_NAMES[def.startWeaponTier],
    score: 0, bestScore, combo: 0, maxCombo: 0, comboTimer: 0, kills: 0, shotsFired: 0,
    crystalsTriggered: 0, barrelsDetonated: 0, dodgesCount: 0, hitsTaken: 0, starsEarned: 0,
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
  return isMob(e) || e.kind === 'barricade' || e.kind === 'barrel';
}

function decay(value: number, dt: number) {
  return value <= dt + 1e-9 ? 0 : value - dt;
}

export class DeadTrackSimulation {
  private state: CoreState;
  private events: SimEvent[] = [];

  constructor(initialLevel = 1, bestScore = 0) {
    this.state = initialState(initialLevel, bestScore, tutorialState(false));
  }

  getState(): Readonly<CoreState> {
    const s = this.state;
    return {
      ...s, tutorial: { ...s.tutorial }, entities: s.entities.map(e => ({ ...e })),
      projectiles: s.projectiles.map(p => ({ ...p, hitEntityIds: [...p.hitEntityIds] })),
    };
  }

  // Branch from an exact checkpoint. Events already emitted belong to the parent.
  fork(): DeadTrackSimulation {
    const branch = new DeadTrackSimulation();
    branch.state = this.getState();
    return branch;
  }

  drainEvents(): SimEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  private emit(type: SimEventType, source: { lane: LaneIndex; z: number } = this.state,
               data: Partial<SimEvent> = {}) {
    const s = this.state;
    this.events.push({
      id: ++s.lastEventId, type, time: s.elapsedTime, lane: source.lane, z: source.z,
      tier: s.weaponTier, combo: s.combo, ...data,
    });
  }

  startCampaign(level = 1, enableTutorial?: boolean): void {
    this.loadLevel(level, { replayTutorial: enableTutorial });
  }

  loadLevel(level: number, options: { autoPlay?: boolean; replayTutorial?: boolean } = {}): void {
    const { bestScore, tutorial } = this.state;
    const replay = options.replayTutorial === true && getLevelDefinition(level).level === 1;
    this.state = initialState(level, bestScore, tutorialState(
      !replay && tutorial.completed, options.replayTutorial === false,
    ));
    if (options.autoPlay !== false) this.state.phase = 'playing';
    this.events = [];
  }

  startEndless(): void {
    this.state = initialState(1, this.state.bestScore, tutorialState(this.state.tutorial.completed));
    const s = this.state;
    s.mode = 'endless';
    s.phase = 'playing';
    s.maxAmmo = 10;
    s.length = 0;
    this.events = [];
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
  }

  resetLevel(): void {
    const s = this.state;
    if (s.mode === 'endless') this.startEndless();
    else this.startCampaign(s.level, s.tutorial.skipped ? false : undefined);
  }

  setPaused(paused: boolean): void {
    if (paused && this.state.phase === 'playing') this.state.phase = 'paused';
    else if (!paused && this.state.phase === 'paused') this.state.phase = 'playing';
  }

  skipTutorial(): void {
    const s = this.state;
    if (s.mode !== 'campaign' || s.level !== 1 || s.tutorial.completed) return;
    s.tutorial = tutorialState(true, true);
    s.speed = s.baseSpeed;
  }

  replayTutorial(): void {
    this.startCampaign(1, true);
  }

  private updateTutorial() {
    const s = this.state;
    const t = s.tutorial;
    if (s.mode !== 'campaign' || s.level !== 1 || t.completed || t.skipped) return;
    const step = lessons[t.stepIndex];
    const done = s.z >= step.to || (t.stepIndex === 0 ? s.lane !== 1 :
      t.stepIndex === 1 ? s.crystalsTriggered > 0 : s.weaponTier > 1);
    if (done) {
      const completed = t.stepIndex === lessons.length - 1;
      s.tutorial = { ...tutorialState(completed), stepIndex: completed ? t.stepIndex : t.stepIndex + 1 };
      s.speed = s.baseSpeed;
      this.emit('tutorial_advance', s, { amount: t.stepIndex + 1 });
    } else if (!t.active && s.z >= step.from) {
      t.active = true;
      t.stepId = step.stepId;
      t.prompt = step.prompt;
      t.subHint = step.subHint;
      t.highlightLane = step.highlightLane;
      t.highlightFire = step.highlightFire;
      t.slowMoFactor = step.slowMoFactor;
      s.speed = s.baseSpeed * t.slowMoFactor;
    }
  }

  setLane(target: LaneIndex): LaneResult {
    const s = this.state;
    if (s.phase !== 'playing' || target === s.lane || ![0, 1, 2].includes(target)) {
      return { moved: false, lane: s.lane };
    }
    const dodge = s.entities.some(e => e.alive && e.lane === s.lane && hazard(e)
      && e.z - s.z >= 2 && e.z - s.z <= 26);
    if (dodge) s.dodgesCount++;
    s.laneTilt = (target - s.lane) * 0.18;
    s.lane = s.targetLane = target;
    this.emit('lane_switch', s, dodge ? { label: 'NICE DODGE!' } : {});
    this.updateTutorial();
    return { moved: true, lane: target };
  }

  shiftLane(delta: -1 | 1): LaneResult {
    return this.setLane((this.state.lane + delta) as LaneIndex);
  }

  fire(): FireResult {
    const s = this.state;
    const result: FireResult = { fired: false, ammoLeft: s.ammo, tier: s.weaponTier };
    if (s.phase !== 'playing') return { ...result, reason: 'not_playing' };
    if (s.fireCooldown > 0) return { ...result, reason: 'cooldown' };
    if (!s.ammo) {
      this.emit('dry_fire');
      return { ...result, reason: 'no_ammo' };
    }
    const tier = s.weaponTier;
    const gun = guns[tier];
    const boss = s.entities.at(-1)!;
    const distance = boss.z - s.z;
    const locked = bossTarget(s) === 'shoot';
    // Capture the vulnerable lane at launch, even if the buggy moves mid-flight.
    const damage = gun.damage + (locked && s.lane === s.bossWeakLane ? 1 : 0);
    // Only a locked round has the boss as its endpoint. Earlier shots can
    // still trigger crystals with their normal range, without a second hit.
    const limit = boss.alive ? boss.z - BOSS_CONTACT : Infinity;
    const maxZ = locked ? boss.z : Math.min(s.z + gun.range, limit);
    // At 32 units an ordinary shell would leave 40 units of empty track.
    // Follow the visible finishing shot at road speed into the last 20 units.
    const travel = distance - BOSS_CONTACT;
    const chase = locked && introStage(s) && boss.hp <= damage
      ? Math.max(0, distance - FINISHER_GAP) / s.baseSpeed : 0;
    const speed = chase ? Math.min(gun.speed, travel / chase) : gun.speed;
    s.ammo--;
    s.shotsFired++;
    s.fireCooldown = locked ? Math.max(gun.cooldown, travel / speed) : gun.cooldown;
    s.muzzleFlashTimer = 0.12;
    s.recoilTimer = 0.14;
    s.projectiles.push({
      id: `P${s.shotsFired}`, tier, lane: s.lane, x: s.lane - 1, z: s.z, speed,
      damage, pierceRemaining: tier === 4 ? 99 : tier === 2 ? 1 : 0,
      ricochetRemaining: tier === 3 ? 1 : 0, hitEntityIds: [], alive: true, maxZ,
    });
    this.emit('fire');
    return { ...result, fired: true, reason: 'ok', ammoLeft: s.ammo };
  }

  private reward(points: number) {
    const s = this.state;
    s.firstRewardTime ??= s.elapsedTime;
    s.comboTimer = 3.5;
    s.maxCombo = Math.max(s.maxCombo, ++s.combo);
    s.score += points * Math.min(s.combo, 8);
  }

  private collect(e: TrackEntity) {
    const s = this.state;
    e.alive = false;
    s.firstRewardTime ??= s.elapsedTime;
    if (e.kind === 'ammo_crate') {
      const amount = e.value || 4;
      s.ammo = Math.min(s.ammo + amount, s.maxAmmo);
      this.emit('ammo_pickup', e, { amount, label: `+${amount} AMMO` });
      return;
    }
    const gate = e.kind === 'evo_gate';
    const capped = !gate && s.weaponTier === 4;
    const target = gate && e.value ? e.value : s.weaponTier + 1;
    s.weaponTier = Math.min(4, Math.max(s.weaponTier, target)) as WeaponTier;
    s.weaponName = WEAPON_NAMES[s.weaponTier];
    const amount = gate ? 1 : capped ? 3 : 2;
    s.ammo = Math.min(s.ammo + amount, s.maxAmmo);
    if (capped) s.score += 300;
    this.emit('weapon_evolve', e, { amount, label: `EVOLVED: ${s.weaponName}!` });
  }

  private damage(e: TrackEntity, amount: number, arcPoints?: SimEvent['arcPoints']) {
    const s = this.state;
    e.hp = Math.max(0, e.hp - amount);
    e.alive = e.hp > 0;
    e.hitFlash = 0.12;
    if (e.kind === 'boss') {
      s.bossHp = e.hp;
      if (e.alive) {
        this.emit('hit_boss', e, { amount, arcPoints });
        while (s.bossPhase < s.bossMaxPhases &&
          e.hp <= Math.ceil(s.bossMaxHp * (s.bossMaxPhases - s.bossPhase) / s.bossMaxPhases)) {
          s.bossPhase = s.bossPhase === 1 ? 2 : 3;
          s.bossWeakLane = s.bossPhase === 2 ? 0 : 2;
          s.hitStopTimer = 0.05;
          this.emit('boss_phase_shift', e, { lane: s.bossWeakLane, label: `PHASE ${s.bossPhase}!` });
        }
      } else {
        s.bossDefeated = true;
        s.score += 500;
        s.kills++;
        s.firstRewardTime ??= s.elapsedTime;
        s.hitStopTimer = 0.07;
        this.emit('kill_boss', e, { amount, label: 'BOSS SHATTERED!', arcPoints });
      }
      return;
    }
    const brute = e.kind === 'brute';
    if (e.alive) this.emit(brute ? 'hit_brute' : 'hit_zombie', e, { amount, arcPoints });
    else {
      s.kills++;
      this.reward(brute ? 150 : e.kind === 'shifter' ? 130 : 100);
      this.emit(brute ? 'kill_brute' : 'kill_zombie', e, { amount, arcPoints });
    }
  }

  private explode(e: TrackEntity, arcPoints?: SimEvent['arcPoints']) {
    const s = this.state;
    // Consume first: mutually adjacent drums and crystals can trigger each other.
    e.alive = false;
    e.hp = 0;
    const crystal = e.kind === 'crystal';
    this.reward(crystal ? 150 : 75);
    s.hitStopTimer = Math.max(s.hitStopTimer, crystal ? 0.045 : 0.035);
    if (crystal) {
      s.crystalsTriggered++;
      s.ammo = Math.min(s.maxAmmo, s.ammo + 2);
      const points = arcPoints ?? [{ lane: e.lane, z: e.z }];
      points.push({ lane: 0, z: e.z + 3 }, { lane: 2, z: e.z + 6 },
        { lane: 1, z: e.z + 13 }, { lane: 0, z: e.z + 20 }, { lane: 2, z: e.z + 23 });
      this.emit('crystal_ricochet', e, { amount: 2, arcPoints: points, label: 'RICOCHET +2 AMMO!' });
    } else {
      s.barrelsDetonated++;
      this.emit('barrel_explode', e, { label: 'BOOM!', arcPoints });
    }
    for (const target of s.entities) {
      if (!target.alive) continue;
      const dz = target.z - e.z;
      if (target.kind === 'boss') {
        if (crystal ? dz >= -6 && dz <= 34 : Math.abs(dz) <= 18) this.damage(target, 3);
        continue;
      }
      const inRange = crystal ? dz >= -6 && dz <= 26
        : Math.abs(dz) <= 11 && Math.abs(target.lane - e.lane) <= 1;
      if (!inRange) continue;
      if (isMob(target)) this.damage(target, target.hp);
      else if (target.kind === 'barrel' || (!crystal && target.kind === 'crystal')) this.explode(target);
    }
  }

  private impact(e: TrackEntity, damage: number, arcPoints?: SimEvent['arcPoints']) {
    switch (e.kind) {
      case 'barrel': case 'crystal': this.explode(e, arcPoints); break;
      case 'ammo_crate': case 'weapon_crate': this.collect(e); break;
      case 'barricade':
        if (damage >= 3) {
          e.alive = false;
          e.hp = 0;
        }
        this.emit('barricade_clank', e, { amount: e.alive ? 0 : 1 });
        break;
      default: this.damage(e, damage, arcPoints);
    }
  }

  private splash(p: Projectile, hit: TrackEntity) {
    const saw = p.ricochetRemaining > 0;
    let nearest: TrackEntity | undefined;
    let distance = Infinity;
    for (const e of this.state.entities) {
      if (!e.alive || Math.abs(e.lane - hit.lane) !== 1 ||
          !(isMob(e) || e.kind === 'crystal' || e.kind === 'barrel')) continue;
      const dz = Math.abs(e.z - hit.z);
      if (dz <= (saw ? 14 : 6) && dz < distance) {
        distance = dz;
        nearest = e;
      }
    }
    if (!nearest) return;
    if (saw) p.ricochetRemaining--;
    p.hitEntityIds.push(nearest.id);
    this.impact(nearest, saw ? 2 : 1, [
      { lane: hit.lane, z: hit.z }, { lane: nearest.lane, z: nearest.z },
    ]);
  }

  private advanceCombat(fromZ: number, moving: number) {
    const s = this.state;
    let advanced = 0;
    for (const e of s.entities) {
      if (!e.alive || e.kind !== 'shifter') continue;
      const distance = e.z - s.z;
      let sliding = moving;
      if (!e.shifted) {
        const trigger = e.shiftTriggerDist ?? 20;
        if (distance > trigger + 16) continue;
        e.shiftTelegraph = Math.min(1, 1 - (distance - trigger) / 16);
        if (distance > trigger + 1e-9 || distance <= 4) continue;
        // Split the sweep at the hop. A bullet that arrived earlier in this
        // frame still hits the old lane, even on a slow device.
        const hopTime = Math.min(moving, Math.max(0, (e.z - trigger - fromZ) / s.speed));
        if (hopTime > advanced) {
          this.advanceShots(hopTime - advanced);
          advanced = hopTime;
          if (!e.alive) continue;
        }
        e.lane = e.shiftTargetLane!;
        e.shifted = true;
        e.shiftTelegraph = 0;
        sliding -= hopTime;
        this.emit('shifter_hop', e);
      }
      const x = e.visualLaneX!;
      e.visualLaneX = x + (e.lane - 1 - x) * (1 - Math.exp(-18 * sliding));
    }
    if (moving > advanced) this.advanceShots(moving - advanced);
  }

  private advanceShots(dt: number) {
    const s = this.state;
    if (!s.projectiles.length) return;
    const boss = s.entities.at(-1)!;
    for (const p of s.projectiles) {
      const next = p.z + p.speed * dt;
      if (p.maxZ === boss.z) {
        // Lock-on aims over intervening pickups at the front of the wide
        // target. Resolve even a last-moment shot before the buggy can ram it.
        p.z = next;
        if (next >= boss.z - BOSS_CONTACT - 1e-9) {
          if (boss.alive) this.damage(boss, p.damage);
          p.alive = false;
        }
        continue;
      }
      // Maps are in depth order. Sweep the full segment, even at low frame rates.
      for (const e of s.entities) {
        if (e.z > next + 1e-9 || e.z > p.maxZ) break;
        // A simultaneous impact belongs to the pre-hop lane. Never retest
        // that same boundary in the destination lane on the next segment.
        if (e.shifted && e.z <= p.z + 1e-9) continue;
        if (!e.alive || e.z < p.z || (!e.wideTarget && p.lane !== e.lane) ||
            e.kind === 'evo_gate' || p.hitEntityIds.includes(e.id)) continue;
        const first = !p.hitEntityIds.length;
        p.hitEntityIds.push(e.id);
        this.impact(e, p.damage);
        if (e.kind === 'barricade' && p.tier !== 4) {
          p.alive = false;
          break;
        }
        if ((first && p.tier === 2) || (p.ricochetRemaining &&
            (isMob(e) || e.kind === 'barrel' || e.kind === 'crystal'))) this.splash(p, e);
        if (!p.pierceRemaining) {
          p.alive = false;
          break;
        }
        p.pierceRemaining--;
        if (p.tier === 2) p.damage = 1;
      }
      p.z = Math.min(next, p.maxZ);
      if (p.z >= p.maxZ) p.alive = false;
    }
    s.projectiles = s.projectiles.filter(p => p.alive);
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
      s.failReason = reason;
      s.failTip = failureTip(s, reason);
      s.bestScore = Math.max(s.score, s.bestScore);
      this.emit('level_failed');
    }
  }

  private contacts(fromZ: number) {
    const s = this.state;
    for (const e of s.entities) {
      const dz = e.z - s.z;
      if (dz > 2.4) break;
      if (!e.alive) continue;
      if (e.kind === 'boss' && dz <= BOSS_CONTACT) {
        const ram = e.hp <= 2 && s.hp >= 2;
        this.playerHit(s.ammo === 0 ? 'boss_dry' : 'boss_ram', !ram);
        if (ram) this.damage(e, e.hp);
        return;
      }
      if (e.lane !== s.lane) continue;
      // A lane change takes effect at the start of the tick. Sweep the full
      // travel interval so a long frame cannot skip the back edge of a wall.
      const behind = fromZ - e.z;
      if (e.kind === 'ammo_crate' || e.kind === 'weapon_crate') {
        if (behind <= 2.4) this.collect(e);
      } else if (e.kind === 'evo_gate') {
        if (behind <= 2.2 && dz <= 2.2) this.collect(e);
      } else if (hazard(e) && behind <= 2 && dz <= 2) {
        e.alive = false;
        if (s.invulnTimer <= 0) this.playerHit(e.kind);
        if (!s.hp) return;
      }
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
    s.z = s.length;
    s.progress = 1;
    const evolved = s.weaponTier >= getLevelDefinition(s.level).threeStarTier;
    s.starsEarned = s.hitsTaken ? 1 : evolved && s.crystalsTriggered ? 3 : 2;
    s.score += s.ammo * 50 + (s.hitsTaken ? 0 : 300);
    s.bestScore = Math.max(s.score, s.bestScore);
    this.emit('level_won', s, { amount: s.starsEarned });
  }

  tick(dt: number): void {
    const s = this.state;
    dt = Math.min(Math.max(dt, 0), 0.05);
    if (!dt || s.phase !== 'playing') return;
    s.elapsedTime += dt;
    s.invulnTimer = decay(s.invulnTimer, dt);
    s.fireCooldown = decay(s.fireCooldown, dt);
    s.muzzleFlashTimer = decay(s.muzzleFlashTimer, dt);
    s.recoilTimer = decay(s.recoilTimer, dt);
    s.comboTimer = decay(s.comboTimer, dt);
    if (!s.comboTimer) s.combo = 0;
    for (const e of s.entities) {
      if (e.hitFlash > 0) e.hitFlash = decay(e.hitFlash, dt);
    }
    const moving = Math.max(0, dt - s.hitStopTimer);
    s.hitStopTimer = decay(s.hitStopTimer, dt);
    if (!moving) return;
    s.laneVisualX += (s.targetLane - 1 - s.laneVisualX) * (1 - Math.exp(-16 * moving));
    s.laneTilt *= Math.exp(-9 * moving);
    const fromZ = s.z;
    if (s.mode === 'campaign' && s.bossDefeated &&
        !s.entities.some(e => e.alive && e.z > s.z && hazard(e))) {
      // Integrate the short turbo ramp and cruise separately, even at 20 Hz.
      const cap = s.baseSpeed * 2.15;
      const acceleration = s.baseSpeed * 12;
      const ramp = Math.min(moving, (cap - s.speed) / acceleration);
      s.z += s.speed * ramp + 0.5 * acceleration * ramp * ramp + cap * (moving - ramp);
      s.speed = Math.min(cap, s.speed + acceleration * moving);
    } else if (finishingShot(s)) {
      s.speed = s.baseSpeed;
      s.z += s.speed * moving;
    } else {
      // Ease into the showdown over 12 units while the road is contested.
      const t = Math.min(1, Math.max(0, (s.z - s.length + 46) / 12));
      s.speed = s.baseSpeed * (1 - 0.42 * t * t * (3 - 2 * t)) * s.tutorial.slowMoFactor;
      s.z += s.speed * moving;
    }
    s.progress = s.mode === 'endless' ? 1 - (s.length - s.z) / ENDLESS_WAVE_LENGTH : s.z / s.length;
    this.advanceCombat(fromZ, moving);
    this.contacts(fromZ);
    this.updateTutorial();
    if (s.phase === 'playing' && s.z >= s.length) this.finish();
  }
}
