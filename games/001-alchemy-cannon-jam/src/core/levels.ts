import { buildSculpture } from './sculptures3d';
import { boundsOf, VoxelGrid } from './voxelGrid';
import type { AlchemyColor, BoardBlock, BoardGate, GateSide, LevelDef } from './types';

// The four recipe channels are rotated through different gemstone palettes.
// R, G, B, A open north, east, south and west respectively.
// On the board, equal digits (then a, b, ...) form one piece. Dots are empty cells.
interface Recipe {
  name: string;
  board: string;
  channels: string;
  palette: string;
  // Main skin, trim/core, outer filling, inner filling. Shares refer to
  // the fraction of skin used for trim and the fraction of filling at the core.
  shells?: [channels: string, trimShare: number, coreShare?: number];
  ice?: Record<string, number>;
  key?: string;
  locked?: string;
  horizontal?: string;
  vertical?: string;
}

const recipes: Recipe[] = [
  {
    name: 'Berry Pup', palette: 'RGBA',
    board: '..... .00.. ...1. .2.1. .....', channels: 'RBR',
  },
  {
    name: 'Twin Cupcake', palette: 'BGRA',
    board: '..... ..0.1 22..1 ..3.. .....', channels: 'RBRB',
  },
  {
    name: 'Kiwi Corgi', palette: 'GRBA',
    board: '.0... .0.11 ..2.. 33..4 ...5.', channels: 'RGBRBG',
  },
  {
    name: 'Honey Paws', palette: 'ARGB', shells: ['GRBA', 0.12],
    board: '....0. .11.0. 2.1..3 2..44. .55..6 ...7..', channels: 'GRABBRAG',
  },
  {
    name: 'Frosty Cone', palette: 'BRGA', shells: ['GRBA', 0.15],
    board: '..0... 1..22. 13.22. .3...4 5..6.4 ..77.8', channels: 'BARGAABRG', ice: { 2: 1 },
  },
  {
    name: 'Mint Parfait', palette: 'AGRB', shells: ['GRBA', 0.12],
    board: '.000.1 ..0..1 2..3.. .4.355 .4..6. 7..8..', channels: 'RRABGBGAB', ice: { 0: 1, 6: 2 },
  },
  {
    name: 'Berry Swirl', palette: 'RABG', shells: ['RBGA', 0.20],
    board: '0...11 0.2.1. ..2..3 44..53 ..665. .7...8', channels: 'ARRRABBGB', ice: { 1: 2, 7: 1 },
  },
  {
    name: 'Mango Float', palette: 'AGRB', shells: ['RGBA', 0.24],
    board: '...00. .1..0. 211..3 .4.5.3 64.5.. ..7.89', channels: 'GABRABABRG', ice: { 0: 2, 6: 1 },
  },
  {
    name: 'Chilly Tart', palette: 'BAGR', shells: ['RGBA', 0.12],
    board: '.0..11 .022.. 3.22.4 3..5.4 .6.577 8..9..', channels: 'BGRARABGRR', ice: { 2: 3, 5: 1, 9: 2 },
  },
  {
    name: 'Sunny Layer', palette: 'AGBR', shells: ['RABG', 0.24, 0.22],
    board: '.000.1 ..0..1 2..3.4 2553.. ..6.77 8...9.', channels: 'RARBAGBRBR', ice: { 0: 3, 3: 1, 7: 2 },
  },
  {
    name: 'Candle Wish', palette: 'GRAB', shells: ['RABG', 0.20],
    board: '0...1. 0.2.13 .42..3 54..66 5..7.8 .9.7.a', channels: 'ABBRAGRGAAR',
    ice: { 1: 1, 6: 2 }, key: '5', locked: 'B', vertical: '2', horizontal: '4',
  },
  {
    name: 'Creamy Crown', palette: 'BARG', shells: ['GRBA', 0.12],
    board: '0..11. ..21.3 442..3 .5.6.7 85.6.. .9..aa', channels: 'BBGRGARAABR',
    ice: { 1: 2, 7: 1 }, key: '3', locked: 'B', vertical: '6', horizontal: '4',
  },
  {
    name: 'Berry Duckling', palette: 'RBAG', shells: ['RAGB', 0.05],
    board: '..0.1. 2.0.13 2..4.3 .554.. 65..78 6.9.a.', channels: 'BRAGGARBABB',
    ice: { 1: 3, 5: 1, 8: 2 }, key: '2', locked: 'G', vertical: '0', horizontal: '4',
  },
  {
    name: 'Mango Quack', palette: 'BGRA', shells: ['ARGB', 0.08],
    board: '0.11.2 0.11.2 .3..44 53.6.. .7.68. 9..a8b', channels: 'BRARGABRGGAB',
    ice: { 1: 3, 3: 2, 8: 1 }, key: '2', locked: 'G', horizontal: '45', vertical: '6',
  },
  {
    name: 'Splashy Pond', palette: 'GBRA', shells: ['BAGR', 0.24],
    board: '0..11. 02..1. .2.3.4 55.364 7..86. .9.a.b', channels: 'RRBBGARBAAAG',
    ice: { 1: 3, 4: 2, 8: 1 }, key: '0', locked: 'G', vertical: '23', horizontal: '5',
  },
  {
    name: 'Bubble Bath', palette: 'ARBG', shells: ['RBGA', 0.12, 0.32],
    board: '.0.11. .0.21. 3..2.4 356..4 .56.78 9..a.b', channels: 'BRGAGBRGGARB',
    ice: { 1: 3, 5: 2, 7: 1 }, key: '3', locked: 'R', vertical: '06', horizontal: '3',
  },
  {
    name: 'Berry Rex', palette: 'BAGR', shells: ['AGBR', 0.24],
    board: '0..1.2 0.31.2 .43..5 64..75 .88.7. 9.8abc', channels: 'RBGARABARRBBG',
    ice: { 3: 3, 7: 2, 8: 1 }, key: '5', locked: 'G', vertical: '14', horizontal: '5',
  },
  {
    name: 'Kiwi Stego', palette: 'BRGA', shells: ['BGRA', 0.18, 0.22],
    board: '01..2. .13.24 5.3..4 5..667 .8.6.7 .89abc', channels: 'AABBGARGRGRBA',
    ice: { 1: 3, 3: 2, 7: 2, 8: 1 }, key: '4', locked: 'B', horizontal: '5', vertical: '23',
  },
  {
    name: 'Sunny Lucky', palette: 'BAGR', shells: ['GARB', 0.20, 0.32],
    board: '0.11.2 0..1.2 .34..5 634775 6..8.. .9a8bc', channels: 'ARBGGGRBBARRA',
    ice: { 1: 3, 4: 2, 7: 2, 8: 1 }, key: '4', locked: 'R', horizontal: '53', vertical: '78',
  },
  {
    name: 'Grand Cat', palette: 'BGRA', shells: ['BAGR', 0.20, 0.32],
    board: '0..1.2 0331.2 .33.4. 56..47 56.8.7 9.abcd', channels: 'BBAAGABRBRRARG',
    ice: { 1: 3, 3: 3, 6: 2, 8: 1 }, key: '7', locked: 'G', horizontal: '54', vertical: '1',
  },
];

