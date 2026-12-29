import { SHOTS_PER_CELL, type BoardBlock } from '../core/types';
import { ALCHEMY_PALETTE, CAFE, WOOD, type AlchemyPalette, type ThemeColorKey } from './theme';

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const TAU = Math.PI * 2;
const [maple, honey, caramel, bark] = WOOD;
const { ink, inkSoft } = CAFE;
const white = '#FFFFFF';
const clamp01 = (n: number) => Math.max(0, Math.min(n, 1));

export interface CrystalTileOptions {
  connectTop?: boolean;
  connectBottom?: boolean;
  connectLeft?: boolean;
  connectRight?: boolean;
  showRune?: boolean;
  berryCount?: 1 | 4;
}

export interface CannonOptions {
  chargeProgress?: number;
  recoil?: number;
  /** Remaining merge animation, from 1 at impact to 0 at rest. */
  mergePulse?: number;
  ammo?: number;
  state?: 'charging' | 'firing' | 'waiting';
  crowded?: boolean;
  /** Elapsed simulation seconds for breathing, charging and the crowded rail. */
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

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number,
              paint: Paint, edge?: Paint, width = 1, angle = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  fill(ctx, paint, edge, width);
}

// The fruit and character silhouettes are fixed. Parse them only on first use,
// keeping module imports safe on a host without a Canvas implementation.
const paths = new Map<string, Path2D>();
function pathFor(data: string): Path2D {
  let path = paths.get(data);
  if (!path) {
    path = new Path2D(data);
    paths.set(data, path);
  }
  return path;
}

function shape(ctx: Ctx, data: string, paint: Paint | null, edge?: Paint, width = 1): void {
  const path = pathFor(data);
  if (paint) {
    ctx.fillStyle = paint;
    ctx.fill(path);
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  shape(ctx, 'M0 -1 Q.09 -.06 .85 0 Q.09 .06 0 1 Q-.09 .06 -.85 0 Q-.09 -.06 0 -1Z', white);
  ctx.restore();
}

// Rounded lettering also works in a webview with no system fonts.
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
  '=': [[0,3.5, 8,3.5], [0,8.5, 8,8.5]],
  '&': [[8,12, 1,4, 1,2, 3,0, 5,0, 7,2, 7,3, 0,9, 0,10, 2,12, 4,12, 8,7]],
  '%': [[0,12, 8,0], [0,1, 0.35,1.5], [7.65,10.5, 8,11]],
  '°': [[3,0, 5,0, 6,1, 6,3, 5,4, 3,4, 2,3, 2,1, 3,0]],
  '±': [[0,4, 8,4], [4,0, 4,8], [0,12, 8,12]],
  '?': [[0,2, 2,0, 6,0, 8,2, 8,4, 4,7, 4,8], [4,11.5, 4,12]],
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
  '-': [[1.5,6, 6.5,6]],
  '—': [[0,6, 8,6]],
  '(': [[6,0, 3,3, 3,9, 6,12]],
  ')': [[2,0, 5,3, 5,9, 2,12]],
  ',': [[4,10, 3,12]],
  "'": [[4,0, 4,3]],
  '·': [[4,6, 4,6.5]],
  '.': [[4,11, 4,12]],
  ':': [[4,3, 4,4], [4,9, 4,10]],
  '/': [[0,12, 8,0]],
  '!': [[4,0, 4,7], [4,11, 4,12]],
};
marks.O = marks['0'];
marks['×'] = marks.X;
for (const key of Object.keys(marks)) marks[key.toLowerCase()] = marks[key];

/** Centered small caps for labels and popups. Other scripts use native text. */
export function drawAlchemyLabel(ctx: Ctx, text: string, x: number, y: number, height: number,
                                 paint: Paint, edge?: Paint, maxWidth = Infinity): void {
  if (!text || height <= 0 || maxWidth <= 0) return;
  if (edge === undefined && paint !== ink && paint !== inkSoft) edge = ink;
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
  if (edge) stroke(ctx, edge, unit * 5.65);
  stroke(ctx, paint, unit * 2.85);
  ctx.restore();
}

/** Top-left anchored. The returned width includes the entire rim, even in icon-only mode. */
export function drawLevelTagBadge(ctx: Ctx, x: number, y: number, h: number,
                                  tag: 'hard' | 'boss' | 'relief', compact = false): number {
  if (h <= 0) return 0;
  const hard = tag === 'hard', boss = tag === 'boss';
  const w = compact ? 32 : tag === 'relief' ? 108 : 96;
  const edge = hard ? '#A61D37' : boss ? '#512284' : '#096047';
  const face = hard ? ramp(ctx, 0, 1, 0, 31, '#FF9341', '#FA402E', '#CD1542')
    : boss ? ramp(ctx, 0, 1, 0, 31, '#C98AFF', '#8437DE', '#56249D')
      : ramp(ctx, 0, 1, 0, 31, '#7CF2BF', '#12B787', '#078864');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 32, h / 32);
  ctx.lineJoin = ctx.lineCap = 'round';
  const gold = ramp(ctx, 0, 4, 0, 28, '#FFFFCA', '#FFDB49', '#FF9D17');
  panel(ctx, 0, 0, w, 32, 16, edge);
  if (boss) panel(ctx, 0.8, 0.8, w - 1.6, 29.7, 15, gold);
  const rim = boss ? 2.6 : 1.4;
  panel(ctx, rim, rim, w - 2 * rim, 31.3 - 2 * rim, 16 - rim, face);
  shape(ctx, 'M6 10Q9 4 16 4', null, '#FFFFFFA6', 1.8);
  if (!compact) {
    drawAlchemyLabel(ctx, hard ? 'HARD' : boss ? 'BOSS' : 'BONUS', (w + 23) / 2, 15.8, 17, white, edge);
  }
  ctx.translate(16, 15.7);
  if (hard) {
    shape(ctx, 'M-2 -12Q6 -8 5 -2L8 -5C17 14 -13 17 -9 1L-6 -5L-5 -1Q0 -6 -2 -12Z', gold, edge, 1.4);
    shape(ctx, 'M1 -2C1 2 -5 3 -3 8Q0 12 3 8Q6 4 1 -2Z', white);
  } else if (boss) {
    shape(ctx, 'M-11 -7L-5 -2L0 -10L5 -2L11 -7L8 7H-8Z', gold, edge, 1.4);
    shape(ctx, 'M-7 8H7', null, '#FFF195', 2.4);
    shape(ctx, 'M0 -3L2.8 1L0 4L-2.8 1Z', '#A136AF');
    sparkle(ctx, 8, -7, 5);
  } else {
    shape(ctx, 'M0 -11L3.4 -4L11 -3L5.5 2.5L7 10L0 6.5L-7 10L-5.5 2.5L-11 -3L-3.4 -4Z', gold, edge, 1.4);
    sparkle(ctx, -2, -2, 4.5);
  }
  ctx.restore();
  return w * h / 32;
}

function numberBadge(ctx: Ctx, x: number, y: number, r: number, count: number): void {
  const text = String(count);
  const w = r * (text.length > 1 ? 2.34 : 1.95);
  panel(ctx, x - w / 2, y - r * 0.86, w, r * 1.92, r * 0.73, '#C67932', ink, r * 0.16);
  panel(ctx, x - w * 0.48, y - r * 0.86, w * 0.96, r * 1.65, r * 0.66,
    ramp(ctx, x, y - r, x, y + r, '#FFFFCF', '#FFDB66', '#FFAB32'));
  drawAlchemyLabel(ctx, text, x, y - r * 0.04, r * 1.2, ink, undefined, w * 0.85);
}

