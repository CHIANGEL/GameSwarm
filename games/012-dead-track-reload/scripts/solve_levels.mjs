// Run with node scripts/solve_levels.mjs. The search, replay and stress test all
// execute the shipped simulation. Nothing is transpiled into the source tree.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const bundle = await build({
  stdin: {
    contents: 'export * from "./src/core/simulation"; export * from "./src/core/levels"; export { CHAPTERS } from "./src/core/types";',
    resolveDir: fileURLToPath(root),
  },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const moduleData = Buffer.from(bundle.outputFiles[0].contents).toString('base64');
const { LEVELS, TOTAL_LEVELS, CHAPTERS, ENDLESS_WAVE_LENGTH, generateEndlessWave, DeadTrackSimulation, bossDirectRange, bossTarget } =
  await import('data:text/javascript;base64,' + moduleData);

const DT = 0.05;
const TRIALS = 250;
const SEED = 0x12deadc0;

const REPLAY_HZ = [20, 30, 60, 90, 120, 144, 165];
const lanes = [0, 1, 2];
const mob = e => e.kind === 'zombie' || e.kind === 'shifter' || e.kind === 'brute';
const danger = e => mob(e) || e.kind === 'barrel' || e.kind === 'barricade' || e.value < 0;
const gate = e => e.kind === 'evo_gate' || e.kind === 'penalty_gate';

function start(level) {
  const sim = new DeadTrackSimulation();
  sim.startCampaign(level, false);
  return sim;
}

function randomSource(seed) {
  let n = seed >>> 0;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) / 4294967296;
  };
}

// Near-sighted driver. Reacts to a close threat, grabs a nearby visible
// reward and otherwise keeps the current lane. No forecasts or boss logic.
function weakBot(s, random, skill) {
  const ahead = s.entities.filter(e => e.alive && e.z >= s.z - 2 && e.z - s.z < 12 + 6 * skill);
  const gap = lane => (ahead.find(e => danger(e) && e.lane === lane)?.z ?? Infinity) - s.z;
  const clearance = 7 + 4 * skill;
  if (gap(s.lane) < clearance) {
    const open = lanes.filter(l => gap(l) > gap(s.lane));
    if (open.length) return open[Math.floor(random() * open.length)];
  }
  const prizes = ahead.filter(e => e.z > s.z && e.value > 0);
  const prize = prizes.length > 1 ? prizes[Math.floor(random() * prizes.length)] : prizes[0];
  if (prize && gap(prize.lane) > clearance && random() < 0.24 + 0.26 * skill) return prize.lane;
  return s.lane;
}

// Read 3–5 seconds of track. Reject imminent collisions, then keep a
// committed line through an evolution or a red gate we have time to flip.
// Use a Stalker's landing lane only once its in-game tell has appeared.
function smartBot(s, _random, skill) {
  const horizon = (3 + 2 * skill) * s.baseSpeed;
  const ahead = s.entities.filter(e => e.alive && e.z >= s.z - 2 && e.z - s.z <= horizon);
  const clearance = 7 + skill * 7;
  const scores = [0, 0, 0];
  scores[s.lane] = 3;
  const blocked = [false, false, false];
  const range = bossDirectRange(s);
  if (bossTarget(s) && s.bossWeakLane !== null) scores[s.bossWeakLane] += 120;
  for (const e of ahead) {
    const d = e.z - s.z;
    const lane = e.shiftTelegraph ? e.shiftTargetLane : e.lane;
    if (blocked[lane]) continue;
    const needs = e.value < 0 ? -e.value * e.gateHitsPerTick - e.gateHits : 0;
    const available = Math.max(0, (Math.min(d, range) - 2) / s.baseSpeed - d / 108) * s.fireRate;
    if (e.kind === 'barricade' || (d <= clearance && (needs > available || (danger(e) && !gate(e))))) {
      if (d <= clearance || bossTarget(s) === 'shoot') scores[lane] -= (e.kind === 'barricade' ? 1500 : 1000) - d;
      blocked[lane] = true;
      continue;
    }
    if (d < 0) continue;
    if (gate(e)) {
      const priority = e.gateTier > s.weaponTier ? 95 : s.firepower < s.maxFirepower ? 47 : 8;
      if (needs <= available) scores[lane] += priority - d * 0.45;
      blocked[lane] = true;
    } else if (d <= range) {
      if (e.kind === 'crystal') scores[lane] += 65 - d * 0.35;
      if (e.kind === 'barrel') scores[lane] += 36 - d * 0.25;
      if (e.kind === 'supply_crate') scores[lane] += 32 - d * 0.35;
      if (mob(e)) scores[lane] += 2;
    }
  }
  return scores.indexOf(Math.max(...scores));
}

