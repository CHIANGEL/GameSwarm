import type { Color, CoreState, Plate, Point, Shape } from './types.ts';

export const chapters = ['Candy Workshop', 'Kaleidoscope', 'Music Box'];
export const TAU = Math.PI * 2;
export const rotate = (x: number, y: number, a: number) => ({
  x: x * Math.cos(a) - y * Math.sin(a),
  y: x * Math.sin(a) + y * Math.cos(a),
});

// The same rounded silhouettes define the glass, its mass distribution and occlusion.
function polygon(shape: Shape, w: number, h: number) {
  const points: Point[] = [];
  const n = shape === 'hex' ? 6 : shape === 'star' ? 10 : 48;
  if (shape === 'bar') {
    const r = Math.min(32, h * 0.34);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= 6; j++) {
        const a = ((i + j / 6) * TAU) / 4;
        points.push({
          x: (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r) + r * Math.cos(a),
          y: (i < 2 ? 1 : -1) * (h / 2 - r) + r * Math.sin(a),
        });
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n;
      let r = shape === 'star' && i % 2 ? 0.68 : 1;
      if (shape === 'cloud') r += 0.095 * Math.cos(7 * a);
      points.push(
        shape === 'heart'
          ? {
              x: (w / 2) * Math.sin(a) ** 3,
              y:
                (-h / 32) *
                (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2),
            }
          : { x: (w / 2) * r * Math.sin(a), y: (-h / 2) * r * Math.cos(a) },
      );
    }
  }
  return points;
}

function massProperties(poly: Point[]) {
  let a = 0,
    x = 0,
    y = 0,
    i = 0;
  for (let j = 0; j < poly.length; j++) {
    const p = poly[j],
      q = poly[(j + 1) % poly.length],
      f = p.x * q.y - p.y * q.x;
    a += f;
    x += (p.x + q.x) * f;
    y += (p.y + q.y) * f;
    i += f * (p.x * p.x + p.x * q.x + q.x * q.x + p.y * p.y + p.y * q.y + q.y * q.y);
  }
  x /= 3 * a;
  y /= 3 * a;
  return { x, y, inertia: i / (6 * a) - x * x - y * y };
}

