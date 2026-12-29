// Art coordinates are centered on the solid, with a 100-unit nominal diameter.
type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
type Shape = string | Path2D;
const tau = 2 * Math.PI;
const scale = 2;
const frame = 108;
const shadowFrame = 128;

function colors(g: CanvasGradient, stops: string[]) {
  stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop));
  return g;
}

function linear(c: Pen, x: number, y: number, u: number, v: number, ...stops: string[]) {
  return colors(c.createLinearGradient(x, y, u, v), stops);
}

function radial(c: Pen, x: number, y: number, r: number, ...stops: string[]) {
  return colors(c.createRadialGradient(x, y, 0, x, y, r), stops);
}

function oval(x: number, y: number, w: number, h = w, tilt = 0) {
  const p = new Path2D();
  p.ellipse(x, y, w, h, tilt, 0, tau);
  return p;
}

function fill(c: Pen, shape: Shape, color: Paint) {
  const p = typeof shape === 'string' ? new Path2D(shape) : shape;
  c.fillStyle = color;
  c.fill(p);
  return p;
}

function stroke(c: Pen, shape: Shape, color: Paint, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(typeof shape === 'string' ? new Path2D(shape) : shape);
}

// The shadow of the exterior, clipped inside the contour, follows even concave bevels.
function edge(c: Pen, p: Path2D, dx: number, dy: number, blur: number, color: string) {
  const outside = new Path2D(p);
  outside.rect(-100, -100, 200, 200);
  c.save();
  c.clip(p);
  // Keep the caster itself outside the clip to avoid a bright 1 px seam.
  c.translate(-200, 0);
  c.shadowColor = color;
  c.shadowBlur = scale * blur;
  c.shadowOffsetX = scale * (dx + 200);
  c.shadowOffsetY = scale * dy;
  c.fillStyle = '#000';
  c.fill(outside, 'evenodd');
  c.restore();
}

function glint(c: Pen, x: number, y: number, w: number, h: number, tilt = -0.55) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(w, h);
  fill(c, oval(0, 0, 2.4), radial(c, 0, 0, 2.4, '#ffffffc0', '#ffffff37', '#ffffff00'));
  fill(c, oval(0, 0, 1), linear(c, 0, -1, 0, 1, '#fff', '#ffffff50'));
  c.restore();
}

// Soft tips and short fillets in the valleys keep the star legible in a tray.
function star() {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * tau) / 10,
      r = i % 2 ? 33 : 55.75;
    return [r * Math.sin(a), 4.4 - r * Math.cos(a) * 0.97];
  });
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const [x, y] = points[i],
      [ax, ay] = points[(i + 9) % 10],
      [bx, by] = points[(i + 1) % 10];
    const f = i % 2 ? 0.16 : 0.34;
    const u = x + (ax - x) * f,
      v = y + (ay - y) * f;
    if (i) p.lineTo(u, v);
    else p.moveTo(u, v);
    p.quadraticCurveTo(x, y, x + (bx - x) * f, y + (by - y) * f);
  }
  p.closePath();
  return p;
}

function hole(c: Pen, x: number, y: number, r: number, dark: string, wall: string) {
  const lip = oval(x, y, r + 1.3, r + 0.9);
  fill(c, lip, linear(c, x, y - r, x, y + r, dark + '88', wall, '#fff7d5de'));
  const bore = fill(c, oval(x, y, r, r * 0.94), linear(c, x, y - r, x, y + r, dark, dark, wall));
  edge(c, bore, 1, 2, 1.5, '#2a061270');
  stroke(
    c,
    `M${x - r * 0.7} ${y + r * 0.53} q${r * 0.55} ${r * 0.68} ${r * 1.25} ${r * 0.23}`,
    '#ffccad70',
    0.8,
  );
}

const buttonMaterials = {
  star: ['#ff9c87', '#ff7164', '#ff4f55', '#f22f42', '#bb1a30', '#78131e'],
  heart: ['#d4fa6f', '#86df4e', '#41c755', '#13a363', '#087359', '#044536'],
  bloom: ['#ffcd66', '#ff9c37', '#ff771d', '#ee4813', '#ba3514', '#7e200d'],
};

