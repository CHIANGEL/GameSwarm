import type { BridgeDef, CanalEdge, ChapterDef, CottageDef, LevelDef, LevelTag, Point2D, StepRecord } from './types';

export const CHAPTERS: readonly ChapterDef[] = [
  { id: 1, name: 'LANTERN MEADOW', subtitle: 'Light the first villages', startLevel: 1, endLevel: 10 },
  { id: 2, name: 'WHIRLPOOL RAPIDS', subtitle: 'Ride the currents', startLevel: 11, endLevel: 20 },
  { id: 3, name: 'STARLIGHT LOCKS', subtitle: 'Weave the loops together', startLevel: 21, endLevel: 30 },
  { id: 4, name: 'GRAND FESTIVAL', subtitle: 'Set the sky aglow', startLevel: 31, endLevel: 40 },
];

function tagFor(level: number): LevelTag {
  if (level % 10 === 0) return 'boss';
  if (level % 10 === 5) return 'relief';
  return level % 5 === 4 ? 'hard' : 'normal';
}

type Place = [x: number, y: number];
type Effect = 2 | 3 | 4 | 5 | 6 | 7 | -2 | -3 | '×2' | '×3' | '÷2' | '÷3';
// Coordinates and bend distances use hundredths of the board. AB is two-way,
// A>B is a current. Positive bends bow right when sailing from A to B.
type Canal = [link: string, effect: Effect, bend: number];
interface Village {
  title: string;
  dock: string;
  base: number;
  stars: [target: number, two: number, three: number];
  docks: Record<string, Place>;
  canals: Canal[];
  cottages: Place[];
  trees: Place[];
}

function bridge(effect: Effect): BridgeDef {
  if (effect === '×2') return { kind: 'mul_windmill', op: 'mul', value: 2, label: effect };
  if (effect === '×3') return { kind: 'mul_lighthouse', op: 'mul', value: 3, label: effect };
  if (effect === '÷2' || effect === '÷3') {
    return { kind: 'div_whirlpool', op: 'div', value: effect === '÷2' ? 2 : 3, label: effect };
  }
  if (effect < 0) return { kind: 'sub_fog', op: 'sub', value: -effect, label: String(effect) };
  return { kind: effect < 5 ? 'add_coral' : 'add_honey', op: 'add', value: effect, label: '+' + effect };
}

function point([x, y]: Place): Point2D {
  return { x: x / 100, y: y / 100 };
}

function buildLevel(village: Village, index: number): LevelDef {
  const { title, dock, base, stars, docks, canals } = village;
  const level = index + 1;
  const nodes = Object.entries(docks).map(([id, pos]) => ({ id, ...point(pos) }));
  const midpoints: Point2D[] = [];
  const edges = canals.map(([link, effect, bend], i): CanalEdge => {
    const from = link[0], to = link.at(-1)!;
    const a = point(docks[from]), b = point(docks[to]);
    const dx = b.x - a.x, dy = b.y - a.y;
    const k = bend / (100 * Math.hypot(dx, dy));
    const ctrl = { x: (a.x + b.x) / 2 - k * dy, y: (a.y + b.y) / 2 + k * dx };
    midpoints.push({ x: (a.x + 2 * ctrl.x + b.x) / 4, y: (a.y + 2 * ctrl.y + b.y) / 4 });
    return { id: 'e' + (i + 1), from, to, ctrl, directed: link.includes('>'), bridge: bridge(effect) };
  });
  const roofs = ['coral', 'amber', 'plum'] as const;
  const cottages = village.cottages.map((pos, i): CottageDef => {
    const p = point(pos);
    const distances = midpoints.map(m => Math.hypot(p.x - m.x, p.y - m.y));
    const nearest = distances.indexOf(Math.min(...distances));
    return { id: 'c' + (i + 1), ...p, nearEdgeIds: [edges[nearest].id], roofVariant: roofs[(i + index) % 3] };
  });
  const trees = village.trees.map((pos, i) => ({ ...point(pos), scale: 0.8 + ((index + i) % 4) * 0.1 }));
  return {
    level, chapter: Math.ceil(level / 10), tag: tagFor(level), title, baseScore: base, targetScore: stars[0],
    star2Score: stars[1], star3Score: stars[2],
    startNodeId: dock, nodes, edges, cottages, trees,
  };
}

