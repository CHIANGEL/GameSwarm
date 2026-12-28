/**
 * Canvas artwork in caller coordinates. Time is accumulated game time in seconds,
 * angles are radians. Frame/plaque and tile coordinates are their OUTER bounds.
 * Pass the cell size to drawExcludeMark, the desired sprite diameter to drawPiglet
 * and drawPinwheel, and a multiplier to drawWheatGrain (1 = a 28px ear).
 */
export const INK = '#4A2C1D';
export const CREAM = '#FFF5E1';
export const WOOD_LIGHT = '#E8BE82';
export const WOOD_MID = '#C99252';
export const WOOD_DARK = '#8C582B';
export const GOLD_BRIGHT = '#FFD84D';
export const GOLD_DEEP = '#E59A1A';
export const CORAL_CONFLICT = '#EF5350';

export const REGION_PALETTES = [
  { base: '#F7CB54', light: '#FFE17D', shadow: '#D9A128', motif: 'wheat' },
  { base: '#F27E7E', light: '#FFA4A4', shadow: '#D15858', motif: 'clover' },
  { base: '#8FD05E', light: '#B4E886', shadow: '#68A83B', motif: 'meadow' },
  { base: '#6CC4E6', light: '#9EE0F7', shadow: '#479BC0', motif: 'pond' },
  { base: '#BC8FE6', light: '#D7B6F5', shadow: '#9567C2', motif: 'orchard' },
  { base: '#F49642', light: '#FFB873', shadow: '#CE6E1E', motif: 'pumpkin' },
  { base: '#5EC6A8', light: '#8DE0C7', shadow: '#3D9E82', motif: 'mint' },
  { base: '#F5B183', light: '#FFD1B0', shadow: '#D18758', motif: 'apricot' },
  { base: '#82A3EA', light: '#B0C7F7', shadow: '#5A7CC7', motif: 'flax' },
] as const;

export type ButtonIconKind = 'undo' | 'autox' | 'hint' | 'audio_on' | 'audio_off'
  | 'haptics_on' | 'haptics_off' | 'restart' | 'pig' | 'mark' | 'cycle'
  | 'levels' | 'daily' | 'next' | 'close' | 'help';

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
type Palette = typeof REGION_PALETTES[number];
const TAU = 2 * Math.PI;
const clamp = (n: number) => Math.max(0, Math.min(n, 1));

// Only literal paths are cached. Animated positions, sizes and rotations are
// transforms, so the cache stays bounded and the browser tessellates at the real DPR.
const paths: Record<string, Path2D> = Object.create(null);
function local(c: Ctx, x: number, y: number, k = 1) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
}

function paint(c: Ctx, fill?: Paint | null, stroke?: Paint, width = 1, path?: Path2D) {
  if (fill) {
    c.fillStyle = fill;
    if (path) c.fill(path);
    else c.fill();
  }
  if (stroke && width > 0) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    if (path) c.stroke(path);
    else c.stroke();
  }
}

function shape(c: Ctx, d: string, fill?: Paint | null, stroke?: Paint, width = 1) {
  paint(c, fill, stroke, width, paths[d] ??= new Path2D(d));
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: Paint | null,
              stroke?: Paint, width = 1, rotation = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, TAU);
  paint(c, fill, stroke, width);
}

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number,
             fill: Paint | null, stroke?: Paint, width = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, r));
  paint(c, fill, stroke, width);
}

function line(c: Ctx, x1: number, y1: number, x2: number, y2: number, stroke: Paint, width: number) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  paint(c, null, stroke, width);
}

function stops(g: CanvasGradient, colors: string[]) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function vertical(c: Ctx, top: number, bottom: number, ...colors: string[]) {
  return stops(c.createLinearGradient(0, top, 0, bottom), colors);
}

function radial(c: Ctx, x: number, y: number, r: number, ...colors: string[]) {
  return stops(c.createRadialGradient(x, y, 0, x, y, r), colors);
}

function glow(c: Ctx, x: number, y: number, r: number, intensity: number) {
  if (intensity <= 0) return;
  c.save();
  c.globalAlpha *= clamp(intensity);
  c.fillStyle = radial(c, x, y, r, '#FFFDE3', '#FFE057AA', '#FFCD2800');
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}

function sparkle(c: Ctx, x: number, y: number, r: number, color = '#FFFECE') {
  local(c, x, y, r);
  shape(c, 'M0 -1 Q.1 -.09 .76 0 Q.1 .08 0 1 Q-.1 .08 -.76 0 Q-.1 -.09 0 -1Z', color);
  c.restore();
}

// Rounded sign-painter capitals for wood signs and tiny numeric badges. These
// also keep text legible in minimal headless browsers without installed fonts.
const LETTERS: Record<string, string> = {
  A: 'M0 10 L3.2 0 H4.2 L7.4 10 M1.4 6.6 H6',
  B: 'M0 10 V0 H4 Q7 0 7 2.5 T4 5 H0 H4 Q7.5 5 7.5 7.5 T4 10Z',
  C: 'M7 1.3 C4 -1.6 0 0 0 5 S4 11.6 7 8.7',
  D: 'M0 10 V0 H3 C9 0 9 10 3 10Z',
  E: 'M6.4 0 H0 V10 H6.4 M0 5 H5',
  F: 'M6.4 0 H0 V10 M0 5 H5',
  G: 'M7 1 C4 -1.5 0 .2 0 5 S4 11 7 9 V5.5 H4.5',
  H: 'M0 0 V10 M7 0 V10 M0 5 H7',
  I: 'M0 0 V10',
  J: 'M6 0 V7 C6 11 0 11 0 7.5',
  K: 'M0 0 V10 M7 0 L0 6.5 M3 4 L7 10',
  L: 'M0 0 V10 H6',
  M: 'M0 10 V0 L4.5 6 L9 0 V10',
  N: 'M0 10 V0 L7 10 V0',
  O: 'M3.7 0 C-1.3 0 -1.3 10 3.7 10 S8.7 0 3.7 0Z',
  P: 'M0 10 V0 H4 C8 0 8 6 4 6 H0',
  Q: 'M3.7 0 C-1.3 0 -1.3 10 3.7 10 S8.7 0 3.7 0Z M5 7.5 L8 10.5',
  R: 'M0 10 V0 H4 C8 0 8 5.6 4 5.6 H0 M3.8 5.6 L7.2 10',
  S: 'M6.7 1 C3.6 -1 -.8 .3 .3 3.3 C1.1 5.7 7.7 4.1 7 7.8 C6.5 10.8 2.3 10.5 0 9',
  T: 'M0 0 H7.4 M3.7 0 V10',
  U: 'M0 0 V6.6 C0 11.2 7 11.2 7 6.6 V0',
  V: 'M0 0 L3.5 10 L7 0',
  W: 'M0 0 L2.3 10 L5.2 3 L8 10 L10.5 0',
  X: 'M0 0 L7 10 M7 0 L0 10',
  Y: 'M0 0 L3.6 5.3 L7.2 0 M3.6 5.3 V10',
  Z: 'M0 0 H7 L0 10 H7',
  0: 'M3.5 0 C-1.2 0 -1.2 10 3.5 10 S8.2 0 3.5 0Z',
  1: 'M0 2.2 L3 0 V10',
  2: 'M0 2 C1 -1.2 7 -.7 6.7 2.7 Q6.6 4.4 4.1 6.1 L0 9.5 V10 H7',
  3: 'M0 1.2 C1 -1 7 -.4 6.6 2.6 Q6.4 5 3.1 5 C8 4.5 8.3 10 3.5 10 Q1 10 0 8.8',
  4: 'M5.5 10 V0 H4.6 L0 6.5 V7 H7.6',
  5: 'M6.6 0 H.6 L0 4.8 C3.6 2.6 7.8 4.6 6.7 8 Q5.1 11.4 0 9',
  6: 'M5.8 .3 C.6 -1.5 -2.3 9.5 3.2 10 C8.3 10.5 8.2 3.6 3.5 4 Q1.3 4 .1 5.6',
  7: 'M0 0 H7 L2.5 10',
  8: 'M3.5 5 C-.6 5 -.7 0 3.5 0 S7.6 5 3.5 5 C-1.3 5 -1.3 10 3.5 10 S8.3 5 3.5 5Z',
  9: 'M1.2 9.7 C6.4 11.5 9.3 .5 3.8 0 C-1.3 -.5 -1.2 6.4 3.5 6 Q5.7 6 6.9 4.4',
  '+': 'M0 5 H7.6 M3.8 1.2 V8.8', '-': 'M0 5 H5', '×': 'M0 2 L6 8 M6 2 L0 8',
  '/': 'M0 11 L5 -1', '=': 'M0 3 H7 M0 7 H7', '→': 'M0 5 H11 M7 1 L11 5 L7 9',
  '.': 'M0 9.9 V10', ':': 'M0 3 V3.1 M0 9 V9.1', '!': 'M0 0 V5.6 M0 10 V10.1',
  '?': 'M0 1.8 C1 -1.2 6 -1 6 2 Q6 4 3 5.4 V6 M3 10 V10.1',
  '·': 'M0 5 V5.1', ',': 'M1.4 9 L0 12',
  '(': 'M3 -1 Q-2.6 5 3 11', ')': 'M0 -1 Q5.6 5 0 11',
  '&': 'M8 10 L2 4 C-2 -1 7 -1.5 5 2.8 C4 5 -1 5.1 0 8 Q1 11 5 9 L8 5.5',
};
const WIDTHS: Record<string, number> = {
  ' ': 2, I: 0, M: 9, W: 10.5, 1: 3, J: 6, L: 6, '.': 0, ':': 0, '!': 0, '→': 11,
  '/': 5, '-': 5, '×': 6, '?': 6, '·': 0, ',': 1.4, '(': 3, ')': 3, '&': 8,
};

