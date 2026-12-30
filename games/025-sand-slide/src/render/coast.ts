import { type Pen, blend, dot, line, path, rng, star, rect, text, colors } from './paint';

function palm(c: Pen, x: number, y: number, k: number, flipped = false) {
  c.save();
  c.translate(x, y);
  c.scale(flipped ? -k : k, k);
  const leaf = 'M0 0 Q84 -67 201 3 Q156 -6 118 12 L127 3 L104 16 L65 24 L80 12 Q37 30 0 0';
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(pass ? 0 : 8, pass ? 0 : 19);
      c.rotate(i * 0.31 - 0.09);
      c.scale([1.38, 1.17, 1.25, 0.94, 1.06, 0.92][i], 1.12);
      if (!pass) path(c, leaf, '#01759022');
      else {
        path(c, leaf, blend(c, 35, 0, 157, -8, '#008979', '#29c479', '#b6ee59'));
        path(c, 'M0 0 Q123 -27 201 3 Q155 -6 118 12 L127 3 L104 16 L65 24 L80 12 Q37 30 0 0', '#007f654f');
        path(c, 'M0 0 Q103 -28 188 0 Q94 -20 0 0', '#e9ff9066');
      }
      c.restore();
    }
  c.restore();
}
export function shell(c: Pen, x: number, y: number, r: number, rot: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(r / 30, r / 30);
  dot(c, 3, 10, 32, '#cc733438', 21);
  for (let i = -3; i <= 3; i++) {
    c.save();
    c.translate(0, 19);
    c.rotate(i * 0.32);
    const l = 50 - i * i * 1.9;
    dot(c, 0, -l / 2, 9, blend(c, -8, 0, 9, 0, '#df8e73', '#ffccb0', '#fff2ca', '#f7ab86'), l / 2);
    dot(c, -2, -l * 0.8, 1.3, '#fffff0bd', l * 0.1);
    c.restore();
  }
  rect(c, -12, 15, 24, 7, 4, '#ffbb96');
  c.restore();
}
function fish(c: Pen, x: number, y: number, r: number, rot: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(r / 40, r / 40);
  const d =
    'M-6 -20 Q0 -55 8 -23 Q11 -12 26 -12 Q54 -10 29 3 Q15 10 22 24 Q32 48 8 29 Q0 21 -12 30 Q-31 45 -23 22 Q-17 6 -32 1 Q-55 -12 -27 -13 Q-9 -12 -6 -20Z';
  c.translate(2, 6);
  path(c, d, '#be773a60', '#be773a25', 6);
  c.translate(-2, -3);
  path(c, d, '#de6442');
  c.translate(0, -4);
  path(c, d, blend(c, 0, -33, 6, 29, '#ffbc70', '#ff8c4d', '#ff6551'));
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 4; i++) dot(c, -1, -8 - i * 6, 2.6 - i * 0.4, '#ffde97');
    dot(c, 7, -12, 1.5, '#ee7044');
    c.rotate(Math.PI * 0.4);
  }
  c.restore();
}
export function beach(c: Pen, w: number, h: number, wide: boolean) {
  const u = Math.min(w, h),
    rnd = rng(1323);
  rect(c, 0, 0, w, h, 0, blend(c, 0, 0, w * 0.18, h * 0.8, '#25bcd5', '#58dce0', '#9ef1de', '#ddffe5'));
  for (let i = 0; i < 155; i++) {
    const x = rnd() * w,
      y = rnd() * h * 0.75,
      s = (0.007 + rnd() * 0.05) * u;
    dot(c, x, y, s, '#ebffff28', s * 0.09, -0.15);
    if (i % 6 === 0) star(c, x, y, 3 + rnd() * 9, '#fffef4d9');
    if (i % 4 === 0) {
      dot(c, x, y, s * 0.28, '#eaffff2b');
      c.lineWidth = 1.2;
      c.strokeStyle = '#edffff7d';
      c.stroke();
      dot(c, x - s * 0.11, y - s * 0.15, s * 0.056, '#f4ffffc9');
    }
  }
  const shore = (x: number) =>
    h * (0.637 + 0.054 * Math.sin((x * 7.5) / w + 0.4) + 0.011 * Math.sin((x * 24) / w)) +
    Math.sin((x / u) * 54) * u * 0.005;
  for (const [offset, col] of [
    [-36, '#dafdfd5a'],
    [-15, '#ffffffe8'],
    [0, blend(c, 0, h * 0.6, 0, h, '#ffeecc', '#ffdc98', '#ffcb7a')],
  ] as const) {
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x < w + 4; x += 3) c.lineTo(x, shore(x) + (offset * u) / 650);
    c.lineTo(w, h);
    c.fillStyle = col;
    c.fill();
  }
  for (let i = 0; i < (w * h) / 360; i++) {
    const x = rnd() * w,
      y = shore(x) + rnd() * h * 0.43;
    dot(
      c,
      x,
      y,
      ((0.3 + rnd() ** 4 * 2.2) * u) / 680,
      rnd() > 0.46 ? '#e99c543d' : '#fffad883',
      rnd() * 1.6 + 0.4,
    );
    if (i % 7 === 0) dot(c, x, shore(x) - rnd() * u * 0.06, rnd() * u * 0.006, '#fffef3aa');
  }
  palm(c, -u * 0.096, -u * 0.093, u * 0.0015);
  palm(c, w + u * 0.092, -u * 0.087, u * 0.00137, true);
  fish(c, w * 0.068, h * 0.845, u * 0.061, -0.32);
  shell(c, w * 0.193, h * 0.935, u * 0.034, 0.36);
  fish(c, w * 0.946, h * 0.932, u * 0.033, 0.29);
  shell(c, w * 0.924, h * 0.748, u * 0.043, -0.36);
  if (wide) {
    shell(c, w * 0.029, h * 0.688, u * 0.03, -0.42);
    fish(c, w * 0.794, h * 0.902, u * 0.045, 0.67);
  }
}
export function title(c: Pen, x: number, y: number, size: number, stack: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.083);
  c.scale(size / 100, size / 100);
  const letters = [
    ['Sand', stack ? 0 : -103, stack ? -42 : 0],
    ['Slide!', stack ? 4 : 110, stack ? 38 : 0],
  ] as const;
  for (let j = 0; j < 4; j++)
    for (const [word, dx, dy] of letters) {
      const top = word === 'Sand';
      c.save();
      c.translate(dx, dy);
      c.rotate(top ? -0.042 : 0.025);
      const color = top
        ? blend(c, 0, -31, 0, 31, '#fff797', '#ffda46', '#ff9a16')
        : blend(c, 0, -29, 0, 34, '#bafffa', '#44e6e3', '#0bb3e5');
      if (j === 0) text(c, word, 0, 12, 96, '#087295', '#087295', 30);
      if (j === 1) text(c, word, 0, 1, 96, 'white', 'white', 26);
      if (j === 2) text(c, word, 0, 4, 96, '#07618b', '#07618b', 13);
      if (j === 3) text(c, word, 0, -1, 96, color, '#07618b', 9);
      c.restore();
    }
  star(c, stack ? -95 : -205, stack ? -73 : -31, 15, 'white');
  star(c, stack ? 112 : 216, stack ? 0 : -33, 11, 'white');
  c.restore();
}
export function crab(c: Pen, x: number, y: number, k: number, t: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  dot(c, 0, 27, 59, '#ba692b42', 9);
  c.translate(0, Math.sin(t * 3) * 1.4);
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(19 + j * 7, 20 - j * 5);
      path(c, 'M0 0 Q16 -12 17 7 Q10 0 0 9', '#e0512c');
      c.restore();
    }
    line(c, 34, 5, 54, -10, 8, '#db452e');
    c.translate(54, -10);
    c.rotate(0.25 + Math.sin(4 * t + dir) * 0.18);
    path(
      c,
      'M-17 -8 Q-18 -27 -3 -26 L3 -12 L9 -24 C33 -9 14 17 -4 12 Q-16 12 -17 -8',
      blend(c, 0, -24, 1, 13, '#ff9972', '#ff563f', '#d33733'),
    );
    dot(c, -10, -15, 3, '#ffffff9f', 5, 0.25);
    c.restore();
  }
  dot(c, 0, 1, 42, blend(c, 0, -25, 0, 26, '#ff9e62', '#ff5d46', '#de4436'), 26);
  dot(c, 0, 9, 31, '#ffb176', 16);
  for (const q of [-1, 1]) {
    dot(c, 17 * q, -17, 13, '#f75037', 16);
    dot(c, 17 * q, -18, 11, '#fffbee', 13);
    dot(c, 16 * q, -18, 6, '#512d34', Math.sin(t * 1.9) > 0.989 ? 1 : 8);
    dot(c, 16 * q - 2, -21, 2, '#fff');
    dot(c, 25 * q, 1, 5, '#ff7766', 3);
  }
  path(c, 'M-9 2 Q0 7 9 2 Q2 21 -8 5', '#662f31', '#662f31', 1);
  c.restore();
}
const flask =
  'M-22 -59 L-22 -46 C-22 -33 -48 -33 -48 -8 L-48 41 Q-48 62 -26 62 H26 Q48 62 48 41 L48 -8 C48 -33 22 -33 22 -46 L22 -59Z';
