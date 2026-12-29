import type { Rect, Layout } from './layout';

export type C = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
export const tau = Math.PI * 2;
export function linear(c: C, x: number, y: number, a: number, b: number, ...stops: string[]) {
  const g = c.createLinearGradient(x, y, a, b);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  return g;
}
export const vertical = (c: C, y: number, h: number, ...colors: string[]) =>
  linear(c, 0, y, 0, y + h, ...colors);
export function paint(c: C, f: Paint, s?: Paint, w = 1) {
  c.fillStyle = f;
  c.fill();
  if (s) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.stroke();
  }
}
export function rr(c: C, x: number, y: number, w: number, h: number, r: number, f: Paint, s?: Paint, l = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  paint(c, f, s, l);
}
export function oval(c: C, x: number, y: number, w: number, h: number, f: Paint, s?: Paint, l = 1) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  paint(c, f, s, l);
}
export function path(c: C, d: string, f: Paint, s?: Paint, w = 1) {
  const p = new Path2D(d);
  c.fillStyle = f;
  c.fill(p);
  if (s) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.stroke(p);
  }
}
export function shadow(c: C, blur: number, dx: number, dy: number, color = '#5b280969') {
  const s = c.getTransform().a;
  c.shadowBlur = Math.abs(blur * s);
  c.shadowOffsetX = dx * s;
  c.shadowOffsetY = dy * s;
  c.shadowColor = color;
}
export function clean(c: C) {
  c.shadowColor = 'transparent';
}
export function text(
  c: C,
  word: string,
  x: number,
  y: number,
  size: number,
  fill: Paint = '#fff',
  edge?: Paint,
  thick = 3,
  maxWidth = 1000,
) {
  c.save();
  c.font = size + 'px "Lilita One", "Nunito", sans-serif';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.lineJoin = 'round';
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = thick;
    c.strokeText(word, x, y, maxWidth);
  }
  c.fillStyle = fill;
  c.fillText(word, x, y, maxWidth);
  c.restore();
}
function grain(c: C, x: number, y: number, w: number, h: number) {
  c.save();
  c.clip();
  let seed = 8311;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < h * 1.4; i++) {
    const sx = x + rand() * w * 1.3 - w * 0.4,
      sy = y + rand() * h,
      bend = rand() * 6 - 3;
    c.beginPath();
    c.moveTo(sx, sy);
    c.bezierCurveTo(sx + 0.16 * w, sy + bend * 2, sx + 0.23 * w, sy - bend, sx + rand() * w, sy + bend);
    c.strokeStyle = i % 2 ? '#fff4c630' : '#a458210f';
    c.lineWidth = rand() * 1.3;
    c.stroke();
  }
  c.restore();
}
const rims = [
  ['#7bbcff', '#3767bb', '#2552a8', '#437ada'],
  ['#ffa2a4', '#de3d66', '#9e2150', '#ff5c70'],
  ['#d4acff', '#864aca', '#4c2291', '#a361f8'],
  ['#89ffef', '#0baea7', '#006478', '#0accbd'],
  ['#fff19b', '#ffaf24', '#c05c11', '#ffa32e'],
];
function table(c: C, rect: Rect, pool: boolean, theme = 0) {
  const { x, y, w, h } = rect;
  c.save();
  c.translate(x, y);
  const radius = w * 0.089,
    z = w * (pool ? 0.044 : 0.025);
  if (pool) {
    for (const i of [0.09, 0.825]) {
      rr(
        c,
        i * w,
        h * 0.92,
        w * 0.078,
        w * 0.13,
        w * 0.015,
        linear(c, i * w, h, (i + 0.08) * w, h, '#824319', '#d7803d', '#864322'),
      );
    }
  }
  shadow(c, w * 0.033, w * 0.022, w * 0.046, '#54250986');
  rr(c, 0, z, w, h, radius, pool ? '#183967' : '#924a27');
  clean(c);
  const side = pool
    ? ['#193466', '#2550a2', '#356ccb', '#1c4a97', '#1e4484', '#14366f']
    : ['#b3693c', '#d59054', '#ffd59a', '#d58242', '#ba6634'];
  rr(c, 0, z * 0.84, w, h, radius, linear(c, 0, 0, w, 0, ...side));
  if (pool) {
    rr(
      c,
      0,
      0,
      w,
      h,
      radius,
      vertical(c, 0, h, '#619fee', '#426ec2', '#18408c', '#548ce8'),
      '#183975',
      w * 0.003,
    );
    rr(
      c,
      w * 0.009,
      w * 0.007,
      w * 0.982,
      h - w * 0.017,
      radius * 0.88,
      vertical(c, 0, h, ...rims[theme]),
      '#92cbff83',
      w * 0.003,
    );
    const rim = w * 0.047;
    rr(
      c,
      rim - 3,
      rim - 4,
      w - 2 * rim + 6,
      h - 2 * rim + 7,
      radius * 0.71,
      vertical(c, 0, h, '#1e3972', '#1d3775', '#75aeff'),
    );
    rr(
      c,
      rim,
      rim,
      w - 2 * rim,
      h - 2 * rim,
      radius * 0.67,
      vertical(c, 0, h, '#ffe1a6', '#fff6d6', '#fff4d9', '#ffedc5'),
    );
    c.clip();
    shadow(c, w * 0.014, w * 0.006, w * 0.01, '#46261799');
    c.lineWidth = w * 0.026;
    c.strokeStyle = '#132c6d';
    c.stroke();
    clean(c);
    for (let i = 0; i < 2000; i++) {
      c.fillStyle = i % 2 ? '#ffe8a820' : '#bc8f6010';
      c.fillRect((((i * 293) % 1907) * w) / 1907, (((i * 297) % 1871) * h) / 1871, 1, 1);
    }
  } else {
    rr(c, 0, 0, w, h, radius, vertical(c, 0, h, '#f8bd7c', '#e2a361', '#e8a86a', '#d98b4e'), '#bc7039', 1.5);
    rr(
      c,
      2,
      1,
      w - 4,
      h - 5,
      radius - 2,
      linear(c, 0, 0, w * 0.6, h, '#ffdeaa', '#f3b577', '#e9a46a', '#ffcb8c'),
      '#fff0b199',
      2,
    );
    grain(c, 0, 0, w, h);
    for (let n = 1; n < 3; n++) {
      const offset = (h * n) / 3;
      rr(c, 2, offset, w - 4, 1.5, 1, '#ffe9ae55');
      rr(c, 2, offset - 1, w - 4, 1, 1, '#9b572732');
    }
  }
  c.restore();
}
export function drum(c: C, x: number, y: number, d: number, gold = false) {
  c.save();
  c.translate(x, y);
  c.scale(d / 100, d / 100);
  const sides = gold
    ? ['#ad6000', '#ffcb31', '#fff599', '#e99904', '#b66000']
    : ['#784022', '#b46130', '#de8850', '#b05928', '#803c1b'];
  shadow(c, 4, 4, 6, '#612e1385');
  oval(c, 0, 10, 50, 42, linear(c, -50, 0, 50, 0, ...sides), '#8a441c', 1);
  clean(c);
  for (let i = -46; i < 48; i += 4) {
    const h = 42 * Math.sqrt(1 - (i / 50) ** 2);
    rr(c, i, h - 0.5, 0.6, 9, 0, '#50250c32');
  }
  oval(
    c,
    0,
    0,
    50,
    43,
    linear(
      c,
      -29,
      -43,
      26,
      40,
      ...(gold ? ['#fffdd1', '#ffca23', '#ffe981'] : ['#ffe0a6', '#ffc081', '#ffd392']),
    ),
    '#ffefbd',
    0.9,
  );
  oval(
    c,
    0,
    0,
    45,
    38.8,
    vertical(c, -40, 80, ...(gold ? ['#b15600', '#ffd42a', '#ffee73'] : ['#743415', '#a95524', '#df9049'])),
    '#ae5e2f',
    0.65,
  );
  c.save();
  c.clip();
  oval(
    c,
    0,
    11,
    46,
    38.5,
    vertical(c, -29, 65, ...(gold ? ['#f5a305', '#ffe760', '#ffbf00'] : ['#c97c3d', '#f4b872', '#ffc781'])),
  );
  grain(c, -46, -38, 92, 77);
  c.restore();
  if (!gold) {
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6,
        px = Math.sin(a) * 30.3,
        py = -Math.cos(a) * 25.1 + 2.5;
      oval(c, px, py + 0.7, 10.4, 9.2, '#ffe2a2');
      oval(c, px, py, 10.5, 9.1, vertical(c, py - 8, 16, '#672f14', '#93401a', '#b9662b'));
      c.save();
      c.clip();
      oval(c, px + 0.3, py + 3.5, 10.5, 9, vertical(c, py - 6, 13, '#bc6a32', '#df9656'));
      c.restore();
    }
  }
  c.restore();
}
export function furniture(c: C, l: Layout, theme = 0) {
  table(c, l.pool, true, theme);
  table(c, l.board, false);
  for (let i = 0; i < 9; i++) {
    const p = l.cell(i);
    drum(c, p.x, p.y, l.diameter);
  }
}
export function gloss(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  tone: 'blue' | 'gold' | 'green' | 'wood' | 'red' = 'blue',
) {
  c.save();
  c.translate(x - w / 2, y - h / 2);
  const s = h / 56;
  const palette = {
    blue: ['#2854a4', '#87dfff', '#4ba9fa', '#1961cd'],
    green: ['#217436', '#c3f459', '#85d72c', '#32a41a'],
    gold: ['#b16015', '#fff790', '#ffce2f', '#f4910d'],
    red: ['#a13423', '#ffae7a', '#fb6453', '#dd342a'],
    wood: ['#743918', '#ffd189', '#e7a260', '#cb7133'],
  }[tone];
  shadow(c, 4 * s, s, 4 * s);
  rr(c, 0, 4 * s, w, h, h / 2, '#8e491d', '#7d421c', s);
  clean(c);
  rr(c, 0, 0, w, h, h / 2, vertical(c, 0, h, '#fff6ac', '#ffc969', '#df8d39'), '#a65b22', 1.5 * s);
  rr(
    c,
    4 * s,
    4 * s,
    w - 8 * s,
    h - 8 * s,
    h / 2,
    vertical(c, 4 * s, h - 8 * s, ...palette.slice(1)),
    palette[0],
    1.6 * s,
  );
  rr(c, 6 * s, 6 * s, w - 12 * s, h - 12 * s, h / 2, 'transparent', '#fffdde65', 1.6 * s);
  oval(c, h * 0.33, h * 0.21, h * 0.09, h * 0.036, '#ffffffb3');
  c.restore();
}
export function sparkle(c: C, x: number, y: number, r: number, fill = '#fffbd4') {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(c, 'M0 -1.15 Q.12 -.1 .92 0 Q.12 .1 0 1.15 Q-.12 .1 -.92 0 Q-.12 -.1 0 -1.15', fill);
  c.restore();
}
export function present(c: C, x: number, y: number, size: number, k = 0) {
  const [light, mid, dark, ribbon, shade] = [
    ['#ff9a90', '#ff4f60', '#b42033', '#ffde49', '#c77706'],
    ['#93f4ff', '#36bcec', '#1e6faa', '#fa9bff', '#9527aa'],
    ['#fff68c', '#ffbe21', '#db700c', '#ff7456', '#c2321a'],
  ][k % 3];
  c.save();
  c.translate(x, y);
  c.scale(size / 40, size / 40);
  c.lineJoin = 'round';
  const box = linear(c, -18, 0, 18, 0, light, mid, dark);
  const band = linear(c, -5, 0, 6, 0, shade, ribbon, ribbon, shade);
  rr(c, -16, -7, 32, 26, 3, box, dark, 1.5);
  rr(c, -16, -3, 32, 4, 1, '#52210955');
  rr(c, -18, -10, 36, 10, 2, box, dark, 1.5);
  rr(c, -4, -10, 9, 29, 1, band, shade, 1);
  path(c, 'M0 -10 C-24 -8 -15 -34 0 -14 C15 -34 24 -8 0 -10 Z', ribbon, shade, 1.4);
  path(c, 'M-2 -12 Q-14 -22 -12 -14 Z M2 -12 Q14 -22 12 -14 Z', shade);
  oval(c, 0, -11, 4, 4, band, shade);
  rr(c, -16, -9, 31, 1.5, 1, '#ffffe691');
  c.restore();
}
export function glove(c: C, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineJoin = 'round';
  const f = vertical(c, 0, 63, '#ffffff', '#fcfbff', '#c8d1e9');
  shadow(c, 5, 3, 5, '#48251873');
  path(
    c,
    'M32 52 Q28 48 16 45 C0 42 -3 33 7 32 L17 34 L-1 10 C-7 1 2 -6 9 1 L25 17 Q26 9 34 14 Q38 8 45 14 Q50 10 56 19 Q68 34 60 46 L44 59 Z',
    f,
    '#455582',
    2.5,
  );
  clean(c);
  path(c, 'M25 17 L31 24 M34 14 L40 21 M45 14 L50 19', 'transparent', '#abb7d4', 2);
  c.translate(51, 52);
  c.rotate(-0.51);
  rr(c, -18, -5, 36, 13, 6, f, '#455582', 2.3);
  c.restore();
}
