import { type C, gloss, oval, path, rr, sparkle, text, vertical } from './art';
import { clamp } from './layout';
import type { GameSimulation } from '../core/simulation';
import { toy } from './toys';

const colors = ['#fa4565', '#ffe02f', '#18c1d7', '#9e5afb', '#87d228'];
function medal(c: C, box: DOMRect, earned: boolean, t: number) {
  const scale = (box.width / 46) * (0.54 + 0.46 * t + 0.31 * Math.sin(Math.PI * t));
  c.save();
  c.translate(box.x + box.width / 2, box.y + box.height / 2);
  c.scale(scale, scale);
  c.rotate((1 - t) * -0.24);
  const star =
    'M0 -19 Q2 -20 7 -10 L19 -7 Q22 -5 13 5 L13 17 Q12 20 0 14 L-12 18 Q-15 18 -13 5 L-20 -5 Q-21 -8 -7 -10 Z';
  c.translate(0, 2);
  path(c, star, earned ? '#e88009' : '#ac9074', '#954a1c', 1.5);
  c.translate(0, -2);
  path(c, star, earned ? vertical(c, -18, 37, '#fffdb0', '#ffdf35', '#ffab19') : '#dbc4a1', '#b85c1a', 1.4);
  path(c, 'M-12 -6 L-5 -8 0 -16', 'transparent', '#fff8d6', 2);
  for (const x of [-3.8, 3.8])
    for (const y of [-3, 4]) oval(c, x, y, 1.9, 1.9, earned ? '#aa500e' : '#926038');
  if (earned) sparkle(c, 12, -9, 5.5);
  c.restore();
}

// Recreate the highest-yield drop from the surviving undo history.
function route(c: C, rect: DOMRect, drop: GameSimulation['bestDrop']) {
  const unit = rect.width / 3;
  const x = (i: number) => rect.left + (i % 3 + 0.5) * unit;
  const y = (i: number) => rect.top + (Math.floor(i / 3) + 0.5) * unit;
  for (let i = 0; i < 9; i++) {
    oval(c, x(i), y(i), unit * 0.44, unit * 0.44, '#edc48e', '#bf753e', 1);
  }
  for (const { cell } of drop.shipments) {
    c.beginPath();
    c.moveTo(x(drop.cell), y(drop.cell));
    c.lineTo(x(cell), y(cell));
    c.lineWidth = unit * 0.21;
    c.strokeStyle = '#1485d5';
    c.stroke();
  }
  oval(c, x(drop.cell), y(drop.cell), unit * 0.32, unit * 0.32, '#1485d5', '#fff', 1.6);
  for (const { cell, kind } of drop.shipments) {
    toy(c, kind, x(cell), y(cell), unit * 0.91);
  }
}

