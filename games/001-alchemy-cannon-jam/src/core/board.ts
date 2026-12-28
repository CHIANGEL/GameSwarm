import type { BoardBlock, BoardGate, CoreState, DrainPath, Position } from './types';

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

export function drains(board: Board) {
  const result = [];
  for (const block of board.blocks) {
    const path = drainPath(board, block);
    if (path) result.push({ blockId: block.id, ...path });
  }
  return result;
}

/** Rank short nudges by the new exits they expose, then by room for neighboring pieces. */
export function smartSlide(state: CoreState, block: BoardBlock): Position | null {
  const open = new Set(drains(state).map(d => d.blockId));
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

/** Removing a piece can only widen the other paths, melt ice or unlock a gate.
 * So if any drain order clears this placement without nudges, greedy removal
 * also does. Check the whole board to avoid filling the last escape two moves
 * down the line. Temporary rail occupancy is independent of this geometry. */
export function canDrainBoard(board: Board): boolean {
  const blocks = board.blocks.slice();
  const test = { ...board, blocks };
  let removed = 0;
  while (blocks.length) {
    const index = blocks.findIndex(b => {
      if (b.iceCount > removed) return false;
      const active = b.iceCount ? { ...b, iceCount: 0 } : b;
      return reachable(test, active).some(p => matchingGate(test, active, p.r, p.c));
    });
    if (index < 0) return false;
    if (blocks[index].hasKey) test.gates = test.gates.map(g => ({ ...g, locked: false }));
    blocks.splice(index, 1);
    removed++;
  }
  return true;
}

/** Stable ties use row-major order. An unsafe fit cannot skip a safe one
 * for the same preview piece, even if the latter scores much lower. */
export function nextSpawn(s: CoreState, exit: BoardGate) {
  const { rows, cols, blocks, spawnQueue } = s;
  const stride = cols + 2;
  const occupied = new Uint8Array((rows + 2) * stride).fill(1);
  for (let r = 1; r <= rows; r++) occupied.fill(0, r * stride + 1, r * stride + 1 + cols);
  for (const b of blocks) {
    for (const { dr, dc } of b.cells) occupied[(b.r + dr + 1) * stride + b.c + dc + 1] = 1;
  }
  for (let i = 0; i < Math.min(spawnQueue.length, 3); i++) {
    const piece = spawnQueue[i];
    const height = 1 + Math.max(...piece.cells.map(p => p.dr));
    const width = 1 + Math.max(...piece.cells.map(p => p.dc));
    const options = [];
    for (let r = 0; r <= rows - height; r++) {
      anchor: for (let c = 0; c <= cols - width; c++) {
        let score = 0;
        for (const { dr, dc } of piece.cells) {
          const y = r + dr, x = c + dc, k = (y + 1) * stride + x + 1;
          if (occupied[k]) continue anchor;
          const distance = exit.side === 'top' ? y : exit.side === 'bottom' ? rows - 1 - y
            : exit.side === 'left' ? x : cols - 1 - x;
          score += distance + occupied[k - 1] + occupied[k + 1] + occupied[k - stride] + occupied[k + stride];
        }
        options.push({ r, c, score });
      }
    }
    options.sort((a, b) => b.score - a.score);
    for (const { r, c } of options) {
      const block = { ...piece, r, c };
      if (canDrainBoard({ ...s, blocks: [...blocks, block] })) return { index: i, block };
    }
  }
  return null;
}
