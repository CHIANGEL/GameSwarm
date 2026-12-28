import type { AlchemyColor, BoardBlock, BoardGate, GateSide, GolemVoxel, LevelDef } from './types';

// The four recipe channels are rotated through different gemstone palettes.
// R, G, B, A open north, east, south and west respectively. Armor reads front to back.
// On the board, equal digits (then a, b, ...) form one piece. Dots are empty cells.
// Statue glyphs pair head/crest (h/e), arms/shoulders (a/s), legs/feet (l/f), torso/core (t/c).
interface Recipe {
  name: string;
  board: string;
  channels: string;
  palette: string;
  statue: string;
  armor: Record<string, string>;
  ice?: Record<string, number>;
  key?: string;
  locked?: string;
  horizontal?: string;
  vertical?: string;
}

const recipes: Recipe[] = [
  {
    name: 'Ruby Spark', palette: 'RGBA',
    board: '..... .00.. ...1. .2.1. .....', channels: 'RBR',
    statue: '.hhh. atcta .ttt. .l.l.', armor: { h: 'RB', a: 'R', c: 'RB', t: 'R', l: 'B' },
  },
  {
    name: 'Twin Crucible', palette: 'BGRA',
    board: '..... ..0.1 22..1 ..3.. .....', channels: 'RBRB',
    statue: '..e.. .hhh. atcta .ttt. .l.l.', armor: { e: 'B', h: 'RB', a: 'BR', t: 'R', c: 'RB', l: 'B' },
  },
  {
    name: 'Jade Sprout', palette: 'GRBA',
    board: '.0... .0.11 ..2.. 33..4 ...5.', channels: 'RGBRBG',
    statue: '.e.e. .hhh. atcta attta .l.l.', armor: { e: 'G', h: 'RB', a: 'GB', t: 'R', c: 'RB', l: 'BG' },
  },
  {
    name: 'Copper Imp', palette: 'ARGB',
    board: '....0. .11.0. 2.1..3 2..44. .55..6 ...7..', channels: 'GRAGBRAB',
    statue: '.hhh. attta atcta .ttt. .l.l.',
    armor: { h: 'RB', a: 'RA', t: 'RG', c: 'RB', l: 'GA' },
  },
  {
    name: 'Frost Sentinel', palette: 'BRGA',
    board: '..0... 1..22. 13.22. .3...4 5..6.4 ..77.8', channels: 'BARGAABRG', ice: { 2: 1 },
    statue: '..hh.. .hhhh. sattas a.tt.a ..ll..', armor: { h: 'RB', s: 'G', a: 'RA', t: 'RG', l: 'RA' },
  },
  {
    name: 'Verdigris Knight', palette: 'GARB',
    board: '.000.1 ..0..1 2..3.. .4.355 .4..6. 7..8..', channels: 'RGABGBRAB', ice: { 0: 1, 6: 2 },
    statue: '..e.. .hhh. sttts a.t.a atcta .l.l.', armor: { e: 'G', h: 'RB', s: 'GA', t: 'RA', c: 'RB', a: 'RG', l: 'RB' },
  },
  {
    name: 'Coral Crusher', palette: 'RABG',
    board: '0...11 0.2.1. ..2..3 44..53 ..665. .7...8', channels: 'ARRRABBGB', ice: { 1: 2, 7: 1 },
    statue: '.ehhe. .hhhh. atttta .atta. .l..l.', armor: { e: 'G', h: 'RB', t: 'RG', a: 'RA', l: 'RA' },
  },
  {
    name: 'Brass Oracle', palette: 'ABRG',
    board: '...00. .1..0. 211..3 .4.5.3 64.5.. ..7.89', channels: 'GABRABABRG', ice: { 0: 2, 6: 1 },
    statue: '.e.e. .hhh. sttts atcta .ata. .l.l.', armor: { e: 'G', h: 'RB', s: 'GA', t: 'RA', c: 'RB', a: 'RG', l: 'RB' },
  },
  {
    name: 'Glacier Warden', palette: 'BAGR',
    board: '.0..11 .022.. 3.22.4 3..5.4 .6.577 8..9..', channels: 'RGRARABGBR', ice: { 2: 3, 5: 1, 9: 2 },
    statue: '..hh.. .hhhh. atttta atccta .l..l.', armor: { h: 'RA', a: 'RG', t: 'RB', c: 'RA', l: 'GA' },
  },
  {
    name: 'Sunstone Regent', palette: 'AGBR',
    board: '.000.1 ..0..1 2..3.4 2553.. ..6.77 8...9.', channels: 'RARBAGBRBR', ice: { 0: 3, 3: 1, 7: 2 },
    statue: '..e.. .hhh. sttts atcta attta .l.l.', armor: { e: 'G', h: 'RB', s: 'GB', t: 'RA', a: 'RB', c: 'GB', l: 'GA' },
  },
  {
    name: 'Ivory Locksmith', palette: 'GRAB',
    board: '0...1. 0.2.13 .42..3 54..66 5..7.8 .9.7.a', channels: 'ABBRAGRGAAR',
    ice: { 1: 1, 6: 2 }, key: '5', locked: 'B', vertical: '2', horizontal: '4',
    statue: '.hhh. sttts a.t.a atcta ll.ll', armor: { h: 'RBA', s: 'GA', t: 'RGB', a: 'RB', c: 'RGA', l: 'RA' },
  },
  {
    name: 'Cobalt Keeper', palette: 'BARG',
    board: '0..11. ..21.3 442..3 .5.6.7 85.6.. .9..aa', channels: 'BBRGGARAABR',
    ice: { 1: 2, 7: 1 }, key: '3', locked: 'B', vertical: '6', horizontal: '4',
    statue: '.ehhe. ..hh.. atttta a.tt.a ..ll..', armor: { e: 'GA', h: 'RBA', a: 'RB', t: 'RGA', l: 'GB' },
  },
  {
    name: 'Garnet Gearsmith', palette: 'RBAG',
    board: '..0.1. 2.0.13 2..4.3 .554.. 65..78 6.9.a.', channels: 'BRAGGARBABB',
    ice: { 1: 3, 5: 1, 8: 2 }, key: '2', locked: 'G', vertical: '0', horizontal: '4',
    statue: '.e.e. .hhh. sttts a.t.a atcta .l.l.', armor: { e: 'GB', h: 'RAB', s: 'RA', a: 'RGB', t: 'RB', c: 'RGA', l: 'GA' },
  },
  {
    name: 'Amber Astrologer', palette: 'AGRB',
    board: '0.11.2 0.11.2 .3..44 53.6.. .7.68. 9..a8b', channels: 'BRARGABRGGAB',
    ice: { 1: 3, 3: 2, 8: 1 }, key: '2', locked: 'G', horizontal: '45', vertical: '6',
    statue: '..e.. shhhs .ttt. atcta attta .l.l.', armor: { e: 'R', h: 'RBA', s: 'GB', t: 'RGA', c: 'RAB', a: 'RB', l: 'RA' },
  },
  {
    name: 'Mossbound Titan', palette: 'GBRA',
    board: '0..11. 02..1. .2.3.4 55.364 7..86. .9.a.b', channels: 'RRBBGARBAAAG',
    ice: { 1: 3, 4: 2, 8: 1 }, key: '0', locked: 'G', vertical: '23', horizontal: '5',
    statue: '..hhh.. .ehhhe. sstttss .a.t.a. .atcta. ..l.l..', armor: { e: 'GA', h: 'RB', s: 'GA', a: 'RB', t: 'RBA', c: 'RGA', l: 'GB' },
  },
  {
    name: 'Prism Colossus', palette: 'BRAG',
    board: '.0.11. .0.21. 3..2.4 356..4 .56.78 9..a.b', channels: 'BRGAGBRGGARB',
    ice: { 1: 3, 5: 2, 7: 1 }, key: '3', locked: 'R', vertical: '06', horizontal: '3',
    statue: '..hh.. .hhhh. stttts atccta .atta. .l..l.', armor: { h: 'RBA', s: 'R', a: 'RB', t: 'RG', c: 'RGA', l: 'GA' },
  },
  {
    name: 'Rosefire Monarch', palette: 'RAGB',
    board: '0..1.2 0.31.2 .43..5 64..75 .88.7. 9.8abc', channels: 'RBGARABRRABBG',
    ice: { 3: 3, 7: 2, 8: 1 }, key: '5', locked: 'G', vertical: '14', horizontal: '5',
    statue: '..eee.. ..hhh.. sstttss .atcta. .attta. ..l.l..', armor: { e: 'RA', h: 'RBG', s: 'RB', a: 'R', t: 'RGB', c: 'RBA', l: 'GA' },
  },
  {
    name: 'Aether Engine', palette: 'GRBA',
    board: '01..2. .13.24 5.3..4 5..667 .8.6.7 .89abc', channels: 'AABBGARGRGRBA',
    ice: { 1: 3, 3: 2, 7: 2, 8: 1 }, key: '4', locked: 'B', horizontal: '5', vertical: '23',
    statue: '.ehhe. .hhhh. stttts atccta a.tt.a ..ll..', armor: { e: 'GA', h: 'RGB', s: 'G', a: 'RB', t: 'RA', c: 'RGB', l: 'GA' },
  },
  {
    name: 'Solar Archon', palette: 'ABGR',
    board: '0.11.2 0..1.2 .34..5 634775 6..8.. .9a8bc', channels: 'ARBGGGRBBARRA',
    ice: { 1: 3, 4: 2, 7: 2, 8: 1 }, key: '4', locked: 'R', horizontal: '53', vertical: '78',
    statue: '..eee.. ..hhh.. sstttss .a.t.a. .atcta. ..l.l.. .ff.ff.', armor: { e: 'RB', h: 'RAG', s: 'R', a: 'RB', t: 'RGB', c: 'RBA', l: 'GA', f: 'GB' },
  },
  {
    name: 'Obsidian Alchemist', palette: 'BGRA',
    board: '0..1.2 0331.2 .33.4. 56..47 56.8.7 9.abcd', channels: 'BBARGABRBRRAAG',
    ice: { 1: 3, 3: 3, 6: 2, 8: 1 }, key: '7', locked: 'G', horizontal: '54', vertical: '1',
    statue: '.e.e.e. .ehhhe. sstttss .atcta. .attta. ..l.l..', armor: { e: 'RA', h: 'RGB', s: 'R', t: 'RG', a: 'RB', c: 'RBA', l: 'GA' },
  },
];