interface TextOptions {
  size?: number;
  fontSize?: number;
  weight?: number | string;
  fill?: Paint;
  stroke?: Paint;
  strokeWidth?: number;
  lineWidth?: number;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  maxWidth?: number;
}

export function drawOutlinedText(ctx: Ctx, text: string, x: number, y: number, opts: TextOptions = {}) {
  const size = opts.size ?? opts.fontSize ?? 20;
  if (!text || size <= 0) return;
  const width = opts.strokeWidth ?? opts.lineWidth ?? size * 0.16;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const align = opts.align ?? 'center';
  const base = opts.baseline ?? 'middle';
  const caps = text.toUpperCase();
  const step = (letter: string) => (WIDTHS[letter] ?? 7) + 5;
  const advance = caps.split('').reduce((w, letter) => w + step(letter), 0) - 2;
  const sy = size / 17;
  const sx = Math.min(sy, (opts.maxWidth ?? Infinity) / advance);
  const anchor = align === 'center' ? 0.5 : align === 'right' || align === 'end' ? 1 : 0;
  const baseline = base === 'middle' ? 5 : base === 'top' || base === 'hanging' ? -1.5 : 11.5;
  ctx.translate(x - anchor * advance * sx, y - baseline * sy);
  ctx.scale(sx, sy);
  const thickness = Number(opts.weight) < 700 ? 2.1 : 2.9;
  for (const outline of [true, false]) {
    if (outline && !width) continue;
    const color = outline ? opts.stroke ?? INK : opts.fill ?? '#FFF9EE';
    let cursor = 1.5;
    for (const letter of caps) {
      if (letter !== ' ') {
        ctx.save();
        ctx.translate(cursor, 0);
        shape(ctx, LETTERS[letter] ?? LETTERS['?'], null, color, thickness + (outline ? width / sy : 0));
        ctx.restore();
      }
      cursor += step(letter);
    }
  }
  ctx.restore();
}

// Rasterize stationary vector layers once at the actual backing resolution.
// Slots are a fixed set of art variants, never keyed by time or screen size.
const layers: Record<string, { canvas: HTMLCanvasElement; signature: string }> = Object.create(null);
function layer(c: Ctx, slot: string, x: number, y: number, w: number, h: number,
               draw: (pen: Ctx) => void, variant: number | string = 0) {
  const doc = c.canvas.ownerDocument;
  const m = c.getTransform();
  const ratio = m.a;
  const width = Math.ceil(w * ratio);
  const height = Math.ceil(h * ratio);
  const large = slot === 'table' || slot === 'frame' || slot === 'panel';
  const direct = () => {
    local(c, x, y);
    draw(c);
    c.restore();
  };
  // Keep transformed sprites vector-sharp. Avoid large backing stores on 4K displays.
  if (!doc || m.b || m.c || m.d !== ratio || width <= 0 || height <= 0 || width * height > (large ? 4194304 : 131072)) {
    direct();
    return;
  }
  const signature = [w, h, ratio, variant].map(v => typeof v === 'number' ? v.toFixed(4) : v).join('/');
  if (layers[slot]?.signature !== signature) {
    const canvas = layers[slot]?.canvas ?? doc.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext('2d');
    if (!pen) {
      direct();
      return;
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.lineJoin = pen.lineCap = 'round';
    draw(pen);
    layers[slot] = { canvas, signature };
  }
  // An integer device-pixel origin avoids resampling thin fence and tile edges.
  c.save();
  c.resetTransform();
  c.drawImage(layers[slot].canvas, Math.round(m.e + x * ratio), Math.round(m.f + y * ratio));
  c.restore();
}

// Woodwork. The grain is fixed to the planks. Only the dust motes drift in the sunlight.
function grain(c: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  c.save();
  c.translate(x, y);
  c.scale(w / 100, h / 100);
  for (let i = 0; i < 7; i++) {
    const start = 7 + 13 * i;
    const k = Math.cos(seed * 4.1 + i) * 11;
    const knot = 33 + 23 * Math.sin(i * 38 + seed * 3);
    c.beginPath();
    c.moveTo(-1, start);
    c.bezierCurveTo(knot - 12, start - k, knot, start + k, knot + 17, start);
    c.quadraticCurveTo(knot + 29, start - k, 101, start + k * 0.3);
    c.bezierCurveTo(68, start - k * 0.2, knot + 20, start + k, knot, start + 2);
    c.quadraticCurveTo(4, start - k * 0.6, -1, start);
    paint(c, i % 3 === 1 ? '#FFF4D722' : '#87421410');
  }
  const px = 50 + 37 * Math.cos(seed * 2.7);
  const py = 54 + 21 * Math.sin(seed);
  oval(c, px, py, 5.9, 6.2, '#A95B2010');
  oval(c, px + 0.45, py - 0.8, 5.3, 5.1, '#FFEDD618');
  oval(c, px, py, 2.7, 2.4, '#71310D14');
  c.restore();
}

export function drawWoodTableBackground(c: Ctx, width: number, height: number, time: number) {
  layer(c, 'table', 0, 0, width, height, pen => tabletop(pen, width, height));
  c.save();
  c.globalAlpha *= 0.42;
  for (let i = 0; i < 10; i++) {
    const t = time * 0.58 + i * 7.7;
    const x = width * (0.05 + i * 0.032) + 9 * Math.sin(t);
    const y = height * (0.27 + 0.21 * Math.cos(i * 16)) + 15 * Math.cos(t);
    sparkle(c, x, y, 2.7 + 2.1 * Math.sin(t * 2));
  }
  c.restore();
}

function tabletop(c: Ctx, width: number, height: number) {
  const plank = height / 4.55;
  c.fillStyle = '#F4D7A8';
  c.fillRect(0, 0, width, height);
  for (let i = 0; i < 5; i++) {
    const y = (i - 0.14) * plank;
    c.fillStyle = vertical(c, y, y + plank, '#C370292E', '#FFF2CC55', '#FFDB9910', '#BC682028');
    c.fillRect(0, y, width, plank);
    grain(c, 0, y, width, plank, 7 + i);
    line(c, 0, y, width, y, '#9E542E77', plank * 0.027);
    line(c, 0, y + plank * 0.024, width, y + plank * 0.024, '#FFF3CCBF', plank * 0.022);
  }

  const sunX = width * 0.13;
  c.fillStyle = radial(c, sunX, 0, Math.max(width, height) * 0.78, '#FFF0ADAA', '#FFF4B855', '#FFEEA700');
  c.fillRect(0, 0, width, height);
  const beam = c.createLinearGradient(-width * 0.24 + sunX, 0, width * 0.25 + sunX, -width * 0.28);
  for (const [p, alpha] of [[0, '00'], [0.21, '00'], [0.29, '50'], [0.38, '0A'],
    [0.55, '00'], [0.58, '64'], [0.71, '70'], [0.73, '15'], [0.81, '00'], [0.9, '40'], [1, '00']] as const) {
    beam.addColorStop(p, '#FFFEE8' + alpha);
  }
  c.fillStyle = beam;
  c.fillRect(0, 0, width, height);
  c.translate(width / 2, height / 2);
  c.scale(width / 2, height / 2);
  c.fillStyle = radial(c, 0, 0, 1.45, '#863A0A00', '#863A0A00', '#A34F1438');
  c.fillRect(-1, -1, 2, 2);
}

function shadow(c: Ctx, x: number, y: number, w: number, h: number, r: number, depth: number) {
  c.save();
  c.shadowColor = '#60270966';
  c.shadowOffsetY = depth * c.getTransform().a;
  c.shadowBlur = c.shadowOffsetY * 1.6;
  box(c, x, y + depth * 0.3, w, h, r, WOOD_DARK);
  c.restore();
}

function rail(c: Ctx, w: number, h: number) {
  box(c, 0, 0, w, h, h * 0.23,
    vertical(c, 0, h, '#FFE2A6', WOOD_LIGHT, WOOD_MID, '#B4723C', WOOD_DARK), '#66351D', h * 0.06);
  grain(c, 0, 0, w, h, 3);
  line(c, h, h * 0.16, w - h, h * 0.16, '#FFF1C388', h * 0.09);
  line(c, h, h * 0.84, w - h, h * 0.84, '#6C300F66', h * 0.08);
}

export function drawWoodenFrame(c: Ctx, x: number, y: number, w: number, h: number, borderThickness: number) {
  const margin = Math.ceil(borderThickness * 2);
  layer(c, 'frame', x - margin, y - margin, w + 2 * margin, h + 2 * margin, pen => {
    local(pen, margin, margin);
    boardFrame(pen, w, h, borderThickness);
    pen.restore();
  }, borderThickness);
}

function boardFrame(c: Ctx, w: number, h: number, t: number) {
  shadow(c, 0, 1, w, h, t * 1.35, t * 0.46);
  box(c, 0, 0, w, h, t * 1.3, '#885027', INK, t * 0.12);
  c.save();
  c.clip();
  for (const side of [0, 1]) {
    local(c, 0, side * (h - t));
    rail(c, w, t);
    c.restore();
    local(c, w - side * (w - t), 0);
    c.rotate(Math.PI / 2);
    rail(c, h, t);
    c.restore();
  }
  c.restore();
  box(c, t, t, w - 2 * t, h - 2 * t, t * 0.55, '#8A502C', '#64351C', t * 0.19);
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    local(c, sx === 1 ? 0 : w, sy === 1 ? 0 : h, t / 22);
    c.scale(sx, sy);
    shape(c, 'M-2 39 V22 Q-2 -2 22 -2 H39 Q42 -2 42 2 V13 Q42 16 38 16 H30 Q16 16 16 30 V39 Q16 42 13 42 H2 Q-2 42 -2 39Z',
      vertical(c, -2, 42, '#FFD792', WOOD_MID, '#B87743'), '#693219', 1.8);
    shape(c, 'M1 37 V22 Q1 1 22 1 H38 M13 39 V30 Q13 13 30 13 H38', null, '#FFF0BB7A', 1.7);
    oval(c, 12, 13.3, 4.4, 4.4, '#FFE2A4');
    oval(c, 12, 12, 4.4, 4.4, vertical(c, 8, 16, WOOD_DARK, WOOD_MID), '#723916', 1.3);
    line(c, 10.5, 10.2, 11.3, 9.8, '#FAD694', 1.4);
    c.restore();
  }
}

