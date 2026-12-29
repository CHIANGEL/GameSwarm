// Run with node scripts/solve_levels.mjs. Bundle in memory so this checks the
// actual game logic, including movement speed, travel time and missed shots.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { build } from 'esbuild';

const core = workerData?.core ?? (await build({
  stdin: {
    contents: "export * from './simulation'; export * from './levels'; export * from './constants';",
    resolveDir: import.meta.dirname + '/../src/core',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
})).outputFiles[0].contents;
const {
  GameSimulation, CAMPAIGN_LEVELS, generateEndlessWave, BOSS_IMPACT_Z, BOSS_STANDOFF_Z, BULLET_MAX_RANGE,
  MAX_PROJECTILES, PLAYER_MAX_X, MAX_CAMPAIGN_LEVELS, CHAPTER_NAMES, WEAPON_SPECS, computePowerMultiplier,
} = await import('data:text/javascript;base64,' + Buffer.from(core).toString('base64'));

const TRIALS = 250;
const SEED = 0x5018013;
const MIN_MARGIN = 0.12;
const round = n => Math.round(n * 100) / 100;

function randomStream(seed) {
  let x = seed;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

const HZ = [30, 60, 120];
const CONTROL_HZ = 15;
const mid = p => (p.minX + p.maxX) / 2;

function gateGain(p, power) {
  if (p.op === 'mul') return Math.min(180, power * p.value) - power;
  if (p.op === 'div') return Math.floor(power / p.value) - power;
  return p.value;
}

// Compare the two crossings after spending the available volleys. A cheap
// red panel can outgrow a blue one. With a small squad +12 beats even ×3.
function projectedGain(p, s, budget) {
  const ticks = Math.floor((budget + p.shotProgress) / p.shotsPerIncrement);
  if (p.op === 'mul') return Math.min(180, s.power * Math.min(3, p.value + ticks)) - s.power;
  if (p.op === 'div' && ticks < 4) return gateGain(p, s.power);
  return Math.min(p.maxValue, p.op === 'div' ? ticks : p.value + ticks);
}

function choosePanel(g, s, speed) {
  if (g.kind === 'single') return g.panels[0];
  const [a, b] = g.panels;
  const gun = WEAPON_SPECS[s.weaponTier];
  const seconds = Math.min(BULLET_MAX_RANGE, g.z - s.playerZ) / speed;
  const volley = (gun.boltsPerVolley * gun.damagePerBolt + 0.45 * s.drones) * computePowerMultiplier(s.power);
  const budget = seconds * gun.fireRate * volley * 0.8;
  const diff = projectedGain(a, s, budget) - projectedGain(b, s, budget);
  return (diff || gateGain(a, s.power) - gateGain(b, s.power)) >= 0 ? a : b;
}

function breach(w) {
  // Use the original plating so holes from stray shots don't change lanes.
  const left = w.voxels[0], right = w.voxels[Math.round(w.width / w.voxelSize) - 1];
  return w.centerX + Math.sign(left.maxHp - right.maxHp) * w.width / 3;
}

// Aim at the largest intact cluster, including adjacent columns covered
// by the wingmen. The center bolt can finish isolated cells on either arm.
function bossAim(s) {
  const boss = s.boss;
  const cols = Math.round(boss.width / boss.voxelSize);
  const hp = new Float64Array(cols);
  for (const v of boss.voxels) if (v.alive) hp[v.gx] += v.hp;
  let best = -Infinity, aim = 0;
  const wings = Math.floor(s.drones / 2);
  for (let i = 0; i < cols; i++) {
    if (!hp[i]) continue;
    const x = (i - (cols - 1) / 2) * boss.voxelSize;
    let weight = hp[i] - 0.1 * Math.abs(s.playerX - x);
    for (let j = 1; j <= wings; j++) weight += 0.6 * ((hp[i + j] || 0) + (hp[i - j] || 0));
    if (weight > best) { best = weight; aim = x; }
  }
  return aim;
}

// Scan four seconds ahead, but only fire into a reachable lane. A full
// gate or wall blocks bolts. Rank competing barrels before the next block
// and stick with a chosen panel until crossing, even when the seam moves.
function planner(s, speed) {
  let row, panel;
  return () => {
    const horizon = s.playerZ + speed * 4;
    const gate = s.gateRows.find(g => !g.consumed && g.z <= horizon);
    const wall = s.walls.find(w => !w.passed && w.z <= horizon);
    const block = Math.min(gate?.z ?? Infinity, wall?.z ?? Infinity, horizon);
    let target, best = -Infinity;
    for (const b of s.barrels) {
      if (b.destroyed || b.passed || b.z > block) continue;
      // A second can at the same depth is rarely worth a late collision.
      if (b.z - s.playerZ < speed && s.barrels.some(other => other.destroyed && other.z === b.z)) continue;
      const gain = b.reward.startsWith('weapon') ? 3 : b.reward === 'power_10' ? 2 : 1;
      const score = gain - (b.z - s.playerZ) / speed;
      if (score > best) { target = b; best = score; }
    }
    if (target) return target.x;
    if (wall && wall.z === block) return breach(wall);
    if (gate) {
      if (gate !== row) {
        row = gate;
        panel = choosePanel(row, s, speed);
      }
      return mid(panel);
    }
    return bossAim(s);
  };
}

// Deliberate mistakes for the negative control. Invest in one lane and
// cross into the cheaper uncharged lane at the last moment. Avoid gold.
function badPath(s) {
  const g = s.gateRows.find(r => !r.consumed);
  const b = s.barrels.find(b => !b.passed && !b.destroyed);
  if (b && b.z < (g?.z ?? Infinity)) {
    const twin = s.barrels.some(other => other !== b && other.z === b.z);
    return twin ? 0 : -Math.sign(b.x) * PLAYER_MAX_X;
  }
  if (!g) return PLAYER_MAX_X;
  const turn = g.z - s.playerZ < 4.8;
  if (g.kind === 'single') return turn ? mid(g.panels[0]) : PLAYER_MAX_X;
  const [a, bPanel] = g.panels;
  return mid((gateGain(a, s.power) > gateGain(bPanel, s.power)) !== turn ? a : bPanel);
}

// A lazy player picks a nearby or attractive sign, sometimes following a
// barrel that's already in the way. No projected damage or order planning.
// In the arena they drift towards what's left, with a limited thumb speed.
function weakBot(s, rng) {
  let row, panel, can, follow;
  const drift = 1.05 + 0.8 * rng();
  return () => {
    const g = s.gateRows.find(g => !g.consumed);
    const wall = s.walls.find(w => !w.passed);
    const b = s.barrels.find(b => !b.destroyed && !b.passed);
    if (b && b.z < Math.min(g?.z ?? Infinity, wall?.z ?? Infinity)) {
      if (can !== b) {
        can = b;
        follow = Math.abs(b.x - s.playerX) < 1.6 || rng() < 0.65;
      }
      if (follow) return b.x;
    }
    if (g && (!wall || g.z < wall.z)) {
      if (row !== g) {
        row = g;
        const [a, b] = g.panels;
        if (!b) panel = a;
        else if (rng() < 0.45) panel = s.playerX < g.splitX ? a : b;
        else panel = gateGain(a, s.power) >= gateGain(b, s.power) ? a : b;
      }
      return mid(panel);
    }
    if (wall) return 0.65 * s.playerX;
    let x = 0;
    for (const v of s.boss.voxels) if (v.alive) x += v.worldX;
    const delta = x / s.boss.aliveCount - s.playerX;
    return s.playerX + Math.max(-drift, Math.min(drift, delta));
  };
}

// Sweep from one live edge to the other. Turn back and clean up skipped
// columns as the exposed width shrinks.
function smartBot(s, speed, rng) {
  const route = planner(s, speed);
  let direction = rng() < 0.5 ? 1 : -1;
  return () => {
    if (s.phase !== 'boss_fight') return route();
    let lo = Infinity, hi = -Infinity;
    for (const v of s.boss.voxels) if (v.alive) {
      lo = Math.min(lo, v.worldX);
      hi = Math.max(hi, v.worldX);
    }
    if (s.playerX >= hi - 0.4) direction = -1;
    else if (s.playerX <= lo + 0.4) direction = 1;
    return Math.max(lo, Math.min(hi, s.playerX + direction * 1.25));
  };
}

function humanPolicy(s, speed, rng, weak) {
  const aim = weak ? weakBot(s, rng) : smartBot(s, speed, rng);
  const reaction = () => weak ? 0.35 + 0.3 * rng() : 0.16 + 0.16 * rng();
  const noise = weak ? 0.9 : 0.38;
  // A phone swipe takes several samples to cross the track, even when
  // the simulation could move the captain faster with a mouse click.
  const swipeSpeed = 6 + 6 * rng();
  let next = reaction();
  return () => {
    if (s.elapsedSec < next) return;
    const interval = reaction();
    next += interval;
    const dx = aim() - s.playerX;
    const step = interval * swipeSpeed;
    return s.playerX + Math.max(-step, Math.min(step, dx)) + (2 * rng() - 1) * noise;
  };
}

// Validation covers the changing fields each tick and the full state at the
// finish. Summing bounded values catches any NaN or Infinity in a hot loop.
function checkFrame(s, events) {
  let check = s.playerX + s.playerZ + s.targetX + s.elapsedSec + s.power + s.drones +
    s.progress + s.score + s.bestScore + s.combo + s.moves + s.stars + s.weaponTier +
    s.fireCooldown + s.muzzleFlashTimer + s.bossRemainingPct + s.boss.remainingHp +
    s.boss.aliveCount + s.boss.hitFlashTimer + s.barrelsDestroyed + s.gatesFlipped + s.voxelsShattered;
  for (const g of s.gateRows) {
    check += g.splitX + g.movePhase;
    for (const p of g.panels) check += p.minX + p.maxX + p.value + p.shotProgress + p.hitFlashTimer + p.flipAnimTimer;
  }
  for (const b of s.barrels) check += b.hp + b.rollAngle + b.hitFlashTimer;
  for (const w of s.walls) check += w.remainingHp + w.aliveCount + w.hitFlashTimer;
  for (const b of s.projectiles) check += b.id + b.x + b.y + b.z + b.vx + b.vz + b.damage + b.life + b.pierceLeft;
  for (const e of events) {
    for (const k in e) if (typeof e[k] === 'number') check += e[k];
  }
  if (!Number.isFinite(check)) throw Error('Non-finite frame');
  if (s.projectiles.length > MAX_PROJECTILES) throw Error('Projectile overflow');
}

function checkNumbers(obj) {
  if (typeof obj === 'number' && !Number.isFinite(obj)) throw Error('Non-finite state');
  if (obj && typeof obj === 'object') for (const k in obj) checkNumbers(obj[k]);
}

function checkFinish(s) {
  checkNumbers(s);
  assert.ok(s.status === 'won' || s.status === 'lost', 'Run did not terminate');
  assert.equal(s.status === 'won', s.boss.aliveCount === 0);
  let shattered = 0;
  for (const w of [...s.walls, s.boss]) {
    let hp = 0, alive = 0;
    for (const v of w.voxels) {
      hp += v.hp;
      if (v.alive) alive++;
      if (v.alive !== (v.hp > 0)) throw Error('Invalid voxel life');
    }
    assert.equal(alive, w.aliveCount);
    assert.ok(Math.abs(hp - w.remainingHp) < 1e-6, 'HP mismatch');
    shattered += w.totalCount - alive;
  }
  assert.equal(s.voxelsShattered, shattered);
}

function play(level, policy, fps = 60, seed = SEED, tape) {
  const sim = new GameSimulation(level, false);
  const s = sim.getState();
  const speed = CAMPAIGN_LEVELS[level - 1].runSpeed;
  const human = policy === 'weak' || policy === 'smart';
  const decide = human ? humanPolicy(s, speed, randomStream(seed), policy === 'weak') : planner(s, speed);
  const dt = 1 / fps;
  const stride = fps / CONTROL_HZ;
  for (let frame = 0; s.status === 'playing'; frame++) {
    if (frame >= 90 * fps) throw Error('Softlock after 90 seconds');
    if (human) {
      const x = decide();
      if (x !== undefined) sim.setTargetX(x);
    } else if (policy !== 'afk' && frame % stride === 0) {
      const step = frame / stride;
      if (policy === 'replay') {
        if (step < tape.length) sim.setTargetX(tape[step]);
      } else {
        let target;
        if (policy === 'bad') target = badPath(s);
        else if (policy === 'skipGun' && !s.gateRows[0].consumed) target = mid(s.gateRows[0].panels[0]);
        else if (policy === 'skipGate' && !s.gateRows[0].consumed) target = s.barrels[0].x;
        else target = decide();
        const x = round(target);
        sim.setTargetX(x);
        tape?.push(x);
      }
    }
    const events = sim.tick(dt);
    checkFrame(s, events);
  }
  checkFinish(s);
  if (policy === 'afk') assert.equal(s.moves, 0);
  if (policy === 'bad') assert.equal(s.barrelsDestroyed, 0);
  const margin = (s.boss.z - s.playerZ - BOSS_IMPACT_Z) / (BOSS_STANDOFF_Z - BOSS_IMPACT_Z);
  return {
    status: s.status, margin, voxels: s.boss.totalCount, power: s.power, tier: s.weaponTier,
    flips: s.gatesFlipped, barrels: s.barrelsDestroyed,
  };
}

// Record public steering inputs at a fixed rate. Leave one sweep in the
// sequence after the 60 Hz kill for any cells missed through frame rounding.
function solve(level) {
  const tape = [];
  const optimal = play(level, 'optimal', 60, SEED, tape);
  const last = tape.at(-1);
  for (const end of [last > 0 ? PLAYER_MAX_X : -PLAYER_MAX_X, last > 0 ? -PLAYER_MAX_X : PLAYER_MAX_X]) {
    const start = tape.at(-1);
    const steps = Math.ceil(Math.abs(start - end) / 0.7);
    for (let i = 1; i <= steps; i++) tape.push(round(start + (end - start) * i / steps));
  }
  const parity = HZ.map(hz => {
    const { status, margin } = play(level, 'replay', hz, SEED, tape);
    const afk = play(level, 'afk', hz).status;
    const badPath = play(level, 'bad', hz).status;
    return { hz, status, marginPct: round(margin * 100), afk, badPath };
  });
  return { optimal, parity, tape };
}

// Exercise input and mode changes which the campaign policies never invoke.
function checkTransitions() {
  const sim = new GameSimulation();
  function frozen() {
    const before = structuredClone(sim.getState());
    assert.deepEqual(sim.tick(0.05), []);
    assert.deepEqual(sim.getState(), before);
  }
  frozen();
  for (const [input, expected] of [[NaN, 1], [-1, 1], [20.9, 20], [41, 40]]) {
    sim.loadLevel(input);
    assert.equal(sim.getState().level, expected);
  }
  sim.startCampaign();
  sim.setTargetX(50);
  sim.tick(1);
  assert.equal(sim.getState().elapsedSec, 0.05);
  assert.equal(sim.getState().targetX, PLAYER_MAX_X);
  sim.setRulesModalOpen(true);
  frozen();
  sim.setRulesModalOpen(false);
  sim.setPaused(true);
  frozen();
  sim.setPaused(false);
  sim.skipOnboarding();
  assert.equal(sim.getState().onboardingStep, 3);
  sim.replayOnboarding();
  const s = sim.getState();
  assert.equal(s.onboardingSkipped, false);
  const guide = planner(s, CAMPAIGN_LEVELS[0].runSpeed);
  const steps = new Set([s.onboardingStep]);
  while (s.status === 'playing' && s.elapsedSec < 30) {
    sim.setTargetX(guide());
    sim.tick(1 / 30);
    steps.add(s.onboardingStep);
    if (s.phase === 'boss_fight' && s.status === 'playing') assert.equal(s.onboardingStep, 2);
  }
  assert.deepEqual([...steps], [0, 1, 2, 3]);
  assert.equal(s.status, 'won');
  assert.equal(s.gatesFlipped, 1);
  assert.equal(s.weaponTier, 2);
  frozen();

  // Bypass both tutorial targets. Passing the rescues is not an achievement.
  sim.replayOnboarding();
  const missed = sim.getState();
  sim.setTargetX(PLAYER_MAX_X);
  const cues = new Set();
  while (missed.status === 'playing' && missed.elapsedSec < 30) {
    if (missed.playerZ > 56) sim.setTargetX(0);
    sim.tick(1 / 60);
    cues.add(missed.onboardingCue);
    assert.equal(missed.onboardingAchieved.bossSwept, false);
  }
  assert.ok(cues.has('missed_gate_retry') && cues.has('missed_barrel_retry'));
  assert.equal(missed.status, 'lost');
  assert.equal(missed.onboardingStep, 2);
  assert.equal(missed.gatesFlipped + missed.barrelsDestroyed, 0);

  assert.deepEqual(generateEndlessWave(7, SEED), generateEndlessWave(7, SEED));
  sim.startEndless();
  for (let wave = 1; wave <= 4; wave++) {
    const start = sim.getState();
    assert.equal(start.chapter, wave);
    const route = planner(start, generateEndlessWave(wave, SEED).runSpeed);
    const events = [];
    for (let i = 0; i < 900 && sim.getState().endlessWave === wave; i++) {
      if (i % 2 === 0) sim.setTargetX(route());
      for (const event of sim.tick(1 / 30)) {
        if (event.type.startsWith('boss_') || event.type === 'endless_wave_cleared') events.push(event.type);
      }
    }
    assert.deepEqual(events, ['boss_phase_started', 'boss_defeated', 'endless_wave_cleared']);
    assert.equal(sim.getState().status, 'playing');
    assert.equal(sim.getState().endlessWave, wave + 1);
    assert.equal(sim.getState().chapter, wave % 4 + 1);
    assert.equal(sim.getState().score, start.score);
  }
}

// Match both policies on the same trial seeds and frame rates. Seeds do not
// depend on worker count, scheduling or the outcome of any previous run.
function monteCarlo(level) {
  const errors = [];
  let weakWins = 0, smartWins = 0, softlocks = 0;
  for (let trial = 0; trial < TRIALS; trial++) {
    const seed = (SEED + Math.imul(level * TRIALS + trial, 0x9e3779b1)) >>> 0;
    const hz = HZ[trial % HZ.length];
    for (const policy of ['weak', 'smart']) {
      try {
        if (play(level, policy, hz, seed).status === 'won') {
          if (policy === 'weak') weakWins++;
          else smartWins++;
        }
      } catch (err) {
        if (err.message.startsWith('Softlock')) softlocks++;
        errors.push({ level, trial, policy, seed, hz, error: String(err) });
      }
    }
  }
  const weakWinRatePct = 100 * weakWins / TRIALS;
  const smartWinRatePct = 100 * smartWins / TRIALS;
  const relief = CAMPAIGN_LEVELS[level - 1].tag === 'relief';
  return {
    level, errors,
    stats: {
      runs: TRIALS * 2, runsPerStrategy: TRIALS, weakWins, smartWins, weakWinRatePct, smartWinRatePct,
      softlocks, errors: errors.length,
      passed: !errors.length && smartWinRatePct >= 55 && (level <= 2 || relief || weakWinRatePct <= 75),
    },
  };
}

async function sampleCampaign() {
  // Keep the CPU-heavy simulation off the main thread. All workers run
  // the same in-memory game bundle, without writing temporary JS files.
  const count = Math.min(8, availableParallelism());
  const tasks = Array.from({ length: count }, async (_, i) => {
    const levels = CAMPAIGN_LEVELS.filter((_, j) => j % count === i).map(d => d.level);
    const worker = new Worker(new URL(import.meta.url), { workerData: { core, levels } });
    const [results] = await once(worker, 'message');
    return results;
  });
  return (await Promise.all(tasks)).flat().sort((a, b) => a.level - b.level);
}

function auditLevel({ level, name, chapter, chapterName, tag, boss }, i) {
  assert.equal(level, i + 1);
  const s = new GameSimulation(level).getState();
  assert.equal(s.maxLevels, 40);
  assert.equal(s.chapter, Math.floor(i / 10) + 1);
  assert.equal(s.chapterName, CHAPTER_NAMES[chapter]);
  assert.equal(s.levelTag, ['normal', 'normal', 'normal', 'hard', 'relief',
    'normal', 'normal', 'normal', 'hard', 'boss'][i % 10]);
  const counts = { mini_bot: 128, soda_bot: 190, mega_bot: 250, titan_bot: 320, emperor_bot: 360 };
  assert.equal(s.boss.totalCount, counts[boss.preset]);
  if (tag === 'boss') assert.equal(s.boss.totalCount, [190, 250, 320, 360][chapter - 1]);
  const { optimal, parity, tape } = solve(level);
  // Isolate both investments on level 3. In each counterexample the
  // planner takes back control for the entire wall and boss encounter.
  if (level === 3) {
    assert.ok(optimal.flips && optimal.barrels);
    for (const replay of parity) {
      const gateOnly = play(level, 'skipGun', replay.hz);
      const gunOnly = play(level, 'skipGate', replay.hz);
      assert.equal(gateOnly.flips, 1);
      assert.equal(gateOnly.barrels, 0);
      assert.equal(gunOnly.flips, 0);
      assert.equal(gunOnly.barrels, 1);
      assert.equal(gateOnly.status, 'lost');
      assert.equal(gunOnly.status, 'lost');
      replay.gateOnly = gateOnly.status;
      replay.gunOnly = gunOnly.status;
    }
  }
  const passed = optimal.status === 'won' && optimal.margin >= MIN_MARGIN &&
    parity.every(p => p.status === 'won' && p.afk === 'lost' && p.badPath === 'lost');
  const { afk, badPath } = parity.find(p => p.hz === 60);
  return {
    level, name, chapter, chapterName, tag, bossName: boss.name, bossVoxels: optimal.voxels,
    optimal: optimal.status, marginPct: round(100 * optimal.margin), afk, badPath, parity, passed,
    power: optimal.power, weaponTier: optimal.tier, gatesFlipped: optimal.flips, barrelsDestroyed: optimal.barrels,
    // Include the exact shared input sequence, compacted to changes only.
    steering: tape.map((x, tick) => x === tape[tick - 1] ? '' : tick + ':' + x).filter(Boolean).join(' '),
  };
}

function checkBands(rows) {
  return [
    ['Warmup', 1, 2, 70, 100, 100, 100],
    ['Early Hook', 3, 10, 25, 55, 85, 100],
    ['Mid Progression', 11, 30, 10, 35, 75, 95],
    ['Late', 31, 40, 0, 20, 65, 90],
  ].map(([name, from, to, weakMin, weakMax, smartMin, smartMax]) => {
    const levels = rows.slice(from - 1, to);
    const runsPerStrategy = levels.length * TRIALS;
    const rate = key => levels.reduce((sum, r) => sum + r.monteCarlo[key], 0) * 100 / runsPerStrategy;
    const weak = rate('weakWins'), smart = rate('smartWins');
    const exclusiveMax = from === 31;
    const passed = weak >= weakMin && (exclusiveMax ? weak < weakMax : weak <= weakMax) &&
      smart >= smartMin && smart <= smartMax;
    return {
      name, from, to, runsPerStrategy, weakWinRatePct: round(weak), smartWinRatePct: round(smart),
      targetsPct: { weakMin, weakMax, exclusiveMax, smartMin, smartMax }, passed,
    };
  });
}

async function main() {
  assert.equal(MAX_CAMPAIGN_LEVELS, 40);
  assert.equal(CAMPAIGN_LEVELS.length, MAX_CAMPAIGN_LEVELS);
  checkTransitions();
  const rows = CAMPAIGN_LEVELS.map(auditLevel);
  const quick = process.argv.includes('--quick');
  const errors = [];
  if (!quick) {
    for (const { level, stats, errors: failures } of await sampleCampaign()) {
      rows[level - 1].monteCarlo = stats;
      errors.push(...failures);
    }
  }
  const bands = quick ? [] : checkBands(rows);
  const totals = {
    levels: rows.length, optimalWins: rows.filter(r => r.optimal === 'won').length,
    optimalPassed: rows.filter(r => r.passed).length, minMarginPct: Math.min(...rows.map(r => r.marginPct)),
    winsByHz: Object.fromEntries(HZ.map((hz, i) => [hz, rows.filter(r => r.parity[i].status === 'won').length])),
    minReplayMarginPct: Math.min(...rows.flatMap(r => r.parity.map(p => p.marginPct))),
    afkLosses: rows.filter(r => r.parity.every(p => p.afk === 'lost')).length,
    badPathLosses: rows.filter(r => r.parity.every(p => p.badPath === 'lost')).length,
    monteCarloRuns: rows.reduce((sum, r) => sum + (r.monteCarlo?.runs ?? 0), 0),
    errors: errors.length, softlocks: rows.reduce((sum, r) => sum + (r.monteCarlo?.softlocks ?? 0), 0),
    bandsPassed: bands.filter(b => b.passed).length,
  };
  console.table(rows.map(r => ({
    level: r.level, name: r.name, tag: r.tag, voxels: r.bossVoxels, 'margin %': r.marginPct,
    replay: r.parity.map(p => p.status).join('/'), AFK: r.afk, bad: r.badPath,
    'weak %': r.monteCarlo?.weakWinRatePct, 'smart %': r.monteCarlo?.smartWinRatePct,
    passed: r.passed && (quick || r.monteCarlo.passed),
  })));
  if (!quick) console.table(bands, ['name', 'from', 'to', 'weakWinRatePct', 'smartWinRatePct', 'passed']);
  console.log(totals);
  if (!quick) {
    const output = new URL('../qa_report/', import.meta.url);
    await mkdir(output, { recursive: true });
    const report = {
      seed: SEED, samplesPerLevel: TRIALS * 2, requiredMarginPct: MIN_MARGIN * 100,
      steeringFormat: 'tick:targetX changes at ' + CONTROL_HZ + ' Hz, starting at tick 0',
      totals, bands, levels: rows, errors,
    };
    await writeFile(new URL('solver_report.json', output), JSON.stringify(report, null, 2) + '\n');
    assert.ok(totals.monteCarloRuns >= 10_000 && TRIALS >= 250);
    assert.equal(totals.errors, 0, JSON.stringify(errors.slice(0, 3)));
    assert.equal(totals.softlocks, 0);
    for (const r of rows) assert.ok(r.monteCarlo.passed, 'MC guardrail failed on level ' + r.level);
    assert.equal(totals.bandsPassed, 4);
  }
  assert.equal(totals.optimalPassed, 40);
  assert.equal(totals.afkLosses, 40);
  assert.equal(totals.badPathLosses, 40);
}

if (isMainThread) await main();
else parentPort.postMessage(workerData.levels.map(monteCarlo));
