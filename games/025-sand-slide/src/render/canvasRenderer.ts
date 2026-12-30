import type { GameSimulation } from '../core/simulation';
import type { CoreState, InteractiveTarget, Point, Piece, Route } from '../core/types';
import { clamp, outlet } from '../core/geometry';
import { type Pen, blend, colors, dot, layer, line, path, rect, star, text } from './paint';
import { beach, crab, jar, title } from './coast';
import { badge, candy, cascade, glowGate, tile, wood } from './tray';

function hand(c: Pen, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.rotate(-0.34);
  c.shadowColor = '#51283b68';
  c.shadowBlur = 7;
  c.shadowOffsetY = 5;
  path(
    c,
    'M-8 28 V1 C-8 -10 8 -10 8 1 V14 Q17 9 22 18 Q32 14 36 23 Q50 21 48 35 L46 54 Q45 63 36 69 H6 L-20 40 Q-29 29 -19 26 Q-15 24 -8 28Z',
    '#fffdf2',
    '#72424a',
    3,
  );
  c.shadowColor = 'transparent';
  path(c, 'M-14 38 L10 57 Q36 64 46 40 L44 55 L35 67 H8Z', '#ffdfba');
  rect(c, 6, 62, 34, 13, 5, '#12617a');
  rect(c, 9, 63, 28, 8, 3, '#49e2da');
  for (let i = 0; i < 3; i++) line(c, 8 + 14 * i, 14 + 4 * i, 8 + 14 * i, 24 + i * 4, 2.5, '#945153');
  c.restore();
}
function progress(c: Pen, x: number, y: number, w: number, s: CoreState, mobile: boolean) {
  const f = (s.total - s.pieces.length) / s.total;
  c.save();
  c.translate(x, y);
  c.scale(w / 250, w / 250);
  const Y = mobile ? 0 : 35;
  if (!mobile) text(c, 'Level ' + s.level, 0, -7, 37, '#105e7d', '#fffef1', 7);
  rect(c, -124, Y - 18, 248, 40, 21, '#259ca288');
  rect(c, -124, Y - 21, 248, 39, 21, '#fffef3');
  if (mobile) text(c, 'Level ' + s.level, -78, Y, 21, '#146582');
  const x0 = mobile ? -33 : -114,
    l = mobile ? 96 : 175;
  rect(c, x0, Y - 12, l, 21, 12, '#90ccb9');
  rect(c, x0, Y - 9, l, 18, 12, '#c8ece1');
  if (f)
    rect(c, x0, Y - 11, Math.max(12, f * l), 20, 12, blend(c, 0, Y - 11, 0, Y + 9, '#a7fa5f', '#1ad38f'));
  text(c, s.total - s.pieces.length + ' / ' + s.total, 91, Y, 19, '#146582');
  c.restore();
}
function hintText(route: Route, color: number) {
  const name = ['red', 'teal', 'gold', 'purple', 'green'][color];
  const [a, b] = route.path;
  const dir = b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up';
  return route.park ? `Shift ${name} ${dir} to make room` : `Slide ${name} ${dir} first`;
}
function cue(c: Pen, s: CoreState, r: Route, u: number, t: number, force: boolean) {
  const p = s.pieces.find((p) => p.id === r.id)!,
    a = badge(p);
  const pts = r.path.map((q) => ({ x: (q.x + a.x) * u, y: (q.y + a.y) * u }));
  const start = pts[0],
    end = outlet(s, p.color);
  const pulse = 0.5 + 0.5 * Math.cos(t * 10);
  const target = r.park ? pts.at(-1)! : { x: end.x * u, y: end.y * u };
  if (r.park) {
    dot(c, target.x, target.y, u * 0.32, '#24667791');
    dot(c, target.x, target.y, u * 0.25, '#c4fff4ae');
  } else pts.push(target);
  c.save();

  c.globalAlpha = force ? 1 : 0.82;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(start.x, start.y);
  for (const pt of pts.slice(1)) c.lineTo(pt.x, pt.y);
  c.lineWidth = u * 0.112;
  c.strokeStyle = '#94435c70';
  c.stroke();
  c.setLineDash([u * 0.073, u * 0.128]);
  c.lineDashOffset = -t * u * 0.6;
  c.strokeStyle = '#fffdf2';
  c.lineWidth = u * 0.071;
  c.stroke();
  c.setLineDash([]);
  const last = pts.at(-2)!;
  c.save();
  c.translate(target.x, target.y);
  c.rotate(Math.atan2(target.y - last.y, target.x - last.x));
  path(c, 'M-21 -12 L-6 0 L-21 12', 'transparent', 'white', 6);
  c.restore();
  c.beginPath();
  c.arc(start.x, start.y, u * (0.215 + 0.15 * pulse), 0, Math.PI * 2);
  c.lineWidth = u * 0.042;
  c.strokeStyle = '#fffdd3';
  c.stroke();
  dot(c, start.x, start.y, u * 0.18, '#ffffff46');
  const f = (t % 1.6) / 1.6;
  const k = clamp((f - 0.15) * 1.55, 0, 1);
  const offset = (0.5 - 0.5 * Math.cos(k * Math.PI)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(offset)),
    n = pts[i],
    m = pts[i + 1];
  c.globalAlpha *= Math.min(1, (1 - f) * 8);
  hand(
    c,
    n.x + (m.x - n.x) * (offset - i),
    n.y + (m.y - n.y) * (offset - i),
    Math.min(1.12, Math.max(0.6, u / 94)) * (0.98 + 0.05 * pulse),
  );
  c.restore();
}

