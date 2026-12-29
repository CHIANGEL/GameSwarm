import { buildSculpture } from './sculptures3d';
import type { VoxelGrid } from './voxelGrid';
import { SHOTS_PER_CELL } from './types';
import type { AlchemyColor, BoardBlock, BoardGate, CellOffset, GateSide, LevelDef, QueuedBlock } from './types';

const chapters = ['Sunny Bakery', 'Toy Harbor', 'Carnival Sky', 'Starlight Express', 'Wonder Kingdom'];

interface Recipe {
  lead: number;       // Advance (+) or delay (-) the main shell in the wave.
  band?: number;      // Maximum visible trim before the hidden refill.
  buried?: number;    // Opening pieces per entirely hidden flavor.
  surplus?: number;   // Trim pieces beyond the visible whole-block quota.
  turn?: number;      // Orient the filling in eighth-turns.
  filling?: number;   // Percentage of the interior occupied by pockets.
  wide?: boolean;     // Refill the wider decorative band.
}

// Row-major piece IDs, piece palette indices, gates clockwise from top
// (then lower right/left), locked colors, key ID, ice by ID, X and Y rails.
// Each layout admits a complete removal order, including locks and frost.
const designs: [string, string, Recipe][] = [
  ['Berry Cream Cupcake', '....5580005588822.66441..66411..3377 022121220 0212', { lead: 0 }],
  ['Crowned Corgi', '.58800.58.0.553316..3116..7444..7222 201301012 2031', { lead: 0 }],
  ['Chocolate Sundae', '55666.4443.1.4.3.17..3317220..7200.. 43210201 02413', { lead: 1, band: 27, buried: 1, surplus: 3, turn: 2, filling: 90 }],
  ['Honeycomb Waffle', '.0077..0.55..6615533.12.34112..4422. 20134131 21430', { lead: 4, band: 19, buried: 1, surplus: 1, turn: 7, filling: 80 }],
  ['Double Scoop', '.8881.16668111.6.00..99..0.....00572.24457222433. 0213420210 134020', { lead: 3 }],
  ['Galaxy Donut', '33.1aaa3..111a.4.4.562444556297..00.97770099.88.. 02341002210 103421 3 1 00003002', { lead: 1, band: 36, buried: 1, turn: 6 }],
  ['Mint Macaron', '..11....611.4.8611.448...00233.00.233555.23355577 103240212 430211 0 4 022', { lead: -4, band: 30, buried: 1, surplus: 3, turn: 7, filling: 70 }],
  ['Picnic Bento', '..344..733.4..722..11a22.511a6.0519.6.055988.0.99 31420421411 304211 2 8 0200003', { lead: 0, band: 36, filling: 75 }],
  ['Blossom Teapot', '336555.996.511.884..1a88444.a22.bb..227700.22...0 102433212231 304213 4 6 000300000003', { lead: 4, band: 32, surplus: 3, filling: 90 }],
  ['Castle Cake', '.3.967..39967.229.6.822..1182244118.aa011..aa055. 31204000012 143202 2 5 00012', { lead: 4, band: 30, turn: 6, filling: 80 }],
  ['Polar Penguin', '5557.88337788.33.111.666111...6022244.022.4.00... 312054100 305421 3 3 0100101 8 0', { lead: -3, band: 85, buried: 1, turn: 1, filling: 85 }],
  ['Bubble Bath Duck', '999.5aa66955a..6888..1170.22.170.2.11703..444.33. 12543002101 215043 0 8 10002001 3 7', { lead: 4, band: 48, surplus: 3, turn: 2 }],
  ['Cherry Sailboat', '4.352..443522...355..811100.811100788..0.7..66677 025134101 452301 4 6 01300003 2 1', { lead: -7, band: 12, buried: 1, surplus: 1, turn: 2, filling: 40 }],
  ['Beacon Light', '.80077288077224.9611.4.9611.43961...3.555..3..5.. 1052430210 250134 5 5 3000001003 2 7', { lead: -2, band: 60, buried: 1 }],
  ['Lagoon Whale', '666777.2.6.7..2.009992330588..3358811..54411...44 0513242000 204135 2 5 3100003 1 5', { lead: 3 }],
  ['King Crab', '.333599...559.7.1.44.711.44.7.2.448.220088.2.0666 3015240102 423501 2 3 0300300002 9 5', { lead: -1, band: 12, buried: 1, filling: 75 }],
  ['Golden Submarine', '.99.8..99.880..611.0266313026.333.2774445..7.4.55 1450230011 452130 5 8 10000031 9 4', { lead: 4, band: 13, buried: 1, surplus: 1, turn: 3, filling: 55 }],
  ['Coral Anchor', '.22288...7.88..77..33..11.369.14446900554690055.. 5240131002 043512 2 8 3013 2 7', { lead: 1, band: 48, turn: 1, wide: true }],
  ['Inky Octopus', '...3335..63355446.152446.122.70.11..7000..77..888 240135102 154320 4 6 002300002 0 6', { lead: 3, band: 12, buried: 1, surplus: 1, filling: 75 }],
  ['Pirate Ship', '.0.222.40002.64333.6641555...155.77.118.77...887. 312450002 312504 1 4 00300303 7 0', { lead: -3, band: 48, surplus: 3, turn: 6, filling: 70, wide: true }],
  ['Starry Owl', '111.33377..8.277.8822006..5.066.9554...999444.aaa 04153210000 153204 21 3 220003 3 6', { lead: -3, band: 29, buried: 0, filling: 35 }],
  ['Rainbow Boba', '.999555..9..50.111330..1..30.2844672284467.88..67 2145030021 532104 52 6 000030022 5 8', { lead: -5, band: 13, buried: 0, surplus: 1, turn: 2, filling: 75, wide: true }],
  ['Festival Fox', '.446555.44600..446600.37...8.3711.83377128....22. 510423201 230514 05 5 3010001 1 4', { lead: -4, band: 36, turn: 1, filling: 80 }],
  ['Sunset Balloon', '555.2.4335124433.12..3311..077.6.0087.6.0.88.66.. 531204112 301452 02 2 300000302 5 2', { lead: 0, band: 34, buried: 1, surplus: 1, turn: 5, filling: 55 }],
  ['Big Top', '0..588800.52283335224.111..46.6.7.4666.777....999 0315241020 421503 35 0 030000021 8 2', { lead: 3 }],
  ['Clown Car', '440077940077992....882..668823336..55.3.1.55...11 5013241100 104253 53 7 2010000003 9 7', { lead: -7, band: 16, buried: 1, surplus: 3, filling: 70 }],
  ['Golden Carousel', '.88804.771104.67.104466.....5..222.555.233..99933 4312500001 453021 41 5 110000001 3 0', { lead: 1, band: 19, turn: 3, filling: 85 }],
  ['Popcorn Party', '444.888..496662.290062229100.7..111773555.7.335.. 0324510200 031542 14 1 002103 4 9', { lead: 7, band: 12, surplus: 3, filling: 55, wide: true }],
  ['Roller Coaster', '.666888.2.611822..11..7771.....00..35550043335.44 210345231 015243 30 8 3303 3 5', { lead: -1, band: 25, buried: 0, turn: 2, filling: 75 }],
  ['Ferris Wheel', '..22.aa.8.24.a18344.7183..671933.67.955.60995..00 53102401021 150342 14 1 00020000303 5 3', { lead: -4, band: 24, surplus: 3, turn: 5 }],
  ['Fairy Toadstool', '5.22.8854.2.88542266..4.336611173....1700...7700. 140352010 501234 25 6 100103 82 74', { lead: -3, band: 41, buried: 1, surplus: 1, turn: 7, filling: 85, wide: true }],
  ['Fiesta Cactus', '.00044.5.044..5552211...211.77666..7333.88.333..8 045123001 524310 24 8 0101002 68 2', { lead: -2, band: 85, filling: 90, wide: true }],
  ['Pineapple Punch', '..5533.222553..111..4.111..400776.400.7699.888669 1254030001 340215 51 5 100000022 30 76', { lead: -5, band: 76, buried: 0, turn: 6, filling: 70 }],
  ['Candy House', '966.2.496622.49..2..4003.111003....073.555.77.888 1250430120 541023 12 6 30000303 94 72', { lead: -5, band: 29, buried: 1, turn: 6, filling: 90, wide: true }],
  ['Mint UFO', '.444555.224035.22.03..22003.776669..7.119..88819. 4301250001 253410 34 8 0100002003 86 14', { lead: 3 }],
  ['Robo Buddy', 'aa55..3.a.5533177.44411700.8.290068.29..68229.66. 51203401021 432105 20 a 0000002301 64 59', { lead: -1, band: 29, turn: 6, filling: 45, wide: true }],
  ['Moon Satellite', '99..11.9.4.117.44.117.42..375.2233850..3685000668 4021351220 041325 12 1 30300001 85 31', { lead: -2, band: 85, buried: 1, filling: 45, wide: true }],
  ['Steam Express', '...66689111.88999.5557222.3.7.2.33.7.00344..0aaa4 05123410102 412035 42 7 0003011 86 a3', { lead: -5, band: 25, buried: 1 }],
  ['Pixel Rocket', '...888..1444...11143322.55332775.99..70069.77.066 0145230120 451203 30 8 0010022 90 17', { lead: -3, band: 29, turn: 5, filling: 40 }],
  ['Star Station', '888.11.50007115522777.22.44.333.94...6.999..666.. 2541030120 215304 04 0 0102002 95 0', { lead: -4, band: 13, buried: 1, filling: 55 }],
  ['Ruby Pagoda', '.5666..5510.0.511000.2..4.8322.4.83.774483.7999.. 0124351000 140532 42 4 003000022 5 89', { lead: -2, band: 25, buried: 1, surplus: 3, turn: 2, filling: 85 }],
  ['Sapphire Knight', '333....55.6111556611.006..44.022774.822.7..88.77. 321504201 250431 50 5 00301002 82 67', { lead: -5, band: 48, buried: 1, turn: 4, filling: 85 }],
  ['Royal Airship', '883...68339966.44496.2220.7..2.077.5..00..555.111 0423150210 034125 30 7 0000230003 54 09', { lead: -4, band: 29, buried: 1, surplus: 1, turn: 6, filling: 55, wide: true }],
  ['Dream Unicorn', '788....7788.669990.661100.6611..2243..52243335544 4205130002 043215 40 3 30000102 49 52', { lead: -5, band: 85, buried: 0, turn: 2, filling: 80 }],
  ['Fire Phoenix', '44..77.433372..3330225...0885..00885111....11666. 401235120 241305 10 5 2032 41 37', { lead: 7, band: 22, buried: 1, surplus: 3, turn: 5 }],
  ['Crystal Castle', '88..555381.2..33122...112...777.00.7769900.669444 1042350021 451230 21 1 0002000021 87 92', { lead: -2, band: 19, buried: 1, turn: 6, filling: 80 }],
  ['Toy Stego', '...77762111766222100.....00..3.5008.335588444..8. 035412032 301524 30 5 31000002 86 17', { lead: -1, band: 13, buried: 1, surplus: 3, filling: 55 }],
  ['Lucky Cat', '.33000.553.1..522211.77...4.7888.446.8a.9966.aa99 23450102244 534120 53 6 0000300302 51 2a', { lead: 1, band: 85, buried: 0, surplus: 3, turn: 1, filling: 35, wide: true }],
  ['Royal Crown', '.2.....92001..92.0111933447763344.763844..6.88555 4501325135 043512 42 2 0300003003 05 82', { lead: 1, band: 36, buried: 1, surplus: 1, filling: 55 }],
  ['Mecha Dragon', '447.6.844766.8.776.88222.000..2....331.155.31115. 510234555 531042 31 7 100300003 45 16', { lead: -3, band: 85, buried: 1, turn: 4, filling: 80 }],
];

