import type { CellPos, ConflictKind, HintInfo, LevelDefinition } from './types';

type Regions = number[][];
type Puzzle = Pick<LevelDefinition, 'regions' | 'pinwheels'>;

export function sameCell(a: CellPos, b: CellPos): boolean {
  return a.r === b.r && a.c === b.c;
}

export function hasCell(cells: CellPos[], p: CellPos): boolean {
  return cells.some(q => sameCell(p, q));
}

function neighbors(a: CellPos, b: CellPos): boolean {
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c)) === 1;
}

export function conflictKinds(regions: Regions, a: CellPos, b: CellPos): ConflictKind[] {
  const kinds: ConflictKind[] = [];
  if (a.r === b.r) kinds.push('row');
  if (a.c === b.c) kinds.push('col');
  if (regions[a.r][a.c] === regions[b.r][b.c]) kinds.push('region');
  if (neighbors(a, b)) kinds.push('adjacent');
  return kinds;
}

// Includes the occupied square. The harvest skips the pig itself.
function blocks(regions: Regions, a: CellPos, b: CellPos): boolean {
  return a.r === b.r || a.c === b.c || regions[a.r][a.c] === regions[b.r][b.c] || neighbors(a, b);
}

export function boardCells(regions: Regions): CellPos[] {
  return regions.flatMap((row, r) => row.map((_, c) => ({ r, c })));
}

export function cover(regions: Regions, pig: CellPos): CellPos[] {
  return boardCells(regions).filter(p => !sameCell(p, pig) && blocks(regions, pig, p));
}

/** Count up to two. Only the previous row can touch this row diagonally. */
export function solveExact(regions: Regions) {
  const n = regions.length;
  const columns = new Array<number>(n);
  let solution: CellPos[] = [];
  let solutionCount = 0;

  function visit(r: number, usedCols: number, usedRegions: number): void {
    if (r === n) {
      if (++solutionCount === 1) solution = columns.map((c, r) => ({ r, c }));
      return;
    }
    for (let c = 0; c < n && solutionCount < 2; c++) {
      const col = 1 << c;
      const region = 1 << regions[r][c];
      if ((usedCols & col) || (usedRegions & region)) continue;
      if (r && Math.abs(columns[r - 1] - c) <= 1) continue;
      columns[r] = c;
      visit(r + 1, usedCols | col, usedRegions | region);
    }
  }
  visit(0, 0, 0);
  return { solutionCount, solution };
}

type Scores = Pick<LevelDefinition, 'minScore' | 'maxScore' | 'optimalOrder' | 'worstOrder' | 'starThresholds'
  | 'prePinwheelHarvest' | 'worstPrePinwheelHarvest'>;

