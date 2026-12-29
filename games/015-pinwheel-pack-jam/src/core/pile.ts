import { glassFirst, wave } from './board';
import type { Board, Point } from './types';

export interface Piece extends Point {
  id: number;
  kind: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  angle: number;
  spin: number;
  glass: boolean;
}
export const pond = { w: 360, h: 218, size: 48 };
export const center = (p: Piece) => ({ x: p.x, y: p.y - p.z * 0.38 });

export class Pile {
  pieces: Piece[] = [];
  private seed: number;
  private awake = 0;
  private anchored?: number[];
  get moving() {
    return this.awake > 0;
  }
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  constructor(b: Board) {
    this.seed = b.level * 4634;
    const stock = b.stock.flatMap((n, k) => Array<number>(n).fill(k));
    for (let i = stock.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [stock[j], stock[i]] = [stock[i], stock[j]];
    }
    // Staggered rows under a second, freely displaceable layer.
    const spots = Array.from({ length: 45 }, (_, i) => ({
      x: 20 + (i % 9) * 39 + (Math.floor(i / 9) % 2) * 9,
      y: 26 + Math.floor(i / 9) * 41,
    }));
    for (let i = 0; i < stock.length; i++) {
      const pos = spots.splice(Math.floor(this.random() * spots.length), 1)[0] ?? {
        x: 52 + this.random() * 251,
        y: 51 + this.random() * 118,
      };
      const kind = stock[i];
      this.pieces.push({
        id: i,
        kind,
        glass: false,
        x: Math.max(
          24,
          Math.min(
            336,
            180 + (pos.x - 180) * (0.93 - Math.abs(pos.y - 109) * 0.0016) + this.random() * 15 - 7,
          ),
        ),
        y: Math.max(24, Math.min(194, 109 + (pos.y - 109) * 0.9 + this.random() * 14 - 7)),
        z: 0,
        vz: 0,
        vx: 0,
        vy: 0,
        angle: (this.random() - 0.5) * (kind === 2 ? 0.32 : 1.1),
        spin: 0,
      });
    }
    // Spread the opening glass set across the actual pile without changing
    // stock, positions or the random sequence. Draw all three above the pile.
    if (glassFirst(b)) {
      const options = this.pieces.filter((p) => p.kind === wave(b).glass);
      const span = (a: Piece, b: Piece) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      let best = -1;
      let chosen: Piece[] = [];
      for (const [i, a] of options.entries()) {
        for (let j = i + 1; j < options.length; j++) {
          const other = options[j];
          for (let k = j + 1; k < options.length; k++) {
            const last = options[k];
            const gap = Math.min(span(a, other), span(a, last), span(other, last));
            if (gap > best) {
              chosen = [a, other, last];
              best = gap;
            }
          }
        }
      }
      for (const p of chosen) p.glass = true;
    }
    this.pieces.sort((a, b) => Number(a.glass) - Number(b.glass) || a.y - b.y);
  }
  refill(b: Board) {
    let bubbles = 3;
    for (const piece of this.pieces) {
      piece.glass = glassFirst(b) && piece.kind === wave(b).glass && bubbles-- > 0;
    }
    this.shake(wave(b).glass);
    this.awake = 0.8;
  }
  hit(at: Point) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i],
        q = center(p);
      if (Math.hypot(at.x - q.x, at.y - q.y) <= pond.size * 0.47) return p;
    }
  }
  visible() {
    return this.pieces.filter((p) => this.hit(center(p)) === p);
  }
  // A thumb can catch the rim of a visible legal toy. Never reach through
  // a different toy's center or dig up an invisible piece on an edge tap.
  aim(at: Point, extra: number, legal: (p: Piece) => boolean, lit: number[] = []) {
    const direct = this.hit(at);
    const distance = (p: Piece) => Math.hypot(p.x - at.x, center(p).y - at.y);
    if (direct && distance(direct) < pond.size * 0.22) return direct;
    const litToy = this.pieces.find((p) => lit.includes(p.id) && distance(p) < pond.size * 0.54);
    if (litToy) return litToy;
    if (direct && distance(direct) < pond.size * 0.3) return direct;
    let candidate = direct;
    let best = direct && legal(direct) ? distance(direct) : pond.size * 0.47 + extra;
    for (const p of this.pieces) {
      const d = distance(p);
      if (d < best && legal(p) && this.hit(center(p)) === p) {
        candidate = p;
        best = d;
      }
    }
    return candidate;
  }
  // On a guided pickup push the loose layer aside. Keep the remaining
  // lit toys on top, stationary until the user deliberately stirs.
  part(at: Point, anchored: number[]) {
    this.awake = Math.max(this.awake, 0.85);
    this.anchored = anchored;
    for (const p of this.pieces) {
      if (anchored.includes(p.id)) continue;
      const dx = p.x - at.x, dy = p.y - at.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const power = Math.max(0, 1 - d / 165);
      if (!power) continue;
      p.vx += (dx - dy * 0.52) * power * 550 / d;
      p.vy += (dy + dx * 0.52) * power * 400 / d;
      p.vz = Math.max(p.vz, 425 * power);
      p.spin += (p.id % 2 ? 12 : -12) * power;
    }
    const depth = (p: Piece) => anchored.includes(p.id) ? 1000 : p.vz;
    this.pieces.sort((a, b) => depth(a) - depth(b));
  }
  stir(at: Point, delta: Point) {
    this.anchored = undefined;
    this.awake = 1.6;
    const speed = Math.hypot(delta.x, delta.y);
    for (const p of this.pieces) {
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      const power = Math.min(1, speed / 12) * Math.max(0, 1 - d / 94);
      if (!power) continue;
      const force = (power * 300) / Math.max(speed, 1);
      p.vx = p.vx * 0.58 + delta.x * force;
      p.vy = p.vy * 0.58 + delta.y * force;
      p.spin = (this.random() - 0.5) * 14 * power;
      p.vz = Math.max(p.vz, power * 260);
    }
    this.pieces.sort((a, b) => a.vz - b.vz);
  }
  shake(want: number) {
    this.anchored = undefined;
    this.awake = 2;
    for (const p of this.pieces) {
      p.vx = (this.random() - 0.5) * 950;
      p.vy = (this.random() - 0.5) * 740;
      p.vz = 90 + this.random() * 220;
      p.spin = (this.random() - 0.5) * 19;
    }
    // Free shake always surfaces at least one copy of the requested kind.
    const priority = (p: Piece) => Number(p.glass) * 1000 + Number(p.kind === want) * 400 + p.vz;
    this.pieces.sort((a, b) => priority(a) - priority(b));
  }
  step(dt: number) {
    if (this.awake <= 0) return;
    this.awake -= dt;
    if (this.awake < 1e-9) {
      this.awake = 0;
      this.anchored = undefined;
      for (const p of this.pieces) p.vx = p.vy = p.vz = p.z = p.spin = 0;
      return;
    }
    const drag = Math.exp(-4.6 * dt);
    for (const p of this.pieces) {
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.z += dt * p.vz;
      p.vz -= dt * 1010;
      if (p.z < 0) {
        p.z = 0;
        p.vz = p.vz < -90 ? -p.vz * 0.32 : 0;
      }
      p.angle += dt * p.spin;
      if (p.kind === 2 || p.glass) p.angle *= drag;
      p.spin *= drag;
      p.vx *= drag;
      p.vy *= drag;
    }
    // Equal mass circles in shallow layers. Pieces that jump clear can pass over
    // one another, so the player can actually dig into the pile.
    for (let i = 0; i < this.pieces.length; i++) {
      const a = this.pieces[i];
      for (let j = 0; j < i; j++) {
        const b = this.pieces[j],
          dx = b.x - a.x,
          dy = b.y - a.y;
        const r2 = dx * dx + dy * dy;
        if (r2 > 32 * 32 || r2 < 1e-9 || Math.abs(a.z - b.z) > 10) continue;
        if (this.anchored?.includes(a.id) || this.anchored?.includes(b.id)) continue;
        const d = Math.sqrt(r2),
          nx = dx / d,
          ny = dy / d;
        const impulse = Math.max(0, ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.78);
        const shift = 0.36 * (32 - d);
        a.x -= nx * shift;
        a.y -= ny * shift;
        b.x += nx * shift;
        b.y += ny * shift;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
      }
    }
    for (const p of this.pieces) {
      if (p.x < 22 || p.x > 338) {
        p.x = Math.max(22, Math.min(338, p.x));
        p.vx *= -0.67;
      }
      if (p.y < 22 || p.y > 196) {
        p.y = Math.max(22, Math.min(196, p.y));
        p.vy *= -0.67;
      }
    }
  }
}
