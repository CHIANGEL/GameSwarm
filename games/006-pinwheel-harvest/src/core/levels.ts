import { scoreOrders, solveExact } from './solver';
import type { CellPos, LevelDefinition } from './types';

// Each row digit is a field ID. Windmill rows identify the unique pigs
// before rotation. Golden tiles use zero-based row-major indices.
type Plot = [layout: string, windmillRows: number[], gold: number[]];

const campaign: [name: string, ...Plot][] = [
  ['First Breeze', '2033/2231/2233/2233', [1], []],
  ['Clover Corner', '0333/0033/0002/0122', [0], []],
  ['Sunny Steps', '11000/11200/11133/44433/44433', [3], []],
  ['Pond Crossing', '44111/44111/44233/00033/00003', [1], []],
  ['Meadow Gate', '555444/555444/111444/112333/110033/110033', [1], []],
  ['Golden Ears', '554433/554433/544423/114400/110000/111000', [1, 4], [4, 23]],
  ['Double Draft', '333555/333555/333122/034114/004444/004444', [0, 5], [1, 15, 30]],
  ['Brook Bend', '2222244/5222244/3311114/3331110/3333300/3333300/3333660', [5, 6], [0, 9, 23]],
  ['Haystack Hill', '1133322/1133222/0333222/4442226/4444566/4444555/4444555', [0, 3], [12, 17, 39, 42]],
  ['Mill Race', '4444455/4444455/4444412/3000112/3300000/3300000/3306660', [0, 5], [6, 15, 44, 47]],
  ['Apple Lane', '1144433/1144443/1144444/2244444/2255544/2255666/2266600', [1, 6], [4, 31, 33, 35]],
  ['Pear Grove', '4440311/4440331/4446333/2566333/5556633/5556666/5566666', [0, 4], [6, 8, 10, 30, 44]],
  ['Honeycrisp Hill', '77733333/77333336/73333666/13366666/15566666/22226604/22226600/22226600', [1, 6], [7, 12, 29, 33, 54]],
  ['Pumpkin Patch', '77110006/77110006/11111000/11112200/11122200/41222200/44533222/44333222', [1, 4], [0, 2, 15, 19, 31, 57]],
  ['Walnut Wood', '00035555/11033555/33335555/33335555/33333522/33333442/33777776/77777666', [3, 5], [12, 23, 27, 38, 50, 61]],
  ['Cider Press', '66004445/66604455/66444455/76344455/73344155/33333555/33333222/33332222', [2, 5], [2, 8, 14, 25, 51, 61]],
  ['Amber Valley', '36666677/32556677/22554447/22555444/22554444/55555114/55511114/51111104', [0, 4, 6], [0, 15, 18, 24, 41, 63]],
  ['Harvest Moon', '110688888/110688888/110088877/211184477/221144477/221144433/225555333/225555333/225553333', [4, 7], [2, 22, 33, 46, 48, 61, 72]],
  ['Windmill Ridge', '880666666/888666666/888666666/118666666/777736622/777733322/777333344/777333444/777444455', [3, 5, 8], [3, 24, 27, 30, 49, 55, 68, 74]],
  ['Grand Autumn Harvest', '111155667/111185667/118888866/118888866/111888888/044444888/044444888/333344888/333322888', [3, 7, 8], [6, 10, 13, 34, 39, 45, 50, 77, 79]],
];

// Separate layouts keep the daily rotation independent of campaign progress.
const dailyPool: Plot[] = [
  ['555122/555122/554022/333002/333000/330000', [1, 3], [15, 19, 32]],
  ['3333111/3333511/3333344/3333444/6222444/6622004/6660000', [1, 4], [13, 21, 40, 42]],
  ['55544440/55544444/55511444/55677734/55667733/56666333/56666333/52663333', [2, 6], [4, 8, 25, 37, 58]],
  ['355544/355444/331114/220114/000111/000111', [0, 3], [11, 30]],
  ['4444666/4455666/4445666/4413333/0013332/0010033/0000033', [4, 6], [2, 18, 22, 31, 45]],
  ['10000022/11110222/13300222/73366662/74666622/74666666/76666556/77666655', [0, 5], [2, 15, 16, 30, 53, 59]],
  ['111100/111000/111040/553344/553224/553222', [4, 5], [4, 13, 17]],
  ['3346600/3346666/3344666/3344466/1444426/1111422/1111522', [0, 2], [11, 31, 40, 43]],
  ['01111337/11113337/11133337/55124333/55564333/55564433/55666663/55566666', [1, 7], [7, 8, 28, 30, 41, 46]],
];

function makeLevel(id: number, name: string, [layout, windmillRows, gold]: Plot,
                   symmetry = 0, palette = 0): LevelDefinition {
  const rows = layout.split('/');
  const size = rows.length;
  function transform(r: number, c: number): CellPos {
    if (symmetry & 4) c = size - 1 - c;
    for (let turn = 0; turn < (symmetry & 3); turn++) [r, c] = [c, size - 1 - r];
    return { r, c };
  }

  const source = rows.map(row => Array.from(row, Number));
  const exact = solveExact(source);
  if (exact.solutionCount !== 1) throw new Error(`Expected one solution for ${name}`);
  const regions = rows.map(() => new Array<number>(size));
  source.forEach((row, r) => row.forEach((color, c) => {
    const p = transform(r, c);
    regions[p.r][p.c] = (color + palette) % size;
  }));
  const pigs = exact.solution.map(p => transform(p.r, p.c));
  const pinwheels = windmillRows.map(r => pigs[r]);
  const solution = pigs.sort((a, b) => a.r - b.r);
  const goldenCells = gold.map(i => transform(Math.floor(i / size), i % size));
  const scores = scoreOrders({ regions, solution, pinwheels, goldenCells });
  const tier = id === 0 ? (size === 8 ? 'orchard' : 'meadow')
    : id <= 4 ? 'tutorial' : id <= 10 ? 'meadow' : id <= 16 ? 'orchard' : 'harvest';
  return { id, name, size, tier, regions, pinwheels, goldenCells, solution, ...scores };
}

export const LEVELS = campaign.map(([name, ...plot], i) => makeLevel(i + 1, name, plot));
export const LEVEL_COUNT = LEVELS.length;

export function getLevel(id: number): LevelDefinition {
  const level = Number.isFinite(id) ? Math.trunc(id) : 1;
  return LEVELS[Math.max(1, Math.min(level, LEVEL_COUNT)) - 1];
}

export function getDailyLevel(dateStr = new Date().toISOString().slice(0, 10)): LevelDefinition {
  const timestamp = Date.parse(dateStr + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== dateStr) {
    throw new RangeError('Daily Harvest needs a valid YYYY-MM-DD date');
  }
  // Nine plots × eight orientations before any shape repeats. Both cycles
  // advance on UTC days, so local timezone and daylight saving have no effect.
  const day = timestamp / 86400000;
  const index = ((day % dailyPool.length) + dailyPool.length) % dailyPool.length;
  const cycle = Math.floor(day / dailyPool.length);
  const symmetry = (cycle + index * 3) & 7;
  const palette = (Math.floor(cycle / 8) + index * 5) >>> 0;
  const level = makeLevel(0, 'Daily Harvest', dailyPool[index], symmetry, palette);
  return { ...level, isDaily: true, dailyDate: dateStr };
}