function button(c: Pen, kind: keyof typeof buttonMaterials) {
  const [light, mid, base, low, side, dark] = buttonMaterials[kind];
  const p =
    kind === 'star'
      ? star()
      : kind === 'heart'
        ? new Path2D(
            'M0 -29 C-20 -57 -55 -38 -48 -9 C-44 10 -21 32 -6 42 Q0 46 6 42 C21 32 44 10 48 -9 C55 -38 20 -57 0 -29Z',
          )
        : new Path2D(
            'M0 -32 C14 -57 42 -40 31 -17 C54.5 -17 54.5 17 31 17 C42 40 14 57 0 32 C-14 57 -42 40 -31 17 C-54.5 17 -54.5 -17 -31 -17 C-42 -40 -14 -57 0 -32Z',
          );
  c.translate(-1.2, kind === 'heart' ? -4.5 : -4);
  const band = linear(c, -48, -5, 48, 5, side, base, low, side, low, side, dark);
  for (let i = 8; i >= 1; i--) {
    c.save();
    c.translate(i * 0.3, i);
    fill(c, p, band);
    if (i > 4) {
      c.globalAlpha = (i - 4) ** 2 / 30;
      fill(c, p, dark);
    }
    c.restore();
  }
  fill(c, p, radial(c, -24, -34, 87, light, mid, base, low));
  edge(c, p, -2.3, -3, 4.8, dark + '92');
  edge(c, p, 2, 3, 4, '#fff3bfc5');
  edge(c, p, 1, 1, 1.5, '#fffef29a');
  stroke(c, p, linear(c, -24, -42, 24, 41, low + '90', side + '77', dark + '42'), 0.75);

  const inset = new Path2D();
  if (kind === 'bloom') {
    inset.addPath(oval(0, 0, 24));
  } else {
    inset.addPath(p, new DOMMatrix().scale(0.755, 0.755));
  }
  stroke(c, inset, linear(c, -10, -34, 10, 34, '#fffada22', '#fff4ce86'), 3.7);
  fill(
    c,
    inset,
    radial(c, -18, -22, 64, kind === 'bloom' ? '#ffdd60' : mid, kind === 'bloom' ? '#ffae27' : base, low),
  );
  stroke(c, inset, linear(c, 0, -32, 0, 32, side, low, side + '88'), 1.55);
  edge(c, inset, 1.2, 2, 2.8, dark + '98');
  edge(c, inset, -1, -1.5, 2, '#fff4b672');
  if (kind === 'star') {
    for (const x of [-8.9, 8.9]) for (const y of [-8.1, 8.1]) hole(c, x, y + 1.5, 4.85, dark, low);
    glint(c, -4.6, -38.6, 4.1, 1.1, -0.95);
    glint(c, -36, -12, 5.2, 1.15, -0.15);
  } else {
    hole(c, -9.7, -1, 5.7, dark, low);
    hole(c, 9.7, -1, 5.7, dark, low);
    if (kind === 'heart') {
      glint(c, -36, -33, 6.3, 1.7);
      glint(c, 16, -35, 4, 1.3);
    } else {
      glint(c, -27, -35, 5.4, 1.8);
      glint(c, -42, -9, 3.8, 1.5);
    }
  }
}

