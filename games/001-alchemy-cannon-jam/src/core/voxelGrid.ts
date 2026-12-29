import type { GolemVoxel, LevelDef } from './types';

type Cell = Pick<GolemVoxel, 'gx' | 'gy' | 'gz'>;
type Bounds = LevelDef['bounds3d'];

export function boundsOf(cells: Cell[]): Bounds {
  const x = cells.map(v => v.gx), y = cells.map(v => v.gy), z = cells.map(v => v.gz);
  return {
    minX: Math.min(...x), maxX: Math.max(...x),
    minY: Math.min(...y), maxY: Math.max(...y),
    minZ: Math.min(...z), maxZ: Math.max(...z),
  };
}

// Opposite directions are paired so d ^ 1 is the face revealed on a neighbor.
// The underside touches the turntable and is never a firing surface.
const directions = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
export const OPEN_FACES = 0b011111;
const TOP = 1 << 4;
const FRONT_COS = Math.cos(52 * Math.PI / 180);
const MAX_SLOPE = Math.tan(52 * Math.PI / 180);
const EPS = 1e-9;

export function viewAt(theta: number) {
  // World +Z expressed in local coordinates.
  const x = -Math.sin(theta), z = Math.cos(theta);
  const faces = (z >= FRONT_COS - EPS ? 1 : -z >= FRONT_COS - EPS ? 2 : 0)
    | (x >= FRONT_COS - EPS ? 4 : -x >= FRONT_COS - EPS ? 8 : 0);
  return { x, z, faces };
}
type View = ReturnType<typeof viewAt>;

/** Static dense lattice. All search branches can share its indices and adjacency. */
export class VoxelGrid {
  readonly cx: number;
  readonly cz: number;
  readonly neighbors: Int32Array;
  private readonly index: Int32Array;
  private readonly width: number;
  private readonly depth: number;

  constructor(cells: Cell[], private readonly bounds: Bounds) {
    const { minX, maxX, minY, maxY, minZ, maxZ } = bounds;
    this.cx = (minX + maxX) / 2;
    this.cz = (minZ + maxZ) / 2;
    this.width = maxX - minX + 1;
    this.depth = maxZ - minZ + 1;
    this.index = new Int32Array(this.width * this.depth * (maxY - minY + 1)).fill(-1);
    this.neighbors = new Int32Array(cells.length * 6);
    cells.forEach(({ gx, gy, gz }, i) => { this.index[this.offset(gx, gy, gz)] = i; });
    cells.forEach(({ gx, gy, gz }, i) => {
      for (let d = 0; d < 6; d++) {
        const [dx, dy, dz] = directions[d];
        this.neighbors[i * 6 + d] = this.at(gx + dx, gy + dy, gz + dz);
      }
    });
  }

  private offset(x: number, y: number, z: number) {
    const b = this.bounds;
    return ((y - b.minY) * this.depth + z - b.minZ) * this.width + x - b.minX;
  }

  private at(x: number, y: number, z: number) {
    const b = this.bounds;
    return x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ || y < b.minY || y > b.maxY
      ? -1 : this.index[this.offset(x, y, z)];
  }

  /** Multi-source BFS from the initial skin, through all six adjacent cells. */
  shellDepths() {
    const depths = new Int16Array(this.neighbors.length / 6).fill(-1);
    const queue: number[] = [];
    for (let i = 0; i < depths.length; i++) {
      for (let d = 0; d < 5; d++) {
        if (this.neighbors[i * 6 + d] < 0) {
          depths[i] = 0;
          queue.push(i);
          break;
        }
      }
    }
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k];
      for (let d = 0; d < 6; d++) {
        const j = this.neighbors[i * 6 + d];
        if (j < 0 || depths[j] !== -1) continue;
        depths[j] = depths[i] + 1;
        queue.push(j);
      }
    }
    return depths;
  }

  /** An empty neighboring cell alone doesn't rule out a blocker across a gap.
   * Trace from each eligible face center towards the cannons, crossing grid
   * boundaries in order. A ray through a corner skips the two tangent cells. */
  private clearRay(v: Cell, face: number, view: View, voxels: GolemVoxel[]) {
    const [nx, , nz] = directions[face];
    const sx = Math.sign(view.x), sz = Math.sign(view.z);
    const dx = Math.abs(view.x) < EPS ? Infinity : 1 / Math.abs(view.x);
    const dz = Math.abs(view.z) < EPS ? Infinity : 1 / Math.abs(view.z);
    let tx = nx ? dx : dx / 2, tz = nz ? dz : dz / 2;
    let x = v.gx + nx, z = v.gz + nz;
    const b = this.bounds;
    while (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      const i = this.index[this.offset(x, v.gy, z)];
      if (i >= 0 && voxels[i].alive) return false;
      const next = Math.min(tx, tz) + EPS;
      if (tx <= next) { x += sx; tx += dx; }
      if (tz <= next) { z += sz; tz += dz; }
    }
    return true;
  }

  private clearTop(v: Cell, voxels: GolemVoxel[]) {
    const stride = this.width * this.depth;
    for (let at = this.offset(v.gx, v.gy + 2, v.gz); at < this.index.length; at += stride) {
      const i = this.index[at];
      if (i >= 0 && voxels[i].alive) return false;
    }
    return true;
  }

  /** Sweep from the normal to the cone edge in one direction. In a row
   * 'forward' cells away from the face, a blocker at lateral offset 'side'
   * covers slopes from (side-.5)/forward to (side+.5)/(forward-1).
   * Jump straight to the far tangent and retry closer rows at the new
   * slope. This also detects oblique openings between cardinal views. */
  private openWedge(v: Cell, face: number, sign: number, voxels: GolemVoxel[]) {
    const [nx, , nz] = directions[face];
    const b = this.bounds;
    let slope = 0;
    retry: while (slope < MAX_SLOPE) {
      for (let forward = 1; ; forward++) {
        const start = Math.floor((forward - 1) * slope + 0.5 + EPS);
        const end = Math.floor(forward * slope + 0.5 + EPS);
        for (let side = start; side <= end; side++) {
          const x = v.gx + nx * forward + sign * nz * side;
          const z = v.gz + nz * forward - sign * nx * side;
          if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
          const i = this.index[this.offset(x, v.gy, z)];
          if (i >= 0 && voxels[i].alive) {
            if (forward === 1) return false;
            slope = (side + 0.5) / (forward - 1);
            continue retry;
          }
        }
      }
    }
    return false;
  }

  hasOpening(v: Cell, mask: number, voxels: GolemVoxel[]) {
    if ((mask & TOP) && this.clearTop(v, voxels)) return true;
    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) && (this.openWedge(v, d, 1, voxels) || this.openWedge(v, d, -1, voxels))) return true;
    }
    return false;
  }

  isFrontFacing(v: Cell, mask: number, view: View, voxels: GolemVoxel[]) {
    const facing = mask & view.faces;
    if (facing) {
      for (let d = 0; d < 4; d++) {
        if ((facing & (1 << d)) && this.clearRay(v, d, view, voxels)) return true;
      }
    }
    if (!(mask & TOP) || (v.gx - this.cx) * view.x + (v.gz - this.cz) * view.z < -EPS) return false;
    // Top shots can arc onto the near half, but never through an overhang.
    return this.clearTop(v, voxels);
  }
}