export function drawAlchemyRune(ctx: Ctx, colorKey: ThemeColorKey, cx: number, cy: number,
                                size: number, alpha = 1): void {
  if (size <= 0 || alpha <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.globalAlpha *= clamp01(alpha);
  ctx.lineJoin = ctx.lineCap = 'round';
  switch (colorKey) {
    case 'red':
      ctx.rotate(0.38);
      shape(ctx, 'M0 -28 C-35 -38 -54 -10 -24 30 Q0 66 24 30 C54 -10 35 -38 0 -28Z',
        ramp(ctx, -20, -27, 17, 40, '#FFB5AB', '#FF5360', '#DF223E'), p.deep, 5.8);
      shape(ctx, 'M-28 -7 Q-26 -17 -18 -18', null, '#FFF5E2', 5);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3 - row; col++) {
          oval(ctx, (col - 1 + row / 2) * 16, row * 14, 2.8, 4.3, '#FFE7D7');
        }
      }
      shape(ctx, 'M-2 -32 Q-12 -57 -18 -46 Q-20 -42 -12 -35 Q-37 -41 -31 -32 Q-27 -24 -14 -23 Q-21 -12 -12 -13 Q-3 -14 2 -23 Q17 -13 24 -19 Q27 -22 17 -29 Q37 -37 27 -40 Q16 -43 4 -34Z',
        ramp(ctx, 0, -45, 0, -16, '#D8FD6F', '#55B535'), '#355921', 4.8);
      break;
    case 'green':
      ctx.rotate(0.58);
      oval(ctx, 0, 0, 39, 46, '#84D737', p.deep, 5.4);
      oval(ctx, 0, 0, 32, 39, ramp(ctx, 0, -38, 0, 39, '#EBFD99', '#B4E64F'));
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        oval(ctx, Math.cos(a) * 21, Math.sin(a) * 26, 4.8, 2.5, ink, undefined, 1, a);
      }
      oval(ctx, 0, 0, 13, 17, '#FFFBC1');
      shape(ctx, 'M-31 -13 Q-27 -27 -16 -32', null, '#FFFFFFA6', 4.2);
      break;
    case 'blue':
      ctx.rotate(-0.24);
      oval(ctx, 0, 4, 42, 41, ramp(ctx, -14, -32, 14, 42, '#ADD9FF', '#5484EC', '#3440B8'), p.deep, 5.4);
      shape(ctx, 'M-22 -19 Q-27 -27 -13 -28 L-10 -37 Q-9 -44 1 -38 L8 -35 Q26 -43 23 -30 L21 -25 Q36 -14 20 -13 L12 -13 Q5 -1 -3 -12 L-6 -16Z',
        '#3965BB', p.deep, 4.4);
      oval(ctx, 3, -25, 9, 5, p.deep);
      oval(ctx, -24, -4, 5.1, 9, '#F5FCFF', undefined, 1, 0.46);
      disc(ctx, -15, -12, 2.5, white);
      shape(ctx, 'M7 34 Q21 32 29 20', null, '#729BFF', 4);
      break;
    case 'amber':
      shape(ctx, 'M-33 17 C-27 6 -36 -16 -15 -28 C2 -39 32 -29 36 -6 C41 26 9 48 -25 41 Q-51 34 -33 17Z',
        ramp(ctx, -20, -30, 20, 36, '#FFF697', '#FFD12D', '#FF9E14'), p.deep, 5.5);
      shape(ctx, 'M4 -29 Q-1 -43 -8 -43', null, inkSoft, 5.2);
      shape(ctx, 'M4 -30 Q24 -56 43 -30 Q24 -18 4 -30Z',
        ramp(ctx, 10, -42, 28, -24, '#C6F469', '#58C549'), '#3E6119', 4.8);
      shape(ctx, 'M-22 -3 Q-21 -16 -9 -19', null, '#FFFFDE', 5.6);
      sparkle(ctx, 12, 9, 12);
      break;
    case 'purple': {
      // Bottom berry first so the three scallops along the crown stay distinct.
      const skin = ramp(ctx, -7, -14, 6, 15, '#F6D5FF', p.main, '#6824BC');
      for (let row = 2; row >= 0; row--) {
        for (let col = 0; col < 3 - row; col++) {
          ctx.save();
          ctx.translate((col - 1 + row / 2) * 29, -13 + row * 23);
          disc(ctx, 0, 0, 15.6, skin, p.deep, 3.6);
          shape(ctx, 'M-10 -2 Q-9 -9 -2 -10', null, '#FFF9FF', 4.3);
          shape(ctx, 'M4 10 Q10 8 10 3', null, '#E0ABFF', 2.1);
          ctx.restore();
        }
      }
      shape(ctx, 'M0 -24 Q-2 -39 -14 -43', null, '#355921', 7);
      shape(ctx, 'M0 -24 Q-2 -39 -14 -43', null, '#98D937', 3);
      shape(ctx, 'M-1 -30 Q6 -51 32 -45 Q25 -43 29 -37 Q18 -23 -1 -30Z',
        ramp(ctx, 8, -47, 17, -26, '#DBFF76', '#45B43D'), '#315925', 3.7);
      shape(ctx, 'M1 -31 Q8 -36 19 -39', null, '#F3FFB1', 2.3);
      break;
    }
    case 'cocoa': {
      // A light rim separates the dark bonbon from both the tile and the barrel.
      const drop = 'M9 -45C-25 -39 -15 -23 -31 -14C-48 -3 -48 24 -33 36C-22 45 22 45 33 36C49 21 44 -2 29 -14Q2 -28 9 -45Z';
      shape(ctx, drop, null, '#FFE6AD', 10);
      shape(ctx, drop, ramp(ctx, -12, -27, 12, 39, '#CE8B63', p.main, p.dark), p.deep, 4);
      shape(ctx, 'M-31 20C-18 30 34 18 29 3C24 -12 -13 11 -19 1Q-25 -9 11 -18',
        null, '#FFDB89', 9);
      shape(ctx, 'M-22 23Q-9 26 7 20 M-18 -5Q-13 -10 -6 -11', null, '#FFFCDF', 4);
      oval(ctx, -31, 5, 4.5, 7.5, white, undefined, 1, 0.31);
      sparkle(ctx, 18, -12, 10);
      break;
    }
  }
  ctx.restore();
}

// Keep four distinct silhouettes even at 40px. A bunch of grapes in each
// quadrant would read as a dozen shots, so use one plump grape instead.
function berryQuad(ctx: Ctx, color: ThemeColorKey): void {
  const p = ALCHEMY_PALETTE[color];
  const shadow = p.deep + '59';
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 70 : 30, y = i < 2 ? 29 : 69;
    oval(ctx, x, y + 4, 17, 16, shadow);
    if (color === 'purple') {
      oval(ctx, x, y + 1, 16.7, 17.5, ramp(ctx, x - 5, y - 16, x + 6, y + 17,
        '#F6D5FF', '#B06BFC', '#6724BE'), p.deep, 2.3);
      oval(ctx, x + 6, y - 14, 8, 4, '#B7EF5B', '#36561F', 1.8, -0.54);
      oval(ctx, x - 7, y - 5, 3.4, 5.2, white, undefined, 1, 0.57);
      disc(ctx, x - 1, y - 9, 1.85, white);
    } else {
      drawAlchemyRune(ctx, color, x, y, color === 'red' ? 42 : 39);
      if (color === 'red' || color === 'amber') {
        oval(ctx, x - 7, y - 4, 2.2, 3.6, '#FFFADF', undefined, 1, 0.53);
      }
    }
  }
}

/** Center on a free corner or a shared seam. Pass the block's total ammo, not its cell count. */
export function drawBlockAmmoPill(ctx: Ctx, cx: number, cy: number, cell: number, ammo: number): void {
  if (cell <= 0) return;
  const h = Math.min(22, Math.max(14, cell * 0.34));
  const text = String(ammo);
  const w = h * (0.52 + 0.54 * text.length);
  ctx.save();
  panel(ctx, cx - w / 2, cy - h / 2, w, h, h / 2, '#311C30', '#FFF6CC', h * 0.09);
  drawAlchemyLabel(ctx, text, cx, cy, h * 0.69, '#FFF5A6', '#311C30', w - h * 0.3);
  ctx.restore();
}