function pinwheel(c: Pen) {
  // The four returns tuck under the next sail. Draw them all before the bright folds.
  const back = new Path2D('M-5 -48 L18 -33 Q24 -29 22 -19 L19 3 L-2 3Z');
  const crease = 'M-2 1 Q-5 -11 -6 -47 Q-6 -49.5 -4 -48.5 L18 -33 Q22 -30 21 -27';
  const curl = ' C19 -19 1 -22 1 3';
  const fold = new Path2D(crease + curl + 'Z');
  c.translate(-0.4, -0.8);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(1.2, 2.1);
    c.rotate((i * Math.PI) / 2);
    fill(c, back, '#c56c0d');
    fill(c, fold, '#d88a12');
    c.restore();
  }
  for (let i = 0; i < 4; i++) {
    fill(c, back, linear(c, 9, -22, 16, -2, '#a55408', '#dd8904', '#ffc407', '#ffdf39'));
    c.rotate(Math.PI / 2);
  }
  for (let i = 0; i < 4; i++) {
    const shades =
      i === 1 || i === 2
        ? ['#ffea57', '#ffdb21', '#ffbd02', '#ffe44a']
        : ['#fffa99', '#ffed53', '#ffda19', '#fff585'];
    fill(c, fold, linear(c, -8, -34, 14, -17, ...shades));
    stroke(c, crease, '#fffec3c9', 1.15);
    stroke(c, 'M21 -27' + curl, '#fff7a381', 0.9);
    c.rotate(Math.PI / 2);
  }
  fill(c, oval(2, 3, 16), radial(c, 2, 3, 16, '#682308de', '#9c3d0888', '#9c3d0800'));
  fill(c, oval(1, 1.5, 8), '#b7660d');
  fill(c, oval(0, 0, 8), radial(c, -3, -4, 12, '#fff9af', '#ffca45', '#ef8c10', '#d5700c'));
  glint(c, -3, -4, 2.6, 1.3);
}

function duck(c: Pen) {
  // Belly, breast and upturned tail are one continuous silhouette.
  const body = fill(
    c,
    'M-23 -7 C-48 0 -42 36 -21 44 C-8 50 22 49 36 38 C49 28 53 3 45 -10 Q42 -15 37 -9 C28 2 20 -2 4 -5Z',
    radial(c, -22, 5, 66, '#baffff', '#59e1e9', '#26bfcb', '#1594ab', '#126183'),
  );
  c.save();
  c.clip(body);
  fill(c, oval(40, -7, 36, 45), radial(c, 40, -7, 35, '#7ffbff', '#23c8cf', '#1daec800'));
  fill(c, oval(3, 48, 45, 13), linear(c, 0, 35, 0, 49, '#09396100', '#123e65a1'));
  fill(c, oval(-10, -6, 35, 19), radial(c, -9, -10, 26, '#06486b', '#0b628cb3', '#208ba000'));
  c.restore();
  edge(c, body, -2.6, -4.4, 5.5, '#0b4056b3');
  edge(c, body, 2, 2, 3.8, '#dcfffba0');
  stroke(c, body, '#10678666', 0.75);
  glint(c, -29, 8, 4.4, 1.8, -1);

  // A rolled leading edge and overlapping feather tips on the near wing.
  const wing = new Path2D(
    'M-11 14 C-6 2 20 12 33 0 C38 8 34 15 30 18 Q34 18 36 15 Q36 23 26 26 Q29 27 33 25 C24 39 -20 43 -11 14Z',
  );
  c.save();
  c.shadowColor = '#03486999';
  c.shadowBlur = 4 * scale;
  c.shadowOffsetY = scale * 3;
  fill(c, wing, radial(c, -5, 10, 42, '#91f7fa', '#43d5e2', '#26becb', '#1498ae'));
  c.restore();
  edge(c, wing, -1, -2.5, 3.5, '#077b9d90');
  edge(c, wing, 1, 1.5, 2.5, '#a8ffffaa');
  stroke(c, 'M14 21 Q24 21 31 17 M17 28 Q24 28 28 25', '#1285a956', 1.1);
  glint(c, -5.5, 14, 3.8, 1.9, -0.9);

  const head = fill(
    c,
    'M-27 -4 C-43 -14 -39 -44 -17 -48 C4 -52 20 -30 9 -10 Q6 -5 13 -3 C5 3 -15 4 -27 -4Z',
    radial(c, -22, -38, 43, '#baffff', '#5ae4eb', '#2dc3d3', '#1595ae', '#135a79'),
  );
  edge(c, head, -1, -2.5, 3.4, '#0d587167');
  edge(c, head, 1, 1.4, 2.6, '#b9ffffff');
  glint(c, -23, -40, 4.7, 2.7);
  fill(c, oval(-16, -35, 1.35), '#eaffffba');

  const eye = oval(-21, -26, 4.7, 6.25, -0.09);
  stroke(c, eye, linear(c, -21, -32, -21, -20, '#07879b', '#a5fcff'), 2);
  fill(c, eye, linear(c, -21, -32, -21, -20, '#172439', '#082239', '#2a5371'));
  fill(c, oval(-22.4, -28.3, 1.6, 1.95), '#ffffff');
  fill(c, oval(-19.7, -23.5, 0.86), '#b1e9ff');

  fill(c, oval(-32, -13, 10, 6, 0.35), radial(c, -35, -13, 10, '#284052c9', '#13455f00'));
  const jaw = fill(
    c,
    'M-47 -20 C-46 -9 -31 -7 -27 -15 L-31 -20Z',
    linear(c, -40, -18, -40, -10, '#b33b0b', '#ff9524', '#d75413'),
  );
  stroke(c, jaw, '#a33f1399', 0.85);
  fill(c, 'M-49 -22 Q-45 -14 -30 -14 Q-26 -14 -26 -17Z', '#8e3412');
  const bill = fill(
    c,
    'M-49.5 -25 Q-43 -22 -37 -25 Q-34 -27 -32 -23 Q-30 -19 -26 -18 C-29 -12 -51 -17 -49.5 -25Z',
    linear(c, -38, -25, -40, -15, '#fff687', '#ffb62e', '#ff7816', '#cd5206'),
  );
  stroke(c, bill, '#cf6406b5', 0.9);
  stroke(c, 'M-46 -23 Q-41 -22 -36 -24', '#ffed97', 1.4);
}

