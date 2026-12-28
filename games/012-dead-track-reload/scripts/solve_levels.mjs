// Run with node scripts/solve_levels.mjs. The search, replay and stress test all
// execute the shipped simulation. Nothing is transpiled into the source tree.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const bundle = await build({
  stdin: {
    contents: 'export * from "./src/core/simulation"; export * from "./src/core/levels";',
    resolveDir: fileURLToPath(root),
  },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const moduleData = Buffer.from(bundle.outputFiles[0].contents).toString('base64');
const { LEVELS, TOTAL_LEVELS, generateEndlessWave, DeadTrackSimulation, bossDirectRange, bossTarget } =
  await import('data:text/javascript;base64,' + moduleData);

const DT = 0.05;
const TRIALS = 500;
const REPLAY_HZ = [1 / DT, 30, 60, 90, 120, 144, 165];
const lanes = [0, 1, 2];
const mob = e => e.kind === 'zombie' || e.kind === 'brute';
const danger = e => mob(e) || e.kind === 'barricade';
const explosive = e => e.kind === 'crystal' || e.kind === 'barrel';

function validateMap({ entities, length, bossHp, tier, level }) {
  assert.equal(entities.filter(e => e.kind === 'boss').length, 1);
  const boss = entities.at(-1);
  assert.equal(boss.kind, 'boss');
  assert.equal(boss.z, length - (tier === 'intro' ? 12 : 18));
  assert.equal(boss.hp, bossHp);
  if ('wideTarget' in boss) assert(boss.wideTarget);
  if (tier === 'intro') {
    assert.equal(bossHp, level + 4);
    const crystal = entities.findLast(e => e.kind === 'crystal');
    assert(crystal.z >= length - 36 && crystal.z <= length - 34);
    assert(!entities.some(e => e.kind === 'barrel' && boss.z - e.z <= 18));
  }
  assert(entities.some(e => explosive(e) && e.z >= length - 54 && e.z <= length - 30));
  const walls = entities.filter(e => e.kind === 'barricade');
  // A common +/-12 slice exists iff the span from the first wall is <=24.
  for (const first of walls) {
    const blocked = new Set(walls.filter(w => w.z >= first.z && w.z <= first.z + 24).map(w => w.lane));
    assert(blocked.size < 3, `Barricade wall at ${first.z}`);
  }
  const occupied = new Set();
  for (const [i, e] of entities.entries()) {
    assert(lanes.includes(e.lane) && e.z > 0 && e.z <= boss.z);
    const cell = e.z + '/' + e.lane;
    assert(!occupied.has(cell), 'Two entities at ' + cell);
    occupied.add(cell);
    if (i) assert(e.z >= entities[i - 1].z, 'Map is out of depth order');
  }
}

// Independent lower bound on shots. A solid row needs a breach before contact.
// Even a saw cannot affect a target more than 40+14 ahead, except via blast
// chains. Walk backwards through every potential link, ignoring lane and type
// restrictions (an overestimate of reach). Disjoint firing intervals each cost
// at least one round. Overlapping intervals are deliberately counted only once.
function shotBound(def) {
  const { entities, bossHp } = def;
  const bossZ = entities.at(-1).z;
  function earliest(z) {
    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      if (explosive(e) && e.z < z && e.z >= z - 26) z = e.z;
    }
    return z - 54;
  }
  const blocks = Map.groupBy(entities.filter(danger), e => e.z);
  const blasts = entities.filter(e => explosive(e) && bossZ - e.z <= (e.kind === 'crystal' ? 34 : 18));
  // A drum can only light another explosive within 11 units. In particular
  // it cannot bridge a 17-unit gap to a crystal like the one on Railhead Rush.
  const detonators = new Set(blasts);
  for (const target of detonators) {
    for (const e of entities) {
      const dz = target.z - e.z;
      if ((e.kind === 'barrel' && Math.abs(dz) <= 11 && Math.abs(target.lane - e.lane) <= 1)
        || (e.kind === 'crystal' && target.kind === 'barrel' && dz >= -6 && dz <= 26)) detonators.add(e);
    }
  }
  let firstBlast = Infinity;
  for (const target of detonators) {
    firstBlast = Math.min(firstBlast, target.z - 52);
    for (const e of entities) {
      if (Math.abs(target.z - e.z) <= 14 && Math.abs(target.lane - e.lane) === 1) {
        firstBlast = Math.min(firstBlast, e.z - 40);
      }
    }
  }
  let rows = 0, previous = -Infinity;
  for (const [z, group] of blocks) {
    if (group.length === 3 && earliest(z) > previous && z < bossZ - 52) {
      rows++;
      previous = z;
    }
  }
  let tier = def.startWeaponTier;
  for (const e of entities) {
    if (e.kind === 'weapon_crate') tier++;
    if (e.kind === 'evo_gate') tier = Math.max(tier, e.value);
  }
  // Lock-on goes straight to the boss. A detonator therefore costs a separate
  // shot, unless an earlier mandatory breach could already start the chain.
  const damage = tier >= 4 ? 3 : 2;
  const blastCost = firstBlast >= previous - 2 ? 1 : 0; // Contact with the solid row starts at z - 2.
  const afterBlasts = Math.max(0, bossHp - 3 * blasts.length);
  return rows + Math.min(Math.ceil(bossHp / damage), blastCost + Math.ceil(afterBlasts / damage));
}

