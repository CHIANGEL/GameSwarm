type Context = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
type Random = () => number;

function sequence(seed: number): Random {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function ramp(c: Context, x: number, y: number, x2: number, y2: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, x2, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function fill(c: Context, p: Path2D, paint: Paint, edge?: Paint, width = 1) {
  c.fillStyle = paint;
  c.fill(p);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(p);
  }
}

function rect(c: Context, x: number, y: number, w: number, h: number, paint: Paint) {
  c.fillStyle = paint;
  c.fillRect(x, y, w, h);
}

function pool(c: Context, x: number, y: number, rx: number, ry: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  rect(c, -1, -1, 2, 2, g);
  c.restore();
}

// Draw the silhouette outside the canvas and bring back only its soft shadow.
// Shadow offsets and blur are device pixels, independent of the current transform.
function cast(c: Context, shape: Path2D, color: string, dx: number, dy: number, blur: number) {
  c.save();
  c.translate(dx, dy);
  const m = c.getTransform();
  const offset = c.canvas.height * 2;
  c.setTransform(m.a, m.b, m.c, m.d, m.e, m.f - offset);
  c.shadowOffsetY = offset;
  c.shadowColor = color;
  c.shadowBlur = 2 * blur * Math.hypot(m.a, m.b);
  fill(c, shape, '#000');
  c.restore();
}

const limestone = ['#ffe9c5', '#fae1b8', '#f8dbad', '#fce6c0', '#fce3b9', '#fee7bc'];

// Each row shares a slightly uneven joint. Its width and depth grow towards the viewer.
function paving(c: Context, w: number, h: number, rand: Random) {
  rect(c, 0, 0, w, h, ramp(c, 0, 0, 0, h, '#dbbb91', '#d5b080', '#d6b182'));
  const scale = (y: number) => 1 + (0.64 * y) / h;
  const perspective = Math.min(0.64, (0.64 * h) / w);
  const project = (x: number, depth: number) => w / 2 + x * (1 + (perspective * depth) / h);
  const joint = (x: number, y: number) => y + 1.6 * Math.sin(x * 0.016 + y) + Math.sin(x * 0.042 - y);
  const weather = sequence(932);
  let row = 0;
  for (let y = -22; y < h + 4; row++) {
    const bottom = y + (45 + 9 * rand()) * scale(y) ** 2;
    const pitch = (87 * scale(y)) / (1 + (perspective * y) / h);
    let a = -(Math.ceil(w / pitch / 2) + (row % 2) * 0.5 + 0.5) * pitch;
    while (project(a, y) < w + 5) {
      const b = a + pitch * (0.88 + rand() * 0.24);
      const x0 = project(a, y),
        x1 = project(b, y);
      const x2 = project(b, bottom),
        x3 = project(a, bottom);
      const y0 = joint(x0, y),
        y1 = joint(x1, y);
      const y2 = joint(x2, bottom),
        y3 = joint(x3, bottom);
      const r = Array.from({ length: 4 }, () => 3 + rand() * 9);
      const chip = weather() < 0.36 ? 1.4 + weather() * 2.8 : 0;
      const u = 0.23 + weather() * 0.54;
      const cutX = x0 + (x1 - x0) * u,
        cutY = y0 + (y1 - y0) * u;
      const stone = (inset: number) => {
        const p = new Path2D();
        p.moveTo(x0 + r[0] + inset, y0 + inset);
        if (chip) {
          p.lineTo(cutX - 9, cutY + inset);
          p.lineTo(cutX - 3, cutY + inset + chip * 0.47);
          p.lineTo(cutX, cutY + inset + chip);
          p.lineTo(cutX + chip, cutY + inset);
        }
        p.lineTo(x1 - r[1] - inset, y1 + inset);
        p.quadraticCurveTo(x1 - inset, y1 + inset, x1 - inset, y1 + r[1] + inset);
        p.quadraticCurveTo(
          (x1 + x2) / 2 - inset + r[1] * 0.38 - 3,
          (y1 + y2) / 2,
          x2 - inset,
          y2 - r[2] - inset,
        );
        p.quadraticCurveTo(x2 - inset, y2 - inset, x2 - r[2] - inset, y2 - inset);
        p.quadraticCurveTo(
          (x2 + x3) / 2,
          (y2 + y3) / 2 + r[2] * 0.5 - 4 - inset,
          x3 + r[3] + inset,
          y3 - inset,
        );
        p.quadraticCurveTo(x3 + inset, y3 - inset, x3 + inset, y3 - r[3] - inset);
        p.lineTo(x0 + inset, y0 + r[0] + inset);
        p.quadraticCurveTo(x0 + inset, y0 + inset, x0 + r[0] + inset, y0 + inset);
        p.closePath();
        return p;
      };
      const mid = (x0 + x2) * 0.5;
      const face = limestone[Math.floor(rand() * limestone.length)];
      const gap = 0.42 + rand() * 0.64;
      fill(c, stone(gap), ramp(c, mid - 26, y, mid + 26, bottom, '#fff9e2', face, '#e0b887'));
      const tilt = (weather() - 0.5) * 105;
      fill(c, stone(gap + 2.3), ramp(c, mid - tilt, y, mid + tilt, bottom, face, face + 'c0', face + 'b8'));
      // Small mineral streaks and chips are sparse enough to leave the stage quiet.
      for (let i = 0; i < 3; i++) {
        const sx = x3 + (x2 - x3) * (0.14 + rand() * 0.72);
        const sy = bottom - (5 + rand() * (bottom - y - 10));
        const fleck = new Path2D();
        fleck.ellipse(sx, sy, 1 + rand() * 6, 0.4 + rand(), 0.39 - weather() * 1.3, 0, Math.PI * 2);
        fill(c, fleck, rand() < 0.5 ? '#fff8e358' : '#bc854424');
      }
      a = b;
    }
    y = bottom;
  }
  pool(c, w * 0.42, h * 0.32, w * 0.74, h * 0.64, '#fff5cf55');
  rect(c, 0, 0, w, h, ramp(c, 0, 0, w, 0, '#ad67381f', '#fff3bb00', '#fff3bb00', '#b0613423'));
}

// Tileable sandstone grain. The repeating tile stays small even on high-DPI displays.
function grain(c: Context, w: number, h: number) {
  const size = 256;
  const ctx =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })
      : document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const tile = ctx.canvas;
  tile.width = tile.height = size;
  const data = ctx.createImageData(size, size);
  const rand = sequence(204);
  const noise = Float32Array.from({ length: size * size }, () => rand() - 0.5);
  const sample = (x: number, y: number) => noise[(y & 255) * size + (x & 255)];
  for (let i = 0; i < noise.length; i++) {
    const x = i & 255,
      y = i >> 8;
    const n = noise[i] + 0.45 * (sample(x + 1, y) + sample(x, y + 1) + sample(x + 1, y - 1));
    const j = 4 * i;
    data.data[j] = n < 0 ? 132 : 255;
    data.data[j + 1] = n < 0 ? 72 : 253;
    data.data[j + 2] = n < 0 ? 18 : 237;
    data.data[j + 3] = Math.abs(n) * (n < 0 ? 15 : 28);
  }
  ctx.putImageData(data, 0, 0);
  c.fillStyle = c.createPattern(tile, 'repeat')!;
  c.fillRect(0, 0, w, h);
}