export class CanvasRenderer {
  private ctx: Pen;
  private back!: HTMLCanvasElement;
  private pieces = new Map<number, HTMLCanvasElement>();
  private wide = false;
  private x = 0;
  private y = 0;
  private width = 0;
  private height = 0;
  private cell = 0;

  rebound?: number;
  private gap?: { cells: Point[]; age: number };
  showGap(from: Point, p: Piece) {
    const cells = p.cells
      .map((q) => ({ x: from.x + q.x, y: from.y + q.y }))
      .filter((q) => !p.cells.some((c) => p.x + c.x === q.x && p.y + c.y === q.y));
    this.gap = { cells, age: 0 };
  }
  private t = 0;
  private tip = document.querySelector<HTMLElement>('#tip')!;
  private skip = document.getElementById('skip')!;
  private prompt = this.tip.firstElementChild!;
  constructor(
    private canvas: HTMLCanvasElement,
    public sim: GameSimulation,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }
  resize() {
    const w = (this.width = this.canvas.clientWidth),
      h = (this.height = this.canvas.clientHeight),
      s = this.sim.state;
    const wide = (this.wide = w / h >= 1.32);
    const d = clamp(devicePixelRatio, 1, 2);
    this.canvas.width = Math.round(w * d);
    this.canvas.height = Math.round(h * d);
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    const u = (this.cell = Math.min(
      (wide ? w * 0.56 : w * 0.936) / (s.cols + 1.04),
      (wide ? h * 0.848 : h - Math.min(215, h * 0.39)) / (s.rows + 1.04),
    ));
    const rim = u * 0.52;
    this.x = (w - u * s.cols) / 2;
    this.y = h * (wide ? 0.465 : 0.512) - (u * s.rows) / 2;
    const bottom = this.y + s.rows * u + rim;
    this.tip.style.top = Math.min(h - 26, bottom + Math.min(h * 0.071, 47)) + 'px';
    this.back = layer(w, h, d, (c) => {
      beach(c, w, h, wide);
      c.save();
      c.translate(this.x, this.y);
      wood(c, s, u, rim);
      c.restore();
    });
    this.rebound = undefined;
    this.gap = undefined;
    this.pieces.clear();
    for (const p of s.pieces.concat(s.pours.map((e) => e.piece))) this.pieces.set(p.id, candy(p, u, d));
  }
  board(x: number, y: number) {
    return { x: (x - this.x) / this.cell, y: (y - this.y) / this.cell };
  }
  targets(): InteractiveTarget[] {
    const s = this.sim.state,
      u = this.cell;
    const screen = (p: Point) => ({ x: this.x + p.x * u, y: this.y + p.y * u });
    return s.pieces
      .map((p) => {
        const a = badge(p),
          r = this.sim.choices.find((q) => q.id === p.id);
        const path = r?.path.map((q) => screen({ x: q.x + a.x, y: q.y + a.y })) ?? [];
        return {
          id: p.id,
          ...screen({ x: p.x + a.x, y: p.y + a.y }),
          radius: u * 0.42,
          color: p.color,
          path,
          park: !!r?.park,
          gate: screen(outlet(s, p.color)),
        };
      })
      .sort((a, b) => (a.id === this.sim.choices[0]?.id ? -1 : b.id === this.sim.choices[0]?.id ? 1 : 0));
  }
  draw(dt: number, tutorial: boolean, layers: number[]) {
    const sim = this.sim,
      s = sim.state,
      c = this.ctx,
      w = this.width,
      h = this.height,
      u = this.cell;
    const t = (this.t += dt);
    const latest = s.pours.at(-1),
      pulse = 0.5 + 0.5 * Math.sin(t * 10);
    const hint =
      !sim.grab &&
      (tutorial || sim.blocked || sim.idle > 5.5) &&
      s.status === 'playing' &&
      (!latest || latest.age > 0.61)
        ? sim.choices[0]
        : null;
    const focus = sim.grab?.p ?? s.pieces.find((p) => p.id === hint?.id);
    const cleared = s.total - s.pieces.length;
    const tip = tutorial
      ? !cleared
        ? 'Slide to the matching slot'
        : cleared === 1
          ? 'Watch it melt! Match again'
          : cleared === s.total - 1
            ? 'One more to clear!'
            : 'Clear every block'
      : hint && focus
        ? hintText(hint, focus.color)
        : !cleared
          ? s.level > 1
            ? 'Make room, then match colors'
            : 'Match each block to its slot'
          : '';
    this.tip.hidden = !tip || s.status !== 'playing';
    this.tip.style.opacity = !this.wide && latest && latest.age > 0.16 && latest.age < 0.56 ? '0.7' : '1';
    if (this.prompt.textContent !== tip) this.prompt.textContent = tip;
    this.skip.hidden = !tutorial;
    c.save();
    if (latest && latest.age < 0.1)
      c.translate(0, u * 0.023 * Math.sin(latest.age * 70) * (1 - latest.age * 10));
    c.drawImage(this.back, 0, 0, w, h);
    const side = this.x - u * 0.52,
      center = side * 0.5;
    const top = this.y - u * 0.52,
      bottom = this.y + u * (s.rows + 0.52);
    const avail = h - bottom;
    const tipSpace = avail > 139 ? 70 : tutorial ? 60 : 12;
    // An event remains live until its own ribbon has arrived and settled.
    // Keep input and progress immediate even if several pours overlap.
    const launch = 0.095,
      flight = 0.3,
      arrival = launch + flight;
    const fill =
      layers.length -
      s.pours.length +
      s.pours.reduce((sum, e) => sum + clamp((e.age - arrival - 0.042) / 0.143, 0, 1), 0);
    const receiving = s.pours.find((e) => e.age >= arrival && e.age < arrival + 0.18);
    const finalAge = latest && s.status === 'draining' ? latest.age : 0;
    const factor = clamp((finalAge - 0.12) / 0.31, 0, 1);
    const reveal = factor * factor * (3 - 2 * factor);
    const lift = latest ? Math.sin(Math.PI * clamp((latest.age - arrival) / 0.27, 0, 1)) : 0;
    let jarX: number, jarY: number, jarS: number;
    if (this.wide) {
      title(c, center, h * 0.38, Math.min(side * 0.334, h * 0.145), true);
      progress(c, center, h * 0.61, Math.min(side * 0.74, h * 0.353), s, false);
      jarX = w - center;
      jarY = h * 0.415;
      jarS = Math.min(h / 493, side / 170);

      crab(
        c,
        jarX + jarS * 19,
        h * 0.737,
        Math.min(side / 245, h / 570) * (latest ? 1 + 0.09 * Math.sin(latest.age * 13) : 1),
        t,
      );
    } else {
      const sz = Math.min(w * 0.146, Math.max(0, (top - 136) * 0.65), 82);
      if (sz >= 25) title(c, w / 2, (top - 5) * 0.5, sz, false);
      else if (w > 575) title(c, w / 2, 36, Math.min(52, (w - 385) / 5), false);
      progress(c, w / 2, Math.max(84, top - 40), Math.min(w * 0.72, 303), s, true);
      const clearance = avail - tipSpace;
      jarX = w * 0.31;
      jarY = h - clearance * 0.5;
      jarS = clamp(clearance / 153, 0, Math.min(1.18, w / 310));
      if (clearance > 39) {
        crab(c, w * 0.666, h - clearance * 0.33, Math.min(jarS * 1.2, w / 480), t);
      }
    }
    jarX += (w / 2 - jarX) * reveal;
    jarY += (this.y + u * s.rows * 0.46 - jarY) * reveal;
    jarS = (jarS + ((s.rows * u) / 241 - jarS) * reveal) * (1 + 0.105 * lift);
    if (jarS > 0.24) {
      if (reveal > 0.1) {
        c.save();
        c.globalAlpha = reveal;
        for (let i = 0; i < 18; i++) {
          const angle = i * 2.4 + t * 0.6;
          star(
            c,
            jarX + Math.cos(angle) * jarS * (67 + 16 * (i % 3)),
            jarY + Math.sin(angle) * jarS * 85,
            jarS * (4 + (i % 6)),
            i % 2 ? '#ffbb29' : 'white',
          );
        }
        c.restore();
      }
      jar(c, jarX, jarY, jarS, layers, s.total, t, fill, receiving?.piece.color ?? -1, fill >= s.total);
      if (
        s.combo &&
        (!latest || latest.age > (this.wide ? arrival + 0.19 : arrival)) &&
        (reveal === 0 || reveal > 0.94)
      ) {
        const size = reveal ? jarS * 24 : Math.min(this.wide ? 40 : w * 0.075, jarS * 32);
        const tx = reveal || this.wide ? jarX : w * 0.666;
        const ty = reveal ? jarY + jarS * 91 : this.wide ? jarY - jarS * 90 : h - (avail - tipSpace) * 0.79;
        if (size > 8)
          text(
            c,
            s.combo > 1 ? s.combo + '× Flow!' : 'Lovely!',
            tx,
            ty,
            size,
            '#12617c',
            'white',
            size * 0.2,
          );
      }
    }
    c.translate(this.x, this.y);
    // Briefly illuminate only cells actually freed by a parking drag.
    if (this.gap) {
      this.gap.age += dt;
      const f = Math.min(1, this.gap.age / 0.42);
      c.save();
      c.globalAlpha = (1 - f) ** 2;
      for (const q of this.gap.cells) {
        const pad = u * (0.08 + 0.08 * f);
        rect(c, q.x * u + pad, q.y * u + pad, u - 2 * pad, u - 2 * pad, u * 0.16, '#fffeda');
        star(c, (q.x + 0.5) * u, (q.y + 0.55 - 0.22 * f) * u, u * (0.21 - 0.1 * f), '#ffbd3c');
      }
      c.restore();
      if (f === 1) this.gap = undefined;
    }
    for (const p of s.pieces)
      if (p !== focus) {
        if (this.rebound === p.id) {
          const f = clamp((sim.idle - 3.15) * 5, 0, 1);
          c.save();
          c.translate(Math.sin(f * 12) * u * 0.038 * (1 - f), 0);
          tile(c, p, this.pieces.get(p.id)!, u);
          c.restore();
          if (f >= 1 || sim.idle < 3.15) this.rebound = undefined;
        } else tile(c, p, this.pieces.get(p.id)!, u);
      }
    if (hint && tutorial) {
      c.save();
      rect(c, 0, 0, s.cols * u, s.rows * u, 0.16 * u, '#59344722');
      c.restore();
    }
    if (focus) {
      if (!hint?.park) glowGate(c, s, u, focus.color, t);
      c.save();
      c.shadowBlur = u * (0.09 + 0.14 * pulse);
      c.shadowColor = '#fffbd2';
      tile(c, focus, this.pieces.get(focus.id)!, u, sim.grab ? 1 : pulse * 0.55);
      c.restore();
    }
    for (const e of s.pours) cascade(c, s, e, this.pieces.get(e.piece.id)!, u);
    // A continuous tapered stream bends into the open neck. The last bottle
    // moves to center while the tray empties, so sample its position each frame.
    if (jarS > 0.24)
      for (const e of s.pours) {
        const ax = e.outlet.x * u,
          ay = e.outlet.y * u,
          a = colors[e.piece.color];
        const dx = jarX - this.x - ax,
          dy = jarY - this.y - jarS * 57 - ay;
        for (let j = 0; j < 135; j++) {
          const q = (e.age - launch - j * 0.00129) / flight;
          if (q < 0 || q > 1) continue;
          const r = Math.sin(q * Math.PI),
            f = 1 - (1 - q) ** 1.45;
          const spread = (0.04 + 0.077 * r) * u;
          const x = ax + f * dx + Math.sin(23.7 * j) * spread;
          const y = ay + f * dy - r * Math.min(u * 1.6, (ay + this.y) * 0.71) + Math.cos(5.41 * j) * spread;
          if (j % 11 === 0) star(c, x, y, u * 0.105, '#fffbe8');
          else dot(c, x, y, (0.031 + 0.023 * r) * u, j % 9 === 0 ? '#fff4ac' : a[j % 3]);
        }
      }
    if (hint) cue(c, s, hint, u, t, tutorial);
    if (latest) {
      const k = latest.age / (latest.duration + 0.39);
      c.save();
      c.globalAlpha = clamp((1 - k) * 3, 0, 1) * (1 - reveal);
      const x = clamp(latest.outlet.x, 0.99, s.cols - 0.99) * u;
      const y = (clamp(latest.outlet.y, 0.96, s.rows - 0.6) - k * 0.65) * u;
      const label = latest.combo > 1 ? latest.combo + '× Flow!' : 'Swoosh!';
      const z = u * 0.395 * (0.55 + 0.45 * Math.min(k * 8, 1) + 0.13 * Math.sin(k * 10));
      text(c, label, x, y + u * 0.035, z, '#8e4733', '#8e4733', u * 0.087);
      text(c, label, x, y, z, '#fff16a', '#954426', u * 0.06);
      star(c, x - u * 0.83, y - u * 0.15, u * 0.15, 'white');
      c.restore();
    }
    c.restore();
  }
}

export function postcard(canvas: HTMLCanvasElement, s: CoreState, layers: number[]) {
  const c = canvas.getContext('2d')!;
  c.save();
  c.scale(2.25, 2.25);
  beach(c, 400, 400, false);
  title(c, 200, 36, 49, false);
  text(
    c,
    s.level === 30 ? 'All 30 cleared!' : 'Level ' + s.level + ' clear!',
    200,
    95,
    40,
    '#116380',
    'white',
    8,
  );
  jar(c, 131, 209, 1.2, layers, s.total, 0);
  crab(c, 266, 245, 1.08, 0);
  text(c, s.bestCombo + '×', 268, 159, 55, '#f98c18', 'white', 10);
  text(c, 'BEST FLOW', 268, 194, 18, '#97542c', 'white', 5);
  rect(c, 28, 298, 344, 58, 24, '#fffef1');
  text(c, 'Beat ' + s.elapsed.toFixed(1) + 's!', 200, 327, 46, '#135a78');
  text(c, s.moves + ' slides   /   ' + s.score + ' pts', 200, 376, 24, '#964422');
  c.restore();
}
