// Larger out-of-sample check using the frozen build hash as a fresh seed.
// The game only needs the order of legal taps to decide which holes fill.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { GameSimulation, targets } from '../src/core/simulation.ts';
import { choose, seeded } from './strategies.mjs';
const code = readdirSync('dist/assets').find((file) => file.endsWith('.js'));
const sha256 = createHash('sha256')
  .update(readFileSync('dist/assets/' + code))
  .digest('hex');
const random = seeded(parseInt(sha256.slice(0, 8), 16));
const bands = { intro: [0, 1], peaked: [0.1, 0.35], threshold: [0.35, 0.55], breather: [0.5, 0.65] };
const rates = [];
const n = 3000;
for (let level = 1; level <= 30; level++) {
  const { waveTier } = new GameSimulation(level).state;
  let wins = 0;
  for (let k = 0; k < n; k++) {
    const game = new GameSimulation(level),
      s = game.state;
    while (s.status === 'playing') game.tap(choose(s, targets(s), false, random).id);
    wins += +(s.status === 'won');
  }
  rates.push(wins / n);
  console.log(level, waveTier, wins / n);
  const [min, max] = bands[waveTier];
  assert(wins / n >= min && wins / n <= max);
}
console.log(sha256, 'levels 2–10', rates.slice(1, 10).reduce((a, b) => a + b, 0) / 9);
