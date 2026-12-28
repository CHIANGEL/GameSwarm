import { buildSculpture } from './sculptures3d';
import { boundsOf, VoxelGrid } from './voxelGrid';
import type { AlchemyColor, BoardBlock, BoardGate, CellOffset, GateSide, LevelDef, QueuedBlock } from './types';

// Equal digits (then a, b) form a piece. Read colors and ice in piece ID order.
// The four sides run clockwise from the top. The fifth gate splits the right side.
interface Recipe {
  name: string;
  board: string;
  colors: string;
  ice?: string;
  key?: string;
  horizontal?: string;
  vertical?: string;
}

const recipes: Recipe[] = [
  { name: 'Berry Cream Cupcake', board: '....55 800055 88822. 66441. .66411 ..3377', colors: 'RBBABABBR' },
  { name: 'Crowned Berry Corgi', board: '33440. .3300. 22.077 221115 261.15 .66...', colors: 'RABBABAA' },
  { name: 'Rainbow Sundae', board: '6663.. .6.335 000235 .1.222 111.44 .7744.', colors: 'GGARABRA' },
  { name: 'Pineapple House', board: '.4488. ..4811 77.336 722396 220.96 ..0555', colors: 'ABRBRRAGGB' },
  { name: 'Double Waffle Cone', board: '.22... .211.. 550444 550008 533768 99.76.', colors: 'RBRAGBGGAA', ice: '0000001000' },
  { name: 'Chilly Penguin', board: '33.... 3.5266 .55222 4.0011 4.0011 4...11', colors: 'AGBBRGG', ice: '0202000' },
  { name: 'Fairy Toadstool', board: '444.77 ...522 115522 .11622 .36600 .3..0.', colors: 'GRBBGRAA', ice: '00010002' },
  { name: 'Party Tier Cake', board: '6.118. 660084 569044 5.994. 37722. 333.2.', colors: 'ARAGAGGBRR', ice: '0001000002', key: '8' },
  { name: 'Blossom Teapot', board: '6.4422. 664.22. 6..833a 11.833a 517733. 55999.0 ....900', colors: 'RGAARGGGAAB', ice: '00100010000', key: '9' },
  { name: 'Bubble Bath Duck', board: '1....4. 11..44. 1.22255 9802..5 9800666 9.0.333 .77.333', colors: 'RRBAGBGBBR', ice: '3020002000', key: '7' },
  { name: 'Starry Berry Owl', board: '.0.aa.. 000.339 622.339 66223.. 644.177 445.177 885557.', colors: 'RAGBGAGGBPB', ice: '00020001010', key: '0', horizontal: '6', vertical: '1' },
  { name: 'Rainbow Boba', board: '..7755. 400055. 4..0559 .662.39 6622233 111.83. .1..88.', colors: 'APAPPGGRAB', ice: '2200010000', key: '8', horizontal: '6', vertical: '8' },
  { name: 'Grape Kitsune', board: '..3337. 0033377 .0.99.6 ..11166 .4222bb .444255 aa88.55', colors: 'GBRBPPABAGPA', ice: '023020000000', key: 'b', horizontal: '7', vertical: '8' },
  { name: 'Fiesta Bloom', board: '.aa55.. b3.5577 b3.247. ..22411 66299.1 6689901 6.88000', colors: 'PBBAPRBBAAAG', ice: '003000200100', key: '8', horizontal: '7', vertical: '8' },
  { name: 'Candy Express', board: '7aa.111 7a39996 .332..6 44422.6 4548800 .558800 .....00', colors: 'PBAAGAPARAP', ice: '00000000113', key: '1', horizontal: '14', vertical: '5' },
  { name: 'Mini Carousel', board: '.4bbb.. 4411777 00.11.3 00.5533 022.53. .a22886 aa99986', colors: 'GBBABRPRPGBB', ice: '000300000230', key: '1', horizontal: '4b', vertical: '5' },
  { name: 'Toy Stego', board: '33111.8 33..188 3.9908. 666000. 66622.5 47.2255 47.225.', colors: 'ARAPBPPRBG', ice: '2003000001', key: '5', horizontal: '5', vertical: '12' },
  { name: 'Starburst Rocket', board: '9366bb. 936.b2. 9350022 .55.00. 8887.11 .847a11 .444a1.', colors: 'GPARAGGPBGRR', ice: '001000013000', key: 'b', horizontal: '1', vertical: '34' },
  { name: 'Sugar Castle', board: '.662229 .662229 11774.9 11..444 1100.88 5553388 .5.338.', colors: 'GGBAAGRPRB', ice: '0030100200', key: '9', horizontal: '02', vertical: '3' },
  { name: 'Grand Lucky Cat', board: '..45596 .444596 a000596 aa0111. a7.1118 .773.28 ..33228', colors: 'ABPPPRBGPPG', ice: '32001000000', key: '6', horizontal: '26', vertical: '5' },
];

