import { type Ctx, disk, shadow, gradient, bolt, rect, label } from './paint';
import type { InteractiveTarget } from '../core/types';

export function point(c: Ctx, t: InteractiveTarget, time: number, width: number) {
  const wave = (1 + Math.cos(time * 9)) * 0.5,
    unit = t.radius / 36;
  c.save();
  c.translate(t.x, t.y);
  c.scale(unit, unit);
  c.save();
  shadow(c, 9, 0, '#ffbf11');
  disk(c, 0, 0, 38 + wave * 6, '#ffed5480', '#fff', 4);
  c.restore();
  disk(c, 0, 0, 44 + wave * 9, '#ffffff00', '#ffe936cf', 3);
  bolt(c, 0, 0, 31 + wave * 3, t.color);
  c.scale(t.x > width * 0.64 ? -1 : 1, 1);
  c.rotate(-0.38);
  c.beginPath();
  c.moveTo(6, 75);
  c.quadraticCurveTo(20, 52, 6, 30);
  c.lineWidth = 5;
  c.setLineDash([3, 8]);
  c.lineDashOffset = time * 45;
  c.strokeStyle = '#fff';
  c.stroke();
  c.translate(5 + wave * 5, 12 + wave * 24);
  c.setLineDash([]);
  const hand = new Path2D(
    'M-10 41 L-10 3 C-10 -10 7 -11 8 3 L8 24 Q16 18 23 27 Q32 22 38 32 Q54 29 54 45 L52 61 Q51 71 42 83 L2 82 C-7 74 -13 61 -26 52 C-40 41 -28 31 -19 36 Z',
  );
  c.lineWidth = 7;
  c.strokeStyle = '#703e29';
  c.lineJoin = 'round';
  shadow(c, 6, 4);
  c.stroke(hand);
  shadow(c);
  c.fillStyle = gradient(c, 0, 18, 24, 81, '#fff', '#fff', '#bed9ff');
  c.fill(hand);
  rect(c, 0, 76, 46, 14, 6, '#fff', '#703e29', 4);
  c.restore();
}

export function heading(c: Ctx, level: number, n: number, total: number) {
  label(c, 'Level ' + level, -70, 0, 31, '#744129', '#fff2d6', 5);
  rect(c, 0, -11, 132, 22, 11, '#a06035', '#fff0c5', 3);
  rect(c, 2, -9, 128, 18, 9, '#c68d54');
  if (n > 0)
    rect(
      c,
      2,
      -9,
      Math.max(10, (128 * n) / total),
      18,
      9,
      gradient(c, 0, -9, 0, 9, '#bafe8c', '#63d459', '#25a45c'),
    );
  label(c, n + ' / ' + total, 66, 1, 17, '#fff', '#8f542b', 3);
}
export function logo(c: Ctx, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(-0.072);
  for (const [text, dx, h, l] of [
    ['Bolt', -67, '#fff974', '#ffac0b'],
    ['Drop!', 58, '#a6ffff', '#28c2ff'],
  ] as const) {
    label(c, text, dx, 6, 57, '#713a27', '#ffffff', 17);
    label(c, text, dx, 5, 57, '#713a27', '#713a27', 11);
    label(c, text, dx, -1, 57, gradient(c, 0, -20, 0, 20, h, l), '#713a27', 8);
  }
  c.restore();
}
