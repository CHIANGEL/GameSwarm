import type { CoreState, Point, Piece, Pour, Route } from './types.ts';
import { clamp, delta, fits, matches, outlet, pos, routes, search } from './geometry.ts';
import { levelBoard, levels } from './levels.ts';

import { plan, unlock } from './planner.ts';

export const maxLevels = levels.length;
function fresh(level: number): CoreState {
  const board = levelBoard(level);
  return {
    ...board,
    level,
    waveTier: levels[level - 1].waveTier,
    maxLevels,
    status: 'playing',
    moves: 0,
    total: board.pieces.length,
    combo: 0,
    bestCombo: 0,
    elapsed: 0,
    score: 0,
    pours: [],
  };
}
type Grab = { p: Piece; origin: Point; down: Point; travel: number; obstructed: boolean };
export class GameSimulation {
  state: CoreState;
  grab: Grab | null = null;
  private suggested?: Route[];
  private trail: { id: number; origin: Point }[] = [];
  blocked = false;
  idle = 0;
  private lastClear = -100;
  private started = false;

  constructor(level: number) {
    this.state = fresh(level);
  }
  get choices(): Route[] {
    if (this.suggested) return this.suggested;
    const b = this.state;
    const options = routes(b);
    if (b.level === 1 && !b.moves) {
      options.sort((a, c) => Number(b.pieces[c.id].color === 0) - Number(b.pieces[a.id].color === 0));
    }
    if (!options.length && b.pieces.length) {
      // Spend the search budget only when the player actually requests help.
      // In a deep detour even the last surviving parking move can be undone.
      const undo = this.trail.at(-1);
      const step =
        plan(b, 2, 32)?.actions[0] ??
        unlock(b) ??
        (undo && search(b, b.pieces.find((p) => p.id === undo.id)!, undo.origin));
      if (step) options.push(step);
    }
    return (this.suggested = options);
  }
  tick(dt: number, speed: number) {
    const s = this.state;
    this.idle += dt;
    if (s.status === 'playing' && this.started) s.elapsed += dt;
    if (s.status === 'won') return;
    for (const e of s.pours) e.age += dt * speed;
    if (s.pours.length) s.pours = s.pours.filter((e) => e.age < e.duration + 0.39);
    if (s.status === 'draining' && s.pours.length === 0) s.status = 'won';
  }
  begin(at: Point): Piece | undefined {
    if (this.grab || this.state.status !== 'playing') return;
    // Small thumb allowance around the outside of the tray and visible bevels.
    const p =
      this.state.pieces.find((p) =>
        p.cells.some(
          (c) => Math.abs(at.x - p.x - c.x - 0.5) <= 0.5 && Math.abs(at.y - p.y - c.y - 0.5) <= 0.5,
        ),
      ) ??
      this.state.pieces.find((p) =>
        p.cells.some(
          (c) => Math.abs(at.x - p.x - c.x - 0.5) < 0.585 && Math.abs(at.y - p.y - c.y - 0.5) < 0.585,
        ),
      );
    if (!p) return;
    this.grab = { p, origin: pos(p), down: pos(at), travel: 0, obstructed: false };
    this.started = true;
    this.blocked = false;
    this.idle = 0;
    return p;
  }
  move(at: Point): Pour | undefined {
    const g = this.grab;
    if (!g) return;
    const { p, origin, down } = g,
      b = this.state;
    const x = clamp(origin.x + at.x - down.x, 0, b.cols - p.w),
      y = clamp(origin.y + at.y - down.y, 0, b.rows - p.h);
    // Absolute pointer offset. Sweep both axes in sub-cell increments so even a
    // single coalesced pointermove can't tunnel through a one-cell obstruction.
    const from = pos(p),
      steps = Math.max(1, Math.ceil(Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) * 12));
    const slide = (axis: 'x' | 'y', to: number) => {
      const other = axis === 'x' ? 'y' : 'x',
        base = p[axis],
        cross = p[other];
      p[axis] = to;
      if (fits(b, p, p.x, p.y)) return;
      if (Math.abs(cross - Math.round(cross)) < 0.23) {
        p[other] = Math.round(cross);
        if (fits(b, p, p.x, p.y)) return;
        p[other] = cross;
      }
      p[axis] = to > base ? Math.ceil(base) : Math.floor(base);
      if (!fits(b, p, p.x, p.y) || Math.abs(p[axis] - to) > Math.abs(base - to)) p[axis] = base;
    };
    for (let i = 1; i <= steps; i++) {
      const nx = from.x + ((x - from.x) * i) / steps,
        ny = from.y + ((y - from.y) * i) / steps;
      if (Math.abs(nx - p.x) > Math.abs(ny - p.y)) {
        slide('x', nx);
        slide('y', ny);
      } else {
        slide('y', ny);
        slide('x', nx);
      }
      const snap = { x: Math.round(p.x), y: Math.round(p.y) };
      if (delta(p, snap) < 0.235 && fits(b, p, snap.x, snap.y) && matches(b, p, snap)) {
        Object.assign(p, snap);
        return this.drain(p);
      }
    }
    g.travel += delta(from, p);
    g.obstructed = delta(p, { x, y }) > 0.22 || delta(at, down) > delta(p, origin) + 0.34;
  }
  cancel() {
    if (this.grab) Object.assign(this.grab.p, this.grab.origin);
    this.grab = null;
  }
  release(): Pour | 'blocked' | 'park' | 'tap' {
    if (!this.grab) return 'tap';
    const { p, origin, obstructed, travel } = this.grab;
    this.grab = null;
    this.idle = 0;
    const snap = { x: Math.round(p.x), y: Math.round(p.y) };
    Object.assign(p, origin);
    if (!delta(snap, origin)) return obstructed || travel > 0.55 ? 'blocked' : 'tap';
    // A parked piece can retrace the same route, even if more blocks
    // drain in the meantime. Never reject a legal move for being suboptimal.
    if (!search(this.state, p, snap)) return 'blocked';
    Object.assign(p, snap);
    if (matches(this.state, p, p)) return this.drain(p);
    const previous = this.trail.at(-1);
    if (previous?.id === p.id && delta(snap, previous.origin) === 0) this.trail.pop();
    else this.trail.push({ id: p.id, origin });
    this.state.moves++;
    this.suggested = undefined;
    return 'park';
  }
  private drain(p: Piece): Pour {
    const s = this.state;
    this.grab = null;
    this.trail = this.trail.filter((entry) => entry.id !== p.id);
    s.pieces = s.pieces.filter((q) => q.id !== p.id);
    s.moves++;
    s.combo = s.elapsed - this.lastClear <= 3.15 ? s.combo + 1 : 1;
    this.lastClear = s.elapsed;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    s.score += 100 * s.combo;
    const e = {
      piece: p,
      outlet: outlet(s, p.color),
      age: 0,
      duration: s.combo >= 3 ? 0.305 : 0.35,
      combo: s.combo,
    };
    s.pours.push(e);
    this.idle = 0;
    if (!s.pieces.length) s.status = 'draining';
    this.suggested = undefined;
    return e;
  }
}
