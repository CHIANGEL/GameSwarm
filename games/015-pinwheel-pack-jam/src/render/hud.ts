import {
  type C,
  clean,
  gloss,
  linear,
  oval,
  path,
  present,
  rr,
  shadow,
  sparkle,
  text,
  vertical,
} from './art';
import { badge, chapter, chapters } from '../core/levels';
import { order } from '../core/board';
import { toy } from './toys';
import type { Layout } from './layout';
import type { GameSimulation } from '../core/simulation';

export interface Guide {
  phrase: string;
  skip: boolean;
  target?: number;
  swipe?: boolean;
  cell?: number;
  targets?: number[];
  feature?: 'forecast' | 'ribbon' | 'lid' | 'bonus' | 'wave';
}
export function header(c: C, l: Layout, sim: GameSimulation, feature?: Guide['feature'], pulse = 1) {
  const { x, y } = l.gift,
    b = sim.board;
  c.save();
  c.translate(x, y);
  const zoom = l.wide ? 1 : 0.695;
  c.scale(zoom, zoom);
  shadow(c, 6, 2, 5);
  rr(c, -110, -32, 220, 69, 20, '#a65427', '#813e14', 1.5);
  clean(c);
  rr(c, -110, -35, 220, 68, 20, vertical(c, -35, 68, '#ffda96', '#df9956', '#c77941'), '#9d592e', 2);
  rr(c, -104, -29, 208, 56, 15, vertical(c, -30, 60, '#ffe5ab', '#fff6de', '#ffefce'), '#994e1d', 1.6);
  for (let i = 0; i < 3; i++) {
    const px = -77 + i * 32;
    present(c, px, 2, 35, i);
    if (b.packed * 3 >= (i + 1) * b.goal) {
      oval(c, px + 11, 13, 9, 9, '#5dbe28', '#fff5cb', 1.5);
      path(c, 'M' + (px + 6) + ' 12 l4 5 l7 -9', 'transparent', 'white', 3);
    }
  }
  text(c, b.packed + '/' + b.goal, 54, 6, 38, '#7c3b19', '#fff5d0', 3, 78);
  c.translate(0, -44);
  c.rotate(-0.032);
  c.lineJoin = 'round';
  const layers: [string, number][] = [
    ['#733911', 12],
    ['#fff8cb', 10],
    ['#243967', 6],
  ];
  for (const [tone, d] of layers) {
    text(c, 'PINWHEEL', 0, -8, 29, '#ffd651', tone, d);
    text(c, 'PACK JAM', 0, 14, 27, '#70dcff', tone, d);
  }
  text(c, 'PINWHEEL', 0, -8, 29, vertical(c, -22, 25, '#fffdd0', '#ffdd4d', '#ff9527'), '#243967', 4);
  toy(c, 1, -80, 0, 32, 0.21);
  toy(c, 0, 80, 0, 30, 0.14);
  c.restore();
  const mark = badge(b.level);
  const badgeButton = l.button('levels');
  const r = badgeButton.radius;
  gloss(c, badgeButton.x, badgeButton.y, r * 2.24, r * 1.06);
  text(
    c,
    'LV ' + b.level,
    badgeButton.x,
    badgeButton.y + 2,
    r * 0.63,
    'white',
    '#224983',
    r * 0.09,
    r * 1.92,
  );
  if (mark) {
    const tone = mark === 'HARD' ? '#da2541' : mark === 'BOSS' ? '#8232c9' : '#01866b';
    const y = badgeButton.y - r * 0.55;
    rr(c, badgeButton.x - r * 0.71, y - r * 0.226, r * 1.42, r * 0.45, 16, tone, '#fff0b7', 1.7);
    text(c, mark, badgeButton.x, y + 1, r * 0.36, '#fff8cb', '#4f2447', 1.5);
  }
  if (b.limit) {
    const left = b.limit - b.moves;
    const sy = badgeButton.y + r * 0.68;
    rr(
      c,
      badgeButton.x - r * 0.96,
      sy - r * 0.22,
      1.92 * r,
      r * 0.49,
      r * 0.25,
      left <= 2 ? '#c93b2e' : '#82401a',
      '#ffe7a8',
      1.4,
    );
    text(c, left + ' TURN' + (left === 1 ? '' : 'S'), badgeButton.x, sy + 2, r * 0.34, '#fffbd9');
  }
  if (b.waves > 1) {
    const cx = l.board.x + l.board.w / 2;
    const cy = l.board.y + l.board.h - (l.wide ? 12 : 7);
    c.save();
    if (feature === 'wave') {
      c.translate(cx, cy);
      c.scale(pulse, pulse);
      c.translate(-cx, -cy);
    }
    const size = l.wide ? 17 : 13;
    const w = l.wide ? 140 : 106;
    rr(c, cx - w / 2, cy - size * 0.73, w, size * 1.46, 14, '#703719', '#ffe197', 2);
    text(c, 'WAVE ' + b.wave + ' / ' + b.waves, cx, cy + 1, size, '#fff6d3');
    c.restore();
  }
  const look = order(b, 1) ? 1 : 2;
  const forecast = order(b, look);
  if (forecast && b.level >= 3 && sim.active) {
    c.save();
    c.translate(l.forecast.x, l.forecast.y);
    if (!l.wide) c.scale(0.6, 0.6);
    if (feature === 'forecast') c.scale(pulse, pulse);
    rr(c, -89, -19, 178, 38, 20, '#fff1c9', '#924c27', 2.5);
    rr(c, -86, -16, 64, 32, 16, '#1c6494');
    text(c, look === 1 ? 'NEXT' : 'IN 2', -54, 1, 21);
    forecast.forEach((k, i) => toy(c, k, -3 + i * 36, 0, 31));
    c.restore();
  }
  if (l.wide && b.level >= 3) {
    const cx = l.board.x + 87;
    rr(c, cx - 85, 125, 170, 30, 15, '#733b1a', '#ffe4a2', 1.8);
    text(c, chapters[chapter(b.level)], cx, 141, 18, '#fff5ce');
  }
  if (b.priority >= 0) {
    // Keep three distinct fields even with four-digit scores and a live combo.
    const { x: bx, y: by } = l.bonus;
    const zoom = l.wide ? 1 : 0.68;
    c.save();
    c.translate(bx, by);
    if (feature === 'bonus') c.scale(pulse, pulse);
    c.scale(zoom, zoom);
    rr(c, -75, -16, 150, 32, 16, '#75321c', '#ffe8a1', 2);
    toy(c, b.priority, -59, 0, 26);
    text(c, '×2', -35, 1, 20, '#ffda4f');
    rr(c, -19, -9, 1.5, 18, 1, '#e59b50');
    text(c, String(sim.score), 8, 1, 19, '#fff4d7', undefined, 0, 44);
    const multiplier = sim.comboTime > 0 ? sim.combo : 1;
    rr(c, 35, -12, 35, 24, 12, multiplier > 1 ? '#1762ad' : '#5c3726');
    text(c, '×' + multiplier, 52, 1, 18, '#fff4c3');
    if (sim.comboTime > 0) rr(c, 39, 9, (26 * sim.comboTime) / 8, 2, 1, '#ffdc43');
    c.restore();
  }
}

