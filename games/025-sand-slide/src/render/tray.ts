import type { Board, Piece, Point, Pour } from '../core/types';
import { clamp, delta, outlet, vector, vertical } from '../core/geometry';
import { type Pen, blend, colors, dot, layer, line, mark, rect, rng, star } from './paint';

export function wood(c: Pen, b: Board, u: number, rim: number) {
  const w = u * b.cols,
    h = u * b.rows,
    W = w + rim * 2,
    H = h + rim * 2;
  const rnd = rng(817);
  c.save();
  c.translate(-rim, -rim);
  c.shadowColor = '#95532657';
  c.shadowBlur = rim * 0.5;
  c.shadowOffsetY = rim * 0.42;
  rect(c, 0, rim * 0.18, W, H, rim * 1.1, '#a6572b');
  c.shadowColor = 'transparent';
  c.shadowOffsetY = 0;
  rect(c, 0, rim * 0.09, W, H, rim * 1.1, '#dd8140');
  rect(c, 0, 0, W, H, rim * 1.1, blend(c, 0, 0, 0, H, '#fff6d3', '#ffda96', '#dc8b42'));
  rect(c, 3, 4, W - 6, H - 8, rim * 1.05, blend(c, 0, 0, 0, H, '#ffdf9e', '#ffc574', '#ffdc99', '#efaa5d'));
  c.save();
  c.clip();
  for (const a of [0, 1, 2, 3]) {
    c.save();
    c.translate(a === 1 || a === 2 ? W : 0, a >= 2 ? H : 0);
    c.rotate((a * Math.PI) / 2);
    const len = a % 2 ? H : W;
    for (let i = 0; i < 42; i++) {
      const x = rnd() * len,
        y = rnd() * rim;
      c.beginPath();
      c.moveTo(x - 64, y);
      c.bezierCurveTo(x, y - 8, x + 43, y + 10, x + rnd() * 132, y - 1);
      c.strokeStyle = i % 3 ? '#bd60161e' : '#ffffe02b';
      c.lineWidth = rnd() * 2 + 0.6;
      c.stroke();
    }
    line(c, rim, 0.1 * rim, len - rim, 0.1 * rim, rim * 0.05, '#fffae568');
    dot(c, rim * 0.55, rim * 0.56, rim * 0.156, '#ffefb9');
    dot(c, rim * 0.55, rim * 0.52, rim * 0.153, '#ae5a22');
    dot(c, rim * 0.55, rim * 0.54, rim * 0.115, '#e29242');
    line(c, rim * 0.49, rim * 0.58, rim * 0.6, rim * 0.51, rim * 0.037, '#a35e20');
    c.restore();
  }
  c.restore();
  const k = u * 0.17;
  rect(c, rim - 5, rim - 5, w + 10, h + 12, k + 5, '#ffebb2');
  rect(c, rim - 5, rim - 6, w + 10, h + 9, k + 5, '#b66833');
  rect(c, rim - 2, rim - 2, w + 4, h + 4, k + 2, '#e5ab65');
  c.restore();
  rect(c, 0, 0, w, h, k, blend(c, 0, 0, 0, h, '#ffe7be', '#fbe3bc', '#f4ce99'));
  c.save();
  c.clip();
  for (let i = 0; i < b.cols; i++)
    for (let j = 0; j < b.rows; j++) {
      const x = i * u,
        y = j * u;
      rect(c, x + 1, y + 1, u - 2, u - 2, u * 0.12, '#d9985330');
      rect(c, x + 1, y + 2.7, u - 2, u - 4, u * 0.12, blend(c, x, y, x, y + u, '#fff3d7', '#ffebc7'));
      for (let q = 0; q < 18; q++) dot(c, x + rnd() * u, y + rnd() * u, rnd() * u * 0.012, '#d8974525');
    }
  const shade = (rotation: number, dx: number, dy: number, L: number) => {
    c.save();
    c.translate(dx, dy);
    c.rotate(rotation);
    rect(c, 0, 0, L, u * 0.16, 0, blend(c, 0, 0, 0, u * 0.16, '#ae5e293b', '#ae5e2900'));
    c.restore();
  };
  shade(0, 0, 0, w);
  shade(Math.PI / 2, w, 0, h);
  shade(-Math.PI / 2, 0, h, h);
  shade(Math.PI, w, h, w);
  c.restore();
  b.gates.forEach((g, i) => {
    const a = outlet(b, i),
      v = vector(g),
      len = g.size * u * 0.88,
      d = rim * 0.96;
    c.save();
    c.translate((a.x - 0.23 * v.x) * u, (a.y - 0.23 * v.y) * u);
    c.rotate(Math.atan2(v.y, v.x) + Math.PI / 2);
    const [hi, mid, base, dark, deep] = colors[i];
    rect(c, -len / 2 - 2, -d - 2, len + 4, d * 1.15 + 4, d * 0.32, '#88451e8a');
    rect(c, -len / 2, -d, len, d * 1.15, d * 0.3, dark);
    rect(c, -len / 2, -d, len, d * 1.04, d * 0.3, blend(c, 0, -d, 0, 1, hi, mid, base));
    rect(c, -len * 0.452, -d * 0.72, len * 0.904, d * 0.67, d * 0.29, hi);
    rect(
      c,
      -len * 0.452,
      -d * 0.75,
      len * 0.904,
      d * 0.615,
      d * 0.29,
      blend(c, 0, -d * 0.75, 0, 0, deep, dark, base),
    );
    line(c, -len * 0.36, -d * 0.91, len * 0.32, -d * 0.91, d * 0.054, '#fff9');
    for (const j of [-1, 1]) {
      for (const f of [1, 1.56]) {
        const x = j * f * len * 0.192;
        c.beginPath();
        c.moveTo(x - d * 0.115, -d * 0.374);
        c.lineTo(x, -d * 0.515);
        c.lineTo(x + d * 0.115, -d * 0.374);
        c.lineWidth = d * 0.075;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = hi;
        c.stroke();
      }
    }
    c.rotate(-Math.atan2(v.y, v.x) - Math.PI / 2);
    mark(c, v.x * d * 0.449, v.y * d * 0.449, i, d * 0.225, '#fffee7');
    c.restore();
  });
}