const villages: Village[] = [
  {
    title: 'Sparkle Bend', dock: 'A', base: 2, stars: [14, 16, 18],
    docks: { A: [50, 81], B: [16, 48], C: [50, 16], D: [84, 48] },
    canals: [['AB', 3, -10], ['BC', 2, -10], ['CD', 2, -10], ['DA', '×2', -10]],
    cottages: [[14, 20], [86, 20], [13, 80], [87, 80], [48, 49]],
    trees: [[23, 13], [77, 13], [35, 49], [62, 54], [25, 85], [75, 85]],
  },
  {
    title: 'Honeycomb Quay', dock: 'A', base: 2, stars: [32, 33, 38],
    docks: { A: [16, 50], B: [50, 17], C: [84, 50], D: [50, 82] },
    // Return along the +7 bank before doubling. The center cut leaves +7 until last.
    canals: [['AB', 5, -9], ['BC', 4, -9], ['CD', 7, -9], ['DA', '×2', -9], ['AC', 2, 10]],
    cottages: [[9, 18], [91, 18], [10, 87], [90, 87], [50, 33]],
    trees: [[43.7, 66], [22, 9], [24, 89], [56.3, 66], [78, 9], [76, 89]],
  },
  {
    title: 'Foggy Sails', dock: 'A', base: 2, stars: [32, 37, 43],
    docks: { A: [77, 80], B: [23, 80], C: [50, 51], D: [22, 17], E: [78, 17] },
    // The tempting +6 bank runs straight into fog. The +5 bank feeds both windmills.
    canals: [
      ['AB', 6, -9], ['BC', -3, -14], ['CD', 3, -9],
      ['DE', '×2', -4], ['EC', '×2', -9], ['CA', 5, -14],
    ],
    cottages: [[9, 13], [91, 13], [9, 89], [91, 89], [50, 66]],
    trees: [[10, 33], [90, 33], [50, 34], [10, 66], [90, 66], [14, 49], [86, 49]],
  },
  {
    title: 'Butterfly Wharf', dock: 'A', base: 2, stars: [37, 47, 50],
    docks: { A: [51, 49], B: [32, 81], C: [14, 48], D: [32, 17], E: [81, 20], F: [81, 78] },
    // The small +2 launch saves both multipliers for the returns.
    canals: [
      ['AB', '×2', -6], ['BC', 5, -6], ['CD', 2, -6], ['DA', 2, -6],
      ['AE', -3, -9], ['EF', 6, -10], ['FA', '×2', -9],
    ],
    cottages: [[9, 15], [91, 13], [13, 83], [91, 85], [35, 47], [69, 47]],
    trees: [[33, 31], [67, 13], [49, 85], [65, 85], [24, 49], [76, 57]],
  },
  {
    title: 'Swiftwater Mill', dock: 'C', base: 2, stars: [26, 38, 40],
    docks: { A: [50, 83], B: [16, 68], C: [50, 46], D: [22, 19], E: [78, 19], F: [84, 68] },
    canals: [
      ['AB', -3, -5], ['BC', '×2', -10], ['CD', '×2', -8], ['DE', 4, -7],
      ['EC', 3, -8], ['CF', 3, -10], ['FA', 2, -5],
    ],
    cottages: [[11, 31], [89, 31], [13, 85], [87, 85], [45, 63]],
    trees: [[45, 29], [59, 25], [25, 85], [59, 71], [13, 47], [87, 47]],
  },
  {
    title: 'Whirlpool Ribbons', dock: 'A', base: 2, stars: [44, 60, 76],
    docks: { A: [50, 81], B: [50, 17], C: [14, 49], D: [38, 49], E: [62, 49], F: [86, 49] },
    // The highest-scoring trail starts in the whirlpool.
    canals: [
      ['AC', 7, -11], ['CB', 3, -11], ['AD', '×2', -4], ['DB', 6, -4],
      ['AE', '÷2', 4], ['EB', 6, 4], ['AF', '×2', 11], ['FB', -2, 11],
    ],
    cottages: [[13, 23], [87, 23], [15, 79], [85, 79]],
    trees: [[33, 13], [67, 13], [29, 85], [71, 85], [27, 47], [73, 47]],
  },
  {
    title: 'Picnic Islands', dock: 'A', base: 3, stars: [33, 46, 52],
    docks: { A: [50, 49], B: [30, 79], C: [13, 49], D: [30, 19], E: [70, 19], F: [87, 49], G: [70, 79] },
    canals: [
      ['AB', '×2', -7], ['BC', 6, -6], ['CD', 5, -6], ['DA', 7, -7],
      ['AE', 7, -7], ['EF', '÷2', -6], ['FG', -2, -6], ['GA', 2, -7],
    ],
    cottages: [[11, 13], [89, 13], [13, 83], [87, 83], [33, 47], [67, 47]],
    trees: [[31, 31], [69, 31], [47, 85], [61, 85], [31, 59], [69, 59]],
  },
  {
    title: 'Three Pearls', dock: 'A', base: 3, stars: [38, 45, 49],
    docks: { A: [50, 83], B: [25, 32], C: [75, 32], D: [13, 65], E: [50, 14], F: [87, 65] },
    canals: [
      ['AD', '×2', -10], ['DB', '÷2', -8], ['BE', 5, -6], ['EC', '×2', -6], ['CF', 6, -8],
      ['FA', 4, -10], ['AB', -2, 5], ['BC', 5, 7], ['CA', 5, 5],
    ],
    cottages: [[15, 19], [85, 19], [11, 85], [89, 85], [27, 57], [73, 57]],
    trees: [[23, 13], [77, 13], [21, 85], [79, 85], [49, 47]],
  },
  {
    title: 'Clover Keys', dock: 'A', base: 3, stars: [44, 52, 54],
    docks: { A: [34, 54], B: [66, 54], C: [50, 16], D: [14, 25], E: [19, 82], F: [86, 25], G: [81, 82] },
    // D → A is the first one-way current.
    canals: [
      ['AE', 3, -6], ['ED', 7, -8], ['D>A', 6, -4], ['AC', '×2', -3], ['CB', '÷2', -3],
      ['BF', -2, -4], ['FG', '×2', -8], ['GB', 7, -6], ['BA', 2, -12],
    ],
    cottages: [[27, 15], [73, 15], [37, 85], [63, 85], [49, 75]],
    trees: [[33, 23], [67, 23], [91, 13], [9, 13]],
  },
  {
    title: 'Parade of Pies', dock: 'A', base: 3, stars: [51, 61, 65],
    docks: { A: [16, 49], B: [84, 49], C: [34, 17], D: [66, 17], E: [50, 38], F: [50, 60], G: [50, 84] },
    canals: [
      ['AC', -2, -7], ['CD', 6, -5], ['DB', '÷2', -7], ['AE', '×2', -4], ['EB', 7, -4],
      ['AF', 5, 4], ['FB', 4, 4], ['G>A', 3, -11], ['GB', '×2', 11],
    ],
    cottages: [[9, 17], [91, 17], [15, 79], [85, 79], [43, 27], [59, 27]],
    trees: [[23, 13], [77, 13], [29, 85], [71, 85], [43, 49], [59, 49]],
  },

  // Chapter 2
  {
    title: 'Beacon Bay', dock: 'B', base: 3, stars: [53, 66, 72],
    docks: { A: [50, 48], B: [14, 61], C: [33, 83], D: [67, 83], E: [86, 61], F: [15, 29], G: [50, 15], H: [85, 29] },
    // The extra west bank opens a second route into the lighthouse loop.
    canals: [
      ['AB', -3, -4], ['BC', '×2', 6], ['CD', '÷2', 5], ['DE', 2, 6], ['EA', 6, -4],
      ['A>F', 6, -6], ['FG', 3, -6], ['GH', '×3', -6], ['HA', 4, -6], ['BF', 5, -6],
    ],
    cottages: [[11, 13], [89, 13], [9, 85], [91, 85], [47, 65], [53, 31]],
    trees: [[41, 29], [89, 45], [33, 71], [65, 71], [77, 49]],
  },
  {
    title: 'Mist on the Mere', dock: 'A', base: 3, stars: [64, 72, 87],
    docks: { A: [50, 15], B: [25, 64], C: [75, 64], D: [13, 31], E: [50, 83], F: [87, 31] },
    canals: [
      ['AD', 6, 9], ['DB', 6, 7], ['BE', -3, 7], ['EC', 6, 7], ['CF', '÷3', 7],
      ['FA', '×2', 9], ['AB', 5, -4], ['BC', 7, -7], ['C>A', '×3', -4],
    ],
    cottages: [[11, 13], [89, 13], [17, 79], [83, 79], [27, 35], [73, 37]],
    trees: [[21, 13], [79, 13], [25, 85], [75, 85], [27, 45], [91, 65]],
  },
  {
    title: 'Kingfisher Crossing', dock: 'A', base: 3, stars: [68, 85, 92],
    docks: { A: [35, 49], B: [65, 49], C: [50, 15], D: [50, 83], E: [13, 22], F: [13, 76], G: [87, 22], H: [87, 76] },
    canals: [
      ['AC', 7, -4], ['C>B', 5, -4], ['BD', -2, -4], ['DA', '÷2', -4], ['AF', '×2', -4],
      ['FE', 3, -5], ['EA', 4, -4], ['BG', 5, -4], ['GH', 7, -5], ['HB', '×3', -4],
    ],
    cottages: [[25, 13], [75, 13], [27, 85], [73, 85], [49, 49]],
    trees: [[33, 21], [67, 21], [33, 77], [67, 77], [23, 47], [77, 47]],
  },
  {
    title: 'Moon Market', dock: 'A', base: 3, stars: [88, 101, 119],
    docks: { A: [50, 83], B: [50, 15], C: [15, 65], D: [15, 33], E: [38, 49], F: [62, 49], G: [85, 65], H: [85, 33] },
    canals: [
      ['AC', 4, -7], ['CD', '×3', -4], ['DB', 7, -7], ['AE', 6, -4], ['E>B', 6, -4],
      ['FA', -3, -4], ['FB', '×2', 4], ['AG', 4, 7], ['GH', 3, 4], ['HB', '÷2', 7],
    ],
    cottages: [[13, 15], [87, 15], [13, 83], [87, 83], [27, 57], [73, 57]],
    trees: [[29, 35], [71, 35], [25, 85], [75, 85], [25, 45], [75, 45]],
  },
  {
    title: 'Willow Wisps', dock: 'D', base: 3, stars: [48, 58, 85],
    docks: { A: [29, 78], B: [29, 36], C: [71, 36], D: [71, 78], E: [12, 57], F: [37, 14], G: [88, 57], H: [63, 14] },
    canals: [
      ['E>A', 6, 5], ['EB', -2, -5], ['BF', '×3', -5], ['FH', 5, -3], ['HC', 2, -5], ['CG', 2, -5],
      ['GD', 5, -5], ['AB', '÷3', 6], ['BC', 4, 8], ['CD', 7, 6], ['DA', '×2', -8],
    ],
    cottages: [[15, 21], [85, 21], [13, 85], [87, 85], [49, 57]],
    trees: [[43, 25], [59, 29], [41, 71], [59, 71], [41, 49], [59, 49]],
  },
  {
    title: 'Orchard Locks', dock: 'B', base: 3, stars: [100, 137, 157],
    docks: { A: [36, 49], B: [64, 49], C: [50, 15], D: [50, 83], E: [13, 25], F: [13, 73], G: [84, 16], H: [87, 49], I: [84, 82] },
    canals: [
      ['AC', 5, -3], ['CB', -3, -3], ['BD', 7, -3], ['DA', '×2', -3], ['AF', '×3', -3], ['FE', 3, -5],
      ['EA', 6, -3], ['G>B', '×2', 3], ['GH', '÷2', -4], ['HI', 6, -4], ['IB', 5, -3],
    ],
    cottages: [[23, 13], [71, 13], [27, 81], [67, 85], [49, 49]],
    trees: [[33, 25], [61, 15], [37, 85], [67, 75], [23, 47], [75, 49]],
  },
  {
    title: 'Dragonfly Dance', dock: 'B', base: 3, stars: [74, 84, 104],
    docks: { A: [50, 49], B: [30, 82], C: [13, 65], D: [13, 33], E: [30, 16], F: [70, 16], G: [87, 33], H: [87, 65], I: [70, 82] },
    canals: [
      ['AB', '×2', -5], ['BC', 4, -5], ['CD', '÷3', -4], ['D>E', '×3', -5], ['EA', 6, -5], ['AF', 2, -5],
      ['FG', 6, -5], ['GH', 6, -4], ['HI', -2, -5], ['IA', '×2', -5], ['BI', 2, -9],
    ],
    cottages: [[27, 37], [73, 37], [9, 85], [91, 85], [32, 59], [68, 59]],
    trees: [[43, 13], [59, 13], [44, 89], [56, 89], [27, 47], [73, 47]],
  },
  {
    title: 'Crown of Lights', dock: 'C', base: 3, stars: [137, 146, 165],
    docks: { A: [50, 83], B: [25, 36], C: [75, 36], D: [13, 63], E: [37, 15], F: [63, 15], G: [87, 63], H: [50, 46] },
    canals: [
      ['DA', 5, 10], ['BD', -3, 7], ['BE', 5, -6], ['EF', '×2', -4], ['FC', 5, -6], ['CG', 7, -7],
      ['GA', 4, -10], ['AB', '×3', 5], ['BH', '×3', 3], ['H>C', '÷3', 3], ['CA', 5, 5],
    ],
    cottages: [[11, 23], [89, 23], [11, 83], [89, 83], [27, 59], [73, 59]],
    trees: [[47, 27], [58, 25], [21, 85], [79, 85], [9, 35], [53, 35]],
  },
  {
    title: 'Lantern Regatta', dock: 'B', base: 3, stars: [180, 222, 246],
    docks: { A: [26, 25], B: [26, 73], C: [74, 25], D: [74, 73], E: [12, 49], F: [41, 49], G: [59, 49], H: [88, 49] },
    canals: [
      ['AE', 6, 6], ['EB', 4, 6], ['BF', '×2', 6], ['F>A', '×3', 6], ['CG', 7, 6], ['GD', -3, 6],
      ['CD', '×2', -2], ['DH', 3, 6], ['HC', 5, 6], ['CA', '÷2', 13], ['BD', 5, 13],
    ],
    cottages: [[15, 13], [85, 13], [13, 83], [87, 83], [49, 35]],
    trees: [[31, 13], [69, 13], [29, 85], [71, 85], [49, 61], [91, 69]],
  },
  {
    title: 'Firefly Festival', dock: 'D', base: 3, stars: [216, 265, 292],
    docks: { A: [31, 32], B: [69, 32], C: [69, 66], D: [31, 66], E: [50, 14], F: [88, 49], G: [50, 84], H: [12, 49] },
    canals: [
      ['AE', '÷2', -6], ['EB', '×3', -6], ['BF', '×3', -6], ['FC', -3, -6], ['CG', 3, -6], ['GD', 7, -6],
      ['DH', '×2', -6], ['HA', 7, -6], ['AB', 7, 5], ['C>B', 5, -5], ['CD', 4, 5],
    ],
    cottages: [[15, 17], [85, 17], [17, 77], [83, 77], [50, 45]],
    trees: [[25, 15], [75, 15], [25, 85], [75, 85]],
  },

  // Chapter 3
  {
    title: 'Comet Tail', dock: 'C', base: 3, stars: [76, 104, 112],
    docks: { A: [32, 49], B: [67, 18], C: [67, 80], D: [13, 24], E: [13, 74], F: [88, 49], G: [52, 49] },
    // The deep and shallow whirlpools sit on separate loops.
    canals: [
      ['AD', '÷3', 5], ['DE', 2, 4], ['EA', 7, 5], ['AB', 7, -13], ['BF', '÷2', -9],
      ['F>C', '×2', -9], ['CA', 7, -13], ['BG', -2, 2], ['GC', '×3', 2], ['BC', '×2', -5],
    ],
    cottages: [[33, 82], [31, 16], [89, 86], [91, 12]],
    trees: [[43, 88], [25, 88], [21, 48], [9, 88]],
  },
  {
    title: 'Sextant Basin', dock: 'D', base: 3, stars: [97, 108, 126],
    docks: { A: [15, 64], B: [85, 64], C: [50, 14], D: [50, 44], E: [50, 84], F: [16, 29], G: [84, 29] },
    canals: [
      ['AF', '÷2', -7], ['FC', '×3', -10], ['CG', 2, -10], ['GB', '×2', -7], ['BE', 5, -5], ['EA', -2, -5],
      ['AB', 4, -4], ['AD', 2, -6], ['DB', 5, -6], ['C>D', '×2', 16], ['D>C', 4, 16],
    ],
    cottages: [[13, 84], [87, 84], [9, 12], [91, 12], [49, 72]],
    trees: [[29, 34], [71, 34], [77, 88], [23, 88], [21, 46], [79, 46]],
  },
  {
    title: 'Ribbon Locks', dock: 'B', base: 3, stars: [51, 74, 102],
    docks: { A: [29, 49], B: [50, 49], C: [71, 49], D: [12, 25], E: [12, 73], F: [88, 25], G: [88, 73] },
    canals: [
      ['AD', '×3', 6], ['DE', 2, 3], ['EA', 5, 6], ['CF', 3, -6], ['FG', -2, -3],
      ['GC', '÷3', -6], ['AB', 2, 20], ['BA', '×2', 20], ['BC', '×3', 20], ['C>B', 4, 20],
    ],
    cottages: [[49, 74], [49, 20], [71, 84], [25, 88], [69, 16], [35, 76]],
    trees: [[61, 76], [33, 18], [43, 84], [59, 18], [53, 84]],
  },
  {
    title: 'Meteor Race', dock: 'C', base: 3, stars: [165, 181, 222],
    docks: { A: [18, 26], B: [82, 26], C: [82, 72], D: [18, 72], E: [50, 49], F: [50, 14], G: [50, 84] },
    canals: [
      ['F>A', 2, 4], ['FB', '×3', -4], ['BC', '×2', -10], ['CG', '×2', -4], ['GD', 6, -4], ['DA', '÷2', -10],
      ['AE', -2, 6], ['EB', 4, 6], ['CE', 6, 6], ['ED', 5, 6], ['AB', 4, 6], ['D>C', 7, -6],
    ],
    cottages: [[9, 88], [91, 88], [9, 12], [91, 12]],
    trees: [[23, 48], [77, 48], [47, 38], [23, 88]],
  },
  {
    title: 'Starboat Picnic', dock: 'C', base: 3, stars: [106, 114, 222],
    docks: { A: [15, 49], B: [70, 21], C: [70, 77], D: [36, 15], E: [86, 49], F: [36, 83] },
    canals: [
      ['AD', 5, -6], ['DB', '×3', -6], ['BE', 3, -6], ['EC', '÷2', -6], ['F>C', 6, 6],
      ['FA', '×2', -6], ['B>A', '×3', -4], ['BC', 6, 8], ['CA', -3, 4],
    ],
    cottages: [[13, 84], [87, 84], [11, 14], [89, 14], [53, 48]],
    trees: [[41, 72], [9, 74], [9, 28], [35, 30], [75, 48], [49, 24]],
  },
  {
    title: 'Glass Eel Narrows', dock: 'D', base: 3, stars: [67, 93, 127],
    docks: { A: [32, 18], B: [68, 18], C: [68, 80], D: [32, 80], E: [12, 49], F: [88, 49], G: [44, 49] },
    canals: [
      ['AB', 7, -7], ['BF', 4, -6], ['FC', '÷3', -6], ['CD', 5, -7], ['DE', '÷2', -6], ['EA', '×2', -6],
      ['AD', -2, 6], ['BC', '×3', -6], ['G>A', '×3', 6], ['GD', 3, -6], ['BC', 5, 22],
    ],
    cottages: [[13, 84], [87, 84], [9, 12], [89, 12], [51, 26], [51, 68]],
    trees: [[91, 26], [9, 26], [9, 74], [91, 74], [19, 16]],
  },
  {
    title: 'Nightjar Nest', dock: 'D', base: 3, stars: [115, 138, 168],
    docks: { A: [50, 14], B: [16, 63], C: [84, 63], D: [50, 47], E: [16, 29], F: [84, 29], G: [50, 84] },
    canals: [
      ['AE', 7, 8], ['EB', '×3', 8], ['BG', 2, 8], ['C>G', -3, -8], ['CF', '×2', 8], ['FA', '÷2', 8],
      ['AB', 4, -5], ['AC', 6, 5], ['BD', 7, 8], ['DC', 5, 8], ['DG', '×2', 1],
    ],
    cottages: [[13, 84], [87, 84], [9, 12], [91, 12]],
    trees: [[25, 36], [75, 36], [49, 36], [59, 68]],
  },
  {
    title: 'Southern Cross', dock: 'E', base: 3, stars: [104, 120, 152],
    docks: { A: [50, 15], B: [85, 49], C: [50, 83], D: [15, 49], E: [50, 49], F: [83, 18], G: [17, 80] },
    canals: [
      ['AF', '×2', -5], ['FB', 6, -5], ['BC', 7, -5], ['CG', '÷3', -5], ['GD', '×3', -5], ['A>D', 5, 5],
      ['B>A', 2, 3], ['CD', 5, -3], ['AE', '×2', 1], ['EC', -2, 1], ['BE', 6, 1], ['ED', 6, 1],
    ],
    cottages: [[83, 80], [15, 18], [59, 36], [9, 88], [59, 64]],
    trees: [[71, 88], [91, 68], [9, 30], [91, 88], [29, 12], [39, 36]],
  },
  {
    title: 'Milky Way Mills', dock: 'B', base: 3, stars: [146, 173, 220],
    docks: { A: [17, 31], B: [50, 15], C: [83, 31], D: [69, 72], E: [31, 72], F: [50, 47], G: [12, 55], H: [88, 55] },
    canals: [
      ['B>A', 7, 5], ['BC', '×2', -5], ['H>C', 7, -4], ['HD', -3, -3], ['DE', '÷2', -18], ['EG', '×2', -4],
      ['GA', 7, 4], ['BF', 5, 2], ['FC', 4, 2], ['DF', '×3', 6], ['FE', 5, 6], ['DE', 4, 10],
    ],
    cottages: [[13, 82], [87, 82], [33, 38], [89, 12], [9, 12], [73, 50]],
    trees: [[25, 48], [27, 88], [73, 88], [59, 28], [19, 12]],
  },
  {
    title: 'The Astronomer', dock: 'A', base: 3, stars: [182, 234, 282],
    docks: { A: [50, 25], B: [76, 42], C: [66, 71], D: [34, 71], E: [24, 42], F: [83, 18], G: [17, 18] },
    // Five linked locks, with parallel channels along the lower arc.
    canals: [
      ['AF', 6, -6], ['FB', '÷3', -6], ['BC', 2, -21], ['CD', '×2', -19], ['DE', -3, -21], ['EG', 2, -6],
      ['G>A', '×2', -6], ['AB', 3, 9], ['C>B', '×3', -9], ['CD', 2, 9], ['DE', 7, 9], ['EA', 6, 9],
    ],
    cottages: [[15, 82], [85, 82], [49, 48], [9, 42]],
    trees: [[29, 88], [71, 88], [29, 30], [71, 30]],
  },

  // Chapter 4
  {
    title: 'Silk Kite Quay', dock: 'D', base: 3, stars: [182, 218, 278],
    docks: { A: [50, 14], B: [82, 42], C: [50, 72], D: [18, 42], E: [84, 74], F: [16, 74], G: [50, 47] },
    canals: [
      ['AB', 5, -19], ['BE', -3, -8], ['EC', '×3', -9], ['CF', -2, -9], ['F>D', '÷2', -8], ['DA', '×2', -18],
      ['BC', 3, -12], ['D>C', '×3', 12], ['BG', 7, -2], ['GA', 6, 17], ['AG', 3, 16], ['GD', 7, -2],
    ],
    cottages: [[11, 14], [89, 14], [49, 88], [9, 88]],
    trees: [[43, 58], [91, 88], [57, 58], [33, 30]],
  },
  {
    title: 'Rain Drum Walk', dock: 'B', base: 3, stars: [120, 144, 196],
    docks: { A: [16, 31], B: [52, 30], C: [84, 58], D: [32, 76], E: [13, 60], F: [81, 22], G: [59, 84] },
    canals: [
      ['B>A', '×3', 20], ['BF', '×2', -8], ['FC', 6, -8], ['CG', 4, -8], ['GD', -2, -8], ['DE', -3, -15],
      ['EA', 5, -6], ['AB', '÷2', 11], ['BC', 7, -6], ['AD', '×2', -2], ['CD', 5, 8],
    ],
    cottages: [[41, 52], [87, 84], [9, 12], [9, 88], [53, 12]],
    trees: [[55, 46], [61, 72], [91, 12], [25, 88], [91, 74], [65, 50]],
  },
  {
    title: 'Pinwheel Fair', dock: 'C', base: 3, stars: [191, 238, 257],
    docks: { A: [28, 24], B: [75, 25], C: [72, 74], D: [25, 73], E: [50, 49], F: [12, 45], G: [88, 53] },
    canals: [
      ['B>A', 5, 8], ['BG', 7, -8], ['GC', -3, -12], ['D>C', 4, 8], ['DF', '×3', -8], ['FA', '×2', -12],
      ['BC', 5, 8], ['DA', 3, 8], ['AE', 2, -7], ['EC', 5, 7], ['BE', '÷3', 6], ['ED', '×2', -6],
    ],
    cottages: [[89, 86], [91, 12], [9, 86], [9, 12], [51, 30], [49, 88]],
    trees: [[29, 88], [69, 88], [21, 40], [79, 48], [19, 88]],
  },
  {
    title: 'Dragon Gate', dock: 'B', base: 3, stars: [95, 132, 144],
    docks: { A: [13, 49], B: [50, 16], C: [87, 49], D: [50, 82], E: [37, 49], F: [63, 49], G: [17, 19], H: [83, 79] },
    canals: [
      ['AG', '÷3', -6], ['GB', 7, -7], ['BC', '÷2', -27], ['CH', -3, -6], ['HD', 7, -8], ['DA', -2, -27],
      ['EB', '×2', -6], ['BC', 2, 6], ['D>F', '×3', 6], ['DA', 7, 6], ['AE', '×2', -15], ['F>C', 4, 15],
    ],
    cottages: [[9, 88], [51, 40], [91, 12], [73, 70]],
    trees: [[49, 56], [29, 26], [91, 88], [49, 66]],
  },
  {
    title: 'Ginger Snap', dock: 'A', base: 3, stars: [98, 114, 144],
    docks: { A: [17, 30], B: [83, 30], C: [83, 68], D: [17, 68], E: [50, 14], F: [50, 84] },
    canals: [
      ['AE', '÷3', -11], ['EB', '×3', -11], ['BC', 2, -8], ['CF', '×2', -11], ['FD', -2, -11],
      ['DA', '×2', -8], ['AB', 6, -6], ['B>A', '×2', -23], ['CD', 5, -6], ['CD', 3, 23],
    ],
    cottages: [[9, 88], [89, 88], [9, 12], [91, 12], [25, 50]],
    trees: [[75, 48], [19, 88], [13, 78], [79, 88], [91, 78], [81, 12]],
  },
  {
    title: 'Midnight Masque', dock: 'D', base: 3, stars: [147, 180, 263],
    docks: { A: [13, 49], B: [35, 19], C: [65, 79], D: [87, 49], E: [38, 49], F: [62, 49] },
    canals: [
      ['AB', '÷2', -19], ['D>B', '×2', 10], ['DC', '×3', -13], ['CA', -3, -29], ['AE', 4, 9], ['EB', 4, -10],
      ['DF', 7, -7], ['F>C', 2, -2], ['EC', 3, 10], ['BF', 4, 2], ['EF', '×3', 7],
    ],
    cottages: [[81, 20], [13, 84], [89, 86], [9, 12], [33, 62], [59, 12]],
    trees: [[91, 12], [91, 28], [73, 12], [23, 88], [23, 38]],
  },
  {
    title: 'Sky Lanterns', dock: 'C', base: 3, stars: [97, 108, 130],
    docks: { A: [50, 16], B: [78, 41], C: [64, 79], D: [36, 79], E: [22, 41], F: [50, 44], G: [12, 68], H: [88, 68] },
    canals: [
      ['AB', 6, -15], ['BH', '×2', -8], ['HC', 3, -12], ['CD', 3, -8], ['DG', '×2', -12], ['GE', '÷3', -8],
      ['EA', 6, -15], ['BF', 3, -5], ['FC', 5, -4], ['D>F', '×3', -4], ['FE', -3, -5], ['BE', 7, 22],
    ],
    cottages: [[13, 16], [87, 16], [27, 58], [73, 58]],
    trees: [[9, 28], [91, 28], [9, 88], [91, 88]],
  },
  {
    title: 'Dancing Embers', dock: 'D', base: 3, stars: [138, 156, 198],
    docks: { A: [16, 16], B: [50, 16], C: [16, 49], D: [50, 49], E: [84, 49], F: [16, 82], G: [50, 82], H: [84, 82] },
    canals: [
      ['AB', '×3', 8], ['BD', 3, -8], ['DG', 3, -8], ['GF', '÷3', -7], ['F>C', -3, -7], ['CA', 5, -7],
      ['CD', 4, -8], ['DE', '×2', -7], ['EH', 3, 8], ['HG', '×3', -7], ['CG', 6, -8],
    ],
    cottages: [[71, 24], [67, 64], [25, 70], [25, 32], [91, 12]],
    trees: [[85, 28], [81, 18], [71, 12], [41, 32], [77, 34], [91, 66]],
  },
  {
    title: 'Clocktower Chimes', dock: 'A', base: 3, stars: [205, 236, 324],
    docks: { A: [29, 19], B: [71, 19], C: [86, 49], D: [71, 79], E: [29, 79], F: [14, 49], G: [50, 49] },
    canals: [
      ['AB', 7, -8], ['C>B', '×2', 8], ['CD', -3, -8], ['DE', 3, -10], ['EF', 2, -8], ['FA', '÷3', -8],
      ['AG', 6, -8], ['GD', 4, -13], ['BG', '×3', -8], ['GE', '×2', 13], ['DE', 7, 23],
    ],
    cottages: [[31, 40], [11, 86], [89, 86], [91, 12], [9, 12], [73, 46]],
    trees: [[53, 26], [25, 54], [9, 76], [91, 76], [9, 28]],
  },
  {
    title: 'Finale of Sparks', dock: 'C', base: 3, stars: [220, 270, 502],
    docks: { A: [13, 29], B: [87, 29], C: [50, 84], D: [50, 34], E: [33, 59], F: [67, 59] },
    // Six four-way junctions. Save the four amplifiers for one last run.
    canals: [
      ['AB', '×3', -18], ['BC', 3, -28], ['CA', 6, -28], ['DF', 2, -4], ['FE', '×2', 4], ['ED', 4, -4],
      ['A>D', '÷2', 2], ['DB', 7, 2], ['BF', '×2', -2], ['F>C', -2, 2], ['CE', '÷3', 2], ['EA', '×3', -2],
    ],
    cottages: [[13, 84], [87, 84], [9, 12], [91, 12]],
    trees: [[23, 88], [77, 88], [9, 74], [91, 74]],
  },
];

