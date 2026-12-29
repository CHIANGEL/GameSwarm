import { celebration } from './celebration';
import { chapter } from '../core/levels';
import { open } from '../core/board';
import { pond } from '../core/pile';
import { flight, stagger, type GameSimulation } from '../core/simulation';
import { featureScale, spotlight } from './spotlight';
import type { Point } from '../core/types';
import {
  clean,
  drum,
  furniture,
  oval,
  path,
  present,
  rr,
  shadow,
  sparkle,
  tau,
  text,
  vertical,
  type C,
} from './art';
import { basket, bubble, header, toolsBar, type Guide } from './hud';
import { Layout, clamp, point } from './layout';
import { plaza } from './plaza';
import { toy } from './toys';

type Effect = Point & {
  born: number;
  type: 'pick' | 'burst' | 'box' | 'blocked' | 'stir' | 'land';
  kind: number;
  slot: number;
  firstGift: boolean;
};
export interface Display {
  guide: Guide;
  press: string;
  drag?: Point;
  hover: number;
  muted: boolean;
  vibe: boolean;
}
const arc = (a: Point, b: Point, t: number, h: number) =>
  point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * t * (1 - t) * h);
function ring(c: C, p: Point, r: number, t: number, round = false) {
  c.save();
  shadow(c, 9, 0, 0, '#ffbf00');
  const ry = round ? r : r * 0.86;
  oval(c, p.x, p.y, r, ry, '#ffec6047', '#ffa014', 5);
  c.setLineDash([7, 4]);
  c.lineDashOffset = -t * 25;
  oval(c, p.x, p.y, r, ry, 'transparent', '#ffffdf', 3);
  c.restore();
}
function trail(c: C, from: Point, to: Point, h: number, t: number, moving = false) {
  c.save();
  c.beginPath();
  c.moveTo(from.x, from.y);
  c.quadraticCurveTo((from.x + to.x) * 0.5, (from.y + to.y) * 0.5 - 2 * h, to.x, to.y);
  c.lineCap = 'round';
  shadow(c, 9, 0, 0, '#ffbe00');
  c.strokeStyle = moving ? '#ffc531ba' : '#f69217';
  c.lineWidth = moving ? 10 : 6;
  c.stroke();
  if (!moving) c.setLineDash([4, 9]);
  c.lineDashOffset = -t * 37;
  c.strokeStyle = '#fffed6';
  c.lineWidth = 3;
  c.stroke();
  c.restore();
}