function advance(sim, ticks) {
  for (let i = 0; i < ticks; i++) sim.step(DT);
  sim.drainEvents();
  return sim.getState();
}

function trial(level, seed, policy) {
  const random = randomSource(seed);
  const skill = random();
  const sim = start(level);
  let s = sim.getState();
  while (s.phase === 'playing' && s.elapsedTime < 80) {
    const lane = policy(s, random, skill);
    if (lane !== s.lane) sim.setLane(lane);
    // Same reaction model for both drivers, including a short hesitation
    // on 4–14% of decisions. Neither receives a route or a level number.
    const delay = 0.22 + 0.3 * (1 - skill) + random() * 0.18
      + (random() < 0.14 - 0.10 * skill ? 0.62 : 0);
    s = advance(sim, Math.round(delay / DT));
  }
  assert(['won', 'failed'].includes(s.phase), 'Simulation timeout');
  assert(Number.isFinite(s.z) && s.ammo === Math.round(s.overdriveCharge) && s.hp >= 0);
  assert(!s.autoFireActive && s.firepower >= 1 && s.firepower <= 10);
  if (s.phase === 'failed') {
    assert(s.hp === 0 && s.failReason && s.failTip);
    sim.resetLevel();
    const reset = sim.getState();
    assert.equal(reset.phase, 'playing');
    assert.equal(reset.level, level);
    assert(reset.z === 0 && reset.hp === reset.maxHp && reset.failReason === null && reset.failTip === '');
  } else assert(s.bossDefeated && s.starsEarned > 0);
  return s;
}

function stress(def, policy) {
  let wins = 0, stars = 0, noHit = 0, shots = 0;
  const failures = {};
  for (let i = 0; i < TRIALS; i++) {
    const seed = (SEED + Math.imul(def.level * TRIALS + i, 0x9e3779b1)) >>> 0;
    const s = trial(def.level, seed, policy);
    shots += s.shotsFired;
    if (s.phase === 'won') {
      wins++;
      if (!s.hitsTaken) noHit++;
      if (s.starsEarned === 3) stars++;
    } else failures[s.failReason] = (failures[s.failReason] ?? 0) + 1;
  }
  return { runs: TRIALS, wins, threeStars: stars, noHit, winRate: wins / TRIALS, avgShots: shots / TRIALS, failures };
}

function validateMap(def) {
  const { entities, length, bossHp, level } = def;
  if (def.mode !== 'endless') {
    const chapter = CHAPTERS[Math.floor((level - 1) / 10)];
    assert.equal(def.chapter, chapter.id);
    assert.equal(def.chapterName, chapter.name);
    const flow = ['boss', 'standard', 'standard', 'standard', 'hard', 'relief', 'standard', 'standard', 'standard', 'hard'];
    assert.equal(def.flowTag, level < 3 ? 'intro' : flow[level % 10]);
    assert.equal(def.bossPhases, level % 10 ? 1 : level <= 20 ? 2 : 3);
    assert.equal(entities.some(e => e.kind === 'shifter'), level >= 11);
    assert.equal(entities.some(e => e.kind === 'brute'), level >= 21);
    assert.equal(entities.some(e => e.kind === 'penalty_gate'), level >= 2);
    assert(entities.some(e => e.gateTier === def.threeStarTier));
  }
  assert.equal(entities.filter(e => e.kind === 'boss').length, 1);
  assert.equal(entities.at(-1).kind, 'boss');
  assert.equal(entities.at(-1).hp, bossHp);
  assert(entities.at(-1).z < length);
  const walls = entities.filter(e => e.kind === 'barricade');
  for (const w of walls) {
    const near = walls.filter(e => e.z >= w.z && e.z <= w.z + 24);
    assert(new Set(near.map(e => e.lane)).size < 3, `L${level} wall at ${w.z}`);
  }
  const bounds = { zombie: [2, 5], brute: [14, 48], shifter: [6, 18], boss: [45, 460],
    barrel: [3, 5], supply_crate: [5, 8], crystal: [5, 9] };
  const occupied = new Set();
  for (const [i, e] of entities.entries()) {
    assert(lanes.includes(e.lane) && e.z > 0 && e.z < length);
    if (i) assert(e.z >= entities[i - 1].z);
    const cell = e.z + '/' + e.lane;
    assert(!occupied.has(cell), 'Two entities at ' + cell);
    occupied.add(cell);
    if (bounds[e.kind]) {
      const [min, max] = bounds[e.kind];
      assert(e.hp >= min && e.hp <= max, `L${level} ${e.kind} HP`);
    }
    if (e.kind === 'shifter') {
      assert(lanes.includes(e.shiftTargetLane) && Math.abs(e.shiftTargetLane - e.lane) === 1);
      assert(!entities.some(other => other.z === e.z && other.lane === e.shiftTargetLane));
    }
    if (gate(e)) {
      assert(e.gateHitsPerTick >= 4 && e.gateHitsPerTick <= 6);
      assert(e.maxGateValue > e.value && e.value !== 0);
    }
  }
  assert(entities.some(e => e.kind === 'zombie'));
  for (const lane of lanes) {
    const zombies = entities.filter(e => e.kind === 'zombie' && e.lane === lane);
    for (let i = 0; i < zombies.length;) {
      const pack = [zombies[i++]];
      while (i < zombies.length && zombies[i].z - pack.at(-1).z <= 2.5) {
        assert(zombies[i].z - pack.at(-1).z >= 1.4);
        pack.push(zombies[i++]);
      }
      assert(pack.length >= 3 && pack.length <= 6);
      assert(pack.every(e => Math.abs(e.subX) <= 0.7) && new Set(pack.map(e => e.subX)).size === pack.length);
    }
  }
}

