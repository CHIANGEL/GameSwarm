import type { BridgeDef, CanalEdge, CottageDef, LevelDef, Point2D, StepRecord } from './types';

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
    level, chapter: Math.ceil(level / 3), title, baseScore: base, targetScore: stars[0],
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
    title: 'Foggy Sails', dock: 'A', base: 2, stars: [35, 40, 42],
    docks: { A: [77, 80], B: [23, 80], C: [50, 51], D: [22, 17], E: [78, 17] },
    // Double the upper bank before the fog rolls in.
    canals: [
      ['AB', 6, -9], ['BC', '×2', -14], ['CD', 5, -9],
      ['DE', '×2', -4], ['EC', -3, -9], ['CA', 3, -14],
    ],
    cottages: [[9, 13], [91, 13], [9, 89], [91, 89], [50, 66]],
    trees: [[10, 33], [90, 33], [50, 34], [10, 66], [90, 66], [14, 49], [86, 49]],
  },
  {
    title: 'Butterfly Wharf', dock: 'A', base: 2, stars: [40, 48, 52],
    docks: { A: [51, 49], B: [32, 81], C: [14, 48], D: [32, 17], E: [81, 20], F: [81, 78] },
    // Taking -3 at launch only costs the two lights already on board.
    canals: [
      ['AB', -3, -6], ['BC', 5, -6], ['CD', 6, -6], ['DA', -2, -6],
      ['AE', '×2', -9], ['EF', '×2', -10], ['FA', 4, -9],
    ],
    cottages: [[9, 15], [91, 13], [13, 83], [91, 85], [35, 47], [69, 47]],
    trees: [[33, 31], [67, 13], [49, 85], [65, 85], [24, 49], [76, 57]],
  },
  {
    title: 'Swiftwater Mill', dock: 'C', base: 2, stars: [45, 54, 56],
    docks: { A: [50, 83], B: [16, 68], C: [50, 46], D: [22, 19], E: [78, 19], F: [84, 68] },
    canals: [
      ['AB', 6, -5], ['BC', 4, -10], ['CD', -3, -8], ['DE', 5, -7],
      ['EC', '×2', -8], ['CF', 2, -10], ['FA', '×2', -5],
    ],
    cottages: [[11, 31], [89, 31], [13, 85], [87, 85], [45, 63]],
    trees: [[45, 29], [59, 25], [25, 85], [59, 71], [13, 47], [87, 47]],
  },
  {
    title: 'Whirlpool Ribbons', dock: 'A', base: 2, stars: [48, 55, 60],
    docks: { A: [50, 81], B: [50, 17], C: [14, 49], D: [38, 49], E: [62, 49], F: [86, 49] },
    // Without charms, every winning route from A takes the whirlpool first.
    canals: [
      ['AC', '÷2', -11], ['CB', 7, -11], ['AD', -3, -4], ['DB', 6, -4],
      ['AE', '×2', 4], ['EB', 3, 4], ['AF', '×2', 11], ['FB', 4, 11],
    ],
    cottages: [[13, 23], [87, 23], [15, 79], [85, 79]],
    trees: [[33, 13], [67, 13], [29, 85], [71, 85], [27, 47], [73, 47]],
  },
  {
    title: 'Picnic Islands', dock: 'A', base: 3, stars: [51, 57, 62],
    docks: { A: [50, 49], B: [30, 79], C: [13, 49], D: [30, 19], E: [70, 19], F: [87, 49], G: [70, 79] },
    canals: [
      ['AB', '×2', -7], ['BC', 5, -6], ['CD', 4, -6], ['DA', '÷2', -7],
      ['AE', -2, -7], ['EF', 7, -6], ['FG', 6, -6], ['GA', '×2', -7],
    ],
    cottages: [[11, 13], [89, 13], [13, 83], [87, 83], [33, 47], [67, 47]],
    trees: [[31, 31], [69, 31], [47, 85], [61, 85], [31, 59], [69, 59]],
  },
  {
    title: 'Three Pearls', dock: 'A', base: 3, stars: [53, 58, 66],
    docks: { A: [50, 83], B: [25, 32], C: [75, 32], D: [13, 65], E: [50, 14], F: [87, 65] },
    canals: [
      ['AD', 4, -10], ['DB', -2, -8], ['BE', '×2', -6], ['EC', '×2', -6], ['CF', 4, -8], ['FA', 2, -10],
      ['AB', 6, 5], ['BC', '÷2', 7], ['CA', 5, 5],
    ],
    cottages: [[15, 19], [85, 19], [11, 85], [89, 85], [27, 57], [73, 57]],
    trees: [[23, 13], [77, 13], [21, 85], [79, 85], [49, 47]],
  },
  {
    title: 'Clover Keys', dock: 'A', base: 3, stars: [56, 65, 74],
    docks: { A: [34, 54], B: [66, 54], C: [50, 16], D: [14, 25], E: [19, 82], F: [86, 25], G: [81, 82] },
    // The first current lets the boat return from D but never enter D from A.
    canals: [
      ['AE', 4, -6], ['ED', 5, -8], ['D>A', '×2', -4], ['AC', '×2', -3], ['CB', 5, -3],
      ['BF', '÷2', -4], ['FG', 3, -8], ['GB', 6, -6], ['BA', -2, -12],
    ],
    cottages: [[27, 15], [73, 15], [37, 85], [63, 85], [49, 75]],
    trees: [[33, 23], [67, 23], [91, 13], [9, 13]],
  },
  {
    title: 'Parade of Pies', dock: 'A', base: 3, stars: [60, 72, 84],
    docks: { A: [16, 49], B: [84, 49], C: [34, 17], D: [66, 17], E: [50, 38], F: [50, 60], G: [50, 84] },
    canals: [
      ['AC', 6, -7], ['CD', -3, -5], ['DB', 5, -7], ['AE', '×2', -4], ['EB', '×2', -4],
      ['AF', 6, 4], ['FB', '÷2', 4], ['G>A', 4, -11], ['GB', 5, 11],
    ],
    cottages: [[9, 17], [91, 17], [15, 79], [85, 79], [43, 27], [59, 27]],
    trees: [[23, 13], [77, 13], [29, 85], [71, 85], [43, 49], [59, 49]],
  },
  {
    title: 'Beacon Bay', dock: 'A', base: 3, stars: [70, 80, 87],
    docks: { A: [50, 48], B: [14, 61], C: [33, 83], D: [67, 83], E: [86, 61], F: [15, 29], G: [50, 15], H: [85, 29] },
    // The lighthouse triples the whole lower loop on the way back to A.
    canals: [
      ['AB', -3, -4], ['BC', '÷2', 6], ['CD', 3, 5], ['DE', 4, 6], ['EA', '×2', -4],
      ['AF', 5, -6], ['FG', 6, -6], ['GH', 4, -6], ['H>A', '×3', -6],
    ],
    cottages: [[11, 13], [89, 13], [9, 85], [91, 85], [47, 65], [53, 31]],
    trees: [[41, 29], [89, 45], [33, 71], [65, 71], [17, 47], [77, 49]],
  },
  {
    title: 'Mist on the Mere', dock: 'B', base: 3, stars: [75, 99, 102],
    docks: { A: [50, 15], B: [25, 64], C: [75, 64], D: [13, 31], E: [50, 83], F: [87, 31] },
    // Approach the first ÷3 via the short central crossing.
    canals: [
      ['AD', 3, 9], ['DB', '×3', 7], ['BE', 7, 7], ['EC', '×2', 7], ['CF', '÷3', 7], ['F>A', 5, 9],
      ['AB', -2, -4], ['BC', 4, -7], ['CA', 6, -4],
    ],
    cottages: [[11, 13], [89, 13], [17, 79], [83, 79], [27, 35], [73, 37]],
    trees: [[21, 13], [79, 13], [25, 85], [75, 85], [27, 45], [91, 65]],
  },
  {
    title: 'Kingfisher Crossing', dock: 'B', base: 3, stars: [80, 92, 105],
    docks: { A: [35, 49], B: [65, 49], C: [50, 15], D: [50, 83], E: [13, 22], F: [13, 76], G: [87, 22], H: [87, 76] },
    canals: [
      ['AC', -3, -4], ['CB', '÷3', -4], ['BD', 4, -4], ['DA', 2, -4], ['AF', 3, -4],
      ['FE', 5, -5], ['EA', '×2', -4], ['BG', 6, -4], ['GH', 7, -5], ['H>B', '×3', -4],
    ],
    cottages: [[25, 13], [75, 13], [27, 85], [73, 85], [49, 49]],
    trees: [[33, 21], [67, 21], [33, 77], [67, 77], [23, 47], [77, 47]],
  },
  {
    title: 'Moon Market', dock: 'A', base: 3, stars: [86, 102, 116],
    docks: { A: [50, 83], B: [50, 15], C: [15, 65], D: [15, 33], E: [38, 49], F: [62, 49], G: [85, 65], H: [85, 33] },
    canals: [
      ['AC', -2, -7], ['CD', 4, -4], ['DB', 3, -7], ['AE', 4, -4], ['EB', '÷2', -4],
      ['F>A', '×2', -4], ['FB', 5, 4], ['AG', '×3', 7], ['GH', 6, 4], ['HB', 7, 7],
    ],
    cottages: [[13, 15], [87, 15], [13, 83], [87, 83], [27, 57], [73, 57]],
    trees: [[29, 35], [71, 35], [25, 85], [75, 85], [25, 45], [75, 45]],
  },
  {
    title: 'Willow Wisps', dock: 'A', base: 3, stars: [94, 105, 120],
    docks: { A: [29, 78], B: [29, 36], C: [71, 36], D: [71, 78], E: [12, 57], F: [37, 14], G: [88, 57], H: [63, 14] },
    canals: [
      ['AE', -3, -5], ['EB', -2, -5], ['BF', 4, -5], ['FH', 4, -3], ['H>C', 7, -5],
      ['CG', 6, -5], ['GD', '×3', -5], ['AB', '×2', 6], ['BC', 6, 8], ['CD', 5, 6], ['DA', '÷3', -8],
    ],
    cottages: [[15, 21], [85, 21], [13, 85], [87, 85], [49, 57]],
    trees: [[43, 25], [59, 29], [41, 71], [59, 71], [41, 49], [59, 49]],
  },
  {
    title: 'Orchard Locks', dock: 'B', base: 3, stars: [100, 114, 126],
    docks: { A: [36, 49], B: [64, 49], C: [50, 15], D: [50, 83], E: [13, 25], F: [13, 73], G: [84, 16], H: [87, 49], I: [84, 82] },
    canals: [
      ['AC', 6, -3], ['CB', '÷2', -3], ['BD', -3, -3], ['DA', 7, -3],
      ['AF', 3, -3], ['FE', '×2', -5], ['E>A', 3, -3],
      ['BG', '×3', -3], ['GH', 5, -4], ['HI', 6, -4], ['IB', 4, -3],
    ],
    cottages: [[23, 13], [71, 13], [27, 81], [67, 85], [49, 49]],
    trees: [[33, 25], [61, 15], [37, 85], [67, 75], [23, 47], [75, 49]],
  },
  {
    title: 'Dragonfly Dance', dock: 'I', base: 3, stars: [120, 140, 162],
    docks: { A: [50, 49], B: [30, 82], C: [13, 65], D: [13, 33], E: [30, 16], F: [70, 16], G: [87, 33], H: [87, 65], I: [70, 82] },
    // The lower link makes I and B the two possible ends of an open trail.
    canals: [
      ['AB', '×3', -5], ['BC', -2, -5], ['CD', 3, -4], ['DE', 4, -5], ['EA', '÷3', -5],
      ['AF', 6, -5], ['FG', '×2', -5], ['GH', 7, -4], ['HI', 5, -5], ['I>A', 2, -5], ['BI', '×2', -9],
    ],
    cottages: [[27, 37], [73, 37], [9, 85], [91, 85], [32, 59], [68, 59]],
    trees: [[43, 13], [59, 13], [44, 89], [56, 89], [27, 47], [73, 47]],
  },
  {
    title: 'Crown of Lights', dock: 'A', base: 3, stars: [140, 158, 188],
    docks: { A: [50, 83], B: [25, 36], C: [75, 36], D: [13, 63], E: [37, 15], F: [63, 15], G: [87, 63], H: [50, 46] },
    canals: [
      ['D>A', -3, 10], ['BD', 5, 7], ['BE', '×2', -6], ['EF', '×3', -4], ['FC', -2, -6],
      ['CG', 6, -7], ['GA', '×2', -10], ['AB', 7, 5], ['BH', 3, 3], ['HC', '÷2', 3], ['CA', 4, 5],
    ],
    cottages: [[11, 23], [89, 23], [11, 83], [89, 83], [27, 59], [73, 59]],
    trees: [[47, 27], [58, 25], [21, 85], [79, 85], [9, 35], [53, 35]],
  },
  {
    title: 'Lantern Regatta', dock: 'B', base: 3, stars: [165, 188, 204],
    docks: { A: [26, 25], B: [26, 73], C: [74, 25], D: [74, 73], E: [12, 49], F: [41, 49], G: [59, 49], H: [88, 49] },
    canals: [
      ['AE', 4, 6], ['E>B', '×3', 6], ['AB', 4, 2], ['BF', '×2', 6], ['FA', 6, 6],
      ['CG', 5, 6], ['GD', '×2', 6], ['CD', '÷3', -2], ['DH', 7, 6], ['HC', 3, 6],
      ['C>A', -3, 13], ['BD', 2, 13],
    ],
    cottages: [[15, 13], [85, 13], [13, 83], [87, 83], [49, 35]],
    trees: [[31, 13], [69, 13], [29, 85], [71, 85], [49, 61], [91, 69]],
  },
  {
    title: 'Firefly Festival', dock: 'D', base: 3, stars: [186, 213, 276],
    docks: { A: [31, 32], B: [69, 32], C: [69, 66], D: [31, 66], E: [50, 14], F: [88, 49], G: [50, 84], H: [12, 49] },
    // Cross both whirlpools in succession to save ×2 and ×3 for the finish.
    canals: [
      ['AE', '÷2', -6], ['EB', '÷3', -6], ['BF', 7, -6], ['F>C', 6, -6],
      ['CG', '×2', -6], ['GD', 4, -6], ['DH', '×2', -6], ['HA', 5, -6],
      ['AB', -3, 5], ['BC', 5, 5], ['C>D', '×3', 5], ['DA', 6, 5],
    ],
    cottages: [[15, 17], [85, 17], [17, 77], [83, 77], [50, 45]],
    trees: [[25, 15], [75, 15], [25, 85], [75, 85]],
  },
];

export const LEVELS: LevelDef[] = villages.map(buildLevel);

// A completed v1 board (including a pending charm deal) must still replay
// under its own rules. Only the bridge effects, currents and thresholds
// changed, except for Night 17's new final link and launch dock.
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

  const index = level - 1;
  const village = villages[index];
  if (!village) return;
  const [stars, effects, currents] = previousNights[index];
  const canals = effects.map((effect, i): Canal => {
    const [link, , bend] = village.canals[i];
    const endpoints = link.replace('>', '');
    return [currents.includes(i + 1) ? endpoints.split('').join('>') : endpoints, effect, bend];
  });
  return buildLevel({ ...village, dock: level === 17 ? 'A' : village.dock, stars, canals }, index);
}