/** Exact extrema over all orders with O(N * 2^N) transitions and O(2^N) storage. */
export function scoreOrders({ regions, solution, pinwheels, goldenCells }: Puzzle &
  Pick<LevelDefinition, 'solution' | 'goldenCells'>): Scores {
  const count = 1 << solution.length;
  const full = count - 1;
  const weights = new Int32Array(count);
  const factors = solution.map(p => hasCell(pinwheels, p) ? 2 : 1);

  // Bucket each tile by the pigs which can harvest it. Subset sums then
  // give the uncollected weight for any remaining set in constant time.
  for (const p of boardCells(regions)) {
    let mask = 0;
    solution.forEach((q, i) => {
      if (!sameCell(p, q) && blocks(regions, p, q)) mask |= 1 << i;
    });
    weights[mask] += hasCell(goldenCells, p) ? 2 : 1;
  }
  for (let bit = 1; bit < count; bit <<= 1) {
    for (let mask = 0; mask < count; mask++) {
      if (mask & bit) weights[mask] += weights[mask ^ bit];
    }
  }

  // Gain depends only on the subset. A positive multiplier preserves both
  // extrema, so a single best and worst prefix per subset is sufficient.
  const low = new Int32Array(count).fill(0x7fffffff);
  const high = new Int32Array(count).fill(-1);
  const lowLast = new Uint8Array(count);
  const highLast = new Uint8Array(count);
  low[0] = high[0] = 0;
  for (let mask = 0; mask < full; mask++) {
    for (let i = 0; i < solution.length; i++) {
      const bit = 1 << i;
      if (mask & bit) continue;
      const next = mask | bit;
      const gain = weights[full ^ mask] - weights[full ^ next];
      const min = low[mask] * factors[i] + gain;
      const max = high[mask] * factors[i] + gain;
      if (min < low[next]) {
        low[next] = min;
        lowLast[next] = i;
      }
      if (max > high[next]) {
        high[next] = max;
        highLast[next] = i;
      }
    }
  }
  function order(last: Uint8Array, scores: Int32Array) {
    const result = [];
    let prePinwheelHarvest = 0;
    for (let mask = full; mask;) {
      const i = last[mask];
      result.push(solution[i]);
      mask ^= 1 << i;
      // Walking backwards, the last wheel we encounter is the first spin.
      // Its own new exclusions have not been added to this prefix yet.
      if (factors[i] === 2) prePinwheelHarvest = scores[mask];
    }
    return { cells: result.reverse(), prePinwheelHarvest };
  }
  const best = order(highLast, high);
  const worst = order(lowLast, low);
  const minScore = low[full];
  const maxScore = high[full];
  return {
    minScore, maxScore, optimalOrder: best.cells, worstOrder: worst.cells,
    prePinwheelHarvest: best.prePinwheelHarvest, worstPrePinwheelHarvest: worst.prePinwheelHarvest,
    starThresholds: [0, Math.round((minScore + maxScore) / 2), Math.ceil(maxScore * 0.9)],
  };
}

type Axis = 'region' | 'row' | 'col';
const axes: Axis[] = ['region', 'row', 'col'];
interface Unit {
  axis: Axis;
  index: number;
  cells: CellPos[];
  options: CellPos[];
}

export interface Deduction extends Omit<HintInfo, 'stage'> {
  tier: number;
}

function focus(unit: Unit) {
  const highlightCells = unit.cells;
  if (unit.axis === 'region') return { highlightRegion: unit.index, highlightCells };
  if (unit.axis === 'row') return { highlightRow: unit.index, highlightCells };
  return { highlightCol: unit.index, highlightCells };
}

function single(unit: Unit): Deduction {
  const detail = { ...focus(unit), tier: 1, targetCell: unit.options[0] };
  switch (unit.axis) {
    case 'region': return { ...detail, ruleKey: 'single_cell_region', badgeText: '1 IN FIELD' };
    case 'row': return { ...detail, ruleKey: 'single_candidate_row', badgeText: 'ONLY IN ROW' };
    case 'col': return { ...detail, ruleKey: 'single_candidate_col', badgeText: 'ONLY IN COL' };
  }
}

function unitIndex(regions: Regions, p: CellPos, axis: Axis): number {
  return axis === 'row' ? p.r : axis === 'col' ? p.c : regions[p.r][p.c];
}

function lockedLine(regions: Regions, units: Unit[], candidates: CellPos[]): Deduction | undefined {
  for (const unit of units) {
    for (const axis of axes) {
      if ((axis === 'region') === (unit.axis === 'region')) continue;
      const index = unitIndex(regions, unit.options[0], axis);
      if (!unit.options.every(p => unitIndex(regions, p, axis) === index)) continue;
      const eliminated = candidates.filter(p => unitIndex(regions, p, axis) === index && !unit.options.includes(p));
      if (eliminated.length) {
        return {
          ...focus(unit), tier: 2, ruleKey: 'region_locked_line', eliminated,
          badgeText: axis === 'row' ? 'ROW LOCK' : axis === 'col' ? 'COLUMN LOCK' : 'FIELD LOCK',
        };
      }
    }
  }
}

function adjacent(regions: Regions, units: Unit[], candidates: CellPos[]): Deduction | undefined {
  for (const unit of units) {
    // A square blocking every option in another unit leaves no room for its pig.
    const eliminated = candidates.filter(p => !unit.options.includes(p)
      && unit.options.every(q => blocks(regions, p, q))
      && unit.options.some(q => neighbors(p, q)));
    if (eliminated.length) {
      return { ...focus(unit), tier: 3, ruleKey: 'adjacent_elimination', badgeText: 'NO TOUCH', eliminated };
    }
  }
}