// Search only proposes routes. Each witness must subsequently complete from
// a fresh start, with every event and every public field equal at all rates.
function search(sim, width = 9) {
  const initial = sim.getState();
  let beam = [{ sim, state: initial, inputs: [] }];
  const interval = 8; // one steering decision every 400 ms
  for (let tick = 0; tick < 1600 && beam.length; tick += interval) {
    const options = new Map();
    for (const parent of beam) {
      for (const lane of lanes) {
        const branch = parent.sim.fork();
        const changed = lane !== parent.state.lane;
        if (changed) assert(branch.setLane(lane).moved);
        const s = advance(branch, interval);
        if (s.hitsTaken || s.phase === 'failed') continue;
        const inputs = changed ? [...parent.inputs, [tick, lane]] : parent.inputs;
        const node = { sim: branch, state: s, inputs, ticks: tick + interval };
        if (s.phase === 'won' || s.endlessWave > initial.endlessWave) {
          if (s.mode === 'endless' || s.starsEarned === 3) return node;
          continue;
        }
        const key = [s.lane, s.weaponTier, s.firepower, s.crystalsTriggered, s.bossPhase].join('/');
        node.rank = (s.bossMaxHp - s.bossHp) * 1000 + s.weaponTier * 10000
          + s.firepower * 200 + s.crystalsTriggered * 500 + s.overdriveTimer * 25
          + s.gatesFlipped * 80 + s.barrelsDetonated * 40 + s.kills * 10 - inputs.length * 6;
        if (!options.has(key) || node.rank > options.get(key).rank) options.set(key, node);
      }
    }
    beam = [...options.values()].sort((a, b) => b.rank - a.rank).slice(0, width);
  }
  throw new Error('No exact route for ' + initial.levelName);
}

// Decisions land on 400 ms boundaries, exact at 20/30/60/90/120/165 Hz.
// At 144 Hz the first frame on or after the timestamp still precedes the
// next 60 Hz physics tick. Only truncate the last frame of a wave checkpoint.
function replay(sim, route, hz) {
  const { inputs, ticks, state } = route;
  const events = [];
  let next = 0;
  for (let frame = 0; frame * 20 < ticks * hz; frame++) {
    if (next < inputs.length && frame * 20 >= inputs[next][0] * hz) {
      assert(sim.setLane(inputs[next++][1]).moved);
    }
    sim.step(Math.min(1 / hz, ticks / 20 - frame / hz));
    events.push(...sim.drainEvents());
  }
  assert.equal(next, inputs.length);
  assert.deepEqual(sim.getState(), state, `${state.levelName} @ ${hz}Hz`);
  return events;
}

function verifyRoute(route, sims) {
  let reference;
  for (const [i, hz] of REPLAY_HZ.entries()) {
    const events = replay(sims[i], route, hz);
    if (reference) assert.deepEqual(events, reference, `Event mismatch at ${hz}Hz`);
    else reference = events;
  }
  return reference;
}

const round = n => +n.toFixed(3);