/** Trace exposed edges in block-local coordinates, rounding only convex corners. */
export function tracePolyomino(ctx: Ctx, cells: BoardBlock['cells'], cell: number, inset = 0, radius = 0): void {
  const half = cell / 2, rim = half - inset;
  ctx.beginPath();
  for (const { dr, dc } of cells) {
    const open = (r: number, c: number) => !cells.some(p => p.dr === r && p.dc === c);
    const edges = [open(dr - 1, dc), open(dr, dc + 1), open(dr + 1, dc), open(dr, dc - 1)];
    ctx.save();
    ctx.translate((dc + 0.5) * cell, (dr + 0.5) * cell);
    // Draw each side as the top edge. Extend into connected cells just
    // enough to meet the perpendicular inset at an inside corner.
    for (let i = 0; i < 4; i++) {
      if (edges[i]) {
        if (edges[(i + 3) % 4]) {
          ctx.moveTo(-rim, -rim + radius);
          if (radius) ctx.arcTo(-rim, -rim, 0, -rim, radius);
        } else ctx.moveTo(-half - inset, -rim);
        ctx.lineTo(edges[(i + 1) % 4] ? rim - radius : half + inset, -rim);
      }
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }
}

export function drawPolyominoPulseRing(ctx: Ctx, x: number, y: number, cells: BoardBlock['cells'],
                                      cell: number, phase: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Clip the entire glow, including the blur, out of concave neighbours.
  ctx.beginPath();
  for (const { dr, dc } of cells) ctx.rect(dc * cell, dr * cell, cell, cell);
  ctx.clip();
  const pulse = 0.5 - 0.5 * Math.cos(phase);
  const alpha = ctx.globalAlpha;
  ctx.lineCap = ctx.lineJoin = 'round';
  tracePolyomino(ctx, cells, cell, Math.min(2.5, cell * 0.045), cell * 0.15);
  ctx.shadowColor = '#67E8F9';
  ctx.shadowBlur = 5 + 6 * (1 - pulse);
  ctx.globalAlpha = alpha * (0.98 - 0.35 * pulse);
  stroke(ctx, '#67E8F9', 10 - 2 * pulse);
  ctx.shadowColor = '#FFD645';
  ctx.shadowBlur = 3 + 9 * pulse;
  ctx.globalAlpha = alpha * (0.62 + 0.38 * pulse);
  stroke(ctx, '#FFD645', 2.5 + 3 * pulse);
  ctx.shadowBlur = 0;
  stroke(ctx, '#FFFCE0', 1 + 1.3 * pulse);
  ctx.restore();
}

/** One full phase (2π) expands the cyan halo twice while the gold rim breathes. */
export function drawSpotlightPulseRing(ctx: Ctx, x: number, y: number, w: number, h: number,
                                       radius: number, phase: number, accentColor = '#FFE066'): void {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  const alpha = ctx.globalAlpha;
  const pulse = 0.5 - 0.5 * Math.cos(phase);
  const wave = 0.5 - 0.5 * Math.cos(phase * 2);
  const halo = 6 + 10 * wave + pulse * 3;
  ctx.shadowColor = '#67E8F9';
  ctx.shadowBlur = 5 + wave * 12;
  ctx.globalAlpha = alpha * (0.95 - 0.7 * wave);
  drawRoundedRect(ctx, x - halo, y - halo, w + halo * 2, h + halo * 2, radius + halo);
  stroke(ctx, '#67E8F9', 3 + 3 * wave);
  stroke(ctx, white, 1.4);
  const rim = 1.5 + 3 * pulse;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 4 + 16 * pulse;
  ctx.globalAlpha = alpha * (0.62 + 0.38 * pulse);
  drawRoundedRect(ctx, x - rim, y - rim, w + rim * 2, h + rim * 2, radius + rim);
  stroke(ctx, accentColor, 3 + 5 * pulse);
  ctx.shadowBlur = 0;
  stroke(ctx, '#FFFFE6', 1 + 1.6 * pulse);
  ctx.restore();
}

export function drawCrystalTile(ctx: Ctx, x: number, y: number, size: number,
                                colorKey: ThemeColorKey, opts: CrystalTileOptions = {}): void {
  if (size <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = ctx.lineJoin = 'round';

  // A shared edge runs past the clip, including the entire corner radius.
  // Both faces reach the same solid hue at the join, even in a vertical stack.
  const line = Math.min(6, 180 / size);
  const inset = line * 0.5 + 0.68;
  const left = opts.connectLeft ? -30 : inset;
  const top = opts.connectTop ? -30 : inset;
  const right = opts.connectRight ? 130 : 100 - inset;
  const bottom = opts.connectBottom ? 130 : 100 - inset;
  const w = right - left, h = bottom - top;
  // Let perpendicular outlines meet at the inside corner of an L or T.
  const bleed = inset + line / 2;
  const x0 = opts.connectLeft ? -bleed : 0, y0 = opts.connectTop ? -bleed : 0;
  ctx.beginPath();
  // The union is a cross. Never paint into an empty diagonal cell.
  ctx.rect(x0, 0, 100 - x0 + (opts.connectRight ? bleed : 0), 100);
  ctx.rect(0, y0, 100, 100 - y0 + (opts.connectBottom ? bleed : 0));
  ctx.clip();
  drawRoundedRect(ctx, left, top, w, h, 19);
  // Only the rim needs the extra reach. Avoid stacking two translucent
  // faces in the overlap, which would leave a visible stripe at every join.
  stroke(ctx, ink, line);
  ctx.beginPath();
  ctx.rect(-0.4, -0.4, 100.8, 100.8);
  ctx.clip();
  drawRoundedRect(ctx, left + line / 2, top + line / 2, w - line, h - line, 19 - line / 2);
  fill(ctx, p.main + 'F3');
  // Keep the glow local to each cell. It fades out at connected edges even
  // when only one neighbor has an exposed top or bottom.
  ctx.save();
  ctx.clip();
  if (!opts.connectTop) {
    const light = ctx.createRadialGradient(50, 0, 1, 50, 0, 50);
    light.addColorStop(0, p.light);
    light.addColorStop(1, p.light + '00');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 100, 50);
  }
  if (!opts.connectBottom) {
    const shade = ctx.createRadialGradient(50, 100, 1, 50, 100, 50);
    shade.addColorStop(0, p.dark);
    shade.addColorStop(1, p.dark + '00');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 50, 100, 50);
  }
  ctx.restore();
  drawRoundedRect(ctx, left + 3.6, top + 3, w - 7.2, h - 11, 15.5);
  stroke(ctx, '#FFFFFF57', 2.6);
  const core = ctx.createRadialGradient(50, 49, 2, 50, 49, 45);
  core.addColorStop(0, '#FFFBE98C');
  core.addColorStop(1, '#FFFFFF00');
  disc(ctx, 50, 49, 45, core);
  if (!opts.connectTop && !opts.connectLeft) {
    shape(ctx, 'M11 26 Q11 11 26 11 L37 11', null, '#FFFFFFEB', 6.3);
    disc(ctx, 46, 11, 2.7, white);
  }
  if (!opts.connectBottom) {
    shape(ctx, 'M8 79 Q50 90 92 79 C83 95 17 95 8 79Z', '#FFFFFF43');
    if (!opts.connectRight) shape(ctx, 'M76 87 Q87 87 88 78', null, '#FFFFFF8C', 3.8);
  }
  if (opts.showRune !== false) {
    if (opts.berryCount === 1) drawAlchemyRune(ctx, colorKey, 50, 49, 61);
    else berryQuad(ctx, colorKey);
  }
  ctx.restore();
}