export class CanvasRenderer {
  private c: C;
  private bg = document.createElement('canvas');
  private dpr = 1;
  private theme = 0;
  private base = document.createElement('canvas');
  private cached?: GameSimulation['board'];
  private baseKey = '';
  light: ReturnType<typeof spotlight>;
  impact = { shakeX: 0, shakeY: 0, squash: 0, flash: 0, particles: 0 };
  layout!: Layout;
  effects: Effect[] = [];
  constructor(private canvas: HTMLCanvasElement) {
    // Keep the main surface, atlas and backing layers on the same software
    // raster path. Transferring blurred sprites across GPU/CPU surfaces on
    // a software GL backend can stall input for several frames per draw.
    this.c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    this.resize();
  }
  resize() {
    const l = (this.layout = new Layout(innerWidth, innerHeight));
    const dpr = (this.dpr = Math.min(
      devicePixelRatio || 1,
      2,
      Math.sqrt(4100000 / (innerWidth * innerHeight)),
    ));
    this.cached = undefined;
    this.canvas.width = this.base.width = this.bg.width = Math.round(innerWidth * dpr);
    this.canvas.height = this.base.height = this.bg.height = Math.round(innerHeight * dpr);
    const g = this.bg.getContext('2d', { willReadFrequently: true })!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    plaza(g, l.width, l.height);
    g.translate(l.ox, l.oy);
    g.scale(l.scale, l.scale);
    furniture(g, l, this.theme);
    this.effects = [];
  }
  fx(type: Effect['type'], p: Point, born: number, kind = 0, slot = 0, firstGift = false) {
    this.effects.push({ type, ...p, born, kind, slot, firstGift });
  }
  celebrate?: ReturnType<typeof celebration>;
  showWin(dialog: HTMLDialogElement, sim: GameSimulation, time: number) {
    this.cached = undefined;
    this.celebrate = celebration(this.c, this.base, dialog, sim, this.dpr);
    this.celebrate(time);
  }
  render(s: GameSimulation, d: Display) {
    this.celebrate = undefined;
    if (chapter(s.board.level) !== this.theme) {
      this.theme = chapter(s.board.level);
      this.resize();
    }
    const c = this.c,
      l = this.layout,
      t = s.time;
    const size = pond.size * l.unit,
      zoom = this.dpr * l.scale;
    if (!l.wide) l.button('help').y = s.board.priority >= 0 ? l.guide.y - 68 : l.gift.y;
    if (!l.wide) l.button('levels').y = s.board.limit ? l.gift.y - 22 : l.gift.y;
    // Cache the sleeping pile and the expensive HUD at display resolution.
    // Motion draws directly and invalidates the cache, even after an undo.
    const key = [s.pile.pieces.length, s.board.packed, s.active, s.score, Math.ceil(s.comboTime * 6)].join(
      '/',
    );
    // A short wave ripples through the pile. The three spotlight
    // targets remain anchored, so an immediate press is always valid.
    const arrival = s.board.level === 1 && !s.board.moves && !s.pile.moving &&
      d.guide.skip && !s.picked.length && t < 1.13;
    const moving = arrival || s.pile.moving || ['wave', 'forecast', 'bonus'].includes(d.guide.feature ?? '');
    const box = this.effects.find((e) => e.type === 'box' && t - e.born < 0.24);
    const elapsed = box ? t - box.born : 0.24;
    const power = (1 - elapsed / 0.24) ** 2 * (l.wide ? 5 : 3.4);
    const dx = Math.round(Math.cos(elapsed * 103) * power * this.dpr);
    const dy = Math.round(Math.sin(elapsed * 81 - 1) * power * this.dpr);
    this.impact = { shakeX: dx / this.dpr, shakeY: dy / this.dpr, squash: 0, flash: 0, particles: 0 };
    const transform = (ctx: C, x = 0, y = 0) => {
      ctx.setTransform(zoom, 0, 0, zoom, this.dpr * l.ox + x, this.dpr * l.oy + y);
      ctx.lineJoin = ctx.lineCap = 'round';
    };
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (moving || this.cached !== s.board || key !== this.baseKey) {
      const ctx = moving ? c : this.base.getContext('2d', { willReadFrequently: true })!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.bg, 0, 0);
      transform(ctx);
      header(ctx, l, s, d.guide.feature, featureScale(t));
      for (const piece of s.pile.pieces) {
        const p = l.piece(piece);
        const phase = arrival && !d.guide.targets?.includes(piece.id)
          ? (t - 0.58 * (piece.x / pond.w)) / 0.55 : 0;
        const hop = phase > 0 && phase < 1 ? 4 * phase * (1 - phase) : 0;
        const r = size * (1 + piece.z / 230 + 0.12 * hop);
        p.y -= hop * 26 * l.unit;
        if (piece.z > 3) oval(ctx, p.x, p.y + piece.z * 0.38, r * 0.41, r * 0.27, '#66380e36');
        toy(ctx, piece.kind, p.x, p.y, r, piece.angle + hop * (piece.id % 2 ? 0.85 : -0.85));
        if (piece.glass) bubble(ctx, p.x, p.y, r * 0.52);
      }
      this.cached = moving ? undefined : s.board;
      this.baseKey = key;
    }
    if (!moving) {
      if (dx || dy) c.drawImage(this.bg, 0, 0);
      c.drawImage(this.base, dx, dy);
    }
    transform(c, dx, dy);
    this.table(s, d);
    transform(c);
    this.light = spotlight(c, l, s, d.guide, d.press);
    toolsBar(c, l, s, d.guide, d.muted, d.vibe, d.press);
    basket(c, l, s, d.guide.skip && s.board.level === 1 && !s.board.moves && !s.hand.length);