// Use the replay stream so a lost streak cannot hide behind a later personal best.
function checkOpening(s, events) {
  const first = type => {
    const event = events.find(e => e.type === type);
    assert(event, `L${s.level} missed ${type}`);
    return event;
  };
  const killsAt = event => events.filter(e => e.type === 'kill_zombie' && e.time === event.time);
  const barrel = first('barrel_explode');
  const shotgun = first('weapon_evolve');
  const prism = first('overdrive_start');
  const zap = killsAt(prism);
  const contact = first('hit_boss');
  const shatter = first('kill_boss');
  assert(barrel.time < shotgun.time && shotgun.time < prism.time && prism.time < contact.time);
  assert.equal(shotgun.tier, 2);
  assert.equal(first('crystal_ricochet').time, prism.time);
  if (s.level === 1) {
    assert.equal(first('lane_switch').lane, 0);
    assert(barrel.lane === 0 && barrel.combo === 8 && barrel.time <= 3.5);
    assert.equal(killsAt(barrel).length, 8);
    assert.deepEqual(events.filter(e => e.type === 'gate_charge').map(e => e.gateValue), [2, 3, 4]);
    assert(shotgun.lane === 0 && s.firepower === 5);
    assert(prism.lane === 2 && prism.time <= 7.5 && zap.length >= 16);
    assert.equal(new Set(zap.map(e => e.lane)).size, 3);
  } else {
    assert(first('gate_flip').time < barrel.time);
    const crate = first('crate_break');
    assert(barrel.time < crate.time && crate.time < prism.time);
  }
  let combo = 0, lastReward = 0, maxGap = 0;
  for (const e of events) {
    assert(e.combo >= combo, `L${s.level} combo dropped at ${round(e.time)}s`);
    if (e.combo === combo) continue;
    if (combo) maxGap = Math.max(maxGap, e.time - lastReward);
    combo = e.combo;
    lastReward = e.time;
  }
  assert(contact.combo >= 40 && shatter.combo === s.maxCombo && s.combo === s.maxCombo);
  return {
    barrelSeconds: round(barrel.time), barrelKills: killsAt(barrel).length,
    shotgunSeconds: round(shotgun.time), prismSeconds: round(prism.time), prismKills: zap.length,
    bossFirstHitSeconds: round(contact.time), bossShatterSeconds: round(shatter.time),
    comboAtFirstHit: contact.combo, comboAtShatter: shatter.combo, maxCombo: s.maxCombo,
    maxRewardGapSeconds: round(maxGap),
  };
}

function exact(def) {
  validateMap(def);
  const route = search(start(def.level));
  const s = route.state;
  assert(s.phase === 'won' && s.bossDefeated && s.bossHp === 0);
  assert.equal(s.maxLevels, TOTAL_LEVELS);
  assert.equal(s.chapter, def.chapter);
  assert(s.hp === s.maxHp && !s.hitsTaken && s.starsEarned === 3);
  assert(s.weaponTier >= def.threeStarTier && s.crystalsTriggered > 0);
  assert.equal(s.speed, 2.15 * s.baseSpeed);
  const events = verifyRoute(route, REPLAY_HZ.map(() => start(def.level)));
  const shots = events.filter(e => e.type === 'auto_fire');
  assert.equal(shots.length, s.shotsFired);
  assert(shots.length >= (def.level === 1 ? 120 : 80));
  assert.equal(shots[0].z, 0);
  assert(shots.some(e => e.overdrive));
  let maxGap = s.elapsedTime - shots.at(-1).time;
  for (const [i, shot] of shots.entries()) {
    assert.equal(shot.barrelIndex, i % [0, 2, 3, 4, 2][shot.tier]);
    maxGap = Math.max(maxGap, shot.time - (shots[i - 1]?.time ?? 0));
  }
  assert(maxGap <= 8 / 60 + 1e-9, 'Auto-fire stalled');
  let weakLane = def.bossPhases === 1 ? null : 1;
  let shifts = 0, weakHits = 0, bossHits = 0, firstHit, kill;
  for (const e of events) {
    if (e.type === 'boss_phase_shift') {
      weakLane = ++shifts === 1 ? 0 : 2;
      assert.equal(e.lane, weakLane);
    }
    if (e.type === 'hit_boss') {
      firstHit ??= e.time;
      bossHits++;
      assert.equal(e.weakHit, e.lane === weakLane);
      if (e.weakHit) weakHits++;
      assert.equal(e.amount, [0, 1, 1.5, 2, 3][e.tier] * (e.weakHit ? 2 : 1));
    }
    if (e.type === 'kill_boss') kill = e.time;
    if (e.type === 'gate_flip') assert(e.flippedToBlue && e.gateValue === 1);
    if (e.type === 'gate_charge') assert(!e.flippedToBlue && e.gateValue !== 0);
    if (e.type === 'crystal_ricochet') assert.equal(new Set(e.arcPoints.map(p => p.lane)).size, 3);
  }
  assert.equal(shifts, def.bossPhases - 1);
  if (shifts) assert(weakHits > 0);
  assert(round(kill - firstHit) >= 2 && round(kill - firstHit) <= 4, `L${def.level} boss duration`);
  assert(s.elapsedTime - kill <= 0.95, `L${def.level} long finish`);
  return {
    shots: s.shotsFired, hits: s.hitsTaken, stars: s.starsEarned, score: s.score,
    tier: s.weaponTier, firepower: s.firepower, kills: s.kills, crystals: s.crystalsTriggered,
    barrels: s.barrelsDetonated, flips: s.gatesFlipped, maxFireGap: round(maxGap),
    clearSeconds: round(s.elapsedTime), bossHits, weakHits, shifts, bossSeconds: round(kill - firstHit),
    secondsToFinish: round(s.elapsedTime - kill), inputs: route.inputs,
    opening: def.level <= 2 ? checkOpening(s, events) : undefined,
  };
}

