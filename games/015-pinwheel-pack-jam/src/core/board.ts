import type { Board, Change, Move, Order, Outcome } from './types';

export const names = ['Star', 'Pinwheel', 'Duck', 'Bell', 'Heart', 'Flower'];
export const maxLevels = 20;
export const neighbors = Array.from({ length: 9 }, (_, i) =>
  [i - 3, i - 1, i + 1, i + 3].filter(
    (j) => j >= 0 && j < 9 && (Math.abs(j - i) === 3 || Math.floor(i / 3) === Math.floor(j / 3)),
  ),
);
export const triple = (k: number) => [k, k, k];
export const copies = (xs: Order, k: number) => xs.filter((v) => v === k).length;
export const glass = (level: number) => (level - 2) % (level <= 12 ? 5 : 6);
export const glassFirst = (level: number) => [9, 10, 12, 14, 16, 18, 19, 20].includes(level);

// Each layout rotates both its color palette and the packing table. Mixed orders
// have a fixed supply, so the exact search need only consider one permutation.
const goals = [3, 3, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 8, 10, 11, 13];
const limits = [0, 0, 0, 0, 5, 6, 5, 5, 5, 7, 7, 6, 6, 6, 7, 7, 9, 11, 11, 12];
export function levelBoard(level: number): Board {
  const n = level <= 3 ? 3 : level <= 7 ? 4 : level <= 12 ? 5 : 6;
  const cells: Order[] = Array.from({ length: 9 }, () => []);
  const locks: number[] = [],
    hidden: number[] = [];
  const color = (k: number) => (k + (level === 1 ? 0 : level - 2)) % n;
  function pos(i: number) {
    for (let t = 0; t < (level - 1) % 4; t++) i = (i % 3) * 3 + 2 - Math.floor(i / 3);
    return i;
  }
  function fill(i: number, k: number, count = 3) {
    cells[pos(i)] = Array(count).fill(color(k));
  }
  fill(3, 0);
  if (level === 1 || level >= 5) {
    fill(1, 1, 4);
    fill(5, 2, 5);
    if (level >= 6) fill(7, 3);
    if (level >= 7) locks.push(pos(2));
    if (level >= 11) fill(6, 4);
    if (level >= 13) locks.push(pos(8));
    if (level >= 15) {
      fill(0, 5);
      hidden.push(pos(0));
      // Keep two playable spaces on a new table.
      locks.pop();
    }
    if ([8, 11, 14, 17, 20].includes(level)) {
      // Off-center pair: the corner and the edge share a neighbor.
      [cells[pos(3)], cells[pos(7)]] = [cells[pos(7)], cells[pos(3)]];
      [cells[pos(5)], cells[pos(3)]] = [cells[pos(3)], cells[pos(5)]];
    }
  } else {
    fill(1, 1);
    fill(8, 2);
    if (level >= 3) fill(6, level === 3 ? 1 : 3);
  }
  // A second layer is part of the finite inventory. Shipping all six initial
  // orders exposes a different spatial puzzle instead of an empty table.
  const reserve: Order[] = Array.from({ length: 9 }, () => []);
  if (level === 18) {
    // The only exposed starter opens the next lid in a clockwise relay.
    for (const [i, k] of [
      [0, 1],
      [1, 4],
      [2, 0],
      [5, 3],
    ])
      reserve[i] = triple(k);
  } else if (level === 19) {
    reserve[1] = Array(4).fill(2);
    reserve[3] = Array(5).fill(4);
    for (const [i, k] of [
      [5, 0],
      [6, 3],
      [7, 1],
    ])
      reserve[i] = triple(k);
  } else if (level === 20) {
    // A single center delivery can ship three near-full trays at once.
    for (const [i, k] of [
      [1, 1],
      [3, 3],
      [5, 5],
    ])
      reserve[i] = Array(5).fill(k);
    for (const [i, k] of [
      [0, 0],
      [2, 4],
      [6, 2],
      [8, 0],
    ])
      reserve[i] = triple(k);
  }
  const stock = Array(n).fill(n === 3 ? 18 : 12);
  if (level === 19) for (const k of [2, 4]) stock[k] += 6;
  if (level === 20) for (const k of [0, 1, 3, 5]) stock[k] += 6;
  for (const k of [...cells.flat(), ...reserve.flat()]) stock[k]--;
  return {
    level,
    cells,
    locks,
    hidden,
    stock,
    reserve,
    wave: 1,
    goal: goals[level - 1],
    packed: 0,
    moves: 0,
    limit: limits[level - 1],
    priority: level >= 13 ? color(1) : -1,
    status: 'playing',
  };
}

export function order(b: Board): Order | null {
  if (b.level === 1 && b.moves === 1) return [1, 1, 2];
  if (b.level < 5) return null;
  if (b.waveStart === b.moves) {
    if (b.level === 19) return [2, 2, 4];
    if (b.level === 20) return [1, 3, 5];
  }
  const first = glassFirst(b.level);
  if (first && !b.moves) return triple(glass(b.level));
  if (b.moves === Number(first)) {
    const a = (b.level - 1) % b.stock.length;
    return [a, a, (a + 1) % b.stock.length];
  }
  return null;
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
  return need ? [need] : b.stock.flatMap((n, k) => (n >= 3 ? [triple(k)] : []));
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
  next.cells[cell] = hand.slice();
  const events: Change[] = [];
  resolve(next, cell, events);
  if (b.level >= 18 && b.wave === 1 && next.packed >= 6 && next.cells.every((a) => !a.length)) {
    next.cells = b.reserve.map((a) => a.slice());
    next.reserve = [];
    next.wave = 2;
    next.waveStart = next.moves;
    next.locks = b.level === 19 ? [0] : [];
    next.hidden = b.level === 18 ? [1, 2, 5] : b.level === 19 ? [6] : [0, 2, 6, 8];
    events.push({ type: 'refill' });
  }
  if (next.packed >= next.goal) next.status = 'won';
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
  return outcomes(b, picked).sort((a, b) => value(b) - value(a))[0];
}