const colors: Record<string, AlchemyColor> = { R: 'red', G: 'green', B: 'blue', A: 'amber' };
const sides: GateSide[] = ['top', 'right', 'bottom', 'left'];

function buildLevel(recipe: Recipe, index: number): LevelDef {
  const channelOrder = 'RGBA';
  const color = (key: string) => colors[recipe.palette[channelOrder.indexOf(key)]];
  const level = index + 1;
  const { theme: sculptureTheme, cells } = buildSculpture(level);
  const bounds3d = boundsOf(cells);
  const grid = new VoxelGrid(cells, bounds3d);
  const depths = grid.shellDepths();
  const maxDepth = Math.max(...depths);
  const channels: string[] = cells.map(({ gx, gz }, i) => {
    const x = gx - grid.cx, z = gz - grid.cz;
    // A red muzzle with no open rear face gives the tutorial a clear 180° demo.
    if (level === 1) return z > 0 && grid.neighbors[i * 6 + 1] !== -1 ? 'R' : 'B';
    if (level === 3 && x > 0 && x > Math.abs(z) - 1) return 'G';
    return z >= 0 ? 'R' : 'B';
  });
  if (recipe.shells) {
    const [[skin, trim, mantle, filling], trimShare, coreShare = 0.16] = recipe.shells;
    const minimum = (key: string) => 8 * [...recipe.channels].filter(k => k === key).length;
    const outer: number[] = [], inner: number[] = [];
    const coversFilling = new Set<number>();
    for (let i = 0; i < cells.length; i++) {
      if (depths[i] === 0) outer.push(i);
      else {
        inner.push(i);
        for (let d = 0; d < 5; d++) coversFilling.add(grid.neighbors[i * 6 + d]);
      }
    }

    // Trim the projecting parts first, then wrap a continuous patch around
    // the right/rear edge. The opposite side of the filling opens first.
    const diagonal = (i: number) => cells[i].gz - cells[i].gx * 0.55;
    const detail = (i: number) => Number(cells[i].part === 'accent' || !!cells[i].accent);
    outer.sort((a, b) => Number(coversFilling.has(a)) - Number(coversFilling.has(b))
      || detail(b) - detail(a) || diagonal(a) - diagonal(b));
    inner.sort((a, b) => depths[b] - depths[a] || diagonal(b) - diagonal(a));
    const trimCount = Math.round(outer.length * trimShare);
    const coreCount = Math.max(minimum(trim) - trimCount, Math.round(inner.length * coreShare));
    const deepCount = Math.min(inner.length - minimum(mantle),
      Math.max(inner.filter(i => depths[i] >= 2).length, coreCount + minimum(filling)));
    outer.forEach((i, rank) => { channels[i] = rank < trimCount ? trim : skin; });
    inner.forEach((i, rank) => { channels[i] = rank < coreCount ? trim : rank < deepCount ? filling : mantle; });
  }
  const golemVoxels = cells.map((cell, i) => ({
    ...cell, id: 'v' + i, depthFromSurface: depths[i], layer: maxDepth - depths[i],
    color: color(channels[i]),
  }));

  const board = recipe.board.split(' ');
  const rows = board.length, cols = board[0].length;
  const blocks: BoardBlock[] = [...recipe.channels].map((key, i) => {
    const id = i.toString(36);
    const squares = board.flatMap((line, r) => [...line].flatMap((s, c) => s === id ? [{ r, c }] : []));
    const r = Math.min(...squares.map(p => p.r)), c = Math.min(...squares.map(p => p.c));
    return {
      id, color: color(key), r, c, cells: squares.map(p => ({ dr: p.r - r, dc: p.c - c })),
      ammo: 0, iceCount: recipe.ice?.[id] ?? 0, hasKey: recipe.key === id,
      axisLock: recipe.horizontal?.includes(id) ? 'horizontal' : recipe.vertical?.includes(id) ? 'vertical' : null,
    };
  });
  const gates: BoardGate[] = [];
  for (const [i, key] of [...channelOrder].entries()) {
    const pieces = blocks.filter(b => b.color === color(key)).sort((a, b) => b.cells.length - a.cells.length);
    if (!pieces.length) continue;
    gates.push({ id: sides[i], color: color(key), side: sides[i], start: 1, span: rows - 2, locked: !!recipe.locked?.includes(key) });
    // Reserve a useful volley for every piece. Apportion the rest by area plus one
    // with cumulative rounding so no ammunition is ever lost to fractions.
    const shots = golemVoxels.filter(v => v.color === color(key)).length;
    const extra = shots - 8 * pieces.length;
    if (extra < 0) throw new Error('Insufficient ammo at Lv ' + level + ' for ' + key);
    const area = pieces.reduce((sum, b) => sum + 1 + b.cells.length, 0);
    let assigned = 0, cellsUsed = 0;
    for (const block of pieces) {
      cellsUsed += 1 + block.cells.length;
      const cumulative = Math.round(extra * cellsUsed / area);
      block.ammo = 8 + cumulative - assigned;
      assigned = cumulative;
    }
  }
  return {
    level, sculptureTheme, bounds3d, fireInterval: (48 - Math.round(18 * index / 19)) / 1000,
    name: recipe.name, rows, cols, maxSlots: 4, blocks, gates, golemVoxels,
    tutorialHint: index === 0 ? { blockId: '0', gateId: 'top' } : undefined,
    tools: { undo: 3, melt: 1, hint: 2 },
  };
}

export const LEVELS: LevelDef[] = recipes.map(buildLevel);
export function getLevel(level: number): LevelDef {
  return LEVELS[Number.isFinite(level) ? Math.max(0, Math.min(LEVELS.length - 1, Math.trunc(level) - 1)) : 0];
}