// Raised, segmented curbs around the paved stalls and little garden beds.
function curb(c: Context, x: number, y: number, rx: number, ry: number, garden: boolean, rand: Random) {
  const rim = garden ? 31 : 22;
  const island = new Path2D();
  island.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  cast(c, island, '#74432261', 5, 15, 6);
  cast(c, island, '#64351b63', 1, 12, 1.8);
  c.save();
  c.clip(island);
  if (garden) {
    rect(c, x, y - ry, rx, ry * 2, ramp(c, x + rx - 104, y, x + rx, y, '#60851e', '#a6bc38', '#657226'));
  } else {
    rect(c, x, 0, rx, ry, '#d0a07a');
    c.rotate(-0.4);
    for (let j = 0; j < 8; j++) {
      for (let k = -2; k < 5; k++) {
        const brick = new Path2D();
        brick.roundRect(k * 70 + (j % 2) * 35, j * 44, 69, 42.5, 5);
        fill(c, brick, rand() < 0.5 ? '#f6d6b1' : '#f7ceaa', '#ffecd085');
      }
    }
  }
  c.restore();

  const count = Math.ceil((Math.PI * (rx + ry)) / 4 / (garden ? 91 : 70));
  const step = Math.PI / (2 * count);
  const sector = (a: number, b: number, inset: number) => {
    const p = new Path2D();
    p.ellipse(x, y, rx - inset, ry - inset, 0, a, b);
    p.ellipse(x, y, rx - rim + inset, ry - rim + inset, 0, b, a, true);
    p.closePath();
    return p;
  };
  const start = garden ? -count : 0;
  const band = sector(start * step, Math.PI / 2, 0);
  c.save();
  c.translate(0, 10);
  fill(c, band, '#8e6540');
  c.restore();
  fill(c, band, '#92643c');
  for (let i = start; i < count; i++) {
    const a = i * step,
      b = a + step;
    if (x + rx * Math.max(Math.cos(a), Math.cos(b)) < -3) continue;
    const stone = sector(a + 0.003, b - 0.003, 0.5);
    const mid = (a + b) / 2;
    const sx = x + rx * Math.cos(mid),
      sy = y + ry * Math.sin(mid);
    c.save();
    c.translate(0, 9);
    fill(c, stone, ramp(c, sx, sy - 6, sx, sy + 10, '#dfbe98', '#ac805a'), '#9b7149');
    c.restore();
    const face = rand() < 0.5 ? '#edd6be' : '#f6e1c9';
    fill(c, stone, ramp(c, sx - 18, sy - 13, sx + 13, sy + 10, '#ffeed9', face, '#cfa885'), '#c39a76');
    fill(c, sector(a + 0.011, b - 0.011, 2.2), face, '#fff5dfb8', 1.6);
  }
}

