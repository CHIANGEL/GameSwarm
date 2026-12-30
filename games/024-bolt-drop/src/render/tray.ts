import { type Ctx, bolt, disk, gradient, hues, label, line, rect, shadow } from './paint';
import type { CoreState } from '../core/types';

export function slot(box: number, hole: number) {
  return box < 0 ? { x: (hole - 2) * 48, y: 84 } : { x: (box === 0 ? -112 : 112) + (hole - 1) * 60, y: 1 };
}

export function tray(
  c: Ctx,
  s: CoreState,
  hidden: Set<string>,
  lids: { box: number; age: number; color: number }[],
  pop: number,
) {
  shadow(c, 7, 4);
  rect(c, -134, 57, 268, 58, 29, '#b8703a');
  shadow(c);
  rect(c, -134, 55, 268, 56, 28, gradient(c, 0, 55, 0, 111, '#ffecb9', '#ffd289', '#eda25b'), '#bd783d', 2);
  rect(c, -131, 58, 262, 50, 25, '#ffffff04', '#fff4ceab', 3);
  for (let i = 0; i < 5; i++) {
    const { x, y } = slot(-1, i);
    disk(c, x, y + 1, 19, '#ffecab');
    disk(c, x, y, 18, gradient(c, x, y - 18, x, y + 18, '#93542c', '#ba7442', '#e4a866'));
    disk(c, x, y - 1, 14, gradient(c, x, y - 12, x, y + 16, '#834927', '#c48a51'));
    if (i === 4 && s.spare.length >= 3) {
      const wave = Math.sin(s.time * 7);
      disk(c, x, y, 20 + wave, '#fff29a22', '#fff', 4);
      disk(c, x, y, 21 + wave, '#fff29a22', '#ff9514', 2);
    }
    if (s.spare[i] !== undefined && !hidden.has('-1-' + i)) bolt(c, x, y, 18, s.spare[i]);
  }
  for (let b = 0; b < 2; b++) {
    const box = s.boxes[b];
    const lid = lids.find((l) => l.box === b);
    const color = lid?.color ?? box?.color;
    const cx = b === 0 ? -112 : 112;
    c.save();
    c.translate(cx, 0);
    if (color === undefined) {
      rect(c, -100, -32, 200, 70, 21, '#b2662526', '#b2662544', 2);
      label(c, 'PACKED', 0, 5, 24, '#a36639');
      c.restore();
      continue;
    }
    const [ice, light, main, shade, dark] = hues[color];
    if (lid) {
      const k = Math.max(0, (lid.age - 0.13) / 0.22);
      c.translate(0, -k * k * 72);
      c.scale(1 - 0.18 * k, 1 - 0.18 * k);
      c.globalAlpha = Math.max(0, 1 - k * k);
    }
    shadow(c, 8, 6);
    rect(c, -103, -38, 206, 83, 21, dark);
    shadow(c);
    rect(c, -103, -33, 206, 76, 20, gradient(c, -103, 0, 103, 0, shade, main, shade, shade, main, shade));
    for (const dx of [-65, 40]) rect(c, dx, -44, 25, 12, 4, shade, dark, 1.5);
    rect(c, -103, -40, 206, 78, 20, gradient(c, 0, -40, 0, 36, ice, light, main, shade), shade, 2);
    rect(c, -100, -37, 200, 72, 18, gradient(c, 0, -37, 0, 35, light, main), ice, 2);
    line(c, -79, -34, 68, -34, 2, '#ffffffb0');
    rect(c, -16, 34, 32, 11, 3, gradient(c, 0, 34, 0, 45, ice, main, shade), shade, 1);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 60;
      disk(c, x, 2, 26.5, ice);
      disk(c, x, 0, 26, gradient(c, 0, -26, 0, 26, dark, shade, main));
      disk(c, x, 0, 21.5, gradient(c, 0, -22, 0, 22, dark, shade));
      if (lid || (box && i < box.count && !hidden.has(b + '-' + i))) bolt(c, x, 0, 23.5, color);
    }
    if (lid) {
      c.save();
      c.translate(0, -38);
      c.scale(1, Math.min(1, lid.age / 0.1));
      c.translate(0, 38);
      rect(c, -103, -40, 206, 78, 20, gradient(c, 0, -40, 0, 40, light, main, shade), ice, 3);
      label(c, 'PACKED!', 0, 2, 29, '#fff', shade, 5);
      c.restore();
    }
    c.restore();
  }
  const next = s.queue[0];
  if (next !== undefined) {
    c.save();
    c.translate(275, 1);
    rect(c, -38, -32, 76, 72, 18, '#8d4d292b', '#fff2c88f', 2);
    label(c, 'NEXT', 0, -15, 21, '#84442b');
    bolt(c, 0, 14, 18, next);
    c.restore();
  }
  if (pop > 0 && s.combo >= 2) {
    c.save();
    c.translate(-273, 0);
    const k = Math.min(pop * 5, 1);
    c.scale(k, k);
    label(c, s.combo + '×', 0, -6, 43, '#ffc936', '#874021', 7);
    label(c, 'COMBO', 0, 26, 18, '#fff', '#874021', 5);
    c.restore();
  }
}