export function drawWoodPlaque(c: Ctx, x: number, y: number, w: number, h: number, radius: number) {
  if (w <= 0 || h <= 0) return;
  const margin = Math.ceil(Math.min(28, h * 0.4));
  const slot = h >= 100 ? 'panel' : w > 4 * h ? 'banner' : 'sign';
  layer(c, slot, x - margin, y - margin, w + margin * 2, h + margin * 2, pen => {
    local(pen, margin, margin);
    plaque(pen, w, h, radius);
    pen.restore();
  }, radius);
}

function plaque(c: Ctx, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const edge = Math.min(4, h * 0.05);
  shadow(c, 0, 0, w, h, r, edge * 1.8);
  box(c, 0, 0, w, h, r, vertical(c, 0, h, '#EAB577', WOOD_MID, '#A95D32'), INK, edge * 0.78);
  c.save();
  c.clip();
  const rows = Math.max(3, Math.round(h / 54));
  for (let i = 0; i < rows; i++) {
    const y0 = h * i / rows;
    grain(c, 0, y0, w, h / rows, i + 1);
    if (i > 0) {
      line(c, 0, y0, w, y0, '#793B1B66', edge * 0.6);
      line(c, 0, y0 + edge * 0.5, w, y0 + edge * 0.5, '#FFE5B452', edge * 0.45);
    }
  }
  c.restore();
  box(c, edge, edge, w - 2 * edge, h - 2 * edge, r - edge, null, '#FFE6AB80', edge * 0.6);
  const rw = Math.min(12, w * 0.061, h * 0.17);
  for (const sx of [1, -1]) {
    local(c, sx === 1 ? rw * 2.6 : w - rw * 2.6, h / 2);
    c.scale(sx, 1);
    for (const [color, weight] of [['#613618', 1.2], ['#BB8044', 0.95], ['#F8CF8F', 0.68]] as const) {
      c.beginPath();
      c.moveTo(0, -h / 2);
      c.quadraticCurveTo(-rw * 1.05, 0, 0, h / 2);
      paint(c, null, color, rw * weight);
    }
    for (let i = -h / 2 + rw * 0.42; i < h / 2; i += rw * 0.75) {
      const offset = -rw * 0.52 * (1 - 4 * i * i / (h * h));
      line(c, offset - rw * 0.36, i + rw * 0.18, offset + rw * 0.35, i - rw * 0.2, '#9C5D30A8', rw * 0.13);
    }
    c.restore();
  }
}

// A 28-unit wheat ear, pointing up. The small, single-color silhouette is
// reserved for field patterns, the outlined ear for moving grains and rewards.
function ear(c: Ctx, x: number, y: number, angle: number, k: number, simple?: string) {
  local(c, x, y, k);
  c.rotate(angle);
  const rim = simple ? undefined : '#834614';
  const kernel = simple ?? vertical(c, -14, 8, '#FFF8A4', GOLD_BRIGHT, GOLD_DEEP);
  line(c, 0, 13, 0, -9, simple ?? '#854417', 1.7);
  if (!simple) line(c, -0.18, 12.5, -0.18, -8, '#FFCD48', 0.85);
  shape(c, 'M0 -7 Q-4 -9 0 -14 Q4 -9 0 -7Z', kernel, rim, 0.7);
  for (const dir of [1, -1]) {
    c.save();
    c.scale(dir, 1);
    shape(c, 'M0 -3 Q-4 -4 -5 -10 Q0 -8 0 -3Z M0 2 Q-5 1 -6 -5 Q0 -3 0 2Z M0 7 Q-5 6 -6 0 Q0 2 0 7Z',
      kernel, rim, 0.7);
    if (!simple) shape(c, 'M-3.6 -8 L-2.1 -6.5 M-4.6 -3.2 L-2.8 -1.7 M-4.6 1.8 L-2.8 3.3', null, '#FFFAC2', 0.9);
    c.restore();
  }
  c.restore();
}

export function drawWheatGrain(c: Ctx, x: number, y: number, angle: number, scale: number, alpha: number) {
  local(c, x, y, scale);
  c.globalAlpha *= clamp(alpha);
  c.rotate(angle);
  glow(c, 0, 1, 22, 0.87);
  shape(c, 'M-3 4 Q-7 16 -3 32 Q-4 19 0 6Z M3 4 Q-1 21 4 26 Q2 16 6 7Z',
    vertical(c, 5, 32, '#FFFEBC', '#FFCB3D00'));
  ear(c, 0, 0, 0, 1);
  sparkle(c, 8, -6, 4);
  sparkle(c, -8, 11, 2.7);
  c.restore();
}

function blossom(c: Ctx, x: number, y: number, size: number, petals: number, color: string, middle: string) {
  local(c, x, y, size);
  for (let i = 0; i < petals; i++) {
    oval(c, 0, -0.53, 0.34, 0.53, color);
    c.rotate(TAU / petals);
  }
  oval(c, 0, 0, 0.34, 0.34, middle);
  c.restore();
}