export const LEVELS: LevelDef[] = villages.map(buildLevel);

// The browser can resume a completed Night or a pending deal on its original
// circuit. Keep just the old rules and reuse the village coordinates.
const v3Original: Record<number, { stars: Village['stars']; effects: Record<number, Effect> }> = {
  7: { stars: [33, 42, 48], effects: { 4: 4, 8: '×2' } },
  10: { stars: [51, 67, 75], effects: { 1: 7, 5: -2 } },
  18: { stars: [121, 146, 165], effects: {} },
  39: { stars: [205, 244, 264], effects: { 1: '÷2', 6: '×2' } },
  40: { stars: [220, 268, 466], effects: { 2: 2 } },
};

export function previousV3Circuit(level: number): LevelDef | undefined {
  if (!Number.isInteger(level) || level < 1 || level > villages.length) return;
  const village = villages[level - 1];
  const original = v3Original[level];
  const canals = village.canals.map(([link, effect, bend], i): Canal =>
    [link, original?.effects[i + 1] ?? effect, bend]);
  const board = buildLevel({ ...village, canals, stars: original?.stars ?? village.stars }, level - 1);
  return { ...board, legacyCharms: true };
}

const v2Circuits: [dock: string, stars: Village['stars'], canals: Canal[]][] = [
  ['A', [35, 40, 42], [['AB', 6, -9], ['BC', '×2', -14], ['CD', 5, -9], ['DE', '×2', -4], ['EC', -3, -9], ['CA', 3, -14]]],
  ['A', [40, 48, 52], [['AB', -3, -6], ['BC', 5, -6], ['CD', 6, -6], ['DA', -2, -6], ['AE', '×2', -9], ['EF', '×2', -10], ['FA', 4, -9]]],
  ['C', [45, 54, 56], [['AB', 6, -5], ['BC', 4, -10], ['CD', -3, -8], ['DE', 5, -7], ['EC', '×2', -8], ['CF', 2, -10], ['FA', '×2', -5]]],
  ['A', [48, 55, 60], [['AC', '÷2', -11], ['CB', 7, -11], ['AD', -3, -4], ['DB', 6, -4], ['AE', '×2', 4], ['EB', 3, 4], ['AF', '×2', 11], ['FB', 4, 11]]],
  ['A', [51, 57, 62], [['AB', '×2', -7], ['BC', 5, -6], ['CD', 4, -6], ['DA', '÷2', -7], ['AE', -2, -7], ['EF', 7, -6], ['FG', 6, -6], ['GA', '×2', -7]]],
  ['A', [53, 58, 66], [['AD', 4, -10], ['DB', -2, -8], ['BE', '×2', -6], ['EC', '×2', -6], ['CF', 4, -8], ['FA', 2, -10], ['AB', 6, 5], ['BC', '÷2', 7], ['CA', 5, 5]]],
  ['A', [56, 65, 74], [['AE', 4, -6], ['ED', 5, -8], ['D>A', '×2', -4], ['AC', '×2', -3], ['CB', 5, -3], ['BF', '÷2', -4], ['FG', 3, -8], ['GB', 6, -6], ['BA', -2, -12]]],
  ['A', [60, 72, 84], [['AC', 6, -7], ['CD', -3, -5], ['DB', 5, -7], ['AE', '×2', -4], ['EB', '×2', -4], ['AF', 6, 4], ['FB', '÷2', 4], ['G>A', 4, -11], ['GB', 5, 11]]],
  ['A', [70, 80, 87], [['AB', -3, -4], ['BC', '÷2', 6], ['CD', 3, 5], ['DE', 4, 6], ['EA', '×2', -4], ['AF', 5, -6], ['FG', 6, -6], ['GH', 4, -6], ['H>A', '×3', -6]]],
  ['B', [75, 99, 102], [['AD', 3, 9], ['DB', '×3', 7], ['BE', 7, 7], ['EC', '×2', 7], ['CF', '÷3', 7], ['F>A', 5, 9], ['AB', -2, -4], ['BC', 4, -7], ['CA', 6, -4]]],
  ['B', [80, 92, 105], [['AC', -3, -4], ['CB', '÷3', -4], ['BD', 4, -4], ['DA', 2, -4], ['AF', 3, -4], ['FE', 5, -5], ['EA', '×2', -4], ['BG', 6, -4], ['GH', 7, -5], ['H>B', '×3', -4]]],
  ['A', [86, 102, 116], [['AC', -2, -7], ['CD', 4, -4], ['DB', 3, -7], ['AE', 4, -4], ['EB', '÷2', -4], ['F>A', '×2', -4], ['FB', 5, 4], ['AG', '×3', 7], ['GH', 6, 4], ['HB', 7, 7]]],
  ['A', [94, 105, 120], [['AE', -3, -5], ['EB', -2, -5], ['BF', 4, -5], ['FH', 4, -3], ['H>C', 7, -5], ['CG', 6, -5], ['GD', '×3', -5], ['AB', '×2', 6], ['BC', 6, 8], ['CD', 5, 6], ['DA', '÷3', -8]]],
  ['B', [100, 114, 126], [['AC', 6, -3], ['CB', '÷2', -3], ['BD', -3, -3], ['DA', 7, -3], ['AF', 3, -3], ['FE', '×2', -5], ['E>A', 3, -3], ['BG', '×3', -3], ['GH', 5, -4], ['HI', 6, -4], ['IB', 4, -3]]],
  ['I', [120, 140, 162], [['AB', '×3', -5], ['BC', -2, -5], ['CD', 3, -4], ['DE', 4, -5], ['EA', '÷3', -5], ['AF', 6, -5], ['FG', '×2', -5], ['GH', 7, -4], ['HI', 5, -5], ['I>A', 2, -5], ['BI', '×2', -9]]],
  ['A', [140, 158, 188], [['D>A', -3, 10], ['BD', 5, 7], ['BE', '×2', -6], ['EF', '×3', -4], ['FC', -2, -6], ['CG', 6, -7], ['GA', '×2', -10], ['AB', 7, 5], ['BH', 3, 3], ['HC', '÷2', 3], ['CA', 4, 5]]],
  ['B', [165, 188, 204], [['AE', 4, 6], ['E>B', '×3', 6], ['AB', 4, 2], ['BF', '×2', 6], ['FA', 6, 6], ['CG', 5, 6], ['GD', '×2', 6], ['CD', '÷3', -2], ['DH', 7, 6], ['HC', 3, 6], ['C>A', -3, 13], ['BD', 2, 13]]],
  ['D', [186, 213, 276], [['AE', '÷2', -6], ['EB', '÷3', -6], ['BF', 7, -6], ['F>C', 6, -6], ['CG', '×2', -6], ['GD', 4, -6], ['DH', '×2', -6], ['HA', 5, -6], ['AB', -3, 5], ['BC', 5, 5], ['C>D', '×3', 5], ['DA', 6, 5]]],
];