function start(level) {
  const sim = new DeadTrackSimulation();
  sim.startCampaign(level, false);
  return sim;
}

function act(sim, action) {
  if (action === 'left') return sim.shiftLane(-1).moved;
  if (action === 'right') return sim.shiftLane(1).moved;
  if (action === 'fire') return sim.fire().fired;
  return action === 'stay';
}

function advance(sim, ticks, onKill) {
  for (let i = 0; i < ticks; i++) {
    sim.tick(DT);
    if (onKill && sim.drainEvents().some(e => e.type === 'kill_boss')) onKill(sim.getState());
  }
  sim.drainEvents();
  return sim.getState();
}

function canShoot(s) {
  if (!s.ammo || s.fireCooldown || s.projectiles.length) return false;
  if (bossTarget(s) === 'shoot') return true;
  const range = [0, 38, 34, 40, 52][s.weaponTier];
  for (const e of s.entities) {
    const dz = e.z - s.z;
    if (!e.alive || dz < 0 || e.kind === 'evo_gate') continue;
    if (e.wideTarget) return false;
    // Avoid relying on a point-blank hit or the very last fraction of range.
    if (e.lane === s.lane) return dz >= 4 && dz <= range - 0.25
      && (e.kind !== 'barricade' || s.weaponTier === 4);
  }
  return false;
}

function rank(s, aggressive, moves) {
  const progress = (s.bossMaxHp - s.bossHp) * 1000 + s.weaponTier * 150;
  const rewards = s.kills * 4 + s.crystalsTriggered * 20 + s.barrelsDetonated * 2 + s.ammo;
  return progress + rewards - (aggressive ? 2 : 400) * s.shotsFired - moves * 0.01;
}

// Beam pruning is only for finding witnesses. Keep separate hypotheses for
// each lane, weapon tier, breach and shot in flight, then replay every input
// on a fresh run without any forks. No rounding or surrogate physics.
function search(sim, aggressive, width = 28) {
  const initial = sim.getState();
  const obstacles = Map.groupBy(initial.entities.filter(danger), e => e.z);
  const breaches = [...obstacles].filter(([, group]) => group.length === 3).map(([z]) => z);
  let beam = [{ sim, state: initial, inputs: [] }];
  let winner;
  for (let tick = 0; tick < 1600 && beam.length; tick += 2) {
    const next = new Map();
    for (const branch of beam) {
      const current = branch.state;
      for (const action of ['stay', 'left', 'right', 'fire']) {
        if ((action === 'left' && !current.lane) || (action === 'right' && current.lane === 2)
          || (action === 'fire' && !canShoot(current))) continue;
        if (action === 'fire' && !aggressive
          && !bossTarget(current)
          && !breaches.some(z => z > current.z && z - current.z <= 54)) continue;
        const fork = branch.sim.fork();
        if (!act(fork, action)) continue;
        const s = advance(fork, 2);
        if (s.hitsTaken !== initial.hitsTaken || s.phase === 'failed') continue;
        const inputs = action === 'stay' ? branch.inputs : [...branch.inputs, [tick, action]];
        const value = rank(s, aggressive, inputs.length);
        const node = { sim: fork, state: s, inputs, value };
        if (s.phase === 'won' || s.endlessWave > initial.endlessWave) {
          if (aggressive && s.mode === 'campaign' && s.starsEarned !== 3) continue;
          if (!winner || value > winner.value) winner = node;
          continue;
        }
        // Keep the recently opened lane until it has been safely crossed.
        const breach = s.entities.some(e => !e.alive && danger(e) && e.z >= s.z && e.lane === s.lane);
        const key = [s.lane, s.weaponTier, s.bossHp, s.projectiles[0]?.lane, breach].join('/');
        if (!next.has(key) || value > next.get(key).value) next.set(key, node);
      }
    }
    beam = [...next.values()].sort((a, b) => b.value - a.value).slice(0, width);
  }
  return winner;
}