function motif(c: Ctx, p: Palette, seed: number) {
  c.save();
  c.translate(50 + Math.cos(seed * 3.6) * 3, 50 + Math.sin(seed * 5.7) * 3);
  if (Math.sin(seed * 9.4) < 0) c.scale(-1, 1);
  c.globalAlpha *= 0.42;
  const dark = p.shadow;
  switch (p.motif) {
    case 'wheat':
      ear(c, -23, 8, -0.32, 1.64, dark);
      ear(c, 0, -1, 0, 2.1, dark);
      ear(c, 23, 8, 0.32, 1.64, dark);
      shape(c, 'M-29 28 L-34 14 M-13 32 L-16 19 M12 21 L10 30 M25 32 L33 19', null, p.light, 2.7);
      break;
    case 'clover':
      for (const [x, y, s] of [[-24,-22,9],[19,-25,7],[4,2,9],[-23,21,7],[23,24,10]]) {
        line(c, x - 2, y + s * 1.42, x, y, dark, 2.2);
        blossom(c, x, y, s, 4, '#FFEFD7', dark);
      }
      break;
    case 'meadow':
      shape(c, 'M-32 -13 Q-34 -24 -37 -26 Q-28 -24 -27 -17 L-25 -28 L-23 -17 Q-20 -24 -14 -24 Q-21 -19 -21 -13 M20 31 L15 18 Q22 20 24 27 Q24 16 34 13 Q29 18 28 31 M-5 4 L-9 -5 L-2 0 L4 -8 L0 4', dark);
      shape(c, 'M-29 24 L-33 17 M-24 23 L-23 15 M-20 25 L-16 20 M18 -20 L15 -28 M23 -21 L25 -31 M27 -19 L32 -24', null, '#DEFBA6', 3);
      break;
    case 'pond':
      shape(c, 'M-37 -18 C-19 -40 -16 -21 -1 -29 M-22 -3 Q-14 -10 -2 -7 T18 -9 M-35 11 Q-24 10 -20 16 T-7 21 M15 -24 Q21 -17 34 -20 M7 30 Q22 36 34 26', null, '#DDFFFF', 2.8);
      shape(c, 'M-26 -15 Q-18 -20 -7 -18 M-1 6 L12 6 M-32 24 Q-29 24 -23 31', null, dark, 2.5);
      shape(c, 'M21 17 L14 10 C30 5 41 20 27 25 C12 30 2 20 10 14Z', '#57975A', '#437650', 1.8);
      break;
    case 'orchard':
      shape(c, 'M-23 28 Q-34 28 -34 15 Q-23 17 -23 28 M-20 27 Q-21 13 -10 12 Q-9 23 -20 27 M17 -17 Q20 -29 33 -30 Q31 -16 17 -17', dark);
      blossom(c, -23, -20, 11, 5, '#FFE7EF', GOLD_DEEP);
      blossom(c, 2, 2, 7.5, 5, '#FFE7EF', GOLD_DEEP);
      blossom(c, 23, 22, 11, 5, '#FFE7EF', GOLD_DEEP);
      break;
    case 'pumpkin':
      shape(c, 'M-7 -33 C-39 -31 -45 27 -12 32 M7 -33 C39 -31 45 27 12 32 M0 -36 C-20 -29 -20 24 0 34 C20 24 20 -29 0 -36Z', null, dark, 3);
      shape(c, 'M-9 -16 L-6 -24 M18 -15 L15 -23 M-27 -9 Q-26 -18 -22 -20', null, p.light, 3.7);
      break;
    case 'mint':
      shape(c, 'M-26 26 Q-24 6 6 -16 M-8 9 Q-15 1 -27 0 M-16 16 Q-6 12 10 22', null, dark, 3);
      shape(c, 'M-8 7 Q-31 16 -33 -7 Q-13 -10 -8 7 M-5 15 Q17 3 23 29 Q0 33 -5 15 M0 -11 Q1 -37 27 -31 Q28 -5 0 -11', dark);
      shape(c, 'M4 -11 L20 -24 M0 17 L16 25 M-13 5 L-26 -3', null, p.light, 2.7);
      break;
    case 'apricot':
      shape(c, 'M-8 -5 C-40 -24 -43 16 -13 24 Q-4 25 2 17 C16 0 7 -15 -8 -5 M22 7 C-1 -6 4 23 25 24 Q42 2 22 7', dark);
      shape(c, 'M-8 -9 Q-3 -28 14 -26 Q13 -10 -8 -9 M-7 -10 Q-27 -9 -23 -27 Q-7 -27 -7 -10', dark);
      shape(c, 'M-7 -1 Q-2 5 -7 14 M-26 -2 L-27 3 M14 11 L16 15', null, p.light, 3.2);
      break;
    case 'flax':
      shape(c, 'M-26 30 Q-1 24 6 -9 M-17 25 L-17 -10 M-11 20 Q10 27 23 15', null, dark, 2.6);
      blossom(c, -19, -11, 10, 5, '#D4E2FF', dark);
      blossom(c, 9, -21, 13, 5, '#D4E2FF', dark);
      blossom(c, 21, 10, 8, 5, '#D4E2FF', dark);
      break;
  }
  c.restore();
}

function tileFace(c: Ctx, p: Palette, seed: number) {
  box(c, 0, 0, 100, 100, 15, p.shadow, '#6535139C', 1.5);
  box(c, 0.8, 0.5, 98.4, 94.5, 14, vertical(c, 0, 95, p.light, p.base, p.base));
  box(c, 4, 5.2, 92, 88.4, 11.5, p.base);
  motif(c, p, seed);
  shape(c, 'M4 50 V16 Q4 4 16 4 H84 Q95 4 96 14 Q59 8 4 50Z',
    vertical(c, 4, 50, '#FFFDE72E', '#FFFEEF00'));
  shape(c, 'M7 18 Q7 8 17 8 H23', null, '#FFF6D852', 3.6);
}

export function drawRegionTile(c: Ctx, x: number, y: number, size: number, regionId: number,
                               seed: number, isHovered: boolean, isGolden: boolean, time: number) {
  const p = REGION_PALETTES[regionId] ?? REGION_PALETTES[0];
  const variation = Math.abs(Math.floor(seed)) % 6;
  layer(c, p.motif + variation, x - 1, y - 1, size + 2, size + 2, pen => {
    local(pen, 1, 1, size / 100);
    tileFace(pen, p, variation);
    pen.restore();
  });
  if (!isHovered && !isGolden) return;
  local(c, x, y, size / 100);
  if (isHovered) {
    box(c, 3, 3, 94, 91, 12, '#FFFABE3D', '#FFFBCB', 4.5);
    glow(c, 47, 43, 58, 0.34 + 0.13 * Math.sin(time * 5));
  }
  if (isGolden) {
    local(c, -1.4, -1.2, 0.95);
    const pulse = (Math.sin(time * 4.5 + seed) + 1) / 2;
    glow(c, 21, 21, 42, 0.7 + 0.3 * pulse);
    oval(c, 24, 23, 17, 16, vertical(c, 7, 38, '#FFF7AE', '#FFCF37', '#F7A71E'), '#8C4915', 2.2);
    oval(c, 24, 22, 14.5, 13.5, null, '#FFF2A4', 1.7);
    ear(c, 41, 17, 0.52, 0.98);
    drawOutlinedText(c, '+2', 24, 23, { size: 20, strokeWidth: 0, fill: INK });
    sparkle(c, 37, 9, 4.4 + 4 * pulse);
    c.restore();
  }
  c.restore();
}

export function drawPicketFence(c: Ctx, x1: number, y1: number, x2: number, y2: number,
                                thickness: number, orientation: 'h' | 'v') {
  const horizontal = orientation === 'h';
  const len = Math.abs(horizontal ? x2 - x1 : y2 - y1);
  if (!len || thickness <= 0) return;
  const t = Math.min(len * 0.124, Math.max(len * 0.077, thickness));
  const pad = Math.ceil(t * 1.5);
  const w = horizontal ? len : 0;
  const h = horizontal ? 0 : len;
  layer(c, 'fence' + orientation, Math.min(x1, x2) - pad, Math.min(y1, y2) - pad, w + 2 * pad, h + 2 * pad, pen => {
    local(pen, pad, pad, t / 10);
    fence(pen, horizontal, len, t);
    pen.restore();
  }, t);
}

function fence(c: Ctx, horizontal: boolean, len: number, t: number) {
  if (!horizontal) c.rotate(Math.PI / 2);
  const span = len * 10 / t;
  const narrow = t < 5.2 || !horizontal;
  const height = narrow ? 13 : 21;
  for (const v of narrow ? [0] : [-4, 4]) {
    const r = narrow ? 3 : 2.35;
    box(c, 0, v - r, span, 2 * r, 1, vertical(c, v - r, v + r, CREAM, '#EEDCC0', '#C9A275'), INK, 1.4);
  }
  const count = Math.max(2, Math.round(span / 44) + 1);
  const picket = stops(c.createLinearGradient(-5, 0, 5, 0), ['#F9DEAD', '#FFFAE8', '#F8E8CF', '#C89F75']);
  for (let i = 0; i < count; i++) {
    local(c, 6 + i * (span - 12) / (count - 1), 0);
    if (!horizontal) c.rotate(-Math.PI / 2);
    const r = horizontal ? 5 : 4.6;
    box(c, -r, -height / 2 + 1.8, r * 2, height, 2.6, '#A27755', INK, 1.3);
    box(c, -r, -height / 2, r * 2, height, 2.6, picket, INK, 1.1);
    line(c, -r + 1, -height / 2 + 3, r - 1, -height / 2 + 3, '#C7A677', 0.9);
    if (!narrow) line(c, -2, -3, -2, 6, '#D7BE9C', 0.9);
    c.restore();
  }
}

