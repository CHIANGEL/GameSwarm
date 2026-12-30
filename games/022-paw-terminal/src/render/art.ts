// Vector artwork. Local coordinates keep character proportions independent of layout.
export const ink = '#15446d',
  white = '#fffef9',
  dark = '#182949';
export const paints = [
  ['#ffada0', '#ff534e', '#e42048', '#9e2447'],
  ['#97ebff', '#269cff', '#2464eb', '#16499e'],
  ['#fff59a', '#ffca22', '#fb8919', '#b9531a'],
  ['#b9ffcc', '#24db9a', '#00a890', '#087375'],
  ['#f1c5ff', '#bc79ff', '#8253e7', '#513699'],
];
export const spectrum = ['#ff5573', '#ff964b', '#ffdf39', '#43eb9b', '#3acfff', '#866bff', '#ec7aff'];
type Paint = string | CanvasGradient;
export class Pen {
  c: CanvasRenderingContext2D;
  constructor(canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    this.c.lineCap = this.c.lineJoin = 'round';
  }
  at(x: number, y: number, scale: number, draw: () => void, rotation = 0, sy = scale) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    if (rotation) c.rotate(rotation);
    c.scale(scale, sy);
    draw();
    c.restore();
  }
  fade(a: number, draw: () => void) {
    const before = this.c.globalAlpha;
    this.c.globalAlpha *= Math.max(0, Math.min(1, a));
    draw();
    this.c.globalAlpha = before;
  }
  grad(y: number, h: number, ...colors: string[]) {
    const g = this.c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  path(d: string, fill: Paint = '', stroke: Paint = '', width = 1) {
    const path = new Path2D(d),
      c = this.c;
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke(path);
    }
  }
  finish(fill: Paint, stroke: Paint, width: number) {
    if (fill) {
      this.c.fillStyle = fill;
      this.c.fill();
    }
    if (stroke) {
      this.c.strokeStyle = stroke;
      this.c.lineWidth = width;
      this.c.stroke();
    }
  }
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: Paint,
    stroke: Paint = '',
    width = 1,
  ) {
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, Math.max(0, r));
    this.finish(fill, stroke, width);
  }
  dot(x: number, y: number, r: number, fill: Paint, h = r, stroke: Paint = '', width = 1) {
    this.c.beginPath();
    this.c.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
    this.finish(fill, stroke, width);
  }
  text(
    t: string,
    x: number,
    y: number,
    size: number,
    fill: Paint = ink,
    outline = '',
    width = 3,
    max = 10000,
  ) {
    const c = this.c;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 ' + size + 'px Fredoka, sans-serif';
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = width;
      c.strokeText(t, x, y, max);
    }
    c.fillStyle = fill;
    c.fillText(t, x, y, max);
  }
  paw(x: number, y: number, r: number, color: Paint) {
    this.at(x, y, r / 12, () => {
      this.path('M-8 6Q-4 -3 0 -2Q4 -3 8 6Q10 12 1 10Q-10 13 -8 6', color);
      for (const a of [-1, 1]) {
        this.dot(a * 3.7, -7, 3, color, 4);
        this.dot(a * 10, -2, 2.6, color, 3.5);
      }
    });
  }
  star(x: number, y: number, r: number, color: Paint) {
    this.at(x, y, r / 10, () =>
      this.path('M0 -11 Q2 -2 10 0 Q2 2 0 11 Q-2 2 -10 0 Q-2 -2 0 -11', color),
    );
  }
}
function plane(g: Pen, color: number, capacity: number) {
  const [hi, base, low, line] = paints[color];
  const paint = g.grad(-16, 40, hi, base, low);
  const rim = g.grad(-9, 20, white, '#b4e1ee');
  // horizontal stabilizer, nacelles and swept wings
  g.path('M-9 32 L-28 38 Q-35 50 -24 50 L0 46 L24 50 Q35 50 28 38 L9 32Z', base, line, 2.5);
  for (const a of [-1, 1])
    g.at(
      0,
      0,
      a,
      () => {
        g.box(34, -9, 17, 32, 8, low, line, 2.5);
        g.box(34, -8, 17, 17, 8, rim);
        g.dot(42, -2, 6, ink, 4);
        g.path('M20 -13 L63 8 Q74 15 67 26 Q64 29 54 26 L17 17Z', paint, line, 2.6);
        g.path('M25 -9 L61 10 Q67 12 67 17', '', '#ffffff96', 3);
        g.path('M55 6 L60 9 L58 25 L53 24Z', white);
        g.dot(66, 17, 3, hi, 5);
      },
      0,
      1,
    );
  const tip = capacity === 8 ? -57 : capacity === 6 ? -53 : -49;
  g.path('M-28 -9 C-35 -58 35 -58 28 -9 L14 35 Q0 56 -14 35Z', low, line, 3);
  g.path(
    'M-30 -11 C-30 ' +
      (tip - 13) +
      ' 30 ' +
      (tip - 13) +
      ' 30 -11 Q28 14 13 37 Q0 51 -13 37 Q-28 14 -30 -11',
    g.grad(tip, 87, hi, base, base, low),
    line,
    2.5,
  );
  // glazed, smiling windscreen
  g.path(
    'M-25 -15 C-25 -43 25 -43 25 -15 C25 5 -25 5 -25 -15',
    g.grad(-35, 34, '#237fab', '#17345d', '#172442'),
    white,
    3,
  );
  g.path('M-20 -20 Q-16 -33 8 -30 Q-11 -27 -20 -20', '#c2f6ff');
  for (const a of [-1, 1]) {
    g.dot(11 * a, -15, 3.1, white, 5);
    g.dot(16 * a, -9, 3, '#ff92a5', 1.7);
    g.dot(24 * a, 2, 1.8, '#fffada', 3);
  }
  g.path('M-3 -11 Q0 -7 3 -11', '', white, 1.8);
  g.path('M-17 -37 Q-10 -43 0 -43', '', '#ffffffc9', 3);
  g.path('M-9 16 L0 7 L9 16 M-9 23 L0 14 L9 23', '', line, 4);
  g.path('M-9 14 L0 5 L9 14 M-9 21 L0 12 L9 21', '', white, 4);
  g.path('M-4 37 L0 26 L4 37 L4 46 Q0 51 -4 46 Z', hi, line, 2);
  // Wing capacity badges are visible even before docking.
  g.dot(-41, 11, 13.6, line, 13.6, white, 2);
  g.text(String(capacity), -41, 12, 21, white);
  g.paw(41, 11, 9, white);
}
function pet(g: Pen, s: number, col: number) {
  const vip = col < 0;
  const [hi, base, low, line] = paints[vip ? 2 : col];
  const fur = ['#fc9e3b', '#dc884a', '#ffefda', '#344c70', '#fffaff'][s];
  const ear = s === 2 ? '#987468' : fur;
  const edge = ['#944324', '#843c24', '#6f4855', '#183453', '#965b86'][s];
  const cream = '#fff7e6';
  const rainbow = g.c.createLinearGradient(-27, 0, 26, 0);
  spectrum.forEach((c, i) => rainbow.addColorStop(i / 6, c));
  for (const a of [-1, 1])
    g.at(
      0,
      0,
      a,
      () => {
        if (s === 4) {
          g.at(
            17,
            -24,
            1,
            () => {
              g.dot(0, 0, 10, fur, 23, edge, 2.4);
              g.dot(0, 0, 5, '#ffacc9', 17);
            },
            0.25,
          );
        } else if (s !== 3) {
          g.path('M12 -21 Q19 -35 28 -35 Q34 -33 30 -4Z', ear, edge, 2.5);
          g.path('M18 -20 L27 -30 L27 -12Z', '#ffada4');
        }
        g.dot(a === 1 ? 14 : 13, 34, 8, s === 3 ? '#ffac21' : cream, 6, edge, 2);
      },
      0,
      1,
    );
  g.dot(0, 21, 21, vip ? rainbow : g.grad(20, 15, hi, base, low), 15, edge, 2.6);
  g.paw(0, 29, 6, white);
  g.dot(0, 0, 34, g.grad(-22, 43, fur, fur, s === 4 ? '#ffd7e7' : fur), 26, edge, 2.7);
  if (s === 3) {
    g.dot(-11, 5, 17, white, 17);
    g.dot(11, 5, 17, white, 17);
  } else if (s === 2) {
    g.dot(-14, -1, 12, '#b18d7e', 13);
    g.dot(14, -1, 12, '#b18d7e', 13);
  } else if (s !== 4) {
    g.path('M-32 6 Q-24 15 -11 9 Q0 -2 11 9 Q24 15 32 6 Q28 25 0 25 Q-28 25 -32 6', cream);
    if (s === 1) g.path('M-9 -18 L-4 -1 L-7 10 L7 10 L4 -1 L9 -18Z', cream);
    for (const a of [-1, 1]) g.dot(a * 13, -8, 4, cream, 2);
  }
  for (const a of [-1, 1]) {
    g.dot(a * 21, 9, 5, '#ff988a', 3);
    g.dot(a * 14, 2, 4.1, dark, 5.2);
    g.dot(a * 14 - 1, 0, 1.5, white);
    if (s === 2) g.path('M' + a * 24 + ' 4 l' + a * 11 + ' -3 m0 10 l' + -a * 10 + ' -3', '', edge, 1.6);
    g.dot(a * 20, 25, 6, s === 3 ? fur : cream, 6, edge, 2);
  }
  if (s === 3) g.path('M-6 8 Q0 3 6 8 L0 14Z', '#ffac22', '#ee7619', 1.5);
  else {
    g.dot(0, 7, 4, s === 4 ? '#ee7597' : dark, 2.8);
    if (s === 0 || s === 1) g.dot(0, 15, 4, '#ff8191', 5, edge, 1.5);
    g.path('M-8 12 Q-4 16 0 10 Q4 16 8 12', '', dark, 2.1);
  }
  if (vip) {
    g.path(
      'M-31 -6 L31 -6 L28 4 Q23 17 9 10 Q4 8 3 -1 L-3 -1 Q-4 9 -12 11 Q-28 14 -31 -6',
      dark,
      '#ffe96b',
      2,
    );
    g.path('M-17 -2 L-23 4 M-10 -2 L-19 7 M19 -2 L12 5 M25 -2 L18 5', '', '#89d3ff', 3);
  }
  g.dot(0, -31, 5, hi, 4, line, 2);
  g.path(
    'M-25 -17 Q-24 -33 0 -33 Q24 -33 25 -17Z',
    vip ? rainbow : g.grad(-34, 18, hi, base, base),
    line,
    2.3,
  );
  g.path(
    'M-27 -16 Q-27 -20 -1 -20 Q28 -20 27 -16 Q25 -9 -1 -11 Q-26 -11 -27 -16',
    vip ? rainbow : low,
    line,
    2,
  );
  g.paw(0, -24, 7, white);
  g.path('M-19 -24 Q-15 -29 -10 -29', '', '#ffffffae', 2.3);
}

