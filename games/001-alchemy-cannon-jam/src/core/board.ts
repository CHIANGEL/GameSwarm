import type { BoardBlock, BoardGate, CoreState, DrainPath, HintMove, Position } from './types';

type Board = Pick<CoreState, 'rows' | 'cols' | 'blocks' | 'gates'>;
export interface Step extends Position {
  distance: number;
  previous?: Step;
}

/** Flood the space of anchors. The origin is a valid drain endpoint even if no step fits. */
export function reachable(board: Board, block: BoardBlock): Step[] {
  if (block.iceCount > 0 || block.draining) return [];
  const { rows, cols } = board;
  const occupied = new Uint8Array(rows * cols);
  for (const other of board.blocks) {
    if (other.id === block.id || other.draining) continue;
    for (const { dr, dc } of other.cells) occupied[(other.r + dr) * cols + other.c + dc] = 1;
  }

  const seen = new Uint8Array(rows * cols);
  const queue: Step[] = [{ r: block.r, c: block.c, distance: 0 }];
  seen[block.r * cols + block.c] = 1;

  function visit(r: number, c: number, previous: Step) {
    if (r < 0 || c < 0 || r >= rows || c >= cols || seen[r * cols + c]) return;
    seen[r * cols + c] = 1;
    for (const { dr, dc } of block.cells) {
      const y = r + dr, x = c + dc;
      if (y < 0 || y >= rows || x < 0 || x >= cols || occupied[y * cols + x]) return;
    }
    queue.push({ r, c, previous, distance: previous.distance + 1 });
  }

  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (block.axisLock !== 'horizontal') {
      visit(p.r - 1, p.c, p);
      visit(p.r + 1, p.c, p);
    }
    if (block.axisLock !== 'vertical') {
      visit(p.r, p.c - 1, p);
      visit(p.r, p.c + 1, p);
    }
  }
  return queue;
}

export function matchingGate(board: Board, block: BoardBlock, r: number, c: number, gateId?: string): BoardGate | null {
  let minR = Infinity, minC = Infinity, maxR = -Infinity, maxC = -Infinity;
  for (const { dr, dc } of block.cells) {
    minR = Math.min(minR, r + dr);
    maxR = Math.max(maxR, r + dr);
    minC = Math.min(minC, c + dc);
    maxC = Math.max(maxC, c + dc);
  }
  if (minR < 0 || minC < 0 || maxR >= board.rows || maxC >= board.cols) return null;
  for (const gate of board.gates) {
    if (gate.locked || gate.color !== block.color || (gateId !== undefined && gate.id !== gateId)) continue;
    const { side, start, span } = gate;
    if (side === 'top' || side === 'bottom') {
      if ((side === 'top' ? minR === 0 : maxR === board.rows - 1)
        && minC >= start && maxC < start + span) return gate;
    } else if ((side === 'left' ? minC === 0 : maxC === board.cols - 1)
      && minR >= start && maxR < start + span) return gate;
  }
  return null;
}

function pathTo(step: Step): Position[] {
  const path: Position[] = [];
  for (let p: Step | undefined = step; p; p = p.previous) path.push({ r: p.r, c: p.c });
  return path.reverse();
}

export function findSlidePath(board: Readonly<CoreState>, block: BoardBlock, targetR: number, targetC: number): Position[] | null {
  const step = reachable(board, block).find(p => p.r === targetR && p.c === targetC);
  return step ? pathTo(step) : null;
}

export function drainPath(board: Board, block: BoardBlock, gateId?: string): DrainPath | null {
  for (const step of reachable(board, block)) {
    const gate = matchingGate(board, block, step.r, step.c, gateId);
    if (gate) return { gateId: gate.id, targetR: step.r, targetC: step.c, path: pathTo(step) };
  }
  return null;
}

/** Rank short nudges by the new exits they expose, then by room for neighboring pieces. */
export function smartSlide(state: CoreState, block: BoardBlock): Position | null {
  const open = new Set(drainChoices(state).map(d => d.blockId));
  let best = -Infinity, target: Position | null = null;
  for (const step of reachable(state, block)) {
    if (step.distance < 1 || step.distance > 2) continue;
    const moved = { ...block, r: step.r, c: step.c };
    const board = { ...state, blocks: state.blocks.map(b => b === block ? moved : b) };
    let score = -step.distance;
    for (const other of board.blocks) {
      if (other === moved || open.has(other.id)) continue;
      const space = reachable(board, other);
      score += space.length / (state.rows * state.cols);
      if (space.some(p => matchingGate(board, other, p.r, p.c))) {
        score += state.exposedColorCounts[other.color] ? 20 : 10;
      }
    }
    if (score > best) {
      best = score;
      target = { r: step.r, c: step.c };
    }
  }
  return target;
}