type Design = [number, number, number, number, number, number, number, Shape?];
const designs: Design[][] = [
  // bar center, length, thickness, degrees, glass, fastener count, optional silhouette
  [
    [0, 0, 436, 109, -10, 0, 2],
    [-40, -114, 379, 105, 10, 1, 3],
    [40, 114, 379, 105, 10, 2, 3],
    [204, -9, 347, 106, 82, 3, 2],
    [-204, 9, 347, 106, 82, 4, 2],
    [0, 0, 456, 113, 28, 5, 3],
    [0, 0, 345, 340, -7, 6, 3, 'star'],
  ],
  [
    [-92, 0, 403, 108, 64, 1, 2],
    [92, 0, 403, 108, -64, 0, 2],
    [0, -32, 484, 115, 0, 2, 3],
    [0, 90, 427, 110, -8, 4, 3],
  ],
  [
    [-116, 0, 366, 117, -46, 3, 2],
    [116, 0, 366, 117, 46, 1, 2],
    [0, -83, 424, 110, -9, 0, 3],
    [0, 90, 424, 110, 9, 2, 3],
  ],
  [
    [0, 0, 326, 332, 0, 1, 3, 'heart'],
    [-144, -27, 325, 108, 70, 2, 2],
    [144, -27, 325, 108, -70, 0, 2],
    [0, 102, 436, 103, 0, 4, 3],
  ],
  [
    [-92, -78, 340, 108, -16, 0, 2],
    [92, 78, 340, 108, -16, 2, 2],
    [0, 0, 450, 110, 21, 1, 3],
    [0, 0, 356, 362, 10, 3, 3, 'hex'],
  ],
  [
    [0, 0, 304, 300, 8, 2, 3, 'star'],
    [-158, -10, 366, 110, -68, 3, 2],
    [158, 10, 366, 110, -68, 4, 2],
    [0, 16, 488, 108, 0, 1, 3],
  ],
  [
    [0, -92, 478, 113, 9, 3, 3],
    [0, 92, 478, 113, -9, 0, 3],
    [0, 0, 406, 110, 0, 1, 2],
    [0, 0, 371, 324, 0, 4, 2, 'cloud'],
  ],
  [
    [0, -8, 452, 106, 23, 4, 2],
    [0, 8, 452, 106, -23, 2, 2],
    [0, -85, 407, 117, 0, 0, 3],
    [0, 85, 407, 117, 0, 3, 3],
  ],
  [
    [0, -76, 370, 194, -4, 0, 3, 'cloud'],
    [-102, 72, 280, 106, 23, 1, 2],
    [102, 72, 280, 106, -23, 3, 2],
    [0, 0, 346, 346, 0, 2, 3, 'coin'],
  ],
  [
    [-126, 0, 312, 103, 48, 4, 2],
    [126, 0, 312, 103, -48, 1, 2],
    [0, -90, 438, 115, -6, 3, 3],
    [0, 56, 305, 283, 0, 2, 3, 'heart'],
  ],
];
const motifs: Shape[] = ['heart', 'cloud', 'star', 'coin', 'hex'];
// Front to back. Each digit is one colour, in assembly order within the plate.
// The first two boxes are open. The next swatch always previews an upcoming box.
const puzzles: { waveTier: CoreState['waveTier']; boxes: string; bolts: string }[] = [
  { waveTier: 'intro', boxes: '012120', bolts: '000111212112202002' }, // 1
  { waveTier: 'threshold', boxes: '032403', bolts: '204240230300433033' }, // 2
  { waveTier: 'peaked', boxes: '240324', bolts: '442042322322440403' }, // 3
  { waveTier: 'threshold', boxes: '241324', bolts: '231414332221442424' }, // 4
  { waveTier: 'peaked', boxes: '4321432', bolts: '441243413244223233132' }, // 5
  { waveTier: 'breather', boxes: '2130213', bolts: '223110023011323133122' }, // 6
  { waveTier: 'peaked', boxes: '4301243', bolts: '334011204432341442303' }, // 7
  { waveTier: 'threshold', boxes: '0124012', bolts: '022244001111014022021' }, // 8
  { waveTier: 'breather', boxes: '0132013', bolts: '003310112100313203321' }, // 9
  { waveTier: 'peaked', boxes: '1342013', bolts: '134412401120123103333' }, // 10
  { waveTier: 'threshold', boxes: '13401340', bolts: '341034430113111340034040' }, // 11
  { waveTier: 'peaked', boxes: '14201420', bolts: '421410211104124042004220' }, // 12
  { waveTier: 'breather', boxes: '21340213', bolts: '112333142404020212133321' }, // 13
  { waveTier: 'peaked', boxes: '012401240', bolts: '210214010040212410404420210' }, // 14
  { waveTier: 'threshold', boxes: '140314031', bolts: '401014313114340041413101330' }, // 15
  { waveTier: 'breather', boxes: '043204320', bolts: '004323400234034322230200440' }, // 16
  { waveTier: 'peaked', boxes: '234102341', bolts: '443320410322220134421113143' }, // 17
  { waveTier: 'threshold', boxes: '4032403240', bolts: '403023430443023234420042400240' }, // 18
  { waveTier: 'peaked', boxes: '1320132013', bolts: '120013202320233121101311313330' }, // 19
  { waveTier: 'threshold', boxes: '4032140321', bolts: '420432413034401304232131201021' }, // 20
  { waveTier: 'breather', boxes: '04321043210', bolts: '404023334100224004123231141030210' }, // 21
  { waveTier: 'peaked', boxes: '01423014230', bolts: '140043411022001103431322044023230' }, // 22
  { waveTier: 'threshold', boxes: '23402340234', bolts: '242340423302324300424203324342043' }, // 23
  { waveTier: 'peaked', boxes: '423104231042', bolts: '234322341104422410033110004423222144' }, // 24
  { waveTier: 'breather', boxes: '302430243024', bolts: '033220433342004044202340330204324422' }, // 25
  { waveTier: 'peaked', boxes: '342034203420', bolts: '322400433043442203220334424320004203' }, // 26
  { waveTier: 'threshold', boxes: '0341034103410', bolts: '300411431330303401140043431041141004030' }, // 27
  { waveTier: 'peaked', boxes: '3021302130213', bolts: '130213030312203011221030323123113233200' }, // 28
  { waveTier: 'threshold', boxes: '13401340134013', bolts: '401311334030341111431444300033404003313111' }, // 29
  { waveTier: 'peaked', boxes: '43102431024310', bolts: '341431304243242130141230044023311102004301' }, // 30
];

