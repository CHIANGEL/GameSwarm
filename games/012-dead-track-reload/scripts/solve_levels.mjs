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
const RANGE = [0, 38, 34, 40, 52];
const DAMAGE = [0, 1, 2, 2, 3];
const REPLAY_HZ = [1 / DT, 30, 60, 90, 120, 144, 165];
const lanes = [0, 1, 2];
const mob = e => e.kind === 'zombie' || e.kind === 'shifter' || e.kind === 'brute';
const danger = e => mob(e) || e.kind === 'barrel' || e.kind === 'barricade';
const explosive = e => e.kind === 'crystal' || e.kind === 'barrel';

function validateMap(def) {
  const { entities, length, bossHp, tier, level } = def;
  if (def.mode !== 'endless') {
    const chapter = CHAPTERS[Math.floor((level - 1) / 10)];
    assert.equal(def.chapter, chapter.id);
    assert.equal(def.chapterName, chapter.name);
    const flow = ['boss', 'standard', 'standard', 'standard', 'hard', 'relief', 'standard', 'standard', 'standard', 'hard'];
    assert.equal(def.flowTag, level < 3 ? 'intro' : flow[level % 10]);
    assert.equal(def.bossPhases, level % 10 ? 1 : level <= 20 ? 2 : 3);
    assert.equal(entities.some(e => e.kind === 'shifter'), level >= 11);
    assert.equal(entities.some(e => e.kind === 'brute' && e.hp === 3), level >= 21);
    if (level === 3 || level >= 21) assert([3, 4].includes(def.startAmmo));
    if (level >= 21) assert.equal(def.maxAmmo, 10);
    if (level === 10) assert.equal(bossHp, 10);
  }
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
    if (e.kind === 'shifter') {
      assert(lanes.includes(e.shiftTargetLane) && Math.abs(e.shiftTargetLane - e.lane) === 1);
      assert.equal(e.shiftTriggerDist, 20);
      assert(!entities.some(other => other.z === e.z && other.lane === e.shiftTargetLane));
    }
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
  // Follow the actual trigger radii back from every boss-damaging blast.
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
  const damage = (tier >= 4 ? 3 : 2) + Number(def.bossPhases > 1);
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
  if (bossTarget(s) === 'shoot') {
    return s.entities.at(-1).z - s.z < bossDirectRange(s) - 0.25
      && (s.bossWeakLane === null || s.lane === s.bossWeakLane);
  }
  const range = RANGE[s.weaponTier];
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
  const rewards = s.kills * 4 + s.crystalsTriggered * 20 + s.barrelsDetonated * 2 + (aggressive ? 8 : 1) * s.ammo;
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
          && current.entities.at(-1).z - current.z > 78
          && !breaches.some(z => z > current.z && z - current.z <= 54)) continue;
        // Keep a margin around the swept contact box for rounded input frames.
        if (action === 'left' || action === 'right') {
          const destination = current.lane + (action === 'left' ? -1 : 1);
          if (current.entities.some(e => e.alive && danger(e)
            && (e.lane === current.lane || e.lane === destination)
            && Math.abs(e.z - current.z) < 2.5)) continue;
        }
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
  let expectedDamage, shifts = 0, hops = 0;
  assert.equal(s.bossPhase, 1);
  assert.equal(s.bossWeakLane, s.bossMaxPhases > 1 ? 1 : null);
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
        expectedDamage = DAMAGE[s.weaponTier] + Number(s.lane === s.bossWeakLane);
        lastShotTime = s.elapsedTime;
      }
    }
    const prev = s;
    sim.tick(1 / hz);
    s = sim.getState();
    const events = sim.drainEvents();
    assert.equal(s.hitsTaken, 0, label);
    for (const event of events) {
      if (event.type === 'boss_phase_shift') {
        shifts++;
        assert.equal(event.label, `PHASE ${shifts + 1}!`, label);
        assert.equal(s.bossPhase, shifts + 1, label);
        assert.equal(s.bossWeakLane, shifts === 1 ? 0 : 2, label);
        assert.equal(s.hitStopTimer, 0.05, label);
        assert(s.bossHp > 0 && s.bossHp <= Math.ceil(s.bossMaxHp * (s.bossMaxPhases - shifts) / s.bossMaxPhases));
      }
      if (event.type === 'shifter_hop') {
        hops++;
        const source = prev.entities.find(e => e.kind === 'shifter' && e.z === event.z);
        const dest = s.entities.find(e => e.id === source.id);
        assert(!source.shifted && source.shiftTelegraph > 0 && dest.shifted);
        assert.equal(event.lane, source.shiftTargetLane);
        assert.equal(dest.lane, event.lane);
        assert.equal(dest.shiftTelegraph, 0);
        assert(source.z - prev.z >= source.shiftTriggerDist - 1e-9 && dest.z - s.z <= source.shiftTriggerDist + 1e-9);
      }
      if (event.type === 'barricade_clank' && event.z === bossZ) bouncedBullets++;
      if ((event.type === 'hit_boss' || event.type === 'kill_boss') && directHits < directShots) {
        assert.equal(event.amount, expectedDamage, `${label} direct damage`);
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
      !prev.entities.some(e => e.alive && e.z > prev.z && danger(e));
    if (sprint && s.z > prev.z) {
      assert(s.speed > prev.speed || s.speed === 2.15 * s.baseSpeed, `${label} stalled sprint`);
    } else if (!sprint) assert(s.speed <= s.baseSpeed, `${label} premature sprint`);
    if (s.phase !== 'won') continue;
    assert.equal(next, path.length);
    assert.equal(directHits, directShots, label);
    assert.equal(shifts, s.bossMaxPhases - 1, label);
    assert.equal(hops, s.entities.filter(e => e.shifted).length, label);
    const pacing = { hz, shifts, hops, ...checkCoast(kill, s, label), directShots, directHits, bouncedBullets };
    if (intro) {
      assert(crystal, `${label} missed showdown crystal`);
      const finishingShots = kill.shotsFired - crystal.shotsFired;
      assert.equal(finishingShots, [0, 1, 2][s.level], `${label} finishing shots`);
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
  const initial = sim.getState();
  assert.equal(initial.entities.at(-1).wideTarget, true);
  assert.equal(initial.maxLevels, TOTAL_LEVELS);
  for (const field of ['chapter', 'chapterName', 'flowTag']) assert.equal(initial[field], def[field]);
  assert.equal(initial.bossMaxPhases, def.bossPhases);
  const result = search(sim, aggressive);
  assert(result, `No ${aggressive ? 'aggressive' : 'conservative'} witness for L${def.level}`);
  const s = result.state;
  const pacing = REPLAY_HZ.map(hz => {
    const run = replay(start(def.level), result.inputs, hz);
    if (hz === 1 / DT) assert.deepEqual(run.state, s);
    const end = run.state;
    assert(end.bossDefeated && end.phase === 'won' && end.hitsTaken === 0);
    for (const key of ['shotsFired', 'ammo', 'weaponTier', 'starsEarned', 'crystalsTriggered', 'kills', 'barrelsDetonated', 'score', 'bossPhase']) {
      assert.equal(end[key], s[key], `L${def.level} at ${hz} Hz: ${key}`);
    }
    assert.equal(run.pacing.hops, s.entities.filter(e => e.shifted).length);
    if (aggressive) assert(end.starsEarned === 3 && end.crystalsTriggered && end.weaponTier >= def.threeStarTier);
    return run.pacing;
  });
  return {
    shots: s.shotsFired, stars: s.starsEarned, tier: s.weaponTier, crystals: s.crystalsTriggered,
    hits: s.hitsTaken, ammo: s.ammo, score: s.score, clearSeconds: +s.elapsedTime.toFixed(2), inputs: result.inputs, pacing,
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

const turn = (from, to) => from === to ? 'stay' : from > to ? 'left' : 'right';
const pickup = e => e.kind === 'ammo_crate' || e.kind === 'evo_gate' || e.kind === 'weapon_crate';
const aim = (s, ahead) => ahead.find(e => e.z > s.z && e.lane === s.lane && e.kind !== 'evo_gate');
const ready = s => s.ammo && !s.fireCooldown && !s.projectiles.length;

// Short sight, trigger first. Only turn for a close obstacle or a tempting
// pickup. A Stalker is seen in its current lane until the hop actually happens.
function weakBot(s, random, skill) {
  if (bossTarget(s) === 'shoot') return 'fire';
  const ahead = s.entities.filter(e => e.alive && e.z >= s.z - 2 && e.z <= s.z + 30);
  const gap = lane => (ahead.find(e => danger(e) && e.lane === lane)?.z ?? Infinity) - s.z;
  const target = aim(s, ahead);
  if (ready(s) && target && !target.wideTarget && target.kind !== 'barricade') return 'fire';
  if (ready(s) && target?.kind === 'barricade' && target.z - s.z > 16
    && (s.weaponTier === 4 || random() < 0.30 - 0.20 * skill)) return 'fire';
  if (gap(s.lane) <= 7 + 5 * skill) {
    const open = lanes.filter(l => l !== s.lane && gap(l) > gap(s.lane));
    if (open.length) return turn(s.lane, open[Math.floor(random() * open.length)]);
  }
  const prize = ahead.find(e => e.z > s.z && e.z - s.z < 17 && (pickup(e) || e.kind === 'crystal'));
  if (prize && random() < 0.12 + 0.15 * skill) return turn(s.lane, prize.lane);
  return 'stay';
}

// Three to five seconds of visible road, with the destination of a Stalker visible
// only during its tell. Compare the gaps along all three lines before turning.
function smartBot(s, _random, skill) {
  const lane = s.lane;
  const horizon = (3 + 2 * skill) * s.baseSpeed;
  const ahead = s.entities.filter(e => e.alive && e.z >= s.z - 2.4 && e.z - s.z <= horizon);
  const predicted = e => e.shiftTelegraph > 0 ? e.shiftTargetLane : e.lane;
  const gap = l => (ahead.find(e => danger(e) && predicted(e) === l)?.z ?? Infinity) - s.z;
  const options = lanes.filter(l => Math.abs(l - lane) <= 1 || gap(1) > 7);
  const safe = options.sort((a, b) => gap(b) - gap(a));
  const target = aim(s, ahead);
  const range = RANGE[s.weaponTier] - 1;
  const shoot = ready(s) && target && target.z - s.z < range;
  const boss = bossTarget(s);
  const dangerZone = 12 + s.baseSpeed * 0.4;
  if (boss === 'shoot') {
    if (s.bossWeakLane !== null && lane !== s.bossWeakLane && s.bossHp > DAMAGE[s.weaponTier]) {
      // Time the tap to coincide with the last swipe onto the beacon.
      const direction = turn(lane, s.bossWeakLane);
      return Math.abs(lane - s.bossWeakLane) === 1 ? direction + '+fire' : direction;
    }
    return 'fire';
  }
  if (shoot && explosive(target)) return 'fire';
  if (gap(lane) < dangerZone) {
    if (gap(safe[0]) > gap(lane) + 2) {
      if (gap(1) <= gap(lane) && Math.abs(lane - safe[0]) === 2 && shoot
        && (target.kind !== 'barricade' || s.weaponTier === 4)) return 'fire';
      return turn(lane, safe[0]);
    }
    if (shoot && (target.kind !== 'barricade' || s.weaponTier === 4)) return 'fire';
  }
  // Prefer a nearby upgrade or detonation. Reject a detour that crosses
  // an immediate obstacle or puts a wall between the muzzle and the prize.
  for (const e of ahead) {
    const dist = e.z - s.z;
    if (dist < 0) continue;
    const blast = explosive(e) && s.ammo;
    const supply = pickup(e) && (e.kind !== 'ammo_crate' || s.ammo < s.maxAmmo - 2);
    if (!blast && !supply) continue;
    if (blast && (dist > range + 5 || (boss === 'ahead' && dist < 11))) continue;
    if (supply && dist > 24) continue;
    if (e.kind === 'ammo_crate' && ahead.some(other => other.z === e.z && other.kind === 'evo_gate')) continue;
    if (gap(e.lane) < dist || (supply && gap(e.lane) < dist + 9)) continue;
    const step = lane + Math.sign(e.lane - lane);
    if (step !== e.lane && gap(step) < dangerZone) continue;
    if (shoot && e === target && e.kind !== 'evo_gate' && dist > 12) return 'fire';
    return turn(lane, e.lane);
  }
  if (boss && s.bossWeakLane !== null) return turn(lane, s.bossWeakLane);
  return 'stay';
}

function trial(level, seed, policy) {
  const random = randomSource(seed);
  const skill = random();
  const sim = start(level);
  let s = sim.getState();
  while (s.phase === 'playing' && s.elapsedTime < 80) {
    for (const action of policy(s, random, skill).split('+')) act(sim, action);
    // Same reaction model for both drivers, including a short hesitation
    // on 4–14% of decisions. No route, level number or difficulty input.
    const delay = 0.22 + 0.18 * (1 - skill) + random() * 0.18
      + (random() < 0.14 - 0.10 * skill ? 0.45 : 0);
    s = advance(sim, Math.round(delay / DT));
  }
  assert(['won', 'failed'].includes(s.phase), 'Simulation timeout');
  assert(Number.isFinite(s.z) && s.ammo >= 0 && s.ammo <= s.maxAmmo && s.hp >= 0);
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
  let wins = 0, stars = 0, noHit = 0;
  const failures = {};
  for (let i = 0; i < TRIALS; i++) {
    const seed = (SEED + Math.imul(def.level * TRIALS + i, 0x9e3779b1)) >>> 0;
    const s = trial(def.level, seed, policy);
    if (s.phase === 'won') {
      wins++;
      if (!s.hitsTaken) noHit++;
      if (s.starsEarned === 3) stars++;
    } else failures[s.failReason] = (failures[s.failReason] ?? 0) + 1;
  }
  return { runs: TRIALS, wins, threeStars: stars, noHit, winRate: wins / TRIALS, failures };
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
    assert.equal(s.chapter, 1 + Math.floor((i - 1) / 2) % 4);
    assert.equal(ENDLESS_WAVE_LENGTH, 220);
    assert.equal(s.entities.some(e => e.kind === 'shifter'), i >= 2);
    assert.equal(s.entities.some(e => e.kind === 'brute' && e.hp === 3), i >= 4);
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

const bands = [
  { band: 'intro', from: 1, to: 2, weak: [0.70, 1], smart: [1, 1] },
  { band: 'early_hook', from: 3, to: 10, weak: [0.25, 0.55], smart: [0.85, 1] },
  { band: 'mid_progression', from: 11, to: 30, weak: [0.10, 0.35], smart: [0.75, 0.95] },
  { band: 'late_mastery', from: 31, to: 40, weak: [0, 0.20], strictUpper: true, smart: [0.65, 0.90] },
];
const percent = rate => (100 * rate).toFixed(2) + '%';

function verifyLevel(def) {
  validateMap(def);
  const { level, chapter, chapterName, name, tier, flowTag, startAmmo, bossHp, bossPhases } = def;
  const lowerBound = shotBound(def);
  const conservative = solve(def, false);
  const aggressive = solve(def, true);
  assert.equal(conservative.shots, lowerBound, `Minimum unproved on level ${level}`);
  assert.notDeepEqual(conservative.inputs, aggressive.inputs);

  const weak = stress(def, weakBot);
  const smart = stress(def, smartBot);
  const separation = (smart.wins - weak.wins) / TRIALS;
  // A cause is categorical. Report its mode and keep all the counts for audit.
  const avgFailReasonWeak = Object.entries(weak.failures).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const peak = flowTag === 'hard' || flowTag === 'boss';
  const pass = smart.winRate >= 0.55 && (!peak || separation >= 0.35)
    && (flowTag === 'intro' || flowTag === 'relief' || weak.winRate <= 0.75)
    && (flowTag !== 'intro' || (weak.winRate >= (level === 1 ? 0.75 : 0.70) && smart.winRate === 1));
  return {
    level, chapter, chapterName, name, tier, flowTag, startAmmo, bossHp, bossPhases, lowerBound,
    exactMinShots: conservative.shots, exactZeroCollision: conservative.hits === 0,
    exactThreeStar: aggressive.stars === 3 && aggressive.hits === 0,
    weakWinRate: weak.winRate, smartWinRate: smart.winRate, separation, avgFailReasonWeak, pass,
    weak, smart, conservative, aggressive,
  };
}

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
  const tutorialShots = checkTutorial();
  const waves = checkEndless();
  const levels = LEVELS.map((def, index) => {
    assert.equal(def.level, index + 1);
    return verifyLevel(def);
  });
  const policyBands = evaluateBands(levels);
  const peaks = levels.filter(l => l.flowTag === 'hard' || l.flowTag === 'boss');
  assert.equal(peaks.length, 12);
  const zeroCollision = levels.filter(l => l.exactZeroCollision).length;
  const threeStar = levels.filter(l => l.exactThreeStar).length;
  const totalRuns = policyBands.reduce((sum, b) => sum + 2 * b.runsPerPolicy, 0);
  const replays = levels.flatMap(l => [...l.conservative.pacing, ...l.aggressive.pacing]);
  const intro = replays.filter(r => r.finishingShots !== undefined);
  const required = [30, 60, 120];
  const clearReplays = levels.flatMap(l => l.conservative.pacing).filter(r => required.includes(r.hz));
  assert.equal(clearReplays.length, TOTAL_LEVELS * required.length);
  assert.equal(replays.length, TOTAL_LEVELS * 2 * REPLAY_HZ.length);
  assert.equal(intro.length, 2 * 2 * REPLAY_HZ.length);
  assert(totalRuns >= 20000 && waves.length === 5);
  const summary = {
    zeroCollision, threeStar, unsolved: TOTAL_LEVELS - zeroCollision,
    lowerBoundsMatched: levels.filter(l => l.exactMinShots === l.lowerBound).length,
    replaysPassed: replays.length, clearReplaysPassed: clearReplays.length, introReplays: intro.length,
    directShots: replays.reduce((sum, r) => sum + r.directShots, 0),
    directHits: replays.reduce((sum, r) => sum + r.directHits, 0),
    bouncedBullets: replays.reduce((sum, r) => sum + r.bouncedBullets, 0),
    introMaxRemainingPct: Math.max(...intro.map(r => r.remainingPct)),
    introMaxSecondsToFinish: Math.max(...intro.map(r => r.secondsToFinish)),
    minPeakSeparation: Math.min(...peaks.map(l => l.separation)),
    totalRuns, endlessWaves: waves.length, barricadeWalls: 0, runtimeErrors: 0,
  };
  // Map, lock-on, event, timeout, retry and replay assertions run before
  // serializing. A normal loss followed by a playable reset is recoverable.
  const report = {
    totalLevels: TOTAL_LEVELS, exactZeroCollision: `${zeroCollision}/${TOTAL_LEVELS}`,
    exactThreeStar: `${threeStar}/${TOTAL_LEVELS}`, multiHzConsistent: true,
    endlessWavesPassed: waves.length, zeroDeadlocks: true,
    trialsPerLevelPerPolicy: TRIALS, seed: SEED, policyBands,
    summary, tutorialShots, levels, waves, dt: DT, replayHz: REPLAY_HZ,
    replay: 'Start campaign with tutorial off. Apply [tick, action] at round(tick * dt * Hz) before advancing. Restart tick indices each wave.',
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  if (process.env.SOLVER_REPORT === '-') {
    process.stdout.write(json);
  } else {
    const dir = new URL('qa_report/', root);
    await mkdir(dir, { recursive: true });
    await writeFile(new URL('solver_report.json', dir), json);
    console.table(levels.map(l => ({
      level: l.level, chapter: l.chapter, name: l.name, tag: l.flowTag, ammo: l.startAmmo,
      hp: l.bossHp, phases: l.bossPhases, minShots: l.exactMinShots,
      hits: l.conservative.hits, stars: l.aggressive.stars,
      weak: percent(l.weakWinRate), smart: percent(l.smartWinRate), gap: percent(l.separation),
      weakLoss: l.avgFailReasonWeak, pass: l.pass,
    })));
    console.table(policyBands.map(b => ({
      range: b.range, runs: 2 * b.runsPerPolicy, weak: percent(b.weakWinRate),
      smart: percent(b.smartWinRate), gap: percent(b.separation), pass: b.pass,
    })));
    console.log(`Exact zero-collision ${report.exactZeroCollision}, three-star ${report.exactThreeStar}, ${totalRuns} seeded trials`);
    console.log(`${summary.lowerBoundsMatched} minima proved, ${clearReplays.length} clears at 30/60/120 Hz, ${replays.length} replays at ${REPLAY_HZ.join('/')} Hz`);
    console.log(`Boss lock-on ${summary.directHits}/${summary.directShots}, ${summary.bouncedBullets} bounces. HARD/BOSS minimum gap ${percent(summary.minPeakSeparation)}`);
    console.log(`Endless ${waves.length}/5, 0 unsolved, 0 timeouts, 0 barricade walls, 0 runtime errors`);
    console.log('Saved qa_report/solver_report.json');
  }
  assert.equal(zeroCollision, TOTAL_LEVELS);
  assert.equal(threeStar, TOTAL_LEVELS);
  assert(levels.every(l => l.pass), 'Failed level guards: ' + levels.filter(l => !l.pass).map(l => l.level));
  assert(policyBands.every(b => b.pass), 'Difficulty curve outside target range');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
