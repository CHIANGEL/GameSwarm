import { ALCHEMY_PALETTE, WORKSHOP, type ThemeColorKey } from './theme';

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const TAU = Math.PI * 2;
const [gold, brass, bronze, umber] = WORKSHOP.brass;
const glint = '#FFF2BE';
const clamp01 = (n: number) => Math.max(0, Math.min(n, 1));

export interface CrystalTileOptions {
  connectTop?: boolean;
  connectBottom?: boolean;
  connectLeft?: boolean;
  connectRight?: boolean;
  showRune?: boolean;
}

export interface CannonOptions {
  chargeProgress?: number;
  recoil?: number;
  ammo?: number;
  state?: 'charging' | 'firing' | 'waiting';
  crowded?: boolean;
  /** Elapsed simulation seconds, for the warning pulse. */
  pulseTime?: number;
}

export interface IsoVoxelOptions {
  exposed?: boolean;
  cracked?: boolean;
}

export type PipePoint = { x: number; y: number } | readonly [number, number];

/** Starts a closed path so callers can fill, stroke or clip it. */
export function drawRoundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function stroke(ctx: Ctx, paint: Paint, width: number): void {
  ctx.strokeStyle = paint;
  ctx.lineWidth = width;
  ctx.stroke();
}

function fill(ctx: Ctx, paint: Paint, edge?: Paint, width = 1): void {
  ctx.fillStyle = paint;
  ctx.fill();
  if (edge) stroke(ctx, edge, width);
}

function panel(ctx: Ctx, x: number, y: number, w: number, h: number, r: number,
               paint: Paint, edge?: Paint, width = 1): void {
  drawRoundedRect(ctx, x, y, w, h, r);
  fill(ctx, paint, edge, width);
}

function disc(ctx: Ctx, x: number, y: number, r: number, paint: Paint, edge?: Paint, width = 1): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  fill(ctx, paint, edge, width);
}

function ramp(ctx: Ctx, x: number, y: number, x2: number, y2: number,
              a: string, b: string, c?: string): CanvasGradient {
  const g = ctx.createLinearGradient(x, y, x2, y2);
  g.addColorStop(0, a);
  if (c) g.addColorStop(0.52, b);
  g.addColorStop(1, c ?? b);
  return g;
}

function metal(ctx: Ctx, x: number, y: number, x2: number, y2: number): CanvasGradient {
  const g = ctx.createLinearGradient(x, y, x2, y2);
  g.addColorStop(0, bronze);
  g.addColorStop(0.19, gold);
  g.addColorStop(0.29, glint);
  g.addColorStop(0.46, brass);
  g.addColorStop(0.84, bronze);
  g.addColorStop(1, umber);
  return g;
}

function rivet(ctx: Ctx, x: number, y: number, r: number): void {
  disc(ctx, x, y + r * 0.25, r * 1.15, umber);
  disc(ctx, x, y, r, ramp(ctx, x, y - r, x, y + r, glint, brass, bronze));
  disc(ctx, x - r * 0.24, y - r * 0.42, r * 0.25, '#FFFAED');
}