function checkCoast(kill, end, label) {
  assert(kill && end.bossDefeated, label);
  assert.equal(end.speed, 2.15 * end.baseSpeed, `${label} finish speed`);
  const fraction = (end.length - kill.z) / end.length;
  const seconds = end.elapsedTime - kill.elapsedTime;
  if (end.difficultyTier === 'intro') {
    assert(fraction < 0.15 && seconds <= 1.2 + 1e-9, `${label} long coast: ${fraction * 100}% in ${seconds}s`);
  }
  return { killZ: +kill.z.toFixed(3), remainingPct: +(100 * fraction).toFixed(2), secondsToFinish: +seconds.toFixed(3) };
}

// Use the buggy's position on the kill frame. The event itself is at the boss,
// and sampling only on input ticks would hide up to 100 ms of empty road.
function replay(sim, path, hz = 1 / DT) {
  let s = sim.getState();
  const wave = s.endlessWave;
  const intro = s.mode === 'campaign' && s.difficultyTier === 'intro';
  const label = `${wave ? 'Wave ' + wave : 'L' + s.level} at ${hz} Hz`;
  const range = intro ? 32 : 38;
  assert.equal(bossDirectRange(s), range, label);
  let next = 0, crystal, kill, lastShotTime, directShots = 0, directHits = 0, bouncedBullets = 0;
  for (let frame = 0; frame < 80 * hz; frame++) {
    const bossZ = s.entities.at(-1).z;
    const distance = bossZ - s.z;
    const prompt = !s.bossHp || distance > 48 ? null : distance <= range ? 'shoot' : 'ahead';
    assert.equal(bossTarget(s), prompt, label);
    if (next < path.length && frame === Math.round(path[next][0] * DT * hz)) {
      const action = path[next++][1];
      assert(act(sim, action), `${label} rejected ${action} on frame ${frame}`);
      if (action === 'fire' && prompt === 'shoot') {
        directShots++;
        lastShotTime = s.elapsedTime;
      }
    }
    const prev = s;
    sim.tick(1 / hz);
    s = sim.getState();
    const events = sim.drainEvents();
    assert.equal(s.hitsTaken, 0, label);
    for (const event of events) {
      if (event.type === 'barricade_clank' && event.z === bossZ) bouncedBullets++;
      if ((event.type === 'hit_boss' || event.type === 'kill_boss') && directHits < directShots) {
        assert.equal(event.amount, [0, 1, 2, 2, 3][event.tier], `${label} direct damage`);
        directHits++;
      }
    }
    assert.equal(bouncedBullets, 0, label);
    const ricochet = intro && events.find(e => e.type === 'crystal_ricochet' && e.z >= s.length - 36);
    if (ricochet) {
      assert.equal(ricochet.amount, 2, label);
      assert.equal(s.ammo, Math.min(s.maxAmmo, prev.ammo + 2), label);
      assert.equal(s.bossHp, s.level + 1, `${label} crystal damage`);
      crystal = s;
    }
    if (events.some(e => e.type === 'kill_boss')) {
      assert(!kill && s.bossDefeated, label);
      kill = s;
    }
    // Endless search checkpoints span two ticks, even when the first crosses
    // the wave boundary. Finish the pair before comparing the forked states.
    if (s.endlessWave > wave && frame % 2 === 1) {
      assert.equal(next, path.length);
      assert.equal(directHits, directShots, label);
      return { state: s };
    }
    const sprint = !wave && prev.bossDefeated &&
      !prev.entities.some(e => e.alive && e.z > prev.z && (danger(e) || e.kind === 'barrel'));
    if (sprint && s.z > prev.z) {
      assert(s.speed > prev.speed || s.speed === 2.15 * s.baseSpeed, `${label} stalled sprint`);
    } else if (!sprint) assert(s.speed <= s.baseSpeed, `${label} premature sprint`);
    if (s.phase !== 'won') continue;
    assert.equal(next, path.length);
    assert.equal(directHits, directShots, label);
    const pacing = { hz, ...checkCoast(kill, s, label), directShots, directHits, bouncedBullets };
    if (intro) {
      assert(crystal, `${label} missed showdown crystal`);
      const finishingShots = kill.shotsFired - crystal.shotsFired;
      assert.equal(finishingShots, [0, 1, 2, 2][s.level], `${label} finishing shots`);
      assert.equal(finishingShots, directHits, label);
      assert.equal(finishingShots, Math.ceil(crystal.bossHp / 2), `${label} direct shotgun burst`);
      assert.equal(kill.ammo, crystal.ammo - finishingShots, `${label} unspent finisher`);
      Object.assign(pacing, { hpAfterCrystal: crystal.bossHp, finishingShots,
        lastShotToKillSeconds: +(kill.elapsedTime - lastShotTime).toFixed(3) });
    }
    return { state: s, pacing };
  }
  throw new Error(`${label} replay timed out`);
}

