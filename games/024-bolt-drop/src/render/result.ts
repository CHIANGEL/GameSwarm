import { chapters } from '../core/levels';
import type { CoreState } from '../core/types';
import { bolt, glint, gradient, label, rect } from './paint';
import { logo } from './guide';

export function result(canvas: HTMLCanvasElement, s: CoreState, seconds: number) {
  const c = canvas.getContext('2d')!;
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, 420, 335);
  rect(c, 0, 0, 420, 335, 26, gradient(c, 0, 0, 0, 335, '#fffefa', '#fff0bf'));
  logo(c, 210, 34, 0.66);
  for (let i = 0; i < 2; i++) {
    bolt(c, 56 + i * 308, 73, 25, i, -0.25 + i * 0.62);
    glint(c, 28 + i * 364, 45, 13, '#ffad12');
    glint(c, 84 + i * 252, 105, 9, '#ff8160');
  }
  label(c, chapters[Math.floor((s.level - 1) / 10)], 210, 81, 19, '#b66630');
  label(
    c,
    s.level === 30 ? 'All 30 cleared!' : 'Level ' + s.level + ' clear!',
    210,
    120,
    40,
    '#fff',
    '#83451f',
    7,
  );
  rect(c, 35, 150, 350, 91, 24, gradient(c, 0, 150, 0, 241, '#48cbff', '#1476e9'), '#145cbc', 3);
  glint(c, 57, 173, 10);
  glint(c, 363, 212, 9);
  const time = seconds.toFixed(1) + ' s';
  label(c, s.bestCombo + '×', 128, 184, 53, '#ffe361', '#874122', 5);
  label(c, 'BEST COMBO', 128, 219, 18, '#fff');
  rect(c, 209, 166, 2, 61, 1, '#c4f6ff88');
  label(c, time, 291, 184, time.length > 7 ? 28 : 38, '#fff', '#1251ab', 4);
  label(c, 'CLEAR TIME', 291, 219, 18, '#fff');
  label(c, s.drops + ' drops     /     ' + s.packed + ' boxes', 210, 267, 23, '#723c22');
  label(
    c,
    s.bestCombo === s.total ? 'Perfect! Beat ' + time + '?' : 'Can you beat my streak?',
    210,
    307,
    26,
    '#a05a26',
  );
}