export function jar(
  c: Pen,
  x: number,
  y: number,
  k: number,
  layers: number[],
  total: number,
  t: number,
  fill = layers.length,
  stream = -1,
  sealed = true,
) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  dot(c, 0, 65, 54, '#97622938', 10);
  path(
    c,
    flask,
    blend(c, -50, 0, 50, 0, '#87d5dc', '#e8ffffa3', '#b4ffef60', '#ffffffe0', '#5dc7ce'),
    '#318fa998',
    5,
  );
  c.save();
  c.clip(new Path2D(flask));
  const rnd = rng(382);
  for (let j = Math.ceil(fill) - 1; j >= 0; j--) {
    const y0 = 58 - (100 * Math.min(j + 1, fill)) / total;
    const a = colors[layers[j]];
    c.beginPath();
    c.moveTo(-53, 70);
    for (let i = -53; i <= 53; i += 2)
      c.lineTo(i, y0 + Math.sin(i * 0.063 + j) * 3 + Math.sin(t * 3 + j + i * 0.1) * 0.7);
    c.lineTo(55, 70);
    c.fillStyle = blend(c, 0, y0 - 2, 0, y0 + 100 / total, a[0], a[1], a[2]);
    c.fill();
    for (let i = 0; i < 48; i++)
      dot(c, rnd() * 90 - 45, y0 + (rnd() * 95) / total, 0.4 + rnd(), i % 2 ? '#fff9' : '#78381f30');
  }
  if (stream >= 0) {
    const index = Math.min(layers.length - 1, Math.floor(fill));
    const surface = 58 - (100 * fill) / total;
    const a = colors[layers[index]];
    for (let j = 0; j < 68; j++) {
      const q = (t * 9 + j / 68) % 1;
      const y = -60 + q * (surface + 60);
      const x = (rnd() - 0.5) * (9 + 6 * q) + Math.sin(j) * 2;
      dot(c, x, y, 1 + rnd() * 2, a[j % 3]);
    }
    for (let j = 0; j < 32; j++) {
      dot(c, (rnd() - 0.5) * 64, surface - rnd() * 10, 1 + rnd() * 2, j % 3 ? a[1] : 'white');
    }
  }
  c.restore();
  path(c, flask, 'transparent', '#ffffffde', 3);
  line(c, -37, -8, -37, 20, 7, '#ffffffdb');
  dot(c, -37, 31, 3.4, '#ffffffdb');
  if (sealed) rect(c, -21, -72, 42, 21, 5, blend(c, -21, 0, 21, 0, '#aa572b', '#fed58e', '#b75b29'));
  rect(c, -29, -61, 58, 12, 5, '#60bfc9');
  rect(c, -29, -62, 58, 9, 5, '#e7ffff');
  line(c, -22, -59, -10, -59, 3, 'white');
  star(c, 35, -25, 9 + Math.sin(5 * t) * 3, 'white');
  if (stream >= 0) {
    line(c, -23, -56, 23, -56, 8, colors[stream][1]);
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4 + t * 4;
      star(c, Math.cos(angle) * 58, Math.sin(angle) * 61, 4 + (i % 4), '#fff8c1');
    }
  }
  c.restore();
}
