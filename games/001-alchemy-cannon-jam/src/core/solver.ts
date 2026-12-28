import { canDrainBoard, drains, matchingGate, reachable } from './board';
import { Engine, slotForColor } from './rules';
import { getLevel } from './levels';
import type { AlchemyColor, CoreState, HintMove, LevelDef } from './types';

interface Choice extends HintMove { distance: number }

function exits(state: CoreState): Choice[] {
  return drains(state).map(({ path, ...move }) => ({ ...move, distance: path.length - 1 }));
}

// IDs encode the remaining set. Position, frost and lock state determine all legal paths.
function boardKey(s: CoreState): string {
  let key = '';
  for (const b of s.blocks) key += b.id + ',' + b.r + ',' + b.c + ',' + b.iceCount + '|';
  key += '/' + s.spawnQueue.map(b => b.id).join(',') + '/';
  for (const g of s.gates) key += g.locked ? '1' : '0';
  return key;
}

function searchKey(engine: Engine): string {
  const s = engine.state;
  let key = boardKey(s) + '/';
  for (const cannon of s.cannons) {
    key += cannon ? cannon.color + cannon.ammo + ':' + cannon.fireCooldown + '/' : '-';
  }
  for (const voxel of s.golemVoxels) key += voxel.alive ? '1' : '0';
  return key + '/' + engine.exposureOrderKey();
}

function slides(s: CoreState): Choice[] {
  const choices: Choice[] = [];
  for (const b of s.blocks) {
    for (const p of reachable(s, b)) {
      if (!p.distance || matchingGate(s, b, p.r, p.c)) continue;
      choices.push({ blockId: b.id, gateId: '', targetR: p.r, targetC: p.c, distance: p.distance });
    }
  }
  return choices.sort((a, b) => a.distance - b.distance);
}

function priority(s: CoreState, move: Choice) {
  const b = s.blocks.find(b => b.id === move.blockId)!;
  const exposed = s.exposedColorCounts[b.color];
  const merge = s.cannons.some(c => c?.color === b.color);
  return (exposed >= b.ammo ? 100 : exposed ? 50 : 0) + (merge ? 30 : 0)
    + (b.hasKey ? 20 : 0) + Math.min(15, exposed) - move.distance;
}

function action(move: HintMove): string {
  return move.gateId ? 'drain:' + move.blockId + ':' + move.gateId
    : 'slide:' + move.blockId + ':' + move.targetR + ':' + move.targetC;
}

function successor(engine: Engine, move: HintMove): Engine {
  const next = engine.fork();
  next.move(move);
  next.settleForSearch();
  return next;
}

/** Each piece must drain exactly once by ammo conservation. Iterating over the
 * extra slide budget thus proves minimal action count for completed searches. */
function search(start: Engine, maxNodes: number, maxSlides: number) {
  const visited = new Map<string, number>();
  const moves: Choice[] = [];
  let nodes = 0;
  function dfs(engine: Engine, spare: number): boolean {
    const s = engine.state;
    if (s.status !== 'playing') return s.status === 'won';
    const key = searchKey(engine);
    if ((visited.get(key) ?? -1) >= spare) return false;
    visited.set(key, spare);
    if (++nodes > maxNodes) return false;
    const choices = exits(s).sort((a, b) => priority(s, b) - priority(s, a));
    if (spare) choices.push(...slides(s));
    for (const move of choices) {
      const next = successor(engine, move);
      moves.push(move);
      if (dfs(next, spare - (move.gateId ? 0 : 1))) return true;
      moves.pop();
      if (nodes > maxNodes) break;
    }
    return false;
  }
  for (let spare = 0; spare <= maxSlides && nodes <= maxNodes; spare++) {
    if (dfs(start, spare)) return { moves, nodes, solved: true };
  }
  return { moves, nodes, solved: false };
}

export function proveSolvable(levelDef: LevelDef) {
  const proof = search(Engine.start(levelDef, levelDef.level), 100_000, 6);
  return {
    solvable: proof.solved, moves: proof.moves.map(action),
    minSteps: proof.solved ? proof.moves.length : null, nodes: proof.nodes,
  };
}

export function computeHintMove(state: Readonly<CoreState>): HintMove | null {
  if (state.status !== 'playing') return null;
  const full = !state.cannons.includes(null);
  const choices = exits(state).filter(move => {
    if (!full) return true;
    const piece = state.blocks.find(b => b.id === move.blockId)!;
    return slotForColor(state, piece.color) >= 0;
  });
  const tutorial = state.tutorialActive && getLevel(state.level).tutorialHint;
  const first = tutorial && choices.find(m => m.blockId === tutorial.blockId && m.gateId === tutorial.gateId);
  let move = first || choices.sort((a, b) => priority(state, b) - priority(state, a))[0];
  if (!move && !full) move = openingSlides(state)[0] ?? slides(state)[0];
  if (!move) return null;
  const { blockId, gateId, targetR, targetC } = move;
  return { blockId, gateId, targetR, targetC };
}