// The last v1 release used the v2 banks except for Night 17's final link.
const previousNights: [stars: Village['stars'], effects: Effect[], currents: number[]][] = [
  [[13, 15, 18], [3, 2, 2, '×2'], []],
  [[27, 30, 33], [5, 2, 6, '×2', 3], []],
  [[33, 40, 44], [6, '×2', 3, 2, '×2', 2], []],
  [[37, 40, 45], [6, '×2', 5, 4, '×2', -3, -2], [1]],
  [[57, 64, 70], [5, '×2', 3, 6, '×2', 2, 4], [5]],
  [[69, 77, 92], [4, 6, 3, '×2', 2, 5, '×2', 3], [2]],
  [[73, 81, 89], [4, 7, 3, '×2', 2, 6, 3, '×2'], [8]],
  [[79, 92, 100], [6, 3, '×2', 4, 5, '×2', 3, 4, 2], [2]],
  [[83, 86, 95], [4, 5, '×2', 6, 4, 3, '×2', 2, 5], [3]],
  [[87, 97, 110], [5, '×2', 6, 2, 4, 5, 3, '×2', 6], [3, 8]],
  [[94, 105, 128], [4, '×2', 6, 5, 2, 3, 3, '×3', 4], [9]],
  [[104, 120, 150], [6, 4, -2, 5, '×2', 3, 7, '×3', 2], [6]],
  [[113, 135, 162], [6, 4, 4, '×2', 5, 3, '×3', 7, -3, 2], [10]],
  [[117, 132, 170], [7, 4, '×2', 3, 6, -2, 5, '×3', 4, 2], [3, 6]],
  [[127, 144, 168], [4, -3, 7, '×2', 3, 6, '×3', 5, 4, -2, 6], [5]],
  [[133, 148, 165], [3, '×3', 3, -3, 6, '×2', 5, 4, -2, 7, 6], [7]],
  [[150, 174, 190], [6, '×2', -2, 3, '×2', 5, 2, -3, 7, '×3'], [10]],
  [[165, 205, 247], [5, '×2', -2, 3, '×2', 7, 4, 3, 6, -3, '×3'], [1, 2]],
  [[204, 230, 250], [4, '×2', -3, 6, 3, 7, -2, '×3', 2, '×2', 5, 4], [2, 11]],
  [[235, 258, 285], [7, '×2', 4, -3, '×2', 5, 6, -2, 4, 3, '×3', 5], [4, 11]],
];

