import type { GolemVoxel, LevelDef } from './types';

type Cell = Pick<GolemVoxel, 'gx' | 'gy' | 'gz' | 'part' | 'accent'>;
type Part = Cell['part'];
type Accent = NonNullable<Cell['accent']>;

// Horizontal slices run back to front (+Z). A half-width w fills 2w+1 cells.
const bead = [0, 1, 0];
const small = [0, 1, 2, 1, 0];
const round = [1, 2, 2, 2, 1];
const medium = [0, 2, 2, 3, 2, 2, 0];
const large = [1, 2, 3, 3, 3, 2, 1];
const wide = [1, 2, 3, 4, 4, 4, 3, 2, 1];
const platter = [2, 3, 4, 4, 4, 4, 4, 3, 2];
const sides = [-1, 1];

class Sculpture {
  // Overlapping limbs and decorations replace the part at a lattice site,
  // keeping the body solid and the final voxel count independent of overlaps.
  private readonly grid = new Map<string, Cell>();

  put(gx: number, gy: number, gz: number, part: Part, accent?: Accent) {
    const cell: Cell = { gx, gy, gz, part };
    if (accent) cell.accent = accent;
    this.grid.set([gx, gy, gz].join(), cell);
  }

  slice(y: number, profile: number[], part: Part, z = 0, x = 0) {
    profile.forEach((width, i) => {
      const row = z + i - Math.floor(profile.length / 2);
      for (let u = -width; u <= width; u++) this.put(x + u, y, row, part);
    });
  }

  // Decorations follow the actual contour as a model grows.
  mark(x: number, y: number, accent: Accent) {
    let front: Cell | undefined;
    for (const cell of this.grid.values()) {
      if (cell.gx === x && cell.gy === y && (!front || cell.gz > front.gz)) front = cell;
    }
    if (!front) throw new Error('Missing surface for ' + accent);
    front.accent = accent;
  }

  face(y: number, spacing: number) {
    for (const side of sides) {
      this.mark(side * spacing, y, 'eye');
      this.mark(side * (spacing + 1), y - 1, 'cheek');
    }
  }

  cells() { return [...this.grid.values()]; }
}

function corgi(s: Sculpture, big: boolean) {
  for (const side of sides) {
    for (const z of [-3, -2, 0, 1]) s.put(side, 0, z, side < 0 ? 'leg_l' : 'leg_r');
    s.put(2 * side, 6, 0, 'ear');
    s.put(side, 6, 1, 'ear');
    s.put(2 * side, 6, 1, 'ear');
    s.put(2 * side, 7, 1, 'ear');
  }
  for (const y of [1, 2]) s.slice(y, big ? round : [1, 1, 1, 1, 1], 'torso', -1);
  for (const y of [3, 4]) s.slice(y, big ? round : [1, 2, 2, 1], 'head', big ? 0 : 1);
  s.slice(5, [1, 2, 1], 'head', 1);
  s.slice(3, [1], 'head', 3);
  s.put(0, 2, -4, 'torso');
  s.slice(3, [0, 0, 0], 'torso', -3);
  s.face(4, 1);
  s.mark(0, 3, 'nose');
}

function cupcake(s: Sculpture) {
  s.slice(0, small, 'base');
  for (const y of [1, 2]) s.slice(y, round, 'base');
  s.slice(3, [0, 1, 2, 3, 2, 1, 0], 'torso');
  s.slice(4, small, 'head');
  s.slice(5, bead, 'head', 0, 1);
  s.put(0, 6, 0, 'accent', 'cherry');
  for (const side of sides) {
    s.put(3 * side, 2, 0, 'accent');
    s.put(0, 2, 3 * side, 'accent');
    s.mark(side, 4, 'sprinkle');
  }
  s.face(2, 1);
}

