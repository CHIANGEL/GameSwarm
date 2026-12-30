import { targets, position } from '../core/simulation';
import type { CoreState, Delivery, InteractiveTarget, Point, Plate, Target } from '../core/types';
import {
  bolt,
  disk,
  glass,
  glint,
  gradient,
  hues,
  label,
  line,
  rect,
  shadow,
  surface,
  type Ctx,
} from './paint';
import { desk } from './desk';
import { heading, logo, point } from './guide';
import { slot, tray } from './tray';

type Flight = Delivery & { start: Point; age: number; duration: number; combo: number };
type Particle = Point & {
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  color: string;
  kind: number;
};
type Spark = 'land' | 'seal' | 'impact';
export class CanvasRenderer {
  private c: Ctx;
  private bg!: HTMLCanvasElement;
  // Each level has immutable silhouettes. Reuse them on replay or restart,
  // independently of the new simulation's hinges, removed bolts and velocities.
  private opening?: HTMLCanvasElement;
  private plateLevel = 0;
  private plates = new Map<number, ReturnType<typeof glass>>();
  private flights: Flight[] = [];
  private bursts: Particle[] = [];
  private lids: { box: number; age: number; color: number }[] = [];
  private hits: { plate: Plate; age: number; combo: number }[] = [];
  private text: { x: number; y: number; t: string; age: number; color: string }[] = [];
  private lastPlate = -1;
  private shake = 0;
  private pop = 0;
  private w = 0;
  private h = 0;
  private ratio = 1;
  private center = 0;
  private scale = 1;
  private trayY = 0;
  private trayScale = 1;
  private mobile = false;
  private header = 0;
  private ui = 1;
  constructor(
    private canvas: HTMLCanvasElement,
    private sound: (kind: Spark, combo: number) => void,
  ) {
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }
  resize() {
    const w = (this.w = this.canvas.clientWidth),
      h = (this.h = this.canvas.clientHeight);
    if (!w || !h) return;
    const d = (this.ratio = Math.min(2, devicePixelRatio || 1));
    this.canvas.width = w * d;
    this.canvas.height = h * d;
    const mobile = (this.mobile = w / h < 1.23);
    const unit = (this.ui = Math.min(h / 720, w / (mobile ? 390 : 880)));
    this.bg = desk(w, h, d, mobile);
    this.opening = undefined;
    const factor = (this.trayScale = mobile
      ? Math.min((w - 18) / 630, h / 950)
      : Math.min(h / 720, (w - 20) / 655));
    this.header = mobile ? Math.min(h * 0.106, 94) : 35 * unit;
    this.trayY = this.header + factor * 62 + unit * (mobile ? 17 : 6);
    const top = this.trayY + factor * 119;
    const reserved = mobile ? Math.min(h * 0.185, 155) : 85 * unit;
    this.center = (top + h - reserved) / 2;
    this.scale = Math.min((w - 27) / 565, (h - reserved - top - 8) / 410);
    const css = document.documentElement.style;
    css.setProperty('--hud', Math.max(0.4, unit).toString());
    css.setProperty(
      '--tip',
      Math.min(
        h - 37 * unit,
        this.center + this.scale * 209 + (mobile ? Math.min(107 * unit, h * 0.085) : 45 * unit),
      ) + 'px',
    );
    this.reset(false);
  }
  reset(all = true) {
    this.lastPlate = -1;
    this.text = [];
    this.bursts = [];
    this.shake = 0;
    this.pop = 0;
    if (all) {
      this.hits = [];
      this.flights = [];
      this.lids = [];
    }
  }
  world(p: Point) {
    return { x: this.w / 2 + p.x * this.scale, y: this.center + p.y * this.scale };
  }
  private socket(box: number, hole: number) {
    const p = slot(box, hole);
    return { x: this.w / 2 + p.x * this.trayScale, y: this.trayY + p.y * this.trayScale };
  }
  getTargets(s: CoreState): InteractiveTarget[] {
    return targets(s).map((t) => ({
      ...t,
      ...this.world(t),
      radius: Math.max(Math.min(24, this.w * 0.064), 39 * this.scale),
    }));
  }
  private burst(p: Point, color: number, n: number, force = 1) {
    const a = hues[color],
      size = Math.min(this.ui, this.scale * 1.4);
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2,
        v = (45 + Math.random() * 225) * force * size;
      this.bursts.push({
        ...p,
        vx: v * Math.cos(angle),
        vy: v * Math.sin(angle) - 60 * size,
        color: [a[1], a[2], '#fff', '#ffed79', a[0]][i % 5],
        size: (3 + Math.random() * 8) * size,
        kind: i % 3,
        age: 0,
        life: 0.32 + Math.random() * 0.42,
      });
    }
  }
  launch(p: Plate, t: Target, route: Delivery[], combo: number) {
    this.pop = 1.5;
    this.shake = p.left ? 0.8 : 2;
    this.burst(this.world(t), t.color, 17);
    // The logic compacts the spare row after each transfer. Preserve the
    // original socket for each flight while the previous lid is closing.
    const origins = [0, 1, 2, 3, 4];
    route.forEach((d, i) => {
      const source = d.from === undefined ? undefined : origins.splice(d.from, 1)[0];
      const start = source === undefined ? this.world(t) : this.socket(-1, source);
      this.flights.push({
        ...d,
        from: source,
        start,
        age: i === 0 ? 0 : -0.27 - i * 0.066,
        duration: i === 0 ? 0.32 : 0.24,
        combo,
      });
    });
    if (!p.left) this.hits.push({ plate: p, age: 0, combo });
  }
  celebrate() {
    for (let i = 0; i < 8; i++)
      this.burst({ x: this.w * (i % 2), y: this.h * (0.3 + 0.5 * Math.random()) }, i % 5, 26, 2.8);
  }
  private advance(dt: number) {
    this.shake = Math.max(0, this.shake - 17 * dt);
    this.pop = Math.max(0, this.pop - dt);
    this.text = this.text.filter((t) => (t.age += dt) < 0.78);
    this.lids = this.lids.filter((l) => (l.age += dt) < 0.35);
    this.bursts = this.bursts.filter((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 550 * dt;
      return (b.age += dt) < b.life;
    });
    this.hits = this.hits.filter((h) => {
      if ((h.age += dt) < 0.205) return true;
      this.sound('impact', h.combo);
      this.shake = 5;
      const pin = this.world(h.plate.pivot!);
      this.burst(pin, h.plate.tint, 36, 1.9);
      if (this.lastPlate === h.plate.id) for (let i = 0; i < 5; i++) this.burst(pin, i, 16, 2.4);
      const p = h.plate;
      for (const b of p.bolts) this.burst(this.world(position(p, b)), p.tint, 25, 1.56);
      const pos = this.world(p);
      this.burst(pos, p.tint, 18, 1.7);
      const edge = this.mobile ? Math.min(this.w * 0.3, 112 * this.ui) : 85 * this.ui;
      const x = Math.min(this.w - edge, Math.max(edge, pos.x));
      let y = Math.min(this.h * 0.78, pos.y + 36 * this.scale);
      for (const other of this.text) {
        const otherY = other.y - 80 * other.age * this.ui;
        if (Math.abs(other.x - x) < 142 * this.ui && Math.abs(otherY - y) < 54 * this.ui)
          y = otherY - 60 * this.ui;
      }
      this.text.push({
        t: this.lastPlate === p.id ? 'ALL CLEAR!' : 'DROP!',
        x,
        y,
        age: 0,
        color: hues[p.tint][4],
      });
      return false;
    });
    this.flights = this.flights.filter((f) => {
      if ((f.age += dt) < f.duration) return true;
      const dest = this.socket(f.box, f.hole);
      this.burst(dest, f.color, f.seal ? 33 : 10, f.seal ? 1.3 : 0.8);
      this.sound(f.seal ? 'seal' : 'land', f.combo);
      if (f.seal) {
        this.lids.push({ box: f.box, color: f.color, age: 0 });
      }
      return false;
    });
  }
  private drawGlass(c: Ctx, s: CoreState, seen: Set<number>) {
    for (let i = s.plates.length - 1; i >= 0; i--) {
      const p = s.plates[i];
      if (p.age > 0.9) continue;
      if (!this.plates.has(p.id)) this.plates.set(p.id, glass(p));
      const g = this.plates.get(p.id)!;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      if (!p.left) c.globalAlpha = Math.max(0.04, 1 - p.age * 1.25);
      else if (p.layer > 0) c.globalAlpha = 1 - (0.085 * p.layer) / s.layers;
      c.drawImage(g.image, g.x, g.y, g.w, g.h);
      for (const b of p.bolts) {
        if (b.removed) {
          disk(c, b.x, b.y, 19, '#45193840', '#ffffffcf', 3);
          disk(c, b.x, b.y - 2, 15, '#53305824', hues[p.tint][3], 3);
        } else if (!seen.has(b.id)) {
          disk(c, b.x, b.y, 28, hues[b.color][2] + '75', '#ffffff75', 2);
          line(c, b.x - 9, b.y, b.x + 9, b.y, 5, hues[b.color][4] + '66');
          line(c, b.x, b.y - 9, b.x, b.y + 9, 5, hues[b.color][4] + '66');
        }
      }
      c.restore();
    }
  }
  private drawBoard(s: CoreState, ts: InteractiveTarget[]) {
    if (this.plateLevel !== s.level) {
      this.plateLevel = s.level;
      this.plates.clear();
      this.opening = undefined;
    }
    const c = this.c,
      seen = new Set(ts.map((t) => t.id));
    c.save();
    c.translate(
      this.w / 2 + this.shake * Math.sin(s.time * 95),
      this.center + this.shake * Math.cos(s.time * 120),
    );
    c.scale(this.scale, this.scale);
    // The initial stack is stationary. Composite once at display resolution,
    // so a restart only needs a blit, the raised caps and the live HUD.
    if (s.removed === 0) {
      if (!this.opening) {
        const layer = surface(680, 520, Math.min(2, this.ratio * this.scale));
        layer.translate(340, 260);
        this.drawGlass(layer, s, seen);
        this.opening = layer.canvas;
      }
      c.drawImage(this.opening, -340, -260, 680, 520);
    } else this.drawGlass(c, s, seen);
    // Raised caps always sit above the film. A swinging edge cannot obscure an actionable cap.
    for (const t of ts.slice().reverse()) {
      const p = s.plates[t.plate];
      const b = p.bolts.find((b) => b.id === t.id)!;
      const { x, y } = position(p, b);
      disk(c, x, y, 36, '#ffffff6b', '#ffffffd4', 2);
      bolt(c, x, y, 32, t.color, ((b.id % 4) - 1.5) * 0.245);
      const flicker = Math.sin(s.time * 3.7 + t.id * 2.42);
      if (flicker > 0.71) glint(c, x - 17, y - 22, (flicker - 0.71) * 43);
    }
    c.restore();
  }
  render(s: CoreState, dt: number, tutorial: boolean, retryId?: number) {
    if (s.status === 'won' && this.hits.length) this.lastPlate = this.hits[this.hits.length - 1].plate.id;
    this.advance(dt);
    const c = this.c,
      w = this.w,
      h = this.h,
      u = this.ui;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.drawImage(this.bg, 0, 0, w, h);
    const ts = this.getTargets(s);
    this.drawBoard(s, ts);
    const spot =
      s.level !== 2
        ? ts[0]
        : s.removed === 0
          ? ts.find((t) => s.boxes.some((b) => b?.color === t.color))
          : undefined;
    const marked = ts.find((t) => t.id === retryId);
    if (marked && s.status === 'playing') {
      const r = marked.radius * (1.15 + 0.08 * Math.sin(s.time * 7));
      disk(c, marked.x, marked.y, r, '#ffffff00', '#fff', 7 * u);
      disk(c, marked.x, marked.y, r, '#ffffff00', '#ffcd12', 4 * u);
    }
    if (tutorial && spot) {
      const t = spot,
        r = t.radius;
      const glow = c.createRadialGradient(t.x, t.y, r, t.x, t.y, r * 5);
      glow.addColorStop(0, '#fffeae55');
      glow.addColorStop(0.23, '#fff6c50f');
      glow.addColorStop(1, '#69260a17');
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
    }
    if (!this.mobile) logo(c, 158 * u, 68 * u, u * Math.min(1, (w / h) * 0.59));
    c.save();
    c.translate(w / 2, this.header);
    c.scale(u, u);
    heading(c, s.level, s.removed, s.total);
    c.restore();
    c.save();
    c.translate(w / 2, this.trayY);
    c.scale(this.trayScale, this.trayScale);
    // Display the receiver through the last flight. Inputs already use the
    // newly queued box, even during a lid animation.
    const boxes = s.boxes.slice();
    const hidden = new Set<string>();
    const sealing = new Set<number>();
    for (const f of this.flights) {
      if (sealing.has(f.box)) continue;
      if (f.box >= 0 && f.seal) {
        boxes[f.box] = { color: f.color, count: 2 };
        sealing.add(f.box);
      }
      hidden.add(f.box + '-' + f.hole);
    }
    tray(c, { ...s, boxes }, hidden, this.lids, this.pop);
    c.restore();
    for (const b of this.bursts) {
      const r = b.size * (1 - b.age / b.life);
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.age * b.vx * 0.08);
      if (b.kind === 0) glint(c, 0, 0, r * 1.8, b.color);
      else if (b.kind === 1) rect(c, -r * 0.4, -r, 0.85 * r, 1.9 * r, r * 0.15, b.color);
      else disk(c, 0, 0, r * 0.63, b.color);
      c.restore();
    }
    for (const f of this.flights) {
      if (f.age < 0) {
        if (f.from !== undefined) bolt(c, f.start.x, f.start.y, 18 * this.trayScale, f.color);
        continue;
      }
      const dest = this.socket(f.box, f.hole),
        a = f.age / f.duration;
      const t = a * a * (3 - 2 * a),
        arc = Math.sin(t * Math.PI);
      const x = f.start.x + (dest.x - f.start.x) * t + arc * 42 * u * (dest.x < w / 2 ? -1 : 1);
      const fromSpare = f.from !== undefined;
      const y = f.start.y + (dest.y - f.start.y) * t - arc * (fromSpare ? 8 * this.trayScale : 87 * u);
      const r = fromSpare
        ? this.trayScale * (18 + 5 * t + arc * 7)
        : this.scale * 32 * (1 - t) + this.trayScale * (f.box < 0 ? 18 : 23) * t + arc * 17 * u;
      if (arc > 0.12) {
        shadow(c, 15, 0, hues[f.color][0]);
        line(
          c,
          x,
          y,
          x - (dest.x - f.start.x) * 0.14,
          y - (dest.y - f.start.y) * 0.13,
          14 * arc * u,
          '#fffac6c9',
        );
        shadow(c);
        const len = arc * r * 0.95;
        rect(
          c,
          x - r * 0.3,
          y,
          r * 0.6,
          len + 8,
          r * 0.25,
          gradient(c, x - r * 0.3, 0, x + r * 0.3, 0, '#605471', '#ffffe8', '#8c7997'),
        );
        for (let j = 0; j < len; j += 6) line(c, x - r * 0.31, y + j, x + r * 0.31, y + j + 4, 2, '#69597a');
      }
      bolt(c, x, y - arc * r * 0.52, r, f.color, -13 * t);
    }
    for (const e of this.text) {
      c.save();
      c.translate(e.x, e.y - 80 * e.age * u);
      c.globalAlpha = Math.min(1, (0.78 - e.age) * 4);
      c.rotate(-0.12);
      label(c, e.t, 0, 0, u * (37 + 8 * Math.sin(e.age * 10)), '#fffaad', e.color, 7 * u);
      c.restore();
    }
    if (tutorial && spot) point(c, spot, s.time, w);
    if (tutorial && s.level === 2 && s.removed === 1) {
      const mid = this.socket(-1, 2);
      const k = this.trayScale,
        wave = Math.sin(s.time * 8);
      rect(c, mid.x - 140 * k, mid.y - 32 * k, 280 * k, 64 * k, 32 * k, '#ffffdd17', '#fff', 8 * k);
      rect(
        c,
        mid.x - 140 * k,
        mid.y - 32 * k,
        280 * k,
        64 * k,
        32 * k,
        '#ffffff00',
        '#ffbb0f',
        (5 + wave * 2) * k,
      );
    }
  }
}