const palette: Record<string, AlchemyColor> = { R: 'red', B: 'blue', A: 'amber', G: 'green', P: 'purple' };
const totals = [22, 25, 28, 30, 32, 34, 37, 39, 40, 42, 43, 45, 47, 49, 51, 52, 53, 56, 59, 62];

function footprint(pattern: string): CellOffset[] {
  return pattern.split('/').flatMap((line, dr) => [...line].flatMap((v, dc) => v === '#' ? [{ dr, dc }] : []));
}

const shapes = [
  [], [],
  ['##', '#/#'],
  ['###', '#/#/#', '##/#.', '#./##', '##/.#', '.#/##'],
  ['##/##', '#./#./##', '.#/.#/##', '###/.#.', '.##/##.', '##./.##', '#../###', '.#/##/#.', '###/..#'],
  ['##/##/#.', '#.#/###', '###/##.', '##/.#/##'],
  ['###/###', '##/##/##'],
].map(group => group.map(footprint));

// Start with the fewest pieces that can carry each remaining color. Split
// the largest shares until the desired count, reserving two cells per piece.
function makeQueue(level: number, initial: BoardBlock[], voxels: LevelDef['golemVoxels']): QueuedBlock[] {
  const remaining = new Map<AlchemyColor, number>();
  for (const v of voxels) remaining.set(v.color, (remaining.get(v.color) ?? 0) + 1);
  for (const b of initial) remaining.set(b.color, remaining.get(b.color)! - b.ammo);
  const portions = [...remaining].filter(([, n]) => n !== 0).map(([color, cells]) => {
    if (cells < 2) throw new Error('Invalid color budget on Lv ' + level + ' for ' + color);
    return { color, cells, count: Math.ceil(cells / 6), used: 0 };
  });
  const length = totals[level - 1] - initial.length;
  const minimum = portions.reduce((sum, p) => sum + p.count, 0);
  const maximum = portions.reduce((sum, p) => sum + Math.floor(p.cells / 2), 0);
  if (length < minimum || length > maximum) throw new Error('Invalid queue length on Lv ' + level);
  for (let n = minimum; n < length; n++) {
    const largest = portions.filter(p => p.cells >= (p.count + 1) * 2)
      .sort((a, b) => b.cells / b.count - a.cells / a.count)[0];
    largest.count++;
  }

  const waves = level <= 3 ? 3 : level <= 6 ? 4 : level <= 12 ? 5 : level <= 18 ? 6 : 7;
  type Piece = Pick<QueuedBlock, 'color' | 'cells'>;
  const queue: Piece[] = [];
  const cursor = shapes.map((pool, area) => (level + area) % (pool.length || 1));
  while (queue.length < length) {
    // Interleave colors through the waves instead of exhausting one fruit at a time.
    const portion = portions.filter(p => p.used < p.count)
      .sort((a, b) => (a.used + 0.5) / a.count - (b.used + 0.5) / b.count)[0];
    const left = portion.count - portion.used;
    const variation = [0, 1, -1, 0, -1, 2, -1][(level + queue.length) % 7];
    const area = Math.max(2, portion.cells - 6 * (left - 1),
      Math.min(6, portion.cells - 2 * (left - 1), Math.round(portion.cells / left) + variation));
    const cells = shapes[area][cursor[area]++ % shapes[area].length].map(p => ({ ...p }));
    queue.push({ color: portion.color, cells });
    portion.used++;
    portion.cells -= area;
  }
  if (level >= 11) {
    // Let the first wave top up the four accent colors. Once the surface
    // decorations are gone, players must reserve a slot for the outer shell.
    const accents = new Map<AlchemyColor, number>();
    for (const v of voxels) if (!v.depthFromSurface) accents.set(v.color, (accents.get(v.color) ?? 0) + 1);
    const shell = [...accents].sort((a, b) => b[1] - a[1])[0][0];
    const opening: Piece[] = [], later: Piece[] = [];
    for (const b of initial) accents.set(b.color, accents.get(b.color)! - b.ammo);
    for (const b of queue) {
      const uncovered = accents.get(b.color)!;
      // Supply one more piece while the surplus is at most a tetromino.
      if (b.color !== shell && uncovered >= -4) {
        opening.push(b);
        accents.set(b.color, uncovered - b.cells.length);
      } else later.push(b);
    }
    queue.splice(0, queue.length, ...opening, ...later);
  }
  return queue.map((b, i) => ({
    ...b, id: 'q' + i, ammo: b.cells.length, iceCount: 0, axisLock: null, hasKey: false,
    waveIndex: 1 + Math.floor(i * waves / length),
  }));
}

