import { drains, matchingGate, reachable } from './board';
import { copyState, Engine } from './rules';
import type { CoreState, HintMove, LevelDef } from './types';

interface Choice extends HintMove { distance: number }

function exits(state: CoreState): Choice[] {
  return drains(state).map(({ path, ...move }) => ({ ...move, distance: path.length - 1 }));
}

// IDs encode the remaining set. Position, frost and lock state determine all legal paths.
function boardKey(s: CoreState): string {
  let key = '';
  for (const b of s.blocks) key += b.id + ',' + b.r + ',' + b.c + ',' + b.iceCount + '|';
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
  return (exposed >= b.ammo ? 100 : exposed ? 50 : 0) + (b.hasKey ? 20 : 0) - move.distance;
}

function action(move: HintMove): string {
  return move.gateId ? 'drain:' + move.blockId + ':' + move.gateId
    : 'slide:' + move.blockId + ':' + move.targetR + ':' + move.targetC;
}

function successor(engine: Engine, move: HintMove): Engine {
  const next = engine.fork();
  next.move(move);
  next.advance();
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
  if (state.status !== 'playing' || !state.cannons.includes(null)) return null;
  const start = new Engine(copyState(state));
  start.advance();
  if (start.state.status !== 'playing') return null;
  const proof = search(start, 100, 2);
  const s = start.state;
  const move = proof.moves[0] ?? exits(s).sort((a, b) => priority(s, b) - priority(s, a))[0] ?? slides(s)[0];
  if (!move) return null;
  const { blockId, gateId, targetR, targetC } = move;
  return { blockId, gateId, targetR, targetC };
}

function randomStream(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

/** The same player on every board. Short paths draw attention, visible colors
 * and keys get extra weight. When boxed in, try moving a piece to free an exit.
 * Only the engine can award a win or declare a four-slot jam. */
export function simulateMonteCarlo(levelDef: LevelDef, runs = 500, seed = 42) {
  if (!Number.isSafeInteger(runs) || runs <= 0) throw new RangeError('runs must be a positive integer');
  const start = Engine.start(levelDef, levelDef.level);
  const random = randomStream(seed);
  const cache = new Map<string, Choice[]>();
  let wins = 0, jams = 0, moves = 0, shifts = 0;
  for (let trial = 0; trial < runs; trial++) {
    const game = start.fork();
    const s = game.state;
    while (s.status === 'playing' && s.moves < levelDef.blocks.length * 4) {
      const key = boardKey(s);
      let choices = cache.get(key);
      if (!choices) {
        choices = exits(s);
        if (!choices.length) {
          const candidates = slides(s);
          choices = candidates.filter(move => {
            // A setup slide can only change its own anchor. No need to fork
            // the entire sculpture to check whether this opens a gate.
            const block = s.blocks.find(b => b.id === move.blockId)!;
            const { r, c } = block;
            block.r = move.targetR;
            block.c = move.targetC;
            const open = exits(s).length > 0;
            block.r = r;
            block.c = c;
            return open;
          });
          if (!choices.length) choices = candidates;
        }
        cache.set(key, choices);
      }
      if (!choices.length) break;
      let total = 0;
      const cutoffs = choices.map(move => {
        const b = s.blocks.find(b => b.id === move.blockId)!;
        const interest = (s.exposedColorCounts[b.color] ? 2.3 : 1) * (b.hasKey ? 1.4 : 1);
        total += interest / (1 + 0.55 * move.distance);
        return total;
      });
      const draw = random() * total;
      const move = choices[cutoffs.findIndex(cutoff => cutoff > draw)];
      if (!move.gateId) shifts++;
      game.move(move);
      game.settleForSearch();
    }
    if (s.status === 'won') wins++;
    if (s.status === 'lost') jams++;
    moves += s.moves;
  }
  return {
    runs, seed, wins, jams, stuck: runs - wins - jams, winRate: wins / runs, jamRate: jams / runs,
    avgMoves: moves / runs, avgSlides: shifts / runs,
  };
}