/** The NEXT strip uses the actual cell offsets, including gaps and nonzero anchors. */
export function drawPolyominoPreview(
  ctx: Ctx, x: number, y: number, w: number, h: number, color: ThemeColorKey,
  cells: ReadonlyArray<{ dr: number; dc: number }>,
  opts?: { hasKey?: boolean; iceCount?: number; axisLock?: 'horizontal' | 'vertical' | null; showCount?: boolean },
): void {
  if (!cells.length || w <= 0 || h <= 0) return;
  let top = Infinity, left = Infinity, bottom = -Infinity, right = -Infinity;
  for (const cell of cells) {
    top = Math.min(top, cell.dr);
    bottom = Math.max(bottom, cell.dr);
    left = Math.min(left, cell.dc);
    right = Math.max(right, cell.dc);
  }
  const cols = right - left + 1, rows = bottom - top + 1;
  const frost = (opts?.iceCount ?? 0) > 0;
  const badges = Number(!!opts?.hasKey) + Number(frost) + Number(!!opts?.axisLock);
  const pad = Math.min(w, h) * 0.065;
  const r = Math.min(6.5, h * 0.235, w * 0.16);
  const br = badges ? Math.min(r, w * 0.12, h / (2.2 * badges)) : 0;
  const badgeWidth = Math.max(pad, br * 2.1);
  const countWidth = opts?.showCount ? r * 2.6 : pad;
  const available = w - badgeWidth - countWidth;
  const step = Math.min(available / cols, (h - pad * 2) / rows);
  const x0 = x + badgeWidth + (available - cols * step) / 2, y0 = y + (h - rows * step) / 2;
  const p = ALCHEMY_PALETTE[color];
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const jelly = ramp(ctx, 0, 0, 0, step, p.light, p.main, p.dark);
  for (const cell of cells) {
    ctx.save();
    ctx.translate(x0 + (cell.dc - left) * step, y0 + (cell.dr - top) * step);
    panel(ctx, 0.06 * step, 0.06 * step, step * 0.88, step * 0.88, step * 0.22,
      jelly, p.deep, Math.min(1.4, step * 0.12));
    panel(ctx, step * 0.17, step * 0.16, step * 0.45, step * 0.13, step * 0.07, '#FFFFFFD9');
    ctx.restore();
  }
  if (badges) {
    ctx.translate(x + br * 1.06, y + br * 1.06);
    ctx.scale(br, br);
    if (opts?.hasKey) {
      drawKeyBadge(ctx, 0, 0, 1);
      ctx.translate(0, 2.1);
    }
    if (frost) {
      disc(ctx, 0, 0, 0.93, '#68DAFF', '#166695', 0.14);
      shape(ctx, 'M0 -.69V.69M-.6 -.35L.6 .35M-.6 .35L.6 -.35', null, white, 0.22);
      ctx.translate(0, 2.1);
    }
    if (opts?.axisLock) {
      if (opts.axisLock === 'vertical') ctx.rotate(Math.PI / 2);
      disc(ctx, 0, 0, 0.93, inkSoft, ink, 0.14);
      shape(ctx, 'M-.64 0H.64M-.32 -.32L-.64 0L-.32 .32M.32 -.32L.64 0L.32 .32', null, white, 0.23);
    }
  }
  ctx.restore();
  if (opts?.showCount) {
    drawAlchemyLabel(ctx, String(cells.length * SHOTS_PER_CELL), x + w - 1.28 * r, y + h - r, 1.46 * r, white, ink, 2.27 * r);
  }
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
  stroke(ctx, ink, 5.2);
  stroke(ctx, '#FFFDED', 1.9);
  ctx.restore();
}

export function drawIceOverlay(ctx: Ctx, x: number, y: number, size: number, iceCount: number): void {
  if (iceCount <= 0 || size <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = ctx.lineJoin = 'round';
  panel(ctx, 3, 3, 94, 94, 17,
    ramp(ctx, 8, 0, 92, 100, '#E3FDFFAB', '#A0EFFF49', '#86DEFF8C'), '#358EC2', 4);
  panel(ctx, 7, 7, 86, 86, 13, '#00000000', '#E2FFFFED', 3.6);
  ctx.save();
  ctx.clip();
  shape(ctx, 'M0 6H62L22 17L7 55Z M102 1V64L84 24L64 5Z M4 97V56L19 83L44 96Z', '#D9FBFFDD');
  shape(ctx, 'M7 86L19 71L15 60L27 48M19 71L32 68M89 11L74 22L78 31L72 37', null, '#F5FFFFDF', 2.6);
  shape(ctx, 'M13 41L43 11H54L11 54Z', '#FFFFFF42');
  sparkle(ctx, 82, 17, 12);
  sparkle(ctx, 16, 78, 8);
  ctx.restore();
  disc(ctx, 81, 81, 16.5, '#146298', '#E9FFFF', 3.4);
  drawAlchemyLabel(ctx, String(iceCount), 81, 81, 20, white, '#084872');
  ctx.restore();
}

export function drawAxisLock(ctx: Ctx, cx: number, cy: number, cell: number, vertical: boolean): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (vertical) ctx.rotate(Math.PI / 2);
  ctx.scale(cell / 100, cell / 100);
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    // Keep the broad ends clear of the ammo and frost counters in opposite corners.
    const offset = vertical ? side * 5 : 0;
    ctx.beginPath();
    ctx.moveTo(47 * side, offset);
    ctx.lineTo(29 * side, offset - 13);
    ctx.lineTo(32 * side, offset);
    ctx.lineTo(29 * side, offset + 13);
    ctx.closePath();
    fill(ctx, '#FFF5DA', ink, 3);
  }
  ctx.restore();
}

