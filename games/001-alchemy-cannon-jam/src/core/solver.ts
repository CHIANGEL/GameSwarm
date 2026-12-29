import { canDrainBoard, drainChoices as exits, matchingGate, reachable } from './board';
import { Engine } from './rules';
import { getLevel } from './levels';
import type { CoreState, HintMove, LevelDef } from './types';

interface Choice extends HintMove { distance: number }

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

function slides(s: CoreState, skipId?: string): Choice[] {
  const choices: Choice[] = [];
  for (const b of s.blocks) {
    if (b.id === skipId) continue;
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

export type SlideOrigin = { blockId: string; fromR: number; fromC: number };

/** Only anchors change during setup. Expand one slide count at a time, so
 * drain priority breaks ties without ever preferring a longer detour. */
function setupHint(state: Readonly<CoreState>, canLoad: (move: Choice) => boolean, last?: SlideOrigin) {
  const key = (s: CoreState) => s.blocks.map(b => b.r * s.cols + b.c).join(',');
  const seen = new Set([key(state)]);
  type Node = { board: CoreState; first?: Choice; moved?: string };
  let layer: Node[] = [{ board: state }];
  let fallback: Choice | undefined, mobility = -1;
  for (let depth = 1; depth <= 3 && layer.length; depth++) {
    const next: Node[] = [];
    let best: Choice | undefined, score = -Infinity;
    for (const { board, first, moved } of layer) {
      // One slide already reaches every connected anchor for that piece.
      const options = slides(board, moved);
      // Beyond the search horizon, favor room for other pieces to move.
      if (depth === 2 && options.length > mobility) {
        mobility = options.length;
        fallback = first;
      }
      for (const m of options) {
        if (!first && last && m.blockId === last.blockId && m.targetR === last.fromR && m.targetC === last.fromC) continue;
        const blocks = board.blocks.map(b => b.id === m.blockId ? { ...b, r: m.targetR, c: m.targetC } : b);
        const child = { ...board, blocks };
        const id = key(child);
        if (seen.has(id)) continue;
        seen.add(id);
        for (const drain of exits(child)) {
          if (!canLoad(drain)) continue;
          const rank = priority(child, drain);
          if (rank > score) { score = rank; best = first ?? m; }
        }
        if (seen.size >= 512) return best ?? fallback;
        if (!best && depth < 3) next.push({ board: child, first: first ?? m, moved: m.blockId });
      }
    }
    if (best) return best;
    layer = next;
  }
  return fallback;
}

export function computeHintMove(state: Readonly<CoreState>, last?: SlideOrigin): HintMove | null {
  if (state.status !== 'playing') return null;
  const full = !state.cannons.includes(null);
  const buried = state.cannons.filter(c => c && !state.exposedColorCounts[c.color]).length;
  const lastSlot = !full && buried === state.maxSlots - 1;
  // Slides cannot change available slots, exposed targets, locks or frost.
  const eligible = full || lastSlot ? new Set(state.blocks.filter(b =>
    !b.iceCount && !b.draining && state.gates.some(g => !g.locked && g.color === b.color)
    && (state.cannons.some(c => c?.color === b.color) || (lastSlot && state.exposedColorCounts[b.color] >= b.ammo))
  ).map(b => b.id)) : undefined;
  if (eligible?.size === 0) return null;
  const canLoad = (m: Choice) => !eligible || eligible.has(m.blockId);
  const choices = exits(state).filter(canLoad).sort((a, b) => priority(state, b) - priority(state, a));
  const tutorial = state.tutorialActive && getLevel(state.level).tutorialHint;
  const first = tutorial && choices.find(m => m.blockId === tutorial.blockId && m.gateId === tutorial.gateId);
  const move = first || choices[0] || setupHint(state, canLoad, last);
  if (!move) return null;
  const { blockId, gateId, targetR, targetC } = move;
  return { blockId, gateId, targetR, targetC };
}

/** Short setup moves which uncover a new drain without trading it for a dead end. */
function openingSlides(s: CoreState, open: Choice[] = [], safeOnly = false) {
  const ready = new Set(open.map(m => m.blockId));
  return slides(s).filter(m => {
    if (m.distance > 2) return false;
    const blocks = s.blocks.map(b => b.id === m.blockId ? { ...b, r: m.targetR, c: m.targetC } : b);
    const board = { ...s, blocks };
    return exits(board).some(d => !ready.has(d.blockId) && (!safeOnly || safeLoad(board, d))) && canDrainBoard(board);
  });
}

function randomStream(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function safeLoad(s: CoreState, move: Choice) {
  const b = s.blocks.find(b => b.id === move.blockId)!;
  return s.exposedColorCounts[b.color] >= b.ammo || s.cannons.some(c => c?.color === b.color);
}

// Look for a few more drains without running out of slots. This models
// checking a short sequence of upcoming exits, not a full solution.
function survives(game: Engine, move: Choice, depth: number): boolean {
  const next = successor(game, move);
  const s = next.state;
  if (s.status === 'lost') return false;
  if (!depth || s.status === 'won' || s.cannons.filter(Boolean).length < 2) return true;
  const options = exits(s).sort((a, b) => priority(s, b) - priority(s, a));
  return options.some(m => survives(next, m, depth - 1));
}

type Strategy = 'naive' | 'smart';

// Both players use the same board and unlimited rotation between volleys.
// A greedy player sees only route length and block size. A planner also
// checks available targets, key access and slots before committing a color.
function choose(game: Engine, strategy: Strategy, random: () => number, nudged: boolean) {
  const s = game.state;
  let choices = exits(s);
  const smart = strategy === 'smart';
  const pressure = smart && s.cannons.filter(Boolean).length >= 2;
  const trapped = pressure && !choices.some(m => safeLoad(s, m));
  if (!choices.length || (!nudged && (trapped || random() < (smart ? 0.01 : 0.003)))) {
    const setup = openingSlides(s, choices, smart);
    if (setup.length) return setup[Math.floor(random() * setup.length)];
    if (!choices.length) return slides(s)[0];
  }
  if (pressure && choices.length > 1 && random() < 0.94) {
    const safe = choices.filter(m => survives(game, m, 3));
    if (safe.length) choices = safe;
  }
  if (choices.length === 1) return choices[0];
  let total = 0;
  const cutoffs = choices.map(move => {
    const b = s.blocks.find(b => b.id === move.blockId)!;
    let weight = b.ammo ** 2 / (1 + move.distance) ** 2;
    if (smart) {
      const exposed = s.exposedColorCounts[b.color];
      const merge = s.cannons.some(c => c?.color === b.color);
      const access = exposed >= b.ammo ? 16 : merge ? 10 : exposed ? 4 : 1;
      weight = access * (b.hasKey ? 2 : 1) * (1 + Math.min(15, exposed) / 20) / (1 + 0.12 * move.distance);
    }
    total += weight;
    return total;
  });
  const draw = random() * total;
  return choices[cutoffs.findIndex(cutoff => cutoff > draw)];
}

export function simulateMonteCarlo(levelDef: LevelDef, runs = 500, seed = 42, strategy: Strategy = 'smart') {
  if (!Number.isSafeInteger(runs) || runs <= 0) throw new RangeError('runs must be a positive integer');
  const start = Engine.start(levelDef, levelDef.level);
  const random = randomStream(seed);
  const pieces = levelDef.blocks.length + levelDef.spawnQueue.length;
  let wins = 0, jams = 0, moves = 0, shifts = 0;
  for (let trial = 0; trial < runs; trial++) {
    const game = start.fork();
    const s = game.state;
    let nudged = false;
    while (s.status === 'playing' && s.moves < pieces * 4) {
      const move = choose(game, strategy, random, nudged);
      if (!move) break;
      nudged = !move.gateId;
      if (nudged) shifts++;
      game.move(move);
      game.settleForSearch();
    }
    if (s.status === 'won') {
      if (s.remainingVoxels || s.blocks.length || s.spawnQueue.length || s.cannons.some(Boolean)
        || s.totalSpawnedCount !== levelDef.spawnQueue.length) throw new Error('Incomplete clear on Lv ' + s.level);
      wins++;
    }
    if (s.status === 'lost') {
      if (!s.failTip || s.cannons.some(c => !c || !c.ammo || s.exposedColorCounts[c.color])) {
        throw new Error('Non-jam loss on Lv ' + s.level);
      }
      jams++;
    }
    moves += s.moves;
  }
  return {
    strategy, runs, seed, wins, jams, stuck: runs - wins - jams, winRate: wins / runs,
    jamRate: jams / runs, avgMoves: moves / runs, avgSlides: shifts / runs,
  };
}