// Workshop lettering also works in a webview with no system fonts.
// Each polyline is a sequence of x,y pairs on an 8 × 12 grid.
const marks: Record<string, number[][]> = {
  '0': [[2,0, 6,0, 8,2, 8,10, 6,12, 2,12, 0,10, 0,2, 2,0]],
  '1': [[1,3, 4,0, 4,12], [1,12, 7,12]],
  '2': [[0,2, 2,0, 6,0, 8,2, 8,4, 0,11, 0,12, 8,12]],
  '3': [[0,1, 2,0, 6,0, 8,2, 8,4, 6,6, 3,6], [6,6, 8,8, 8,10, 6,12, 2,12, 0,11]],
  '4': [[6,12, 6,0, 0,8, 8,8]],
  '5': [[8,0, 1,0, 0,6, 3,5, 6,5, 8,7, 8,10, 6,12, 2,12, 0,11]],
  '6': [[7,0, 4,0, 0,5, 0,10, 2,12, 6,12, 8,10, 8,7, 6,5, 3,5, 0,7]],
  '7': [[0,0, 8,0, 3,12]],
  '8': [[2,6, 0,4, 0,2, 2,0, 6,0, 8,2, 8,4, 6,6, 2,6, 0,8, 0,10, 2,12, 6,12, 8,10, 8,8, 6,6]],
  '9': [[1,12, 4,12, 8,7, 8,2, 6,0, 2,0, 0,2, 0,5, 2,7, 5,7, 8,5]],
  '+': [[0,6, 8,6], [4,2, 4,10]],
  '%': [[0,12, 8,0], [0,1, 1,2], [7,10, 8,11]],
  A: [[0,12, 0,5, 3,0, 5,0, 8,5, 8,12], [0,7, 8,7]],
  B: [[0,0, 6,0, 8,2, 8,4, 6,6, 0,6], [6,6, 8,8, 8,10, 6,12, 0,12, 0,0]],
  C: [[8,2, 6,0, 2,0, 0,2, 0,10, 2,12, 6,12, 8,10]],
  D: [[0,0, 5,0, 8,3, 8,9, 5,12, 0,12, 0,0]],
  E: [[8,0, 0,0, 0,12, 8,12], [0,6, 6,6]],
  F: [[8,0, 0,0, 0,12], [0,6, 6,6]],
  G: [[8,2, 6,0, 2,0, 0,2, 0,10, 2,12, 6,12, 8,10, 8,7, 5,7]],
  H: [[0,0, 0,12], [0,6, 8,6], [8,0, 8,12]],
  I: [[1,0, 7,0], [4,0, 4,12], [1,12, 7,12]],
  J: [[2,0, 8,0, 8,10, 6,12, 2,12, 0,10]],
  K: [[0,0, 0,12], [8,0, 0,7], [3,5, 8,12]],
  L: [[0,0, 0,12, 8,12]],
  M: [[0,12, 0,0, 4,7, 8,0, 8,12]],
  N: [[0,12, 0,0, 8,12, 8,0]],
  P: [[0,12, 0,0, 6,0, 8,2, 8,5, 6,7, 0,7]],
  Q: [[2,0, 6,0, 8,2, 8,10, 6,12, 2,12, 0,10, 0,2, 2,0], [5,9, 8,12]],
  R: [[0,12, 0,0, 6,0, 8,2, 8,5, 6,7, 0,7], [4,7, 8,12]],
  S: [[8,1, 6,0, 2,0, 0,2, 0,4, 2,6, 6,6, 8,8, 8,10, 6,12, 2,12, 0,11]],
  T: [[0,0, 8,0], [4,0, 4,12]],
  U: [[0,0, 0,10, 2,12, 6,12, 8,10, 8,0]],
  V: [[0,0, 0,4, 4,12, 8,4, 8,0]],
  W: [[0,0, 0,12, 4,6, 8,12, 8,0]],
  X: [[0,0, 8,12], [8,0, 0,12]],
  Y: [[0,0, 4,6, 8,0], [4,6, 4,12]],
  Z: [[0,0, 8,0, 0,12, 8,12]],
  ' ': [],
  '-': [[0,6, 8,6]],
  '—': [[0,6, 8,6]],
  '·': [[4,6, 4,6.5]],
  '.': [[4,11, 4,12]],
  ':': [[4,3, 4,4], [4,9, 4,10]],
  '/': [[0,12, 8,0]],
  '!': [[4,0, 4,7], [4,11, 4,12]],
};
marks.O = marks['0'];
for (const key of Object.keys(marks)) marks[key.toLowerCase()] = marks[key];

/** Centered, engraved small caps for labels and popups. Other scripts use native text. */
export function drawAlchemyLabel(ctx: Ctx, text: string, x: number, y: number, height: number,
                                 paint: Paint, edge?: Paint, maxWidth = Infinity): void {
  if (!text || height <= 0) return;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const unit = Math.min(height / 15, maxWidth / (text.length * 12));
  ctx.beginPath();
  for (let i = 0; i < text.length; i++) {
    const glyph = marks[text[i]];
    if (!glyph) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 ' + height + 'px system-ui, sans-serif';
      const width = Number.isFinite(maxWidth) ? maxWidth : 2 * height * text.length;
      if (edge) {
        ctx.lineWidth = height * 0.2;
        ctx.strokeStyle = edge;
        ctx.strokeText(text, x, y, width);
      }
      ctx.fillStyle = paint;
      ctx.fillText(text, x, y, width);
      ctx.restore();
      return;
    }
    const left = x + (12 * i - 6 * text.length + 2) * unit;
    const top = y - 6 * unit;
    for (let j = 0; j < glyph.length; j++) {
      const points = glyph[j];
      ctx.moveTo(left + points[0] * unit, top + points[1] * unit);
      for (let k = 2; k < points.length; k += 2) {
        ctx.lineTo(left + points[k] * unit, top + points[k + 1] * unit);
      }
    }
  }
  if (edge) stroke(ctx, edge, unit * 5.4);
  stroke(ctx, paint, unit * 2.7);
  ctx.restore();
}

