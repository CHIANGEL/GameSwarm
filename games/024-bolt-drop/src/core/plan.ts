import { GameSimulation, targets } from './simulation.ts';
import type { CoreState, Target } from './types.ts';

// Use only box colours, the next swatch, and the first layer of bolts behind
// each pane. Prefer a closing lid and releases that reveal matching colours.
export function plan(s: CoreState, ts: Target[], random: () => number = () => 0): Target {
  const value = [0, 0, 0, 0, 0];
  if (s.queue.length) value[s.queue[0]] = 3;
  for (const box of s.boxes) if (box) value[box.color] = 12 + 2 * box.count;
  const attached = s.plates.reduce((mask, p) => (p.left ? mask | (1 << p.id) : mask), 0);
  let high = -Infinity,
    best;
  for (const t of ts) {
    const p = s.plates[t.plate];
    let reward = 0;
    for (let i = p.id + 1; i < s.plates.length; i++)
      for (const under of s.plates[i].bolts)
        if (!under.removed && (under.covers & attached) === 1 << p.id)
          reward += 0.6 + (value[under.color] >= 12 ? 4 : value[under.color] / 2);
    const score = value[t.color] + ((p.left === 1 ? 2 : 0) + Math.min(7, reward) / p.left) + random() * 2;
    if (score > high) {
      best = t;
      high = score;
    }
  }
  return best!;
}

export type Fork = { pick: Target; skipped: Target; index: number; matching: boolean };

// Replay the player's choices backwards to the latest fork where a different
// visible cap leads to a verified clear. Physics can't alter this dependency graph.
export function retryTip(level: number, moves: number[]): Fork | undefined {
  for (let i = moves.length - 1; i >= 0; i--) {
    const replay = new GameSimulation(level);
    for (let j = 0; j < i; j++) replay.tap(moves[j]);
    const s = replay.state,
      ts = targets(s);
    const pick = plan(s, ts),
      skipped = ts.find((t) => t.id === moves[i])!;
    if (pick.id === skipped.id) continue;
    const matching = s.boxes.some((box) => box?.color === pick.color);
    replay.tap(pick.id);
    while (s.status === 'playing') replay.tap(plan(s, targets(s)).id);
    if (s.status === 'won') return { pick, skipped, index: i, matching };
  }
}
