import { fits, matches, outlet, pos } from '../src/core/geometry.ts';
import { harvest, key, moved } from '../src/core/planner.ts';
export const patience = 7;
export function randomStream(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
}
// A myopic policy. Always take a reachable drain, otherwise pick a legal
// straight slide biased toward its own outlet. Never inspect the next board.
export function slides(b) {
  const moves = [];
  for (const p of b.pieces) {
    const g = outlet(b, p.color);
    const dist = (x, y) => Math.abs(x + p.w / 2 - g.x) + Math.abs(y + p.h / 2 - g.y);
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      let x = p.x + dx,
        y = p.y + dy;
      while (fits(b, p, x, y)) {
        if (matches(b, p, { x, y })) break;
        moves.push({
          id: p.id,
          path: [pos(p), { x, y }],
          turns: 0,
          weight: dist(x, y) < dist(p.x, p.y) ? 3 : 1,
        });
        x += dx;
        y += dy;
      }
    }
  }
  return moves;
}
export function choose(actions, rng) {
  let n = rng() * actions.reduce((s, r) => s + r.weight, 0);
  for (const r of actions) if ((n -= r.weight) < 0) return r;
  return actions.at(-1);
}
export function estimate(b, n, seed) {
  const rnd = randomStream(seed),
    cache = new Map();
  function state(board) {
    const k = key(board);
    let entry = cache.get(k);
    if (entry) return entry;
    const h = harvest(board);
    entry = { ...h, choices: slides(h.board) };
    cache.set(k, entry);
    return entry;
  }
  let wins = 0;
  for (let j = 0; j < n; j++) {
    let a = state(b),
      stuck = 0;
    while (a.board.pieces.length && stuck < patience) {
      const r = choose(a.choices, rnd);
      if (!r) break;
      a = state(moved(a.board, r.id, r.path[1]));
      stuck = a.actions.length ? 0 : stuck + 1;
    }
    if (!a.board.pieces.length) wins++;
  }
  return wins / n;
}