function numberBadge(ctx: Ctx, x: number, y: number, r: number, count: number, edge: string): void {
  disc(ctx, x, y + r * 0.08, r * 1.12, '#091223');
  disc(ctx, x, y, r, ramp(ctx, x, y - r, x, y + r, '#415676', '#132138'), edge, r * 0.11);
  drawAlchemyLabel(ctx, String(count), x, y, r * 1.14, '#FFFFFF', undefined, r * 1.65);
}

export function drawAlchemyRune(ctx: Ctx, colorKey: ThemeColorKey, cx: number, cy: number,
                                size: number, alpha = 1): void {
  const p = ALCHEMY_PALETTE[colorKey];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.globalAlpha *= clamp01(alpha);
  ctx.lineJoin = ctx.lineCap = 'round';
  const enamel = ramp(ctx, 0, -45, 0, 48, '#FFFFFF', p.light);
  ctx.beginPath();
  switch (p.rune) {
    case 'diamond':
      for (const r of [46, 21]) {
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.89, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.89, 0);
        ctx.closePath();
      }
      stroke(ctx, p.deep, 15);
      stroke(ctx, enamel, 7);
      break;
    case 'leaf':
      ctx.moveTo(-30, 30);
      ctx.bezierCurveTo(-52, -17, -9, -37, 43, -43);
      ctx.bezierCurveTo(39, 12, 18, 47, -30, 30);
      fill(ctx, enamel, p.deep, 6);
      ctx.beginPath();
      ctx.moveTo(-40, 44);
      ctx.quadraticCurveTo(-18, 8, 22, -21);
      stroke(ctx, p.deep, 6);
      break;
    case 'droplet':
      ctx.moveTo(0, -47);
      ctx.bezierCurveTo(9, -26, 35, -6, 35, 12);
      ctx.bezierCurveTo(35, 58, -35, 58, -35, 12);
      ctx.bezierCurveTo(-35, -6, -9, -26, 0, -47);
      fill(ctx, enamel, p.deep, 6);
      ctx.beginPath();
      ctx.moveTo(-19, 13);
      ctx.quadraticCurveTo(-16, 29, 1, 29);
      stroke(ctx, p.dark, 6);
      disc(ctx, 12, 4, 8, '#FFFFFF');
      break;
    case 'star':
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 22 : i % 4 ? 37 : 51;
        ctx.lineTo(Math.cos(i * TAU / 16) * r, Math.sin(i * TAU / 16) * r);
      }
      ctx.closePath();
      fill(ctx, enamel, p.deep, 6);
      break;
  }
  ctx.restore();
}

export function drawCrystalTile(ctx: Ctx, x: number, y: number, size: number,
                                colorKey: ThemeColorKey, opts: CrystalTileOptions = {}): void {
  if (size <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);

  // Extend connected bevels past the clip. Only the exterior contour gets a rim.
  const left = opts.connectLeft ? -16 : 3;
  const top = opts.connectTop ? -16 : 3;
  const right = opts.connectRight ? 116 : 97;
  const bottom = opts.connectBottom ? 120 : 97;
  const w = right - left;
  const h = bottom - top;
  ctx.beginPath();
  const bleed = Math.min(4, 100 / size);
  ctx.rect(-bleed, -bleed, 100 + bleed * 2, 100 + bleed * 2);
  ctx.clip();
  panel(ctx, left, top + 3, w, h - 1, 14, p.deep, '#09111F', 2);
  panel(ctx, left, top, w, h - 6, 13, ramp(ctx, 0, top, 0, bottom - 5, p.light, p.main, p.dark), p.deep, 2);
  const face = ramp(ctx, 0, 8, 0, 84, opts.connectTop ? p.main : p.light, p.main,
    opts.connectBottom ? p.main : p.dark);
  panel(ctx, left + 6, top + 6, w - 12, h - 19, 8, face, 'rgba(255,255,255,0.23)', 1.5);
  if (!opts.connectTop) {
    ctx.beginPath();
    ctx.moveTo(left + 5, 12);
    ctx.quadraticCurveTo(left + 7, 5, left + 15, 5);
    ctx.lineTo(right - 13, 5);
    stroke(ctx, 'rgba(255,255,255,0.78)', 2.8);
    if (!opts.connectLeft) {
      ctx.beginPath();
      ctx.moveTo(7, 14);
      ctx.lineTo(15, 6);
      ctx.lineTo(39, 7);
      ctx.lineTo(11, 31);
      fill(ctx, 'rgba(255,255,255,0.34)');
    }
  }
  if (!opts.connectBottom && !opts.connectRight) {
    ctx.beginPath();
    ctx.moveTo(right - 3, 73);
    ctx.lineTo(right - 4, 85);
    ctx.lineTo(right - 12, 91);
    ctx.lineTo(right - 34, 91);
    fill(ctx, 'rgba(255,255,255,0.14)');
  }
  if (opts.showRune !== false) drawAlchemyRune(ctx, colorKey, 50, opts.connectBottom ? 50 : 47, 50, 0.94);
  ctx.restore();
}

