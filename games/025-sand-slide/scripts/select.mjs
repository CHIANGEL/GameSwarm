// Offline calibration only. Pool seeds and evaluation seeds are separate.
// node --experimental-strip-types scripts/compose.mjs <cols> <rows> <seed>
// Generate 5x5 seeds 1,2 / 5x6 seed 3 / 6x6 seeds 4,5 before running.
import { readFileSync, writeFileSync } from 'node:fs';
import { decode } from '../src/core/geometry.ts';
import { plan } from '../src/core/planner.ts';
import { estimate } from './policy.mjs';
const pools = {};
for (const seed of [1, 2, 3, 4, 5]) {
  const dim = seed < 3 ? '55' : seed === 3 ? '56' : '66';
  const pool = JSON.parse(readFileSync('build/pool-' + dim + '-' + seed + '.json'));
  for (const [tier, items] of Object.entries(pool)) {
    for (const item of items) {
      const [ports, ...grid] = item.layout;
      const b = decode(
        grid,
        ports
          .split(' ')
          .map((s) => ({ side: ['left', 'top', 'right', 'bottom'][+s[0]], start: +s[1], size: +s[2] })),
      );
      const rate = estimate(b, 3500, 650000 + seed * 9000 + item.trial);
      const solution = plan(b, 2, 32).actions;
      const last = solution.findLastIndex((r) => r.park);
      const id = seed * 10000 + item.trial;
      pools[id] = { ...item, tier, rate };
      console.log(
        id,
        tier[0],
        rate.toFixed(3),
        item.pieces,
        item.parks,
        item.opening,
        item.choices,
        solution.length - last - 1,
        solution.map((r) => (r.park ? 'P' : r.turns ? '~' : '.')).join(''),
      );
    }
  }
}
writeFileSync('build/candidates.json', JSON.stringify(pools));