function footprint(pattern: string): CellOffset[] {
  return pattern.split('/').flatMap((line, dr) => [...line].flatMap((v, dc) => v === '#' ? [{ dr, dc }] : []));
}

const shapes = [
  [], [],
  ['##', '#/#'],
  ['###', '#/#/#', '##/#.', '#./##', '##/.#', '.#/##'],
  ['##/##', '#./#./##', '.#/.#/##', '###/.#.', '.##/##.', '##./.##', '#../###', '.#/##/#.', '###/..#'],
  ['##/##/#.', '#.#/###', '###/##.', '###/.#./.#.', '#../#../###'],
  ['###/###', '##/##/##'],
].map(group => group.map(footprint));

function readBoard(level: number, layout: string, palette: AlchemyColor[]) {
  const [map, colors, edges, locked = '', key, ice = '', x = '', y = ''] = layout.split(' ');
  const rows = level <= 4 ? 6 : 7;
  const blocks: BoardBlock[] = [...colors].map((ink, index) => {
    const id = index.toString(36);
    const points = [...map].flatMap((ch, i) => ch === id ? [{ dr: Math.floor(i / rows), dc: i % rows }] : []);
    const r = points[0].dr, c = Math.min(...points.map(p => p.dc));
    const cells = points.map(p => ({ dr: p.dr - r, dc: p.dc - c }));
    return {
      id, color: palette[+ink], r, c, cells, ammo: cells.length * SHOTS_PER_CELL,
      iceCount: Number(ice[index] ?? 0), hasKey: key === id,
      axisLock: x.includes(id) ? 'horizontal' : y.includes(id) ? 'vertical' : null,
    };
  });
  const sides: GateSide[] = ['top', 'right', 'bottom', 'left', 'right', 'left'];
  const gates: BoardGate[] = [...edges].map((ink, i) => {
    const side = sides[i], split = sides.indexOf(side) !== sides.slice(0, edges.length).lastIndexOf(side);
    return {
      id: side + (i >= 4 ? 'Lower' : ''), side, color: palette[+ink], locked: locked.includes(ink),
      start: split ? (i >= 4 ? rows - 3 : 0) : 1, span: split ? 3 : rows - 2,
    };
  });
  return { rows, cols: rows, blocks, gates };
}