function solve(def, aggressive) {
  const sim = start(def.level);
  assert.equal(sim.getState().entities.at(-1).wideTarget, true);
  const result = search(sim, aggressive);
  assert(result, `No ${aggressive ? 'aggressive' : 'conservative'} witness for L${def.level}`);
  const s = result.state;
  const pacing = REPLAY_HZ.map(hz => {
    const run = replay(start(def.level), result.inputs, hz);
    if (hz === 1 / DT) assert.deepEqual(run.state, s);
    const end = run.state;
    assert(end.bossDefeated && end.phase === 'won' && end.hitsTaken === 0);
    assert.equal(end.shotsFired, s.shotsFired);
    if (aggressive) assert(end.starsEarned === 3 && end.crystalsTriggered && end.weaponTier >= def.threeStarTier);
    return run.pacing;
  });
  return {
    shots: s.shotsFired, stars: s.starsEarned, tier: s.weaponTier, crystals: s.crystalsTriggered,
    hits: s.hitsTaken, clearSeconds: +s.elapsedTime.toFixed(2), inputs: result.inputs, pacing,
  };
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

// One bounded-lookahead policy for every track. Drivers differ in reaction time,
// accuracy and appetite for detours. The policy never reads a level or tier ID.
function react(s, random, skill) {
  const sight = 16 + skill * 8 + random() * 4;
  const ahead = s.entities.filter(e => e.alive && e.z >= s.z && e.z - s.z <= 42);
  const threat = lane => ahead.find(e => e.lane === lane && danger(e));
  const gap = lane => (threat(lane)?.z ?? Infinity) - s.z;
  const turn = lane => lane < s.lane ? 'left' : 'right';
  const lane = s.lane;
  const target = ahead.find(e => (e.lane === lane || e.wideTarget) && e.kind !== 'evo_gate');
  const prize = ahead.find(e => e.z - s.z < sight && (e.kind === 'weapon_crate'
    || (e.kind === 'evo_gate' && e.value > s.weaponTier)
    || (e.kind === 'ammo_crate' && s.ammo <= 3)));
  const fire = () => random() < 0.04 + 0.12 * (1 - skill) ? 'stay' : 'fire';

  if (random() < 0.025 + 0.055 * (1 - skill)) return random() < 0.5 ? 'left' : 'right';
  if (prize && prize.lane !== lane && random() < 0.18) return turn(prize.lane);
  if (target && explosive(target) && s.ammo && target.z - s.z < 34) return fire();
  if (gap(lane) < sight) {
    const canBreak = s.ammo && (target.kind !== 'barricade' || s.weaponTier === 4);
    const options = lanes.filter(l => Math.abs(l - lane) === 1).sort((a, b) => gap(b) - gap(a));
    if (canBreak && (gap(options[0]) < gap(lane) + 5 || prize?.lane === lane
        || (s.ammo >= 3 && random() < 0.62))) return fire();
    return turn(options[0]);
  }
  if (bossTarget(s) === 'shoot' && s.ammo) return fire();
  if (prize && prize.lane !== lane && gap(prize.lane) > prize.z - s.z) return turn(prize.lane);
  const crystal = ahead.find(e => e.kind === 'crystal' && e.z - s.z <= sight + 6);
  if (crystal && crystal.lane !== lane && s.ammo && random() < 0.55 + skill * 0.3) return turn(crystal.lane);
  if (target && (target.kind === 'weapon_crate' || target.kind === 'ammo_crate')
    && s.ammo && s.ammo < s.maxAmmo && target.z - s.z < sight) return fire();
  if (target && mob(target) && s.ammo >= 4 && target.z - s.z < 29 && random() < 0.32) return fire();
  return 'stay';
}

function trial(level, seed, onKill) {
  const random = randomSource(seed);
  const skill = random();
  const sim = start(level);
  let s = sim.getState();
  while (s.phase === 'playing' && s.elapsedTime < 80) {
    act(sim, react(s, random, skill));
    const delay = 0.27 + 0.22 * (1 - skill) + random() * 0.24;
    s = advance(sim, Math.round(delay / DT), onKill);
  }
  assert(['won', 'failed'].includes(s.phase), 'Simulation timeout');
  assert(Number.isFinite(s.z) && s.ammo >= 0 && s.ammo <= s.maxAmmo && s.hp >= 0);
  return s;
}

function stress(def) {
  let wins = 0, stars = 0, noHit = 0, bossLosses = 0;
  let maxSecondsToFinish = 0, maxRemainingPct = 0;
  for (let i = 0; i < TRIALS; i++) {
    const seed = (0x12deadc0 + Math.imul(def.level * TRIALS + i, 0x9e3779b1)) >>> 0;
    let kill;
    const s = trial(def.level, seed, state => { kill = state; });
    if (s.phase === 'won') {
      const pacing = checkCoast(kill, s, `L${def.level} seed ${seed}`);
      maxSecondsToFinish = Math.max(maxSecondsToFinish, pacing.secondsToFinish);
      maxRemainingPct = Math.max(maxRemainingPct, pacing.remainingPct);
      wins++;
      stars += Number(s.starsEarned === 3);
      noHit += Number(!s.hitsTaken);
    } else if (s.entities.at(-1).z - s.z <= 2.2) bossLosses++;
  }
  return { runs: TRIALS, wins, threeStars: stars, noHit, bossLosses, clearRate: wins / TRIALS,
    maxSecondsToFinish, maxRemainingPct };
}

function checkTutorial() {
  const sim = new DeadTrackSimulation();
  assert.equal(sim.getState().phase, 'title');
  assert.equal(sim.fire().reason, 'not_playing');
  sim.startCampaign();
  function approach(z) {
    let s = sim.getState();
    while (s.phase === 'playing' && s.z < z && s.elapsedTime < 60) s = advance(sim, 1);
    assert(s.z >= z);
    return s;
  }
  assert.equal(approach(18).tutorial.stepId, 'dodge');
  sim.setPaused(true);
  const paused = sim.getState();
  assert(!sim.shiftLane(1).moved && !sim.fire().fired);
  assert.deepEqual(advance(sim, 10), paused);
  sim.setPaused(false);
  sim.shiftLane(1);
  assert.equal(sim.getState().dodgesCount, 1);
  assert.equal(approach(67).tutorial.stepId, 'ricochet');
  assert.equal(sim.fire().ammoLeft, 5);
  assert.equal(sim.fire().reason, 'cooldown');
  for (let i = 0; i < 12; i++) sim.tick(DT);
  const events = sim.drainEvents();
  assert.equal(sim.drainEvents().length, 0);
  const ricochet = events.find(e => e.type === 'crystal_ricochet');
  assert.equal(new Set(ricochet.arcPoints.map(e => e.lane)).size, 3);
  const cleared = sim.getState();
  assert(cleared.ammo === 7 && cleared.kills === 2 && cleared.barrelsDetonated === 1);
  assert.equal(approach(130).tutorial.stepId, 'evolve');
  sim.setLane(0);
  const evolved = approach(160);
  assert(evolved.tutorial.completed && evolved.weaponTier === 2 && evolved.ammo === 8);
  // Reproduce the early crystal snipe, then fire at the first lock-on frame.
  sim.setLane(1);
  approach(185);
  assert.equal(sim.fire().ammoLeft, 7);
  const cracked = approach(202);
  assert(cracked.bossHp === 2 && cracked.crystalsTriggered === 2 && cracked.ammo === 8);
  assert.equal(bossTarget(cracked), 'ahead');
  // Keep the certifier's original firing positions alongside the first
  // in-range frame. Measure the flight and the sprint independently.
  const shots = [];
  for (const z of [202, 205, 206, 212, 223]) {
    const branch = sim.fork();
    let before = branch.getState();
    while (before.z < z) before = advance(branch, 1);
    const locked = z >= 206;
    assert.equal(bossTarget(before), locked ? 'shoot' : 'ahead');
    assert.equal(branch.fire().ammoLeft, 7);
    let after;
    do {
      branch.tick(DT);
      after = branch.getState();
    } while (after.projectiles.length && after.elapsedTime - before.elapsedTime < 3);
    assert.deepEqual(branch.drainEvents().map(e => e.type), locked ? ['fire', 'kill_boss'] : ['fire']);
    assert.equal(after.ammo, 7);
    assert.equal(after.bossHp, locked ? 0 : 2);
    shots.push({ z: +before.z.toFixed(3), prompt: bossTarget(before), hpAfter: after.bossHp,
      flightSeconds: +(after.elapsedTime - before.elapsedTime).toFixed(3) });
  }
  approach(206);
  assert.equal(sim.fire().ammoLeft, 7);
  let kill;
  for (let i = 0; !kill && i * DT < 3; i++) advance(sim, 1, state => { kill = state; });
  assert(kill && !bossTarget(kill) && !kill.hitsTaken);
  const sprint = approach(kill.z + 3);
  assert(sprint.bossDefeated && sprint.ammo === 7 && sprint.speed > sprint.baseSpeed);
  sim.setPaused(true);
  const frozen = sim.getState();
  assert.deepEqual(advance(sim, 10), frozen);
  sim.setPaused(false);
  const end = approach(250);
  assert.equal(end.starsEarned, 3);
  checkCoast(kill, end, 'Tutorial');
  sim.resetLevel();
  assert(sim.getState().tutorial.completed);
  sim.replayTutorial();
  assert(approach(15).tutorial.active);
  sim.skipTutorial();
  assert.equal(sim.getState().tutorial.slowMoFactor, 1);
  return shots;
}

function checkEndless() {
  const sim = new DeadTrackSimulation();
  sim.startEndless();
  const waves = [];
  for (let i = 1; i <= 5; i++) {
    const s = sim.getState();
    const wave = generateEndlessWave(i, (i - 1) * 220);
    assert.deepEqual(generateEndlessWave(i, (i - 1) * 220), wave);
    assert.equal(wave.waveLength, 220);
    assert.equal(s.length, i * 220);
    validateMap(s);
    const winner = search(sim, true);
    assert(winner, `No solution for wave ${i}`);
    const { state: end } = replay(sim, winner.inputs);
    assert.deepEqual(end, winner.state);
    assert.equal(end.endlessWave, i + 1);
    assert.equal(end.phase, 'playing');
    waves.push({ wave: i, bossHp: s.bossHp, speed: s.baseSpeed, shots: end.shotsFired - s.shotsFired,
      hits: end.hitsTaken, inputs: winner.inputs });
  }
  return waves;
}

const bands = { intro: [0.88, 1], standard: [0.68, 0.88], tactical: [0.48, 0.72], master: [0.32, 0.58] };
const percent = rate => (100 * rate).toFixed(2) + '%';

async function main() {
  assert.equal(TOTAL_LEVELS, 20);
  assert.equal(LEVELS.length, TOTAL_LEVELS);
  const tutorialShots = checkTutorial();
  const levels = [];
  for (const def of LEVELS) {
    assert.equal(def.level, levels.length + 1);
    validateMap(def);
    const conservative = solve(def, false);
    const aggressive = solve(def, true);
    const lowerBound = shotBound(def);
    assert.equal(conservative.shots, lowerBound, `Minimum unproved on level ${def.level}`);
    assert.notDeepEqual(conservative.inputs, aggressive.inputs);
    levels.push({
      level: def.level, name: def.name, tier: def.tier,
      lowerBound, minAmmoUsed: conservative.shots, maxStars: aggressive.stars, peakWeaponTier: aggressive.tier,
      crystalsTriggered: aggressive.crystals, clearSeconds: aggressive.clearSeconds,
      conservative, aggressive, monteCarlo: stress(def),
    });
  }

  const tiers = Object.entries(bands).map(([tier, target]) => {
    const group = levels.filter(l => l.tier === tier);
    const runs = group.reduce((sum, l) => sum + l.monteCarlo.runs, 0);
    const wins = group.reduce((sum, l) => sum + l.monteCarlo.wins, 0);
    const clearRate = wins / runs;
    return { tier, runs, wins, clearRate, target, inBand: clearRate >= target[0] && clearRate <= target[1] };
  });
  const waves = checkEndless();
  const zeroCollision = levels.filter(l => !l.conservative.hits).length;
  const threeStar = levels.filter(l => !l.aggressive.hits && l.maxStars === 3).length;
  const totalRuns = tiers.reduce((sum, t) => sum + t.runs, 0);
  const replays = levels.flatMap(l => [...l.conservative.pacing, ...l.aggressive.pacing]);
  const intro = replays.filter(r => r.finishingShots !== undefined);
  assert.equal(replays.length, TOTAL_LEVELS * 2 * REPLAY_HZ.length);
  assert.equal(intro.length, 3 * 2 * REPLAY_HZ.length);
  const summary = {
    zeroCollision, threeStar, unsolved: TOTAL_LEVELS - zeroCollision,
    lowerBoundsMatched: levels.filter(l => l.minAmmoUsed === l.lowerBound).length,
    replaysPassed: replays.length, introReplays: intro.length,
    directShots: replays.reduce((sum, r) => sum + r.directShots, 0),
    directHits: replays.reduce((sum, r) => sum + r.directHits, 0),
    bouncedBullets: replays.reduce((sum, r) => sum + r.bouncedBullets, 0),
    introMaxRemainingPct: Math.max(...intro.map(r => r.remainingPct)),
    introMaxSecondsToFinish: Math.max(...intro.map(r => r.secondsToFinish)),
    totalRuns, endlessWaves: waves.length, barricadeWalls: 0, runtimeErrors: 0,
  };
  const report = {
    summary, tiers, tutorialShots, levels, waves, dt: DT, replayHz: REPLAY_HZ,
    replay: 'Start campaign with tutorial off. Inputs are [tick, action] before that tick. Tick indices restart per wave.',
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  if (process.env.SOLVER_REPORT === '-') {
    // Stream a machine-readable report for read-only verification environments.
    process.stdout.write(json);
  } else {
    const dir = new URL('qa_report/', root);
    await mkdir(dir, { recursive: true });
    await writeFile(new URL('solver_report.json', dir), json);
    console.table(levels.map(l => ({
      level: l.level, name: l.name, minShots: l.minAmmoUsed, hits: l.conservative.hits,
      stars: l.maxStars, peakTier: l.peakWeaponTier, crystals: l.crystalsTriggered,
      seconds: l.clearSeconds, wins: l.monteCarlo.wins, clear: percent(l.monteCarlo.clearRate),
    })));
    console.table(tiers.map(t => ({ tier: t.tier, runs: t.runs, wins: t.wins, clear: percent(t.clearRate) })));
    console.log(`Exact zero-collision ${zeroCollision}/20, three-star ${threeStar}/20, ${totalRuns} seeded trials`);
    console.log(`${summary.lowerBoundsMatched}/20 lower bounds matched, ${replays.length} replays at ${REPLAY_HZ.join('/')} Hz`);
    console.log(`Boss lock-on: ${summary.directHits}/${summary.directShots} hits, ${summary.bouncedBullets} bounces`);
    console.log(`Intro: ${intro.length} replays, at most ${summary.introMaxRemainingPct}% and ${summary.introMaxSecondsToFinish}s after kill`);
    console.log(`Endless ${waves.length}/5, 0 unsolved, 0 barricade walls, 0 runtime errors`);
    console.log('Saved qa_report/solver_report.json');
  }
  assert.equal(zeroCollision, TOTAL_LEVELS);
  assert.equal(threeStar, TOTAL_LEVELS);
  assert.equal(totalRuns, 10000);
  assert(tiers.every(t => t.inBand), 'Difficulty curve outside target range');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