function layout(level: number): Design[] {
  if (level === 1) return designs[0];
  const ch = Math.floor((level - 1) / 10);
  const index = (level - 1 + ch * 3) % designs.length;
  const mirror = ch === 1 ? -1 : 1;
  const result: Design[] = designs[index]
    .slice(0, 4)
    .map(([x, y, w, h, d, t, n, s]) => [mirror * x, y, w, h, mirror * d, (t + 2 * ch) % 7, n, s]);
  let left = puzzles[level - 1].bolts.length - 10;
  let i = 0;
  while (left > 0) {
    const n = left === 4 || left === 2 || (left > 5 && i % 3 === 0) ? 2 : 3;
    const a = level * 2 + i,
      flip = a % 2 ? 1 : -1;
    const tint = (a * 3 + ch) % 7;
    if (left <= 3 || i % 4 === 2) {
      result.push([0, 0, 365, 330, flip * (a % 4) * 5, tint, n, motifs[a % 5]]);
    } else if ((level + i) % 5 === 0) {
      result.push([flip * 160, 0, 348, 106, 90 + flip * 9, tint, n]);
    } else {
      result.push([
        (((a * 13) % 5) - 2) * 19,
        (((i * 3 + level) % 5) - 2) * 43,
        430 - (a % 4) * 22,
        111,
        flip * (a % 4) * 8,
        tint,
        n,
      ]);
    }
    left -= n;
    i++;
  }
  return result;
}

function covers(p: Plate, world: Point): boolean {
  const { x, y } = rotate(world.x - p.x, world.y - p.y, -p.angle);
  const poly = p.outline;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function createLevel(level: number): CoreState {
  const layers =
    level <= 10
      ? level < 5
        ? 3
        : 4
      : level <= 20
        ? 5 + Math.floor((level - 11) / 4)
        : 8 + Math.floor((level - 21) / 4);
  const puzzle = puzzles[level - 1];
  const queue = [...puzzle.boxes].map(Number) as Color[];
  const sequence = [...puzzle.bolts].map(Number) as Color[];
  let k = 0;
  const pieces = layout(level);
  const plates: Plate[] = pieces.map(([x, y, width, height, deg, tint, n, shape = 'bar'], id) => {
    const outline = polygon(shape, width, height),
      m = massProperties(outline);
    const angle = (deg * TAU) / 360,
      shift = rotate(m.x, m.y, angle);
    for (const p of outline) {
      p.x -= m.x;
      p.y -= m.y;
    }
    const bolts = Array.from({ length: n }, (_, j) => {
      const side = (j / (n - 1) - 0.5) * 2;
      let bx = side * (width / 2 - height * 0.535),
        by = 0;
      if (shape !== 'bar') {
        bx = side * width * 0.233;
        by = height * (n === 3 && j === 1 ? 0.185 : -0.107);
      }
      return { id: k, x: bx - m.x, y: by - m.y, color: sequence[k++], removed: false, covers: 0 };
    });
    const layer = Math.floor((id * layers) / pieces.length);
    return {
      id,
      layer,
      x: x + shift.x,
      y: y + shift.y,
      width,
      height,
      angle,
      tint,
      shape,
      outline,
      bolts,
      inertia: m.inertia,
      left: n,
      omega: 0,
      vx: 0,
      vy: 0,
      age: 0,
    };
  });
  // The cut-outs underneath a plate unlock together when its last bolt leaves.
  // A swinging edge never steals a tap. Include washer clearance in the footprint.
  for (const p of plates)
    for (const b of p.bolts) {
      const v = rotate(b.x, b.y, p.angle);
      const pos = { x: p.x + v.x, y: p.y + v.y };
      for (let j = 0; j < p.id; j++) {
        const upper = plates[j];
        const u = rotate(pos.x - upper.x, pos.y - upper.y, -upper.angle);
        if (covers(upper, pos) || upper.bolts.some((a) => (u.x - a.x) ** 2 + (u.y - a.y) ** 2 < 72 ** 2))
          b.covers |= 1 << j;
      }
    }
  const boxes = queue.splice(0, 2).map((color) => ({ color, count: 0 }));
  return {
    level,
    layers,
    maxLevels: 30,
    time: 0,
    plates,
    boxes,
    queue,
    spare: [],
    waveTier: puzzle.waveTier,
    status: 'playing',
    removed: 0,
    packed: 0,
    drops: 0,
    combo: 0,
    bestCombo: 0,
    total: k,
  };
}