function grass(c: Context, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  pool(c, 0, 1, 34, 12, '#91922d70');
  const blades = new Path2D(
    'M-3 1 Q-12 -7 -17 -5 Q-11 -10 -2 -2 Q-7 -10 -5 -15 Q1 -10 1 -2 Q6 -11 14 -11 Q8 -8 4 -1 Q10 -4 15 -2 Q10 -2 5 2Z',
  );
  fill(c, blades, ramp(c, 0, -13, 0, 2, '#d5df50', '#a3bb36', '#80822f'));
  c.restore();
}

function stall(c: Context, right: boolean, extra: number) {
  c.save();
  c.translate(extra, 123);
  c.rotate(-0.405);
  const lit = right ? '#ffce43' : '#ff695b';
  const shade = right ? '#df8e26' : '#c84035';
  const glow = right ? '#fff28c' : '#ffa887';
  const awning = new Path2D('M-310 -225 H61 L134 -76');
  for (let x = 134; x > -280; x -= 32) {
    awning.lineTo(x, -64);
    awning.bezierCurveTo(x, -43, x - 32, -43, x - 32, -64);
  }
  awning.closePath();
  cast(c, awning, '#613b3962', right ? -109 : 29, right ? 109 : 171, 3.5);
  const booth = new Path2D('M-300 -18 H109 V53 H-300Z');
  cast(c, booth, '#49233073', right ? -21 : 4, 14, 7);
  // Recessed woodwork and the alternating painted boards below the counter.
  rect(c, -300, -170, 380, 185, ramp(c, 0, -55, 0, 5, '#462326', '#693926', '#914924'));
  rect(c, -300, 3, 409, 49, '#7c3f24');
  for (let x = 104, j = 0; x > -280; x -= 23, j++) {
    const color = j % 2 ? '#ffe7ba' : right ? '#da5945' : '#53a9ba';
    rect(c, x - 23, 5, 23, 38, color);
  }
  rect(c, -300, 4, 405, 40, ramp(c, 0, 4, 0, 44, '#49211bec', '#612e2350', '#752f263a'));
  rect(c, -300, 43, 409, 10, ramp(c, 0, 43, 0, 53, '#b77141', '#8f492c', '#643320'));
  rect(c, 99, 3, 11, 49, ramp(c, 99, 0, 110, 0, '#b26b3d', '#904924', '#5f2c20'));
  const ledge = new Path2D();
  ledge.roundRect(-300, -7, 416, 16, 3);
  fill(c, ledge, ramp(c, 0, -7, 0, 9, '#dd9351', '#a75930', '#663321'));
  const top = new Path2D('M-300 -29 H86 L115 0 H-300Z');
  fill(c, top, ramp(c, 0, -27, 0, 0, '#8a4829', '#e29855'), '#f6ba7e');
  pool(c, 84, -9, 24, 9, '#5f241bbd');
  rect(c, 80, -94, 12, 86, ramp(c, 80, 0, 92, 0, '#c2743c', '#9e552d', '#6b351e'));
  rect(c, -300, -94, 406, 89, ramp(c, 0, -58, 0, -5, '#471f29b8', '#59233400'));

  // A continuous roof underneath the folds keeps the stripes joined at any pixel ratio.
  cast(c, awning, '#49202088', -6, 12, 5);
  fill(c, awning, '#e4be98');
  for (let x = 134, i = 0; x > -270; x -= 32, i++) {
    const light = i % 2 ? '#fff7e2' : lit;
    const dark = i % 2 ? '#dfc4a2' : shade;
    const shine = i % 2 ? '#fffef5' : glow;
    const valance = new Path2D(`M${x} -79 v15 c0 21 -32 21 -32 0 v-15Z`);
    fill(c, valance, ramp(c, x - 30, -78, x - 11, -47, light, dark), '#75362733');
    const panel = new Path2D(`M${x - 32} -76 l-70 -145 h32 l70 145 q-15 2 -32 0Z`);
    fill(c, panel, ramp(c, x - 28, -68, x - 2, -81, light, shine, light, light));
    c.strokeStyle = '#fff4cf8a';
    c.lineWidth = 2;
    c.stroke(new Path2D(`M${x - 31} -77 q15 1.7 30 0`));
  }
  c.restore();
}