type Voxels = LevelDef['golemVoxels'];
function count(voxels: Voxels, color: AlchemyColor) {
  return voxels.reduce((n, v) => n + Number(v.color === color), 0);
}

// Keep the frosting and piping separate from the filling. An accent can run
// out on the outside while a second pocket of it remains behind the shell.
// Prefer thick sections where the casing won't disturb eyes or trim.
function fillCore(voxels: Voxels, grid: VoxelGrid, palette: AlchemyColor[], blocks: BoardBlock[], relief: boolean, recipe: Recipe) {
  const inner = voxels.filter(v => v.depthFromSurface);
  const skin = voxels.filter(v => !v.depthFromSurface);
  const trim = palette.slice(1, 3).sort((a, b) => count(skin, a) - count(skin, b));
  if (recipe.wide) trim.reverse();
  // Four colors can occupy the tray together. Two (later three) start
  // completely buried. The others have outer trim and a second inner run.
  const hidden = palette.slice(3);
  const traps = [...hidden, ...trim.slice(0, 4 - hidden.length)];
  const budget = (color: AlchemyColor) => blocks.reduce((n, b) => n + (b.color === color ? b.ammo : 0), 0);

  const casing = new Map<Voxels[number], Voxels>();
  voxels.forEach((v, i) => {
    if (!v.depthFromSurface) return;
    const ring = [];
    for (let d = 0; d < 5; d++) {
      const other = voxels[grid.neighbors[i * 6 + d]];
      if (!other.depthFromSurface && traps.includes(other.color)) ring.push(other);
    }
    casing.set(v, ring);
    v.color = palette[0];
  });

  const cost = (v: Voxels[number]) => casing.get(v)!.reduce((n, a) => n + (a.accent ? 100 : 4), 0)
    - v.depthFromSurface + 0.01 * v.gy;
  inner.sort((a, b) => cost(a) - cost(b));
  const target = Math.round(inner.length * (recipe.filling ?? 65) / 100);
  if (!relief) for (const v of inner.slice(0, target)) {
    for (const neighbor of casing.get(v)!) if (!neighbor.accent) neighbor.color = palette[0];
  }
  // Keep a narrow band of the refill color on the outside. Preserve
  // facial details and the front edge of the band when thinning its back.
  if (!relief) for (const color of trim) {
    if (!traps.includes(color)) continue;
    const band = skin.filter(v => v.color === color).sort((a, b) =>
      Number(!!b.accent) - Number(!!a.accent) || b.gz - a.gz);
    const width = recipe.band ?? (palette.length === 5 ? 12 : 12 + Math.round(voxels.length / 20));
    for (const v of band.slice(width)) v.color = palette[0];
  }
  if (relief) {
    for (const v of skin.filter(v => v.color === palette[0] && !v.accent && v.gz < 0).slice(0, 12)) v.color = palette[3];
  }

  // Round the outside + filling together. The board must get either zero
  // extra cells of a color or enough to build at least one legal piece.
  const shots = SHOTS_PER_CELL;
  const smallest = palette.length === 5 ? 2 : 3;
  const pockets = [...hidden, ...trim].map(color => {
    const shell = count(skin, color), loaded = budget(color);
    const minimum = shell + (traps.includes(color) ? 2 * shots : 0);
    const cells = Math.ceil((minimum - loaded) / shots);
    const queued = cells <= 0 ? 0 : Math.max(smallest, cells);
    return { color, amount: loaded + queued * shots - shell, increment: queued ? shots : smallest * shots };
  });
  let used = pockets.reduce((n, p) => n + p.amount, 0);
  if (used > inner.length) throw new Error('Filling too small: ' + inner.length + ' < ' + used);
  // Grow the hidden wedges by whole cells, starting new refills in
  // playable groups. Leave any remainder in the primary shell color.
  while (used < target) {
    const before = used;
    for (const p of pockets) {
      if (!traps.includes(p.color) || used + p.increment > target) continue;
      used += p.increment;
      p.amount += p.increment;
      p.increment = shots;
    }
    if (before === used) break;
  }
  // Group each flavor in a wedge instead of speckling the interior.
  const angle = (v: Voxels[number]) => {
    const rad = Math.atan2(v.gz, v.gx);
    return recipe.turn ? (rad + Math.PI * (1 + recipe.turn / 4)) % (2 * Math.PI) : rad;
  };
  const filling = inner.slice(0, used).sort((a, b) => angle(a) - angle(b) || a.gy - b.gy);
  let start = 0;
  for (const { color, amount } of pockets) {
    for (let k = 0; k < amount; k++) filling[start++].color = color;
  }
  return traps;
}