function endless() {
  const sim = new DeadTrackSimulation();
  sim.startEndless();
  return sim;
}

function checkEndless() {
  const sims = REPLAY_HZ.map(endless);
  let sim = endless();
  const waves = [];
  // Reach the capped boss HP and speed, then clear another wave at both caps.
  for (let i = 1; i <= 12; i++) {
    const s = sim.getState();
    const startZ = (i - 1) * ENDLESS_WAVE_LENGTH;
    const wave = generateEndlessWave(i, startZ);
    assert.deepEqual(generateEndlessWave(i, startZ), wave);
    assert.equal(s.length, i * ENDLESS_WAVE_LENGTH);
    assert.equal(s.bossHp, wave.bossHp);
    assert.equal(s.chapter, 1 + Math.floor((i - 1) / 2) % 4);
    validateMap({ ...wave, mode: 'endless', length: s.length });
    const route = search(sim);
    const events = verifyRoute(route, sims);
    assert.equal(events.filter(e => e.type === 'kill_boss').length, 1);
    const end = route.state;
    assert.equal(end.endlessWave, i + 1);
    assert.equal(end.phase, 'playing');
    assert.equal(end.hitsTaken, 0);
    waves.push({ wave: i, bossHp: s.bossHp, speed: s.baseSpeed, shots: end.shotsFired - s.shotsFired,
      hits: end.hitsTaken, inputs: route.inputs, ticks: route.ticks });
    sim = route.sim;
  }
  return waves;
}