// Keep one paint surface for gameplay and victory. The native modal owns
// text, layout, focus and activation. Capture its geometry once per layout
// and paint the visible card in the same frame as the last shipment.
export function celebration(
  c: C,
  layer: HTMLCanvasElement,
  dialog: HTMLDialogElement,
  sim: GameSimulation,
  dpr: number,
) {
  const stars = sim.stars;
  const base = layer.getContext('2d', { willReadFrequently: true })!;
  const width = layer.width / dpr,
    height = layer.height / dpr;
  base.setTransform(1, 0, 0, 1, 0, 0);
  base.drawImage(c.canvas, 0, 0);
  base.setTransform(dpr, 0, 0, dpr, 0, 0);
  base.lineJoin = base.lineCap = 'round';
  base.fillStyle = '#291b3c91';
  base.fillRect(0, 0, width, height);
  const { x, y, width: w, height: h } = dialog.getBoundingClientRect();
  rr(base, x, y + 6, w, h, 32, '#a34a1a', '#783b1a', 2);
  rr(base, x, y, w, h, 32, vertical(base, y, h, '#fff6bf', '#ffba55', '#e68e3a'), '#974313', 2);
  rr(base, x + 6, y + 6, w - 12, h - 12, 27, vertical(base, y, h, '#fffde8', '#ffecba'), '#fffbe0', 3);
  const title = dialog.querySelector('h1')!;
  const head = title.getBoundingClientRect();
  text(
    base,
    title.innerText,
    width / 2,
    head.y + head.height / 2 + 2,
    Math.min(40, head.height * 0.9),
    '#286bc2',
    '#fff',
    5,
    head.width,
  );
  const label = (selector: string, color: string, plate?: string) => {
    const el = dialog.querySelector<HTMLElement>(selector)!;
    const r = el.getBoundingClientRect();
    if (plate) rr(base, r.x + 16, r.y - 2, r.width - 32, r.height + 4, 12, plate);
    text(base, el.innerText, r.x + r.width / 2, r.y + r.height / 2 + 1, r.height * 0.86,
      color, undefined, 0, r.width - (plate ? 50 : 20));
  };
  label('.brand', '#fffad4', '#156cb8');
  const r = dialog.querySelector('.result')!.getBoundingClientRect();
  rr(base, r.x, r.y, r.width, r.height, 16, '#fff8e2', '#ebae63', 2);
  route(base, dialog.querySelector('.route')!.getBoundingClientRect(), sim.bestDrop);
  label('.best', '#1066b7');
  label('.challenge', '#da3918');
  label('.tally', '#773c18');
  const note = dialog.querySelector<HTMLElement>('.result + p');
  if (note) {
    const rect = note.getBoundingClientRect();
    const lines =
      rect.width > 340 ? [note.innerText] : ['For three stars, save a turn', 'or finish with a combo.'];
    lines.forEach((line, i) =>
      text(
        base,
        line,
        width / 2,
        rect.y + ((i + 0.5) * rect.height) / lines.length,
        15,
        '#773c18',
        undefined,
        0,
        rect.width,
      ),
    );
  }
  const medals = Array.from(dialog.querySelectorAll('.medals svg'), (s) => s.getBoundingClientRect());
  const actions = Array.from(dialog.querySelectorAll('button'), (button) => ({
    button,
    label: button.innerText,
    rect: button.getBoundingClientRect(),
    ok: button.classList.contains('ok'),
  }));
  let last = '';
  return (time: number) => {
    const press = actions.findIndex((a) => a.button.matches(':active'));
    const focus = actions.findIndex((a) => a.button.matches(':focus-visible'));
    const state = press + '/' + focus;
    if (time > 2.2 && last === state) return;
    if (time > 2.2) last = state;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(layer, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    medals.forEach((box, i) => medal(c, box, i < stars, clamp((time - i * 0.115) / 0.35)));
    actions.forEach(({ label, rect, ok }, i) => {
      const cx = rect.x + rect.width / 2,
        cy = rect.y + rect.height / 2 + (press === i ? 3 : 0);
      gloss(c, cx, cy, rect.width, rect.height, ok ? 'green' : 'blue');
      text(
        c,
        label,
        cx,
        cy + 1,
        Math.min(21, rect.height * 0.42),
        '#ffffff',
        ok ? '#357414' : '#184889',
        3,
        rect.width - 19,
      );
      if (focus === i)
        rr(
          c,
          rect.x - 3,
          rect.y - 3,
          rect.width + 6,
          rect.height + 6,
          rect.height / 2,
          'transparent',
          '#733713',
          2,
        );
    });
    for (let i = 0; i < 76; i++) {
      const t = time - (i % 9) * 0.042;
      if (t <= 0 || t > 1.55) continue;
      const px = width * (0.5 + Math.sin(i * 7.54) * t);
      const py = height * (0.84 - (1.64 + (i % 11) * 0.12) * t + 1.59 * t * t);
      c.save();
      c.globalAlpha = clamp((1.55 - t) * 3);
      c.translate(px, py);
      c.rotate(i * 0.925 + t * 8.64);
      c.fillStyle = colors[i % colors.length];
      c.fillRect(-3, -6, 6, 12);
      c.restore();
    }
  };
}
