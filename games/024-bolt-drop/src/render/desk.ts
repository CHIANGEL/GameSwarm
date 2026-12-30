import { TAU } from '../core/levels';
import { type Ctx, rect, gradient, line, disk, shadow, glint, poly, surface } from './paint';

function driver(c: Ctx, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.8);
  c.scale(size, size);
  shadow(c, 13, 9, '#7035186e', -4);
  rect(c, -9, -166, 18, 187, 3, gradient(c, -9, 0, 9, 0, '#696675', '#fffdeb', '#a3acba', '#646072'));
  rect(c, -13, -194, 26, 42, 6, gradient(c, -13, 0, 13, 0, '#4f5368', '#acb2c1', '#575565'));
  rect(c, -37, -8, 74, 191, 27, '#c45a0e');
  shadow(c);
  rect(
    c,
    -36,
    -11,
    72,
    185,
    26,
    gradient(c, -36, 0, 36, 0, '#ed7905', '#ffe359', '#ffb11e', '#ee7808', '#ffb01d'),
  );
  rect(
    c,
    -40,
    -18,
    80,
    28,
    11,
    gradient(c, -40, 0, 40, 0, '#cc5405', '#fff2a1', '#ffb213', '#d25405', '#ffa929'),
  );
  rect(c, -29, -27, 58, 15, 6, gradient(c, -30, 0, 30, 0, '#3d445c', '#9198a5', '#333451'));
  for (const i of [-26, -5, 20])
    rect(
      c,
      i - 6,
      26,
      13,
      124,
      7,
      gradient(c, i - 5, 0, i + 6, 0, '#b9470b', '#ed7605', '#ffb515'),
      '#ffec859e',
      2,
    );
  line(c, -22, -7, -8, -7, 4, '#fff7cb');
  line(c, -14, 27, -14, 93, 3, '#fffac2');
  c.restore();
}
function nut(c: Ctx, x: number, y: number, r: number, a: number) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.rotate(a);
  const p = poly(
    Array.from({ length: 6 }, (_, i) => ({ x: Math.cos((i * TAU) / 6), y: Math.sin((i * TAU) / 6) })),
    0.08,
  );
  shadow(c, r * 0.38, r * 0.24);
  c.fillStyle = '#765641';
  c.fill(p);
  shadow(c);
  c.fillStyle = gradient(c, -1, 0, 1, 0, '#998676', '#ffefd0', '#988679', '#756858', '#beaf96');
  c.fill(p);
  c.translate(0, -0.2);
  c.fillStyle = gradient(c, 0, -1, 0, 1, '#fff6dd', '#e3d5c4', '#c2b09c');
  c.strokeStyle = '#fff6da';
  c.lineWidth = 0.06;
  c.fill(p);
  c.stroke(p);
  disk(c, 0, 0, 0.5, gradient(c, 0, -0.4, 0, 0.5, '#78614c', '#cab399'), '#f8e8cc', 0.08);
  disk(c, 0, 0.1, 0.38, '#d59a64');
  c.restore();
}
function plant(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  shadow(c, 28, 14, '#763f1d62', 6);
  disk(c, 0, 0, 103, '#cc975d');
  shadow(c);
  disk(c, 0, -7, 102, gradient(c, -55, -73, 64, 82, '#fffbed', '#e9c496'));
  disk(c, 0, -7, 89, '#774732', '#fff5db', 4);
  for (let j = 0; j < 3; j++) {
    c.rotate(0.35);
    for (let i = 0; i < 9; i++) {
      c.rotate(TAU / 9);
      c.save();
      c.scale(1 - j * 0.28, 1 - j * 0.28);
      const h = 113 + Math.sin(i * 16) * 14;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-33, -28, -53, -76, 0, -h);
      c.bezierCurveTo(44, -78, 38, -32, 0, 0);
      shadow(c, 10, 5, '#41411977');
      c.fillStyle = gradient(c, -26, 2, 8, -h, '#287249', '#50a761', '#a4d762', '#dbeb80');
      c.fill();
      shadow(c);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-19, -55, 0, -h + 4);
      c.bezierCurveTo(34, -65, 23, -35, 0, 0);
      c.fillStyle = '#2a823d48';
      c.fill();
      c.beginPath();
      c.moveTo(-24, -63);
      c.quadraticCurveTo(-28, -81, -6, -h + 11);
      c.lineWidth = 3;
      c.strokeStyle = '#eafca698';
      c.stroke();
      c.restore();
    }
  }
  c.restore();
}
function plan(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.29);
  c.scale(s, s);
  shadow(c, 17, 7, '#88472540');
  rect(c, -180, -105, 350, 310, 10, '#fff9e9');
  shadow(c);
  rect(c, -173, -98, 336, 300, 7, gradient(c, 0, -90, 100, 130, '#91c7d1', '#64aac3'));
  for (let i = -160; i < 150; i += 22) line(c, i, -97, i, 190, 1, '#ffffff49');
  for (let i = -82; i < 190; i += 22) line(c, -173, i, 163, i, 1, '#ffffff49');
  c.save();
  c.translate(59, 2);
  c.rotate(0.4);
  rect(c, -71, -26, 142, 52, 12, '#ffffff18', '#fff6', 3);
  for (const dx of [-43, 43]) disk(c, dx, 0, 13, '#ffffff08', '#fffc', 3);
  line(c, -84, 40, 84, 40, 2, '#fffa');
  line(c, -71, 30, -71, 49, 2, '#fffa');
  line(c, 71, 30, 71, 49, 2, '#fffa');
  c.restore();
  c.translate(6, 155);
  c.rotate(0.9);
  shadow(c, 10, 6);
  rect(c, -12, -107, 24, 246, 2, gradient(c, -12, 0, 12, 0, '#ff9832', '#ffdc45', '#ffbf26', '#ee8038'));
  shadow(c);
  c.fillStyle = '#fdd099';
  c.fill(new Path2D('M-12 -106L0 -141L12 -106Z'));
  c.fillStyle = '#4e4355';
  c.fill(new Path2D('M-4 -130L0 -141L4 -130Z'));
  c.restore();
}
export function desk(w: number, h: number, dpr: number, mobile: boolean) {
  const c = surface(w, h, dpr);
  let seed = 26;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  c.fillStyle = gradient(c, w * 0.15, 0, w * 0.43, h, '#ffe4b4', '#ffda9f', '#fbc486');
  c.fillRect(0, 0, w, h);
  const unit = Math.max(90, h / 5.2);
  for (let top = -0.35 * unit; top < h; top += unit) {
    const y = top + unit;
    c.fillStyle = gradient(c, 0, top, 0, y, '#fff9d837', '#ffc67821', '#e7923b16');
    c.fillRect(0, top, w, unit);
    for (let j = 0; j < 95; j++) {
      const x = random() * (w + 260) - 260,
        b = top + random() * unit,
        l = 40 + random() * 380;
      c.beginPath();
      c.moveTo(x, b);
      c.bezierCurveTo(x + 0.46 * l, b + 8 * random() - 4, x + 0.7 * l, b + Math.sin(j) * 9, x + l, b);
      c.strokeStyle = j % 4 === 0 ? '#fff2c847' : '#c07b3114';
      c.lineWidth = random() * 1.6 + 0.35;
      c.stroke();
    }
    line(c, 0, y, w, y, 3, '#bb641326');
    line(c, 0, y + 2, w, y + 2, 2, '#ffedbcba');
  }
  const g = c.createRadialGradient(w / 2, h * 0.48, 10, w / 2, h * 0.48, Math.max(w, h) * 0.68);
  g.addColorStop(0, '#fff7d89c');
  g.addColorStop(0.63, '#ffe9ba26');
  g.addColorStop(1, '#c5692c45');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const r = Math.min(h / 720, w / 1200);
  if (!mobile && w > 1.27 * h) {
    plan(c, -10 * r, h - 60 * r, r);
    plant(c, w - 52 * r, 188 * r, r * 0.96);
    driver(c, w - 102 * r, h - 92 * r, r);
    nut(c, 103 * r, h * 0.45, 22 * r, 0.48);
    nut(c, 147 * r, h * 0.45 + 39 * r, 14 * r, 0.02);
    nut(c, w - 103 * r, h * 0.61, 19 * r, -0.4);
    glint(c, 82 * r, h * 0.45 - 18 * r, 8 * r);
  } else if (h > w * 1.62) {
    const u = w / 390;
    plant(c, 0, h - 23 * u, 0.54 * u);
    driver(c, w - 6 * u, h - 22 * u, 0.52 * u);
    nut(c, w - 49 * u, h - 35 * u, 12 * u, 0.16);
  }
  return c.canvas;
}