function sundae(s: Sculpture, size: number) {
  s.slice(0, round, 'base');
  s.slice(1, size > 1 ? medium : round, 'base');
  s.slice(2, size ? large : round, 'torso');
  s.slice(3, large, 'torso');
  s.slice(4, size ? medium : round, 'head');
  s.slice(5, small, 'head');
  for (const side of sides) {
    s.slice(4, bead, 'head', 0, 2 * side);
    s.slice(5, bead, 'head', 0, 2 * side);
    s.mark(2 * side, 5, 'sprinkle');
  }
  s.put(0, 6, 0, 'accent', 'cherry');
  for (let y = 5; y <= 7; y++) s.put(2, y, -1, 'accent');
  s.put(3, 7, -1, 'accent', 'sprinkle');
  s.face(2, 1);
}

function pineapple(s: Sculpture, big: boolean) {
  s.slice(0, big ? medium : round, 'base');
  for (let y = 1; y <= 4; y++) s.slice(y, large, 'torso');
  s.slice(5, round, 'head');
  // Arched doorway, round portholes and a crown of splayed leaves.
  for (const y of [0, 1]) s.slice(y, [1], 'accent', 3);
  s.slice(1, [1], 'accent', 4);
  s.put(0, 2, 4, 'accent');
  s.slice(6, bead, 'head');
  for (const side of sides) {
    s.mark(2 * side, 3, 'sprinkle');
    s.put(2 * side, 6, 0, 'head');
    s.put(2 * side, 7, 0, 'head');
    s.put(0, 6, 2 * side, 'head');
    s.put(3 * side, 7, 0, 'head');
  }
  s.put(0, 7, 0, 'head');
  s.put(0, 8, 0, 'head');
}

function cake(s: Sculpture, size: number) {
  s.slice(0, wide, 'base');
  s.slice(1, size >= 2 ? platter : wide, 'torso');
  s.slice(2, size ? platter : wide, 'torso');
  s.slice(3, [round, medium, medium, large][size], 'head');
  s.slice(4, size >= 2 ? medium : round, 'head');
  s.slice(5, size >= 3 ? medium : round, 'head');
  for (const side of sides) {
    for (const x of sides) s.put(x, 1, 4 * side, 'accent');
    s.mark(side, 5, 'sprinkle');
    s.mark(3 * side, 2, 'sprinkle');
  }
  for (const x of [-2, 0, 2]) {
    const height = x === 0 ? 9 : 8;
    for (let y = 6; y < height; y++) s.put(x, y, 0, 'accent');
    s.put(x, height, 0, 'accent', 'flame');
  }
}

function duck(s: Sculpture, size: number) {
  s.slice(0, size ? [1, 3, 4, 4, 4, 4, 4, 3, 1] : wide, 'base');
  s.slice(1, large, 'torso');
  for (const y of [2, 3]) s.slice(y, [1, 2, 3, 3, 3, 3, 3, 2, 1], 'torso');
  s.slice(4, large, 'torso');
  for (const y of [5, 6, 7]) s.slice(y, y <= 4 + size ? medium : round, 'head', 2);
  s.slice(8, size >= 3 ? round : small, 'head', 2);
  s.slice(4, [1, 1], 'torso', -3);
  s.put(0, 4, -5, 'torso');
  for (const side of sides) {
    for (const y of [2, 3]) s.slice(y, [0, 0, 0], side < 0 ? 'arm_l' : 'arm_r', -1, side * 4);
    s.put(side * 3, 1, 2, 'base');
    s.put(side * 3, 1, -2, 'base');
    if (size) {
      s.put(side * 2, 1, -3, 'base');
      s.put(side * 2, 1, 3, 'base');
    }
  }
  for (let x = -1; x <= 1; x++) {
    for (const z of [5, 6]) s.put(x, 6, z, 'accent', 'bill');
  }
  s.face(7, 1);
}

