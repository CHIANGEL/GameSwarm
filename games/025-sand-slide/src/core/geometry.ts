import type { Point, Piece, Board, Gate, Route } from './types.ts';

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
export const delta = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const pos = ({ x, y }: Point) => ({ x, y });
export const vertical = (g: Gate) => g.side === 'left' || g.side === 'right';
export const vector = (g: Gate) => ({
  x: g.side === 'right' ? 1 : g.side === 'left' ? -1 : 0,
  y: g.side === 'bottom' ? 1 : g.side === 'top' ? -1 : 0,
});
export function outlet(b: Board, color: number): Point {
  const g = b.gates[color],
    u = g.start + g.size / 2;
  return {
    x: vertical(g) ? (g.side === 'left' ? -0.23 : b.cols + 0.23) : u,
    y: vertical(g) ? u : g.side === 'top' ? -0.23 : b.rows + 0.23,
  };
}
export function decode(rows: string[], gates: Gate[]): Board {
  const blocks = new Map<string, Point[]>();
  rows.forEach((s, y) =>
    [...s].forEach((ch, x) => {
      if (ch === '.') return;
      if (!blocks.has(ch)) blocks.set(ch, []);
      blocks.get(ch)!.push({ x, y });
    }),
  );
  const pieces = Array.from(blocks, ([name, parts], id) => {
    const x = Math.min(...parts.map((p) => p.x)),
      y = Math.min(...parts.map((p) => p.y));
    const cells = parts.map((p) => ({ x: p.x - x, y: p.y - y }));
    return {
      id,
      x,
      y,
      cells,
      color: (name.charCodeAt(0) - 65) % 5,
      w: Math.max(...cells.map((c) => c.x)) + 1,
      h: Math.max(...cells.map((c) => c.y)) + 1,
    };
  });
  return { cols: rows[0].length, rows: rows.length, pieces, gates };
}
// At an integer anchor a cell may touch the gate along any of its outside edges.
export function matches(b: Board, p: Piece, at: Point): boolean {
  const g = b.gates[p.color];
  return p.cells.some((c) => {
    const x = at.x + c.x,
      y = at.y + c.y,
      t = vertical(g) ? y : x;
    return (
      t >= g.start &&
      t < g.start + g.size &&
      (g.side === 'left'
        ? x === 0
        : g.side === 'right'
          ? x === b.cols - 1
          : g.side === 'top'
            ? y === 0
            : y === b.rows - 1)
    );
  });
}
export function fits(b: Board, p: Piece, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x + p.w > b.cols || y + p.h > b.rows) return false;
  for (const other of b.pieces) {
    if (
      other.id === p.id ||
      x + p.w <= other.x ||
      y + p.h <= other.y ||
      x >= other.x + other.w ||
      y >= other.y + other.h
    )
      continue;
    for (const c of p.cells)
      for (const d of other.cells)
        if (Math.abs(x + c.x - other.x - d.x) < 0.999999 && Math.abs(y + c.y - other.y - d.y) < 0.999999)
          return false;
  }
  return true;
}
// Exact breadth first search in the configuration space of a rigid polyomino.
// A solution that removes one piece never invalidates any other reachable route.
export function search(b: Board, p: Piece, goal?: Point): Route | null {
  const queue = [pos(p)],
    parent = [-1],
    seen = new Set([p.x + p.y * b.cols]);
  const dirs = [vector(b.gates[p.color]), { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];
    if (goal ? goal.x === a.x && goal.y === a.y : matches(b, p, a)) {
      const path: Point[] = [];
      for (let j = i; j >= 0; j = parent[j]) {
        const q = queue[j],
          r = path[0],
          s = path[1];
        if (s && ((q.x === r.x && r.x === s.x) || (q.y === r.y && r.y === s.y))) path.shift();
        path.unshift(q);
      }
      return { id: p.id, path, park: !!goal, turns: Math.max(0, path.length - 2) };
    }
    if (goal && matches(b, p, a)) continue;
    for (const d of dirs) {
      const x = a.x + d.x,
        y = a.y + d.y,
        k = x + y * b.cols;
      if (seen.has(k) || !fits(b, p, x, y)) continue;
      seen.add(k);
      queue.push({ x, y });
      parent.push(i);
    }
  }
  return null;
}
export function routes(b: Board) {
  return b.pieces
    .map((p) => search(b, p))
    .filter((r): r is Route => !!r)
    .sort(
      (a, c) =>
        a.turns - c.turns ||
        b.pieces.find((p) => p.id === c.id)!.cells.length - b.pieces.find((p) => p.id === a.id)!.cells.length,
    );
}