function buildLevel(recipe: Recipe, index: number): LevelDef {
  const level = index + 1;
  const { theme: sculptureTheme, cells } = buildSculpture(level);
  const bounds3d = boundsOf(cells);
  const depths = new VoxelGrid(cells, bounds3d).shellDepths();
  const maxDepth = Math.max(...depths);
  const golemVoxels = cells.map((cell, i) => ({
    ...cell, id: 'v' + i, depthFromSurface: depths[i], layer: maxDepth - depths[i],
  }));
  const board = recipe.board.split(' ');
  const size = board.length;
  const blocks: BoardBlock[] = [...recipe.colors].map((key, i) => {
    const id = i.toString(36);
    const squares = board.flatMap((line, r) => [...line].flatMap((s, c) => s === id ? [{ r, c }] : []));
    const r = Math.min(...squares.map(p => p.r)), c = Math.min(...squares.map(p => p.c));
    const cells = squares.map(p => ({ dr: p.r - r, dc: p.c - c }));
    return {
      id, color: palette[key], r, c, cells, ammo: cells.length,
      iceCount: Number(recipe.ice?.[i] ?? 0), hasKey: recipe.key === id,
      axisLock: recipe.horizontal?.includes(id) ? 'horizontal' : recipe.vertical?.includes(id) ? 'vertical' : null,
    };
  });
  const sides: GateSide[] = ['top', 'right', 'bottom', 'left', 'right'];
  const gateColors = level <= 2 ? 'RBAB' : level <= 10 ? 'RBAG' : 'RBAGP';
  const gates: BoardGate[] = [...gateColors].map((key, i) => {
    const side = sides[i], split = level >= 11 && side === 'right';
    return {
      id: i === 4 ? 'rightLower' : side, side, color: palette[key], locked: level >= 8 && side === 'left',
      start: split ? (i === 4 ? 4 : 0) : 1, span: split ? 3 : size - 2,
    };
  });
  return {
    level, sculptureTheme, bounds3d, fireInterval: (48 - Math.round(18 * index / 19)) / 1000,
    name: recipe.name, rows: size, cols: size, maxSlots: 4, blocks, gates, golemVoxels,
    spawnQueue: makeQueue(level, blocks, golemVoxels),
    tutorialHint: index === 0 ? { blockId: '0', gateId: 'top' } : undefined,
    tools: { undo: 3, melt: 1, hint: 2 },
  };
}

export const LEVELS: LevelDef[] = recipes.map(buildLevel);
export function getLevel(level: number): LevelDef {
  return LEVELS[Number.isFinite(level) ? Math.max(0, Math.min(LEVELS.length - 1, Math.trunc(level) - 1)) : 0];
}