function bitCount(mask: number): number {
  let count = 0;
  for (; mask; mask &= mask - 1) count++;
  return count;
}

function subset(regions: Regions, units: Unit[], candidates: CellPos[]): Deduction | undefined {
  // Hall's rule: if k fields only have room in k rows, those rows are
  // reserved for the fields. The same argument works for any two axes.
  for (const from of axes) {
    const source = units.filter(u => u.axis === from);
    for (const to of axes) {
      if (from === to) continue;
      const targets = source.map(u => u.options.reduce((mask, p) => mask | (1 << unitIndex(regions, p, to)), 0));
      for (let mask = 1; mask < (1 << source.length) - 1; mask++) {
        const k = bitCount(mask);
        if (k < 2) continue;
        let taken = 0;
        for (let i = 0; i < source.length; i++) {
          if (mask & (1 << i)) taken |= targets[i];
        }
        if (bitCount(taken) !== k) continue;
        const group = source.filter((_, i) => mask & (1 << i));
        const eliminated = candidates.filter(p => (taken & (1 << unitIndex(regions, p, to)))
          && !group.some(unit => unit.options.includes(p)));
        if (eliminated.length) {
          return {
            tier: 4, ruleKey: 'subset_elimination', badgeText: `${k} FOR ${k}`,
            highlightCells: group.flatMap(unit => unit.cells), eliminated,
          };
        }
      }
    }
  }
}

/** Forward reasoning only. Neither the solution nor manual marks are inputs. */
export function solveHuman({ regions, pinwheels }: Puzzle, placed: CellPos[] = []) {
  const cells = boardCells(regions);
  const solution = placed.slice();
  const steps: Deduction[] = [];
  for (const [i, p] of placed.entries()) {
    if (!Number.isInteger(regions[p.r]?.[p.c]) || placed.slice(0, i).some(q => blocks(regions, p, q))) {
      return { solved: false, solution, steps, maxRuleTier: 0 };
    }
  }
  const units: Unit[] = axes.flatMap(axis => regions.map((_, index) => ({
    axis, index, cells: cells.filter(p => unitIndex(regions, p, axis) === index), options: [],
  })));
  let candidates = cells.filter(p => !placed.some(q => blocks(regions, p, q)));
  while (solution.length < regions.length) {
    const open = units.filter(u => !solution.some(p => unitIndex(regions, p, u.axis) === u.index));
    const remaining = new Set(candidates);
    for (const unit of open) unit.options = unit.cells.filter(p => remaining.has(p));
    if (open.some(u => !u.options.length)) break;

    const singles = open.filter(u => u.options.length === 1);
    const forced = singles.find(u => !hasCell(pinwheels, u.options[0])) ?? singles[0];
    if (forced) {
      const pig = forced.options[0];
      steps.push(single(forced));
      solution.push(pig);
      candidates = candidates.filter(p => !blocks(regions, pig, p));
      continue;
    }
    const step = lockedLine(regions, open, candidates) ?? adjacent(regions, open, candidates)
      ?? subset(regions, open, candidates);
    if (!step?.eliminated) break;
    steps.push(step);
    const excluded = new Set(step.eliminated);
    candidates = candidates.filter(p => !excluded.has(p));
  }
  return {
    solved: solution.length === regions.length, solution, steps,
    maxRuleTier: steps.reduce((tier, step) => Math.max(tier, step.tier), 0),
  };
}

// solveHuman tries every immediate single (ordinary pigs first) before
// eliminating candidates. Both hint taps must explain the same forced unit.
export function nextPlacement(puzzle: Puzzle, placed: CellPos[]) {
  const { steps, solved } = solveHuman(puzzle, placed);
  if (!solved) return null;
  const excluded: CellPos[] = [];
  for (const { tier, eliminated, targetCell, ...unit } of steps) {
    if (targetCell) {
      const ruled = excluded.filter(p => hasCell(unit.highlightCells, p));
      return { ...unit, targetCell, ...(ruled.length && { eliminated: ruled }) };
    }
    if (eliminated) excluded.push(...eliminated);
  }
  return null;
}
