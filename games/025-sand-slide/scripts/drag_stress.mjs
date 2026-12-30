// Adversarial coalesced, cancelled and out-of-bounds drags, followed by a legal in-place recovery.
import assert from 'node:assert/strict';
import { GameSimulation } from '../src/core/simulation.ts';
import { fits, matches, search, pos } from '../src/core/geometry.ts';
import { plan } from '../src/core/planner.ts';
import { randomStream } from './policy.mjs';
const rng = randomStream(64190);
let blocks = 0,
  parks = 0,
  cancelled = 0,
  recovered = 0,
  hints = 0,
  maxMs = 0;
const center = (p) => ({ x: p.x + p.cells[0].x + 0.5, y: p.y + p.cells[0].y + 0.5 });
const sample = (sim, r) => {
  const p = sim.state.pieces.find((p) => p.id === r.id);
  if (!p) return;
  const start = center(p);
  assert.equal(sim.begin(start), p);
  const o = pos(p);
  for (const q of r.path.slice(1)) {
    if (sim.move({ x: start.x + q.x - o.x, y: start.y + q.y - o.y })) return;
  }
  assert.equal(sim.release(), 'park');
};
for (let level = 1; level <= 30; level++) {
  const solution = plan(new GameSimulation(level).state).actions;
  for (let i = 0; i < 500; i++) {
    const sim = new GameSimulation(level);
    const s = sim.state;
    const history = [];
    for (let u = 0; u < 10 && s.pieces.length; u++) {
      const p = s.pieces[Math.floor(rng() * s.pieces.length)];
      const o = pos(p);
      sim.begin(center(p));
      for (let j = 0; j < 3 && sim.grab; j++) {
        sim.move({ x: rng() * (s.cols + 3) - 1.5, y: rng() * (s.rows + 3) - 1.5 });
        if (sim.grab) assert(fits(s, p, p.x, p.y));
      }
      if (!sim.grab) continue;
      if (rng() < 0.13) {
        sim.cancel();
        cancelled++;
        assert.deepEqual(o, pos(p));
        continue;
      }
      const act = sim.release();
      if (act === 'park') {
        history.push({ id: p.id, o });
        parks++;
      }
      if (act === 'blocked') blocks++;
      for (const q of s.pieces) assert(fits(s, q, q.x, q.y) && !matches(s, q, q));
    }
    if (s.pieces.length && i % 5 === 0) {
      const t = performance.now();
      const next = sim.choices[0];
      maxMs = Math.max(maxMs, performance.now() - t);
      assert(next?.path.length > 1);
      hints++;
      const origin = next.path[0];
      sample(sim, next);
      if (next.park) history.push({ id: next.id, o: origin });
    }
    for (const { id, o } of history.reverse()) {
      const p = s.pieces.find((p) => p.id === id);
      if (p) sample(sim, search(s, p, o));
    }
    for (const r of solution) sample(sim, r);
    assert.equal(s.pieces.length, 0);
    recovered++;
  }
}
console.log({ recovered, blocks, parks, cancelled, hints, maxMs });
