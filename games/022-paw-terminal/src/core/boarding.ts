import type { Plane, Pet } from './types.ts';
import { levels, unpack } from './levels.ts';

export const WINDOW = 10;
type Board = ReturnType<typeof unpack>;

// Oldest matching plane boards first. All seats booked by earlier flights
// stay booked, including while their passengers are still in the air.
export function nextBoarder(s: Board, dockedBy = Infinity) {
  const limit = s.level === 1 ? s.queue.length : Math.min(WINDOW, s.queue.length);
  for (const p of s.apron) {
    if (p.sent > dockedBy) break;
    if (p.reserved === p.capacity) continue;
    for (let i = 0; i < limit; i++) {
      const color = s.queue[i].color;
      if (color === p.color) return { p, i, exchange: -1 };
      if (color !== -1) continue;
      if (s.spare[p.color] > 0) return { p, i, exchange: -1 };
      // Swap only an unseen ticket. If every remaining passenger of this
      // color is already visible, board them first to avoid changing hats.
      for (let j = s.queue.length - 1; j >= WINDOW; j--)
        if (s.queue[j].color === p.color) return { p, i, exchange: j };
    }
  }
}
export function reserve(s: Board, match: { p: Plane; i: number; exchange: number }): Pet {
  const { p, i, exchange } = match;
  if (exchange >= 0) {
    const donor = s.spare.findIndex((n) => n > 0);
    s.queue[exchange] = { ...s.queue[exchange], color: donor };
    s.spare[donor]--;
  } else if (s.queue[i].color === -1) s.spare[p.color]--;
  p.reserved++;
  return s.queue.splice(i, 1)[0];
}

// Resolve a dispatch to the next stable board. Taxi times preserve dispatch
// order, so animation can be skipped without changing any passenger choice.
export function after(board: Board, lane: number): Board {
  const s = {
    ...board,
    lanes: board.lanes.slice(),
    queue: board.queue.slice(),
    spare: board.spare.slice(),
    apron: board.apron.map((p) => ({ ...p })),
  };
  const [p, ...rest] = s.lanes[lane];
  s.lanes[lane] = rest;
  s.apron.push({ ...p });
  for (;;) {
    const match = nextBoarder(s);
    if (!match) return s;
    reserve(s, match);
    if (match.p.reserved === match.p.capacity) s.apron.splice(s.apron.indexOf(match.p), 1);
  }
}

// Use only what a player can see: ten hats, capacities, three rows of
// the apron. Prefer full loads, then partials, then a short unlock.
export function priorities(s: Board) {
  const hats = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < Math.min(WINDOW, s.queue.length); i++) hats[s.queue[i].color + 1]++;
  const rank = (p: Plane) => {
    const n = hats[0] + hats[p.color + 1];
    return n >= p.capacity ? 20 + Math.min(3, n - p.capacity) : n;
  };
  return s.lanes.map((row) => {
    if (!row.length) return -1;
    const front = rank(row[0]);
    if (front) return 100 + front;
    if (row[1] && rank(row[1])) return 50 + rank(row[1]);
    if (row[2] && rank(row[2])) return rank(row[2]);
    return 0;
  });
}

export function solve(board: Board, budget = Infinity): number[] | null {
  const search = (s: Board): number[] | null => {
    if (!s.queue.length) return [];
    if (s.apron.length >= 5 || --budget < 0) return null;
    const scores = priorities(s);
    for (const i of [0, 1, 2, 3, 4].sort((a, b) => scores[b] - scores[a])) {
      if (scores[i] < 0) break;
      const tail = search(after(s, i));
      if (tail) return [i, ...tail];
    }
    return null;
  };
  return search(board);
}

export interface Review {
  pick: number;
  hats: number;
  before: Plane;
  instead: Plane;
  unlock?: Plane;
  prefix: number[];
}

// Find a concrete winning alternative, preferably just before the mistake.
// Cap late-prefix searches to keep a pathological jam off the render thread.
// Every starting board has an independently verified complete route.
export function review(level: number, history: number[]): Review {
  const boards = [unpack(levels[level - 1], level)];
  for (const i of history) boards.push(after(boards[boards.length - 1], i));
  for (let j = history.length - 1; j >= 0; j--) {
    const b = boards[j],
      route = solve(b, j ? 128 : Infinity);
    if (!route) continue;
    const k = route.findIndex((lane, n) => lane !== history[j + n]);
    if (k < 0) continue;
    const step = j + k,
      from = boards[step],
      row = from.lanes[route[k]];
    const hats = from.queue.slice(0, WINDOW).filter((t) => t.color === row[0].color).length;
    return {
      pick: step + 1,
      hats,
      before: from.lanes[history[step]][0],
      instead: row[0],
      unlock: route[k + 1] === route[k] ? row[1] : undefined,
      prefix: history.slice(0, step),
    };
  }
  throw Error('No viable starting route');
}