/** Pack the at-most 8×8 board into two 32-bit halves, four rows each.
 * A bit can mean an occupied cell or a legal top-left anchor. Precompute
 * dimensions and gate anchors once, then reuse them across spawn candidates. */
class Route {
  lo = 0;
  hi = 0;
  anchor = 0;
  boundsLo = 0;
  boundsHi = 0;
  exitLo = 0;
  exitHi = 0;
  lockedLo = 0;
  lockedHi = 0;
  validLo = 0;
  validHi = 0;
  target = 0;
  distance = 0;

  constructor(board: Board, readonly block: BoardBlock) {
    const { rows, cols } = board;
    let h = 1, w = 1;
    for (const { dr, dc } of block.cells) {
      h = Math.max(h, dr + 1);
      w = Math.max(w, dc + 1);
    }
    const width = cols - w + 1, height = rows - h + 1;
    if (width < 1 || height < 1) return;
    const columns = ((1 << width) - 1) * 0x01010101;
    this.boundsLo = columns & (-1 >>> (8 * Math.max(4 - height, 0)));
    this.boundsHi = height <= 4 ? 0 : columns & (-1 >>> (8 * (8 - height)));
    for (const g of board.gates) {
      if (g.color !== block.color) continue;
      const across = g.side === 'top' || g.side === 'bottom';
      const r = across ? (g.side === 'top' ? 0 : rows - h) : g.start;
      const c = across ? g.start : (g.side === 'left' ? 0 : cols - w);
      const room = g.span - (across ? w : h);
      let k = r * 8 + c;
      for (let j = 0; j <= room; j++, k += across ? 1 : 8) {
        if (k < 32) {
          if (g.locked) this.lockedLo |= 1 << k;
          else this.exitLo |= 1 << k;
        } else if (g.locked) this.lockedHi |= 1 << k;
        else this.exitHi |= 1 << k;
      }
    }
    this.place(block.r * 8 + block.c);
  }

  place(anchor: number) {
    this.anchor = anchor;
    this.lo = this.hi = 0;
    for (const { dr, dc } of this.block.cells) {
      const k = anchor + dr * 8 + dc;
      if (k < 32) this.lo |= 1 << k;
      else this.hi |= 1 << k;
    }
  }

  /** Shift every obstacle back by each cell offset. The union forbids
   * every colliding anchor, regardless of the polyomino's concavities. */
  fit(lo: number, hi: number) {
    let a = this.boundsLo, b = this.boundsHi;
    for (const { dr, dc } of this.block.cells) {
      const d = dr * 8 + dc;
      if (d >= 32) a &= ~(hi >>> d);
      else {
        a &= ~((lo >>> d) | (d ? hi << (32 - d) : 0));
        b &= ~(hi >>> d);
      }
    }
    this.validLo = a;
    this.validHi = b;
  }

  /** Parallel BFS over anchors. A one-bit horizontal shift must not carry
   * into the next row. Vertical shifts cross the boundary after row four. */
  reaches(lo: number, hi: number, unlocked: boolean) {
    this.fit(lo ^ this.lo, hi ^ this.hi);
    const goalA = this.validLo & (unlocked ? this.exitLo | this.lockedLo : this.exitLo);
    const goalB = this.validHi & (unlocked ? this.exitHi | this.lockedHi : this.exitHi);
    if (!(goalA | goalB)) return false;
    const vertical = this.block.axisLock !== 'horizontal';
    const horizontal = this.block.axisLock !== 'vertical';
    let a = this.anchor < 32 ? 1 << this.anchor : 0;
    let b = this.anchor < 32 ? 0 : 1 << this.anchor;
    for (let d = 0; ; d++) {
      const x = a & goalA, y = b & goalB;
      if (x | y) {
        this.distance = d;
        // A tie requires the path-producing BFS's directional order.
        const multiple = (x && y) || (x & (x - 1)) || (y & (y - 1));
        this.target = multiple ? -1 : x ? 31 - Math.clz32(x) : 63 - Math.clz32(y);
        return true;
      }
      let nextA = a, nextB = b;
      if (horizontal) {
        nextA |= ((a & 0x7f7f7f7f) << 1) | ((a >>> 1) & 0x7f7f7f7f);
        nextB |= ((b & 0x7f7f7f7f) << 1) | ((b >>> 1) & 0x7f7f7f7f);
      }
      if (vertical) {
        nextA |= (a << 8) | (a >>> 8) | (b << 24);
        nextB |= (b << 8) | (b >>> 8) | (a >>> 24);
      }
      nextA &= this.validLo;
      nextB &= this.validHi;
      if (nextA === a && nextB === b) return false;
      a = nextA;
      b = nextB;
    }
  }
}