function makeQueue(level: number, initial: BoardBlock[], voxels: Voxels, palette: AlchemyColor[], traps: AlchemyColor[], recipe: Recipe) {
  const pieces: { color: AlchemyColor; cells: CellOffset[]; order: number }[] = [];
  const skin = voxels.filter(v => !v.depthFromSurface);
  const size = level < 3 ? 3.4 : level <= 10 ? 4.2 : level <= 20 ? 4.9 : level <= 30 ? 5.25 : 5.8;
  const cursor = shapes.map((pool, area) => (level + area) % (pool.length || 1));
  for (const color of palette) {
    const loaded = initial.reduce((n, b) => n + (b.color === color ? b.ammo : 0), 0);
    let left = (count(voxels, color) - loaded) / SHOTS_PER_CELL;
    if (!Number.isInteger(left) || (left !== 0 && left < (level <= 10 ? 2 : 3))) {
      throw new Error('Lv ' + level + ' budget for ' + color + ': ' + left);
    }
    const shell = count(skin, color);
    const n = Math.max(Math.ceil(left / 6), Math.round(left / size));
    // Deliver enough trim to exhaust its surface and compete for tray
    // space with the still-buried colors. Interleave the rest by share.
    const quota = shell ? Math.max(1, Math.floor((shell - loaded) / SHOTS_PER_CELL / size) + (recipe.surplus ?? 2))
      : recipe.buried ?? 2;
    const opening = traps.includes(color) ? Math.min(n, quota) : 0;
    for (let i = 0; i < n; i++) {
      const rest = n - 1 - i;
      const area = Math.max(2, left - 6 * rest, Math.min(6, Math.round(left / (rest + 1)), left - 3 * rest));
      const cells = shapes[area][cursor[area]++ % shapes[area].length].map(cell => ({ ...cell }));
      const order = i < opening ? (i + 0.5) / opening - 1
        : (i - opening + 0.5) / (n - opening) - (traps.includes(color) ? 0 : recipe.lead / n);
      pieces.push({ color, cells, order });
      left -= area;
    }
  }
  const waves = Math.max(3, Math.ceil(pieces.length / 8));
  return pieces.sort((a, b) => a.order - b.order).map(({ color, cells }, i): QueuedBlock => ({
    color, cells, id: 'q' + i, ammo: cells.length * SHOTS_PER_CELL, iceCount: 0, axisLock: null, hasKey: false,
    waveIndex: 1 + Math.floor(i * waves / pieces.length),
  }));
}

