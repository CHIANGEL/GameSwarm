import { evaluateBridgeStep, initialScore } from './charms';
import type { CanalEdge, CharmId, CoreState, LevelDef } from './types';

interface Trail {
  startNodeId: string;
  edgeIds: string[];
  score: number;
}

export interface ExactSolution {
  totalValidPaths: number;
  passingPaths: number;
  failingPaths: number;
  minScore: number;
  maxScore: number;
  bestScoreByStart: Map<string, number>;
  bestPath: Trail | null;
  worstPath: Trail | null;
  truncated: boolean;
}

export function destination(edge: CanalEdge, nodeId: string): string | undefined {
  if (edge.from === nodeId) return edge.to;
  if (!edge.directed && edge.to === nodeId) return edge.from;
}

/** A direct click can choose a branch. A longer trip must never choose one. */
export function forcedChainTo(level: LevelDef, state: Readonly<CoreState>,
                              targetKind: 'edge' | 'node', targetId: string): string[] | null {
  if (state.status !== 'playing') return null;
  const visited = new Set(state.visitedEdgeIds);
  const chain: string[] = [];
  let dock = state.currentNodeId;
  while (chain.length < level.edges.length) {
    const options = level.edges.filter(e => !visited.has(e.id) && destination(e, dock) !== undefined);
    if (!chain.length) {
      const direct = options.find(e => (targetKind === 'edge' ? e.id : destination(e, dock)) === targetId);
      if (direct) return [direct.id];
    }
    if (options.length !== 1) break;
    const edge = options[0];
    chain.push(edge.id);
    visited.add(edge.id);
    dock = destination(edge, dock)!;
    if ((targetKind === 'edge' ? edge.id : dock) === targetId) return chain;
  }
  return null;
}

function outgoingByDock(level: LevelDef) {
  const docks = new Map<string, CanalEdge[]>();
  for (const { id } of level.nodes) {
    docks.set(id, level.edges.filter(edge => destination(edge, id) !== undefined));
  }
  return docks;
}

// For a fixed bridge, ordinal and charm history, the bonuses don't depend
// on the incoming score. Resolve them once at zero, then apply the same
// operation to every prefix without allocating a UI breakdown per visit.
function bridgeScorer(context: Parameters<typeof evaluateBridgeStep>[0]) {
  const { scoreAfter: offset, triggeredCharms } = evaluateBridgeStep(context);
  const copies = triggeredCharms.includes('echo_bell') ? 2 : 1;
  const value = context.bridge.value + Number(triggeredCharms.includes('twin_windmill'));
  const factor = value ** copies;
  switch (context.bridge.op) {
    case 'add': return (score: number) => score + offset;
    case 'sub': return (score: number) => Math.max(0, score - value * copies) + offset;
    case 'mul': return (score: number) => score * factor + offset;
    case 'div': return (score: number) => Math.floor(score / factor) + offset;
  }
}