const silk = [
  ['#ff9584', '#f55b50', '#bf3d39'],
  ['#71cefa', '#3d9fe1', '#3065b0'],
  ['#ffe679', '#ffbe32', '#e48519'],
  ['#7aead4', '#20b7ad', '#1b827f'],
];

function bunting(c: Context, right: boolean, extra: number) {
  const end = 243 + extra * 1.44;
  const n = Math.ceil(end / 46);
  const y = (x: number) => 94 - (34 * x) / end - 77 * (x / end) ** 2;
  const flags = new Path2D();
  const cord = new Path2D();
  cord.moveTo(-55, y(-55));
  const colors = right ? [0, 1, 2, 0, 3, 1, 2, 0] : [2, 3, 1, 0, 2, 1, 3, 0];
  for (let i = n; i >= 0; i--) {
    const x = end - 46 * i;
    cord.lineTo(x, y(x));
    flags.moveTo(x - 4, y(x - 4));
    flags.lineTo(x - 41, y(x - 41));
    flags.quadraticCurveTo(x - 28, y(x) + 30, x - 21, y(x) + 54);
    flags.closePath();
  }
  c.save();
  c.transform(1, 0, 0.23, 1, right ? -21 : 22, right ? 108 : 154);
  cast(c, flags, '#6441394a', 0, 0, 2.8);
  c.lineWidth = 3;
  c.strokeStyle = '#80563531';
  c.stroke(cord);
  c.restore();
  c.lineCap = 'round';
  c.lineWidth = 4.4;
  c.strokeStyle = '#80483287';
  c.stroke(cord);
  c.lineWidth = 2.8;
  c.strokeStyle = '#fff2c7';
  c.stroke(cord);
  for (let i = 0; i <= n; i++) {
    const x = end - i * 46;
    const [hi, color, low] = silk[colors[i % colors.length]];
    const tip = x - 19 + Math.sin(7 * i) * 7;
    const depth = y(x - 23) + 40;
    const a = x - 4,
      b = x - 42;
    const flag = new Path2D();
    flag.moveTo(b, y(b) - 1);
    flag.lineTo(a, y(a) - 1);
    flag.quadraticCurveTo(a - 8, y(a) + 18, tip + 1, depth - 1);
    flag.quadraticCurveTo(tip, depth + 1, tip - 1, depth - 1);
    flag.quadraticCurveTo(b + 9, y(b) + 13, b, y(b) - 1);
    fill(c, flag, ramp(c, b + 3, y(b), a, y(a) + 22, color, hi, color, low), '#8245296b');
    c.strokeStyle = '#fff5c8a1';
    c.lineWidth = 1.5;
    const hem = new Path2D();
    hem.moveTo(b + 1, y(b));
    hem.lineTo(a - 1, y(a));
    c.stroke(hem);
  }
}