// Local coordinates span a 100-unit face. The two rims give a fracture depth.
function fracture(ctx: Ctx, x: number, y: number, angle: number, length: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length * 0.35, 3);
  ctx.lineTo(length * 0.61, -4);
  ctx.lineTo(length, 2);
  ctx.moveTo(length * 0.35, 3);
  ctx.lineTo(length * 0.44, 12);
  ctx.lineTo(length * 0.59, 17);
  stroke(ctx, 'rgba(9,44,77,0.58)', 4.5);
  stroke(ctx, '#EBFFFF', 2);
  ctx.restore();
}

export function drawIceOverlay(ctx: Ctx, x: number, y: number, size: number, iceCount: number): void {
  if (iceCount <= 0 || size <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  const ice = ramp(ctx, 12, 0, 88, 100, '#D6FAFFEB', '#69C2EB8C', '#BDECFEE0');
  panel(ctx, 3, 3, 94, 94, 14, ice, '#D1F9FF', 4);
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-8, 56);
  ctx.lineTo(64, -8);
  ctx.lineTo(91, -8);
  ctx.lineTo(-8, 80);
  fill(ctx, 'rgba(255,255,255,0.3)');
  ctx.beginPath();
  ctx.moveTo(9, 91);
  ctx.lineTo(93, 14);
  stroke(ctx, '#E8FDFF7A', 4);
  drawRoundedRect(ctx, 10, 10, 80, 80, 9);
  stroke(ctx, '#FFFFFF96', 1.6);
  fracture(ctx, 16, 1, 1.04, 54);
  fracture(ctx, 99, 28, 2.88, 48);
  fracture(ctx, 27, 97, -1.16, 52);
  ctx.restore();
  numberBadge(ctx, 79, 79, 21, iceCount, '#BDEBFF');
  ctx.restore();
}

export function drawKeyBadge(ctx: Ctx, cx: number, cy: number, radius: number): void {
  if (radius <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(radius / 50, radius / 50);
  disc(ctx, 0, 3, 49, umber, '#231826', 4);
  disc(ctx, 0, 0, 48, metal(ctx, -25, -36, 20, 47), glint, 3);
  disc(ctx, 0, 0, 39, ramp(ctx, 0, -39, 0, 39, bronze, brass), umber, 2);
  ctx.rotate(Math.PI / 4);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -16, 13, 0, TAU);
  ctx.moveTo(0, -3);
  ctx.lineTo(0, 30);
  ctx.lineTo(12, 30);
  ctx.moveTo(0, 17);
  ctx.lineTo(9, 17);
  stroke(ctx, umber, 14);
  stroke(ctx, glint, 8);
  ctx.restore();
}