function bell(c: Pen) {
  const loop = oval(0, -37, 10, 10);
  stroke(c, loop, '#61218d', 6.2);
  stroke(c, loop, linear(c, -4, -46, 4, -31, '#e199ff', '#aa50f6', '#7426bf'), 5);
  stroke(c, 'M-10 -39 C-9 -47 -1 -52 7 -46', '#ffe2ffba', 1.6);

  const lower = fill(
    c,
    'M-41 5 L41 5 Q40 23 34 30 L17 45 Q1 55 -17 45 L-34 30 Q-40 22 -41 5Z',
    linear(c, -23, 2, 15, 43, '#b66fff', '#9140e5', '#6324ac'),
  );
  c.save();
  c.clip(lower);
  fill(
    c,
    'M-38 2 L-14 5 L-9 45 L-18 45 L-41 28Z',
    linear(c, -36, 2, -16, 40, '#c288ff', '#a952fa', '#7e2bd7'),
  );
  fill(c, 'M14 2 L38 5 L30 36 L10 45Z', linear(c, 15, 5, 27, 41, '#8731c6', '#6822b7', '#471781'));
  fill(c, 'M37 1 L44 2 L44 30 L24 41Z', '#46107293');
  fill(c, 'M-42 0H42V22H-42Z', linear(c, 0, 7, 0, 19, '#3b096dab', '#5e159900'));
  c.restore();
  edge(c, lower, -1, -2.2, 3.8, '#390967ad');
  edge(c, lower, 2, 0, 2, '#ffc1ff95');
  stroke(c, 'M0 41 L0 48.5', '#3c0c66', 2.8);
  const slot = oval(0, 40.5, 5.7, 5.4);
  stroke(c, slot, linear(c, 0, 35, 0, 46, '#57157c', '#d288ff'), 1.8);
  fill(c, slot, linear(c, 0, 35, 0, 46, '#220438', '#410762'));

  const cap = fill(
    c,
    'M-41 4 Q-41 -4 -36 -11 L-19 -27 Q-13 -32 0 -32 Q13 -32 19 -27 L36 -11 Q41 -4 41 4Z',
    linear(c, -39, -16, 40, -9, '#df91ff', '#c671ff', '#b760fb', '#9739ea', '#7825bc'),
  );
  c.save();
  c.clip(cap);
  fill(c, 'M-13 -32 L-16 4 L-36 4 L-32 -14Z', linear(c, -28, -25, -26, 4, '#ffe0ff', '#db93ff', '#c67aff'));
  fill(c, 'M-13 -32 L13 -32 L17 4 L-16 4Z', linear(c, 0, -32, 0, 3, '#e19aff', '#cb78ff', '#b55bff'));
  fill(c, 'M13 -32 L32 -15 L36 3 L17 4Z', linear(c, 14, -27, 26, 3, '#c96bff', '#a741f3'));
  stroke(c, 'M-13 -30 L-16 0', '#fff2ff54', 1.4);
  c.restore();
  edge(c, cap, 2, 2.2, 2.8, '#ffdeffe0');
  edge(c, cap, -2, 0, 2.6, '#6a149ab0');
  glint(c, -21, -22, 5.4, 1.4, -0.74);

  const ridge = fill(
    c,
    'M-44 3 Q-44 -1 -39 -2 Q0 -9 39 -2 Q44 -1 44 3 L44 9 Q43 12 40 11 Q0 4 -40 11 Q-44 12 -44 8Z',
    linear(c, -44, 0, 44, 0, '#ba61fa', '#e69cff', '#ce7bff', '#bb5cff', '#9031e4', '#7825b0'),
  );
  edge(c, ridge, -1, -2.4, 1.8, '#501087ad');
  edge(c, ridge, 1, 2, 1.5, '#ffe5ffb0');
  stroke(c, 'M-41 1 Q-18 -3 6 -3', '#fce8ff88', 1.1);
}

