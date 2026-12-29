import type { GameSimulation } from '../core/simulation';
import { center, pond, type Piece } from '../core/pile';
import type { Point } from '../core/types';
import { glove, oval, sparkle, tau, type C } from './art';
import { bubble, type Guide } from './hud';
import { clamp, dist, point, type Layout } from './layout';
import { toy } from './toys';

// Keep the rings on the same toys between taps. Pick separated centers so
// the gesture never asks a player to tap through a different piece.
export function selectToys(s: GameSimulation, kinds: number[], previous: number[]) {
  const choices = s.pile.visible().filter((p) => s.canPick(p));
  const selected: Piece[] = [];
  for (const kind of kinds) {
    let best: Piece | undefined,
      score = -Infinity;
    for (const p of choices) {
      if (kind !== p.kind || selected.includes(p)) continue;
      const q = center(p);
      const space = Math.min(...selected.map((other) => dist(q, center(other))));
      const rank =
        (space < 60 ? -500 : 0) +
        (previous.includes(p.id) ? 300 - previous.indexOf(p.id) * 20 : 0) +
        Math.min(space, 108) -
        dist(q, point(171, 97)) * (selected.length ? 0.28 : 1);
      if (rank > score) {
        score = rank;
        best = p;
      }
    }
    if (best) selected.push(best);
  }
  return selected.map((p) => p.id);
}

