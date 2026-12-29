import { levels } from './levels';
import type { Board, Change, Move, Order, Outcome } from './types';

export const names = ['Star', 'Pinwheel', 'Duck', 'Bell', 'Heart', 'Flower'];
export { maxLevels } from './levels';
export const neighbors = Array.from({ length: 9 }, (_, i) =>
  [i - 3, i - 1, i + 1, i + 3].filter(
    (j) => j >= 0 && j < 9 && (Math.abs(j - i) === 3 || Math.floor(i / 3) === Math.floor(j / 3)),
  ),
);
export const triple = (k: number) => [k, k, k];
export const copies = (xs: Order, k: number) => xs.filter((v) => v === k).length;
export function wave(b: Board) {
  return levels[b.level - 1].waves[b.wave - 1];
}
export const glassFirst = (b: Board) => b.moves === b.waveStart && wave(b).glass >= 0;

export function levelBoard(level: number): Board {
  const { waves, goal, limit } = levels[level - 1];
  const { cells, locks, hidden } = waves[0];
  const stock: number[] = Array(level <= 2 ? 3 : 6).fill(level <= 2 ? 12 : 6);
  // Every tray owns exactly the toys it needs to ship. Additional complete
  // sets keep the pile playable even if a player picks the wrong color.
  for (const w of waves) {
    for (const a of w.cells) if (a.length) stock[a[0]] += 6 - a.length;
  }
  return {
    level,
    cells,
    locks,
    hidden,
    stock,
    waves: waves.length,
    wave: 1,
    waveStart: 0,
    goal,
    packed: 0,
    moves: 0,
    limit,
    priority: level >= 11 ? (level + 1) % 6 : -1,
    status: 'playing',
  };
}

export function order(b: Board, ahead = 0): Order | null {
  return wave(b).orders[b.moves - b.waveStart + ahead] ?? null;
}

export function allowed(b: Board, picked: Order, k: number) {
  if (b.status !== 'playing' || picked.length >= 3 || b.stock[k] <= copies(picked, k)) return false;
  const need = order(b);
  if (need) return copies(need, k) > copies(picked, k);
  return picked.length ? picked[0] === k : b.stock[k] >= 3;
}
export function open(b: Board, i: number) {
  return i >= 0 && i < 9 && !b.cells[i].length && !b.locks.includes(i);
}
export function choices(b: Board) {
  const need = order(b);
  return need
    ? need.every((k) => copies(need, k) <= b.stock[k])
      ? [need]
      : []
    : b.stock.flatMap((n, k) => (n >= 3 ? [triple(k)] : []));
}
export function transfer(cells: Order[], e: Extract<Change, { type: 'fly' }>) {
  for (let n = 0; n < e.count; n++) {
    cells[e.from].splice(cells[e.from].indexOf(e.kind), 1);
    cells[e.to].push(e.kind);
  }
}

// Every pour strictly increases the sum of squared per-color slot counts.
// Only shipping decreases it, and shipping permanently removes six pieces.
function resolve(b: Board, placed: number, events: Change[]) {
  for (;;) {
    let poured = false;
    for (let i = 0; i < 9 && !poured; i++) {
      const a = b.cells[i];
      if (!a.length || b.hidden.includes(i)) continue;
      for (const j of neighbors[i]) {
        const d = b.cells[j];
        if (!d.length || d.length === 6 || b.hidden.includes(j)) continue;
        const k = a.find((k) => {
          const m = copies(a, k),
            n = copies(d, k);
          return n > m || (n === m && (i === placed || (j !== placed && i > j)));
        });
        if (k == null) continue;
        const pour = {
          type: 'fly' as const,
          from: i,
          to: j,
          kind: k,
          count: Math.min(6 - d.length, copies(a, k)),
        };
        transfer(b.cells, pour);
        events.push(pour);
        if (d.length === 6 && d.every((v) => v === k)) {
          b.cells[j] = [];
          b.packed++;
          events.push({ type: 'pack', cell: j, kind: k, bonus: k === b.priority });
          if (b.priority === k) b.priority = (b.priority + 1) % b.stock.length;
          for (const id of neighbors[j]) {
            for (const barrier of [b.hidden, b.locks]) {
              const p = barrier.indexOf(id);
              if (p >= 0) {
                barrier.splice(p, 1);
                events.push({ type: 'unlock', cell: id });
              }
            }
          }
        }
        poured = true;
        break;
      }
    }
    if (!poured) return;
  }
}

// The same transition is used for the drag preview, actual release and solver.
export function play(b: Board, move: Move): Outcome | null {
  const { hand, cell } = move;
  if (!open(b, cell) || hand.length !== 3 || !hand.every((k, i) => allowed(b, hand.slice(0, i), k)))
    return null;
  const next: Board = {
    ...b,
    moves: b.moves + 1,
    cells: b.cells.map((a) => a.slice()),
    stock: b.stock.slice(),
    locks: b.locks.slice(),
    hidden: b.hidden.slice(),
  };
  for (const k of hand) next.stock[k]--;
  next.cells[cell] = (order(b) ?? hand).slice();
  const events: Change[] = [];
  resolve(next, cell, events);
  if (b.wave < b.waves && next.cells.every((a) => !a.length)) {
    next.wave++;
    next.waveStart = next.moves;
    const { cells, locks, hidden } = wave(next);
    Object.assign(next, { cells, locks, hidden });
    events.push({ type: 'refill' });
  }
  if (next.wave === next.waves && next.packed >= next.goal) next.status = 'won';
  else if (
    (next.limit && next.moves >= next.limit) ||
    !next.cells.some((_, i) => open(next, i)) ||
    !choices(next).length
  )
    next.status = 'lost';
  return { next, events, move };
}
export function outcomes(b: Board, picked: Order = []): Outcome[] {
  const result: Outcome[] = [];
  if (b.status !== 'playing') return result;
  for (const hand of choices(b)) {
    if (picked.some((k) => copies(picked, k) > copies(hand, k))) continue;
    for (let cell = 0; cell < 9; cell++) {
      const action = play(b, { cell, hand });
      if (action) result.push(action);
    }
  }
  return result;
}

export function value(result: Outcome) {
  const { next: b, move } = result;
  const free = b.cells.filter((_, i) => open(b, i)).length;
  return b.status === 'lost'
    ? -1000
    : b.packed * 100 +
        free * 4 +
        neighbors[move.cell].filter((i) => open(b, i)).length +
        result.events.filter((e) => e.type === 'pack' && e.bonus).length * 2 +
        (move.cell === 4 ? 1 : 0);
}
export function best(b: Board, picked: Order = []) {
  return route(b, picked) ?? outcomes(b, picked).sort((a, b) => value(b) - value(a))[0];
}

// Look for an uninterrupted packing route on this table only. A shipment
// frees space, so the recursion stops in at most nine turns. A new wave is
// independent. This same bounded search can offer help after a long pause.
export function route(b: Board, picked: Order = []): Outcome | undefined {
  const options = outcomes(b, picked)
    .filter(
      (a) =>
        a.next.status !== 'lost' &&
        a.next.packed > b.packed &&
        (a.next.wave !== b.wave || !a.next.cells[a.move.cell].length),
    )
    .sort((x, y) => value(y) - value(x));
  return options.find((a) => a.next.status === 'won' || a.next.wave > b.wave || route(a.next));
}