const painters = [
  (c: Pen) => button(c, 'star'),
  pinwheel,
  duck,
  bell,
  (c: Pen) => button(c, 'heart'),
  (c: Pen) => button(c, 'bloom'),
];

function surface(width: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = width;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

function bake(kind: number) {
  const c = surface(frame * scale);
  c.scale(scale, scale);
  c.translate(frame / 2, frame / 2);
  c.lineJoin = c.lineCap = 'round';
  painters[kind](c);

  // Downsample once. The game draws the same piece from HUD to pile to tiny tray.
  const faces = [c.canvas];
  for (let i = 1; i <= 3; i++) {
    const width = faces[i - 1].width / 2;
    const smaller = surface(width);
    smaller.drawImage(faces[i - 1], 0, 0, width, width);
    faces.push(smaller.canvas);
  }

  // Separate silhouette so the cast shadow stays lower right during a spin.
  const shadow = surface(shadowFrame);
  const pad = (shadowFrame - frame) / 2;
  shadow.shadowColor = '#52240764';
  shadow.shadowBlur = 5;
  shadow.shadowOffsetX = shadowFrame;
  shadow.drawImage(faces[1], pad - shadowFrame, pad);
  return { faces, shade: shadow.canvas };
}

const cache: ReturnType<typeof bake>[] = [];

export function toy(
  ctx: CanvasRenderingContext2D,
  kind: number,
  x: number,
  y: number,
  size: number,
  rotation = 0,
) {
  if (!painters[kind] || size <= 0) return;
  const { faces, shade } = (cache[kind] ??= bake(kind));
  const m = ctx.getTransform();
  const pixels = size * Math.hypot(m.a, m.b);
  const face = faces[pixels > 100 ? 0 : pixels > 50 ? 1 : pixels > 25 ? 2 : 3];
  const width = (size * frame) / 100;
  const shadowWidth = (size * shadowFrame) / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';
  ctx.save();
  ctx.translate(size * 0.038, size * 0.068);
  if (rotation) ctx.rotate(rotation);
  ctx.drawImage(shade, -shadowWidth / 2, -shadowWidth / 2, shadowWidth, shadowWidth);
  ctx.restore();
  if (rotation) ctx.rotate(rotation);
  ctx.drawImage(face, -width / 2, -width / 2, width, width);
  ctx.restore();
}
