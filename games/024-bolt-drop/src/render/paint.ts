import { TAU } from '../core/levels';
import type { Point, Plate } from '../core/types';
export type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
export const hues = [
  ['#92faff', '#28b8ff', '#1475f3', '#0e43b1', '#102f74'],
  ['#ffbab8', '#ff6366', '#f43555', '#bf1436', '#781636'],
  ['#fff7a4', '#ffde34', '#ffaf09', '#e67205', '#96411d'],
  ['#c4ffcf', '#55efad', '#0fc68b', '#008565', '#005858'],
  ['#f4cbff', '#c394ff', '#975afe', '#6741c8', '#43258e'],
  ['#c5ffff', '#51f2ff', '#0cd8ec', '#0495bd', '#125186'],
  ['#ffd8f2', '#ff98e8', '#f754b7', '#b71d87', '#811865'],
];
export function gradient(c: Ctx, x: number, y: number, X: number, Y: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, X, Y);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function rect(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  f: Paint,
  s?: Paint,
  line = 1,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = f;
  c.fill();
  if (s) {
    c.strokeStyle = s;
    c.lineWidth = line;
    c.stroke();
  }
}
export function disk(c: Ctx, x: number, y: number, r: number, f: Paint, s?: Paint, line = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = f;
  c.fill();
  if (s) {
    c.strokeStyle = s;
    c.lineWidth = line;
    c.stroke();
  }
}
export function line(c: Ctx, x: number, y: number, a: number, b: number, w: number, s: Paint) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.lineCap = 'round';
  c.lineWidth = w;
  c.strokeStyle = s;
  c.stroke();
}
export function label(
  c: Ctx,
  t: string,
  x: number,
  y: number,
  size: number,
  fill: Paint,
  outline?: Paint,
  sw = 4,
) {
  c.font = size + 'px Lilita, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = sw;
    c.strokeText(t, x, y);
  }
  c.fillStyle = fill;
  c.fillText(t, x, y);
}
export function shadow(c: Ctx, blur = 0, y = 0, color = '#67200540', x = 0) {
  c.shadowColor = blur ? color : 'transparent';
  c.shadowBlur = blur;
  c.shadowOffsetY = y;
  c.shadowOffsetX = x;
}
export function poly(points: Point[], round = 0.18) {
  const path = new Path2D();
  const start = points[0],
    last = points.at(-1)!;
  path.moveTo((start.x + last.x) / 2, (start.y + last.y) / 2);
  points.forEach((p, i) => {
    const b = points[(i + 1) % points.length],
      a = points[(i + points.length - 1) % points.length];
    path.lineTo(p.x + (a.x - p.x) * round, p.y + (a.y - p.y) * round);
    path.quadraticCurveTo(p.x, p.y, p.x + (b.x - p.x) * round, p.y + (b.y - p.y) * round);
  });
  path.closePath();
  return path;
}
export function glint(c: Ctx, x: number, y: number, r: number, f = '#fff') {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  const path = new Path2D('M0 -1.27 Q.105 -.08 .92 0 Q.1 .08 0 1.27 Q-.105 .08 -.92 0 Q-.1 -.08 0 -1.27Z');
  c.fillStyle = f;
  c.fill(path);
  c.restore();
}
export function surface(w: number, h: number, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  c.lineJoin = c.lineCap = 'round';
  return c;
}
const metal = new Map<number, HTMLCanvasElement>();
function cap(color: number) {
  const c = surface(92, 92, 2);
  c.translate(46, 46);
  const [ice, light, main, shade, dark] = hues[color];
  const hex = poly(
    Array.from({ length: 6 }, (_, i) => ({
      x: Math.sin((i * TAU) / 6) * 31,
      y: -Math.cos((i * TAU) / 6) * 31,
    })),
    0.16,
  );
  shadow(c, 9, 6, '#21112f80');
  disk(c, 0, 2, 32, '#2d2441');
  shadow(c);
  disk(c, 0, 2, 32, gradient(c, -28, -22, 29, 24, '#585669', '#fffceb', '#817786', '#6f6271', '#fffad8'));
  disk(c, 0, 0, 29, gradient(c, 0, -28, 0, 30, '#433c51', '#aba6af', '#393554'));
  c.save();
  c.translate(0, 1);
  c.fillStyle = gradient(c, -24, 0, 24, 0, dark, main, dark, shade, main, dark);
  c.fill(hex);
  c.strokeStyle = dark;
  c.lineWidth = 2;
  c.stroke(hex);
  c.translate(0, -4);
  c.fillStyle = gradient(c, 0, -26, 0, 28, ice, light, main, shade, dark);
  c.fill(hex);
  c.strokeStyle = gradient(c, 0, -25, 0, 26, '#ffffff', ice, light, shade);
  c.lineWidth = 1.8;
  c.stroke(hex);
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * TAU) / 6);
    c.fillStyle = ['#ffffff91', '#ffffff15', '#2900301d', '#33023d32', '#ffffff2e', '#ffffff77'][i];
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(25, -15);
    c.lineTo(18, -10);
    c.lineTo(0, -21);
    c.fill();
    c.restore();
  }
  disk(c, 0, 0, 21.5, gradient(c, -4, -21, 5, 22, light, main, main, shade), ice + 'b0', 1.1);
  const cross = new Path2D('M-4 -14 H4 L5 -5 L14 -4 V4 L5 5 L4 14 H-4 L-5 5 L-14 4 V-4 L-5 -5 Z');
  c.rotate(0.23);
  c.translate(0, 1.7);
  c.fillStyle = ice;
  c.fill(cross);
  c.translate(0, -2);
  c.fillStyle = dark;
  c.lineWidth = 1.7;
  c.strokeStyle = dark;
  c.stroke(cross);
  c.fill(cross);
  c.clip(cross);
  c.translate(0, 3);
  c.fillStyle = gradient(c, 0, -12, 0, 15, '#201935', dark, shade);
  c.fill(cross);
  c.restore();
  c.beginPath();
  c.arc(0, -3, 19, 3.55, 4.4);
  c.strokeStyle = '#ffffffe0';
  c.lineWidth = 2.8;
  c.stroke();
  glint(c, 14, -22, 4.5);
  return c.canvas;
}
export function bolt(c: Ctx, x: number, y: number, r: number, color: number, angle = 0) {
  if (!metal.has(color)) metal.set(color, cap(color));
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const a = (r * 46) / 32;
  c.drawImage(metal.get(color)!, -a, -a, 2 * a, 2 * a);
  c.restore();
}