type Spot = Point & { rx: number; ry: number; piece?: Piece };
function focus(l: Layout, s: GameSimulation, g: Guide): Spot[] {
  const tray = (cell: number) => ({ ...l.cell(cell), rx: l.diameter * 0.48, ry: l.diameter * 0.424 });
  if (g.cell != null) return [tray(g.cell)];
  switch (g.feature) {
    case 'forecast':
      return [{ ...l.forecast, rx: l.wide ? 94 : 55, ry: l.wide ? 26 : 14 }];
    case 'bonus':
      return [{ ...l.bonus, rx: l.wide ? 80 : 55, ry: l.wide ? 21 : 14 }];
    case 'wave':
      return [
        {
          x: l.board.x + l.board.w * 0.5,
          y: l.board.y + l.board.h - (l.wide ? 12 : 7),
          rx: l.wide ? 76 : 57,
          ry: l.wide ? 18 : 13,
        },
      ];
    case 'ribbon':
      return s.board.locks.map(tray);
    case 'lid':
      return s.board.hidden.map(tray);
  }
  const first = s.board.level === 1 && !s.board.moves && g.skip;
  const r = pond.size * l.unit * (first ? 0.77 : 0.58);
  return (g.targets ?? []).flatMap((id) => {
    const piece = s.pile.pieces.find((p) => p.id === id);
    return piece ? [{ ...l.piece(piece), rx: r, ry: r, piece }] : [];
  });
}
function windowPath(c: C, p: Spot, size: number) {
  const w = p.rx * size,
    h = p.ry * size;
  c.moveTo(p.x + w, p.y);
  if (w > h * 2) {
    c.roundRect(p.x - w, p.y - h, 2 * w, 2 * h, h);
  } else c.ellipse(p.x, p.y, w, h, 0, 0, tau);
}
function halo(c: C, p: Spot, pulse: number, t: number, wide: boolean) {
  const line = wide ? 4.4 : 3.1;
  const thick = p.rx > 2 * p.ry;
  const factor = thick ? 0.3 : 1;
  c.save();
  const loop = (radius: number, color: string, width: number) => {
    c.beginPath();
    windowPath(c, p, 1 + factor * radius);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  c.globalAlpha = 0.22 + pulse * 0.36;
  loop(0.13 * pulse, '#ffc600', line * 3.4);
  c.globalAlpha = 0.55 + pulse * 0.45;
  loop(0.13 + pulse * 0.24, '#36fcff', line * (1.08 - 0.54 * pulse));
  c.globalAlpha = 1;
  loop(0.075 * pulse, '#ffae05', line * 1.7);
  loop(0.075 * pulse, '#ffed40', line);
  c.setLineDash([line * 2.5, line * 3]);
  c.lineDashOffset = -t * 56;
  loop(0.075 * pulse, '#ffffed', line * 0.72);
  c.restore();
}
function hand(c: C, l: Layout, p: Spot, spots: Spot[], g: Guide, t: number) {
  // Route the palm away from the other targets and the portrait footer.
  const drop = g.cell != null,
    swipe = g.swipe;
  const header = p.rx > p.ry * 2;
  const side = (dir: number) => {
    const palm = point(p.x + dir * p.rx * 1.48, p.y + p.ry * 1.24);
    return Math.min(
      palm.x,
      l.wide ? 1180 - palm.x : 390 - palm.x,
      ...spots.slice(1).map((q) => dist(palm, q) - q.rx),
    );
  };
  const dir = side(1) >= side(-1) ? 1 : -1;
  const length = l.wide ? 108 : 74;
  const vertical = p.y > l.board.y + l.board.h * 0.72 ? -1 : 1;
  const end = swipe
    ? point(l.mid.x + l.pool.w * 0.24, l.mid.y + 12)
    : header
      ? point(p.x + dir * (p.rx + 3), p.y - 3)
      : point(p.x + (drop ? 0 : dir * p.rx * 0.28), p.y + (drop ? 0 : vertical * p.ry * 0.24));
  const a = swipe
    ? point(l.mid.x - l.pool.w * 0.24, l.mid.y + 34)
    : drop
      ? l.hand
      : point(end.x + dir * length, end.y + (header ? -length * 0.28 : length * 0.77 * vertical));
  const loop = (t / (swipe ? 1.95 : drop ? 1.44 : 1.04)) % 1;
  const progress = drop ? clamp(loop * 1.36) : 0.5 - 0.5 * Math.cos(tau * loop);
  const u = swipe ? progress : drop ? progress * progress * (3 - 2 * progress) : 0.44 + 0.56 * progress;
  const h = drop ? (l.wide ? 90 : 26) : header ? 5 : 22 * vertical;
  const at = point(a.x + (end.x - a.x) * u, a.y + (end.y - a.y) * u - 4 * h * u * (1 - u));
  c.save();
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.quadraticCurveTo((a.x + end.x) / 2, (a.y + end.y) / 2 - h * 2, end.x, end.y);
  c.lineCap = 'round';
  c.strokeStyle = '#623573ad';
  c.lineWidth = l.wide ? 10 : 7;
  c.stroke();
  c.strokeStyle = '#ffe43f';
  c.lineWidth = l.wide ? 7 : 4.8;
  c.setLineDash([7, 9]);
  c.lineDashOffset = -t * 70;
  c.stroke();
  c.restore();
  c.save();
  if (drop) c.globalAlpha = clamp((1 - loop) * 8);
  c.translate(at.x, at.y);
  c.scale(dir, vertical);
  if (header) c.rotate(vertical === 1 ? -1.12 : -0.48);
  const scale = (l.wide ? 1.35 : 0.9) * (header ? 0.78 : 1) * (1.09 - 0.16 * progress);
  glove(c, 0, 0, scale);
  c.restore();
  return { ...l.px(at), scale };
}

export const featureScale = (time: number) => 1 + 0.041 * (1 - Math.cos(2.15 * time * tau));
export function spotlight(c: C, l: Layout, s: GameSimulation, g: Guide, press: string) {
  const t = s.time;
  const spots = focus(l, s, g);
  if (!spots.length || !s.active || press === 'drop') return;
  const guided = g.skip;
  const phase = (t * 2.15) % 1;
  const pulse = 0.5 - 0.5 * Math.cos(phase * tau);
  const first = guided && s.board.level === 1 && !s.board.moves && !!spots[0].piece;
  const scale = first ? 1.32 + 0.21 * pulse : spots[0].piece ? 1.02 + 0.115 * pulse : featureScale(t);
  if (guided) {
    c.save();
    c.beginPath();
    c.rect(-l.ox / l.scale, -l.oy / l.scale, l.width / l.scale, l.height / l.scale);
    for (const p of spots) windowPath(c, p, 1);
    // A proposed drop should teach adjacency. Keep the receiving tray bright too.
    if (g.cell != null) {
      const seen = new Set<number>([g.cell]);
      for (const e of s.preview(g.cell)?.events ?? []) {
        if (e.type !== 'fly' || seen.has(e.to)) continue;
        seen.add(e.to);
        windowPath(c, { ...l.cell(e.to), rx: l.diameter * 0.48, ry: l.diameter * 0.42 }, 1);
      }
    }
    // Keep the toy colours visible. Ease the shade back after shipping
    // so the gift has time to clear the board before the next prompt.
    const shade = c.createRadialGradient(l.mid.x, l.mid.y, 0, l.mid.x, l.mid.y, l.pool.w * 0.7);
    shade.addColorStop(0, '#15276b38');
    shade.addColorStop(0.68, '#16235d60');
    shade.addColorStop(1, '#1a115475');
    c.fillStyle = g.cell == null && !g.feature ? shade : '#160f408f';
    const shadeIn = first ? 0.3 + 0.7 * clamp((t - 0.72) / 0.55) : 1;
    c.globalAlpha = shadeIn * (0.12 + 0.88 * clamp((t - s.lastPack - 0.73) / 0.36));
    c.fill('evenodd');
    c.restore();
  }
  for (const p of spots) {
    if (first) {
      const glow = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rx * 1.53);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.63, '#ffed88');
      glow.addColorStop(1, '#ffbc0000');
      oval(c, p.x, p.y, p.rx * 1.53, p.ry * 1.53, glow);
    }
    halo(c, p, pulse, t, l.wide);
    if (p.piece) {
      const size = pond.size * l.unit * scale;
      toy(c, p.piece.kind, p.x, p.y, size, p.piece.angle + (first ? 0.17 * Math.sin(t * 6) : 0));
      if (p.piece.glass) bubble(c, p.x, p.y, size * 0.52);
    }
    if (p.rx < p.ry * 2) {
      sparkle(c, p.x - p.rx * 0.73, p.y - p.ry * 0.74, (l.wide ? 8 : 6) * (0.7 + pulse));
      sparkle(c, p.x + p.rx * 0.85, p.y + p.ry * 0.46, (l.wide ? 6 : 5) * (1.4 - pulse));
    }
  }
  const pointer = guided && press !== 'pile' ? hand(c, l, spots[0], spots, g, t) : undefined;
  return {
    phase,
    pulse,
    scale,
    dim: guided,
    hand: pointer,
    trail: !!pointer,
    focus: g.feature ?? (g.swipe ? 'swipe' : g.cell != null ? 'tray' : 'toys'),
    targets: spots.map((p) => ({ ...l.px(p), id: p.piece?.id, radius: p.rx * l.scale })),
  };
}