// Piglets are built on a 100-unit artboard. Separating the head from the
// seated pose lets breathing, cheering and dizzy head turns share one face.
type PigVariant = 'sleepy' | 'placed' | 'bonus' | 'conflict';
const PINK = '#FFAEB9';
const BLUSH = '#FFD0D7';
const ROSE = '#DA7476';

function tail(c: Ctx, x: number, y: number) {
  local(c, x, y);
  const loop = 'M0 9 C12 8 18 2 15 -3 C12 -8 5 -4 8 1 Q12 7 20 0';
  shape(c, loop, null, INK, 4.5);
  shape(c, loop, null, '#FFADA4', 2.3);
  c.restore();
}

function hoof(c: Ctx, x: number, y: number, turn: number, size = 1) {
  local(c, x, y, size);
  c.rotate(turn);
  shape(c, 'M-5 -2 Q-4.5 -6 -1 -4 L0 -2 L1 -4 Q5 -5 5 -1 L5 2 C4 6 -5 6 -5 2Z',
    vertical(c, -4, 4, '#B76D57', '#783D38'), INK, 1.6);
  line(c, 0, -2, 0, 0.8, '#683534', 1.1);
  c.restore();
}

function pigBody(c: Ctx, variant: PigVariant, time: number) {
  tail(c, 21, 23);
  const skin = radial(c, -6, 11, 34, '#FFE1D0', PINK, '#DE7876');
  shape(c, 'M-15 3 C-18 15 -29 26 -24 36 Q-21 44 0 42 Q19 44 24 36 C29 26 18 15 15 3Z', skin, INK, 2);
  oval(c, 0, 29, 14.5, 11.5, '#FFEADB88');
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, 'M14 31 Q25 22 29 36 Q27 44 20 43 L13 41', skin, INK, 1.7);
    hoof(c, 27.6, 38.5, -0.57, 1.14);
    if (variant === 'bonus') {
      c.translate(15, 15);
      c.rotate(Math.sin(time * 10) * 0.13);
      shape(c, 'M0 11 Q12 7 19 -6 L13 -11 Q5 -5 -2 -6', vertical(c, -8, 10, BLUSH, PINK, '#E58282'), INK, 1.8);
      hoof(c, 17, -8, -2.48, 0.93);
    } else {
      shape(c, 'M4 24 Q3 33 5 41 Q10 44 14 40 L16 26',
        vertical(c, 24, 42, '#FFBDBE', PINK, '#DD7D7D'), '#793E35', 1.6);
      line(c, 6.4, 27, 6.5, 33, '#FFDEC7', 1.3);
      hoof(c, 9.4, 42, 0.12, 0.9);
    }
    c.restore();
  }
}

function strawHat(c: Ctx) {
  shape(c, 'M-22 -23 Q-21 -39 -2 -40 Q19 -42 22 -22Z',
    vertical(c, -40, -23, '#FFEB9E', '#F8C160', '#BC7528'), INK, 1.9);
  shape(c, 'M-17 -30 Q-7 -39 13 -34 M-11 -30 Q4 -35 17 -30 M-8 -37 L-7 -35 M4 -39 L5 -36 M-1 -34 L0 -32',
    null, '#AC661C88', 1);
  shape(c, 'M-21 -27 Q0 -34 21 -27 L22 -21 H-22Z', '#C74739', '#763213', 1.3);
  shape(c, 'M-17 -26 Q-3 -30 9 -28', null, '#F98B55', 1.1);
  shape(c, 'M-38 -10 Q-28 -21 0 -21 Q29 -22 38 -10 Q38 -5 29 -3 L28 -10 Q0 -20 -28 -10 L-29 -4 Q-38 -5 -38 -10',
    '#A65A26', INK, 1.4);
  shape(c, 'M-39 -9 Q-42 -14 -32 -19 C-15 -28 18 -28 33 -19 Q42 -14 39 -9 C22 -22 -21 -22 -39 -9Z',
    vertical(c, -26, -9, '#FFF2A9', '#F8C25A', '#D08733'), INK, 1.9);
  shape(c, 'M-34 -16 Q-9 -29 24 -20 M-26 -18 L-23 -17 M-16 -21 L-13 -20 M-4 -23 L-1 -21 M9 -22 L12 -20 M22 -20 L25 -18',
    null, '#A5672B99', 1.1);
  shape(c, 'M-30 -18 Q-14 -25 2 -24', null, '#FFF5BE', 1.5);
}

function crown(c: Ctx) {
  shape(c, 'M-14 -20 L-18 -36 L-8 -29 L0 -40 L8 -29 L18 -36 L14 -20 Q0 -24 -14 -20Z',
    vertical(c, -40, -20, '#FFFDB0', GOLD_BRIGHT, GOLD_DEEP), INK, 1.8);
  shape(c, 'M-13 -23 Q0 -27 13 -23 M-11 -29 L-9 -26 M-5 -30 L-1 -35', null, '#FFF4A5', 1.6);
  shape(c, 'M0 -33 L3 -29 L0 -26 L-3 -29Z', '#E9583F', '#A85A1C', 0.85);
  for (const x of [-18, 0, 18]) oval(c, x, x ? -36 : -40, 2, 2, '#FFEE76', INK, 1.2);
}

function nightcap(c: Ctx) {
  shape(c, 'M-27 -11 Q-34 -13 -38 -4 Q-39 -33 -10 -35 Q13 -36 18 -19Z',
    vertical(c, -35, -9, '#BFDBFF', '#719DDE', '#596FB3'), INK, 2);
  shape(c, 'M-32 -18 Q-25 -33 -6 -32', null, '#EBF8FF', 1.8);
  sparkle(c, -15, -26, 4.5, CREAM);
  oval(c, -38, -4, 6, 6, CREAM, INK, 1.7);
  shape(c, 'M-29 -11 Q-13 -29 17 -23 Q22 -22 22 -16 Q-5 -21 -25 -6 Q-31 -5 -29 -11Z', '#FFFAED', INK, 1.9);
}

function pigEar(c: Ctx, floppy: boolean) {
  if (floppy) {
    shape(c, 'M16 -18 Q22 -28 31 -21 Q38 -15 38 -8 Q35 -2 28 -8 L23 -15',
      vertical(c, -23, -6, BLUSH, '#EE8E87'), INK, 1.9);
    shape(c, 'M23 -19 Q27 -20 31 -13 L35 -9', null, '#FFDBCC', 1.7);
  } else {
    shape(c, 'M15 -17 Q16 -26 27 -25 Q32 -24 35 -28 Q38 -10 26 -7',
      vertical(c, -27, -7, BLUSH, PINK, '#EE8984'), INK, 1.8);
    shape(c, 'M20 -18 Q23 -22 31 -22 Q32 -15 26 -11Z', '#E37675');
    shape(c, 'M20 -18 Q23 -22 29 -22', null, '#A65249', 1.2);
  }
}

function pigEyes(c: Ctx, variant: PigVariant, time: number) {
  for (const side of [-1, 1]) {
    local(c, 12.5 * side, -2);
    if (variant === 'conflict') {
      c.rotate(time * side * 6);
      shape(c, 'M0 0 C-1 -2 -3 .4 -1 2 Q3 4 4 0 C5 -6 -6 -7 -6 0 C-6 7 4 9 6 3', null, INK, 1.9);
    } else if (variant === 'sleepy') {
      shape(c, 'M-4.7 0 Q0 5.8 4.7 0', null, INK, 2.3);
    } else if (variant === 'bonus') {
      shape(c, 'M-4.7 1.6 Q0 -6 4.7 1.6', null, INK, 2.8);
    } else {
      oval(c, 0, 0, 4.3, 5.5, '#FFFAED', INK, 1.3);
      oval(c, 0.2, 0.7, 3.67, 4.88, '#4D2721');
      oval(c, -1, -1.7, 1.52, 1.52, '#FFFDF6');
      oval(c, 1.4, 2.1, 0.68, 0.68, CREAM);
    }
    c.restore();
  }
}

