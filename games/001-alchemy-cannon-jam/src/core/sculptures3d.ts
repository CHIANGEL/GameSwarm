import type { AlchemyColor, GolemVoxel } from './types';
import { boundsOf, VoxelGrid } from './voxelGrid';

type Cell = Pick<GolemVoxel, 'gx' | 'gy' | 'gz' | 'part' | 'accent' | 'color'>;
type Part = Cell['part'];
type Accent = NonNullable<Cell['accent']>;

export const THEMES = [
  'cupcake', 'corgi', 'sundae', 'waffle', 'icecream', 'donut', 'macaron', 'bento', 'teapot', 'castlecake',
  'penguin', 'duck', 'sailboat', 'lighthouse', 'whale', 'crab', 'submarine', 'anchor', 'octopus', 'pirateship',
  'owl', 'boba', 'fox', 'balloon', 'tent', 'clowncar', 'carousel', 'popcorn', 'rollercoaster', 'ferriswheel',
  'mushroom', 'cactus', 'pineapple', 'candyhouse', 'ufo', 'robot', 'satellite', 'train', 'rocket', 'starstation',
  'pagoda', 'knight', 'airship', 'unicorn', 'phoenix', 'castle', 'dino', 'luckycat', 'crown', 'mechadragon',
] as const;

// Primary, secondary and piping on the outside. The other flavors swirl inside.
const inks: Record<string, AlchemyColor> = {
  R: 'red', G: 'green', B: 'blue', A: 'amber', P: 'purple', C: 'cocoa',
};
const swatches = [
  'RAB', 'ARBG', 'RACBG', 'ARCGP', 'GACRP', 'PRCGB', 'GPCAB', 'RGCAB', 'BPCGR', 'RACGP',
  'BAC', 'ARC', 'RBC', 'RAC', 'BGC', 'RAC', 'ABC', 'BGC', 'PRC', 'RAC',
  'PAC', 'PBC', 'RAC', 'RGC', 'RPC', 'RBC', 'APC', 'RAC', 'BRC', 'PRC',
  'RGC', 'GRC', 'AGC', 'ARC', 'GPC', 'BRC', 'BPC', 'RAC', 'BRC', 'PAC',
  'RGC', 'BPC', 'ARC', 'PBC', 'RAC', 'PRC', 'GAC', 'ARC', 'APC', 'GRC',
];
const sides = [-1, 1];
const key = (x: number, y: number, z: number) => (y * 64 + z) * 64 + x;
const sq = (n: number) => n * n;

// Hex digits name the X, Y and Z slices to split in two, in THEMES order.
// Mirror the cuts about the centerline, keeping the floor at Y=0. Splitting
// whole slices preserves the solid's face contacts, holes and negative space.
const cuts = [
  '2 13 1', '1 046 1', '2 126 02', '3 13 1', '1 0358 2',
  '2 26 0', '2 146 03', '1 13 1', '14 137 2', '2 17 02',
  '2 236 03', '1 27 02', '15 057a 1', '2 158b 1', '3 137 035',
  '15 14 2', '15 1369 2', '15 358c 03', '25 248 14', '16 158a 1',
  '2 249 1', '2 147be 2', '1 259 25', '2 148a 03', '3 0479 03',
  '136 05 2', '2 048a 03', '1 0479 04', '26 2579d 0', '36 147ae 0',
  '14 139 03', '26 147ad 03', '3 159b 02', '3 146 2', '25 26a 24',
  '24 159d 0', '258 137b 2', '24 25a 2', '24 158be 04', '25 148 15',
  '2 158d 03', '24 169d 2', '27 139 1', '2 15ac 047', '16 159d 25',
  '2 289 3', '2 26b 047', '3 158c 26', '15 27 04', '26 059d 057',
];

function splitAxis(code: string, low: number, high: number) {
  const split = (n: number) => code.includes(Math.abs(n).toString(16));
  const axis = new Map<number, number[]>();
  let start = low;
  for (let i = low; i < 0; i++) if (split(i)) start--;
  for (let i = low; i <= high; i++) {
    const row = [start++];
    if (split(i)) row.push(start++);
    axis.set(i, row);
  }
  return axis;
}

function subdivide(model: Cell[], level: number) {
  const b = boundsOf(model);
  const [x, y, z] = cuts[level - 1].split(' ');
  const xs = splitAxis(x, b.minX, b.maxX);
  const ys = splitAxis(y, b.minY, b.maxY);
  const zs = splitAxis(z, b.minZ, b.maxZ);
  const cells: Cell[] = [];
  for (const v of model) {
    const xx = xs.get(v.gx)!, yy = ys.get(v.gy)!, zz = zs.get(v.gz)!;
    for (const gx of xx) for (const gy of yy) for (const gz of zz) {
      const cell: Cell = { gx, gy, gz, part: v.part, color: v.color };
      // One ornament per original anchor, flush with the new front surface.
      if (v.accent && gx === xx[v.gx < 0 ? 0 : xx.length - 1]
        && gy === yy[yy.length - 1] && gz === zz[zz.length - 1]) cell.accent = v.accent;
      cells.push(cell);
    }
  }
  return cells;
}