export function drawPadlockBadge(ctx: Ctx, cx: number, cy: number, radius: number): void {
  if (radius <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(radius / 50, radius / 50);
  ctx.beginPath();
  ctx.moveTo(-23, -1);
  ctx.lineTo(-23, -22);
  ctx.arc(0, -22, 23, Math.PI, TAU);
  ctx.lineTo(23, -1);
  stroke(ctx, '#1B1720', 19);
  stroke(ctx, metal(ctx, -30, 0, 30, 0), 12);
  panel(ctx, -41, -8, 82, 56, 10, umber, '#1B1720', 5);
  panel(ctx, -40, -10, 80, 53, 8, ramp(ctx, -10, -10, 8, 43, glint, brass, bronze), gold, 3);
  disc(ctx, 0, 10, 10, '#322333');
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(9, 32);
  ctx.lineTo(-9, 32);
  fill(ctx, '#322333');
  ctx.restore();
}

/** The outside of the frame follows the supplied rectangle. */
export function drawBrassFrame(ctx: Ctx, x: number, y: number, w: number, h: number, thickness: number): void {
  const t = Math.min(thickness, w / 6, h / 6);
  if (t <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  drawRoundedRect(ctx, t / 2, t / 2, w - t, h - t, t * 0.95);
  stroke(ctx, umber, t);
  stroke(ctx, ramp(ctx, 0, 0, 0, h, gold, bronze, brass), t * 0.8);
  drawRoundedRect(ctx, t * 0.25, t * 0.25, w - t * 0.5, h - t * 0.5, t * 1.2);
  stroke(ctx, '#FFF0BCA8', t * 0.1);
  drawRoundedRect(ctx, t * 0.87, t * 0.87, w - t * 1.74, h - t * 1.74, t * 0.58);
  stroke(ctx, bronze, t * 0.13);

  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(i & 1 ? w : 0, i & 2 ? h : 0);
    ctx.scale(i & 1 ? -t : t, i & 2 ? -t : t);
    ctx.beginPath();
    ctx.moveTo(0.61, 2.75);
    ctx.lineTo(0.61, 1.54);
    ctx.arcTo(0.61, 0.61, 1.54, 0.61, 0.93);
    ctx.lineTo(2.75, 0.61);
    stroke(ctx, '#241E29', 1.22);
    stroke(ctx, '#443742', 1.04);
    stroke(ctx, metal(ctx, 0, 0, 1.3, 1.3), 0.78);
    rivet(ctx, 0.9, 0.9, 0.25);
    rivet(ctx, 2.28, 0.59, 0.18);
    rivet(ctx, 0.59, 2.28, 0.18);
    ctx.restore();
  }
  ctx.restore();
}

const px = (p: PipePoint) => 'x' in p ? p.x : p[0];
const py = (p: PipePoint) => 'y' in p ? p.y : p[1];

// Use the same rounded centerline for length, liquid meniscus and badge placement.
// Truncate the last segment precisely, including when the head is inside a bend.
function pipePath(points: readonly PipePoint[], radius: number, limit = Infinity) {
  const path = new Path2D();
  let x = px(points[0]);
  let y = py(points[0]);
  let length = 0;
  path.moveTo(x, y);
  function to(tx: number, ty: number): void {
    const distance = Math.hypot(tx - x, ty - y);
    if (!distance || length >= limit) return;
    const step = Math.min(limit - length, distance);
    x += (tx - x) * step / distance;
    y += (ty - y) * step / distance;
    length += step;
    path.lineTo(x, y);
  }
  for (let i = 1; i < points.length - 1 && length < limit; i++) {
    const cx = px(points[i]);
    const cy = py(points[i]);
    const ax = px(points[i - 1]) - cx;
    const ay = py(points[i - 1]) - cy;
    const bx = px(points[i + 1]) - cx;
    const by = py(points[i + 1]) - cy;
    const a = Math.hypot(ax, ay);
    const b = Math.hypot(bx, by);
    if (!a || !b) continue;
    const trim = Math.min(radius, a / 2, b / 2);
    to(cx + ax * trim / a, cy + ay * trim / a);
    for (let s = 1; s <= 8 && length < limit; s++) {
      const t = s / 8;
      const u = (1 - t) ** 2 * trim / a;
      const v = t * t * trim / b;
      to(cx + ax * u + bx * v, cy + ay * u + by * v);
    }
  }
  to(px(points[points.length - 1]), py(points[points.length - 1]));
  return { path, x, y, length };
}

function collar(ctx: Ctx, p: PipePoint, other: PipePoint, width: number): void {
  ctx.save();
  ctx.translate(px(p), py(p));
  ctx.rotate(Math.atan2(py(other) - py(p), px(other) - px(p)));
  ctx.scale(width / 20, width / 20);
  panel(ctx, -5, -13, 12, 26, 4, metal(ctx, 0, -13, 0, 13), umber, 1.6);
  panel(ctx, -3, -12, 2, 24, 1, '#FFF0BD80');
  panel(ctx, 4, -11, 2, 22, 1, '#5B3E1680');
  ctx.restore();
}

function fullBadge(ctx: Ctx, x: number, y: number, width: number): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = Math.max(0.66, width / 19);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-27, -12);
  ctx.lineTo(27, -12);
  ctx.lineTo(34, 0);
  ctx.lineTo(27, 12);
  ctx.lineTo(-27, 12);
  ctx.lineTo(-34, 0);
  ctx.closePath();
  fill(ctx, ramp(ctx, 0, -12, 0, 12, '#F05F42', '#8B1825'), umber, 6);
  stroke(ctx, metal(ctx, 0, -14, 0, 14), 3.8);
  drawAlchemyLabel(ctx, '100%', 0, 0, 14, glint, '#68182A');
  ctx.restore();
}