function prepare(board: Board) {
  if (board.rows > 8 || board.cols > 8) throw new RangeError('Board exceeds 8×8');
  const routes = [];
  let lo = 0, hi = 0;
  for (const block of board.blocks) {
    const p = new Route(board, block);
    routes.push(p);
    if (!block.draining) { lo |= p.lo; hi |= p.hi; }
  }
  return { routes, lo, hi };
}

function openRoutes(board: Board) {
  const { routes, lo, hi } = prepare(board);
  return routes.filter(p => !p.block.draining && !p.block.iceCount && p.reaches(lo, hi, false));
}

export function drains(board: Board) {
  return openRoutes(board).map(({ block }) => ({ blockId: block.id, ...drainPath(board, block)! }));
}

/** Same endpoints as drains(), skipping waypoint allocation in rollouts. */
export function drainChoices(board: Board) {
  const result: (HintMove & { distance: number })[] = [];
  for (const p of openRoutes(board)) {
    const block = p.block;
    const targetR = p.target >>> 3, targetC = p.target & 7;
    const end = p.target < 0 ? drainPath(board, block)!
      : { targetR, targetC, gateId: matchingGate(board, block, targetR, targetC)!.id };
    result.push({
      blockId: block.id, gateId: end.gateId, distance: p.distance,
      targetR: end.targetR, targetC: end.targetC,
    });
  }
  return result;
}

/** Greedy removal is exact: every drain only widens paths, melts ice or
 * opens gates. Check the WHOLE placement without copying or mutating it. */
function clearable(routes: Route[], lo: number, hi: number) {
  let unlocked = false, removed = 0, previous = -1;
  while (removed < routes.length && removed > previous) {
    previous = removed;
    for (const p of routes) {
      if (!((p.lo & lo) | (p.hi & hi)) || p.block.draining || p.block.iceCount > removed) continue;
      if (!p.reaches(lo, hi, unlocked)) continue;
      lo ^= p.lo;
      hi ^= p.hi;
      if (p.block.hasKey) unlocked = true;
      removed++;
    }
  }
  return removed === routes.length;
}

export function canDrainBoard(board: Board): boolean {
  const { routes, lo, hi } = prepare(board);
  return clearable(routes, lo, hi);
}

/** Stable ties use row-major order. An unsafe fit cannot skip a safe one
 * for the same preview piece, even if the latter scores much lower. */
export function nextSpawn(s: CoreState, exit: BoardGate) {
  const { rows, cols, spawnQueue } = s;
  const { routes, lo, hi } = prepare(s);
  const occupied = (k: number) => ((k < 32 ? lo : hi) >>> k) & 1;
  for (let i = 0; i < Math.min(spawnQueue.length, 3); i++) {
    const block = { ...spawnQueue[i], r: 0, c: 0 };
    const p = new Route(s, block);
    p.fit(lo, hi);
    const options = [];
    for (let half = 0; half < 2; half++) {
      // Visit the least significant remaining bit first (row-major order).
      for (let mask = half ? p.validHi : p.validLo; mask; mask &= mask - 1) {
        const anchor = half * 32 + 31 - Math.clz32(mask & -mask);
        let score = 0;
        for (const { dr, dc } of block.cells) {
          const y = (anchor >>> 3) + dr, x = (anchor & 7) + dc, k = y * 8 + x;
          const distance = exit.side === 'top' ? y : exit.side === 'bottom' ? rows - 1 - y
            : exit.side === 'left' ? x : cols - 1 - x;
          score += distance + (x ? occupied(k - 1) : 1) + (x < cols - 1 ? occupied(k + 1) : 1)
            + (y ? occupied(k - 8) : 1) + (y < rows - 1 ? occupied(k + 8) : 1);
        }
        options.push({ anchor, score });
      }
    }
    options.sort((a, b) => b.score - a.score);
    routes.push(p);
    // Prefer two or more immediate routes over a forced sequence. Retain the
    // best single-exit placement if the interlock leaves no such choice.
    let fallback = -1;
    for (const { anchor } of options) {
      p.place(anchor);
      const a = lo | p.lo, b = hi | p.hi;
      let open = 0;
      for (const route of routes) {
        if (!route.block.iceCount && route.reaches(a, b, false) && ++open === 2) break;
      }
      if (!open || (open === 1 && fallback >= 0) || !clearable(routes, a, b)) continue;
      fallback = anchor;
      if (open > 1) break;
    }
    if (fallback >= 0) {
      block.r = fallback >>> 3;
      block.c = fallback & 7;
      return { index: i, block };
    }
    routes.pop();
  }
  return null;
}