export function toolsBar(
  c: C,
  l: Layout,
  sim: GameSimulation,
  guide: Guide,
  muted: boolean,
  vibe: boolean,
  press: string,
) {
  for (const b of l.buttons) {
    if (b.id === 'levels' || b.id === 'skip') continue;
    const { x, y, radius: r, id } = b;
    c.save();
    c.translate(x, y + (press === id ? 3 : 0));
    c.scale(r / 25, r / 25);
    const hot = id === 'help' || id === 'undo';
    gloss(c, 0, 0, 50, 50, hot ? 'gold' : 'blue');
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const ink = hot ? '#aa4d13' : '#174285';
    const icon = (d: string, w = 4) => {
      path(c, d, 'transparent', ink, w + 2.5);
      path(c, d, 'transparent', '#fffef0', w);
    };
    switch (id) {
      case 'help':
        text(c, '?', 0, 2, 36, '#fffde3', ink, 3);
        break;
      case 'undo':
        icon('M-10 -4 H2 C16 -4 15 13 0 11 M-4 -11 L-12 -4 L-4 3', 4.5);
        break;
      case 'shake':
        toy(c, 0, 0, 0, 24, -0.28);
        icon('M-11 -10 Q-18 -3 -13 9 M11 10 Q18 2 13 -9', 2.4);
        break;
      case 'sound':
        path(c, 'M-13 -5 H-8 L0 -12 V12 L-8 5 H-13 Z', '#fff', ink, 1.5);
        if (!muted) icon('M5 -5 Q10 0 5 5 M10 -10 Q19 0 10 10', 2.4);
        break;
      case 'haptics':
        rr(c, -7, -12, 14, 24, 3, '#fff', ink, 1.5);
        rr(c, -4, -9, 8, 15, 1, '#327ddb');
        oval(c, 0, 9, 1, 1, ink);
        if (vibe) icon('M-12 -7 L-15 -3 L-12 1 L-15 5 L-12 8 M12 -7 L15 -3 L12 1 L15 5 L12 8', 2);
        break;
    }
    if ((id === 'haptics' && !vibe) || (id === 'sound' && muted)) {
      icon('M-12 -12 L12 12', 5);
      path(c, 'M-12 -12 L12 12', 'transparent', '#f53f46', 3);
    }
    c.restore();
    if (l.wide && (id === 'shake' || id === 'undo'))
      text(c, b.label.toUpperCase(), x, y + 34, 16, '#fff6cb', '#7e3c1c', 4);
  }
  const { x, y: labelY } = l.guide;
  const y = labelY + (!l.wide && (guide.feature === 'forecast' || guide.feature === 'bonus') ? 5 : 0);
  const gx = x - (guide.skip ? (l.wide ? 24 : 28) : 0);
  const max = l.wide ? 338 : 265;
  const size = l.wide ? 20 : 16;
  c.font = size + 'px "Lilita One"';
  const w = Math.min(c.measureText(guide.phrase).width + 38, max);
  const h = l.wide ? 36 : 30;
  shadow(c, 3, 0, 2, '#64321a44');
  rr(c, gx - w * 0.5, y - h / 2, w, h, h / 2, '#fff5d3', '#b26931', 1.7);
  clean(c);
  text(c, guide.phrase, gx, y + 1, size, '#713615', undefined, 0, w - 24);
  if (guide.skip) {
    const b = l.button('skip');
    gloss(c, b.x, b.y, 62, 32);
    text(c, 'SKIP', b.x, b.y + 1, 17, '#fff', '#214e94', 2);
  }
}
export function basket(c: C, l: Layout, sim: GameSimulation, stars: boolean) {
  const b = l.basket,
    ready = sim.hand.length === 3;
  const { x, y, w, h } = b;
  shadow(c, 4, 1, 4);
  rr(c, x, y + 3, w, h, h / 2, '#864422', '#773813', 1);
  clean(c);
  rr(
    c,
    x,
    y,
    w,
    h,
    h / 2,
    vertical(c, y, h, '#fff39b', '#ffc453', '#dd8129'),
    ready ? '#ffffce' : '#aa5320',
    ready ? 3 : 1,
  );
  rr(
    c,
    x + 4,
    y + 4,
    w - 8,
    h - 8,
    h / 2,
    vertical(c, y, h, '#ffde99', '#fff1cd', '#ffce89'),
    '#cb7836',
    1.6,
  );
  const recipe = stars ? [0, 0, 0] : sim.recipe();
  for (let i = 0; i < 3; i++) {
    const p = l.slot(i),
      r = h * 0.33;
    oval(c, p.x, p.y + 1, r, r, '#fff4bb');
    oval(c, p.x, p.y, r, r, vertical(c, p.y - r, r * 2, '#8b471e', '#e6a55e', '#f3b66e'));
    if (recipe[i] != null) {
      c.save();
      if (i >= sim.picked.length) c.globalAlpha = 0.43;
      toy(c, recipe[i], p.x, p.y, r * (i < sim.picked.length ? 2.19 : 1.6));
      c.restore();
    }
  }
  if (ready) {
    sparkle(c, x + 6, y + 12, 7);
    sparkle(c, x + w - 11, y + h - 9, 9);
  }
}

export function bubble(c: C, x: number, y: number, r: number) {
  oval(
    c,
    x,
    y,
    r,
    r,
    linear(c, x - r, y - r, x + r, y + r, '#d5ffffbb', '#67efff19', '#e3ffff11', '#7adbffb0'),
    '#fff',
    2,
  );
  oval(c, x - r * 0.44, y - r * 0.55, r * 0.21, r * 0.12, '#ffffffe6');
}