export function drawGlassPipe(ctx: Ctx, points: readonly PipePoint[], width: number,
                              colorKey: ThemeColorKey, fillRatio: number, isLocked = false,
                              pulseTime = 0, showFullBadge = true): void {
  if (points.length < 2 || width <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  const ratio = clamp01(fillRatio);
  const bend = width * 1.9;
  const tube = pipePath(points, bend);
  if (!tube.length) return;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  const stripe = (path: Path2D, color: string, weight: number) => {
    ctx.lineWidth = width * weight;
    ctx.strokeStyle = color;
    ctx.stroke(path);
  };
  stripe(tube.path, '#060E1FD9', 1.16);
  stripe(tube.path, '#BDDDF093', 1.02);
  stripe(tube.path, '#112841AC', 0.87);
  stripe(tube.path, '#C8E8F329', 0.62);
  if (ratio > 0) {
    const liquid = ratio === 1 ? tube : pipePath(points, bend, tube.length * ratio);
    ctx.save();
    if (isLocked) ctx.globalAlpha *= 0.4;
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = width * (0.72 + 0.15 * Math.sin(pulseTime * 6));
    stripe(liquid.path, p.dark, 0.78);
    stripe(liquid.path, p.main, 0.6);
    ctx.shadowBlur = 0;
    stripe(liquid.path, p.light, 0.28);
    ctx.setLineDash([width * 0.04, width * 0.61]);
    ctx.lineDashOffset = -width * pulseTime * 3;
    ctx.lineCap = 'round';
    stripe(liquid.path, '#FFFCEBD9', 0.12);
    if (ratio < 1) disc(ctx, liquid.x, liquid.y, width * 0.29, '#FCFFF1');
    ctx.restore();
  }
  ctx.save();
  ctx.translate(-0.23 * width, -0.23 * width);
  stripe(tube.path, '#FFFFFF96', 0.09);
  ctx.translate(0.55 * width, 0.55 * width);
  stripe(tube.path, '#E4F9FF50', 0.045);
  ctx.restore();

  const last = points.length - 1;
  collar(ctx, points[0], points[1], width);
  collar(ctx, points[last], points[last - 1], width);
  if (isLocked || (showFullBadge && ratio === 1 && tube.length > width * 3.5)) {
    const mid = pipePath(points, bend, tube.length / 2);
    if (isLocked) drawPadlockBadge(ctx, mid.x, mid.y, Math.max(10, width * 0.85));
    else fullBadge(ctx, mid.x, mid.y, width);
  }
  ctx.restore();
}

/** The carriage is 52 px wide at scale 1. Aiming uses atan2(dy, dx) from the pivot. */
export function drawAlchemyCannon(ctx: Ctx, cx: number, cy: number, scale: number, angleRad: number,
                                  colorKey: ThemeColorKey, opts: CannonOptions = {}): void {
  if (scale <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  const charge = clamp01(opts.chargeProgress ?? (opts.state === 'charging' ? 0 : 1));
  const recoil = clamp01(opts.recoil ?? 0);
  const pulse = Math.sin((opts.pulseTime ?? 0) * 7);
  const warning = opts.state === 'waiting' && opts.crowded;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (warning) {
    ctx.shadowColor = 'rgba(255,184,39,0.55)';
    ctx.shadowBlur = (13 + 5 * pulse) * scale;
  }
  panel(ctx, -26, -11, 52, 34, 5, p.deep, '#0B1020', 2);
  panel(ctx, -26, -14, 52, 32, 5, ramp(ctx, 0, -14, 0, 18, p.light, p.main, p.dark),
    warning ? glint : p.deep, 1.5);
  ctx.shadowBlur = 0;
  panel(ctx, -24, 16, 48, 1.4, 0.7, '#FFFFFF72');
  disc(ctx, 0, 2, 18, '#0F192BB0');
  for (let side = -1; side <= 1; side += 2) {
    rivet(ctx, 21 * side, 12, 2);
    rivet(ctx, 21 * side, -9, 2);
  }

  // Only the barrel assembly follows the target. Trunnions and ammo stay on the rail.
  ctx.save();
  ctx.rotate(angleRad + Math.PI / 2);
  ctx.translate(0, 6 * recoil);
  panel(ctx, -10, -40, 20, 43, 6, ramp(ctx, -10, 0, 10, 0, '#ACBCCA', '#475774', '#1F2739'), '#1E1726', 2);
  panel(ctx, -12, -30, 24, 34, 7, ramp(ctx, -12, 0, 12, 0, '#C5DFE5', '#263B50', '#8098AA'), umber, 1.8);
  if (charge > 0) {
    ctx.save();
    drawRoundedRect(ctx, -10.5, -29, 21, 30, 6);
    ctx.clip();
    const level = 1 - 29 * charge;
    ctx.fillStyle = ramp(ctx, -10, 0, 10, 0, p.main, p.light, p.dark);
    ctx.fillRect(-11, level, 22, 30);
    ctx.fillStyle = '#FFFEDAC9';
    ctx.fillRect(-11, level, 22, 1.5);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.bezierCurveTo(8, -8, -10, -15, 8, -24);
    stroke(ctx, '#FFFFFF8F', 2.2);
    for (let i = 0; i < 8; i++) {
      disc(ctx, Math.sin(i * 4) * 7.5, -((i * 9 + charge * 24) % 27), 0.75, '#FFFFFF');
    }
    ctx.restore();
  }
  panel(ctx, -8.5, -36, 3.2, 33, 1.5, '#FFFFFF87');
  panel(ctx, 7, -36, 1.5, 35, 0.7, '#FFFFFF3D');
  const band = metal(ctx, -14, 0, 14, 0);
  panel(ctx, -13, -32, 26, 6, 2, band, umber, 1.2);
  panel(ctx, -12, -44, 24, 7, 3, band, umber, 1.4);
  ctx.beginPath();
  ctx.ellipse(0, -43, 10.5, 4.4, 0, 0, TAU);
  fill(ctx, '#392939', glint, 1.4);
  ctx.beginPath();
  ctx.ellipse(0, -43, 7, 2.8, 0, 0, TAU);
  fill(ctx, charge > 0 ? p.glow : '#131E30');

  if (opts.state === 'firing') {
    const reach = 16 + recoil * 16;
    const flare = ctx.createRadialGradient(0, -44, 1, 0, -44, reach);
    flare.addColorStop(0, '#FFFFE8');
    flare.addColorStop(0.23, glint);
    flare.addColorStop(0.5, p.glow);
    flare.addColorStop(1, 'rgba(255,184,96,0)');
    disc(ctx, 0, -44, reach, flare);
    ctx.beginPath();
    ctx.moveTo(0, -44 - reach);
    ctx.lineTo(3.5, -49);
    ctx.lineTo(11, -54);
    ctx.lineTo(5, -42);
    ctx.lineTo(-5, -42);
    ctx.lineTo(-11, -52);
    ctx.lineTo(-3.5, -49);
    fill(ctx, '#FFFCE1');
  }
  ctx.restore();

  for (let side = -1; side <= 1; side += 2) {
    const x = 16 * side;
    panel(ctx, x - 3.6, -9, 7.2, 20, 3, metal(ctx, x - 4, 0, x + 4, 0), umber, 1.3);
    rivet(ctx, x, 0, 2.2);
  }
  disc(ctx, 0, 1, 14, metal(ctx, -10, -10, 10, 14), umber, 1.4);
  disc(ctx, 0, 1, 10.4, ramp(ctx, 0, -9, 0, 11, p.light, p.main, p.deep), umber, 1.2);
  drawAlchemyRune(ctx, colorKey, 0, 1, 15);
  if (warning) {
    ctx.save();
    ctx.globalAlpha *= 0.65 + pulse * 0.35;
    panel(ctx, -11, 17, 22, 4, 2, '#FFE778', bronze);
    ctx.restore();
  }
  if (opts.ammo !== undefined) numberBadge(ctx, 17, 14, 9.5, opts.ammo, gold);
  ctx.restore();
}

/** A centered cube. "size" spans the projected width, from left rim to right rim. */
export function drawIsoVoxel(ctx: Ctx, cx: number, cy: number, size: number,
                             colorKey: ThemeColorKey, opts: IsoVoxelOptions = {}): void {
  if (size <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  const lit = opts.exposed !== false;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = ctx.lineCap = 'round';

  // Rounded outer facets. Overlap the three fills underneath the polished seams.
  ctx.beginPath();
  ctx.moveTo(-48, -22);
  ctx.lineTo(0, -47);
  ctx.lineTo(48, -22);
  ctx.lineTo(48, 21);
  ctx.quadraticCurveTo(48, 25, 43, 28);
  ctx.lineTo(4, 48);
  ctx.quadraticCurveTo(0, 50, -4, 48);
  ctx.lineTo(-43, 28);
  ctx.quadraticCurveTo(-48, 25, -48, 21);
  ctx.closePath();
  fill(ctx, lit ? ramp(ctx, -46, -17, -17, 44, p.main, p.main, p.dark) : p.dark, p.deep, 4);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(48, -24);
  ctx.lineTo(48, 21);
  ctx.quadraticCurveTo(48, 25, 43, 28);
  ctx.lineTo(4, 48);
  ctx.lineTo(0, 49);
  fill(ctx, lit ? ramp(ctx, 0, 0, 48, 36, p.main, p.dark, p.deep) : p.deep);
  ctx.beginPath();
  ctx.moveTo(-46, -27);
  ctx.lineTo(-4, -48);
  ctx.quadraticCurveTo(0, -50, 4, -48);
  ctx.lineTo(46, -27);
  ctx.quadraticCurveTo(50, -24, 46, -21);
  ctx.lineTo(4, 1);
  ctx.quadraticCurveTo(0, 3, -4, 1);
  ctx.lineTo(-46, -21);
  ctx.quadraticCurveTo(-50, -24, -46, -27);
  ctx.closePath();
  fill(ctx, lit ? ramp(ctx, -20, -44, 17, -4, p.light, p.main, p.light) : p.main, p.deep, 2.6);
  if (lit) {
    ctx.beginPath();
    ctx.moveTo(-39, -25);
    ctx.lineTo(-2, -44);
    ctx.lineTo(16, -35);
    ctx.lineTo(-27, -19);
    fill(ctx, '#FFFFFF45');
    ctx.beginPath();
    ctx.moveTo(-44, -15);
    ctx.lineTo(-15, 0);
    ctx.lineTo(-41, 22);
    fill(ctx, '#FFFFFF20');
    ctx.beginPath();
    ctx.moveTo(4, 5);
    ctx.lineTo(43, -16);
    ctx.lineTo(8, 28);
    fill(ctx, '#FFFFFF1C');
    ctx.beginPath();
    ctx.moveTo(-46, 18);
    ctx.lineTo(-46, -23);
    ctx.lineTo(0, -47);
    ctx.lineTo(44, -25);
    stroke(ctx, p.light, 3);
  } else {
    ctx.globalAlpha *= 0.48;
  }
  ctx.beginPath();
  ctx.moveTo(-45, -22);
  ctx.lineTo(0, 1);
  ctx.lineTo(45, -22);
  ctx.moveTo(0, 1);
  ctx.lineTo(0, 45);
  stroke(ctx, p.light, 4);
  if (lit) {
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.lineTo(0, 1);
    ctx.lineTo(14, -6);
    ctx.moveTo(0, 1);
    ctx.lineTo(0, 13);
    stroke(ctx, '#FFFDF1CF', 2.3);
    disc(ctx, -41, -25, 3.5, '#FFFFFFB8');
  }
  if (opts.cracked) {
    fracture(ctx, -44, -5, 0.49, 47);
    fracture(ctx, 0, 18, -0.57, 46);
    fracture(ctx, 0, 18, 1.21, 23);
  }
  ctx.restore();
}