function pigFace(c: Ctx, variant: PigVariant, time: number) {
  const upset = variant === 'conflict';
  const skin = radial(c, -6, -10, 37, '#FFE2D4', BLUSH, PINK, '#EB8584');
  shape(c, 'M-28 -3 C-25 -32 22 -34 28 -4 C40 30 -38 38 -28 -3Z', skin, INK, 2.1);
  shape(c, 'M-24 11 Q-8 27 16 17 Q-1 30 -24 11Z', '#BD514C40');
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    pigEar(c, upset || variant === 'sleepy');
    oval(c, 19, 6, 9.4, 6.3, radial(c, 19, 6, 9, '#FF656BCA', '#FC797583', '#FF757500'));
    oval(c, 21, 4, 1.5, 0.84, '#FFEBDA');
    if (upset) shape(c, 'M8 -15 Q12 -10 17 -12', null, INK, 1.7);
    else if (variant === 'placed') shape(c, 'M8 -10 Q12 -14 16 -11', null, '#884139', 1.5);
    c.restore();
  }
  pigEyes(c, variant, time);

  if (upset) {
    shape(c, 'M-9 18 Q-6 11 0 14 Q5 11 9 18 Q8 21 0 19 Q-8 21 -9 18Z', '#88353C', INK, 1.6);
    shape(c, 'M-3 -22 L-1 -28 L4 -24 L8 -26 L7 -21', BLUSH, INK, 1.7);
  } else if (variant === 'sleepy') {
    shape(c, 'M-5 14 Q0 18 5 14', null, '#833831', 1.6);
  } else {
    shape(c, 'M-9 10 Q0 14 9 10 Q7 19 0 19 Q-6 19 -9 10Z', '#803239', INK, 1.5);
    shape(c, 'M-5 16 Q0 13 5 16 Q0 21 -5 16Z', '#FF8280');
    shape(c, 'M-10.8 11 L-8.6 9 M9 9 L10.8 11', null, INK, 1.6);
  }
  oval(c, 0, 5.5, 10.4, 7.6, vertical(c, -1, 12, '#FFC1B3', '#F68788', ROSE), INK, 1.8);
  for (const x of [-4.1, 4.1]) oval(c, x, 5.2, 1.84, 2.85, '#86342E', undefined, 1, x * -0.055);
  shape(c, 'M-6 .8 Q-1 -2 5 0', null, '#FFE3DB', 1.3);
  if (variant === 'placed') strawHat(c);
  if (variant === 'bonus') crown(c);
  if (variant === 'sleepy') nightcap(c);
}

function sleepingPig(c: Ctx, time: number) {
  const rise = 1.15 * Math.sin(2.4 * time);
  tail(c, 30, 0);
  oval(c, 8, 12 - rise, 35, 25 + rise, radial(c, -4, 3, 42, '#FFE3DA', BLUSH, '#EE9091'), INK, 2);
  shape(c, 'M26 8 C38 20 31 36 16 36 L9 33 Q10 29 17 27', PINK, '#824039', 1.6);
  hoof(c, 12, 34, 1, 0.85);
  oval(c, -13, 32, 19, 6, PINK, INK, 1.7, -0.18);
  hoof(c, -29, 34, -1.15, 0.84);
  local(c, -16, 11 - rise * 0.5, 0.84);
  c.rotate(-0.38);
  pigFace(c, 'sleepy', time);
  c.restore();
  for (const i of [0, 1]) {
    const p = (time * 0.48 + i * 0.5) % 1;
    c.save();
    c.globalAlpha *= Math.sin(Math.PI * p);
    drawOutlinedText(c, 'Z', 7 + 27 * p, -18 - 22 * p, { size: 13 + 11 * p, fill: '#4972B5', stroke: '#FFF6E1' });
    c.restore();
  }
}

export function drawPiglet(c: Ctx, cx: number, cy: number, size: number,
                           variant: PigVariant, time: number, popScale = 1) {
  local(c, cx, cy, size / 100);
  oval(c, 1, variant === 'sleepy' ? 36 : 43, variant === 'sleepy' ? 40 : 32, 5, '#743C2444');
  c.scale(popScale, popScale);
  if (variant === 'sleepy') {
    c.scale(0.92, 0.92);
    sleepingPig(c, time);
  } else {
    const cheer = variant === 'bonus';
    const panic = variant === 'conflict';
    const bob = Math.sin(time * (cheer ? 8 : 3.5));
    if (cheer) c.translate(0, -2 * bob);
    pigBody(c, variant, time);
    local(c, 0, (panic ? -5 : -7) + bob * 1.25);
    c.rotate(panic ? Math.sin(time * 19) * 0.12 : -0.056 + 0.032 * bob);
    pigFace(c, variant, time);
    c.restore();

    if (cheer) {
      for (const dx of [-1, 1]) {
        const r = 7 + 2.4 * dx * Math.sin(time * 8);
        glow(c, dx * 40, -9, r * 2, 0.9);
        sparkle(c, dx * 40, -9, r, '#FFFFE2');
        sparkle(c, dx * 31, -42, 4.6 + 1.8 * bob, '#FFF495');
      }
    } else if (panic) {
      shape(c, 'M-37 -2 Q-40 3 -37 11 M-41 -4 Q-45 4 -41 13', null, '#743A2B', 1.5);
      for (const i of [0, 1]) {
        const p = (time * 1.6 + 0.5 * i) % 1;
        local(c, 25 + p * 16, -28 - 11 * Math.sin(2.6 * p), 1 - 0.26 * p);
        c.rotate(0.45 + p);
        shape(c, 'M0 4 C-11 -9 10 -9 0 4Z', '#89DBF7', '#366586', 1.3);
        oval(c, -1.3, -2.6, 1, 1, CREAM);
        c.restore();
      }
    }
  }
  c.restore();
}

export function drawPinwheel(c: Ctx, cx: number, cy: number, size: number,
                             spinAngle: number, burstGlow: number, showBadge: boolean) {
  local(c, cx, cy, size / 100);
  glow(c, -2, -2, 66, 0.35 + burstGlow * 0.65);
  if (burstGlow > 0) {
    c.save();
    c.globalAlpha *= clamp(burstGlow);
    oval(c, -3, -5, 45, 45, null, '#FFFBB3', 2.2);
    for (let i = 0; i < 6; i++) {
      const a = spinAngle * 0.6 + i * TAU / 6;
      sparkle(c, Math.cos(a) * 49 - 3, Math.sin(a) * 49 - 5, 6 + 2 * Math.sin(a * 3));
    }
    c.restore();
  }
  oval(c, -3, 40, 13, 3.8, '#88400747');
  box(c, -6.6, 0, 7.2, 40, 3.4, WOOD_MID, INK, 2);
  line(c, -4.2, 12, -4.2, 36, '#FFDB82', 1.6);
  local(c, -3, -5, 0.93);
  c.rotate(spinAngle);
  shape(c, 'M-42 -13 Q-46 -3 -43 9 M-18 40 Q-10 45 4 44 M41 17 Q46 5 44 -4 M18 -40 Q9 -45 -3 -44',
    null, '#FFF7C5', 2.4);

  const fold = vertical(c, -23, 6, '#FFEE84', '#F1A327', '#AA530C');
  const light = stops(c.createLinearGradient(-30, -25, -9, 7), ['#FFFCD0', '#FFE36A', '#FFBD21', '#CE7112']);
  const gold = vertical(c, -31, 6, '#FFEA7A', '#FFB82A', '#E9890C');
  for (let i = 0; i < 4; i++) {
    shape(c, 'M0 2 Q-13 0 -20 -13 Q-12 -23 14 -25 Q4 -14 0 2Z', fold, INK, 1.9);
    c.rotate(Math.PI / 2);
  }
  for (let i = 0; i < 4; i++) {
    shape(c, 'M0 0 C-28 5 -39 -5 -29 -32 Q-28 -36 -25 -32 L-4 -10 Q0 -6 0 0Z',
      i % 2 ? gold : light, INK, 2);
    shape(c, 'M-29 -25 Q-34 -9 -24 -5', null, '#FFF7BD', 2.15);
    shape(c, 'M-24 -27 L-9 -11', null, '#FFF1A1', 1.6);
    c.rotate(Math.PI / 2);
  }
  oval(c, 0, 0, 7.7, 7.7, '#B35D12', INK, 2.1);
  oval(c, -0.2, -1.1, 5.7, 5.7, vertical(c, -7, 5, '#FFF3A6', '#F1AA2F'), '#8C4916', 1.1);
  oval(c, -2, -3.5, 2, 1.6, CREAM);
  c.restore();
  if (showBadge) {
    box(c, -5, 15, 55, 32, 14, '#8C4818', INK, 2.6);
    box(c, -5, 13, 55, 31, 14, vertical(c, 13, 44, '#874822', INK), INK, 2.3);
    box(c, -3.4, 14.6, 51.8, 27.8, 13, null, '#FFDD83', 1.6);
    drawOutlinedText(c, '×2', 22, 28, { size: 27, fill: '#FFFDEB', strokeWidth: 0 });
  }
  c.restore();
}