function buildLevel([name, layout, recipe]: typeof designs[number], index: number): LevelDef {
  const level = index + 1;
  const chapter = (1 + Math.floor(index / 10)) as LevelDef['chapter'];
  const levelTag = level % 10 === 0 ? 'boss' : level % 5 === 4 ? 'hard' : level % 10 === 5 ? 'relief' : 'normal';
  const { theme: sculptureTheme, cells, palette, bounds3d, grid, depths } = buildSculpture(level);
  const maxDepth = Math.max(...depths);
  const golemVoxels = cells.map((cell, i) => ({
    ...cell, id: 'v' + i, depthFromSurface: depths[i], layer: maxDepth - depths[i],
  }));
  const board = readBoard(level, layout, palette);
  const traps = level <= 2 ? [] : fillCore(golemVoxels, grid, palette, board.blocks, levelTag === 'relief', recipe);
  return {
    level, chapter, chapterName: chapters[chapter - 1], levelTag, name,
    sculptureTheme, bounds3d, shotsPerCell: SHOTS_PER_CELL,
    fireInterval: level <= 10 ? 0.060 - index * 0.0004
      : level <= 30 ? 0.055 - (level - 11) * 0.00025 : 0.050 - (level - 31) * 0.0002,
    ...board, maxSlots: 4, golemVoxels,
    spawnQueue: makeQueue(level, board.blocks, golemVoxels, palette, traps, recipe),
    tutorialHint: index === 0 ? { blockId: '0', gateId: 'top' } : undefined,
    tools: { undo: 3, melt: 1, hint: 2 },
  };
}

export const LEVELS: LevelDef[] = designs.map(buildLevel);
export function getLevel(level: number): LevelDef {
  return LEVELS[Number.isFinite(level) ? Math.max(0, Math.min(LEVELS.length - 1, Math.trunc(level) - 1)) : 0];
}
