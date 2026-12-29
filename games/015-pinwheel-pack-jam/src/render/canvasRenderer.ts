import { chapter } from '../core/levels';
import { open } from '../core/board';
import { pond } from '../core/pile';
import type { GameSimulation } from '../core/simulation';
import type { Point } from '../core/types';
import {
  clean,
  drum,
  furniture,
  glove,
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
  type: 'pick' | 'burst' | 'box' | 'blocked';
  kind: number;
  slot: number;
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
  layout!: Layout;
  effects: Effect[] = [];
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }
  resize() {
    const l = (this.layout = new Layout(innerWidth, innerHeight));
    const dpr = (this.dpr = Math.min(
      devicePixelRatio || 1,
      2,
      Math.sqrt(4100000 / (innerWidth * innerHeight)),
    ));
    this.canvas.width = this.bg.width = Math.round(innerWidth * dpr);
    this.canvas.height = this.bg.height = Math.round(innerHeight * dpr);
    const g = this.bg.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    plaza(g, l.width, l.height);
    g.translate(l.ox, l.oy);
    g.scale(l.scale, l.scale);
    furniture(g, l, this.theme);
    this.effects = [];
  }
  fx(type: Effect['type'], p: Point, born: number, kind = 0, slot = 0) {
    this.effects.push({ type, ...p, born, kind, slot });
  }
  render(s: GameSimulation, d: Display) {
    if (chapter(s.board.level) !== this.theme) {
      this.theme = chapter(s.board.level);
      this.resize();
    }
    const c = this.c,
      l = this.layout,
      t = s.time;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg, 0, 0);
    c.setTransform(this.dpr * l.scale, 0, 0, this.dpr * l.scale, this.dpr * l.ox, this.dpr * l.oy);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    // The portrait bonus strip sits between Help and the tutorial controls.
    // Update the same hit target used by the input and telemetry layers.
    if (!l.wide) l.button('help').y = s.board.priority >= 0 ? l.guide.y - 68 : l.gift.y;
    if (!l.wide) l.button('levels').y = s.board.limit ? l.gift.y - 22 : l.gift.y;
    header(c, l, s);
    toolsBar(c, l, s, d.guide, d.muted, d.vibe, d.press);
    basket(c, l, s);
    const guide = d.guide;
    const picking = s.hand.length < 3 && s.active;
    const size = pond.size * l.unit;
    const target = s.pile.pieces.find((p) => p.id === guide.target);
    const glow = target && l.piece(target);
    for (const piece of s.pile.pieces) {
      const p = l.piece(piece);
      const r = size * (1 + piece.z / 230);
      if (piece.z > 3) oval(c, p.x, p.y + piece.z * 0.38, r * 0.41, r * 0.27, '#66380e36');
      toy(c, piece.kind, p.x, p.y, r, piece.angle);
      if (piece.glass) bubble(c, p.x, p.y, r * 0.52);
    }
    if (glow && target && picking) {
      c.save();
      const pulse = 1 + Math.sin(t * 5) * 0.066;
      const grad = c.createRadialGradient(glow.x, glow.y, size * 0.35, glow.x, glow.y, size * 1.9);
      grad.addColorStop(0, '#ffde4855');
      grad.addColorStop(1, '#32123029');
      rr(
        c,
        l.pool.x + l.pool.w * 0.046,
        l.pool.y + l.pool.w * 0.046,
        l.pool.w * 0.908,
        l.pool.h - l.pool.w * 0.092,
        l.pool.w * 0.06,
        grad,
      );
      ring(c, glow, size * 0.61 * pulse, t, true);
      toy(c, target.kind, glow.x, glow.y, size * 1.11, target.angle);
      if (target.glass) bubble(c, glow.x, glow.y, size * 0.56);
      sparkle(c, glow.x - size * 0.42, glow.y - size * 0.46, 8 * pulse);
      sparkle(c, glow.x + size * 0.57, glow.y + size * 0.19, 6 * pulse);
      c.restore();
    }
    this.table(s, d);
    this.animate(s);
    if (d.drag) {
      const p = d.drag,
        r = l.diameter * 0.72;
      drum(c, p.x, p.y, r, true);
      s.hand.forEach((k, i) => toy(c, k, p.x + (i - 1) * r * 0.22, p.y, r * 0.3));
    } else if (!d.press && s.active && guide.forecast) {
      const center = l.wide ? point(369, 76) : point(59, l.guide.y - 26);
      const w = l.wide ? 180 : 108,
        h = l.wide ? 40 : 24;
      c.save();
      shadow(c, 10, 0, 0, '#ff9800');
      rr(c, center.x - w / 2, center.y - h / 2, w, h, h / 2, 'transparent', '#ffe540', 3);
      c.restore();
      c.save();
      c.translate(center.x + w * 0.52 + 3 * Math.sin(t * 6), center.y);
      c.rotate(-0.73);
      glove(c, 0, 0, l.wide ? 0.67 : 0.35);
      c.restore();
    } else if (!d.press && s.active && guide.skip && (glow || guide.cell != null || guide.swipe)) {
      let p: Point;
      const loop = (t * 0.65) % 1;
      if (guide.swipe) {
        const a = point(l.mid.x - size * 1.2, l.mid.y + size * 0.42),
          b = point(l.mid.x + size * 1.2, l.mid.y - size * 0.31);
        trail(c, a, b, 18, t);
        p = arc(a, b, clamp(loop * 1.35), 18);
        ring(c, p, size * 0.53, t, true);
      } else if (glow) p = point(glow.x + size * 0.27, glow.y + size * 0.18 + 5 * Math.sin(t * 6));
      else p = arc(l.hand, l.cell(guide.cell!), clamp(loop * 1.25), 25);
      c.save();
      if (!glow) c.globalAlpha = clamp((1 - loop) * 8);
      c.translate(p.x, p.y);
      if ((l.wide && p.x > 1030) || (!l.wide && p.x > 315)) c.scale(-1, 1);
      glove(c, 0, 0, l.wide ? 1.25 : 0.91);
      c.restore();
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
        c.scale(r / 100, r / 100);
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
          r * 0.28,
          '#fff8be',
          count ? '#df7b0b' : '#ad632c',
          3.5,
        );
      }
      if (stage?.type === 'refill' && b.cells[i].length) ring(c, p, r * 0.48, t);
      if (stage?.type === 'drop' && stage.cell === i) {
        drum(c, p.x, p.y, r * (1 + Math.sin(f * Math.PI) * 0.075));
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
    if (stage?.type === 'fly') {
      let from = 0;
      const a = l.cell(stage.from),
        to = l.cell(stage.to);
      trail(c, a, to, r * 0.32, t, true);
      for (let k = 0; k < stage.count; k++) {
        from = b.cells[stage.from].indexOf(stage.kind, from);
        const q = l.hole(stage.from, from++);
        const dest = l.hole(stage.to, b.cells[stage.to].length + k);
        const progress = clamp((s.settling!.elapsed - 0.065 * k) / 0.32);
        const u = progress * progress * (3 - 2 * progress);
        const p = arc(q, dest, u, r * 0.43);
        toy(c, stage.kind, p.x, p.y, r * (0.275 + 0.15 * Math.sin(u * Math.PI)), u * tau);
        sparkle(c, p.x + r * 0.17, p.y - r * 0.08, 7);
      }
    } else if (stage?.type === 'pack') {
      const p = l.cell(stage.cell),
        size = r * (1 + 0.12 * Math.sin(f * Math.PI));
      shadow(c, 24, 0, 0, '#ffd116');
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
      if (f > 0.28)
        present(
          c,
          p.x,
          p.y - r * 0.22 * (1 - clamp((f - 0.28) * 3)),
          r * 0.64 * clamp((f - 0.28) * 3.3),
          stage.kind,
        );
    }
  }
  private animate(s: GameSimulation) {
    const l = this.layout,
      c = this.c;
    const colors = ['#ffc700', '#ed344a', '#40d8da', '#904dfd', '#fefeaa'];
    this.effects = this.effects.filter((e) => s.time - e.born < 1.25);
    for (const e of this.effects) {
      const age = s.time - e.born;
      if (e.type === 'pick') {
        const t = clamp(age / 0.26);
        if (t < 1) {
          const p = arc(e, l.slot(e.slot), t, 42);
          toy(c, e.kind, p.x, p.y, pond.size * l.unit * (1 + 0.23 * Math.sin(Math.PI * t)));
          sparkle(c, p.x - 20, p.y - 10, 9);
        }
      } else if (e.type === 'blocked') {
        const t = clamp(age / 0.36);
        oval(c, e.x, e.y, 14 + t * 20, 14 + t * 20, 'transparent', 'rgba(255,60,37,' + (1 - t) + ')', 3);
      } else {
        const box = e.type === 'box';
        const t = clamp(age / (box ? 1.17 : 0.48));
        c.save();
        c.globalAlpha = clamp((1 - t) * 3);
        for (let i = 0; i < (box ? 32 : 9); i++) {
          const a = i * 2.4 + e.born,
            r = (box ? 62 : 24) + (i % 5) * (box ? 14 : 4);
          const x = e.x + Math.cos(a) * r * (1 - (1 - t) ** 3);
          const y = e.y + Math.sin(a) * r * (1 - (1 - t) ** 3) + t * t * r * 0.75;
          if (i % 3 === 0) sparkle(c, x, y, box ? 9 : 5);
          else {
            c.save();
            c.translate(x, y);
            c.rotate(a + t * 6);
            rr(c, -2, -4, 4, 8, 1, colors[i % 5]);
            c.restore();
          }
        }
        if (box) {
          if (age > 0.32) {
            const u = clamp((age - 0.32) / 0.58);
            const p = arc(e, l.gift, u, 64);
            present(c, p.x, p.y, (1 - u) * l.diameter * 0.64, e.kind);
          }
        }
        c.restore();
      }
    }
    // Keep combo labels above every gift, including a second overlapping flight.
    for (const e of this.effects) {
      if (e.type !== 'box') continue;
      const t = clamp((s.time - e.born) / 1.17);
      c.save();
      c.globalAlpha = clamp((1 - t) * 3);
      const bx = e.x,
        by = e.y - l.diameter * (0.4 + 0.32 * t);
      const w = l.wide ? 140 : 105;
      rr(c, bx - w * 0.5, by - 15, w, 30, 10, vertical(c, by - 15, 30, '#ffed72', '#ffae12'), '#be5f0d', 2);
      text(
        c,
        e.slot > 1 ? '×' + e.slot + ' COMBO!' : '+1 PACK!',
        bx,
        by + 2,
        l.wide ? 23 : 18,
        '#fffdea',
        '#96450e',
        3,
      );
      c.restore();
    }
  }
}