export function drawExcludeMark(c: Ctx, cx: number, cy: number, size: number,
                                kind: 'manual' | 'auto', scale = 1) {
  const auto = kind === 'auto';
  const k = size / 100 * scale * (auto ? 0.72 : 0.9);
  if (scale !== 1) {
    local(c, cx, cy, k);
    peg(c, auto);
    c.restore();
    return;
  }
  const r = Math.ceil(25 * k);
  layer(c, kind, cx - r, cy - r, r * 2, r * 2, pen => {
    local(pen, r, r, k);
    peg(pen, auto);
    pen.restore();
  }, k);
}

function peg(c: Ctx, auto: boolean) {
  if (auto) c.globalAlpha *= 0.58;
  const cross = 'M-13 -13 L13 13 M13 -13 L-13 13';
  c.translate(0, 2);
  shape(c, cross, null, INK, 15.6);
  c.translate(0, -2);
  shape(c, cross, null, INK, 15.6);
  shape(c, cross, null, auto ? '#C98C48' : '#6E3E22', 11.5);
  shape(c, 'M-14 -16 Q-13 -17 -11 -15 L-4 -8 M3 -7 L11 -15 Q12 -16 14 -16 M7 3 L15 11 M-13 9 L-7 3',
    null, auto ? '#FFE6B3' : WOOD_LIGHT, 2.2);
  if (auto) {
    oval(c, 12, 12, 10.5, 10.5, '#8F612E');
    blossom(c, 12, 12, 10, 6, '#FFFEF4', '#FFB31E');
  }
}

export function drawStar(c: Ctx, cx: number, cy: number, outerR: number, filled: boolean,
                         glowAmount: number, withWheatSprig = false) {
  local(c, cx, cy, outerR / 25);
  if (filled) glow(c, 0, 0, 45, glowAmount);
  const star = 'M-4 -21 Q0 -29 4 -21 L9 -12 L20 -10 Q28 -9 22 -2 L15 6 L16.6 17 Q18 25 10 21 L0 16 L-10 21 Q-18 25 -16.6 17 L-15 6 L-22 -2 Q-28 -9 -20 -10 L-9 -12Z';
  c.translate(0, 2);
  shape(c, star, filled ? '#BE6514' : WOOD_DARK, INK, 2.4);
  c.translate(0, -2);
  shape(c, star, filled ? vertical(c, -23, 21, '#FFF79D', GOLD_BRIGHT, GOLD_DEEP)
    : vertical(c, -23, 22, '#A36738', '#CD945C'), filled ? '#8B4617' : '#6B381A', 2.25);
  if (filled) {
    shape(c, 'M-18 -7 L-8 -9 Q-6 -9 -5 -12 L-1 -20 M6 -11 L9 -8 L19 -7',
      null, '#FFFCC8', 3.1);
    shape(c, 'M-13 7 Q-2 2 13 3 L19 -4 Q-4 -4 -19 -6Z', '#FFF8B54D');
    if (glowAmount > 0.05) {
      sparkle(c, -19, -13, 3 + 6 * clamp(glowAmount));
      sparkle(c, 18, 11, 2 + 4 * clamp(glowAmount));
    }
  }
  if (withWheatSprig) ear(c, 19, -18, 0.7, 1.25);
  c.restore();
}

// HUD icons use round line ends and a common 100-unit button diameter.
function bulb(c: Ctx) {
  glow(c, 0, -6, 32, 1);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.62;
    line(c, Math.sin(a) * 21, -5 - Math.cos(a) * 21, Math.sin(a) * 26, -5 - Math.cos(a) * 26, '#B97825', 2.8);
  }
  shape(c, 'M-8 13 C-8 6 -16 4 -16 -6 A16 16 0 1 1 16 -6 C16 4 8 6 8 13Z',
    radial(c, -6, -12, 23, '#FFFEE1', '#FFEA72', '#FFB51F'), INK, 2.25);
  shape(c, 'M-3 13 L-4 3 Q-10 -4 -6 -5 Q-4 -6 -2 -2 L0 2 L2 -2 Q4 -6 6 -5 Q10 -4 4 3 L3 13', null, '#B2691F', 1.8);
  shape(c, 'M-11 -6 Q-12 -13 -5 -16', null, '#FFFDEA', 3.2);
  oval(c, 0, 22, 4.5, 3.4, INK);
  for (const y of [12, 16.8]) box(c, -8, y, 16, 5.5, 2.6, '#CEAA85', INK, 2);
}

function iconArt(c: Ctx, icon: ButtonIconKind) {
  switch (icon) {
    case 'help':
      drawOutlinedText(c, '?', 0, -1, { size: 66, fill: INK, strokeWidth: 0 });
      break;
    case 'undo':
      shape(c, 'M-25 -9 L-8 -23 V-14 H2 C30 -14 30 20 3 20 H-12 Q-18 20 -18 12 H3 C18 12 18 -5 2 -5 H-8 V4Z', INK, INK, 2);
      break;
    case 'autox':
      local(c, -6, -5);
      c.rotate(0.57);
      box(c, -7.5, -19, 15, 36, 2, WOOD_MID, INK, 2.3);
      shape(c, 'M-7.5 16 L0 29 L7.5 16 Q4 13 0 17 Q-3 13 -7.5 16Z', WOOD_LIGHT, INK, 2);
      line(c, -4.3, -12, -4.3, 11, '#FFE6AC', 1.9);
      box(c, -10.6, -22, 21.2, 10.5, 3, '#BB7742', INK, 2.2);
      oval(c, 0, -21, 10.6, 4.8, WOOD_LIGHT, INK, 2.2);
      c.restore();
      shape(c, 'M8 7 L21 20 M8 20 L21 7', null, INK, 5.5);
      break;
    case 'hint':
      bulb(c);
      break;
    case 'audio_on':
    case 'audio_off':
      shape(c, 'M-24 -7 Q-24 -10 -20 -10 H-14 L-2 -19 Q1 -21 1 -17 V17 Q1 21 -2 19 L-14 10 H-20 Q-24 10 -24 7Z', INK);
      if (icon === 'audio_on') {
        shape(c, 'M10 -8 Q18 0 10 8 M17 -16 Q32 0 17 16', null, INK, 4.5);
      } else {
        shape(c, 'M10 -7 L23 7 M10 7 L23 -7', null, '#BA392B', 5);
      }
      break;
    case 'haptics_on':
    case 'haptics_off':
      c.save();
      c.rotate(0.22);
      box(c, -12, -22, 24, 44, 4, INK);
      box(c, -8.2, -16.5, 16.4, 30, 1.5, CREAM);
      oval(c, 0, 17.5, 1.8, 1.8, CREAM);
      if (icon === 'haptics_on') {
        shape(c, 'M-18 -9 Q-23 0 -18 9 M18 -9 Q23 0 18 9 M-23 -14 Q-32 0 -23 14 M23 -14 Q32 0 23 14', null, INK, 3.4);
      } else {
        line(c, -24, -14, 24, 14, CREAM, 9);
        line(c, -24, -14, 24, 14, '#BA392B', 5.5);
      }
      c.restore();
      break;
    case 'restart':
      shape(c, 'M22 2 A22 22 0 1 1 14 -17 L21 -24 V-4 H1 L8 -11 A14 14 0 1 0 14 2Z', INK);
      break;
    case 'cycle':
      for (let i = 0; i < 2; i++) {
        shape(c, 'M-22 -2 C-21 -20 2 -30 16 -16 L21 -21 L22 -5 L6 -6 L11 -11 C3 -20 -13 -14 -14 -2Z', INK, INK, 1.5);
        c.rotate(Math.PI);
      }
      oval(c, 0, 0, 5, 5, GOLD_DEEP, INK, 2);
      break;
    case 'pig':
      local(c, 0, 5.5, 0.79);
      pigFace(c, 'placed', 0);
      c.restore();
      break;
    case 'mark':
      local(c, 0, -1);
      peg(c, false);
      c.restore();
      break;
    case 'levels':
      for (const x of [-20, 3]) for (const y of [-20, 3]) box(c, x, y, 17, 17, 3.8, INK);
      break;
    case 'daily':
      box(c, -20, -17, 40, 37, 5, CREAM, INK, 4);
      line(c, -18, -8, 18, -8, INK, 4);
      for (const x of [-10, 10]) line(c, x, -22, x, -13, INK, 5);
      drawStar(c, 0, 6, 10, true, 0);
      break;
    case 'next':
      shape(c, 'M-21 0 H19 M2 -17 L20 0 L2 17', null, INK, 9);
      break;
    case 'close':
      shape(c, 'M-16 -16 L16 16 M16 -16 L-16 16', null, INK, 9);
      break;
  }
}

interface ButtonOptions {
  active?: boolean;
  disabled?: boolean;
  badge?: string;
  badgeColor?: string;
  pressed?: boolean;
  pulse?: number;
}