// Walk the exposed edges once, offset their intersections, then round both
// convex and concave corners. L pieces are one continuous candy shell.
function outline(p: Piece, u: number, inset: number, r: number) {
  const edges: Point[] = [];
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  for (const a of p.cells)
    for (let j = 0; j < 4; j++) {
      const [x, y] = corners[j],
        [X, Y] = corners[(j + 1) % 4];
      if (!p.cells.some((q) => q.x === a.x + Y - y && q.y === a.y + x - X))
        edges[a.x + x + 10 * (a.y + y)] = { x: X - x, y: Y - y };
    }
  const first = edges.findIndex(Boolean),
    points: Point[] = [];
  let d = first;
  do {
    const a = edges[d];
    d += a.x + 10 * a.y;
    const b = edges[d];
    if (a.x !== b.x)
      points.push({ x: (d % 10) * u - (a.y + b.y) * inset, y: Math.floor(d / 10) * u + (a.x + b.x) * inset });
  } while (d !== first);
  const a = points[0],
    b = points.at(-1)!;
  const shape = new Path2D();
  shape.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    shape.arcTo(p.x, p.y, q.x, q.y, r);
  });
  shape.closePath();
  return shape;
}
export function badge(p: Piece): Point {
  if (p.w * p.h === p.cells.length) return { x: p.w / 2, y: p.h / 2 };
  const elbow = p.cells.find((q) => p.cells.filter((a) => delta(a, q) === 1).length >= 2)!;
  return { x: elbow.x + 0.5, y: elbow.y + 0.5 };
}
export function candy(p: Piece, u: number, dpr: number) {
  return layer((p.w + 0.4) * u, (p.h + 0.4) * u, dpr, (c) => {
    c.translate(u * 0.2, u * 0.2);
    const [hi, mid, base, dark, deep] = colors[p.color],
      w = u * p.w,
      h = u * p.h;
    const shape = outline(p, u, u * 0.044, u * 0.193),
      top = outline(p, u, u * 0.072, u * 0.172);
    c.save();
    c.translate(0, u * 0.048);
    c.shadowBlur = 0.061 * u * dpr;
    c.shadowOffsetY = u * 0.033 * dpr;
    c.shadowColor = '#9643067a';
    c.fillStyle = deep;
    c.fill(shape);
    c.restore();
    c.save();
    c.translate(0, u * 0.035);
    c.fillStyle = dark;
    c.fill(shape);
    c.restore();
    c.translate(0, -u * 0.028);
    c.fillStyle = blend(c, 0, 0, 0, h, hi, base, base);
    c.fill(shape);
    c.fillStyle = blend(c, 0, 0, w * 0.11, h, hi, mid, mid, base);
    c.fill(top);
    c.save();
    c.clip(top);
    c.lineWidth = u * 0.067;
    c.strokeStyle = '#fff6';
    c.stroke(top);
    c.translate(0, -u * 0.053);
    c.lineWidth = u * 0.115;
    c.strokeStyle = '#ffffff21';
    c.stroke(top);
    c.translate(0, u * 0.053);
    const rnd = rng(346 + p.color);
    for (let j = 0; j < p.cells.length * 205; j++) {
      const cell = p.cells[j % p.cells.length],
        x = cell.x + rnd(),
        y = cell.y + rnd();
      const r = (0.002 + rnd() ** 3 * 0.012) * u;
      dot(c, x * u, y * u, r, j % 4 === 0 ? dark + '34' : '#ffffff3f');
    }
    for (const q of p.cells) {
      if (
        !p.cells.some((a) => a.x === q.x && a.y === q.y - 1) &&
        !p.cells.some((a) => a.x === q.x - 1 && a.y === q.y)
      ) {
        const x = q.x * u,
          y = q.y * u;
        c.beginPath();
        c.moveTo(x + 0.186 * u, y + 0.267 * u);
        c.quadraticCurveTo(x + 0.19 * u, y + 0.165 * u, x + 0.3 * u, y + 0.165 * u);
        c.lineTo(x + 0.42 * u, y + 0.165 * u);
        c.lineCap = 'round';
        c.strokeStyle = '#ffffffb5';
        c.lineWidth = u * 0.055;
        c.stroke();
        dot(c, x + 0.513 * u, y + 0.16 * u, u * 0.026, '#ffffffad');
      }
      if (
        !p.cells.some((a) => a.y === q.y && a.x === q.x + 1) &&
        !p.cells.some((a) => a.y === q.y + 1 && a.x === q.x)
      )
        dot(c, (q.x + 0.798) * u, (q.y + 0.794) * u, 0.057 * u, '#ffffff45', 0.029 * u, -0.7);
    }
    const a = badge(p);
    mark(c, a.x * u, a.y * u + u * 0.022, p.color, u * 0.205, '#fff6');
    mark(c, a.x * u, a.y * u, p.color, u * 0.205, dark + 'b3');
    mark(c, a.x * u, a.y * u + u * 0.015, p.color, u * 0.18, base + 'bf');
    c.restore();
  });
}
export function tile(c: Pen, p: Piece, img: HTMLCanvasElement, u: number, lift = 0) {
  const x = (p.x - 0.2) * u,
    y = (p.y - 0.2) * u;
  c.drawImage(
    img,
    x - lift * u * 0.019,
    y - lift * u * 0.06,
    (p.w + 0.4 + lift * 0.038) * u,
    (p.h + 0.4 + lift * 0.038) * u,
  );
}