/** Short setup moves which uncover a new drain without trading it for a dead end. */
function openingSlides(s: CoreState, open: Choice[] = []) {
  const ready = new Set(open.map(m => m.blockId));
  return slides(s).filter(m => {
    if (m.distance > 2) return false;
    const blocks = s.blocks.map(b => b.id === m.blockId ? { ...b, r: m.targetR, c: m.targetC } : b);
    const board = { ...s, blocks };
    return drains(board).some(d => !ready.has(d.blockId)) && canDrainBoard(board);
  });
}

function randomStream(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

/** One policy for all levels. The timing model measures a human-paced clear
 * separately from an eventual win. Always play to completion, including slow
 * clears, so a time budget can never hide a jam or a board with no moves.
 * Paid tools and retries are disabled. */
export function simulateMonteCarlo(levelDef: LevelDef, runs = 500, seed = 42) {
  if (!Number.isSafeInteger(runs) || runs <= 0) throw new RangeError('runs must be a positive integer');
  const start = Engine.start(levelDef, levelDef.level);
  const random = randomStream(seed);
  const pieces = levelDef.blocks.length + levelDef.spawnQueue.length;
  // A finite play session, scaled to the 35–95 s design envelope. This is
  // a player model assumption, never a timer in the engine. In particular
  // with <=4 colors, merging and conservation rule out a four-color jam.
  const budgetSec = Math.min(95, 15 + 1.25 * pieces);
  let wins = 0, lateClears = 0, jams = 0, moves = 0, shifts = 0, seconds = 0;
  for (let trial = 0; trial < runs; trial++) {
    const game = start.fork();
    const s = game.state;
    const pace = 0.80 + 0.40 * random();
    let elapsed = 2, nudged = false;
    let lastColor: AlchemyColor | undefined, streak = 0;
    while (s.status === 'playing' && s.moves < pieces * 4) {
      let choices = exits(s);
      if (!choices.length || (!nudged && choices.length <= 2 && random() < 0.10)) {
        const setup = openingSlides(s, choices);
        if (setup.length) choices = setup;
        else if (!choices.length) choices = slides(s);
      }
      if (!choices.length) break;
      let total = 0;
      const cutoffs = choices.map(move => {
        const b = s.blocks.find(b => b.id === move.blockId)!;
        const merge = s.cannons.some(c => c?.color === b.color);
        const interest = (s.exposedColorCounts[b.color] ? 2.3 : 1) * (b.hasKey ? 1.4 : 1) * (merge ? 1.2 : 1);
        total += interest / (1 + 0.55 * move.distance);
        return total;
      });
      const draw = random() * total;
      const move = choices[cutoffs.findIndex(cutoff => cutoff > draw)];
      nudged = !move.gateId;
      if (nudged) shifts++;
      const block = s.blocks.find(b => b.id === move.blockId)!;
      // Scan the crowded board, track a route, tap and wait for feedback.
      // The model recognizes repeated colors and matching slots faster.
      // A setup drag or a color without visible targets costs additional time.
      streak = block.color === lastColor && !nudged ? streak + 1 : 1;
      const merge = s.cannons.some(c => c?.color === block.color);
      const scan = streak >= 3 || merge ? 0.32 : 1.08 + 0.018 * s.blocks.length;
      elapsed += pace * (scan + 0.11 * move.distance + 0.25 * random()
        + (block.axisLock ? 0.3 : 0) + (nudged || !s.exposedColorCounts[block.color] ? 0.3 : 0));
      lastColor = nudged ? undefined : block.color;
      game.move(move);
      game.settleForSearch();
    }
    if (s.status === 'won') {
      if (elapsed <= budgetSec) wins++;
      else lateClears++;
    }
    if (s.status === 'lost') jams++;
    moves += s.moves;
    seconds += elapsed;
  }
  return {
    runs, seed, wins, lateClears, jams, stuck: runs - wins - lateClears - jams, winRate: wins / runs,
    completionRate: (wins + lateClears) / runs, jamRate: jams / runs, budgetSec, avgSeconds: seconds / runs,
    avgMoves: moves / runs, avgSlides: shifts / runs,
  };
}
