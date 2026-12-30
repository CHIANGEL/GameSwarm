export type Pen = CanvasRenderingContext2D;
export type Ink = CanvasGradient | string;
export function blend(c: Pen, x: number, y: number, X: number, Y: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, X, Y);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}
export function rect(c: Pen, x: number, y: number, w: number, h: number, r: number, color: Ink) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
export function dot(c: Pen, x: number, y: number, r: number, col: Ink, ry = r, a = 0) {
  c.beginPath();
  c.ellipse(x, y, r, ry, a, 0, Math.PI * 2);
  c.fillStyle = col;
  c.fill();
}
export function line(c: Pen, x: number, y: number, X: number, Y: number, width: number, col: Ink) {
  c.strokeStyle = col;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}
export function path(c: Pen, d: string, fill: Ink, stroke?: Ink, w = 1) {
  const p = new Path2D(d);
  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(p);
  }
}
export function star(c: Pen, x: number, y: number, r: number, col: Ink) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(c, 'M0 -1 Q.1 -.14 .82 0 Q.12 .14 0 1 Q-.1 .14 -.82 0 Q-.12 -.14 0 -1', col);
  c.restore();
}
export function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}
export function layer(w: number, h: number, dpr: number, fn: (pen: Pen) => void) {
  const a = document.createElement('canvas');
  a.width = Math.ceil(w * dpr);
  a.height = Math.ceil(h * dpr);
  const c = a.getContext('2d')!;
  c.scale(a.width / w, a.height / h);
  fn(c);
  return a;
}
export const colors = [
  ['#ffac9d', '#ff636c', '#f33863', '#ba2450', '#8b2946'],
  ['#8ffff5', '#20decd', '#01b5ba', '#007798', '#075574'],
  ['#ffec78', '#ffcb28', '#ff9b08', '#d96610', '#9d4512'],
  ['#e7c0ff', '#ba83ff', '#9260ef', '#7035bf', '#54238f'],
  ['#cdff8b', '#89eb62', '#47cd6d', '#18a25e', '#147348'],
];
// A small relief on every piece also keys the drains for color-blind players.
const marks = [
  'M0 17 C-4 14 -20 4 -20 -6 C-20 -18 -6 -21 0 -11 C6 -21 20 -18 20 -6 C20 4 4 14 0 17Z',
  'M-22 -2 Q-14 -15 -3 -9 T21 -10 Q16 4 1 -1 T-22 -2 M-22 9 Q-14 -4 -3 2 T21 1 Q16 15 1 10 T-22 9',
  'M-4 -17 Q0 -25 4 -17 L7 -9 L17 -8 Q24 -7 18 -1 L11 6 L13 15 Q14 22 7 18 L0 14 L-8 18 Q-15 22 -13 14 L-11 6 L-18 -1 Q-24 -8 -15 -8 L-7 -9Z',
  'M-6 -9 A8 8 0 1 1 6 -9 A8 8 0 1 1 10 3 A8 8 0 1 1 0 11 A8 8 0 1 1 -10 3 A8 8 0 1 1 -6 -9 M-5 0 A5 5 0 1 0 5 0 A5 5 0 1 0 -5 0',
  'M-13 13 Q-25 -13 17 -18 Q20 20 -10 16 L8 -7 Z',
].map((d) => new Path2D(d));
export function mark(c: Pen, x: number, y: number, i: number, r: number, col: Ink) {
  c.save();
  c.translate(x, y);
  c.scale(r / 21, r / 21);
  c.fillStyle = col;
  c.fill(marks[i], 'evenodd');
  c.restore();
}
export function text(c: Pen, t: string, x: number, y: number, size: number, color: Ink, edge?: Ink, w = 4) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = size + 'px "Lilita One", sans-serif';
  c.lineJoin = 'round';
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.strokeText(t, x, y);
  }
  c.fillStyle = color;
  c.fillText(t, x, y);
}