function checkTutorial() {
  const sim = new DeadTrackSimulation();
  assert.equal(sim.getState().phase, 'title');
  sim.startCampaign(1, true);
  assert(!sim.getState().tutorial.active);
  sim.step(1 / 90);
  const fork = sim.fork();
  fork.step(1 / 90);
  assert.equal(sim.getState().shotsFired, 0);
  sim.step(1 / 90);
  assert.deepEqual(fork.getState(), sim.getState());
  assert.deepEqual(fork.drainEvents(), sim.drainEvents());
  sim.setPaused(true);
  const frozen = sim.getState();
  assert(!frozen.autoFireActive && !sim.setLane(0).moved);
  assert.deepEqual(advance(sim, 20), frozen);
  sim.setPaused(false);
  const steps = [];
  let s = sim.getState();
  const events = [];
  const reactionTicks = Math.round(1 / DT);
  let cueTick = 0;
  for (let i = 0; i < 1200 && s.phase === 'playing'; i++) {
    assert(s.autoFireActive && s.fireRate >= 8.5 && s.fireRate <= 36);
    assert.equal(s.ammo, Math.round(s.overdriveCharge));
    const t = s.tutorial;
    const steering = (t.stepId === 'dodge' || t.stepId === 'overdrive') && s.lane !== t.highlightLane;
    assert.equal(t.blocking, steering);
    assert.equal(t.slowMoFactor, steering ? 0.35 : 1);
    if (t.active) {
      assert(t.spotlightActive && !t.highlightFire);
      assert(s.entities.some(e => e.id === t.targetEntityId && e.alive));
      assert.equal(t.dragDirection, s.lane === t.highlightLane ? 'hold' : s.lane > t.highlightLane ? 'left' : 'right');
      if (steps.at(-1) !== t.stepId) {
        steps.push(t.stepId);
        cueTick = i;
        if (t.stepId === 'dodge') {
          assert.deepEqual(t.dangerLanes, [1]);
          assert.equal(t.highlightLane, 0);
          assert(s.kills === 3 && s.z >= 12 && s.z <= 15);
        }
      }
      // Allow one second to react. The rightward drag crosses center briefly.
      if (t.stepId === 'overdrive' && i - cueTick === reactionTicks - 2) sim.setLane(1);
      if (t.highlightLane !== s.lane && i - cueTick === reactionTicks) {
        sim.setLane(t.highlightLane);
        const after = sim.getState();
        assert(!after.tutorial.blocking && after.tutorial.slowMoFactor === 1);
        assert.equal(after.speed, s.baseSpeed);
        if (t.stepId === 'dodge') assert.notEqual(after.tutorial.stepId, t.stepId);
        else assert.equal(after.tutorial.dragDirection, 'hold');
      }
    }
    sim.step(DT);
    const frame = sim.drainEvents();
    events.push(...frame);
    s = sim.getState();
    if (frame.some(e => ['barrel_explode', 'gate_charge', 'weapon_evolve', 'overdrive_start'].includes(e.type))) {
      assert(!s.tutorial.blocking && s.tutorial.slowMoFactor === 1);
    }
  }
  assert.deepEqual(steps, ['dodge', 'shoot_gate', 'overdrive', 'boss_melt']);
  assert(s.tutorial.completed && s.starsEarned === 3 && s.shotsFired >= 120);
  assert.equal(events.filter(e => e.type === 'tutorial_advance').length, 4);
  const opening = checkOpening(s, events);
  const startTime = events.find(e => e.type === 'overdrive_start').time;
  assert.equal(round(events.find(e => e.type === 'overdrive_end').time - startTime), 3.5);
  sim.resetLevel();
  assert(sim.getState().tutorial.completed);
  sim.replayTutorial();
  assert.equal(advance(sim, 21).tutorial.stepId, 'dodge');
  sim.skipTutorial();
  const skipped = sim.getState();
  assert(skipped.tutorial.skipped && !skipped.tutorial.active && skipped.speed === skipped.baseSpeed);

  // Observe first encounters in real time, steering only via the highlighted
  // lane or a previously verified route on the chapter boss.
  const hints = {};
  for (const [level, expected] of [[2, ['flip_gate', 'barrel_chain']], [10, ['boss_weak']], [11, ['stalker']], [21, ['brute']]]) {
    const inputs = level === 10 ? search(start(level)).inputs : [];
    sim.startCampaign(level, true);
    const seen = new Set();
    for (let tick = 0, next = 0; tick < 1200; tick++) {
      const state = sim.getState();
      if (state.phase !== 'playing') break;
      const t = state.tutorial;
      if (t.active) {
        assert(!t.blocking && t.spotlightActive && t.slowMoFactor === 1);
        assert(state.entities.some(e => e.id === t.targetEntityId && e.alive));
        seen.add(t.stepId);
        if (level === 10) assert.equal(t.highlightLane, state.bossWeakLane);
        else sim.setLane(t.highlightLane);
      }
      if (next < inputs.length && tick === inputs[next][0]) sim.setLane(inputs[next++][1]);
      sim.step(DT);
      if (state.tutorial.completed) break;
    }
    hints[level] = [...seen];
    assert.deepEqual(hints[level], expected);
    if (level === 2) {
      const burst = sim.drainEvents();
      assert(burst.some(e => e.type === 'barrel_explode' && e.arcPoints.length > 1));
      assert(burst.some(e => e.type === 'gate_flip' && e.gateValue === 1));
      assert(burst.some(e => e.type === 'gate_claim_blue' && e.gateValue > 0));
    }
  }
  return { steps, shots: s.shotsFired, hints, reactionSeconds: reactionTicks * DT, opening };
}