function dino(s: Sculpture, big: boolean) {
  for (const side of sides) {
    s.slice(0, [1, 1, 1, 1], side < 0 ? 'leg_l' : 'leg_r', 1, 2 * side);
  }
  s.slice(1, large, 'torso');
  for (const y of [2, 3]) s.slice(y, big ? platter : wide, 'torso');
  s.slice(4, large, 'torso');
  s.slice(5, [0, 2, 2, 3, 3, 3, 0], 'torso');
  s.slice(0, [0, 0], 'torso', 1);
  for (const side of sides) {
    for (const y of [3, 4]) s.slice(y, [1, 1, 1], side < 0 ? 'arm_l' : 'arm_r', 2, 3 * side);
  }
  s.put(0, 4, -4, 'torso');
  for (const y of [6, 7, 8]) s.slice(y, large, 'head', 1);
  s.slice(9, round, 'head', 1);
  s.slice(6, [2, 1], 'head', 5);
  s.slice(7, [1], 'head', 5);
  // Taper the tail beneath the ridge of plates along the spine.
  s.slice(2, [0, 1, 1, 1], 'torso', -5);
  s.slice(3, [0, 1, 1], 'torso', -5);
  s.put(0, 3, -7, 'torso');
  for (const [y, z] of [[10, 1], [10, 0], [9, -2], [8, -3], [7, -3], [5, -4], [4, -5], [4, -6]]) {
    s.put(0, y, z, 'accent');
  }
  s.face(8, 2);
  s.mark(0, 7, 'nose');
}

function luckyCat(s: Sculpture, big: boolean) {
  s.slice(0, [2, 2, 3, 4, 4, 4, 3, 2, 2], 'base');
  s.slice(1, [2, 3, 3, 3, 3, 3, 2], 'torso');
  for (const side of sides) {
    s.slice(1, round, side < 0 ? 'leg_l' : 'leg_r', 1, 2 * side);
    s.slice(9, [1, 1, 1], 'ear', 0, side * 3);
    s.slice(10, [0, 0], 'ear', 0, side * 3);
  }
  for (const y of [2, 3]) s.slice(y, big ? wide : large, 'torso');
  s.slice(4, large, 'torso');
  if (!big) s.slice(2, [1, 3, 3, 3, 3, 3, 1], 'torso');
  // Collar and hanging bell.
  s.slice(5, large, 'accent');
  s.put(0, 5, 4, 'accent', 'cherry');
  s.put(0, 4, 4, 'accent');
  s.slice(6, wide, 'head');
  s.slice(7, wide, 'head');
  s.slice(8, [2, 3, 3, 3, 3, 3, 2], 'head');
  // One paw rests on the belly, the other bends up beside the ear.
  for (const y of [2, 3]) s.slice(y, bead, 'arm_r', 3, 2);
  for (let y = 3; y <= 5; y++) s.slice(y, bead, 'arm_l', 2, -4);
  s.slice(6, [0, 0, 0], 'arm_l', 2, -5);
  s.put(-4, 6, 2, 'arm_l');
  s.put(-4, 8, 1, 'arm_l');
  s.put(2, 4, 3, 'arm_r');
  for (const y of [7, 8]) s.slice(y, bead, 'arm_l', 2, -5);
  s.slice(9, [0, 0], 'arm_l', 3, -5);
  s.face(7, 2);
  s.mark(0, 6, 'nose');
}

export function buildSculpture(level: number): { theme: LevelDef['sculptureTheme']; cells: Cell[] } {
  const s = new Sculpture();
  let theme: LevelDef['sculptureTheme'];
  if (level === 1 || level === 3) { theme = 'corgi'; corgi(s, level === 3); }
  else if (level === 2) { theme = 'cupcake'; cupcake(s); }
  else if (level <= 6) { theme = 'sundae'; sundae(s, level - 4); }
  else if (level <= 8) { theme = 'pineapple'; pineapple(s, level === 8); }
  else if (level <= 12) { theme = 'cake'; cake(s, level - 9); }
  else if (level <= 16) { theme = 'duck'; duck(s, level - 13); }
  else if (level <= 18) { theme = 'dino'; dino(s, level === 18); }
  else { theme = 'luckycat'; luckyCat(s, level === 20); }
  return { theme, cells: s.cells() };
}
