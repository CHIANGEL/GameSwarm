// Exhaustive cross-check of the Monte Carlo results, without the animation
// clock. Every legal order has exactly one settled state after each choice.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { levels, unpack, COLORS } from '../src/core/levels.ts';
import { after, priorities, nextBoarder, solve } from '../src/core/boarding.ts';

const source = 'qa_report/solver_report.json';
const data = readFileSync(source);
const sim = JSON.parse(data);
const keyOf = (b) => {
  // Within a level each column is a fixed stack. Two waiting planes with
  // the same color and remaining seats have identical future service.
  let k = '';
  for (const a of b.lanes) k += a.length;
  for (const p of b.apron) k += String.fromCharCode(64 + 8 * p.color + p.capacity - p.reserved);
  k += ':' + b.spare.join('.') + ':';
  let queue = '';
  for (const q of b.queue) queue += q.color + 1;
  return k + queue;
};
function analyze(level) {
  const root = unpack(levels[level - 1], level),
    memo = new Map();
  const track = [];
  let branches = 0,
    forks = 0,
    sizeForks = 0,
    example;
  function visit(s) {
    if (!s.queue.length) {
      assert.equal(s.apron.length, 0);
      assert(s.lanes.every((l) => !l.length));
      return [1, 1];
    }
    if (s.apron.length === 5) {
      assert(!nextBoarder(s));
      return [0, 0]; // explicit, retryable defeat
    }
    const key = keyOf(s),
      known = memo.get(key);
    if (known) return known;
    const scores = priorities(s),
      top = Math.max(...scores);
    // A non-terminal stable state must have a legal next dispatch.
    assert(top >= 0 && s.spare.every((n) => n >= 0));
    let random = 0,
      smart = 0,
      n = 0,
      m = 0;
    const alive = [],
      bad = [];
    for (let i = 0; i < 5; i++)
      if (s.lanes[i].length) {
        branches++;
        track.push(i);
        const [a, b] = visit(after(s, i));
        track.pop();
        random += a;
        n++;
        if (scores[i] === top) {
          smart += b;
          m++;
        }
        (a > 0 ? alive : bad).push(s.lanes[i][0]);
      }
    if (alive.length && bad.length) {
      forks++;
      const alt = alive.find((a) => bad.some((b) => a.color === b.color && a.capacity < b.capacity));
      if (alt) {
        sizeForks++;
        if (!example || track.length < example.prefix.length) {
          const big = bad.find((p) => p.color === alt.color && p.capacity > alt.capacity);
          const code = (p) => ({ lane: p.lane, color: COLORS[p.color], seats: p.capacity });
          example = {
            prefix: [...track],
            hats: s.queue
              .slice(0, 10)
              .map((q) => COLORS[q.color] ?? 'V')
              .join(''),
            free: 5 - s.apron.length,
            blocksEveryContinuation: code(big),
            canStillWin: code(alt),
            finishAfterSmall: solve(after(s, alt.lane)),
          };
        }
      }
    }
    const answer = [random / n, smart / m];
    memo.set(key, answer);
    return answer;
  }
  const [uniform, planner] = visit(root);
  const row = sim.levels[level - 1];
  assert(uniform > 0 && planner >= 0.85);
  if (level > 1) {
    const range = { peaked: [0.1, 0.35], threshold: [0.35, 0.55], breather: [0.5, 0.65] }[row.waveTier];
    assert(forks > 0 && sizeForks > 0);
    assert(uniform >= range[0] && uniform <= range[1]);
    if (row.waveTier === 'threshold') assert(planner >= 0.95);
  }
  return {
    level,
    waveTier: row.waveTier,
    uniform: +uniform.toFixed(7),
    planner: +planner.toFixed(7),
    decisionStates: memo.size,
    edges: branches,
    forks,
    sizeForks,
    example,
  };
}
const result = [];
for (let level = 1; level <= 30; level++) {
  const row = analyze(level);
  console.log(level, row.uniform, row.planner, row.decisionStates, row.forks, row.sizeForks);
  result.push(row);
}
const sum = (key) => result.reduce((n, r) => n + r[key], 0);
const report = {
  solverSHA256: createHash('sha256').update(data).digest('hex'),
  method:
    'Enumerate all reachable decisions after boarding settles. Weight each available column equally for uniform, highest-priority columns equally for planner. No sampling.',
  columns:
    'zero-based like the solver. Example prefix opens the same choice between a large and a small plane of one color.',
  forks:
    'Decision states with both a viable and a losing choice. A size fork can be solved with a smaller plane but not the larger one of the same color in another lane.',
  decisionStates: sum('decisionStates'),
  edges: sum('edges'),
  forks: sum('forks'),
  sizeForks: sum('sizeForks'),
  noActionNonterminal: 0,
  levels: result,
};
writeFileSync('qa_report/wave_analysis.json', JSON.stringify(report, null, 2) + '\n');