export function glowGate(c: Pen, b: Board, u: number, id: number, t: number) {
  const g = b.gates[id],
    a = outlet(b, id);
  c.save();
  c.translate(a.x * u, a.y * u);
  c.rotate(vertical(g) ? Math.PI / 2 : 0);
  const w = g.size * u * 0.89,
    h = u * 0.55;
  c.shadowColor = colors[id][1];
  c.shadowBlur = 15;
  c.globalAlpha = 0.75 + Math.sin(t * 11) * 0.24;
  rect(c, -w / 2, -h / 2, w, h, h * 0.31, '#fff3');
  c.strokeStyle = 'white';
  c.lineWidth = 3;
  c.stroke();
  star(c, -w * 0.44, -h * 0.43, u * 0.125, 'white');
  star(c, w * 0.435, h * 0.42, u * 0.08, 'white');
  c.restore();
}

const random = rng(145);
const grains = Array.from({ length: 2400 }, (_, i) => ({
  x: random(),
  y: random(),
  r: 0.008 + random() * 0.017,
  k: random(),
  s: random() - 0.5,
  i,
}));
export function cascade(c: Pen, b: Board, e: Pour, img: HTMLCanvasElement, u: number) {
  const p = e.piece,
    end = e.outlet,
    pct = e.age / e.duration,
    g = b.gates[p.color],
    v = vector(g);
  const a = colors[p.color],
    gold = e.combo >= 3;
  const width = vertical(g) ? p.w : p.h;
  const X = end.x * u,
    Y = end.y * u;
  const D = clamp(pct / 0.66, 0, 1);
  c.save();
  if (D < 1) {
    const x = (p.x + (v.x < 0 ? p.w * D : 0)) * u,
      y = (p.y + (v.y < 0 ? p.h * D : 0)) * u;
    c.beginPath();
    c.rect(x, y, u * p.w * (v.x ? 1 - D : 1), u * p.h * (v.y ? 1 - D : 1));
    c.clip();
    tile(c, p, img, u);
    c.globalAlpha = 0.4 * (1 - D);
    c.fillStyle = '#fffed2';
    c.fillRect(x, y, p.w * u, p.h * u);
  }
  c.restore();
  const glow = c.createRadialGradient(X, Y, 0, X, Y, u * 1.1);
  glow.addColorStop(0, '#fffde8');
  glow.addColorStop(0.42, gold ? '#ffd341bb' : a[0] + 'bd');
  glow.addColorStop(1, a[1] + '00');
  c.save();
  c.globalAlpha = clamp(1.4 - pct, 0, 1);
  dot(c, X, Y, u * 1.1, glow);
  c.restore();
  if (pct < 1.06) {
    const shades = [a[2], a[1], a[0], a[3], '#fffbd6', gold ? '#ffcf21' : a[1]];
    for (let i = 0; i < p.cells.length * 560; i++) {
      const q = grains[i],
        cell = p.cells[i % p.cells.length],
        x = p.x + cell.x + q.x,
        y = p.y + cell.y + q.y;
      const dist = ((end.x - x) * v.x + (end.y - y) * v.y - 0.23) / width;
      const f = (pct - dist * 0.61 + q.s * 0.15) / (0.31 + 0.09 * q.k);
      if (f < -0.085 || f >= 1) continue;
      const k = Math.max(0, f),
        t = k ** 1.52,
        bow = Math.sin(k * Math.PI) * (q.s * 0.5 + Math.sin(k * 6 + dist) * 0.085);
      const px = x + (end.x - x) * t + v.y * bow + q.s * 0.08;
      const py = y + (end.y - y) * t + v.x * bow + 0.13 * Math.sin(k * Math.PI);
      const r = q.r * u * (1.62 - t * 0.77);
      c.fillStyle = shades[Math.floor(q.k * 6)];
      c.fillRect(px * u - r, py * u - r, 2 * r, 2 * r);
    }
  }
  c.save();
  c.translate(X, Y);
  for (let i = 0; i < 135; i++) {
    const q = grains[i];
    const t = e.age / (0.22 + q.k * 0.48);
    if (t > 1) continue;
    const d = (1 - (1 - t) ** 3) * u * (0.25 + q.y * 1.04),
      x = Math.cos(q.x * 6.28) * d,
      y = Math.sin(q.x * 6.28) * d + u * t * (t - 0.57);
    const r = (1 - t) * u * q.r * 2.5;
    if (i % 9 === 0) star(c, x, y, r * 3, i % 2 ? '#fffbd8' : '#ffcd34');
    else dot(c, x, y, r, i % 4 === 0 ? 'white' : gold && i % 3 === 0 ? '#ffbc14' : a[i % 3]);
  }
  c.restore();
}