// R2-04: miss Crown Guard's right LV.4 gate after evolving twice.
function checkBossCoaching() {
  const sim = start(21);
  let previous = 0;
  for (const [tick, lane] of [[48, 0], [80, 2], [88, 0], [128, 1], [176, 2], [224, 0], [240, 1]]) {
    advance(sim, tick - previous);
    assert(sim.setLane(lane).moved);
    previous = tick;
  }
  const loss = advance(sim, 350);
  assert.equal(loss.failReason, 'boss_ram');
  assert.equal(loss.failTip, 'Boss armor held at HYPER MINIGUN (PWR ×6)! Pump the right LV.4 gate for PWR and shatter prisms for 2× Overdrive!');
}

function checkCrateRefill() {
  const sim = start(6);
  sim.setLane(0);
  advance(sim, 76);
  sim.setLane(2);
  for (let i = 0; i < 400; i++) {
    const before = sim.getState();
    sim.step(1 / 60);
    if (!sim.drainEvents().some(e => e.type === 'crate_break')) continue;
    assert(before.overdriveActive && before.overdriveCharge < 65);
    sim.step(1 / 60);
    const after = sim.getState();
    assert.equal(after.firepower, before.firepower + 1);
    assert.equal(round(after.overdriveTimer - before.overdriveTimer + 2 / 60), round(0.35 * after.overdriveMax));
    assert.equal(after.ammo, Math.round(after.overdriveCharge));
    return;
  }
  assert.fail('Missed the supply crate during Overdrive');
}

function checkPenalty() {
  const sim = start(2);
  sim.setLane(2);
  advance(sim, 65);
  sim.setLane(1);
  for (let i = 0; i < 6; i++) sim.step(DT);
  const s = sim.getState();
  assert(s.firepower === 1 && s.hp === s.maxHp - 1);
  assert(sim.drainEvents().some(e => e.type === 'gate_hit_red' && e.gateValue < 0));
}

const bands = [
  { band: 'intro', from: 1, to: 2, weak: [0.80, 1], smart: [1, 1] },
  { band: 'early_hook', from: 3, to: 10, weak: [0.25, 0.55], smart: [0.85, 1] },
  { band: 'mid_progression', from: 11, to: 30, weak: [0.10, 0.35], smart: [0.75, 0.95] },
  { band: 'late_mastery', from: 31, to: 40, weak: [0, 0.20], strictUpper: true, smart: [0.65, 0.90] },
];
const percent = rate => (100 * rate).toFixed(2) + '%';

function evaluateBands(levels) {
  return bands.map(({ band, from, to, weak, smart, strictUpper = false }) => {
    const group = levels.filter(l => l.level >= from && l.level <= to);
    assert.equal(group.length, to - from + 1);
    const runsPerPolicy = group.length * TRIALS;
    const weakWins = group.reduce((sum, l) => sum + l.weak.wins, 0);
    const smartWins = group.reduce((sum, l) => sum + l.smart.wins, 0);
    const weakWinRate = weakWins / runsPerPolicy;
    const smartWinRate = smartWins / runsPerPolicy;
    const pass = weakWinRate >= weak[0] && (strictUpper ? weakWinRate < weak[1] : weakWinRate <= weak[1])
      && smartWinRate >= smart[0] && smartWinRate <= smart[1];
    return {
      band, range: `Lv ${from}-${to}`, runsPerPolicy, weakWins, smartWins, weakWinRate, smartWinRate,
      separation: (smartWins - weakWins) / runsPerPolicy, targets: { weak, strictUpper, smart }, pass,
    };
  });
}

