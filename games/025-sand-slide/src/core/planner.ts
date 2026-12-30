import type { Board, Piece, Point, Route } from './types.ts';
import { fits, matches, pos, search } from './geometry.ts';

const directions = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];
export function key(b: Board) {
  let k = '';
  for (const p of b.pieces) k += String.fromCharCode(65 + p.id * 36 + p.y * 6 + p.x);
  return k;
}
// All legal destinations of one rigid piece. A drain is terminal; no route can
// move through a matching exit and park on its far side.
export function spaces(b: Board, p: Piece) {
  const queue: Point[] = [pos(p)],
    seen = new Set([p.x + p.y * b.cols]);
  for (const a of queue)
    for (const d of directions) {
      const x = a.x + d.x,
        y = a.y + d.y,
        k = x + y * b.cols;
      if (seen.has(k) || !fits(b, p, x, y)) continue;
      seen.add(k);
      if (!matches(b, p, { x, y })) queue.push({ x, y });
    }
  return queue.slice(1);
}
export function moved(b: Board, id: number, q: Point): Board {
  return { ...b, pieces: b.pieces.map((p) => (p.id === id ? { ...p, ...q } : p)) };
}
export function harvest(b: Board) {
  const board = { ...b, pieces: [...b.pieces] },
    actions: Route[] = [];
  // Removing a piece never takes away a legal slide. Commute all possible
  // removals ahead of the next parking action, saving the actual witness.
  for (let i = 0; i < board.pieces.length; ) {
    const r = search(board, board.pieces[i]);
    if (!r) {
      i++;
      continue;
    }
    actions.push(r);
    board.pieces.splice(i, 1);
    i = 0;
  }
  return { board, actions };
}
// Each edge costs one parking drag. Every solution costs exactly N drains
// plus its parking drags, so the first empty board has minimum drag count.
export function plan(start: Board, depthLimit = Infinity, limit = Infinity) {
  const first = harvest(start);
  const queue = [{ ...first, parks: 0 }],
    seen = new Set([key(first.board)]);
  if (!first.board.pieces.length) return queue[0];
  for (let i = 0; i < queue.length && i < limit; i++) {
    const node = queue[i];
    if (node.parks >= depthLimit) break;
    for (const p of node.board.pieces)
      for (const q of spaces(node.board, p)) {
        const next = harvest(moved(node.board, p.id, q)),
          k = key(next.board);
        if (seen.has(k)) continue;
        seen.add(k);
        const edge = search(node.board, p, q)!;
        const entry = {
          board: next.board,
          actions: [...node.actions, edge, ...next.actions],
          parks: node.parks + 1,
        };
        if (!next.board.pieces.length) return entry;
        if (entry.parks < depthLimit) queue.push(entry);
      }
  }
  return null;
}
// Interactive hints only need to uncover the next reachable exit. Restrict
// expansion on a tangled player position; the reverse trail remains available.
export function unlock(b: Board, maxNodes = 50): Route | null {
  const queue: { board: Board; first: Route | null }[] = [{ board: b, first: null }];
  const seen = new Set([key(b)]);
  for (let i = 0; i < queue.length && i < maxNodes; i++) {
    const { board, first } = queue[i];
    for (const p of board.pieces)
      for (const q of spaces(board, p)) {
        const next = moved(board, p.id, q),
          k = key(next);
        if (seen.has(k)) continue;
        seen.add(k);
        const r = first ?? search(board, p, q)!;
        if (next.pieces.some((other) => search(next, other))) return r;
        queue.push({ board: next, first: r });
      }
  }
  return null;
}