export function drawWoodCircleButton(c: Ctx, cx: number, cy: number, radius: number,
                                     icon: ButtonIconKind, opts: ButtonOptions = {}) {
  const r = Math.ceil(radius * 1.18);
  if (opts.pulse) glow(c, cx, cy, radius * 1.5, opts.pulse);
  const state = [radius, opts.disabled, opts.active, opts.pressed, opts.badge, opts.badgeColor].join(':');
  layer(c, 'button-' + icon, cx - r, cy - r, r * 2, r * 2, pen => {
    local(pen, r, r, radius / 50);
    button(pen, icon, opts);
    pen.restore();
  }, state);
}

function button(c: Ctx, icon: ButtonIconKind, opts: ButtonOptions) {
  if (opts.disabled) c.globalAlpha *= 0.52;
  oval(c, 0, 6, 49, 49, '#622D144F');
  oval(c, 0, 3, 48, 48, '#90512B', INK, 2.4);
  if (opts.pressed) {
    c.translate(0, 3);
    c.scale(0.97, 0.97);
  }
  oval(c, 0, -1, 48, 48, vertical(c, -49, 47, '#FFE4A4', WOOD_MID, '#A96941'), INK, 2.2);
  shape(c, 'M-43 -8 A44 44 0 0 1 30 -33 M29 32 Q17 43 2 43', null, '#FFDC9C', 2.1);
  oval(c, 0, -1, 39.5, 39.5, WOOD_DARK, '#673414', 1.7);
  oval(c, 0, 0.5, 37.6, 37.6, opts.active
    ? vertical(c, -36, 38, '#FFF7B1', '#FFDC62', '#FBB431')
    : vertical(c, -36, 38, '#FFFFEF', CREAM, '#F5DCB5'), '#FFEBC7', 1.5);
  if (opts.active) {
    oval(c, 0, -1, 45.2, 45.2, null, '#FFDB4E', 5.5);
    oval(c, 0, -1, 49.4, 49.4, null, '#FFF4B1', 2);
  }
  iconArt(c, icon);
  if (opts.badge !== undefined) {
    const width = Math.min(71, Math.max(38, opts.badge.length * 15 + 12));
    const x = 54 - width;
    const bg = opts.badgeColor ?? CREAM;
    box(c, x, 17, width, 38, 19, bg, INK, 2.6);
    box(c, x + 2.8, 19.8, width - 5.6, 32.4, 16, null, '#FFFFFF59', 1.4);
    if (opts.badge) drawOutlinedText(c, opts.badge, x + width / 2, 36, {
      size: opts.badge.length === 1 ? 26 : 21,
      fill: bg === CREAM ? INK : '#FFFCEF', strokeWidth: bg === CREAM ? 0 : 1.5, maxWidth: width - 10,
    });
  }
}

export function drawHarvestBasket(c: Ctx, cx: number, cy: number, size: number) {
  local(c, cx, cy, size / 100);
  oval(c, 0, 43, 35, 5.4, '#6A3B2352');
  const basket = 'M-41 3 Q-38 29 -30 38 Q-8 52 30 38 Q39 27 41 3Z';
  shape(c, basket, stops(c.createLinearGradient(-36, 0, 39, 0), ['#A3622C', '#ECAF5E', '#FFD079', '#D98C42', '#985024']), INK, 2);
  c.save();
  c.clip(paths[basket]);
  // Alternate over and under the willow staves on adjacent rows.
  for (let row = 0; row < 5; row++) {
    local(c, 0, 7 + row * 7);
    c.scale(1 - row * 0.063, 1);
    shape(c, 'M-44 0 Q0 14 44 0', null, '#8E461F', 1.4);
    shape(c, 'M-44 1.5 Q0 15.5 44 1.5', null, '#FFE7A589', 1.3);
    for (let col = -3; col <= 3; col++) {
      const dx = col * 14 + (row % 2) * 7;
      const dy = 6.9 - dx * dx / 275;
      line(c, dx, dy, dx * 0.945, dy + 7, '#975024', 1.7);
      line(c, dx + 1.5, dy + 1.5, dx * 0.945 + 1.5, dy + 6.5, '#FFECAE8F', 1.4);
    }
    c.restore();
  }
  c.restore();
  oval(c, 0, 1, 42, 11, '#713917', INK, 2);
  for (const dx of [-1, 1]) {
    c.save();
    c.scale(dx, 1);
    shape(c, 'M17 2 C8 -13 17 -23 24 -23 Q27 -36 33 -32 Q38 -31 38 -23 Q50 -24 46 -15 Q53 -6 29 0Z',
      vertical(c, -33, 0, '#B4DB60', '#59923A'), INK, 1.6);
    shape(c, 'M20 -1 L37 -23 M29 -12 L28 -22 M32 -15 L41 -18', null, '#467337', 1.6);
    c.restore();
  }
  for (const [x, y, angle] of [[-25,-18,-0.48],[-14,-22,-0.14],[-32,-8,-0.86],[9,-17,0.35],[25,-11,0.67]]) {
    ear(c, x, y, angle, 1.64);
  }
  for (const i of [1, -1]) {
    local(c, i * 7, i > 0 ? -6 : -2);
    oval(c, 0, 0, 10, 9, radial(c, -3, -4, 12, '#FFBE74', '#F7783D', '#C03821'), INK, 1.6);
    shape(c, 'M0 -7 Q-8 -6 -8 -14 Q-3 -14 0 -9 Q1 -15 6 -15 Q7 -9 0 -7Z', '#82A940', INK, 1);
    oval(c, -5, -3, 2, 1.3, '#FFEAB1');
    c.restore();
  }
  const handle = 'M-23 1 C-24 -58 23 -57 24 5';
  shape(c, handle, null, INK, 9);
  shape(c, handle, null, '#BE7334', 6.2);
  shape(c, handle, null, '#FFC574', 3.8);
  c.save();
  c.setLineDash([1.4, 5]);
  shape(c, handle, null, '#8E4F27AA', 5);
  c.restore();
  const brim = 'M-42 1 Q-1 17 42 1';
  shape(c, brim, null, INK, 8.8);
  shape(c, brim, null, '#BB6F33', 6.3);
  c.translate(0, -1.3);
  shape(c, brim, null, '#FFD088', 3.5);
  for (let x = -38; x <= 38; x += 7.6) {
    const y = 9 - x * x / 220;
    line(c, x - 1.4, y + 3.7, x + 1.3, y - 1.4, '#92441B', 1.25);
  }
  c.restore();
}

export function drawVictoryMedal(c: Ctx, cx: number, cy: number, size: number,
                                 stars: number, time: number) {
  local(c, cx, cy, size / 100);
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    shape(c, 'M7 17 L25 12 L34 42 L23 39 L17 49Z',
      vertical(c, 19, 47, '#9F3221', '#F45935', '#C33B25'), INK, 1.9);
    line(c, 25, 26, 29, 38, '#FFBE72', 1.8);
    line(c, 15, 31, 18.4, 42, '#FFBF78', 1.5);
    c.restore();
  }
  local(c, 0, 4);
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    const mid = a + TAU / 32;
    const end = a + TAU / 16;
    if (i === 0) c.moveTo(29, 0);
    c.quadraticCurveTo(35 * Math.cos(mid), 35 * Math.sin(mid), 29 * Math.cos(end), 29 * Math.sin(end));
  }
  c.closePath();
  paint(c, vertical(c, -30, 30, '#FFF4A0', GOLD_BRIGHT, '#E09016'), INK, 1.9);
  oval(c, 0, 0, 26.5, 26.5, null, '#FFF2A6', 1.6);
  oval(c, 0, 0, 23.6, 23.6, radial(c, -6, -9, 31, '#FFF3A3', GOLD_BRIGHT, '#F2AB29'), '#B76312', 1.4);
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    shape(c, 'M7 18 Q23 10 16 -10 M11 15 L11 10 M15 11 L14 6 M17 6 L15 2 M18 1 L15 -3',
      null, '#AF5F16', 1.25);
    c.restore();
  }
  ear(c, 0, 0, 0, 1.35);
  sparkle(c, -15, -12, 4.5 + Math.sin(time * 5) * 2, '#FFFCEC');
  c.restore();
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 27;
    const y = i === 1 ? -36 : -29;
    const p = clamp((time - 0.13 * i) / 0.27);
    const lit = i < stars && p > 0;
    const bounce = lit ? 1 + 0.28 * Math.sin(p * Math.PI) : 1;
    drawStar(c, x, y, (i === 1 ? 13 : 11.8) * bounce, lit, lit ? 0.62 + 0.32 * Math.sin(time * 4 + i) : 0);
  }
  c.restore();
}