    this.animate(s);
    if (d.drag) {
      const p = d.drag,
        r = l.diameter * 0.72;
      drum(c, p.x, p.y, r, true);
      s.hand.forEach((k, i) => toy(c, k, p.x + (i - 1) * r * 0.22, p.y, r * 0.3));
    }
  }
  private table(s: GameSimulation, d: Display) {
    const c = this.c,
      l = this.layout,
      r = l.diameter,
      t = s.time;
    const b = s.board,
      stage = s.settling?.stage;
    const f = s.settling ? clamp(s.settling.elapsed / s.settling.duration) : 0;
    const highlight = d.hover >= 0 ? d.hover : d.guide.cell;
    const preview = highlight != null ? s.preview(highlight) : null;
    for (let i = 0; i < 9; i++) {
      const p = l.cell(i);
      if (b.hidden.includes(i) || b.locks.includes(i)) {
        c.save();
        c.translate(p.x, p.y);
        const factor =
          ((d.guide.feature === (b.hidden.includes(i) ? 'lid' : 'ribbon') ? featureScale(t) : 1) * r) / 100;
        c.scale(factor, factor);
        oval(c, 0, 1, 44, 37, vertical(c, -37, 72, '#a96535', '#d99155', '#ffca84'), '#884a1e', 2);
        if (b.hidden.includes(i)) {
          oval(c, 0, 1, 40, 33, '#504694', '#ffdc75', 2);
          text(c, '?', 0, 4, 48, '#ffe259', '#472c84', 3);
        } else {
          rr(c, -47, -7, 94, 16, 4, '#d01d4c', '#8c224a', 2);
          rr(c, -8, -40, 16, 82, 4, '#ff4d6a', '#ae2336', 1);
          path(c, 'M-10 2 V-8 A10 10 0 0 1 10 -8 V2', 'transparent', '#66301a', 8);
          path(c, 'M-10 2 V-8 A10 10 0 0 1 10 -8 V2', 'transparent', '#ffda4b', 4);
          rr(c, -16, -2, 32, 24, 5, '#ffcc2b', '#81380c', 2);
          text(c, '!', 0, 12, 21, '#9a4120');
        }
        c.restore();
        continue;
      }
      if (s.active && s.picked.length === 3 && open(b, i)) {
        const h = s.preview(i)!;
        const count = h.next.packed - b.packed;
        if (i === highlight || count > 0) {
          ring(c, p, r * (0.48 + 0.012 * Math.sin(t * 5)), t);
        }
        text(
          c,
          count > 1 ? '×' + count : '+',
          p.x,
          p.y + 3,
          r * 0.28 * (i === d.guide.cell ? featureScale(t) : 1),
          '#fff8be',
          count ? '#df7b0b' : '#ad632c',
          3.5,
        );
      }
      if (stage?.type === 'refill' && b.cells[i].length) ring(c, p, r * 0.48, t);
      if (stage?.type === 'drop' && stage.cell === i) {
        const spring = Math.sin(Math.PI * f) * Math.sin(Math.PI * 3 * f) * 0.1;
        c.save();
        c.translate(p.x, p.y);
        c.scale(1 - spring, 1 + spring);
        drum(c, 0, 0, r);
        c.restore();
        continue;
      }
      let flown = 0;
      b.cells[i].forEach((k, j) => {
        if (stage?.type === 'fly' && stage.from === i && k === stage.kind && flown++ < stage.count) return;
        const q = l.hole(i, j);
        toy(c, k, q.x, q.y, r * 0.268, Math.sin(i * 5 + j) * 0.23);
      });
    }
    if (preview) {
      for (const event of preview.events) {
        if (event.type !== 'fly') continue;
        const a = l.cell(event.from),
          b = l.cell(event.to);
        trail(c, a, b, r * 0.38, t);
        const p = arc(a, b, 0.16 + ((t * 0.78) % 1) * 0.73, r * 0.38);
        toy(c, event.kind, p.x, p.y, r * 0.27);
      }
    }
    if (stage?.type === 'drop') {
      b.cells[stage.cell].forEach((kind, i) => {
        const start = l.slot(i),
          end = l.hole(stage.cell, i);
        const u = clamp((s.settling!.elapsed - stagger * i) / flight);
        const p = arc(start, end, u, 42);
        if (u > 0 && u < 1) trail(c, arc(start, end, Math.max(0, u - 0.14), 42), p, 1, t, true);
        toy(c, kind, p.x, p.y, r * (0.27 + 0.13 * (1 - u) + 0.09 * Math.sin(u * Math.PI)), (u - 1) * 0.42);
      });
    } else if (stage?.type === 'fly') {
      let from = 0;
      const a = l.cell(stage.from),
        to = l.cell(stage.to);
      trail(c, a, to, r * 0.32, t, true);
      for (let k = 0; k < stage.count; k++) {
        from = b.cells[stage.from].indexOf(stage.kind, from);
        const q = l.hole(stage.from, from++);
        const dest = l.hole(stage.to, b.cells[stage.to].length + k);
        const progress = clamp((s.settling!.elapsed - stagger * k) / flight);
        const u = progress * progress * (3 - 2 * progress);
        const p = arc(q, dest, u, r * 0.43);
        toy(c, stage.kind, p.x, p.y, r * (0.275 + 0.15 * Math.sin(u * Math.PI)), u * tau);
        sparkle(c, p.x + r * 0.17, p.y - r * 0.08, 7);
      }
    } else if (stage?.type === 'pack') {
      const p = l.cell(stage.cell),
        size = r * (1 + 0.12 * Math.sin(f * Math.PI));
      const squash = Math.sin(f * Math.PI * 3) * (1 - f) ** 2 * 0.25;
      this.impact.squash = squash;
      c.save();
      c.translate(p.x, p.y);
      c.scale(1 + squash, 1 - squash);
      c.translate(-p.x, -p.y);
      shadow(c, 14, 0, 0, '#ffd116');
      oval(c, p.x, p.y, size * 0.5, size * 0.48, '#ffffa8');
      clean(c);
      drum(c, p.x, p.y, size, true);
      for (let i = 0; i < 6; i++) {
        const q = l.hole(stage.cell, i);
        toy(c, stage.kind, q.x, q.y, r * 0.255);
        sparkle(
          c,
          p.x + Math.cos(i * 1.047 + t) * r * 0.5,
          p.y + Math.sin(i * 1.047 + t) * r * 0.47,
          r * 0.095,
        );
      }
      c.restore();
    }
  }
  private animate(s: GameSimulation) {
    const l = this.layout,
      c = this.c;
    const colors = ['#ffdd28', '#f32c56', '#27f4ec', '#ab58ff', '#fffbda', '#88ea28', '#ff8a23', '#30a1ff'];
    const durations = { pick: 0.32, burst: 0.4, stir: 0.22, land: 0.28, box: 1.18, blocked: 0.34 };
    this.effects = this.effects.filter((e) => s.time - e.born < durations[e.type]);
    for (const e of this.effects) {
      const age = s.time - e.born;
      const t = clamp(age / durations[e.type]);
      if (e.type === 'pick') {
        const p = arc(e, l.slot(e.slot), t, 78);
        const q = arc(e, l.slot(e.slot), Math.max(0, t - 0.34), 78);
        trail(c, q, p, 2, s.time, true);
        c.save();
        c.translate(p.x, p.y);
        const bend = 0.23 * Math.sin(t * tau);
        c.scale(1 - bend, 1 + bend);
        toy(c, e.kind, 0, 0, pond.size * l.unit * (1 + 0.69 * Math.sin(t * Math.PI) - 0.19 * t));
        c.restore();
        sparkle(c, p.x - 18, p.y - 9, 9);
        continue;
      }
      if (e.type === 'blocked') {
        oval(c, e.x, e.y, 14 + t * 20, 14 + t * 20, 'transparent', 'rgba(255,60,37,' + (1 - t) + ')', 3);
        continue;
      }
      const box = e.type === 'box',
        land = e.type === 'land',
        small = e.type === 'stir';
      const first = e.firstGift;
      const radius = l.diameter * (first ? 0.85 : box ? 0.66 : land ? 0.175 : small ? 0.12 : 0.22);
      const flash = clamp(1 - age / (box ? 0.145 : 0.088));
      if (flash > 0) {
        this.impact.flash = Math.max(this.impact.flash, flash);
        c.save();
        c.globalAlpha = flash;
        const w = radius * (1.6 - flash * 0.63);
        oval(c, e.x, e.y, w, w * (box ? 0.88 : 1), '#ffffffcc', '#fffcd8', box ? 6 : 2);
        sparkle(c, e.x, e.y, w * 1.3, 'white');
        c.restore();
      }
      c.save();
      c.globalAlpha = clamp((1 - t) * 3);
      const count = first ? 128 : box ? 92 : small ? 6 : land ? 9 : 14;
      this.impact.particles += count;
      const spread = (1 - (1 - t) ** 4) * radius * (box ? 2.65 : 1.86);
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + e.born;
        const speed = 0.41 + (i % 11) * 0.09;
        const x = e.x + Math.cos(a) * speed * spread;
        const y = e.y + (Math.sin(a) * speed - 0.23) * spread + t * t * radius * (box ? 3.9 : 1.2);
        const size = (first ? 1.83 : box ? 1.38 : small ? 0.48 : 0.72) * (l.wide ? 1 : 0.82);
        if (i % 7 === 0) sparkle(c, x, y, 10 * size);
        else {
          c.save();
          c.translate(x, y);
          c.rotate(a + t * 9);
          c.scale(size * (0.28 + Math.abs(Math.cos(i + t * 14))), size);
          c.fillStyle = colors[i % colors.length];
          c.fillRect(-2.4, -4, 4.8, 8);
          c.fillStyle = '#ffffff90';
          c.fillRect(-2.4, -4, 4.8, 1.6);
          c.restore();
        }
      }
      if (box && age > 0.05 && age < 1.1) {
        const launch = clamp((age - 0.05) / 0.24);
        const u = clamp((age - 0.53) / 0.57);
        const origin = point(
          e.x + (first ? (l.cell(4).x - e.x) * 0.56 * launch : 0),
          e.y - (first ? l.diameter * 0.24 * launch : 0),
        );
        const p = arc(origin, l.gift, u * u, 62);
        const size = l.diameter * (first ? 1.56 : 1.02) *
          (1 - u * 0.8) * (1 - (1 - launch) ** 3 + 0.26 * Math.sin(Math.PI * launch));
        if (u > 0.05) trail(c, arc(origin, l.gift, Math.max(0, u * u - 0.21), 62), p, 5, s.time, true);
        c.translate(p.x, p.y);
        c.rotate((launch - 1) * 0.34 + u * 0.32);
        if (size > 2 && u < 0.62) {
          c.save();
          c.globalAlpha *= 1 - u / 0.62;
          c.rotate(age * 1.2);
          const sun = c.createRadialGradient(0, 0, size * 0.28, 0, 0, size * 1.1);
          sun.addColorStop(0, '#fffde4');
          sun.addColorStop(0.36, '#ffe64ab0');
          sun.addColorStop(1, '#ffb50000');
          oval(c, 0, 0, size, size, sun);
          for (let i = 0; i < 14; i++) {
            c.rotate(tau / 14);
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(size, -size * 0.115);
            c.lineTo(size, size * 0.115);
            c.fillStyle = sun;
            c.fill();
          }
          c.restore();
        }
        present(c, 0, 0, size, e.kind);
        const starJump = first ? Math.sin(Math.PI * clamp((age - 0.08) / 0.48)) : 0;
        toy(c, e.kind, 0, size * (0.125 - 0.72 * starJump), size * (0.4 + 0.26 * starJump),
          -0.12 + starJump * 0.4);
        if (first && u < 0.6) {
          for (const sign of [-1, 1]) {
            const turn = age * 5 + sign;
            const x = sign * size * (0.48 + 0.064 * Math.sin(turn));
            const y = size * (0.18 * Math.cos(turn) - 0.1);
            toy(c, e.kind, x, y, size * 0.27, sign * turn * 0.18);
            sparkle(c, x + 8, y - size * 0.12, size * 0.075);
          }
        }
      }
      c.restore();
    }
    // Keep combo labels above every gift, including a second overlapping flight.
    for (const e of this.effects) {
      if (e.type !== 'box') continue;
      const t = clamp((s.time - e.born) / 1.08);
      c.save();
      c.globalAlpha = clamp((1 - t) * 3);
      const first = e.firstGift;
      const w = (l.wide ? 140 : 105) * (first ? 1.25 : 1);
      const bx = first ? e.x + (l.cell(4).x - e.x) * 0.56 : e.x,
        by = e.y - l.diameter * ((first ? 1.6 : 0.61) + 0.26 * t);
      c.translate(bx, by);
      const bounce = 1 + 0.19 * Math.sin(Math.PI * clamp(t * 4.8));
      c.scale(bounce, bounce);
      c.translate(-bx, -by);
      rr(c, bx - w * 0.5, by - 15, w, 30, 10, vertical(c, by - 15, 30, '#ffed72', '#ffae12'), '#be5f0d', 2);
      text(
        c,
        e.slot > 1 ? '×' + e.slot + ' COMBO!' : '+1 PACK!',
        bx,
        by + 2,
        (l.wide ? 23 : 18) * (first ? 1.19 : 1),
        '#fffdea',
        '#96450e',
        3,
      );
      c.restore();
    }
  }
}
