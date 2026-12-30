import { GameSimulation, targets } from '../core/simulation';
import type { Fork } from '../core/plan';
import { bolt, hues, disk, rect, gradient, glint } from './paint';

const names = ['blue', 'red', 'yellow', 'green', 'purple'];

// The miniature shows the actual earlier position, with a marker duplicated
// on the next attempt once the suggested bolt has been uncovered.
export function review(canvas: HTMLCanvasElement, level: number, moves: number[], tip: Fork) {
  const replay = new GameSimulation(level);
  for (const id of moves.slice(0, tip.index)) replay.tap(id);
  const c = canvas.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 640, 430);
  rect(c, 0, 0, 640, 430, 36, gradient(c, 0, 0, 0, 430, '#fae6b8', '#ffeec7', '#ffe1a3'));
  c.translate(320, 215);
  const s = replay.state;
  for (const p of [...s.plates].reverse()) {
    if (!p.left) continue;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    c.beginPath();
    for (const pt of p.outline) c.lineTo(pt.x, pt.y);
    c.closePath();
    c.fillStyle = hues[p.tint][1] + '9c';
    c.fill();
    c.strokeStyle = '#fff6dd';
    c.lineWidth = 4;
    c.stroke();
    c.restore();
  }
  for (const t of targets(s)) bolt(c, t.x, t.y, 31, t.color);
  const { x, y, color } = tip.pick;
  disk(c, x, y, 48, '#fff8c1', '#79441c', 4);
  disk(c, x, y, 42, '#ffdd17', '#fff', 5);
  bolt(c, x, y, 33, color);
  glint(c, x + 32, y - 33, 19, '#fff');
  const first = names[color],
    other = names[tip.skipped.color];
  if (first === other) return 'Take the circled ' + first + ' bolt first to free the glass.';
  return tip.matching
    ? 'Box the circled ' + first + ' bolt before taking ' + other + '.'
    : 'Take the circled ' + first + ' bolt before ' + other + ' to free the glass.';
}