export function drawKeyBadge(ctx: Ctx, cx: number, cy: number, radius: number): void {
  if (radius <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(radius / 50, radius / 50);
  ctx.lineCap = ctx.lineJoin = 'round';
  disc(ctx, 0, 1, 47, ramp(ctx, 0, -45, 0, 47, '#FFFCD1', '#FFE374', '#F39D29'), ink, 6);
  disc(ctx, 0, 0, 39, '#FFF7CB', '#E59D34', 3);
  ctx.rotate(Math.PI / 4);
  ctx.beginPath();
  ctx.arc(0, -16, 13, 0, TAU);
  ctx.moveTo(0, -3);
  ctx.lineTo(0, 29);
  ctx.lineTo(13, 29);
  ctx.moveTo(0, 15);
  ctx.lineTo(10, 15);
  stroke(ctx, ink, 16);
  stroke(ctx, '#FFA51C', 8.5);
  shape(ctx, 'M-9 -18 Q-6 -28 4 -26 M-1 1 V26', null, '#FFF899', 3.5);
  ctx.restore();
}

export function drawPadlockBadge(ctx: Ctx, cx: number, cy: number, radius: number): void {
  if (radius <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(radius / 50, radius / 50);
  shape(ctx, 'M-23 0 V-17 C-23 -50 23 -50 23 -17 V0', null, ink, 19);
  shape(ctx, 'M-23 0 V-17 C-23 -50 23 -50 23 -17 V0', null,
    ramp(ctx, -23, -29, 23, 0, '#FFF9D9', '#FFC04A', '#E29034'), 10);
  panel(ctx, -42, -10, 84, 56, 15,
    ramp(ctx, 0, -10, 0, 46, '#FFF0A6', '#FFB73C', '#D97727'), ink, 6);
  panel(ctx, -32, -3, 30, 6, 3, '#FFFEDA');
  disc(ctx, 0, 14, 10, ink);
  panel(ctx, -6, 14, 12, 20, 4, ink);
  ctx.restore();
}

/** The outside of the tray follows the supplied rectangle. Keep its center clear. */
export function drawBrassFrame(ctx: Ctx, x: number, y: number, w: number, h: number, thickness: number): void {
  const t = Math.min(thickness, w / 6, h / 6);
  if (t <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = ctx.lineJoin = 'round';
  const rim = (inset: number, width: number, paint: Paint, dy = 0) => {
    const d = inset * t;
    drawRoundedRect(ctx, d, d + dy * t, w - d * 2, h - d * 2, 1.84 * t - d);
    stroke(ctx, paint, t * width);
  };
  rim(0.5, 1.06, '#9147263D', 0.42);
  rim(0.5, 0.98, bark, 0.2);
  rim(0.5, 0.8, ramp(ctx, 0, 0, 0, h, honey, caramel), 0.21);
  rim(0.5, 1, bark);
  rim(0.5, 0.78, ramp(ctx, 0, 0, 0, h, '#FFF1C7', maple, honey));
  rim(0.77, 0.22, '#BE764461');
  rim(0.69, 0.08, '#FFF9DEB5');
  rim(0.21, 0.12, '#FFFBE4D9');

  // Small, interrupted grain lines follow the rails of the carved wood.
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(side === 1 || side === 2 ? w : 0, side >= 2 ? h : 0);
    ctx.rotate(side * Math.PI / 2);
    const span = (side % 2 ? h : w) / t - 4;
    ctx.translate(2 * t, 0);
    ctx.scale(t, t);
    for (let dx = 0; dx + 1.7 < span; dx += 5.4) {
      const length = Math.min(span - dx, 4.6);
      ctx.beginPath();
      ctx.moveTo(dx, 0.49);
      ctx.bezierCurveTo(dx + length * 0.34, 0.31, dx + length * 0.38, 0.67, dx + length, 0.44);
      ctx.moveTo(dx + length * 0.32, 0.38);
      ctx.quadraticCurveTo(dx + length * 0.49, 0.32, dx + length * 0.77, 0.43);
      stroke(ctx, '#AC633740', 0.052);
    }
    ctx.restore();
  }
  ctx.restore();
}

const px = (p: PipePoint) => 'x' in p ? p.x : p[0];
const py = (p: PipePoint) => 'y' in p ? p.y : p[1];

// Use the same rounded centerline for length, liquid meniscus and badge placement.
// Truncate the last segment precisely, including when the head is inside a bend.
function pipePath(points: readonly PipePoint[], radius: number, limit = Infinity,
                  fizz?: { width: number; time: number; rings: Path2D; foam: Path2D }) {
  const maxBubbles = 160;
  const phase = fizz ? fizz.time * 3 : 0;
  const spacing = fizz ? Math.max(fizz.width * 0.52, limit / maxBubbles) : 0;
  const first = Math.ceil(-phase);
  let emitted = 0;
  const path = new Path2D();
  let x = px(points[0]);
  let y = py(points[0]);
  let length = 0;
  path.moveTo(x, y);
  function to(tx: number, ty: number): void {
    const distance = Math.hypot(tx - x, ty - y);
    if (!distance || length >= limit) return;
    const step = Math.min(limit - length, distance);
    const dx = (tx - x) / distance, dy = (ty - y) / distance;
    if (fizz) {
      // Advance along arc length, offsetting across the local tube normal.
      // Each bubble keeps its own size and lane as it rounds a corner.
      const { width, time, rings, foam } = fizz;
      const end = (length + step) / spacing - phase;
      for (; emitted < maxBubbles && first + emitted <= end; emitted++) {
        const index = first + emitted;
        const offset = (phase + index) * spacing - length;
        const side = Math.sin(index * 4.13 + time * 2) * width * 0.21;
        const r = width * (0.067 + 0.026 * Math.sin(index * 1.46));
        if (length + offset < r || length + offset + r > limit) continue;
        const cx = x + dx * offset - dy * side;
        const cy = y + dy * offset + dx * side;
        const bubbles = index % 3 ? foam : rings;
        bubbles.moveTo(cx + r, cy);
        bubbles.arc(cx, cy, r, 0, TAU);
      }
    }
    x += dx * step;
    y += dy * step;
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
  panel(ctx, -4.5, -12.7, 10, 25.4, 4.1,
    ramp(ctx, 0, -13, 0, 13, '#FFF1B9', maple, caramel), bark, 1.5);
  panel(ctx, -2.4, -10.5, 2, 12.6, 1, '#FFFBE6DE');
  ctx.restore();
}

function fullBadge(ctx: Ctx, x: number, y: number, width: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.095);
  const scale = Math.max(0.72, Math.min(1.35, width / 19));
  ctx.scale(scale, scale);
  panel(ctx, -29, -13, 58, 27, 9, '#D87B27', ink, 2);
  panel(ctx, -28, -12, 56, 23.5, 8, ramp(ctx, 0, -12, 0, 11, '#FFF3A0', '#FFD350', '#FFB042'));
  panel(ctx, -23, -10, 20, 2, 1, '#FFFFDF');
  drawAlchemyLabel(ctx, '100%', 0, -0.4, 14.8, white, ink);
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
  stripe(tube.path, '#31516EBD', 1.12);
  stripe(tube.path, '#DBF5FEAF', 0.96);
  stripe(tube.path, '#8BB3CE77', 0.76);
  stripe(tube.path, '#F4FCFFB8', 0.56);
  if (ratio > 0) {
    const rings = new Path2D(), foam = new Path2D();
    const liquid = pipePath(points, bend, tube.length * ratio, { width, time: pulseTime, rings, foam });
    ctx.save();
    ctx.globalAlpha *= isLocked ? 0.4 : 0.93;
    stripe(liquid.path, p.dark, 0.81);
    stripe(liquid.path, p.main, 0.69);
    stripe(liquid.path, p.light + '91', 0.4);
    stripe(rings, '#FFFCF3E8', 0.045);
    ctx.fillStyle = '#FFFFFFD9';
    ctx.fill(foam);
    if (ratio < 1) {
      disc(ctx, liquid.x, liquid.y, width * 0.35, p.light, p.dark, width * 0.04);
      disc(ctx, liquid.x - width * 0.12, liquid.y - width * 0.12, width * 0.09, white);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(-0.24 * width, -0.24 * width);
  stripe(tube.path, '#FFFFFFC7', 0.105);
  ctx.translate(0.55 * width, 0.55 * width);
  stripe(tube.path, '#FFFFFF96', 0.05);
  ctx.restore();

  const last = points.length - 1;
  collar(ctx, points[0], points[1], width);
  collar(ctx, points[last], points[last - 1], width);
  if (isLocked || (showFullBadge && ratio === 1)) {
    const mid = pipePath(points, bend, tube.length / 2);
    if (isLocked) drawPadlockBadge(ctx, mid.x, mid.y, Math.max(10, width * 0.85));
    else fullBadge(ctx, mid.x, mid.y, width);
  }
  ctx.restore();
}

function saucer(ctx: Ctx, p: AlchemyPalette): void {
  ctx.save();
  // The outer rim, including its stroke, spans 52 units on all six bases.
  ctx.scale(52 / 64, 1);
  oval(ctx, 0, 16, 32, 13.3, '#93471738');
  oval(ctx, 0, 13, 31.2, 14.8, ramp(ctx, -30, 13, 30, 13, p.dark, p.main, p.dark), ink, 1.6);
  oval(ctx, 0, 9.6, 31.2, 14.2, ramp(ctx, 0, -4, 0, 24, p.main, p.light, p.main), p.deep, 1.3);
  oval(ctx, 0, 8.8, 26.6, 11.4, ramp(ctx, 0, 5, 0, 21, p.deep, p.dark), p.dark);
  shape(ctx, 'M-28 12 Q-24 19 -10 20.8 M-6 21.3 L-3 21.5', null, '#FFFFFFAB', 1.5);
  ctx.restore();
}

// The mouth of the spout is always at (0, 0) in this local frame. Breathing,
// cheek squash and the crowded-rail wobble must never move the aiming pivot.
function spout(ctx: Ctx, p: AlchemyPalette, charge: number, time: number): void {
  shape(ctx, 'M-10 1 Q-8 13 -14 26 L14 26 Q8 13 10 1Z',
    ramp(ctx, -12, 0, 12, 0, p.light, p.light + 'B8', p.dark), ink, 1.45);
  if (charge > 0) {
    const level = 23 * (1 - charge);
    ctx.save();
    drawRoundedRect(ctx, -9, level, 18, 24 - level, 2);
    ctx.clip();
    ctx.fillStyle = ramp(ctx, -9, 0, 9, 0, p.light, p.main, p.dark);
    ctx.fillRect(-9, level, 18, 24);
    oval(ctx, 0, level + 1.5, 9, 1.5, '#FFFFFF91');
    for (let i = 0; i < 5; i++) {
      disc(ctx, 4.6 * Math.sin(i * 7.9), 22 - (i * 4.8 + time * 14) % 22, 0.74, '#FFFFFFC4');
    }
    ctx.restore();
  }
  shape(ctx, 'M-6 4 Q-5 10 -7 17', null, '#FFFFFFB8', 2.2);
  if (p.rune === 'cocoa') {
    shape(ctx, 'M-10 3H10L9 12Q7 16 5 12V9Q3 7 1 11V15Q-1 19 -3 15V11Q-5 8 -7 12Q-9 13 -9 10Z',
      ramp(ctx, 0, 4, 0, 14, p.light, p.main, p.dark), p.deep, 1);
    shape(ctx, 'M-8 7Q0 9 8 7', null, '#FFD891', 1.55);
    disc(ctx, -1, 12, 1.1, '#FFEDCD');
  }
}

function spoutLip(ctx: Ctx, p: AlchemyPalette, flash: number): void {
  oval(ctx, 0, 1.6, 12.4, 5.2, p.dark, ink, 1.4);
  oval(ctx, 0, 0, 12.2, 4.9, ramp(ctx, 0, -5, 0, 5, p.light, p.main), ink, 1.15);
  oval(ctx, 0, 0, 8.1, 2.8, ramp(ctx, 0, -2, 0, 3, p.deep, p.dark), p.deep, 0.85);
  shape(ctx, 'M-10 0 Q-9 -3 -3 -3.4', null, '#FFFFFFE3', 1.2);
  if (flash > 0) {
    ctx.globalAlpha *= flash;
    oval(ctx, 0, -0.7, 7.6, 4.8, ramp(ctx, 0, -5, 0, 4, white, p.light, p.main));
    sparkle(ctx, -6, -4, 4.1);
    sparkle(ctx, 7, -7, 2.5);
  }
}

function eyes(ctx: Ctx, x: number, y: number, size: number): void {
  for (const side of [-1, 1]) {
    const cx = x * side;
    oval(ctx, cx, y, size, size * 1.19, '#38212B');
    oval(ctx, cx, y + size * 0.61, size * 0.68, size * 0.34, '#865047');
    disc(ctx, cx - size * 0.28, y - size * 0.46, size * 0.39, white);
    disc(ctx, cx + size * 0.38, y + size * 0.32, size * 0.16, '#FFF6CF');
  }
}

function blush(ctx: Ctx, x: number, y: number, puff: number, blushColor = '#FF8D98'): void {
  for (const side of [-1, 1]) {
    oval(ctx, x * side, y, 4.1 + puff, 2.55 + puff, blushColor, undefined, 1, side * -0.12);
    oval(ctx, x * side - 1.4, y - 0.85, 1.1, 0.52, '#FFF7E5AB');
  }
}

function ears(ctx: Ctx, key: 'red' | 'amber' | 'purple' | 'cocoa', aim: number): void {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    if (key === 'red') {
      shape(ctx, 'M6 -17 Q14 -28 20 -27 Q25 -26 21 -5Z',
        ramp(ctx, 11, -28, 18, -7, '#FFADAD', '#FF5465'), ink, 1.5);
      shape(ctx, 'M12 -18 Q18 -25 19 -23 Q21 -22 19 -13Z', '#FFB0BD', '#CC374F', 0.9);
    } else if (key === 'purple') {
      shape(ctx, 'M6 -16 Q11 -28 22 -33 Q25 -34 24 -20 L21 -5Z',
        ramp(ctx, 10, -28, 20, -10, '#B976FB', '#8541D3'), ink, 1.55);
      shape(ctx, 'M13 -26 Q18 -31 22 -32 Q24 -32 23 -22 L20 -25 L18 -23Z', '#4C1D95');
      shape(ctx, 'M10 -16 Q14 -23 20 -25 Q21 -20 19 -11Z', '#FFF0D4', '#713184', 1);
      shape(ctx, 'M14 -16 Q16 -21 19 -22 L17 -15Z', '#FFB49A');
    } else if (key === 'cocoa') {
      const p = ALCHEMY_PALETTE.cocoa;
      disc(ctx, 16.2, -16.6, 9, ramp(ctx, 15, -25, 17, -10, p.light, p.main), p.deep, 1.5);
      disc(ctx, 16.2, -16.6, 5.5, ramp(ctx, 16, -22, 16, -12, '#F6A15D', '#FFDF9B'), p.dark, 1.2);
      shape(ctx, 'M13 -23Q16 -24.5 18 -23.5', null, '#FFDFBD', 1.4);
    } else {
      // Fold the near ear away from the spout as it swings overhead.
      const fold = Math.max(0, Math.cos(aim) * side * 0.46 - Math.sin(aim) * 0.888) ** 10;
      ctx.translate(9, -13);
      ctx.rotate(fold * (0.42 - Math.cos(aim) * side) * 2);
      ctx.scale(1, 1 - Math.sqrt(fold) * 0.44);
      ctx.translate(-9, 13);
      oval(ctx, 12.4, -24.3, 6.65, 14.6, ramp(ctx, 10, -37, 14, -14, '#FFE893', '#FFB032'), ink, 1.5, 0.25);
      oval(ctx, 12.7, -25.1, 3.45, 10.3, '#FF99A8', '#DD6555', 0.72, 0.25);
      oval(ctx, 11.8, -30.7, 0.86, 2.4, '#FFE0CA', undefined, 1, 0.25);
    }
    ctx.restore();
  }
}

const COATS: Record<ThemeColorKey, [string, string, string]> = {
  red: ['#FFB6AF', '#FF727D', '#E63B54'],
  green: ['#D5F986', '#8ED947', '#459B43'],
  blue: ['#ADDFFF', '#599FF6', '#3064CE'],
  amber: ['#FFF3AC', '#FFCA52', '#F79023'],
  purple: ['#E7C8FF', '#A66AF0', '#7231C9'],
  cocoa: ['#D99B72', '#814932', '#482519'],
};

function critter(ctx: Ctx, key: ThemeColorKey, recoil: number, firing: boolean, aim: number): void {
  if (key !== 'green' && key !== 'blue') ears(ctx, key, aim);
  const coat = ctx.createRadialGradient(-8, -15, 1.4, -3, -7, 28);
  const [light, mid, shade] = COATS[key];
  coat.addColorStop(0, light);
  coat.addColorStop(0.68, mid);
  coat.addColorStop(1, shade);
  let head = 'M-24 1 C-24 -13 -14 -22 0 -22 C14 -22 24 -13 24 1 C24 23 -24 23 -24 1Z';
  if (key === 'green') head = 'M-22 -9 C-26 -23 -16 -31 -6 -21 Q0 -22 6 -21 C16 -31 26 -23 22 -9 C34 26 -34 26 -22 -9Z';
  if (key === 'purple') head = 'M-21 -5 C-19 -28 19 -28 21 -5 L26 -7 Q26 -2 22 1 L27 2 Q23 8 17 9 Q0 24 -17 9 Q-23 8 -27 2 L-22 1 Q-26 -2 -26 -7Z';
  shape(ctx, head, coat, key === 'cocoa' ? ALCHEMY_PALETTE.cocoa.deep : ink, 1.55);
  shape(ctx, 'M-17 9 Q-4 19 12 12 Q-4 22 -17 9Z', '#FFFFFF31');

  switch (key) {
    case 'red':
      shape(ctx, 'M-1 -22 Q-6 -29 -3 -30 Q0 -31 2 -23 Q9 -25 10 -21 Q8 -19 4 -20 Q7 -14 3 -15 L0 -18 Q-4 -14 -6 -15 Q-8 -16 -5 -20 Q-11 -18 -10 -21 Q-8 -24 -1 -22Z',
        ramp(ctx, 0, -28, 0, -16, '#D7F567', '#61BD37'), '#3D5427', 1.3);
      for (const side of [-1, 1]) {
        oval(ctx, side * 12.2, -12, 0.78, 1.4, '#FFEDC8', undefined, 1, -0.4 * side);
        oval(ctx, side * 17.7, -8, 0.72, 1.3, '#FFE7C3', undefined, 1, -0.25 * side);
      }
      blush(ctx, 13, 1.6, recoil, '#F64465');
      if (firing) eyes(ctx, 8.7, -4.6, 3.05);
      else shape(ctx, 'M-13 -3 Q-9 -9 -5 -3 M5 -3 Q9 -9 13 -3', null, ink, 2.15);
      shape(ctx, 'M-6 1 Q-4 6 0 2 Q4 6 6 1 M0 2 V0 M-17 1 L-24 -1 M-17 4 L-23 6 M17 1 L24 -1 M17 4 L23 6', null, ink, 1.36);
      shape(ctx, 'M-2.6 -1.2 Q0 -3 2.6 -1.2 Q0 3 -2.6 -1.2Z', ink);
      break;
    case 'green':
      oval(ctx, 0, 9.6, 12.4, 6.15, ramp(ctx, 0, 3, 0, 16, '#F3F8A7', '#C9E269'));
      for (const side of [-1, 1]) {
        disc(ctx, 13.8 * side, -15.6, 6.9, '#FFFEEC', '#47752B', 1.1);
        disc(ctx, 2.3 * side, -7.7, 0.75, '#406227');
      }
      eyes(ctx, 13.5, -15.8, 4.15);
      blush(ctx, 15.5, -2.2, recoil);
      shape(ctx, 'M-10 -3 Q0 5.4 10 -3', null, ink, 1.65);
      break;
    case 'blue':
      shape(ctx, 'M-9 -18 Q-15 -29 -4 -23 Q-1 -32 4 -23 Q14 -30 8 -18 Q0 -21 -9 -18Z',
        ramp(ctx, 0, -27, 0, -17, '#80C5FF', '#3375DD'), '#223F80', 1.45);
      eyes(ctx, 10.5, -5.2, 3.15);
      blush(ctx, 15, 1.7, recoil);
      shape(ctx, 'M-10 3 Q0 15 10 3Z', '#FF8A22', ink, 1.3);
      shape(ctx, 'M-10 2 Q-5 0 -3 -2 Q0 -4 3 -2 Q5 0 10 2 Q12 6 0 5 Q-12 6 -10 2Z',
        ramp(ctx, 0, -3, 0, 5, '#FFF19B', '#FFB220'), ink, 1.25);
      shape(ctx, 'M-4 1 Q-2 -1 0 -1', null, '#FFFBE0', 1.1);
      break;
    case 'amber':
      eyes(ctx, 10, -5, 3.35);
      blush(ctx, 15, 2.6, recoil);
      oval(ctx, 0, 3.9, 8.9, 5.65, '#FFF3D4');
      shape(ctx, 'M-4 3 Q-2 7 0 3 Q2 7 4 3 M0 3 V1', null, ink, 1.25);
      shape(ctx, 'M-2.8 -.5 Q0 -2.4 2.8 -.5 Q2 2 0 2.4 Q-2 2 -2.8 -.5Z', '#FC8493', '#AC5050', 0.9);
      break;
    case 'purple':
      shape(ctx, 'M-24 2 L-19 2 L-22 -3 Q-12 -2 -6 2 Q0 -2 6 2 Q12 -2 22 -3 L19 2 L24 2 Q18 8 15 8 Q0 21 -15 8 Q-18 8 -24 2Z',
        ramp(ctx, 0, -2, 0, 15, '#FFFDF1', '#FFDEA9'));
      blush(ctx, 15.8, 2.2, recoil, '#FF98AB');
      eyes(ctx, 9.3, -5.4, 3.55);
      shape(ctx, 'M-5 5 Q-2.5 9 0 5 Q2.5 9 5 5 M0 5 V3', null, ink, 1.4);
      shape(ctx, 'M-3.5 1 C-4 -2 4 -2 3.5 1 Q0 7 -3.5 1Z', '#341735');
      oval(ctx, -1.1, 0.4, 1.18, 0.62, white);
      drawAlchemyRune(ctx, 'purple', 0, -17.5, 14);
      break;
    case 'cocoa':
      drawAlchemyRune(ctx, 'cocoa', 0, -19, 15);
      for (const side of [-1, 1]) oval(ctx, side * 10.3, -4.6, 4.4, 5.1, '#FFEACA');
      eyes(ctx, 10.3, -4.6, 3.65);
      blush(ctx, 15.7, 2.3, recoil, '#FF91A0');
      oval(ctx, 0, 4.7, 9.5, 7.2, ramp(ctx, 0, -3, 0, 12, '#FFF9DA', '#FFDAA0'));
      shape(ctx, 'M-4.7 5Q-2.8 8.6 0 5Q2.8 8.6 4.7 5 M0 5V2', null, ink, 1.5);
      shape(ctx, 'M-3.8 1C-4.2 -2.4 4.2 -2.4 3.8 1Q0 7 -3.8 1Z', ALCHEMY_PALETTE.cocoa.deep);
      oval(ctx, -1.1, 0.1, 1.3, 0.73, white);
      break;
  }
  if (key !== 'green') {
    oval(ctx, -14.6, -12.2, 2.7, 1.13, '#FFFFFF9C', undefined, 1, -0.73);
    disc(ctx, -18, -9, 0.92, '#FFFFFFA1');
  }
}

export function drawAlchemyCannon(ctx: Ctx, cx: number, cy: number, scale: number, angleRad: number,
                                  colorKey: ThemeColorKey, opts: CannonOptions = {}): void {
  if (scale <= 0) return;
  const p = ALCHEMY_PALETTE[colorKey];
  const charge = clamp01(opts.chargeProgress ?? (opts.state === 'charging' ? 0 : 1));
  const recoil = clamp01(opts.recoil ?? 0);
  const merge = clamp01(opts.mergePulse ?? 0);
  const bounce = merge * Math.cos((1 - merge) * TAU * 1.4);
  const time = opts.pulseTime ?? 0;
  const breath = Math.sin(time * 3.2);
  const crowded = opts.state === 'waiting' && opts.crowded;
  const wobble = crowded ? Math.sin(time * 7.6) : 0;
  const reach = 40 - 6 * recoil;
  const firing = opts.state === 'firing';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (merge > 0) {
    ctx.save();
    ctx.globalAlpha *= merge;
    const radius = 31 + 14 * (1 - merge);
    const halo = ctx.createRadialGradient(0, -3, 14, 0, -3, radius + 6);
    halo.addColorStop(0, p.glow);
    halo.addColorStop(0.7, '#FFF2A4');
    halo.addColorStop(1, '#FFBE3800');
    disc(ctx, 0, -3, radius + 6, halo);
    disc(ctx, 0, -3, radius, '#00000000', '#FFB329', 4);
    stroke(ctx, '#FFFDEA', 2.2);
    sparkle(ctx, -radius * 0.9, -radius * 0.44 - 3, 8);
    sparkle(ctx, radius * 0.96, radius * 0.28 - 3, 6);
    ctx.restore();
  }
  saucer(ctx, p);
  ctx.save();
  ctx.rotate(angleRad + Math.PI / 2);
  ctx.translate(0, -reach);
  spout(ctx, p, charge, time);
  ctx.restore();

  // Anchor the squash at the saucer. The ears follow the face but the rim
  // stays above them, even when the bunny aims straight up.
  ctx.save();
  ctx.translate(0, 16);
  ctx.rotate(wobble * 0.065);
  ctx.scale(1 + 0.14 * recoil - 0.014 * breath + 0.12 * bounce,
    1 - 0.18 * recoil + 0.031 * breath + 0.16 * bounce);
  ctx.translate(0, -16);
  critter(ctx, colorKey, recoil, firing, angleRad);
  ctx.restore();
  ctx.save();
  ctx.rotate(angleRad + Math.PI / 2);
  ctx.translate(0, -reach);
  spoutLip(ctx, p, firing ? recoil : 0);
  ctx.restore();
  if (opts.state === 'waiting') {
    ctx.save();
    ctx.translate(Math.cos(angleRad) > 0 ? -24 : 24, -17 - 2 * wobble);
    shape(ctx, 'M0 -7 C-1 -4 -5 0 -4 3 C-3 8 4 7 4 2 Q4 -1 0 -7Z',
      ramp(ctx, 0, -6, 0, 6, '#DDFBFF', '#40B6FF'), '#265D9C', 1.1);
    oval(ctx, -1.5, 1.9, 0.85, 1.7, white);
    ctx.restore();
  }
  if (opts.ammo !== undefined) numberBadge(ctx, 19.6, 15.8, 9.5, opts.ammo);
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

  // Keep the three face seams on the renderer's projection grid. The bright
  // bevel catches the light only on exposed pieces of the toy.
  const cube = 'M-48 -22 L0 -47 L48 -22 V21 Q48 25 43 28 L4 48 Q0 50 -4 48 L-43 28 Q-48 25 -48 21Z';
  const top = 'M-46 -27 L-4 -48 Q0 -50 4 -48 L46 -27 Q50 -24 46 -21 L4 1 Q0 3 -4 1 L-46 -21 Q-50 -24 -46 -27Z';
  shape(ctx, cube, lit ? ramp(ctx, -34, -16, -28, 44, p.light, p.main, p.main) : p.dark);
  shape(ctx, 'M0 0 L48 -24 V21 Q48 25 43 28 L4 48 L0 49Z',
    lit ? ramp(ctx, 0, 0, 28, 42, p.main, p.dark) : ramp(ctx, 0, 0, 44, 36, p.dark, p.deep));
  shape(ctx, cube, null, p.deep, 3.6);
  shape(ctx, top, lit ? ramp(ctx, -30, -46, 29, -4, '#FFF7DC', p.light, p.main)
    : ramp(ctx, 0, -48, 0, 0, p.dark, p.main), p.deep, 3);
  if (lit) {
    shape(ctx, 'M-44 -16 L-15 -1 L-41 21Z M4 6 L42 -14 L8 28Z', '#FFFFFF2F');
    shape(ctx, 'M-45 -21 L0 2 L45 -21 M0 2 V45', null, '#FFFCE691', 3.4);
    shape(ctx, 'M-35 -26 L-4 -42 Q0 -44 5 -42 L10 -39', null, '#FFFDF1E0', 4.3);
    shape(ctx, 'M-43 10 V-9', null, '#FFFFFF83', 3.4);
    sparkle(ctx, -27, -29, 10);
    disc(ctx, -12, -29, 2.1, white);
  } else {
    shape(ctx, 'M-46 -21 L0 2 L46 -21 M0 2 V46', null, p.deep, 4.8);
    shape(ctx, cube, '#56312934');
  }
  if (opts.cracked) {
    fracture(ctx, -44, -6, 0.49, 48);
    fracture(ctx, 0, 18, -0.57, 46);
    fracture(ctx, 0, 18, 1.21, 23);
  }
  ctx.restore();
}

const rulePieces = [
  [{ dr: 0, dc: 0 }, { dr: 0, dc: 1 }],
  [{ dr: 0, dc: 0 }, { dr: 1, dc: 0 }, { dr: 1, dc: 1 }],
  [{ dr: 0, dc: 0 }, { dr: 0, dc: 1 }, { dr: 0, dc: 2 }, { dr: 1, dc: 1 }],
];

function ruleArrow(ctx: Ctx, x: number, y: number, down = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (down) ctx.rotate(Math.PI / 2);
  shape(ctx, 'M-10 -3H0V-7L10 0L0 7V3H-10Z', '#FFD744', '#AD531E', 1.7);
  shape(ctx, 'M-8 -1H2', null, '#FFFFDB', 1.5);
  ctx.restore();
}

function ruleSpecials(ctx: Ctx): void {
  drawCrystalTile(ctx, 0, -28, 25, 'blue');
  drawIceOverlay(ctx, 0, -28, 25, 2);
  drawKeyBadge(ctx, 34, -21, 10);
  drawPadlockBadge(ctx, 44, -11, 10);
  drawCrystalTile(ctx, 54, -27, 23, 'green', { showRune: false });
  drawAxisLock(ctx, 65.5, -15.5, 23, false);
  shape(ctx, 'M61 -15.5H70', null, white, 2);
  // Match the blue undo, orange melt and violet hint buttons on the shelf.
  disc(ctx, 12, 15, 11.6, '#139DE0', '#19588C', 1.4);
  shape(ctx, 'M10 8L4 13L10 18V15H14Q19 15 17 21Q23 12 14 11H10Z', white, white, 1);
  disc(ctx, 39, 15, 11.6, '#FF9732', '#BC5114', 1.4);
  shape(ctx, 'M39 5C40 10 30 14 33 20C38 29 51 20 43 11L42 15Q42 8 39 5Z', '#FFEE70', '#CB4A1A', 1);
  shape(ctx, 'M39 15Q33 23 39 23Q45 23 39 15Z', white);
  disc(ctx, 66, 15, 11.6, '#A959EB', '#672C90', 1.4);
  shape(ctx, 'M63 18A6 6 0 1 1 69 18V20H63Z', '#FFEE73', ink, 1);
  shape(ctx, 'M64 22H68M58 13H57M74 13H75M66 6V5', null, white, 1.8);
  disc(ctx, 64, 11, 1.5, white);
}

/** Drop-in art for the rules modal's centered 156 × 106 illustration area. */
export function drawRulesCardIllustration(ctx: Ctx, i: number): void {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const berry = ALCHEMY_PALETTE.red;
  if (i === 0) {
    for (let j = 0; j < 3; j++) {
      drawCrystalTile(ctx, -74 + j * 28, -35, 28, 'red', { connectLeft: j > 0, connectRight: j < 2 });
    }
    ruleArrow(ctx, 23, -21);
    drawAlchemyCannon(ctx, 53, -14, 0.72, -Math.PI / 2, 'red');
    drawBlockAmmoPill(ctx, 59, -1, 45, 12);
    // The second load stacks in the same strawberry slot.
    drawAlchemyRune(ctx, 'red', -59, 25, 28);
    drawAlchemyLabel(ctx, '12+24', -13, 25, 15, ink);
    ruleArrow(ctx, 30, 25);
    panel(ctx, 42, 12, 36, 26, 9, ramp(ctx, 42, 12, 42, 38, '#FFF9B6', '#FFBE38'), berry.deep, 1.8);
    drawAlchemyLabel(ctx, '36+', 60, 25, 14, ink, undefined, 31);
  } else if (i === 1) {
    const aim = -Math.PI / 2, half = 52 * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.arc(0, 24, 49, aim - half, aim + half);
    ctx.closePath();
    fill(ctx, '#FFDC564D', '#ECB553', 1.5);
    ctx.beginPath();
    ctx.arc(0, 24, 49, aim - half, aim + half);
    stroke(ctx, '#DA751E', 7);
    stroke(ctx, '#FFE858', 4);
    for (const side of [-1, 1]) drawIsoVoxel(ctx, side * 56, -19, 25, 'blue', { exposed: false });
    // The two halves of a chocolate shell reveal a different color underneath.
    const chocolate = ALCHEMY_PALETTE.cocoa;
    drawIsoVoxel(ctx, 0, -36, 28, 'green');
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(10, -26);
      ctx.rotate(0.28);
      ctx.clip(pathFor('M1 -17L-3 -6L3 0L-2 7L1 17H20V-17Z'));
      drawIsoVoxel(ctx, 0, 0, 33, 'cocoa');
      shape(ctx, 'M1 -17L-3 -6L3 0L-2 7L1 17', null, '#FFE3A3', 3.5);
      ctx.restore();
    }
    shape(ctx, 'M0 -4V-22', null, chocolate.main, 7);
    shape(ctx, 'M0 -4V-22', null, '#FFDB89', 3);
    sparkle(ctx, 0, -22, 10);
    drawAlchemyCannon(ctx, 0, 24, 0.73, aim, 'cocoa', { state: 'firing', ammo: 24, mergePulse: 0.77 });
    drawAlchemyRune(ctx, 'cocoa', -59, 9, 21);
    drawAlchemyLabel(ctx, '+12', -57, 29, 14, white, chocolate.deep);
    ruleArrow(ctx, -33, 19);
    drawAlchemyLabel(ctx, '±52°', 49, 16, 15, ink);
  } else if (i === 2) {
    panel(ctx, -72, -39, 144, 30, 10, '#FFF9DE', bark, 1.8);
    drawAlchemyLabel(ctx, 'NEXT', -46, -24, 13, ink);
    drawPolyominoPreview(ctx, -20, -36, 29, 24, 'red', rulePieces[0]);
    drawPolyominoPreview(ctx, 11, -36, 26, 24, 'purple', rulePieces[1]);
    drawPolyominoPreview(ctx, 39, -36, 30, 24, 'green', rulePieces[2]);
    ruleArrow(ctx, -6, 2, true);
    panel(ctx, -66, 12, 123, 31, 8, maple, bark, 1.6);
    drawCrystalTile(ctx, -62, 16, 23, 'amber');
    drawCrystalTile(ctx, 30, 16, 23, 'blue');
    panel(ctx, -32, 13, 52, 29, 7, '#FFF7A0', '#FFA512', 2);
    drawCrystalTile(ctx, -29, 16, 23, 'red', { connectRight: true });
    drawCrystalTile(ctx, -6, 16, 23, 'red', { connectLeft: true });
    shape(ctx, 'M-34 0L-31 7M-45 6L-39 10M22 0L19 7M33 6L27 10', null, '#F59414', 3.2);
    sparkle(ctx, -31, 15, 8);
    sparkle(ctx, 19, 16, 10);
  } else if (i === 3) {
    oval(ctx, -40, 17, 35, 13, caramel, bark, 1.5);
    oval(ctx, -40, 12, 35, 13, maple, bark, 1.5);
    drawIsoVoxel(ctx, -40, -30, 23, 'purple');
    for (const side of [-1, 1]) {
      drawIsoVoxel(ctx, -40 + side * 12, -18, 24, side < 0 ? 'green' : 'blue');
      drawIsoVoxel(ctx, -40 + side * 12, -1, 24, 'amber');
    }
    drawIsoVoxel(ctx, -40, -10, 24, 'red');
    drawIsoVoxel(ctx, -40, 7, 24, 'cocoa');
    const turn = 'M-72 12Q-40 33 -8 12';
    shape(ctx, turn, null, '#AC5022', 6);
    shape(ctx, turn, null, '#FFE250', 3.3);
    shape(ctx, 'M-64 11L-77 8L-72 21Z M-16 11L-3 8L-8 21Z', '#FFE250', '#AC5022', 1.5);
    drawAlchemyLabel(ctx, '360°', -40, 37, 13, ink);
    ctx.translate(-1, 0);
    ruleSpecials(ctx);
  }
  ctx.restore();
}
