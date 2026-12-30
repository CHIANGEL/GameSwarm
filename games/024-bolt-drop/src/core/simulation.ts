import { createLevel, rotate } from './levels.ts';
import type { Bolt, Color, CoreState, Delivery, Plate, Point, Target } from './types.ts';

const STEP = 1 / 120,
  GRAVITY = 2740;
export function position(p: Plate, b: Point) {
  const offset = rotate(b.x, b.y, p.angle);
  return { x: p.x + offset.x, y: p.y + offset.y };
}

export function targets(s: CoreState): Target[] {
  const available: Target[] = [];
  let attached = 0;
  for (const p of s.plates) {
    if (!p.left) continue;
    for (const b of p.bolts) {
      if (b.removed || b.covers & attached) continue;
      available.push({ ...position(p, b), id: b.id, color: b.color, plate: p.id });
    }
    attached |= 1 << p.id;
  }
  return available;
}

// Fixed hinge, uniform sheet. Parallel-axis theorem gives I/m about the surviving bolt.
// Transfer the centre's tangential velocity on release. The glass falls clear of the work surface.
function integrate(p: Plate, h: number) {
  if (p.left === 1) {
    const b = p.bolts.find((b) => !b.removed)!;
    const arm = rotate(b.x, b.y, p.angle);
    p.omega += ((-GRAVITY * arm.x) / (p.inertia + b.x * b.x + b.y * b.y) - 1.82 * p.omega) * h;
    p.angle += p.omega * h;
    const r = rotate(b.x, b.y, p.angle);
    p.x = p.pivot!.x - r.x;
    p.y = p.pivot!.y - r.y;
    p.vx = r.y * p.omega;
    p.vy = -r.x * p.omega;
  } else if (!p.left && p.age < 1.8) {
    p.age += h;
    p.y += p.vy * h + GRAVITY * h * h * 0.5;
    p.x += p.vx * h;
    p.vy += GRAVITY * h;
    p.angle += p.omega * h;
  }
}

function deliver(s: CoreState, color: Color): Delivery[] {
  const route: Delivery[] = [];
  function insert(index: number, from?: number) {
    const box = s.boxes[index]!;
    const entry: Delivery = { box: index, hole: box.count++, color: box.color, from };
    route.push(entry);
    if (box.count < 3) return;
    entry.seal = true;
    s.packed++;
    // Spares can complete another box in this same input. Preserve
    // distinct active colours for those nested pack operations too.
    const different = s.queue.findIndex((c) => c !== s.boxes[1 - index]?.color);
    const next = s.queue.splice(Math.max(0, different), 1)[0];
    s.boxes[index] = next === undefined ? null : { color: next, count: 0 };
    if (next === undefined) return;
    // Drain the shelf before accepting another input, even while lids are animating.
    while (s.boxes[index]?.color === next && s.spare.includes(next)) {
      const src = s.spare.indexOf(next);
      s.spare.splice(src, 1);
      insert(index, src);
    }
  }
  const index = s.boxes.findIndex((box) => box?.color === color);
  if (index >= 0) insert(index);
  else {
    route.push({ color, box: -1, hole: s.spare.length });
    s.spare.push(color);
    if (s.spare.length === 5) s.status = 'full';
  }
  // Keep the preview truthful for either box. A repeated active colour
  // can now occur only once the queue contains no other colours.
  const fresh = s.queue.findIndex((c) => !s.boxes.some((b) => b?.color === c));
  if (fresh > 0) s.queue.unshift(...s.queue.splice(fresh, 1));
  return route;
}

export class GameSimulation {
  state: CoreState;
  readonly moves: number[] = [];
  private carry = 0;
  private last = -10;
  private clock = 0;
  constructor(level = 1) {
    this.state = createLevel(level);
  }
  tick(dt: number, realTime = dt) {
    this.clock += realTime;
    this.carry += dt;
    while (this.carry + 1e-10 >= STEP) {
      this.carry -= STEP;
      this.state.time += STEP;
      for (const p of this.state.plates) if (p.left < 2) integrate(p, STEP);
    }
  }
  tap(id: number) {
    if (this.state.status !== 'playing') return null;
    const s = this.state,
      t = targets(s).find((t) => t.id === id);
    if (!t) return null;
    const p = s.plates[t.plate];
    const bolt = p.bolts.find((b) => b.id === id) as Bolt;
    this.moves.push(id);
    bolt.removed = true;
    p.left--;
    s.removed++;
    if (p.left === 1) {
      p.pivot = position(p, p.bolts.find((b) => !b.removed)!);
      // A little release impulse also moves plates balanced on their centre pin.
      p.omega = bolt.x > 0 ? 0.46 : -0.46;
    }
    if (!p.left) s.drops++;
    s.combo = this.clock - this.last <= 1.65 + 1e-9 ? s.combo + 1 : 1;
    s.bestCombo = Math.max(s.combo, s.bestCombo);
    this.last = this.clock;
    const route = deliver(s, t.color);
    if (s.total === s.removed) s.status = 'won';
    return { t, route, drop: !p.left, combo: s.combo };
  }
}
