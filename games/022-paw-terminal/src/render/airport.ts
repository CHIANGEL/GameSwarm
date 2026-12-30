import { Pen, white, ink, spectrum } from './art';

export class Layout {
  w: number;
  h: number;
  scale: number;
  portrait: boolean;
  tall: boolean;
  width: number;
  left: number;
  step: number;
  bridge: number;
  bottom: number;
  gate: number;
  strip: number;
  row: number;
  petSize: number;
  size: number;
  top: number;
  constructor(w: number, h: number) {
    this.portrait = w / h < 0.83;
    this.tall = w / h < 0.63;
    this.scale = this.portrait
      ? Math.min(w / 420, h / (this.tall ? 720 : 630))
      : Math.min(h / 720, w / 825);
    this.w = w / this.scale;
    this.h = h / this.scale;
    const height = Math.min(this.h, this.tall ? 940 : this.portrait ? 740 : 840);
    this.top = (this.h - height) / 2;
    this.width = this.portrait ? Math.min(510, this.w - 20) : Math.min(850, this.w - 50);
    this.left = (this.w - this.width) / 2;
    this.step = this.width / 5;
    this.bridge = this.top + (this.portrait ? 113 : 86);
    const bh = this.tall ? Math.min(191, height * 0.22) : this.portrait ? 96 : 110;
    this.bottom = this.bridge + bh;
    this.petSize = Math.min(
      this.step * (this.tall ? 0.97 : 0.52),
      (bh - 12) / (this.tall ? 2.25 : 1.12),
    );
    const gateH = this.portrait ? (this.tall ? 120 : 93) : 126;
    this.gate = this.bottom + gateH * 0.5;
    this.strip = this.bottom + gateH + 21;
    this.row = (height + this.top - this.strip - 42) / 3;
    this.size = Math.min(this.step * 1.05, this.row * 1.37);
  }
  lane(i: number) {
    return this.left + this.step * (i + 0.5);
  }
  y(row: number) {
    return this.strip + 24 + this.row * (row + 0.5);
  }
  pet(i: number) {
    const cols = this.tall ? 5 : 10;
    const row = this.tall && i < 5 ? 1 : 0;
    const col = this.tall && i >= 5 ? 9 - i : i;
    return {
      x: this.left + 8 + ((this.width - 16) * (col + 0.5)) / cols,
      y: this.bridge + ((this.bottom - this.bridge) * (row + 0.5)) / (this.tall ? 2 : 1),
    };
  }
}
function tree(g: Pen, x: number, y: number, r: number) {
  g.at(x, y, r / 32, () => {
    g.dot(3, 21, 36, '#328b794d', 18);
    g.box(-6, 0, 12, 35, 4, '#ab6445');
    g.dot(0, 0, 31, '#2d9d75', 28);
    g.dot(0, -12, 31, g.grad(-41, 54, '#deff76', '#8edd51', '#38ba79'), 30);
    g.dot(-12, -26, 9, '#ecff98', 5);
    g.dot(3, -30, 4, '#ecff98');
  });
}
function tower(g: Pen) {
  g.box(-5, -89, 10, 94, 4, '#36739f');
  g.dot(0, -88, 8, '#ff6656', 8, white, 2);
  g.box(-29, -53, 58, 35, 12, '#ebfaff', '#5782a9', 4);
  g.box(-35, 0, 70, 142, 10, g.grad(0, 110, '#71a9cd', '#fffefa', '#d5ecff'), '#679cc1', 4);
  for (let y = 52; y <= 100; y += 23) g.box(-30, y, 60, 11, 2, '#69abcf');
  g.box(-51, 21, 102, 21, 10, '#ff774f', '#ae574d', 3);
  g.path('M-60 -27H60L47 21H-47Z', g.grad(-26, 47, '#275c97', '#3aa9d6', '#94fafe'), '#42789e', 4);
  g.path('M-35 -26L-29 20M-11 -26L-10 20 M11 -26L10 20 M35 -26L29 20', '', white, 5);
  g.box(-69, -39, 138, 19, 9, '#ffffff', '#4d8cad', 3);
  g.box(-55, -11, 110, 5, 2, '#ceffff66');
  g.paw(0, 0, 13, white);
}
function cone(g: Pen, x: number, y: number) {
  g.dot(x + 2, y + 2, 15, '#35697e40', 6);
  g.box(x - 12, y - 4, 24, 7, 3, '#e55a37');
  g.at(x, y, 1, () => {
    g.path('M-9 -4L-3 -24Q0 -29 3 -24L9 -4Z', '#ff8947', '#dd5e33', 1.5);
    g.path('M-4 -19L4 -19L6 -12L-6 -12Z', white);
  });
}
export function airport(g: Pen, l: Layout, chapter: number) {
  const { w, h, bridge, bottom, strip, step, left, width } = l;
  const sky = ['#50c8fb', '#68bafa', '#a294ff'][chapter];
  const line = '#427ba9';
  g.box(0, 0, w, h, 0, g.grad(0, bottom, sky, '#a2edff', '#fdfedd'));
  if (chapter)
    for (let i = 0; i < 7; i++)
      g.dot(w * 0.8, bottom, 230 - 9 * i, '', 230 - 9 * i, spectrum[i] + 'bb', 10);
  for (let n = 0; n < 10; n++)
    g.at((w * n) / 9, bridge + ((n % 3) - 1) * 48, 0.7 + (n % 4) * 0.25, () => {
      for (const [x, y, r] of [
        [-38, 0, 24],
        [-13, -14, 30],
        [24, -5, 24],
        [49, 3, 15],
      ])
        g.dot(x, y, r, '#ffffffbf');
      g.box(-78, 1, 154, 23, 11, '#ffffffcc');
    });
  g.box(0, bottom - 34, w, h, 0, g.grad(bottom - 34, 215, '#49cbdb', '#7df2e7', '#b4e974'));
  for (let a = 0; a < w; a += 50) g.box(a, bottom - 19 + Math.sin(a) * 12, 25, 5, 2, '#ffffffb5');
  const roadWidth = width + Math.min(left * 1.25, 134),
    edge = (w - roadWidth) / 2;
  g.box(0, bottom + 72, w, h, 0, g.grad(bottom + 72, h - bottom, '#cdf878', '#83d967', '#78ca6b'));
  for (const side of [-1, 1])
    g.at(
      side === 1 ? 0 : w,
      0,
      side,
      () => {
        for (let i = 0; i < 6; i++) tree(g, edge * 0.18 + i * 23, bottom + 77 + (i % 2) * 8, 31 - i);
        if (side === 1) g.at(edge * 0.55, bottom - 5, Math.min(1, edge / 130), () => tower(g));
        else
          g.at(edge * 0.41, bottom + 82, Math.min(1, edge / 130), () => {
            g.box(-4, -139, 8, 139, 3, '#ffffff', line, 3);
            g.dot(0, -144, 8, '#ff7945');
            g.path('M0 -123L96 -99L96 -79L0 -81Z', '#ff6641', '#df603b', 2);
            g.path('M18 -118L35 -114L35 -80L18 -80ZM57 -109L76 -104L76 -80L57 -80Z', white);
          });
        for (let i = 0; i < 4; i++)
          tree(g, edge * (i % 2 ? 0.59 : 0.15), strip + 65 + i * 120, 35 + i * 6);
        for (let i = 0; i < 60; i++)
          g.dot(
            Math.abs(Math.sin(i * 28)) * edge,
            strip + Math.abs(Math.cos(i * 7)) * (h - strip),
            2 + (i % 3),
            ['#fffb94', white, '#39b368'][i % 3],
            2,
          );
      },
      0,
      1,
    );
  // runway shoulder and white stop markings
  g.box(edge - 18, bottom - 10, roadWidth + 36, h, 20, '#63969d', white, 6);
  g.box(edge, bottom, roadWidth, h, 6, g.grad(bottom, 200, '#619abe', '#8ac5e1', '#a6d9ed'));
  g.box(edge, strip, roadWidth, h, 0, g.grad(strip, 440, '#9bc9e1', '#c6e2e8', '#aed6ea'));
  for (let i = 0; i <= 5; i++) {
    const x = left + i * step;
    g.box(x, strip + 24, 2, h, 0, '#4584ad32');
    g.box(x + 2, strip + 24, 2, h, 0, '#ffffff46');
    if (i < 5) {
      for (let y = strip + 26; y < h; y += 33) g.box(l.lane(i) - 2, y, 4, 20, 1, '#fff3a7');
      const gh = strip - bottom - 37;
      const gx = x + step * 0.05;
      g.box(gx, bottom + 9, step * 0.9, gh, 16, '#407ba858');
      g.c.setLineDash([10, 8]);
      g.box(gx, bottom + 9, step * 0.9, gh, 16, '', '#f8ffffd9', 3);
      g.c.setLineDash([]);
      g.text('0' + (i + 1), l.lane(i), l.gate + 1, l.portrait ? 25 : 36, '#f2ffff99');
    }
  }
  for (let i = 0; i < 4; i++) g.box(left, l.y(i) - l.row * 0.5, width, 2, 1, '#5282a83b');
  for (const a of [-1, 1])
    g.at(
      a === 1 ? edge : w - edge,
      0,
      a,
      () => {
        g.box(-6, bottom + 2, 4, h, 2, '#ffcf51');
        if (!l.portrait) {
          g.box(9, bottom + 4, 5, h, 2, white);
          for (let y = bottom + 23; y < h; y += 47) g.box(23, y, 8, 24, 2, white);
          cone(g, 25, strip - 32);
          cone(g, 26, strip + 74);
          cone(g, 26, h - 36);
        }
      },
      0,
      1,
    );
  g.box(edge - 6, strip - 20, roadWidth + 12, 44, 8, '#48789f');
  g.box(edge - 6, strip - 20, roadWidth + 12, 38, 8, '#235780');
  for (let i = 0; i < roadWidth - 30; i += 23) g.box(edge + 15 + i, strip - 3, 12, 4, 2, '#76a5bc');
  // glazed walkway
  const bh = bottom - bridge;
  g.box(left - 8, bridge + 5, width + 16, bh, 27, '#337caa');
  g.box(left - 8, bridge, width + 16, bh, 27, white, line, 3);
  g.box(
    left,
    bridge + 6,
    width,
    bh - 14,
    20,
    g.grad(bridge, bh, '#88cce8', '#e2fcff', '#c6edfa'),
    '#88b8cf',
    2,
  );
  for (let i = 0; i < 5; i++) {
    const x = left + i * step;
    g.at(x + step * 0.5, bridge + 7, 1, () => {
      g.path('M-9 0 L20 0 L-4 65 L-33 65Z', '#ffffff61');
    });
    if (i) g.box(x - 3, bridge + 8, 6, bh - 16, 2, '#ffffffb8');
  }
  if (l.tall) g.box(left + 2, bridge + bh * 0.5 - 3, width - 4, 6, 3, white);
  if (chapter === 2)
    for (let i = 0; i < 16; i++)
      g.at(left + (width * (i + 0.5)) / 16, bridge - 2, 1, () => {
        g.path('M-11 0H11L0 16Z', spectrum[i % 7], white, 2);
      });
}
