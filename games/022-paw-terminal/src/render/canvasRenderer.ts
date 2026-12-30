import { priorities } from '../core/boarding';
import { HZ, TAXI, RUN, ROLL, FLY } from '../core/simulation';
import type { GameSimulation } from '../core/simulation';
import type { CoreState, GameEvent, Plane, InteractiveTarget } from '../core/types';
import { Pen, jet, pal, paints, spectrum, white, ink } from './art';
import { Layout, airport } from './airport';
import { card, hud, overlay, type UI, type Button } from './ui';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const pi = Math.PI;
type Effect = { kind: 'seat' | 'launch' | 'taxi'; p: Plane; born: number; vip: boolean; combo: number };
function hand(g: Pen, x: number, y: number, size: number) {
  g.at(
    x,
    y,
    size,
    () => {
      g.path(
        'M0 8 Q0 -7 10 -6 Q19 -5 19 6 L19 27 Q28 17 36 29 Q46 22 52 34 Q66 30 67 46 L66 66 Q64 75 56 85 L18 85 L-11 53 Q-22 35 -7 35 L0 43Z',
        white,
        ink,
        4,
      );
      g.box(14, 79, 46, 15, 6, '#ffca3f', ink, 4);
      g.path('M19 25V39 M36 30V42 M52 35V45', '', ink, 3);
    },
    -0.38,
  );
}
export class CanvasRenderer {
  canvas: HTMLCanvasElement;
  g: Pen;
  l!: Layout;
  bg = document.createElement('canvas');
  chapter = -1;
  buttons: Button[] = [];
  effects: Effect[] = [];
  lastCall = -50;
  movedAt = 0;
  hover = -1;
  nudge = -1;
  nudgeTime = -100;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = new Pen(canvas);
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const ratio = Math.min(devicePixelRatio || 1, 2, 2200 / Math.max(w, h));
    this.l = new Layout(Math.max(1, w), Math.max(1, h));
    this.canvas.width = this.bg.width = Math.max(1, Math.round(w * ratio));
    this.canvas.height = this.bg.height = Math.max(1, Math.round(h * ratio));
    this.g = new Pen(this.canvas);
    this.g.c.scale(ratio * this.l.scale, ratio * this.l.scale);
    this.chapter = -1;
  }
  reset() {
    this.effects = [];
    this.lastCall = this.nudgeTime = -100;
    this.nudge = this.hover = -1;
  }
  event(e: GameEvent, s: CoreState) {
    if (e.kind === 'win') return;
    if (e.kind === 'run') {
      this.lastCall = s.time;
      this.movedAt = s.running[s.running.length - 1].from;
    }
    if (e.kind === 'seat' || e.kind === 'taxi' || e.kind === 'launch') {
      this.effects.push({
        kind: e.kind,
        p: e.plane,
        born: s.time,
        vip: e.pet?.color === -1,
        combo: s.combo,
      });
    }
  }
  download(s: CoreState, u: UI) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1560;
    const g = new Pen(canvas);
    g.box(0, 0, 1200, 1560, 0, '#74dfff');
    g.at(600, 780, 3, () => card(g, s, u));
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'paw-terminal-' + s.level + '.png';
    a.click();
  }
  targets(sim: GameSimulation, u: UI): InteractiveTarget[] {
    const l = this.l;
    return u.help
      ? []
      : sim.ready().map((p) => ({
          id: p.id,
          x: l.lane(p.lane) * l.scale,
          y: l.y(0) * l.scale,
          radius: Math.min(l.step, l.row) * l.scale * 0.49,
          color: p.color,
          lane: p.lane,
          capacity: p.capacity,
        }));
  }
  hit(x: number, y: number, s: CoreState) {
    const l = this.l;
    x /= l.scale;
    y /= l.scale;
    const button = this.buttons.find(
      (b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2,
    );
    const lane = Math.floor((x - l.left) / l.step);
    const row = Math.floor((y - l.y(0)) / l.row + 0.5);
    const plane = row >= 0 && row < 3 ? s.lanes[lane]?.[row] : undefined;
    return { button: button?.id, plane, lane, row };
  }
  private parking(s: CoreState, highlight: number) {
    const { l, g } = this;
    for (let i = 0; i < 5; i++) {
      const lane = s.lanes[i];
      const t = 1 - ease((s.time - s.moved[i]) / ROLL);
      for (let j = Math.min(lane.length, 4) - 1; j >= 0; j--) {
        const p = lane[j],
          x = l.lane(i),
          y = l.y(j + t);
        if (y > l.h + l.size / 2) continue;
        const stretch = l.tall ? 1.33 : 1;
        const alert = this.nudge === i && s.time - this.nudgeTime < 80;
        const ready = j === 0 && s.apron.length < 5;
        const hot = ready && (this.hover === p.id || highlight === p.id || alert);
        const bob = Math.sin(s.time * 0.05 + p.id);
        const k =
          l.size *
          (ready ? 1 : 0.91) *
          (1 + (p.capacity - 4) * 0.012) *
          (hot ? 1.04 + 0.048 * Math.sin(s.time * 0.1) : 1);
        g.dot(x, y + k * 0.14 * stretch, k * 0.39, '#2e67984d', k * 0.154 * stretch);
        if (ready) {
          g.dot(
            x,
            y,
            k * 0.46,
            hot ? '#fff89c91' : '#ffffff36',
            k * 0.34 * stretch,
            hot ? '#fffffc' : '#ffffffb8',
            hot ? 4 : 2,
          );
        }
        g.at(
          x + (alert && j > 0 ? Math.sin(s.time * 0.36) * 4 : 0),
          y + (ready ? bob * 2 : 0),
          1,
          () => {
            jet(g, p.color, p.capacity, 0, 0, k);
          },
          hot ? bob * 0.047 : 0,
          stretch,
        );
        if (ready) {
          const Y = y - k * 0.34 * stretch - 3 + Math.sin(s.time * 0.06) * 3;
          g.at(x, Y, l.portrait ? 0.86 : 1, () => {
            g.path('M-11 3 L0 -6 L11 3', '', ink, 10);
            g.path('M-11 3 L0 -6 L11 3', '', white, 6);
          });
        }
        if (j === 2 && lane.length > 3) {
          g.box(x + 10, y + k * 0.19 * stretch, 36, 23, 10, ink, white, 2);
          g.text('+' + (lane.length - 3), x + 28, y + k * 0.19 * stretch + 12, 16, white);
        }
      }
    }
  }
  private bridge(s: CoreState) {
    const { l, g } = this;
    for (let i = 0; i < Math.min(10, s.queue.length); i++) {
      const q = s.queue[i],
        a = l.pet(i),
        b = l.pet(Math.min(i + 1, 9));
      const anim = i < this.movedAt ? 0 : 1 - ease((s.time - this.lastCall) / 17);
      const x = mix(a.x, b.x, anim),
        y = mix(a.y, b.y, anim);
      const phase = s.time * 0.043 + q.id * 1.8;
      const size = l.petSize;
      g.dot(x, y + size * 0.4, size * 0.37, '#388cb446', size * 0.09);
      if (q.color === -1) {
        g.dot(x, y, size * 0.51, '#fff073', size * 0.53, '#fffdf2', 3);
        for (const side of [-1, 1])
          g.star(x + size * 0.39 * side, y - size * 0.25 * side, 8 + Math.sin(phase) * 4, white);
      }
      g.at(
        x,
        y + Math.sin(phase) * 2 - anim * 4,
        1,
        () => {
          g.at(
            size * 0.24,
            size * 0.29,
            0.01 * size,
            () => {
              g.dot(8, 0, 10, q.species === 3 ? '#344c70' : '#fff0cb', 6, '#b6754d', 2);
            },
            -0.7 + Math.cos(phase * 2) * 0.6,
          );
          pal(g, q.species, q.color, 0, 0, size);
        },
        Math.sin(phase) * 0.05,
      );
    }
  }
  private boarding(s: CoreState) {
    const { l, g } = this;
    for (const p of s.apron) {
      const t = clamp((s.time - p.sent) / TAXI),
        k = ease(t);
      const x = mix(l.lane(p.lane), l.lane(p.gate), k);
      const y = mix(l.y(0), l.gate - 6, k) - Math.sin(pi * t) * 15;
      const size = mix(l.size, Math.min(134, l.step * 1.06), k);
      const pop = 1 - clamp((s.time - p.lastSeat) / 23);
      g.dot(x, y + size * 0.22, size * 0.44, '#21467059', size * 0.125);
      g.at(
        x,
        y,
        1 + Math.sin(pop * pi) * 0.13,
        () => jet(g, p.color, p.capacity, 0, 0, size),
        Math.sin(t * pi) * (p.gate - p.lane) * 0.12,
      );
      if (t === 1) {
        const r = Math.min(l.step / 20, 7);
        const dy = y + size * 0.32 + 5;
        const w = (p.capacity * 2.35 + 1) * r;
        g.box(x - w / 2, dy - r - 4, w, 2 * r + 8, r + 4, ink);
        for (let i = 0; i < p.capacity; i++) {
          const cx = x + (i - (p.capacity - 1) / 2) * 2.35 * r;
          g.dot(
            cx,
            dy,
            r,
            i < p.seats ? '#ffff63' : '#739ab4',
            r,
            i < p.seats ? white : '#24567f',
            1.3,
          );
          if (i === p.seats - 1) g.star(cx, dy, pop * 16, white);
        }
      }
    }
    for (const a of s.running) {
      const t = clamp((s.time - a.start) / RUN);
      const from = l.pet(a.from),
        x = mix(from.x, l.lane(a.plane.gate), t);
      const y = mix(from.y, l.gate - 8, t) - Math.sin(pi * t) * 24;
      const vip = a.pet.color < 0;
      const w = l.petSize * (1 + 0.24 * Math.sin(pi * t)) * (1 - 0.73 * t * t);
      g.dot(x, y + w * 0.42, w * 0.31, '#17457840', w * 0.09);
      g.at(
        x,
        y - 6 * Math.abs(Math.sin(t * pi * 3)),
        1,
        () => {
          g.dot(0, 0, w * 0.54, vip ? '#ffe352' : '#fffefac9');
          pal(g, a.pet.species, a.pet.color, 0, 0, w);
        },
        0.22 * Math.sin(5 * pi * t),
      );
    }
  }
  private fireworks(s: CoreState, e: Effect) {
    const { g, l } = this;
    const { p, kind, vip, combo } = e,
      launch = kind === 'launch',
      taxi = kind === 'taxi';
    const age = s.time - e.born,
      t = clamp(age / (launch ? FLY : vip ? 82 : 47));
    const x = l.lane(taxi ? p.lane : p.gate),
      y = taxi ? l.y(0) : l.gate;
    const bright = paints[p.color][1];
    if (launch) {
      const dir = p.gate <= 2 ? 1 : -1;
      const path = (v: number) => ({
        x: x + dir * l.width * 0.7 * Math.pow(v, 1.56),
        y: y - (y + 192) * Math.pow(v, 1.86),
      });
      const f = path(t),
        size = Math.min(l.step, 160) * (1 + Math.sin(pi * t) * (l.portrait ? 1.06 : 0.59));
      g.fade((1 - t) * 3, () => {
        const stripe = size * 0.07;
        for (let i = -3; i <= 3; i++) {
          g.c.beginPath();
          for (let j = 0; j <= 22; j++) {
            const v = (t * j) / 22,
              b = path(v);
            g.c.lineTo(
              b.x + i * stripe * (1 - v * 0.21) - 6 * dir,
              b.y + size * 0.24 + i * stripe * v * 0.7,
            );
          }
          g.c.lineWidth = stripe * 1.35;
          g.c.strokeStyle = spectrum[i + 3];
          g.c.stroke();
        }
        for (let j = 0; j < 15; j++) {
          const a = path((t * j) / 16);
          g.star(
            a.x + Math.cos(j * 5) * size * 0.27,
            a.y + size * 0.25,
            4 + 4 * Math.cos(age * 0.19 + j),
            white,
          );
        }
      });
      g.at(
        f.x,
        f.y,
        1,
        () => {
          jet(g, p.color, p.capacity, 0, 0, size);
          if (p.captain) pal(g, p.captain.species, p.captain.color, 0, -size * 0.29, size * 0.55);
        },
        dir * (0.08 + 0.94 * t),
      );
    }
    g.fade(2 * (1 - t), () => {
      const count = launch ? 43 : taxi ? 10 : 9;
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + p.id;
        const dist = (0.54 + 0.46 * Math.cos(i * 31.5)) * l.step * (launch ? 1.23 : 0.62) * ease(t);
        const tx = x + Math.sin(a) * dist,
          ty = y + Math.cos(a) * dist * 0.78 - (taxi ? 0 : 42) * t + 52 * t * t;
        const r = (1 - t) * (launch ? 11 : 7);
        if (i % 3 === 0) g.star(tx, ty, r * 1.5, i % 2 ? white : '#fff780');
        else if (i % 3 === 1)
          g.at(tx, ty, 1, () => g.box(-r / 2, -r, r, 2 * r, 2, spectrum[i % 7]), t * 7 + a);
        else g.dot(tx, ty, r * 0.55, white);
      }
      if (!taxi)
        g.dot(x, y, l.step * (0.22 + 0.38 * t), '', l.step * (0.2 + 0.3 * t), '#fffffd91', 4 * (1 - t));
      if (launch || (vip && p.seats < p.capacity)) {
        const px = Math.max(64, Math.min(l.w - 64, x)),
          py = y + (launch ? 19 : 0) - t * 42;
        const text = vip ? 'VIP!' : combo === 1 ? 'Lift off!' : '×' + combo + ' Fly!';
        g.at(
          px,
          py,
          0.88 + 0.22 * Math.sin(t * pi),
          () => {
            g.text(text, 0, 3, l.portrait ? 25 : 35, ink, ink, 7);
            g.text(text, 0, 0, l.portrait ? 25 : 35, '#ffed54', ink, 4);
          },
          -0.13,
        );
      }
    });
  }
  private teach(s: CoreState, id: number, firstFlight: number) {
    const { g, l } = this;
    const start =
        s.start < 0 ||
        (s.flights === firstFlight &&
          !s.running.length &&
          s.apron.every((p) => s.time - p.sent >= TAXI)),
      flying = s.flights > firstFlight;
    const p = start ? s.lanes.flat().find((a) => a.id === id) : s.apron[0];
    if (flying) {
      if (id !== undefined) {
        const plane = s.lanes.flat().find((a) => a.id === id)!;
        const x = l.lane(plane.lane);
        const r = l.size * 0.49;
        g.dot(x, l.y(0), r, '', r * 0.81, white, 4);
        hand(
          g,
          x + (plane.lane === 4 ? -25 : 5),
          l.y(0) + 10 + 7 * Math.sin(s.time * 0.1),
          l.portrait ? 0.52 : 0.64,
        );
      }
      return;
    }
    if (!p) return;
    const x = l.lane(start ? p.lane : p.gate),
      y = start ? l.y(0) : l.gate;
    const pulse = Math.sin(s.time * 0.105);
    const rx = (start ? l.size : Math.min(132, l.step)) * (0.52 + pulse * 0.028),
      ry = rx * (l.tall && start ? 1.03 : 0.78);
    const c = g.c;
    c.beginPath();
    c.rect(0, l.strip + 21, l.w, l.h);
    if (start) c.ellipse(x, y, rx, ry, 0, 0, pi * 2, true);
    c.fillStyle = 'rgba(15,66,106,.135)';
    c.fill('evenodd');
    g.dot(x, y, rx, '', ry, '#fffad2', 6);
    g.dot(x, y, rx + 4, '', ry + 4, '#ffb319', 3);
    const t = (s.time % 128) / 128;
    g.fade(1 - t, () => g.dot(x, y, rx + t * 18, '', ry + t * 18, white, 5));
    if (start) {
      const a = Math.sin(t * pi) * 18;
      g.at(
        x,
        y,
        p.lane === 4 ? -1 : 1,
        () => {
          c.setLineDash([4, 8]);
          c.lineDashOffset = -t * 90;
          g.path('M15 16 Q46 69 87 70', '', white, 5);
          c.setLineDash([]);
        },
        0,
        1,
      );
      hand(g, x + (p.lane === 4 ? -32 : 6) + a, y + 10 + a, l.portrait ? 0.57 : 0.73);
    }
  }
  render(sim: GameSimulation, u: UI) {
    const { l, g } = this,
      s = sim.state,
      chapter = Math.floor((s.level - 1) / 10);
    if (chapter !== this.chapter) {
      this.chapter = chapter;
      const bg = new Pen(this.bg);
      bg.c.setTransform(g.c.getTransform());
      airport(bg, l, chapter);
    }
    const shake = clamp(1 - (s.time - s.lastFlight) / 29);
    g.c.drawImage(this.bg, 0, 0, l.w, l.h);
    const guide = u.guide && s.status === 'playing';
    const choices = sim.ready();
    const scores = guide && s.level > 1 ? priorities(s) : undefined;
    if (scores) choices.sort((a, b) => scores[b.lane] - scores[a.lane]);
    const first = choices[0];
    const tip = u.retryTip;
    const retry =
      tip &&
      s.history.length === tip.prefix.length &&
      tip.prefix.every((lane, i) => s.history[i] === lane) &&
      choices.find((p) => p.id === tip.instead.id);
    const focus = retry || (guide && (s.start < 0 || s.level > 1) && first);
    this.effects = this.effects.filter((e) => s.time - e.born < FLY);
    g.at(shake * Math.sin(s.time * 2) * 2, shake * Math.cos(s.time) * 2, 1, () => {
      this.parking(s, focus ? focus.id : -1);
      this.bridge(s);
      this.boarding(s);
      for (const e of this.effects) this.fireworks(s, e);
      if (guide) this.teach(s, first?.id, u.guideStart);
      if (retry) {
        const x = l.lane(retry.lane),
          y = l.y(0),
          pulse = Math.sin(s.time * 0.1);
        g.dot(x, y, l.size * 0.48, '', l.size * (l.tall ? 0.5 : 0.35), '#ffe646', 4 + pulse);
        g.star(x + l.size * 0.32, y - l.size * 0.22, 14 + pulse * 3, '#ffe646');
      }
    });
    const finale = s.flights + s.apron.length === s.fleet;
    if (finale && s.status !== 'won') {
      // The departure board fills the cleared runway with a streak celebration.
      const x = l.w / 2,
        y = l.y(1),
        r = l.portrait ? 1 : 1.25;
      g.at(x, y, r, () => {
        const bounce = 1 + shake * 0.11;
        for (let j = 0; j < 34; j++) {
          const ax = Math.cos(j * 11.8) * l.width * 0.44;
          const ay = ((j * 81 + s.time * 0.85) % (l.row * 2)) - l.row;
          g.at(ax, ay, 1, () => g.box(-3, -6, 6, 12, 2, spectrum[j % 7]), s.time * 0.031 + j);
        }
        g.box(-149, -49, 298, 105, 25, '#468ab3');
        g.box(-149, -54, 298, 105, 25, ink, white, 4);
        g.text('FINAL BOARDING', 0, -29, 21, '#89eeff');
        g.text(s.flights + ' / ' + s.fleet + ' flights', 0, 12, 35 * bounce, white);
        for (const side of [-1, 1])
          pal(
            g,
            side === 1 ? 0 : 2,
            side === 1 ? -1 : 1,
            side * 80,
            -87 + Math.sin(s.time * 0.05) * 5,
            82,
          );
      });
    }
    const waiting = s.apron.length === 5;
    const hint = retry
      ? 'Try lane ' + (retry.lane + 1) + ' first!'
      : guide && s.level > 1
        ? s.flights > u.guideStart
          ? 'Keep a gate free!'
          : s.apron.length
            ? 'Only visible hats board!'
            : 'Match these hats!'
        : guide
          ? s.start < 0
            ? 'Tap a front plane!'
            : s.flights > 0
              ? 'Send them all!'
              : 'Matching hats hop in!'
          : finale
            ? 'Last call!'
            : waiting
              ? 'All gates busy • Boarding!'
              : s.level > 1 && s.apron.length === 4
                ? 'Last gate • Match hats!'
                : s.level > 1 &&
                    !s.running.length &&
                    s.apron.every((p) => s.time - p.sent >= TAXI) &&
                    !s.lanes.some(
                      (row) =>
                        row.length &&
                        s.queue.slice(0, 10).some((t) => t.color < 0 || t.color === row[0].color),
                    )
                  ? 'Uncover a match!'
                  : s.level > 1 && s.apron.length === 3 && !s.running.length
                    ? '2 gates • Look ahead!'
                    : s.combo >= 2 && s.time - s.lastFlight < 225
                      ? '×' + s.combo + '   Flight streak!'
                      : '';
    this.buttons = [];
    hud(g, l, s, u, this.buttons, hint);
    if (u.help || s.status !== 'playing') overlay(g, l, s, u, this.buttons);
  }
}