export function previousCircuit(level: number, steps: StepRecord[]): LevelDef | undefined {
  const board = previousV1OrV2Circuit(level, steps);
  if (board) board.legacyCharms = true;
  return board;
}

function previousV1OrV2Circuit(level: number, steps: StepRecord[]): LevelDef | undefined {
  if (!Number.isInteger(level) || level < 1 || level > previousNights.length || !Array.isArray(steps)) return;
  const index = level - 1;
  let village = villages[index];
  if (level >= 3) {
    const [dock, stars, canals] = v2Circuits[level - 3];
    village = { ...village, dock, stars, canals };
    // Save format 1 spans multiple releases. Bridge labels include any
    // charm bonuses after the base operation. Whirlpools debuted in v2.
    const marker = level === 3 ? ['e3', '+5'] : level === 4 ? ['e1', '-3'] : ['e1', '+6'];
    const v2 = level >= 6 ? steps.some(s => s?.deltaLabel?.startsWith('÷'))
      : steps.some(s => s?.edgeId === marker[0] && s.deltaLabel?.startsWith(marker[1]));
    if (v2) return buildLevel(village, index);
  }
  // These earlier layouts predate the last v1 campaign. Use the saved
  // endpoints to distinguish the pentagons and hexagon from later boards.
  const step = (id: string) => steps.find(s => s?.edgeId === id);
  const touchesC = (s?: StepRecord) => s?.fromNodeId === 'C' || s?.toNodeId === 'C';
  if (level === 2 && !touchesC(step('e5'))) {
    const original = step('e5')?.deltaLabel === '×2';
    return buildLevel({
      ...villages[1], stars: original ? [19, 23, 28] : [23, 25, 28],
      docks: { A: [50, 82], B: [85, 58], C: [71, 21], D: [29, 21], E: [15, 58] },
      canals: [['AB', 5, 9], ['BC', 2, 8], ['CD', 3, 7], ['DE', original ? 2 : '×2', 8], ['EA', original ? '×2' : 4, 9]],
      cottages: [[87, 17], [13, 17], [85, 81], [15, 81], [61, 51], [41, 46]],
      trees: [[63, 35], [33, 34], [69, 85], [31, 85], [73, 54], [29, 51]],
    }, 1);
  }
  if (level === 3 && !touchesC(step('e6'))) return buildLevel({
    ...villages[2], stars: [29, 36, 44],
    docks: { A: [50, 82], B: [17, 64], C: [17, 32], D: [50, 15], E: [83, 32], F: [83, 64] },
    canals: [['AB', 4, -8], ['BC', 2, -7], ['CD', '×2', -7], ['DE', 3, -7], ['EF', 3, -7], ['FA', '×2', -8]],
    cottages: [[13, 15], [87, 15], [15, 83], [85, 83], [46, 43], [64, 55]],
    trees: [[36, 37], [61, 35], [45, 67], [75, 85], [29, 51], [74, 44]],
  }, 2);
  if (level === 4 && !step('e1')?.deltaLabel?.startsWith('+6')) {
    // Only the undirected original allowed F → E. Forward saves also
    // replay on the later E → F current, which has the same arithmetic.
    const reverse = step('e6')?.fromNodeId === 'F';
    return buildLevel({
      ...villages[3], stars: [40, 48, 56],
      canals: [
        ['AB', 3, -6], ['BC', 5, -6], ['CD', 2, -6], ['DA', '×2', -6],
        ['AE', 4, -9], [reverse ? 'EF' : 'E>F', '×2', -10], ['FA', 2, -9],
      ],
    }, 3);
  }

  const [stars, effects, currents] = previousNights[index];
  const canals = effects.map((effect, i): Canal => {
    const [link, , bend] = village.canals[i];
    const endpoints = link.replace('>', '');
    return [currents.includes(i + 1) ? endpoints.split('').join('>') : endpoints, effect, bend];
  });
  return buildLevel({ ...village, dock: level === 17 ? 'A' : village.dock, stars, canals }, index);
}