const cache = new Map<string, HTMLCanvasElement>();
function stamp(
  g: Pen,
  key: string,
  x: number,
  y: number,
  w: number,
  ratio: number,
  draw: (pen: Pen) => void,
) {
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = 320;
    sprite.height = 320 * ratio;
    const pen = new Pen(sprite);
    pen.at(160, 160 * ratio, 2, () => draw(pen));
    cache.set(key, sprite);
  }
  // Prefilter small sprites once. High-quality filtering on the whole surface
  // every frame is expensive on software renderers, particularly during capture.
  const transform = g.c.getTransform();
  const px = w * Math.hypot(transform.a, transform.b);
  if (px < 200) {
    const size = px < 100 ? 100 : 180;
    const mip = key + '/' + size;
    let small = cache.get(mip);
    if (!small) {
      small = document.createElement('canvas');
      small.width = size;
      small.height = size * ratio;
      const filter = small.getContext('2d')!;
      filter.imageSmoothingQuality = 'high';
      filter.drawImage(sprite, 0, 0, size, size * ratio);
      cache.set(mip, small);
    }
    sprite = small;
  }
  g.c.drawImage(sprite, x - w / 2, y - (w * ratio) / 2, w, w * ratio);
}
export function jet(g: Pen, col: number, capacity: number, x: number, y: number, w: number) {
  stamp(g, 'j' + col + capacity, x, y, w, 0.8, (p) => plane(p, col, capacity));
}
export function pal(g: Pen, s: number, color: number, x: number, y: number, w: number) {
  stamp(g, 'p' + s + ':' + color, x, y, w, 1.25, (p) => p.at(0, 0, 2, () => pet(p, s, color)));
}