export function buildSculpture(level: number) {
  const theme = THEMES[level - 1];
  const palette = [...swatches[level - 1]].map(c => inks[c]);
  if (level > 10) for (const c of Object.values(inks)) if (!palette.includes(c)) palette.push(c);

  // Overlapping solid primitives are a union. Later passes inlay the details.
  const model = new Map<number, Cell>();
  function put(gx: number, gy: number, gz: number, ink = 0, part: Part = 'torso') {
    // Normalize -0 from mirrored parts so JSON snapshots preserve all coordinates.
    model.set(key(gx, gy, gz), { gx: gx + 0, gy: gy + 0, gz: gz + 0, part, color: palette[ink] });
  }
  // X and Z are centered. Y is the bottom of a box or the center of an ellipsoid.
  function box(x: number, y: number, z: number, w: number, h: number, d: number, ink = 0, part: Part = 'torso') {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++)
      put(Math.ceil(x - w / 2) + i, y + j, Math.ceil(z - d / 2) + k, ink, part);
  }
  function orb(x: number, y: number, z: number, a: number, b: number, c: number, ink = 0, part: Part = 'torso') {
    for (let j = Math.ceil(y - b); j <= y + b; j++) for (let k = Math.ceil(z - c); k <= z + c; k++)
      for (let i = Math.ceil(x - a); i <= x + a; i++)
        if (sq((i - x) / a) + sq((j - y) / b) + sq((k - z) / c) <= 1.00001) put(i, j, k, ink, part);
  }
  function tiers(y: number, radii: number[], bands = '', x = 0, z = 0) {
    radii.forEach((r, i) => orb(x, y + i, z, r, 0.5, r, Number(bands[i] ?? 0)));
  }
  function mark(x: number, y: number, accent: Accent, ink?: number) {
    let v: Cell | undefined;
    for (const p of model.values()) if (p.gx === x && p.gy === y && (!v || p.gz > v.gz)) v = p;
    if (!v) throw new Error('Missing ' + accent + ' on ' + theme);
    v.accent = accent;
    if (ink != null) v.color = palette[ink];
  }
  function face(y: number, space = 1, nose?: Accent) {
    for (const s of sides) {
      mark(space * s, y, 'eye', 2);
      mark((space + 1) * s, y - 1, 'cheek', 1);
    }
    if (nose) mark(0, y - 1, nose, 2);
  }
  function wheels(xs: number[], z: number) {
    for (const x of xs) for (const s of sides) {
      orb(x, 1, z * s, 1.5, 1.5, 0.5, 2);
      put(x, 1, z * s, 1);
    }
  }
  function flag(x: number, y: number, z: number) {
    box(x, y, z, 1, 3, 1, 2);
    box(x + 2, y + 2, z, 3, 1, 1);
    box(x + 1, y + 1, z, 2, 1, 1, 1);
  }

  switch (theme) {
    case 'cupcake':
      tiers(0, [1.5, 2, 2.3, 2.3, 2, 1], '222111');
      for (const s of sides) {
        put(3 * s, 3, 0, 1);
        mark(s, 4, 'sprinkle');
      }
      face(2);
      mark(0, 5, 'cherry');
      // The tutorial shot is only available on the front (+Z).
      for (const v of model.values()) if (v.gz > 0 && (v.gy >= 3 || !v.gx)) v.color = 'red';
      break;
    case 'corgi':
      box(0, 1, -1, 3, 2, 4);
      box(0, 3, 1, 5, 3, 3, 0, 'head');
      box(0, 3, 3, 3, 1, 1, 1);
      box(0, 2, 1, 5, 1, 3, 2);
      put(0, 2, -3, 1);
      for (const s of sides) {
        box(s, 0, -1, 1, 1, 4, 2);
        box(2 * s, 6, 1, 1, 2, 2, 1, 'ear');
      }
      face(4, 1, 'nose');
      break;
    case 'sundae':
      tiers(0, [2, 1, 1.5, 2.3, 3, 2.9, 1.5, 0.5], '21212010');
      for (const s of sides) {
        put(2 * s, 6, 0, 1);
        put(2 * s, 6, -1, 1);
        mark(2 * s, 5, 'sprinkle');
      }
      for (const s of sides) mark(s, 3, 'eye');
      mark(0, 7, 'cherry');
      break;
    case 'waffle':
      box(0, 0, 0, 6, 6, 3, 2);
      for (const s of sides) for (let x = -3; x <= 2; x++) for (let y = 0; y < 6; y++)
        if (x % 2 || y % 2) put(x, y, s);
      box(0, 6, 0, 4, 1, 3, 1);
      box(1, 4, 2, 1, 3, 1, 1);
      box(-1, 5, -2, 1, 2, 1, 1);
      box(0, 7, 0, 3, 1, 1, 1);
      face(3);
      break;
    case 'icecream':
      tiers(0, [0.5, 1, 1.5, 2, 2.3, 2.5, 3, 2.5, 1.5, 1], '2111210001');
      for (const s of sides) {
        box(3 * s, 5, 0, 1, 1, 3);
        mark(s, 7, 'sprinkle');
      }
      mark(0, 9, 'cherry');
      face(6);
      break;
    case 'donut':
      // Stand the torus on edge to show off the hole. Icing drips on both faces.
      for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = -2; z <= 2; z++) {
        const r = Math.hypot(x, y);
        if (sq(r - 3) + sq(z) <= 2.45 && !(z && y === 4)) put(x, y + 4, z, r < 2 || y < -2 ? 2 : y + x % 2 > 0 ? 0 : 1);
      }
      for (const s of sides) {
        put(s, 7, 2);
        mark(s, 7, 'sprinkle');
      }
      break;
    case 'macaron':
      tiers(0, [1.5, 2.9, 3.2, 2.5, 3.2, 2.9, 1.5], '0021200');
      put(0, 7, 0, 1);
      face(5, 2);
      mark(0, 7, 'cherry');
      break;
    case 'bento':
      box(0, 0, 0, 9, 2, 6, 2);
      box(0, 1, 0, 7, 2, 5, 1);
      for (const x of [-2, 1, 3]) {
        box(x, 3, -2, 2, 1, 2);
        box(x, 4, -2, 2, 1, 1);
        box(x, 3, 1, 2, 1, 2, 2);
        put(x, 4, 1);
      }
      face(1, 2);
      break;
    case 'teapot':
      tiers(0, [2, 2.5, 2.9, 2.9, 3, 2.5, 2, 1], '20101021');
      for (const s of sides) {
        box(4, 3 + s * 2, 0, 4, 1, 1, 2);
        put(5, 3 + s, 0, 1);
      }
      put(5, 3, 0, 1);
      for (let j = 0; j < 4; j++) box(-3 - j, 2 + j, 0, 2, 1, 3, j === 3 ? 2 : 0);
      box(-3, 3, 0, 1, 1, 3);
      mark(0, 3, 'sprinkle');
      break;
    case 'castlecake':
      tiers(0, [3.6, 3.5, 3.6, 2.3, 2.3, 1.5, 1.5, 1.5], '20120102');
      for (const s of sides) for (const t of sides) {
        box(2 * s, 3, 2 * t, 1, 3, 1);
        put(2 * s, 6, 2 * t, 2);
      }
      mark(0, 7, 'flame');
      break;

    case 'penguin':
      tiers(1, [2.5, 3, 3.2, 3, 2.5, 2.9, 2.5, 0.5], '00002000');
      box(0, 2, 2, 3, 3, 1, 1);
      for (const s of sides) {
        box(s, 0, 1, 1, 1, 2, 1);
        box(s * 3, 2, 0, 1, 3, 2, 2);
        box(s * 3, 6, 0, 1, 2, 2, 1, 'ear');
      }
      face(6, 1, 'bill');
      break;
    case 'duck':
      tiers(0, [3.6, 3.6, 3.2, 3, 2.3], '20000');
      tiers(4, [2, 2.5, 2, 1], '0001', 0, 1);
      box(0, 4, 4, 3, 1, 1, 1);
      box(0, 7, 1, 3, 1, 1, 1);
      box(0, 8, 1, 3, 1, 1, 1);
      box(0, 3, -3, 1, 2, 2, 1);
      face(5, 1, 'bill');
      break;
    case 'sailboat':
    case 'pirateship': {
      const pirate = theme === 'pirateship';
      box(0, 0, 0, 9, 1, 3, 2);
      box(0, 1, 0, 11, 1, 5, 2);
      box(0, 2, 0, 13, 1, 5, pirate ? 2 : 1);
      for (const s of sides) {
        for (let x = -4; x <= 4; x += 2) put(x, 2, 2 * s, pirate ? 1 : 0);
        box(6 * s, 3, 0, 1, 1, 5, 2);
      }
      if (pirate) {
        box(-4, 3, 0, 3, 2, 5, 1);
        box(-4, 5, 0, 3, 1, 5, 2);
        box(4, 3, 0, 3, 2, 5, 0);
        model.delete(key(5, 4, 0));
      } else {
        box(-4, 3, 0, 3, 2, 3, 2);
        put(-4, 5, 0, 1);
      }
      for (const x of pirate ? [2, -2] : [0]) {
        const high = x < 0 ? 4 : 6;
        box(x, 3, 0, 1, high, 1, 2);
        for (let j = 0; j < high; j++) {
          const w = pirate ? 4 : 8 - j;
          box(x, 4 + j, 1, w, 1, 1, j % 3 === 0 ? 1 : 0);
        }
        flag(x, 3 + high, 0);
      }
      break;
    }
    case 'lighthouse':
      tiers(0, [3.6, 3, 2.5, 2.5, 2.5, 2, 2, 2, 2.5, 1.5, 1.5, 2, 1, 0.5], '20011000211200');
      for (const s of sides) for (const t of sides) box(s, 9, t, 1, 2, 1, 2);
      box(0, 1, 2, 1, 2, 1, 2);
      box(0, 2, 0, 5, 1, 5, 1);
      break;
    case 'whale':
      orb(0, 3, 0, 4.6, 3, 3.2);
      orb(0, 2, 2, 3.9, 2, 2, 1);
      for (const s of sides) orb(s * 2, 3, -5, 2.2, 1, 1.5, 2);
      box(0, 3, -4, 2, 1, 2);
      box(0, 6, 0, 1, 3, 1, 1);
      box(0, 8, 0, 5, 1, 1, 1);
      face(3, 2);
      break;
    case 'crab':
      orb(0, 2, 0, 4.5, 2.5, 3.5);
      for (const s of sides) {
        box(s * 2, 4, 0, 1, 3, 1, 2);
        for (const z of [-2, 0, 2]) {
          box(s * 4, 1, z, 3, 1, 1, 1);
          put(s * 5, 0, z, 2);
        }
        box(s * 5, 2, 1, 2, 2, 2, 2);
        orb(s * 6, 4, 1, 1.8, 1.7, 1.5);
        for (const t of sides) box(s * 6 + t, 5, 1, 1, 2, 2, 1);
        mark(s * 2, 6, 'eye');
      }
      break;
    case 'submarine':
      orb(0, 3, 0, 6.1, 3.1, 3);
      box(0, 6, 0, 3, 2, 2, 2);
      box(0, 8, 0, 1, 2, 1, 1);
      box(1, 9, 0, 2, 1, 1, 1);
      box(2, 9, 0, 1, 1, 3, 1);
      for (const s of sides) for (const x of [-3, 0, 3]) put(x, 3, s * 3, 1);
      box(-6, 1, 0, 1, 5, 1, 1);
      break;
    case 'anchor':
      tiers(0, [4, 4], '21');
      put(0, 5, 2, 1);
      box(0, 2, 0, 3, 8, 3);
      box(0, 7, 0, 9, 1, 3, 2);
      for (const s of sides) {
        for (let j = 0; j < 3; j++) box(s * (2 + j), j + 2, 0, 3, 1, 3);
        box(s * 5, 5, 0, 3, 1, 3, 2);
        put(s * 5, 6, 0, 1);
      }
      for (let j = 0; j < 5; j++) for (let x = -2; x <= 2; x++)
        if (Math.max(Math.abs(x), Math.abs(j - 2)) === 2) put(x, j + 9, 0, 1);
      break;
    case 'octopus':
      orb(0, 5, 0, 3.4, 3.4, 3.4);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        for (let j = 1; j < 6; j++) {
          const x = Math.round(Math.sin(a) * j), z = Math.round(Math.cos(a) * j);
          box(x, Math.abs(j - 4), z, 2, 2, 1, j === 5 ? 2 : j % 2);
        }
      }
      tiers(9, [1.5], '1');
      face(5, 2, 'nose');
      break;

    case 'owl':
    case 'fox': {
      const owl = theme === 'owl';
      tiers(1, [2.5, 3, 3.2, 3, 3.2, 3.6, 3, 2.5], '00002000');
      for (const s of sides) {
        box(s * 2, 0, 0, 2, 1, 3, 2);
        model.delete(key(s * 2, 0, -1));
        box(s * 3, 7, 0, 2, 3, 2, 2, 'ear');
        put(s * 3, 10, 0, 1, 'ear');
        if (owl) orb(s * 3, 3, 0, 1.2, 2.1, 1.7, 2);
        orb(s * 2, 6, 2, 1.8, 1.6, 1.5, 1);
      }
      if (!owl) {
        orb(0, 2, -4, 2.1, 1.5, 1.8, 0);
        orb(-2, 3, -4, 1.3, 1.9, 1.3, 1);
        model.delete(key(2, 2, -4));
        model.delete(key(-2, 2, -4));
        put(-1, 4, -3);
      }
      face(6, 2, owl ? 'bill' : 'nose');
      break;
    }
    case 'boba':
      tiers(0, [2.5, 3, 3, 3, 3.2, 3.2, 3.2, 3.6, 3, 2], '2200000011');
      for (let i = 0; i < 6; i++) box(Math.floor(i / 2), 10 + i, 0, 2, 1, 1, i % 2 ? 1 : 2);
      for (const p of model.values()) if (p.gy < 4 && (p.gx + p.gz + p.gy) % 3 === 0) p.color = 'cocoa';
      face(5, 2);
      break;
    case 'balloon':
      box(0, 0, 0, 3, 2, 3, 2);
      box(0, 2, 0, 5, 1, 4, 1);
      model.delete(key(0, 2, -2));
      for (const s of sides) for (const t of sides) box(s, 2, t, 1, 3, 1, 2);
      orb(0, 8, 0, 4, 4.6, 4);
      for (const p of model.values()) if (p.gy > 4 && Math.cos(6 * Math.atan2(p.gz, p.gx)) < 0) p.color = palette[1];
      break;
    case 'tent':
      tiers(0, [4, 3.7, 3.7, 3.7, 4.3, 3.6, 3, 2, 1.5], '200020000');
      for (const p of model.values()) if (p.color !== 'cocoa' && (Math.abs(p.gx + p.gz) % 4 < 2)) p.color = palette[1];
      box(0, 1, 3, 3, 3, 1, 2);
      flag(0, 9, 0);
      break;
    case 'clowncar':
      box(0, 1, 0, 11, 3, 5);
      box(0, 4, 0, 7, 3, 5, 1);
      box(0, 7, 0, 9, 1, 5, 2);
      for (const s of sides) model.delete(key(4 * s, 7, -2));
      wheels([-4, 4], 3);
      put(6, 2, 0, 2);
      for (const x of sides) box(0, 4, x * 2, 1, 3, 1, 2);
      break;
    case 'carousel':
      tiers(0, [4.5, 4.2, 1.5, 1.5, 1.5, 1.5, 4.5, 3.6, 3, 2, 1], '20111120101');
      for (const s of sides) for (const t of sides) {
        box(2 * s, 2, 2 * t, 1, 4, 1, 2);
        box(2 * s, 3, 2 * t, 3, 1, 2, 1);
        put(3 * s, 4, 2 * t);
      }
      box(0, 10, 0, 3, 1, 3, 1);
      box(0, 11, 0, 3, 1, 1);
      mark(0, 11, 'cherry');
      break;
    case 'popcorn':
      tiers(0, [2.5, 3, 3, 3.2, 3.6, 3.7, 4, 4.2], '20000002');
      for (const p of model.values()) if ((p.gx + p.gz) % 3 === 0) p.color = 'cocoa';
      for (const x of [-2, 0, 2]) for (const z of [-2, 0, 2]) orb(x, 8, z, 1.6, x || z ? 1.2 : 2, 1.6, 1);
      box(0, 11, 0, 3, 1, 1, 1);
      face(5, 2);
      break;
    case 'rollercoaster':
      box(0, 0, 0, 15, 2, 5, 2);
      for (let x = -7; x <= 7; x++) {
        const y = 7 + Math.round(3 * Math.cos(x * 0.6));
        if (x % 2 === 0) box(x, 2, 0, 1, y - 2, 1);
        box(x, y, 0, 1, 3, 3, 2);
        box(x, y + 2, 0, 1, 1, 3, 1);
      }
      box(0, 12, 0, 4, 2, 3);
      box(0, 14, 0, 4, 1, 3, 2);
      for (const s of sides) {
        box(5 * s, 6, 0, 4, 2, 3);
        box(5 * s, 8, 0, 4, 1, 3, 1);
        put(5 * s, 9, 0, 2);
      }
      break;
    case 'ferriswheel':
      box(0, 0, 0, 9, 2, 5, 2);
      for (const s of sides) {
        for (let j = 0; j < 8; j++) box(s * Math.floor((8 - j) / 3), j + 2, -1, 2, 1, 2, 2);
      }
      for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
        const r = Math.hypot(x, y);
        if (r >= 5.3 && r <= 6.9) box(x, 9 + y, 0, 1, 1, 2, 2);
        else if (r < 5.3 && (!x || !y || Math.abs(x) === Math.abs(y))) {
          put(x, 9 + y, 0);
          if (x && y) put(x - Math.sign(x), 9 + y, 0);
        }
      }
      orb(0, 9, 0, 2, 2, 2, 1);
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        const x = Math.round(6 * Math.cos(a)), y = 8 + Math.round(6 * Math.sin(a));
        box(x, y, 1, 3, 2, 2, j % 2);
        box(x, y, 2, 1, 2, 1, 1 - j % 2);
      }
      break;

    case 'mushroom':
      tiers(0, [3.7, 3, 3, 3, 3, 5, 4.5, 3.7, 3, 1.5], '2111120000');
      for (const s of sides) for (const t of sides) {
        orb(s * 2, 7, t * 2, 1.3, 1.5, 1.3, 1);
        mark(2 * s, 7, 'sprinkle');
      }
      box(0, 1, 3, 3, 3, 1, 2);
      break;
    case 'cactus':
      tiers(0, [3.2, 3.6, 3.7, 4, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2, 1], '2112');
      for (const s of sides) {
        const y = 6 + s;
        box(4 * s, y, 0, 4, 2, 2);
        box(5 * s, y + 2, 0, 2, 2, 2);
        tiers(y + 4, [1], '1', 5 * s);
      }
      tiers(13, [1.5, 1, 1.5], '111');
      face(9);
      break;
    case 'pineapple':
      orb(0, 5, 0, 4, 5.2, 4);
      for (const p of model.values()) if ((p.gy + p.gx + p.gz) % 4 === 0) p.color = 'cocoa';
      for (let j = 0; j < 4; j++) for (const s of sides) {
        box(j * s, 9 + j, 0, 2, 2, 2, 1);
        box(0, 9 + j, j * s, 2, 2, 2, 1);
      }
      for (const s of sides) {
        model.delete(key(4 * s, 5, 0));
        mark(s * 2, 5, 'sprinkle');
      }
      break;
    case 'candyhouse':
      box(0, 0, 0, 7, 5, 7);
      for (let j = 0; j < 5; j++) box(0, 5 + j, 0, 9 - 2 * j, 1, 7, j % 2 ? 1 : 2);
      box(2, 7, -1, 2, 4, 2, 1);
      box(0, 1, 3, 3, 3, 1, 2);
      for (const s of sides) for (const t of sides) {
        box(s * 3, 0, 3 * t, 1, 5, 1, 1);
        box(s * 3, 2, t, 1, 2, 2, 2);
      }
      break;
    case 'ufo':
      tiers(0, [2.5, 3.2, 5, 6, 5, 3.2, 3, 2.5, 1.5], '102020111');
      for (const p of model.values()) if (p.gy === 3 && (Math.abs(p.gx) + Math.abs(p.gz)) % 2) p.color = palette[1];
      box(0, 9, 0, 3, 1, 3, 2);
      box(0, 10, 0, 2, 1, 1, 1);
      face(6, 2);
      break;
    case 'robot':
      box(0, 2, 0, 7, 5, 5);
      box(0, 7, 0, 5, 1, 3, 2);
      box(0, 8, 0, 7, 4, 5);
      box(0, 9, 2, 7, 2, 1, 2);
      box(0, 3, 2, 3, 3, 1, 1);
      box(0, 12, 0, 1, 2, 1, 2);
      tiers(14, [1], '1');
      put(0, 15, 0, 1);
      for (const s of sides) {
        box(s * 2, 0, 0, 2, 2, 4, 2);
        box(s * 4.5, 3, 0, 2, 4, 3, 1);
        box(s * 4.5, 1, 0, 2, 2, 3, 2);
        box(s * 4, 5, 0, 1, 2, 2, 2);
        box(s * 4, 9, 0, 1, 2, 2, 1);
        mark(2 * s, 10, 'eye');
      }
      break;
    case 'satellite':
      tiers(0, [2.5, 3, 3, 3, 3, 3, 3, 3, 2, 1], '2010201021');
      for (const s of sides) {
        box(s * 4, 4, 0, 3, 2, 2, 2);
        box(s * 7, 2, 0, 5, 6, 3);
        for (const t of sides) {
          for (const y of [2, 5, 7]) box(s * 7, y, t, 5, 1, 1, 2);
          box(s * 7, 2, t, 1, 6, 1, 1);
        }
      }
      tiers(10, [1, 1.5, 2], '212');
      model.delete(key(0, 12, 0));
      break;
    case 'train':
      box(0, 1, 0, 13, 2, 3, 2);
      box(4, 3, 0, 4, 6, 5);
      box(4, 5, 0, 4, 2, 5, 1);
      box(4, 9, 0, 6, 1, 5, 2);
      for (let x = -6; x <= 1; x++) orb(x, 5, 0, 0.5, 2.5, 2.5, x % 4 ? 0 : 1);
      tiers(8, [1, 1, 1.5], '221', -4);
      wheels([-5, -1, 4], 3);
      for (const x of [-5, -1, 4]) for (const s of sides) put(x, 1, 2 * s, 2);
      for (const x of [-6, -2, 5]) model.delete(key(x, 0, 3));
      for (const x of [-6, -2]) model.delete(key(x, 0, -3));
      mark(-6, 5, 'sprinkle');
      break;
    case 'rocket':
      tiers(0, [1, 1.5, 2.5, 3, 3.2, 3.2, 3.2, 3.2, 3.2, 3.2, 3, 2.5, 2, 1.5, 1], '112020000021111');
      for (const s of sides) for (let i = 0; i < 6; i++) {
        const gap = i < 4 ? 4 : 3;
        box(gap * s, i + 1, 0, 3, 1, 2, i ? 1 : 2);
        box(0, i + 1, gap * s, 2, 1, 3, i ? 1 : 2);
      }
      tiers(15, [1.5, 1], '12');
      orb(0, 8, 3, 2, 2, 1, 2);
      mark(0, 8, 'sprinkle');
      break;
    case 'starstation':
      tiers(0, [1.5, 2, 2.5, 2.9, 3, 3, 2.9, 2.5, 2, 1.5], '2100200212');
      for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) {
        const r = Math.hypot(x, z);
        if (r < 7.2 && (r > 5.7 || !x || !z)) {
          put(x, 3, z, 2);
          put(x, 6, z, 1);
          put(x, 7, z, 2);
        }
      }
      for (const s of sides) {
        box(s * 6, 3, 0, 2, 4, 3);
        box(s * 6, 1, 0, 2, 2, 3, 1);
        box(0, 3, s * 6, 3, 4, 2);
      }
      break;

    case 'pagoda':
      for (let j = 0; j < 3; j++) {
        const y = j * 4, w = 7 - j * 2;
        box(0, y, 0, w, 3, w);
        box(0, y + 3, 0, w + 2, 1, w + 2, 2);
        for (const s of sides) for (const t of sides) {
          const r = (w + 1) / 2;
          put(s * r, y + 4, t * r, 1);
          box(s * (r - 1), y, t * (r - 1), 1, 3, 1, 1);
        }
      }
      tiers(12, [1.5, 1, 0.5], '121');
      box(0, 0, 0, 9, 2, 9, 2);
      tiers(15, [1], '1');
      break;
    case 'knight':
      tiers(0, [3, 3, 3.2, 3.2, 3.2, 3.2, 2.5, 3, 3.2, 3.2, 3, 2.5], '200120002000');
      box(0, 9, 3, 5, 2, 1, 2);
      for (const x of [-2, 0, 2]) put(x, 9, 3);
      orb(0, 13, -1, 1.5, 2, 2.5, 1);
      orb(-4, 5, 2, 2.4, 3.6, 1.7, 1);
      box(-4, 3, 3, 1, 5, 1, 2);
      box(-4, 6, 3, 3, 1, 1, 2);
      box(4, 4, 0, 3, 2, 2, 2);
      box(5, 6, 0, 1, 8, 3, 1);
      box(5, 6, 0, 5, 1, 1, 2);
      box(5, 14, 0, 1, 2, 1, 1);
      break;
    case 'airship':
      orb(0, 6, 0, 8.5, 3.6, 3.6);
      for (const p of model.values()) if (p.gx % 4 === 0) p.color = 'cocoa';
      box(0, 0, 0, 7, 2, 3, 1);
      for (const s of sides) box(s * 3, 2, 0, 1, 2, 3, 2);
      box(-7, 6, 0, 2, 5, 1, 1);
      box(-7, 6, 0, 2, 1, 7, 1);
      break;
    case 'unicorn':
    case 'dino':
    case 'mechadragon': {
      const pony = theme === 'unicorn', dragon = theme === 'mechadragon';
      orb(0, 4, 0, 3.6, 3.2, 5.1);
      tiers(6, [2.5, 2.5, 2.5], '021', 0, 2);
      orb(0, 10, 3, 3.2, 2.6, 3.5, 0, 'head');
      box(0, 9, 6, 5, 2, 2, 1);
      for (const s of sides) {
        for (const t of sides) {
          box(s * 2, 0, t * 2, 2, 4, 2, 2);
          box(s * 2, 1, t * 2, 2, 2, 2, 1);
        }
        if (dragon) {
          box(s * 2, 12, 2, 1, 3, 2, 2);
          put(s * 2, 15, 2, 1);
          for (let j = 0; j < 6; j++) {
            box((3 + j) * s, 5 + j, 0, 1, 2, 2, 2);
            box((3 + j) * s, 3 + j % 3, 0, 1, j + 2 - j % 3, 1, 1);
          }
        }
      }
      if (dragon) orb(0, 5, 5, 1.5, 1.5, 1, 1);
      if (pony) {
        tiers(12, [1, 0.5, 0.5, 0.5], '1211', 0, 4);
        box(0, 7, 0, 2, 5, 2, 1);
      } else {
        for (let j = 0; j < 4; j++) box(0, 6, -2 * j, 2, 4 - j, 1, 1);
      }
      orb(0, 4, -6, 1.5, 2, 2.5, 2);
      if (pony) orb(0, 4, -6, 2.6, 3.2, 2.6, 1);
      else if (dragon) orb(0, 4, -7, 2, 2, 2, 1);
      else orb(0, 4, 0, 4, 4, 5.2);
      if (pony) box(0, 13, 2, 3, 1, 1, 2);
      else if (dragon) box(0, 6, -7, 3, 2, 3, 2);
      else for (const s of sides) {
        box(s * 4, 4, 0, 1, 2, 2, 1);
        put(s * 4, 4, 1, 2);
      }
      face(11, 2, 'nose');
      break;
    }
    case 'phoenix':
      orb(0, 5, 0, 3.2, 4.5, 3.2);
      orb(0, 10, 1, 3, 3, 3);
      for (const s of sides) {
        box(s, 0, 0, 1, 3, 3, 2);
        for (let j = 0; j < 6; j++) {
          const x = s * (3 + j);
          box(x, 5 + j, 0, 1, 4, 2, 1);
          box(x, 3 + j % 3, 0, 1, j + 2 - j % 3, 2, 2);
        }
        box(s, 12, 0, 1, 3, 2, 1);
      }
      for (let z = -2; z >= -7; z--) box(0, 7 + z, z, 3, 2, 1, Math.abs(z % 2));
      tiers(13, [2, 2, 1.5], '121');
      face(10, 1, 'bill');
      break;
    case 'castle':
      box(0, 0, 0, 9, 4, 7);
      box(0, 4, 0, 5, 4, 5, 1);
      for (const s of sides) for (const t of sides) {
        box(s * 3, 4, t * 3, 3, 4, 3);
        tiers(8, [1.5, 1, 0.5], '221', s * 3, t * 3);
      }
      box(0, 0, 3, 3, 3, 1, 2);
      flag(0, 8, 0);
      box(0, 2, 4, 3, 1, 1, 1);
      break;
    case 'luckycat':
      tiers(0, [3.2, 4, 4, 4, 4, 3.2, 3], '2000011');
      orb(0, 9, 0, 4.6, 3, 3.2, 0, 'head');
      for (const s of sides) box(s * 3, 11, 0, 2, 3, 2, 2, 'ear');
      box(-4, 3, 4, 2, 3, 4, 1, 'arm_l');
      box(-4, 6, 6, 2, 7, 2, 0, 'arm_l');
      orb(3, 4, 3, 1.6, 2, 1.5, 1, 'arm_r');
      for (const x of [-1, 0, 1]) model.delete(key(x, 0, -3));
      mark(0, 5, 'cherry');
      face(10, 2, 'nose');
      break;
    case 'crown':
      tiers(0, [5, 5.3, 5.3, 5.3, 5.3], '20120');
      tiers(5, [1.5, 1, 0.5], '212');
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * i / 4;
        const x = Math.round(4 * Math.cos(a)), z = Math.round(4 * Math.sin(a));
        box(x, 5, z, 3, 1, 3);
        box(x, 6, z, 1, 2, 1, 2);
        tiers(8, [1], '1', x, z);
      }
      break;
  }
  const cells = subdivide([...model.values()], level);
  const bounds3d = boundsOf(cells);
  const grid = new VoxelGrid(cells, bounds3d);
  const depths = grid.shellDepths();
  // Give the two introductory toys full four-shot color groups by hand.
  // Later levels budget their angular pockets against the opening board.
  cells.forEach((p, i) => {
    const { gx, gy, gz } = p;
    if (level === 1) {
      if (gy === 3 && gz === 2 && Math.abs(gx) === 1) p.color = 'red';
      if (gy === 3 && gz === -3 && !gx) p.color = 'amber';
    } else if (depths[i]) {
      p.part = 'core';
      if (level === 2) p.color = gy === 2 && gz === -2 ? 'red' : 'green';
    } else if (level === 2) {
      // Keep one blue pupil on each side. Add a headband and a tail tip.
      if ((gy === 5 || gy === 6) && !p.accent) p.color = 'amber';
      if ((gy === 7 && gz >= 2)
        || (gy === 3 && gz === -3 && Math.abs(gx) === 1)) p.color = 'red';
    }
  });
  return { theme, cells, palette, depths, bounds3d, grid };
}