// The edge order matters even when two prefixes use exactly the same canals.
// Keep the prefix on a backtracking stack and carry its scoring context by value.
function enumerate(
  level: LevelDef, charms: CharmId[], starts: string[], score: number,
  visited: string[] = [], stepIndex = 0, maxPaths = Infinity,
): ExactSolution {
  const result: ExactSolution = {
    totalValidPaths: 0, passingPaths: 0, failingPaths: 0, minScore: 0, maxScore: 0,
    bestScoreByStart: new Map(), bestPath: null, worstPath: null, truncated: false,
  };
  // Each of the at most 12 canals has its own bit, including parallel
  // canals. Keep the route itself ordered for hints and tie breaking.
  const count = level.edges.length;
  const complete = (1 << count) - 1;
  let initialMask = 0;
  const indices = new Map(level.nodes.map(({ id }, i) => [id, i]));
  const transitions = level.edges.map((edge, i) => {
    const bit = 1 << i;
    if (visited.includes(edge.id)) initialMask |= bit;
    return { edge, bit, scorers: [] as ReturnType<typeof bridgeScorer>[] };
  });
  const outgoing = level.nodes.map(({ id }) => transitions.flatMap(move => {
    const to = destination(move.edge, id);
    return to === undefined ? [] : [{ ...move, next: indices.get(to)! }];
  }));
  const remaining: string[] = [];
  const hasMultiplied = level.edges.some(e => visited.includes(e.id) && e.bridge.op === 'mul');
  const last = level.edges.find(e => e.id === visited.at(-1));

  function visit(start: string, node: number, mask: number, brightness: number, multiplied: boolean, prevAdd: boolean) {
    if (mask === complete) {
      // Look for one more complete path before declaring a capped run truncated.
      if (result.totalValidPaths >= maxPaths) {
        result.truncated = true;
        return;
      }
      result.totalValidPaths++;
      if (brightness > (result.bestScoreByStart.get(start) ?? -Infinity)) {
        result.bestScoreByStart.set(start, brightness);
      }
      if (brightness >= level.targetScore) result.passingPaths++;
      else result.failingPaths++;
      if (!result.bestPath || brightness > result.maxScore) {
        result.maxScore = brightness;
        result.bestPath = { startNodeId: start, edgeIds: [...remaining], score: brightness };
      }
      if (!result.worstPath || brightness < result.minScore) {
        result.minScore = brightness;
        result.worstPath = { startNodeId: start, edgeIds: [...remaining], score: brightness };
      }
      return;
    }

    const ordinal = stepIndex + remaining.length;
    const key = charms.length ? (ordinal * 2 + Number(multiplied)) * 2 + Number(prevAdd) : 0;
    for (const { edge, next, bit, scorers } of outgoing[node]) {
      if (mask & bit) continue;
      const { bridge } = edge;
      const scoreStep = scorers[key] ??= bridgeScorer({
        bridge, scoreBefore: 0, stepIndex: ordinal, totalEdges: count,
        charms, legacyCharms: level.legacyCharms, hasMultiplied: multiplied, previousWasAdd: prevAdd,
      });
      remaining.push(edge.id);
      visit(start, next, mask | bit, scoreStep(brightness), multiplied || bridge.op === 'mul', bridge.op === 'add');
      remaining.pop();
      if (result.truncated) return;
    }
  }

  for (const start of starts) {
    const node = indices.get(start);
    if (node !== undefined) visit(start, node, initialMask, score, hasMultiplied, last?.bridge.op === 'add');
    if (result.truncated) break;
  }
  return result;
}

export function solveLevelExact(
  level: LevelDef, charms: CharmId[] = [], options: { fromStartOnly?: boolean; maxPaths?: number } = {},
): ExactSolution {
  const starts = options.fromStartOnly ? [level.startNodeId] : level.nodes.map(n => n.id);
  return enumerate(level, charms, starts, initialScore(level.baseScore, charms, level.legacyCharms), [], 0, options.maxPaths);
}

/** A winning continuation from this exact prefix, or null even if a retry could win. */
export function solveFromCurrentState(
  level: LevelDef, currentNodeId: string, visitedEdgeIds: string[], currentScore: number,
  stepIndex: number, charms: CharmId[] = [],
): { edgeIds: string[]; finalScore: number } | null {
  const best = enumerate(level, charms, [currentNodeId], currentScore, visitedEdgeIds, stepIndex).bestPath;
  if (!best || best.score < level.targetScore) return null;
  return { edgeIds: best.edgeIds, finalScore: best.score };
}

export function runMonteCarloWalks(level: LevelDef, runs = 500, seed = 42) {
  const outgoing = outgoingByDock(level);
  let wins = 0;
  let deadEnds = 0;
  for (let run = 0; run < runs; run++) {
    let node = level.startNodeId;
    let score = level.baseScore;
    const visited = new Set<string>();
    while (visited.size < level.edges.length) {
      const choices = outgoing.get(node)!.filter(e => !visited.has(e.id));
      if (!choices.length) break;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const edge = choices[Math.floor((seed / 2 ** 32) * choices.length)];
      score = evaluateBridgeStep({
        bridge: edge.bridge, scoreBefore: score, stepIndex: visited.size, totalEdges: level.edges.length,
        charms: [], hasMultiplied: false, previousWasAdd: false,
      }).scoreAfter;
      node = destination(edge, node)!;
      visited.add(edge.id);
    }
    if (visited.size !== level.edges.length) deadEnds++;
    else if (score >= level.targetScore) wins++;
  }
  return {
    runs, wins, deadEnds, scoreShorts: runs - wins - deadEnds,
    winRate: runs ? wins / runs : 0, deadEndRate: runs ? deadEnds / runs : 0,
  };
}