const colors: Record<string, AlchemyColor> = { R: 'red', G: 'green', B: 'blue', A: 'amber' };
const sides: GateSide[] = ['top', 'right', 'bottom', 'left'];

function buildLevel(recipe: Recipe, index: number): LevelDef {
  const channelOrder = 'RGBA';
  const color = (key: string) => colors[recipe.palette[channelOrder.indexOf(key)]];
  const statue = recipe.statue.split(' ');
  const golemVoxels: LevelDef['golemVoxels'] = [];
  for (const [y, row] of statue.entries()) {
    for (const [gx, symbol] of [...row].entries()) {
      if (symbol === '.') continue;
      const gy = statue.length - 1 - y;
      const left = gx < row.length / 2;
      const part: GolemVoxel['part'] = 'he'.includes(symbol) ? 'head'
        : 'as'.includes(symbol) ? (left ? 'arm_l' : 'arm_r')
        : 'lf'.includes(symbol) ? (left ? 'leg_l' : 'leg_r')
        : symbol === 'c' ? 'core' : 'torso';
      [...recipe.armor[symbol]].reverse().forEach((key, gz) => {
        golemVoxels.push({ id: 'v' + golemVoxels.length, gx, gy, gz, part, color: color(key) });
      });
    }
  }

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
    // Split the actual crystal count evenly, with spare shots going to the larger tiles.
    const shots = golemVoxels.filter(v => v.color === color(key)).length;
    pieces.forEach((block, j) => { block.ammo = Math.floor(shots / pieces.length) + Number(j < shots % pieces.length); });
  }
  return {
    level: index + 1, name: recipe.name, rows, cols, maxSlots: 4, blocks, gates, golemVoxels,
    tutorialHint: index === 0 ? { blockId: '0', gateId: 'top' } : undefined,
    tools: { undo: 3, melt: 1, hint: 2 },
  };
}

export const LEVELS: LevelDef[] = recipes.map(buildLevel);
export function getLevel(level: number): LevelDef {
  return LEVELS[Number.isFinite(level) ? Math.max(0, Math.min(LEVELS.length - 1, Math.trunc(level) - 1)) : 0];
}