// Cache beveled glass in body coordinates, leaving only rigid transforms per frame.
export function glass(p: Plate) {
  const w = p.width,
    h = p.height,
    pad = 64;
  const c = surface(w + 2 * pad, h + 2 * pad, 1.65);
  c.translate(w / 2 + pad, h / 2 + pad);
  const shape = poly(p.outline, p.shape === 'star' || p.shape === 'hex' ? 0.18 : 0.35);
  const [ice, light, main, shade, dark] = hues[p.tint];
  c.save();
  c.translate(0, 9);
  shadow(c, 18, 9, '#52222368', 4);
  c.fillStyle = shade + '54';
  c.fill(shape);
  shadow(c);
  c.strokeStyle = gradient(c, -w / 2, 0, w / 2, 0, dark, main, shade, light, shade, dark, main, shade);
  c.lineWidth = 7;
  c.stroke(shape);
  c.restore();
  c.fillStyle = gradient(
    c,
    -w * 0.23,
    -h * 0.6,
    w * 0.19,
    h * 0.6,
    ice + 'c8',
    light + 'd4',
    main + 'be',
    light + 'be',
    main + 'cb',
  );
  c.fill(shape);
  c.strokeStyle = shade;
  c.lineWidth = 4;
  c.stroke(shape);
  c.save();
  c.clip(shape);
  const g = gradient(c, 0, -h / 2, 0, h / 2, '#ffffffdf', ice + '80', main + '53', dark + '50', ice);
  c.lineWidth = 20;
  c.strokeStyle = g;
  c.stroke(shape);
  c.lineWidth = 11;
  c.strokeStyle = gradient(c, 0, -h / 2, 0, h / 2, ice, light, main, light, ice);
  c.stroke(shape);
  c.lineWidth = 5;
  c.strokeStyle = gradient(c, 0, -h / 2, 0, h / 2, '#ffffff', ice, '#ffffffad');
  c.stroke(shape);
  c.save();
  c.rotate(0.44);
  for (const [u, v, alpha] of [
    [-0.53, 0.11, 0.13],
    [-0.38, 0.045, 0.2],
    [-0.19, 0.22, 0.16],
    [0.065, 0.04, 0.12],
    [0.32, 0.1, 0.14],
  ]) {
    c.fillStyle = 'rgba(255,255,255,' + alpha + ')';
    c.fillRect(w * u, -h - 170, w * v, h * 2 + 340);
  }
  c.restore();
  if (p.shape === 'bar') {
    line(c, -w / 2 + 34, -h / 2 + 5, w * 0.21, -h / 2 + 5, 4, '#ffffffeb');
    line(c, w * 0.26, -h / 2 + 5, w * 0.32, -h / 2 + 5, 4, '#ffffffc9');
    line(c, -w * 0.31, h / 2 - 5, w * 0.35, h / 2 - 5, 2, '#ffffffa3');
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.sin(i * 384 + 3) * 0.46 * w,
      b = Math.sin(i * 48 + 43) * 0.39 * h;
    disk(c, a, b, 1.1 + Math.sin(i) * 0.7, '#ffffff85');
  }
  c.restore();
  return { image: c.canvas, x: -w / 2 - pad, y: -h / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
}
