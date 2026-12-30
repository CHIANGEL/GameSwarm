import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { GameSimulation, HZ } from '../src/core/simulation.ts';
let seed = 22030;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const levels = [];
function play(level, hz, mode) {
  const sim = new GameSimulation(level),
    s = sim.state;
  let at = 0;
  const log = [];
  const pets = new Set();
  let vip = 0;
  sim.onEvent = (e) => {
    if (e.kind === 'seat') {
      assert(e.pet.color === -1 || e.pet.color === e.plane.color);
      assert(e.plane.seats <= e.plane.capacity);
      assert(!pets.has(e.pet.id));
      pets.add(e.pet.id);
      if (e.pet.color === -1) vip++;
    }
    if (e.kind === 'launch') {
      assert.equal(e.plane.seats, e.plane.capacity);
      log.push([e.plane.id, s.time]);
    }
  };
  while (s.status !== 'won' && s.time < HZ * 100) {
    if (s.time >= at) {
      const options = sim.ready();
      if (options.length) {
        const i =
          mode === 'random'
            ? Math.floor(options.length * rand())
            : mode === 'reverse'
              ? options.length - 1
              : 0;
        assert(sim.dispatch(options[i].id));
        assert(!sim.dispatch(options[i].id));
      } else
        assert(
          s.apron.length ||
            s.flights === s.fleet ||
            s.lanes.some((l, i) => l.length && s.time - s.moved[i] < 30),
        );
      at = s.time + (mode === 'random' ? Math.ceil(rand() * 149) : options.length ? 72 : 12);
    }
    sim.tick(1 / hz);
  }
  assert.equal(s.status, 'won');
  assert.equal(s.boarded, s.total);
  assert.equal(vip, s.vip);
  assert(vip > 0);
  assert.equal(pets.size, s.total);
  assert.equal(s.queue.length + s.running.length + s.apron.length + s.lanes.flat().length, 0);
  assert.equal(new Set(log.map((e) => e[0])).size, s.fleet);
  return { flights: s.fleet, pets: s.total, seconds: s.time / HZ, log };
}
for (let level = 1; level <= 30; level++) {
  const result = play(level, 60, 'ordered');
  for (const rate of [30, 120]) assert.deepEqual(play(level, rate, 'ordered'), result);
  const alt = play(level, 60, 'reverse');
  assert.notDeepEqual(alt.log, result.log);
  for (const hz of [30, 120]) assert.deepEqual(play(level, hz, 'reverse'), alt);
  let min = Infinity,
    max = 0;
  for (let n = 0; n < 500; n++) {
    const { seconds } = play(level, [30, 60, 120][n % 3], 'random');
    min = Math.min(min, seconds);
    max = Math.max(max, seconds);
  }
  assert(min >= 15 && max <= 45);
  const { log, ...stats } = result;
  levels.push({
    level,
    ...stats,
    min,
    max,
    randomWins: 500,
    reverseFirst: alt.log[0][0],
    first: log[0][0],
    equalTimeline: true,
  });
}
const report = {
  sourceSHA256: createHash('sha256').update(readFileSync('src/core/simulation.ts')).digest('hex'),
  seed: 22030,
  strategies: ['ordered', 'reverse'],
  checks: [
    'all unique passengers seated exactly once',
    'same-color or VIP',
    'every plane took off full',
    'all three rates identical ordered and reverse timestamps',
  ],
  ratesHz: [30, 60, 120],
  solved: levels.length,
  randomRuns: 15000,
  deadlocks: 0,
  crashes: 0,
  levels,
};
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n');
console.table(levels);