function sprig(c: Context, x: number, y: number, size: number, rand: Random, bloom = false) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  pool(c, 3, 3, 29, 13, '#77421a86');
  const blade = new Path2D('M0 0 Q-13 -14 0 -33 Q13 -12 0 0');
  const fold = new Path2D('M0 0 Q-13 -14 0 -33 Q-2 -11 0 0');
  for (let i = 0; i < 7; i++) {
    c.save();
    c.rotate(i * 2.4 + rand() * 0.56);
    c.scale(0.6 + rand() * 0.6, 0.5 + rand() * 0.67);
    fill(c, blade, ramp(c, 0, 0, 0, -33, '#476320', '#87aa22', '#bad43d'), '#496a204a');
    fill(c, fold, ramp(c, 0, 0, 0, -33, '#51811c', '#a6ca32', '#e6ed66'));
    c.restore();
  }
  if (bloom) {
    pool(c, 2, 4, 14, 14, '#744826ab');
    const petal = new Path2D();
    petal.ellipse(0, -6, 4, 6, 0, 0, 2 * Math.PI);
    const white = ramp(c, 0, 0, 0, -11, '#ecb359', '#fff8db', '#ffffff');
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      fill(c, petal, white);
    }
    const pistil = new Path2D();
    pistil.arc(0, 0, 5, 0, Math.PI * 2);
    fill(c, pistil, ramp(c, -1, -4, 1, 5, '#fff97c', '#ffc510', '#e16a12'));
  }
  c.restore();
}

// Soft leaf shadows from just outside the frame, strongest near the bottom corners.
function dapple(c: Context, h: number, extra: number, right: boolean) {
  const rand = sequence(right ? 253 : 875);
  const patch = new Path2D();
  const breadth = (right ? 96 : 152) + extra;
  for (let i = 0; i < 17; i++) {
    const x = rand() * breadth;
    const y = h - rand() * (breadth - x) * 1.5;
    for (let j = 0; j < 4; j++) {
      const angle = j * 1.7 + rand();
      const leaf = new Path2D();
      leaf.ellipse(
        x + 18 * Math.cos(angle),
        y + 20 * Math.sin(angle),
        13 + 16 * rand(),
        7 + 6 * rand(),
        angle,
        0,
        Math.PI * 2,
      );
      patch.addPath(leaf);
    }
  }
  cast(c, patch, '#77462e27', -18, 26, 6);
}

function garden(c: Context, h: number, extra: number, right: boolean, rand: Random) {
  const y = h * (right ? 0.705 : 0.689);
  const rx = h * 0.16,
    ry = h * 0.22;
  const reach = 48 + extra;
  const x = reach - rx;
  curb(c, x, y, rx, ry, true, rand);
  const length = Math.acos(-x / rx);
  for (let a = -length + 0.08; a < length; a += 36 / ry) {
    const edge = x + (rx - 45) * Math.cos(a);
    const cy = y + (ry - 38) * Math.sin(a);
    for (let px = edge - 37; px > -25; px -= 39) {
      sprig(c, px, cy + rand() * 21, 0.85 + rand() * 0.65, rand, rand() < 0.15);
    }
    sprig(c, edge, cy, 0.74 + rand() * 0.48, rand, rand() < 0.34);
  }
  sprig(c, 2 + extra * 0.28, h - 5, 1.28, rand, !right);
  sprig(c, 33 + extra * 0.24, h + 3, 0.69, rand, right);
}

/** Static, edge-to-edge backdrop. Coordinates stay in the caller's logical pixels. */
export function plaza(c: CanvasRenderingContext2D, w: number, h: number) {
  if (!(w > 0 && h > 0)) return;
  c.save();
  const bounds = new Path2D();
  bounds.rect(0, 0, w, h);
  c.clip(bounds);
  const unit = Math.min(w / 756, h / 950);
  const width = w / unit,
    height = h / unit;
  const extra = Math.max(0, Math.min(96, (width - 756) * 0.12));
  c.scale(unit, unit);
  c.lineJoin = 'round';
  paving(c, width, height, sequence(350));
  for (const right of [false, true]) {
    c.save();
    if (right) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    const rand = sequence(right ? 198 : 21);
    curb(c, extra - 98, -4, 283, 230, false, rand);
    garden(c, height, extra, right, rand);
    dapple(c, height, extra, right);
    grass(c, extra + (right ? 95 : 137), right ? 178 : 139, right ? 0.66 : 0.91);
    stall(c, right, extra);
    bunting(c, right, extra);
    c.restore();
  }
  grain(c, width, height);
  c.restore();
}