async function main() {
  assert.equal(TOTAL_LEVELS, 40);
  assert.equal(LEVELS.length, TOTAL_LEVELS);
  const tutorial = checkTutorial();
  checkBossCoaching();
  checkPenalty();
  checkCrateRefill();
  const waves = checkEndless();
  const routes = LEVELS.map(exact);
  const levels = LEVELS.map((def, i) => {
    const { level, chapter, chapterName, name, tier, flowTag, startFirepower, bossHp, bossPhases } = def;
    assert.equal(level, i + 1);
    const weak = stress(def, weakBot);
    const smart = stress(def, smartBot);
    const separation = (smart.wins - weak.wins) / TRIALS;
    const route = routes[i];
    const pass = flowTag === 'intro' ? weak.winRate >= 0.80 && smart.winRate === 1
      : smart.winRate >= 0.55 && separation > 0 && (level !== 3 || separation >= 0.35);
    return {
      level, chapter, chapterName, name, tier, flowTag, startFirepower, bossHp, bossPhases,
      exactZeroCollision: route.hits === 0, exactThreeStar: route.stars === 3,
      weakWinRate: weak.winRate, smartWinRate: smart.winRate, separation, pass, weak, smart, route,
    };
  });
  const policyBands = evaluateBands(levels);
  const zeroCollision = levels.filter(l => l.exactZeroCollision).length;
  const threeStar = levels.filter(l => l.exactThreeStar).length;
  const totalRuns = policyBands.reduce((sum, b) => sum + 2 * b.runsPerPolicy, 0);
  const required = [30, 60, 120];
  assert(required.every(hz => REPLAY_HZ.includes(hz)));
  assert.equal(totalRuns, 20000);
  const summary = {
    zeroCollision, threeStar, unsolved: TOTAL_LEVELS - zeroCollision,
    replaysPassed: levels.length * REPLAY_HZ.length, clearReplaysPassed: levels.length * required.length,
    endlessReplaysPassed: waves.length * REPLAY_HZ.length, endlessWaves: waves.length,
    totalRuns, bandsPassed: policyBands.filter(b => b.pass).length,
    minShots: Math.min(...routes.map(r => r.shots)),
    avgShots: round(routes.reduce((sum, r) => sum + r.shots, 0) / TOTAL_LEVELS),
    level1Shots: routes[0].shots, maxFireGap: Math.max(...routes.map(r => r.maxFireGap)),
    minBossSeconds: Math.min(...routes.map(r => r.bossSeconds)),
    maxBossSeconds: Math.max(...routes.map(r => r.bossSeconds)),
    maxSecondsToFinish: Math.max(...routes.map(r => r.secondsToFinish)),
    barricadeWalls: 0, runtimeErrors: 0,
  };
  const report = {
    totalLevels: TOTAL_LEVELS, exactZeroCollision: `${zeroCollision}/${TOTAL_LEVELS}`,
    exactThreeStar: `${threeStar}/${TOTAL_LEVELS}`, multiHzConsistent: true,
    endlessWavesPassed: waves.length, zeroDeadlocks: true, trialsPerLevelPerPolicy: TRIALS, seed: SEED,
    policyBands, summary, tutorialShots: tutorial.shots, tutorial, levels, waves, dt: DT, replayHz: REPLAY_HZ,
    replay: 'Start campaign with tutorial off. Apply [tick, lane] via setLane at ceil(tick * Hz / 20) before advancing. Restart tick indices at each recorded Endless checkpoint.',
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  if (process.env.SOLVER_REPORT === '-') {
    process.stdout.write(json);
  } else {
    console.table(levels.map(l => ({
      level: l.level, name: l.name, tag: l.flowTag, hp: l.bossHp, phases: l.bossPhases,
      shots: l.route.shots, hits: l.route.hits, stars: l.route.stars,
      weak: percent(l.weakWinRate), smart: percent(l.smartWinRate), gap: percent(l.separation), pass: l.pass,
    })));
    console.table(policyBands.map(b => ({
      range: b.range, runs: 2 * b.runsPerPolicy, weak: percent(b.weakWinRate),
      smart: percent(b.smartWinRate), gap: percent(b.separation), pass: b.pass,
    })));
    console.table({ guided: tutorial.opening, level1: routes[0].opening, level2: routes[1].opening });
    console.log(`Exact zero-collision ${report.exactZeroCollision}, three-star ${report.exactThreeStar}, ${totalRuns} seeded trials, ${summary.bandsPassed}/4 bands`);
    console.log(`${summary.clearReplaysPassed} clears at 30/60/120 Hz, ${summary.replaysPassed} campaign replays at ${REPLAY_HZ.join('/')} Hz`);
    console.log(`Shots min/avg/L1: ${summary.minShots}/${summary.avgShots}/${summary.level1Shots}, max gap ${summary.maxFireGap}s`);
    console.log(`Endless ${waves.length} waves, 0 unsolved, 0 timeouts, 0 barricade walls, 0 runtime errors`);
  }
  assert.equal(zeroCollision, TOTAL_LEVELS);
  assert.equal(threeStar, TOTAL_LEVELS);
  assert(summary.minShots >= 80 && summary.avgShots >= 80 && summary.level1Shots >= 120);
  assert(levels.every(l => l.pass), 'Failed level guards: ' + levels.filter(l => !l.pass).map(l => l.level));
  assert(policyBands.every(b => b.pass), 'Difficulty curve outside target range');
  if (process.env.SOLVER_REPORT !== '-') {
    const dir = new URL('qa_report/', root);
    await mkdir(dir, { recursive: true });
    await writeFile(new URL('solver_report.json', dir), json);
    console.log('Saved qa_report/solver_report.json');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
