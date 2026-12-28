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
