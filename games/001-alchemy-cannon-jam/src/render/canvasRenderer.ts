import { meltTarget } from '../core/simulation';
import { getLevel } from '../core/levels';
import type { BoardBlock, BoardGate, CoreState, InteractiveTarget, Position, SimEvent } from '../core/types';
import { CAFE, ALCHEMY_PALETTE as palette, type ThemeColorKey } from './theme';
import {
  drawRoundedRect, drawAlchemyLabel, drawAlchemyRune, drawCrystalTile, drawIceOverlay,
  drawKeyBadge, drawPadlockBadge, drawAxisLock, drawBrassFrame, drawGlassPipe, drawAlchemyCannon, drawIsoVoxel,
} from './primitives';
import { VfxPool } from './particles';

type Ctx = CanvasRenderingContext2D;
type State = Readonly<CoreState>;
type Point = { x: number; y: number };
type Records = Record<number, { stars: number; bestScore: number; bestMoves?: number }>;
type Paint = string | CanvasGradient;
type Control = InteractiveTarget & { w: number; h: number; round: boolean };
export interface DragView extends Position {
  id: string;
  reachable: Position[];
  outside?: boolean;
  gateId?: string;
  readyGateId?: string;
}

const REVEAL_SEC = 0.65;
const SLOT_WAIT_SEC = 0.55;
const tau = Math.PI * 2;
const { ink, inkSoft, card, border } = CAFE;
const [maple, honey, caramel, bark] = CAFE.wood;
const cream = '#FFF5DA', white = '#FFFFFF';
const colors: ThemeColorKey[] = ['red', 'green', 'blue', 'amber'];
const point = (x: number, y: number) => ({ x, y });
const ease = (a: number, b: number, dt: number, rate = 22) => a + (b - a) * (1 - Math.exp(-dt * rate));

function gradient(ctx: Ctx, y: number, h: number, ...stops: string[]) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  return g;
}

function stroke(ctx: Ctx, color: Paint, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function fill(ctx: Ctx, color: Paint, edge?: Paint, width = 1) {
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) stroke(ctx, edge, width);
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: Paint, edge?: Paint, width = 1) {
  drawRoundedRect(ctx, x, y, w, h, r);
  fill(ctx, color, edge, width);
}

function circle(ctx: Ctx, x: number, y: number, r: number, color: Paint, edge?: Paint, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  fill(ctx, color, edge, width);
}

function glow(ctx: Ctx, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, paint: Paint, edge?: Paint, width = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  fill(ctx, paint, edge, width);
}

// Reuse the fixed silhouettes across frames and level changes.
const paths = new Map<string, Path2D>();
function shape(ctx: Ctx, data: string, paint: Paint | null, edge?: Paint, width = 1) {
  let path = paths.get(data);
  if (!path) {
    path = new Path2D(data);
    paths.set(data, path);
  }
  if (paint) {
    ctx.fillStyle = paint;
    ctx.fill(path);
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

function sparkle(ctx: Ctx, x: number, y: number, r: number, paint = white) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  shape(ctx, 'M0 -1Q.09 -.06 .84 0Q.09 .06 0 1Q-.09 .06 -.84 0Q-.09 -.06 0 -1Z', paint);
  ctx.restore();
}

function star(ctx: Ctx, x: number, y: number, r: number, earned = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 24, r / 24);
  const outline = 'M-4 -20Q0 -28 4 -20L9 -11L20 -9Q27 -8 22 -2L14 6L16 17Q17 25 10 21L0 16L-10 21Q-17 25 -16 17L-14 6L-22 -2Q-27 -8 -20 -9L-9 -11Z';
  if (!earned) {
    shape(ctx, outline, '#F6E3C2', '#C39163', 2.4);
    ctx.restore();
    return;
  }
  ctx.translate(0, 2);
  shape(ctx, outline, '#DF802A', '#A25129', 2.4);
  ctx.translate(0, -3);
  shape(ctx, outline, gradient(ctx, -23, 45, '#FFFFA1', '#FFCD37', '#FF9621'), '#AF5926', 2);
  ctx.scale(0.79, 0.79);
  shape(ctx, outline, '#FFEC794D', '#FFF89C', 1.65);
  shape(ctx, 'M-18 -5L-8 -7L-3 -15Q-3 -3 -18 -5', white);
  ctx.restore();
}

// Compress long level names horizontally while keeping the lettering at HUD height.
function label(ctx: Ctx, text: string, x: number, y: number, height: number, paint: Paint, maxWidth = Infinity, edge?: Paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.min(1, maxWidth / (text.length * height * 0.8)), 1);
  drawAlchemyLabel(ctx, text, 0, 0, height, paint, edge);
  ctx.restore();
}

function layout(w: number, h: number) {
  const portrait = w / h < 1.05;
  const hud = Math.min(84, h * (portrait ? 0.115 : 0.149), portrait ? w * 0.205 : 84);
  const dock = Math.max(46, Math.min(w * 0.216, (h - hud) * (portrait ? 0.107 : 0.152), 98));
  const bottom = h - dock;
  const toolD = Math.min(w * 0.21, Math.max(44, dock * 0.8));
  const field = bottom - hud;
  const span = Math.min(w, (h - hud) * 2.14);
  const left = (w - span) / 2;
  const size = portrait ? Math.min(w * 0.784, field * 0.447) : Math.min(span * 0.39, field * 0.811);
  const board = point(portrait ? w / 2 : left + span * 0.25, portrait ? bottom - size * 0.594 : hud + field / 2);
  const step = portrait ? Math.min(w * 0.216, field * 0.126) : Math.min(span * 0.1, field * 0.226);
  const rail = portrait ? point(board.x, board.y - size * 0.56 - step * 0.977)
    : point(left + span * 0.567, board.y);
  const slots = Array.from({ length: 4 }, (_, i) => {
    const d = (i - 1.5) * step;
    return point(rail.x + (portrait ? d : 0), rail.y + (portrait ? 0 : d));
  });
  const stageH = portrait ? Math.min(rail.y - hud - step * 0.54, w * 0.73) : field * 0.94;
  const stageW = portrait ? w * 0.67 : span * 0.37;
  const hero = point(portrait ? w * 0.518 : left + span * 0.803, portrait
    ? (hud + rail.y - step * 0.54) / 2 : hud + field * 0.5);
  const toyScale = Math.min(stageW / 245, stageH / 240);
  const modalScale = Math.min(w / 366, h / 370, 1.23);
  const modal = point(w / 2, h / 2);
  const hudWidth = Math.min(w - Math.min(w * 0.05, hud * 0.8), portrait ? 640 : 1320);
  const hudY = hud * (portrait ? 0.59 : 0.5);
  const hudHeight = hud * (portrait ? 0.68 : 0.75);
  return { w, h, portrait, hud, hudWidth, hudY, hudHeight, dock, toolD, step, size, board, rail, slots,
    hero, stageW, stageH, toyScale, modal, modalScale };
}
type Layout = ReturnType<typeof layout>;

function enabled(s: State, id: string) {
  switch (id) {
    case 'tool:undo': return s.canUndo && s.tools.undo > 0;
    case 'tool:hint': return s.status === 'playing' && s.tools.hint > 0 && s.blocks.length > 0 && s.cannons.includes(null);
    case 'tool:melt': return !!meltTarget(s);
    default: return true;
  }
}

function controls(l: Layout, s: State, selecting: boolean, revealing = false) {
  const { w, h, hudWidth, hudY, hudHeight, portrait, modal, modalScale: k, dock, board, toolD } = l;
  const buttons: Control[] = [];
  function add(id: string, name: string, x: number, y: number, w: number, h = w, round = false) {
    buttons.push({ id, label: name, x, y, w, h, radius: Math.min(w, h) / 2, round });
  }
  function orb(id: string, name: string, x: number, y: number, d: number) {
    add(id, name, x, y, d, d, true);
  }
  if (revealing) {
    add('ui:skip', 'Show results', w / 2, h / 2, w, h);
  } else if (selecting) {
    for (let i = 0; i < s.maxLevels; i++) {
      add('level:' + (i + 1), String(i + 1), modal.x + ((i % 5) - 2) * 61 * k,
        modal.y + (Math.floor(i / 5) * 61 - 68) * k, 51 * k, 51 * k);
    }
    orb('ui:close', 'Close', modal.x + 130 * k, modal.y - 128 * k, 40 * k);
  } else if (s.status === 'playing') {
    const pad = hudHeight * 0.18;
    const levelW = Math.min(hudWidth * (portrait ? 0.211 : 0.265), hudHeight * (portrait ? 1.86 : 5.16));
    const d = Math.min(hudWidth * (portrait ? 0.145 : 0.087), Math.max(44, hudHeight * 0.8));
    add('ui:levels', 'Levels', (w - hudWidth + levelW) / 2 + pad, hudY, levelW, d);
    const end = (w + hudWidth - d) / 2 - pad;
    const gap = d + Math.min(hudWidth * 0.009, d * 0.24);
    orb('ui:mute', 'Sound', end - gap * 2, hudY, d);
    orb('ui:haptics', 'Haptics', end - gap, hudY, d);
    orb('ui:retry', 'Restart', end, hudY, d);
    orb('tool:undo', 'Undo', board.x - toolD * 1.47, h - dock * 0.54, toolD);
    orb('tool:melt', 'Melt', board.x, h - dock * 0.54, toolD);
    orb('tool:hint', 'Hint', board.x + toolD * 1.47, h - dock * 0.54, toolD);
    if (!s.blocks.length && s.remainingVoxels) orb('ui:fast', 'Fast forward', board.x, board.y, Math.min(toolD, l.size * 0.18));
  } else {
    const y = modal.y + 98 * k;
    if (s.status === 'won') {
      const finale = s.level === s.maxLevels;
      add(finale ? 'ui:levels' : 'ui:next', finale ? 'Level Select' : 'Next Level', modal.x, modal.y + 59 * k, 245 * k, 49 * k);
      add(finale ? 'ui:next' : 'ui:retry', finale ? 'Play Again' : 'Replay', modal.x, modal.y + 115 * k, 195 * k, 42 * k);
    } else {
      add('ui:retry', 'Retry', modal.x + (s.canUndo ? 72 : 0) * k, y, (s.canUndo ? 130 : 218) * k, 52 * k);
      if (s.canUndo) add('tool:undo', 'Undo', modal.x - 72 * k, y, 130 * k, 52 * k);
    }
  }
  return buttons;
}

// Each logical x/y stack gets one permanent socket in the toy. Redistribute
// the stacks (never their depth or exposure) along the chapter's silhouette.
const silhouettes = [
  { top: -23, bottom: 48, span: 143, rows: [4, 5, 4] },       // Cupcake frosting
  { top: -17, bottom: 55, span: 149, rows: [6, 6, 5, 3] },    // Tapering glass
  { top: -19, bottom: 45, span: 144, rows: [5, 5, 5, 5] },    // Flat cake tier
  { top: -16, bottom: 60, span: 116, rows: [3, 5, 6, 5, 3] }, // Duck chest
  { top: -14, bottom: 53, span: 111, rows: [4, 6, 6, 5, 3] }, // Dino belly
];

function statue(state: State) {
  const voxels = state.golemVoxels;
  const chapter = Math.floor((state.level - 1) / 4);
  const { top, bottom, span, rows } = silhouettes[chapter];
  const bases = voxels.filter(v => v.gz === 0).sort((a, b) => b.gy - a.gy || a.gx - b.gx);
  const total = rows.reduce((sum, w) => sum + w, 0);
  let weight = 0, next = 0;
  const sockets = new Map<string, Point>();
  const key = (v: State['golemVoxels'][number]) => v.gx + ',' + v.gy;
  for (const [row, ratio] of rows.entries()) {
    weight += ratio;
    const end = Math.round(bases.length * weight / total);
    const count = end - next;
    for (let i = 0; i < count; i++) {
      sockets.set(key(bases[next++]), point(i - (count - 1) / 2, row));
    }
  }

  const front = voxels.map(v => voxels.findIndex(a => a.gx === v.gx && a.gy === v.gy && a.gz === v.gz + 1));
  // Seat each stack flush at the outer surface. Deeper fillings recede into
  // the body, including where neighboring stacks have different heights.
  const depth = voxels.map((_, i) => {
    let d = 0;
    while (front[i] >= 0) { d++; i = front[i]; }
    return d;
  });
  const points = new Map<string, Point>();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [i, v] of voxels.entries()) {
    const slot = sockets.get(key(v))!;
    const x = slot.x * 0.96 + depth[i] * 0.23;
    // The outer stacks follow the curve of the animal's belly. The hit
    // positions use the same projected centers as the visible sprites.
    const curve = chapter >= 3 ? slot.x * slot.x * 0.031 : 0;
    const y = slot.y * 0.94 + slot.x * 0.08 - depth[i] * 0.2 - curve;
    x0 = Math.min(x0, x - 0.48);
    x1 = Math.max(x1, x + 0.93);
    y0 = Math.min(y0, y - 0.94);
    y1 = Math.max(y1, y + 0.54);
    points.set(v.id, point(x, y));
  }
  const width = span / (x1 - x0), height = (bottom - top) / (y1 - y0);
  for (const p of points.values()) {
    p.x = (p.x - (x0 + x1) / 2) * width;
    p.y = (p.y - y0) * height + top;
  }
  const order = voxels.map((_, i) => i).sort((i, j) => {
    const a = voxels[i], b = voxels[j];
    const pa = sockets.get(key(a))!, pb = sockets.get(key(b))!;
    return depth[j] - depth[i] || pb.y - pa.y || pa.x - pb.x;
  });
  return { chapter, order, front, points, width, height };
}

// Draw the foreground lip over the lowest bevel, keeping the hit area clear.
function toyRim(ctx: Ctx, chapter: number) {
  if (chapter === 0) {
    shape(ctx, 'M-71 38Q-44 48 0 46Q44 48 71 38L69 48Q63 58 51 53Q43 69 31 57Q18 67 6 59Q-9 72 -23 57Q-38 68 -48 55Q-68 62 -71 38Z',
      gradient(ctx, 41, 24, white, '#FFE6AF'), '#BD713E', 1.35);
    sprinkles(ctx, 52, 10);
  } else if (chapter === 1) {
    shape(ctx, 'M-77 17Q-63 51 0 52Q63 51 77 17Q59 64 0 63Q-59 64 -77 17Z',
      gradient(ctx, 42, 22, '#FFFFF4', '#FFB4B9'), '#BD6473', 1.5);
    shape(ctx, 'M-48 47Q-33 54 -18 55M-12 56H-6', null, white, 2);
  } else if (chapter === 2) {
    for (let i = -5; i <= 5; i++) {
      circle(ctx, i * 13.5, 45, 7, '#FFF9E7', '#C37650', 1.2);
      circle(ctx, i * 13.5 - 1, 43, 3, i % 2 ? '#FF91A6' : '#FFC459');
    }
  } else if (chapter === 3) {
    // Fold the wing tips over the side bevels, then overlap the last row with foam.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      shape(ctx, 'M65 -4Q48 4 51 14Q48 26 58 29Q64 32 74 27',
        gradient(ctx, -4, 33, '#FFF39A', '#FFBF23'), '#CC711D', 1.6);
      shape(ctx, 'M56 9Q53 15 57 18', null, '#FFFBD5', 2.2);
      ctx.restore();
    }
    shape(ctx, 'M-55 49Q-47 35 -36 46Q-24 44 -21 54Q-9 48 -3 56Q7 50 16 55Q26 40 37 48Q45 37 55 48Q45 70 0 69Q-42 70 -55 49Z',
      gradient(ctx, 48, 22, white, '#B7EDFF', '#72C2F9'), '#61B2DE', 1.2);
    for (const [x, y, r] of [[-52,42,11],[-39,53,9],[-26,61,7],[19,63,6],[38,54,12],[50,39,7]]) {
      circle(ctx, x, y, r, gradient(ctx, y - r, r * 2, white, '#69C7FB'), '#479EDB', 1.2);
      circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.27, white);
    }
  } else {
    shape(ctx, 'M-50 29Q-40 47 0 49Q40 47 50 29Q38 60 0 60Q-38 60 -50 29Z',
      gradient(ctx, 44, 16, '#FFFFCD', '#FFD878'), '#619653', 1.2);
    shape(ctx, 'M-24 48Q-16 51 -5 52M1 52H6', null, white, 1.9);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      shape(ctx, 'M66 -3Q47 5 50 19Q57 31 69 16',
        gradient(ctx, 0, 24, '#ACF497', '#44C28D'), '#297B60', 1.7);
      shape(ctx, 'M54 13Q54 9 59 6', null, '#EAFFBD', 2);
      oval(ctx, 48, 50, 20, 15, gradient(ctx, 34, 30, '#BEF996', '#42B78D'), '#297B60', 1.8);
      shape(ctx, 'M36 44Q40 39 47 39', null, '#E9FFB9', 2.3);
      for (const x of [38, 48, 58]) oval(ctx, x, 58, 4, 5, '#FFF1B4', '#619653', 1);
      ctx.restore();
    }
  }
}

// Project the three facets of the isometric primitive onto a shallower, front-facing grid.
// Rasterize each material once at display resolution, then reuse it across the whole statue.
function voxelSprite(color: ThemeColorKey, exposed: boolean, cracked: boolean, resolution: number) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = Math.ceil(resolution * 2);
  const c = tile.getContext('2d', { willReadFrequently: true })!;
  c.scale(tile.width / 2, tile.height / 2);
  c.translate(1, 1);
  function facet(a: number, b: number, d: number, e: number, path: string) {
    c.save();
    c.transform(a / 48, b / 48, d / 48, e / 48, 0, 0);
    c.clip(new Path2D(path));
    drawIsoVoxel(c, 0, 0, 100, color, { exposed, cracked });
    c.restore();
  }
  facet(0.96, -0.33, 0, 0.94, 'M-52 -28L1 -1V52H-52Z');
  facet(0.45, 0.07, 0, 0.94, 'M-0.5 -1L52 -28V52H-0.5Z');
  facet(0.705, -0.13, 0.51, 0.54, 'M-52 -52H52V-25L0 1L-52 -25Z');
  return tile;
}

function doily(ctx: Ctx) {
  ctx.save();
  ctx.translate(0, 79);
  oval(ctx, 3, 13, 111, 23, '#BD733126');
  oval(ctx, 5, 10, 107, 22, '#BF762B33');
  const cloud = 'M-99 -9Q-96 -25 -68 -22Q-53 -34 -30 -26Q-9 -39 15 -29Q35 -34 53 -24Q78 -28 85 -18Q109 -18 108 -5C125 3 112 20 95 18Q84 32 60 25Q45 37 22 29Q-4 41 -24 29Q-54 36 -65 24Q-90 28 -96 16C-118 15 -121 -5 -99 -9Z';
  shape(ctx, cloud, gradient(ctx, -28, 64, '#FFF2BC', '#FFE3AC', '#EDB478'), '#C4804C', 1.8);
  ctx.translate(0, -3);
  shape(ctx, cloud, gradient(ctx, -22, 55, '#FFF5D9', '#FFFDF9', '#FFE7B9'), '#E8AE76', 1.25);
  for (let i = -3; i <= 3; i++) {
    oval(ctx, i * 28, 23 - i * i * 1.3, 6, 1.8, '#FFFEF8');
  }
  oval(ctx, 2, 0, 86, 18, '#D087436B');
  ctx.restore();
}

function cherry(ctx: Ctx, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  shape(ctx, 'M0 -7Q1 -23 13 -24', null, '#734627', 2.8);
  shape(ctx, 'M4 -18Q-15 -34 -24 -21Q-12 -10 4 -18Z',
    gradient(ctx, -26, 11, '#CCF664', '#50B646'), '#51722D', 1.65);
  shape(ctx, 'M-18 -22L-4 -19', null, '#F1FF9C', 1.4);
  circle(ctx, 0, 0, 14, gradient(ctx, -14, 27, '#FFAB99', '#FF3D56', '#C5243E'), '#93293B', 1.8);
  oval(ctx, -6, -6, 4, 2.9, white);
  circle(ctx, 0, -9, 1.5, cream);
  shape(ctx, 'M0 10Q7 10 10 4', null, '#FF7E72', 1.8);
  ctx.restore();
}

function sprinkles(ctx: Ctx, y: number, spacing = 13) {
  for (let i = -4; i <= 4; i++) {
    ctx.save();
    ctx.translate(i * spacing, y + 3.5 * Math.sin(i * 2.2));
    ctx.rotate(Math.sin(i * 2.6 + 1));
    const color = palette[colors[(i + 5) % 4]];
    box(ctx, -4, -1.7, 8, 3.4, 2, color.main, color.dark, 0.8);
    box(ctx, -2.5, -1.4, 3, 1, 0.5, white);
    ctx.restore();
  }
}

function eyesAndCheeks(ctx: Ctx, t: number, smile: boolean, spacing = 28) {
  const blink = 1 - Math.max(0, Math.cos(t * 1.49 - 3.7)) ** 145;
  for (const side of [-1, 1]) {
    const x = spacing * side;
    oval(ctx, x + side * 10, 10, 10, 5.1, '#FF8990');
    oval(ctx, x + side * 10 - 3, 8.4, 3, 1.2, '#FFCDCA');
    if (smile || blink < 0.2) {
      ctx.beginPath();
      ctx.moveTo(x - 7, 1);
      ctx.quadraticCurveTo(x, -10, x + 7, 1);
      stroke(ctx, ink, 4);
    } else {
      ctx.save();
      ctx.translate(x, -1);
      ctx.scale(1, blink);
      box(ctx, -7.6, -9, 15.2, 18.5, 6.8, gradient(ctx, -9, 19, '#37202A', '#542C22', '#995336'), '#542618', 1.6);
      circle(ctx, -2.4, -4, 3.3, white);
      circle(ctx, 3.4, 2.7, 1.7, '#FFF1BF');
      ctx.restore();
    }
  }
}

function smile(ctx: Ctx, tooth = false) {
  shape(ctx, 'M-12 3Q0 7 12 3Q10 18 0 18Q-10 18 -12 3Z', ink, ink, 2);
  shape(ctx, 'M-7 12Q-1 7 7 12Q0 22 -7 12', '#FF8390');
  if (tooth) shape(ctx, 'M2 5L9 4Q8 12 6 12Q4 12 2 5', white);
}

function cupcake(ctx: Ctx, t: number) {
  // Pleated liner, with a little vanilla rim behind the fruit cubes.
  shape(ctx, 'M-77 -4L-63 73Q0 99 63 73L77 -4Z',
    gradient(ctx, 0, 88, '#CE6C2A', '#FFCB65', '#EE9138'), '#A1522B', 2);
  for (let i = -5; i <= 5; i++) {
    const x = i * 11.5, y = 85 - 0.43 * i * i;
    ctx.beginPath();
    ctx.moveTo(i * 14 - 6, 0);
    ctx.lineTo(x - 5.6, y - 1);
    ctx.quadraticCurveTo(x, y + 5, x + 5.6, y - 1);
    ctx.lineTo(i * 14 + 6, 0);
    fill(ctx, gradient(ctx, 10, 73, '#D68238', i % 2 ? '#FFD86D' : '#FFED97', '#F9B553'), '#C77431', 1.4);
  }
  oval(ctx, 0, -2, 81, 22, cream, '#C5793F', 1.5);
  ctx.save();
  shape(ctx, 'M-64 1Q-66 -22 -40 -27Q-30 -47 0 -45Q35 -45 44 -27Q66 -21 65 1Q54 13 38 6Q16 17 -6 8Q-31 17 -45 7Q-57 11 -64 1Z',
    gradient(ctx, -38, 50, '#EAA956', '#FFF1C5', white), '#BC6938', 1.8);
  for (const side of [-1, 1]) {
    const x = side * 53;
    box(ctx, x - 12, -25, 24, 22, 7, gradient(ctx, -25, 22, '#FFAD39', '#FFF4D6'), '#B75B2A', 1.7);
    box(ctx, x - 10, -15, 20, 12, 5, cream, '#C98846', 1.4);
    box(ctx, x - 4, -9, 1.6, 5, 1, '#D89954');
    box(ctx, x + 3, -9, 1.6, 5, 1, '#D89954');
  }
  ctx.translate(-3, -61);
  // Stepped ears, inset pink tiles and a boxy caramel head.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    shape(ctx, 'M25 -16V-32H35V-43H46V-53H59L67 -48V-8L59 -2H42Z',
      gradient(ctx, -53, 47, '#FFCC6E', '#EC8833'), '#923E21', 2);
    shape(ctx, 'M25 -15V-31H35V-42H46V-52H58V-7Z', '#FFB858', '#A84F24', 1.4);
    shape(ctx, 'M34 -14V-28H43V-38H53V-7Z', '#FF93A2', '#D86551', 1.5);
    shape(ctx, 'M46 -36H51V-19H39V-26H46Z', '#FFC2CB');
    shape(ctx, 'M47 -50H56M37 -40H43', null, '#FFF1A8', 2.4);
    ctx.restore();
  }
  shape(ctx, 'M-57 -17L-45 -23V-29L-34 -35H44L56 -30V-23L66 -17V18L53 30H-48L-57 23Z',
    gradient(ctx, -30, 58, '#FFCA69', '#ED882D', '#CE6329'), '#8F4326', 2);
  shape(ctx, 'M-57 -16H-46V-28H44V-16H54V23L44 31H-47L-57 22Z',
    gradient(ctx, -28, 59, '#FFCF6B', '#FFAA46', '#F18332'), '#A95323', 1.6);
  shape(ctx, 'M-46 -28L-35 -34H44L54 -29L44 -27Z', '#FFE797');
  shape(ctx, 'M-46 -24H-35M-53 -13H-48M32 -23H41V-16', null, '#FFE6A6', 3);
  shape(ctx, 'M54 6L66 0V19L53 30H-48L-58 22V5H-39V10H-18V0H-9V-28H8V0H17V10H39V6Z',
    gradient(ctx, -26, 54, '#FFFDF4', '#FFF5DF', '#FFD698'), '#BD722F', 1.1);
  shape(ctx, 'M54 7L65 2V18L54 28Z', '#E7A258');
  shape(ctx, 'M-45 8V21H-33M-33 12V26M-17 15V25M47 8V23M33 12V25M17 15V25', null, '#DE9B5A88', 1);
  box(ctx, -44, -11, 11, 6, 3, '#FFEAAD');
  box(ctx, 33, -11, 11, 6, 3, '#FFEAAD');
  eyesAndCheeks(ctx, t, false, 27);
  box(ctx, -8, 11, 16, 15, 7, '#FF758B', ink, 1.9);
  shape(ctx, 'M0 15V21', null, '#CB4552', 1.6);
  shape(ctx, 'M-20 9Q-19 1 0 1Q19 1 20 9Q21 21 10 20Q4 20 0 16Q-5 21 -12 20Q-22 20 -20 9Z',
    gradient(ctx, 0, 21, white, '#FFF2D6'), '#BC6B2D', 1.6);
  shape(ctx, 'M-14 16Q-7 21 0 15Q8 21 14 16M0 14V9', null, ink, 2.1);
  box(ctx, -9, 0, 18, 10, 4, '#3D2525', ink, 1);
  box(ctx, -6.5, 1.5, 7, 2.2, 1.1, '#A97158');
  for (let i = 0; i < 2; i++) {
    const w = 16 - i * 5;
    box(ctx, -w, -37 - i * 8, w * 2, 11, 3, gradient(ctx, -37 - i * 8, 11, white, '#FFE4B7'), '#D29158', 1.4);
  }
  cherry(ctx, 1, -46, 0.47);
  ctx.restore();
}

function sundae(ctx: Ctx, t: number) {
  oval(ctx, 0, 80, 52, 10, '#F7B2AF', '#AD6043', 1.9);
  oval(ctx, 0, 77, 51, 9, '#FFF9ED', '#D2826B', 1.3);
  box(ctx, -18, 60, 36, 20, 6, '#FFCCD0', '#B9614B', 1.7);
  const bowl = 'M-85 -6Q-77 71 0 73Q77 71 85 -6Z';
  shape(ctx, bowl, gradient(ctx, -6, 80, '#F691A9', '#FFCEC2', '#FFF5E5'), '#AB5241', 2);
  ctx.save();
  ctx.clip(paths.get(bowl)!);
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 17, 4);
    ctx.lineTo(i * 10, 75);
    stroke(ctx, i % 2 ? '#FF80A0' : white, 10);
  }
  shape(ctx, 'M-72 15Q-61 48 -36 54M49 49Q68 32 71 16', null, '#FFFEEDB8', 4);
  ctx.restore();
  oval(ctx, 0, -7, 89, 19, '#D4F5F2', '#AE5745', 2);
  ctx.save();
  ctx.translate(-55, -76);
  ctx.rotate(-0.48);
  box(ctx, -14, -36, 28, 79, 4, gradient(ctx, -36, 78, '#FFE099', '#DD842D'), '#964820', 2);
  ctx.clip();
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-14, i * 13 - 13);
    ctx.lineTo(14, i * 13 + 13);
    ctx.moveTo(14, i * 13 - 13);
    ctx.lineTo(-14, i * 13 + 13);
    stroke(ctx, '#C7782D', 1.7);
  }
  ctx.restore();
  oval(ctx, -48, -31, 34, 30, gradient(ctx, -60, 58, '#D6FFAC', '#60D6A4'), '#6FA066', 2);
  oval(ctx, 48, -29, 35, 33, gradient(ctx, -62, 65, '#EFC2FF', '#A08AEA'), '#A75D9A', 2);
  shape(ctx, 'M-57 -28C-68 -110 59 -113 57 -28Q47 -6 0 -10Q-50 -8 -57 -28Z',
    gradient(ctx, -91, 70, '#FFFBDD', '#FFF6D2', '#FFB37D'), '#B86647', 2);
  shape(ctx, 'M-55 -53Q-44 -91 0 -91Q41 -91 54 -57Q48 -64 43 -52Q37 -44 34 -60Q27 -70 15 -64Q4 -55 -1 -66Q-7 -71 -17 -68Q-35 -59 -40 -63Q-46 -63 -49 -52Q-52 -46 -55 -53Z',
    gradient(ctx, -91, 43, '#FFA8BC', '#FF5871'), '#D54256', 1.5);
  sprinkles(ctx, -73, 9.5);
  cherry(ctx, -2, -93, 0.94);
  ctx.save();
  ctx.translate(0, -47);
  eyesAndCheeks(ctx, t, false, 24);
  smile(ctx);
  ctx.restore();
}

function cake(ctx: Ctx, t: number) {
  oval(ctx, 0, 81, 50, 9, '#FFE2B7', '#B47550', 1.7);
  shape(ctx, 'M-18 55Q-14 77 -39 80Q0 91 39 80Q14 77 18 55Z',
    gradient(ctx, 60, 25, '#E3AE75', white), '#C58A5C', 1.6);
  oval(ctx, 0, 52, 93, 16, '#FFF7E2', '#AC6B47', 2);
  for (let i = -5; i <= 5; i++) {
    circle(ctx, i * 16, 60 - i * i * 0.45, 9, cream, '#C58259', 1.3);
  }
  oval(ctx, 0, 49, 94, 15, white, border, 2);
  box(ctx, -75, -66, 150, 118, 18, gradient(ctx, -64, 110, '#FFE8A4', '#FFB069'), '#B76C47', 2);
  for (const y of [-28, 7, 37]) box(ctx, -75, y, 150, 10, 5, '#FF97A3', '#C5505B', 1.6);
  shape(ctx, 'M-77 -69C-72 -91 73 -91 77 -69V-44Q72 -34 66 -42V-57Q61 -63 55 -55Q50 -48 43 -56Q41 -65 32 -63Q24 -59 16 -63Q9 -66 6 -56Q0 -44 -6 -56Q-7 -67 -17 -62Q-33 -56 -42 -62Q-49 -61 -50 -57Q-58 -43 -64 -54Q-72 -53 -70 -43Q-76 -35 -77 -44Z',
    gradient(ctx, -84, 42, '#FFFFFF', '#FFF5D7', '#FFE3BA'), '#BF7651', 1.7);
  sprinkles(ctx, -69);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 31, -78);
    box(ctx, -6, -20, 12, 22, 2, side > 0 ? '#67C6FF' : '#FF637D', inkSoft, 1.5);
    shape(ctx, 'M-4 -12L4 -17M-4 -4L4 -9', null, white, 3);
    const flame = 1 + 0.08 * Math.sin(t * 11 + side);
    ctx.scale(1, flame);
    glow(ctx, 0, -30, 20, '#FFB619B3');
    shape(ctx, 'M0 -21Q-13 -22 0 -39Q13 -22 0 -21Z', '#FFD23B', '#EB7816', 1.7);
    oval(ctx, 0, -26, 2.8, 4.7, '#FFFFDD');
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0, -47);
  eyesAndCheeks(ctx, t, true);
  smile(ctx);
  ctx.restore();
}

function duck(ctx: Ctx, t: number) {
  const yellow = gradient(ctx, -91, 105, '#FFF586', '#FFDA39', '#FF9B20');
  const edge = '#AD541E';
  oval(ctx, 0, 23, 76, 55, gradient(ctx, -24, 98, '#FFCF34', '#FFE875', '#FF9B20'), edge, 2);
  oval(ctx, 0, 24, 63, 45, gradient(ctx, -21, 90, '#FFC54C', '#FFF6AE', '#FFDF68'));
  shape(ctx, 'M-24 -81Q-51 -115 -16 -101C-27 -135 7 -113 8 -97Q32 -116 21 -81Z', yellow, edge, 2);
  shape(ctx, 'M-44 -22C-88 -46 -58 -94 -3 -94C54 -94 80 -46 47 -25Q31 -11 -44 -22Z',
    gradient(ctx, -94, 76, '#FFF691', '#FFDF39', '#FFAA2A'), edge, 2.2);
  shape(ctx, 'M-40 -78Q-32 -86 -17 -86M-47 -71L-46 -72', null, '#FFFDE4', 4);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(70, 8);
    ctx.rotate(0.08 * Math.sin(t * 4));
    shape(ctx, 'M-5 -15Q16 -23 28 -29Q42 -34 31 -13Q42 -12 31 1Q39 7 23 15Q3 27 -8 15Z',
      gradient(ctx, -29, 54, '#FFFAB1', '#FFBF22'), edge, 2);
    shape(ctx, 'M19 -14L27 -19M19 -3L27 -8', null, '#F59818', 2);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(-2, -62);
  eyesAndCheeks(ctx, t, false, 28);
  shape(ctx, 'M-17 13Q0 36 18 12Z', '#FD8735', '#943B20', 2);
  shape(ctx, 'M-19 8Q-10 6 -7 2Q-2 -2 6 1Q9 5 18 8Q25 14 16 16Q0 19 -17 16Q-25 15 -19 8Z',
    gradient(ctx, 0, 17, '#FFC042', '#FF7618'), '#A04417', 1.9);
  shape(ctx, 'M-11 9L-4 5', null, '#FFF1A2', 2.8);
  ctx.restore();
  for (const [x, y, r] of [[-75,50,19], [-57,66,18], [-34,76,11], [-82,75,10], [62,62,24],
    [38,76,12], [85,68,11], [92,43,8], [-99,30,7], [90,-46,9], [-79,-64,6]]) {
    const cy = y + Math.sin(t * 2 + x) * 2;
    circle(ctx, x, cy, r, gradient(ctx, cy - r, r * 2, '#FCFFFF', '#A7E5FF', '#68B9FC'), '#519ECC', 1.4);
    circle(ctx, x - r * 0.34, cy - r * 0.38, r * 0.24, white);
    circle(ctx, x + r * 0.29, cy + r * 0.48, r * 0.13, '#FFFDF2');
  }
}

function dino(ctx: Ctx, t: number) {
  const pillow = 'M-87 48Q-85 40 -63 44Q0 29 66 44Q99 37 88 59Q102 89 70 82Q0 99 -69 82Q-101 90 -86 61Z';
  shape(ctx, pillow, gradient(ctx, 33, 60, '#A4D560', '#DDF28C', '#8AC76A'), '#53853D', 2);
  ctx.save();
  ctx.clip(paths.get(pillow)!);
  ctx.fillStyle = '#FFFED964';
  for (let i = -4; i <= 4; i++) ctx.fillRect(i * 21, 35, 10, 57);
  for (let i = 0; i < 3; i++) ctx.fillRect(-94, 30 + i * 20, 185, 10);
  ctx.restore();
  const green = gradient(ctx, -94, 121, '#BEF67D', '#71DC98', '#37B79B');
  const edge = '#30785C';
  shape(ctx, 'M44 -3Q87 20 105 -16C115 53 70 65 38 49Z', green, edge, 2);
  for (const [x, y, a] of [[-24,-86,-0.46], [4,-92,0.08], [32,-84,0.51], [54,-63,0.98],
    [63,-38,1.3], [69,-11,1.6], [79,6,1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + 0.035 * Math.sin(t * 2 + x));
    shape(ctx, 'M-17 2Q-8 -30 2 -25Q11 -23 17 3Z',
      gradient(ctx, -25, 26, '#FFCB98', '#FB758A'), '#C35543', 1.8);
    shape(ctx, 'M-6 -14L-2 -19', null, cream, 2.5);
    ctx.restore();
  }
  oval(ctx, 0, 4, 75, 62, green, edge, 2);
  oval(ctx, 0, 18, 60, 42, gradient(ctx, -20, 78, '#EDB654', '#FFF9BC', '#FFDE86'), '#58AD66', 1.6);
  shape(ctx, 'M-69 -42Q-76 -94 -15 -96C48 -104 68 -76 58 -18H-34Q-62 -19 -69 -42Z', green, edge, 2.2);
  for (const [x, y, r] of [[-23,-84,4],[-10,-87,3],[35,-69,4],[47,-60,3],[45,-73,2]]) {
    circle(ctx, x, y, r, '#40B98A');
  }
  shape(ctx, 'M-58 -69Q-53 -79 -41 -82', null, '#FFFFC0', 3);
  ctx.save();
  ctx.translate(-9, -63);
  oval(ctx, -2, 18, 45, 19, gradient(ctx, 0, 33, '#FFF7CA', '#FDDB73'), '#5DAD5B', 1.3);
  eyesAndCheeks(ctx, t, false, 32);
  for (const side of [-1, 1]) oval(ctx, side * 5, -3, 1.6, 2.4, '#28684D');
  smile(ctx, true);
  ctx.restore();
}

const toys = [cupcake, sundae, cake, duck, dino];

function grain(ctx: Ctx, x: number, y: number, w: number, h: number, rows: number) {
  for (let i = 0; i < rows; i++) {
    const offset = w * (0.1 + 0.85 * ((i * 0.618) % 1));
    const sy = y + h * ((i + 0.5) / rows);
    const wave = Math.min(4, h * 0.03) * Math.sin(i * 4);
    ctx.beginPath();
    ctx.moveTo(x, sy);
    ctx.bezierCurveTo(x + offset * 0.6, sy + wave, x + offset, sy - wave, x + w, sy);
    stroke(ctx, i % 3 ? '#A9592517' : '#FFF5CA55', 1 + (i % 2) * 0.8);
    if (i % 4) continue;
    ctx.beginPath();
    ctx.moveTo(x + offset - w * 0.09, sy + 2);
    ctx.quadraticCurveTo(x + offset, sy + 4 + wave, x + offset + w * 0.06, sy + 1);
    stroke(ctx, '#AC632727', 0.8);
  }
}

function backdrop(ctx: Ctx, l: Layout) {
  const { w, h, hero, stageH, stageW, portrait } = l;
  ctx.fillStyle = gradient(ctx, 0, h, ...CAFE.background);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, hero.x, hero.y, Math.min(stageW, stageH) * 1.2, '#FFCD8366');
  glow(ctx, w * 0.28, 0, Math.max(w, h) * 0.68, '#FFDB9B7A');
  glow(ctx, w * 0.39, h * 0.2, Math.max(w, h) * 0.48, '#FFFDF3CE');
  ctx.save();
  ctx.transform(1, 0, -0.55, 1, 0, 0);
  ctx.fillStyle = gradient(ctx, 0, h, '#FFFFFF38', '#FFFFFF00');
  for (const x of [0.14, 0.58, 1.02]) {
    ctx.fillRect(w * x, 0, w * 0.29, h);
    ctx.fillRect(w * (x + 0.315), 0, w * 0.041, h);
  }
  ctx.restore();
  if (!portrait) {
    const y = h * 0.653;
    box(ctx, 0, y, w, h - y, 0, gradient(ctx, y, h - y, '#FFE9C7', '#FFDBAB', '#F8C790'));
    box(ctx, 0, y, w, 3, 0, '#FFF7DCA8');
    grain(ctx, 0, y, w, h - y, 32);
    glow(ctx, w * 0.6, h * 0.9, w * 0.55, '#FFFBE982');
  }
}

function sunlight(ctx: Ctx, l: Layout, t: number) {
  const { w, h, hero, toyScale } = l;
  ctx.save();
  for (let i = 0; i < 36; i++) {
    const x = w * ((i * 0.618) % 1) + Math.sin(i + t * 0.5) * 8;
    const phase = (i * 0.38263 + t * 0.034) % 1;
    const y = (1 - phase) * (l.portrait ? l.rail.y - l.step / 2 : h * 0.71);
    if (!l.portrait && x < l.rail.x + l.step * 0.65) continue;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.67;
    circle(ctx, x, y, 3 + i % 11, 'rgba(255, 255, 255, 0.55)');
  }
  ctx.translate(hero.x, hero.y);
  ctx.scale(toyScale, toyScale);
  for (const [i, [x, y, size]] of [[-87,-80,11], [89,-89,7], [103,-56,13], [-106,-32,6],
    [-99,10,12], [92,46,7], [118,20,5], [62,-111,5]].entries()) {
    const pulse = Math.sin(t * 2.9 + i * 1.65);
    ctx.globalAlpha = 0.76 + pulse * 0.24;
    glow(ctx, x, y, size * 2.1, '#FFBA3585');
    sparkle(ctx, x, y, size * (1 + pulse * 0.23));
  }
  ctx.restore();
}

function woodTray(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, depth: number) {
  box(ctx, x, y + depth + 5, w, h, radius, '#A958292E');
  box(ctx, x, y + depth, w, h, radius, gradient(ctx, y, h, '#E8BE8C', '#D69F67', '#BC763F'), bark, 2);
  box(ctx, x, y, w, h, radius, gradient(ctx, y, h, '#FFE8B7', maple, honey), '#AD6334', 2);
  box(ctx, x + 3, y + 3, w - 6, h - 6, radius - 3, '#FFF4CF26', '#FFF9DAAB', 2);
  ctx.save();
  ctx.clip();
  grain(ctx, x, y, w, h, Math.ceil(h / 9));
  ctx.restore();
}

function railBounds(l: Layout) {
  const { rail, step, portrait } = l;
  const w = step * (portrait ? 4.18 : 1.02);
  const h = step * (portrait ? 0.66 : 4.12);
  const y = rail.y - h / 2 + step * (portrait ? 0.07 : 0.03);
  return { x: rail.x - w / 2, y, w, h };
}

const candies: Record<string, [string, string, string]> = {
  'tool:undo': ['#38BDF8', '#0284C7', '#09638F'],
  'tool:melt': ['#FBBF24', '#F97316', '#BB4A16'],
  'tool:hint': ['#C084FC', '#A855F7', '#7430A8'],
};

function icon(ctx: Ctx, id: string, disabled: boolean) {
  const cocoa = '#99562E';
  switch (id) {
    case 'ui:mute':
      shape(ctx, 'M-16 -5H-10L-3 -12V12L-10 5H-16Z', cocoa, cocoa, 1.8);
      shape(ctx, 'M3 -6Q10 0 3 6M9 -11Q21 0 9 11', null, cocoa, 3.4);
      break;
    case 'ui:haptics':
      box(ctx, -6.7, -12.5, 13.4, 25, 3, cocoa, cocoa, 2);
      box(ctx, -4.6, -10, 9.2, 15.5, 1, cream);
      circle(ctx, 0, 9, 1.6, cream);
      shape(ctx, 'M11 -6Q15 0 11 6M15 -9Q21 0 15 9M-11 -6Q-15 0 -11 6M-15 -9Q-21 0 -15 9', null, cocoa, 2.5);
      break;
    case 'ui:retry':
      shape(ctx, 'M4 -10A11.2 11.2 0 1 0 11 1', null, cocoa, 4.5);
      shape(ctx, 'M0 -17L10 -11L0 -4Z', cocoa, cocoa, 2);
      break;
    case 'ui:close': shape(ctx, 'M-9 -9L9 9M-9 9L9 -9', null, cocoa, 4.7); break;
    case 'ui:fast': shape(ctx, 'M-15 -11L0 0L-15 11ZM2 -11L17 0L2 11Z', cocoa, cocoa, 2); break;
    case 'tool:undo':
      shape(ctx, 'M-16 -4L-5 -15Q-3 -17 -3 -14V-9H3C21 -9 22 13 6 15H-2Q-6 15 -5 9Q-5 7 -2 7H4C10 7 10 -1 3 -1H-3V4Q-3 7 -6 5L-16 -4Z',
        gradient(ctx, -12, 28, white, '#C3F2FF'), '#19588C', 1.9);
      break;
    case 'tool:melt':
      ctx.save();
      for (let i = 0; i < 8; i++) {
        ctx.rotate(tau / 8);
        box(ctx, -1.5, -19, 3, 5.5, 1.5, '#FFF9A5', '#C05119', 0.9);
      }
      ctx.restore();
      circle(ctx, 0, 0, 11, '#FFF28C', '#D45A1B', 1.8);
      shape(ctx, 'M0 -9C-1 -5 -8 0 -6 5C-4 11 6 10 7 3Q8 1 5 -4L3 -1Q3 -6 0 -9Z',
        gradient(ctx, -7, 14, '#FFA719', '#FF6735'), '#D95417', 1.3);
      shape(ctx, 'M1 0Q-5 6 0 7Q5 7 1 0Z', '#FFF7AB');
      break;
    case 'tool:hint':
      glow(ctx, 0, -3, 25, '#FFE896C9');
      shape(ctx, 'M-5 8Q-5 6 -8 3A10.6 10.6 0 1 1 8 3Q5 6 5 8Z',
        gradient(ctx, -14, 21, '#FFFEC8', '#FFE44A', '#FFA824'), '#86375F', 1.8);
      shape(ctx, 'M-6 -6Q-5 -10 -1 -10M-15 -3H-18M15 -3H18M-11 -13L-13 -16M11 -13L13 -16M0 -17V-20',
        null, '#FFFCC1', 2.15);
      shape(ctx, 'M-3 -2L0 1L3 -2M0 1V7', null, '#DA7418', 1.9);
      box(ctx, -5.5, 8, 11, 6, 2, white, '#723873', 1.8);
      box(ctx, -3, 14, 6, 2.5, 1, '#723873');
      break;
  }
  if (disabled) {
    const slash = 'M-15 -15L15 15';
    shape(ctx, slash, null, cream, 7.5);
    shape(ctx, slash, null, '#E5444A', 4.8);
  }
}

function orb(ctx: Ctx, b: Control, pressed: boolean, disabled = false, count?: number) {
  ctx.save();
  ctx.translate(b.x, b.y + (pressed ? 2 : 0));
  const colors = candies[b.id] && disabled ? ['#E5D8C6', '#BEA695', '#987361'] : candies[b.id];
  const scale = b.radius / 30 * (pressed ? 0.93 : 1) * (colors ? 1 : 0.89);
  ctx.scale(scale, scale);
  circle(ctx, 0, 5, 31, '#A55D3038');
  circle(ctx, 0, 3, 30, honey, '#AC6938', 1.9);
  circle(ctx, 0, 0, 30, gradient(ctx, -30, 60, white, cream, '#FFDFA7'), '#B67343', 1.9);
  if (colors) {
    const [light, dark, edge] = colors;
    circle(ctx, 0, 1, 26, edge, edge, 1.6);
    circle(ctx, 0, -1, 26, gradient(ctx, -27, 53, white, light, dark), edge, 1.6);
    circle(ctx, 0, -2, 23.6, '#FFFFFF00', '#FFFFFF69', 1.2);
    shape(ctx, 'M-19 -13Q-16 -19 -10 -20M-6 -21H-5', null, white, 2.5);
    shape(ctx, 'M10 19Q16 17 19 11', null, '#FFFFFF70', 1.75);
  } else {
    circle(ctx, 0, -0.5, 26, '#FFFEF252', '#FFFFF7', 1.8);
    oval(ctx, -7, -18, 8, 3, white);
  }
  icon(ctx, b.id, disabled && !colors);
  if (count !== undefined) {
    circle(ctx, 21, 21, 11.7, count && !disabled ? gradient(ctx, 9, 23, '#FF9283', '#FF555B', '#DF3B42') : caramel, '#9E4329', 1.6);
    drawAlchemyLabel(ctx, String(count), 21, 21, 12.5, white, '#9C372B');
  }
  ctx.restore();
}

function progress(ctx: Ctx, s: State, left: number, right: number, y: number, height: number) {
  const bh = Math.min(height * 0.49, (right - left) * 0.22);
  const x = left + bh * 0.79, bar = right - x;
  if (bh <= 0) return;
  box(ctx, x - 4, y - bh / 2 - 4, bar + 8, bh + 8, bh, '#FFE7BE', border, 1.5);
  box(ctx, x, y - bh / 2, bar, bh, bh, gradient(ctx, y - bh / 2, bh, '#BD8057', '#EDC18B'), '#B87545', 1.8);
  ctx.save();
  ctx.clip();
  let start = x;
  for (const c of colors) {
    const n = s.golemVoxels.filter(v => v.alive && v.color === c).length;
    if (!n) continue;
    const length = bar * n / s.totalVoxels;
    const p = palette[c];
    ctx.fillStyle = gradient(ctx, y - bh / 2, bh, p.light, p.main, p.dark);
    ctx.fillRect(start, y - bh / 2, length, bh);
    start += length;
  }
  for (let i = 1; i < 9; i++) {
    const sx = x + bar * i / 9;
    if (sx >= start) break;
    ctx.fillStyle = '#8E42384F';
    ctx.fillRect(sx - 1.4, y - bh / 2, 1.4, bh);
    ctx.fillStyle = '#FFFCE87D';
    ctx.fillRect(sx, y - bh / 2, 1.6, bh);
  }
  box(ctx, x, y - bh * 0.45, bar, bh * 0.22, bh, '#FFFFFF65');
  ctx.restore();
  label(ctx, s.remainingVoxels + '/' + s.totalVoxels, x + bar * 0.54, y, bh * 0.64, white, bar * 0.7, ink);
  star(ctx, x - bh * 0.05, y, bh * 0.73);
}

function hudBar(ctx: Ctx, l: Layout, s: State, buttons: Control[], pressed: string, muted: boolean, haptics: boolean) {
  const { w, hudWidth: width, hudHeight: height, hudY: y, portrait } = l;
  const level = buttons.find(b => b.id === 'ui:levels')!;
  const sound = buttons.find(b => b.id === 'ui:mute')!;
  const x = (w - width) / 2, top = y - height / 2;
  box(ctx, x, top + 8, width, height, height * 0.39, '#A457312B');
  box(ctx, x, top + 4, width, height, height * 0.39, '#EFC28D', border, 2);
  box(ctx, x, top, width, height, height * 0.39, gradient(ctx, top, height, card, '#FFF4D8'), border, 2);
  box(ctx, x + 3, top + 3, width - 6, height - 6, height * 0.33, '#FFFFFF00', white, 1.7);
  if (!portrait) {
    const cx = level.x, cy = top + height * 0.06;
    box(ctx, cx - height * 1.47, cy - height * 0.17, height * 2.94, height * 0.34, height * 0.14, card, border, 1.5);
    label(ctx, 'JUICY CRITTER JAM', cx, cy, height * 0.183, inkSoft);
    for (const side of [-1, 1]) sparkle(ctx, cx + side * height * 1.32, cy, height * 0.09, '#E6872F');
  } else if (portrait) {
    const tw = height * 2.65;
    box(ctx, w / 2 - tw / 2, top - height * 0.29, tw, height * 0.41, height * 0.19, card, border, 2);
    ctx.fillStyle = card;
    ctx.fillRect(w / 2 - tw / 2 + 1, top - 1, tw - 2, height * 0.17);
    label(ctx, 'JUICY CRITTER JAM', w / 2, top - height * 0.067, height * 0.17, inkSoft, tw * 0.89);
  }
  const lh = height * 0.64, lx = level.x - level.w / 2, ly = y - lh / 2 + (pressed === level.id ? 2 : 0);
  box(ctx, lx, ly + 2, level.w, lh, lh, '#E99431', '#C0793F', 1.5);
  box(ctx, lx, ly, level.w, lh, lh, gradient(ctx, ly, lh, '#FFEC99', '#FFCD5D'), '#D8943F', 1.5);
  box(ctx, lx + 4, ly + 3, level.w - 8, lh * 0.33, lh, '#FFF8CD80');
  const title = 'LVL ' + s.level + (portrait ? '' : ' · ' + s.levelName.toUpperCase());
  label(ctx, title, level.x - lh * 0.189, ly + lh / 2, lh * (portrait ? 0.39 : 0.43), ink, level.w - lh * 0.86);
  ctx.beginPath();
  const tip = lx + level.w - lh * 0.38;
  ctx.moveTo(tip - lh * 0.1, y - 1);
  ctx.lineTo(tip, y + lh * 0.07);
  ctx.lineTo(tip + lh * 0.1, y - 1);
  stroke(ctx, ink, lh * 0.077);
  const left = lx + level.w + height * (portrait ? 0.14 : 0.52);
  const end = sound.x - sound.radius - height * (portrait ? 0.15 : 0.32);
  const stats = portrait ? 0 : Math.min((end - left) * 0.4, height * 4.6);
  progress(ctx, s, left, end - stats, y, height);
  if (!portrait) {
    for (const [i, title, value] of [[0, 'SCORE', String(s.score)], [1, 'COMBO', 'x' + s.combo]] as const) {
      const sx = end - stats * (i ? 0.23 : 0.69);
      box(ctx, sx - stats * 0.207, y - lh * 0.55, stats * 0.414, lh * 1.1, lh * 0.4,
        i ? '#FFE7C6' : '#FFEDBB', '#E7BD83', 1.3);
      label(ctx, title, sx, y - lh * 0.23, lh * 0.24, inkSoft, stats * 0.35);
      label(ctx, value, sx, y + lh * 0.19, lh * 0.39, ink, stats * 0.35);
    }
  }
  for (const b of buttons) {
    if (!b.round) continue;
    const count = b.id.startsWith('tool:') ? s.tools[b.id.slice(5) as keyof State['tools']] : undefined;
    const off = (b.id === 'ui:mute' && muted) || (b.id === 'ui:haptics' && !haptics);
    const inactive = !enabled(s, b.id);
    if (inactive) ctx.globalAlpha = 0.64;
    orb(ctx, b, b.id === pressed, off || inactive, count);
    ctx.globalAlpha = 1;
    if (!inactive && b.id === 'tool:melt' && s.gates.some(g => g.locked)) {
      drawKeyBadge(ctx, b.x - b.radius * 0.66, b.y - b.radius * 0.62, b.radius * 0.38);
    }
  }
}

function progressLine(ctx: Ctx, text: string, y: number, height: number) {
  const width = text.length * height * 0.8;
  label(ctx, text, -height * 0.79, y, height, inkSoft);
  star(ctx, width / 2, y, height * 0.64);
}

function modalCard(ctx: Ctx, l: Layout, s: State, buttons: Control[], selecting: boolean, records: Records, pressed: string) {
  const { w, h, modal, modalScale: k } = l;
  const won = s.status === 'won';
  const finale = won && s.level === s.maxLevels;
  // Save loading validates level IDs and stars. Replays update the same key.
  const wins = Object.values(records);
  const clearedCount = wins.length;
  const totalStars = wins.reduce((n, entry) => n + entry.stars, 0);
  let heading = won ? 'SWEET VICTORY!' : 'TRAY FULL!';
  if (selecting) heading = 'SELECT LEVEL';
  else if (finale) heading = (clearedCount === s.maxLevels ? 'ALL ' : 'LEVEL ') + s.maxLevels + ' CLEAR!';
  const progress = selecting || finale
    ? clearedCount + '/' + s.maxLevels + (selecting ? '' : ' LEVELS') + ' · ' + totalStars + '/' + s.maxLevels * 3
    : '';
  ctx.fillStyle = 'rgba(74, 44, 42, 0.36)';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(modal.x, modal.y);
  ctx.scale(k, k);
  box(ctx, -170, -166, 340, 332, 26, card);
  drawBrassFrame(ctx, -172, -168, 344, 336, 12);
  if (selecting) {
    label(ctx, heading, 0, -136, 19, ink);
    progressLine(ctx, progress, -111, 14);
  } else {
    if (won) {
      label(ctx, heading, 0, -125, 25, ink, 280);
      for (const i of [-1, 1, 0]) star(ctx, i * 57, i ? -74 : -78, i ? 22 : 28, i + 1 < s.starsEarned);
      sparkle(ctx, -92, -83, 9, '#FFAC25');
      sparkle(ctx, 91, -63, 8, '#FFAC25');
      box(ctx, -137, -40, 274, 64, 15, '#FFECCE');
      label(ctx, 'SCORE ' + s.score, -65, finale ? -28 : -24, 15, ink, 130);
      label(ctx, '+' + s.efficiencyBonus + ' BONUS', 68, finale ? -28 : -24, 13, inkSoft, 120);
      label(ctx, 'MOVES ' + s.moves, finale ? -65 : -97, finale ? -9 : 5, 11, inkSoft, 65);
      label(ctx, 'BEST ' + records[s.level].bestScore, finale ? 68 : -2, finale ? -9 : 5, 12, inkSoft, 91);
      if (finale) progressLine(ctx, progress, 11, 14);
      else label(ctx, 'MIN ' + records[s.level].bestMoves + ' MOVES', 91, 5, 11, inkSoft, 77);
    } else {
      label(ctx, heading, 0, -124, 26, ink);
      label(ctx, 'ALL 4 SLOTS FULL', 0, -90, 14, inkSoft);
      label(ctx, 'NO MATCHING FRUIT!', 0, -68, 16, ink);
      const row = (name: string, y: number, fruit: ThemeColorKey[]) => {
        box(ctx, -136, y - 22, 272, 44, 16, name === 'TRAY' ? '#FFE2CB' : '#DDF6C7');
        label(ctx, name, -88, y, 15, ink);
        fruit.forEach((c, i) => {
          const x = -21 + i * 43;
          circle(ctx, x, y, 18, cream, palette[c].dark, 2);
          drawAlchemyRune(ctx, c, x, y, 30);
        });
      };
      row('TRAY', -25, s.cannons.flatMap(c => c ? [c.color] : []));
      row('NEED', 26, colors.filter(c => s.exposedColorCounts[c]));
    }
  }
  ctx.restore();
  for (const b of buttons) {
    if (b.round) {
      orb(ctx, b, b.id === pressed);
      continue;
    }
    const active = selecting && b.id === 'level:' + s.level;
    const primary = !selecting && b === buttons[0];
    const top = b.y - b.h / 2 + (pressed === b.id ? 3 : 0);
    const [light, middle, shade, edge] = primary
      ? won ? ['#A7F7A7', '#28CF78', '#16A563', '#19613D'] : ['#FFA891', '#FF645F', '#EF4544', '#A72B34']
      : !won && !selecting ? ['#98E6FF', '#38BDF8', '#0284C7', '#155883']
      : active ? ['#FFF59F', '#FFCE54', '#FFA020', '#A96722']
      : selecting ? ['#FFFCDF', '#FFEAC6', '#FFDBA7', '#CB8950']
      : ['#F9CE89', '#D88A46', '#B96932', '#7D421D'];
    const x = b.x - b.w / 2, radius = selecting ? k * 14 : b.h / 2;
    box(ctx, x, top + 3 * k, b.w, b.h, radius, edge);
    box(ctx, x, top, b.w, b.h, radius, gradient(ctx, top, b.h, light, middle, shade), edge, 1.8 * k);
    box(ctx, x + 5 * k, top + 3 * k, b.w - 10 * k, b.h * 0.39, radius, '#FFFFFF3A');
    const record = selecting ? records[Number(b.label)] : undefined;
    const center = top + b.h / 2;
    const cy = center - (record?.bestMoves ? 12 : record ? 6 : 0) * k;
    label(ctx, b.label.toUpperCase(), b.x, cy, k * (primary ? 20 : 16.5), selecting ? ink : white, b.w * 0.88,
      selecting ? undefined : edge);
    if (record) {
      const starY = center + (record.bestMoves ? 4 : 12) * k;
      for (let i = 0; i < 3; i++) star(ctx, b.x + (i - 1) * 14 * k, starY, k * 6.5, i < record.stars);
      if (record.bestMoves) label(ctx, record.bestMoves + ' MOVES', b.x, center + 17 * k, k * 8, inkSoft, k * 42);
    }
  }
  return progress ? heading + ' ' + progress + ' ★' : heading;
}

function gatePosition(l: Layout, s: State, gate: BoardGate) {
  const { size, board } = l;
  const along = size * ((gate.start + gate.span / 2) / s.cols - 0.5);
  const edge = size * 0.53;
  switch (gate.side) {
    case 'top': return point(board.x + along, board.y - edge);
    case 'bottom': return point(board.x + along, board.y + edge);
    case 'left': return point(board.x - edge, board.y + along);
    case 'right': return point(board.x + edge, board.y + along);
  }
}

function mouth(ctx: Ctx, l: Layout, s: State, gate: BoardGate, highlight: number) {
  const pos = gatePosition(l, s, gate);
  const p = palette[gate.color], u = l.size / 100;
  const span = gate.span * 100 / (gate.side === 'top' || gate.side === 'bottom' ? s.cols : s.rows);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(u, u);
  const angle = { top: 0, right: 0.25, bottom: 0.5, left: 0.75 }[gate.side] * tau;
  ctx.rotate(angle);
  if (highlight) {
    const r = 0.9 + highlight * 0.85;
    box(ctx, -span / 2 - r, -2.6 - r, span + r * 2, 5.2 + r * 2, 2.4, '#FFBB37BC', '#F46938', 0.52);
    circle(ctx, 0, 0, 4.2 + r, '#FFF478', '#F46938', 0.55);
  }
  box(ctx, -span / 2, -2.5, span, 5.2, 1, gradient(ctx, -2.5, 5.2, p.light, p.main, p.dark),
    highlight ? '#FFFADD' : p.deep, highlight ? 0.74 : 0.37);
  box(ctx, -span / 2 + 1, -1.87, span - 2, 0.91, 0.45, '#FFFFFF61');
  for (const side of [-1, 1]) {
    box(ctx, side * (span / 2 - 0.86) - 1.2, -3.04, 2.4, 6.18, 0.8,
      gradient(ctx, -3.04, 6.18, '#FFF9CB', maple, caramel), bark, 0.35);
    for (const k of [0.225, 0.352]) {
      const x = side * span * k;
      ctx.beginPath();
      ctx.moveTo(x - 1.35, 0.85);
      ctx.lineTo(x, -0.55 - highlight * 0.3);
      ctx.lineTo(x + 1.35, 0.85);
      stroke(ctx, '#FFFEF3E0', 0.73);
    }
  }
  ctx.rotate(-angle);
  circle(ctx, 0, 0, 4.15, p.light, p.deep, 0.4);
  circle(ctx, 0, 0, 3.63, '#FFF5DE', white, 0.42);
  if (gate.locked) drawPadlockBadge(ctx, 0, 0, 4.03);
  else drawAlchemyRune(ctx, gate.color, 0, 0, 5.6);
  ctx.restore();
}

// Work in board-local coordinates with the rail above the tray, then rotate for
// landscape. The long routes stay outside the playable cells and feed the rim.
function conduits(ctx: Ctx, l: Layout, s: State, t: number, staticOnly = false) {
  const { board, rail, slots, size, step, portrait } = l;
  const width = Math.min(step * 0.183, size * 0.054);
  const distance = portrait ? board.y - rail.y : rail.x - board.x;
  const start = -0.561 * size, end = -distance + step * (portrait ? 0.468 : 0.51);
  ctx.save();
  ctx.translate(board.x, board.y);
  if (!portrait) ctx.rotate(Math.PI / 2);
  for (const [i, c] of s.cannons.entries()) {
    if (staticOnly || !c || c.state !== 'charging') continue;
    const gate = s.gates.find(g => g.id === c.sourceGateId)!;
    const mouth = gatePosition(l, s, gate);
    const x = portrait ? mouth.x - board.x : mouth.y - board.y;
    const y = portrait ? mouth.y - board.y : board.x - mouth.x;
    if (y < -0.5 * size) continue;
    const rim = size * 0.582;
    const side = (Math.sign(x) || (portrait ? 1 : -1)) * rim;
    const path = [point(x, y)];
    if (y > size * 0.5) path.push(point(x, rim), point(side, rim));
    else path.push(point(side, y));
    path.push(point(side, -rim), point((i - 1.5) * size * 0.166, -rim));
    drawGlassPipe(ctx, path, width * 0.57, c.color, Math.min(1, c.chargeProgress * 2), false, t, false);
  }
  for (const [i, c] of s.cannons.entries()) {
    if (!staticOnly && !c) continue;
    const x = (i - 1.5) * step;
    const inlet = (i - 1.5) * size * 0.166;
    const offset = (end - start) * 0.31;
    const path = [[inlet, start], [inlet, start + offset], [x, end - offset], [x, end]] as const;
    ctx.globalAlpha = !staticOnly && c?.state === 'waiting' ? 0.5 : 1;
    drawGlassPipe(ctx, path, width, c?.color ?? 'blue', staticOnly ? 0 : c!.chargeProgress, false, t, false);
  }
  ctx.restore();
  if (staticOnly) return;
  for (const [i, c] of s.cannons.entries()) {
    if (c?.chargeProgress !== 1) continue;
    const waiting = c.state === 'waiting';
    const p = slots[i];
    const mid = (start + end) / 2;
    const x = portrait ? p.x : board.x - mid;
    const y = portrait ? board.y + mid : p.y;
    const u = Math.min(step * 0.0104, 1.19);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.08);
    ctx.scale(u, u);
    box(ctx, -27, -11, 54, 24, 8, '#C17026', '#984A21', 1.6);
    box(ctx, -27, -12, 54, 22, 8, gradient(ctx, -12, 23, '#FFF69E', '#FFC038'), '#C17026', 1.5);
    drawAlchemyLabel(ctx, waiting ? 'WAIT' : '100%', 0, -1, 13.4, waiting ? ink : white, waiting ? undefined : ink);
    ctx.restore();
  }
}

function boardBase(ctx: Ctx, l: Layout, s: State) {
  const { board, size } = l;
  const x = board.x - size / 2, y = board.y - size / 2;
  const frame = size * 0.06, cell = size / s.cols;
  box(ctx, x - frame, y - frame, size + 2 * frame, size + 2 * frame, frame * 1.84, CAFE.bevel);
  drawBrassFrame(ctx, x - frame, y - frame, size + 2 * frame, size + 2 * frame, frame);
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      const sx = x + c * cell, sy = y + r * cell;
      const tone = (r + c) % 2 ? CAFE.tile : CAFE.tileAlt;
      box(ctx, sx + 1, sy + 1, cell - 2, cell - 2, cell * 0.14, '#FFFAE4');
      box(ctx, sx + 1, sy + 1, cell - 2, cell * 0.975 - 2, cell * 0.14,
        gradient(ctx, sy, cell, '#F8DFB7', tone, tone));
    }
  }
}

function piece(ctx: Ctx, b: BoardBlock, pos: Point, cell: number) {
  const has = (row: number, col: number) => b.cells.some(p => p.dr === row && p.dc === col);
  const top = b.cells[0];
  for (const c of b.cells) {
    const { dr, dc } = c;
    const x = pos.x + dc * cell, y = pos.y + dr * cell;
    drawCrystalTile(ctx, x, y, cell, b.color, {
      connectLeft: has(dr, dc - 1), connectRight: has(dr, dc + 1),
      connectTop: has(dr - 1, dc), connectBottom: has(dr + 1, dc),
      showRune: c !== top,
    });
    if (c === top) {
      const cy = b.hasKey ? 0.625 : b.axisLock ? 0.53 : 0.565;
      drawAlchemyRune(ctx, b.color, x + cell * 0.51, y + cell * cy, cell * (b.axisLock ? 0.5 : 0.57));
    }
    if (b.iceCount) drawIceOverlay(ctx, x, y, cell, b.iceCount);
  }
  const size = Math.min(24, cell * 0.35);
  const width = size * (b.ammo > 9 ? 1.39 : 1);
  const x = pos.x + top.dc * cell + size * 0.12 + width / 2;
  const y = pos.y + top.dr * cell + size * 0.59;
  box(ctx, x - width / 2, y - size * 0.46, width, size * 0.92, size / 2, '#FFF7D9', ink, size * 0.08);
  drawAlchemyLabel(ctx, String(b.ammo), x, y, size * 0.58, ink, undefined, width * 0.83);
  if (b.hasKey) drawKeyBadge(ctx, pos.x + (top.dc + 0.75) * cell, pos.y + (top.dr + 0.24) * cell, cell * 0.23);
  if (b.axisLock) {
    const cy = b.axisLock === 'vertical' ? 0.5 : b.hasKey ? 0.64 : 0.54;
    drawAxisLock(ctx, pos.x + (top.dc + 0.5) * cell, pos.y + (top.dr + cy) * cell, cell, b.axisLock === 'vertical');
  }
}

function outline(ctx: Ctx, b: BoardBlock, pos: Point, cell: number, tint: string, pulse: number) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.beginPath();
  for (const { dr, dc } of b.cells) {
    const corners = [[dc, dr], [dc + 1, dr], [dc + 1, dr + 1], [dc, dr + 1]];
    for (let i = 0; i < 4; i++) {
      const [x, y] = corners[i], [x2, y2] = corners[(i + 1) % 4];
      if (b.cells.some(c => c.dr === dr + x - x2 && c.dc === dc + y2 - y)) continue;
      ctx.moveTo(x * cell, y * cell);
      ctx.lineTo(x2 * cell, y2 * cell);
    }
  }
  ctx.lineCap = 'round';
  stroke(ctx, '#FB70299C', cell * (0.074 + pulse * 0.035));
  stroke(ctx, tint, cell * (0.033 + pulse * 0.024));
  ctx.restore();
}

function guideArrow(ctx: Ctx, a: Point, b: Point, cell: number, t: number) {
  const len = Math.hypot(a.x - b.x, a.y - b.y);
  if (len < 1) return;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const u = Math.min(len, cell);
  const tip = len - (0.22 + 0.06 * Math.sin(t * 5)) * u;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(tip * 0.48, -u * 0.31, tip, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.setLineDash([u * 0.105, u * 0.146]);
  ctx.lineDashOffset = -t * u * 0.68;
  stroke(ctx, '#FFF9BEAD', u * 0.18);
  stroke(ctx, '#E95E37', u * 0.125);
  stroke(ctx, '#FFEB69', u * 0.071);
  ctx.setLineDash([]);
  ctx.translate(tip, 0);
  ctx.rotate(Math.atan2(u * 0.62, tip * 1.04));
  ctx.beginPath();
  ctx.moveTo(-u * 0.19, -u * 0.177);
  ctx.lineTo(u * 0.098, 0);
  ctx.lineTo(-u * 0.19, u * 0.177);
  ctx.closePath();
  fill(ctx, '#FFDE44', '#E95E37', u * 0.04);
  ctx.restore();
}

function socket(ctx: Ctx, p: Point, step: number) {
  ctx.save();
  ctx.translate(p.x, p.y + step * 0.063);
  ctx.scale(step / 100, step / 100);
  oval(ctx, 0, 4, 40, 24, '#FFF1BC', '#DA9254', 1.7);
  oval(ctx, 0, 1, 40, 24, gradient(ctx, -23, 48, '#FBCB90', '#FFDE9B'), '#A96236', 1.8);
  oval(ctx, 0, 0, 33.5, 18.7, gradient(ctx, -19, 39, '#A65931', '#EEB06E'), '#A45C30', 1.45);
  ctx.clip();
  oval(ctx, 0, 7, 32, 17.5, gradient(ctx, -12, 33, '#D89153', '#F1BD80'), '#BA6F3A', 1.35);
  // A shallow paw stamp helps the empty cradles read as critter seats.
  oval(ctx, 0, 7.5, 8, 4, '#B8663454');
  for (let i = -1; i <= 1; i++) oval(ctx, i * 8, i ? 1 : -1, 2.9, 2.4, '#B8663454');
  ctx.restore();
}

function colorChips(ctx: Ctx, l: Layout, s: State, danger: number) {
  const exposed = colors.filter(c => s.exposedColorCounts[c]);
  const unit = l.portrait ? Math.min(l.stageH / 4.84, l.w * 0.079) : Math.min(l.stageW / 10.6, l.dock * 0.48);
  for (const [i, c] of exposed.entries()) {
    const p = palette[c];
    const offset = i - (exposed.length - 1) / 2;
    const x = l.portrait ? l.w * 0.115 : l.hero.x + offset * (danger ? 2.44 : 2.27) * unit;
    const y = l.portrait ? l.hero.y + offset * (danger ? 1.42 : 1.26) * unit : l.h - l.dock * 0.73;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit / 40, unit / 40);
    if (danger) {
      const r = 2.3 + 2.7 * danger;
      box(ctx, -40 - r, -20 - r, 80 + r * 2, 40 + r * 2, 24 + r, '#FFDE53', '#EF6234', 3);
    }
    box(ctx, -40, -16, 80, 39, 20, '#C374464F');
    box(ctx, -40, -20, 80, 40, 20, gradient(ctx, -20, 40, p.light, p.main, p.dark), white, 3);
    circle(ctx, -19, 0, 16, cream, white, 1.2);
    drawAlchemyRune(ctx, c, -19, 0, 27.5);
    drawAlchemyLabel(ctx, String(s.exposedColorCounts[c]), 15, 0, 18, white, ink, 33);
    ctx.restore();
  }
}

function blockCenter(b: BoardBlock, p: Point, cell: number) {
  const x = b.cells.reduce((n, c) => n + c.dc, 0) / b.cells.length;
  const y = b.cells.reduce((n, c) => n + c.dr, 0) / b.cells.length;
  // The mean of a concave piece can be in a hole. Fall back to its nearest occupied cell.
  const closest = b.cells.reduce((best, c) =>
    Math.hypot(c.dc - x, c.dr - y) < Math.hypot(best.dc - x, best.dr - y) ? c : best);
  const inside = Math.abs(closest.dc - x) <= 0.5 && Math.abs(closest.dr - y) <= 0.5;
  return point(p.x + ((inside ? x : closest.dc) + 0.5) * cell, p.y + ((inside ? y : closest.dr) + 0.5) * cell);
}

export class CanvasRenderer {
  private readonly ctx: Ctx;
  private readonly playLabel: string | null;
  private readonly staticCache = document.createElement('canvas');
  private cachedLevel = 0;
  private readonly boardLayer = document.createElement('canvas');
  private boardKey = '';
  private winRevealTimer = REVEAL_SEC;
  private hintStart = 0;
  private waitStart = -Infinity;
  private frost?: { id: string; time: number };
  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private readonly vfx = new VfxPool();
  private readonly motion = new Map<string, Position>();
  private scoreBadge?: { time: number; points: number };
  private readonly barrels = Array.from({ length: 4 }, () => ({ angle: 0, kick: 0 }));
  private readonly draining: Array<{ block: BoardBlock; start: Position; end: Position; age: number }> = [];
  private l!: Layout;
  private model!: ReturnType<typeof statue>;
  private origin!: Point;
  private time = 0;
  private shake = 0;
  private dpr = 1;
  private buttons: Control[] = [];
  drag?: DragView;
  pressed = '';
  selecting = false;
  readonly records: Records = {};

  constructor(private canvas: HTMLCanvasElement, private state: State) {
    // Match the backing store of the static, tile and sprite canvases.
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;
    this.playLabel = canvas.ariaLabel;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.l = layout(Math.max(1, rect.width), Math.max(1, rect.height));
    this.canvas.width = this.staticCache.width = Math.ceil(this.l.w * this.dpr);
    this.canvas.height = this.staticCache.height = Math.ceil(this.l.h * this.dpr);
    this.boardLayer.width = this.boardLayer.height = Math.ceil(this.l.size * 1.22 * this.dpr);
    this.cachedLevel = 0;
    const { selecting, winRevealTimer } = this;
    this.reset(this.state);
    this.selecting = selecting;
    this.winRevealTimer = winRevealTimer;
  }

  private cacheScene() {
    const bg = this.staticCache.getContext('2d', { alpha: false, willReadFrequently: true })!;
    for (const c of [this.ctx, bg]) {
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.lineCap = c.lineJoin = 'round';
    }
    backdrop(bg, this.l);
    const { board, h, dock, toolD } = this.l;
    const dw = toolD * 4.44;
    woodTray(bg, board.x - dw / 2, h - dock * 0.59, dw, dock * 1.1, dock * 0.29, 4);
    const { slots, step, hero, toyScale } = this.l;
    const tray = railBounds(this.l);
    woodTray(bg, tray.x, tray.y, tray.w, tray.h, step * 0.27, step * 0.095);
    boardBase(bg, this.l, this.state);
    conduits(bg, this.l, this.state, 0, true);
    for (const p of slots) socket(bg, p, step);
    bg.save();
    bg.translate(hero.x, hero.y);
    bg.scale(toyScale, toyScale);
    doily(bg);
    bg.restore();
    this.cachedLevel = this.state.level;
  }

  reset(s: State) {
    this.state = s;
    this.motion.clear();
    if (this.cachedLevel !== s.level) this.cacheScene();
    this.scoreBadge = this.frost = undefined;
    this.waitStart = -Infinity;
    this.skipReveal();
    this.boardKey = '';
    this.draining.length = 0;
    this.sprites.clear();
    this.shake = 0;
    this.vfx.clear();
    this.drag = undefined;
    this.pressed = '';
    this.selecting = false;
    this.model = statue(s);
    this.origin = this.l.hero;
    this.barrels.forEach((v, i) => {
      v.kick = 0;
      v.angle = this.aim(i, this.origin);
    });
  }

  enabled(id: string) { return enabled(this.state, id); }
  skipReveal() { this.winRevealTimer = REVEAL_SEC; }
  pulseHint() { this.hintStart = this.time; }
  waitForSlot() { this.waitStart = this.time; }

  knock(b: BoardBlock) {
    this.frost = { id: b.id, time: this.time };
    const p = blockCenter(b, this.blockPosition(b), this.cell);
    const x = Math.max(95, Math.min(this.l.w - 95, p.x));
    this.vfx.emitPopup(x, Math.max(this.l.hud + 76, p.y - this.cell * 0.3), 'FROZEN ' + b.iceCount, 'blue');
  }

  get cell() { return this.l.size / this.state.cols; }

  private corner(p: Position) {
    const { board, size } = this.l;
    return point(board.x - size / 2 + p.c * this.cell, board.y - size / 2 + p.r * this.cell);
  }

  private blockPosition(b: BoardBlock) {
    const p = this.corner(this.motion.get(b.id) ?? b);
    if (this.frost?.id === b.id) {
      const age = this.time - this.frost.time;
      p.x += Math.sin(age * 96) * Math.exp(-age * 12) * this.cell * 0.12;
    }
    return p;
  }

  blockTarget(b: BoardBlock): InteractiveTarget {
    const center = blockCenter(b, this.blockPosition(b), this.cell);
    return { id: 'tap_block:' + b.id, label: b.color + ' · ' + b.ammo, ...center, radius: this.cell * 0.42 };
  }

  blockAt(x: number, y: number) {
    if (this.selecting || this.state.status !== 'playing') return;
    return this.state.blocks.find(b => {
      const p = this.blockPosition(b);
      return b.cells.some(({ dr, dc }) => Math.abs((x - p.x) / this.cell - dc - 0.5) <= 0.5
        && Math.abs((y - p.y) / this.cell - dr - 0.5) <= 0.5);
    });
  }

  getControls(): InteractiveTarget[] {
    return this.buttons.map(({ id, label, x, y, radius }) => ({ id, label, x, y, radius }));
  }

  controlAt(x: number, y: number) {
    return this.buttons.find(b => b.round
      ? Math.hypot(x - b.x, y - b.y) <= b.radius
      : Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2);
  }

  outsideModal(x: number, y: number) {
    const { modal, modalScale } = this.l;
    return Math.abs(x - modal.x) > 172 * modalScale || Math.abs(y - modal.y) > 168 * modalScale;
  }

  private voxel(id: string) {
    const p = this.model.points.get(id)!;
    const scale = this.l.toyScale;
    return point(this.origin.x + p.x * scale, this.origin.y + p.y * scale);
  }

  private aim(i: number, target: Point) {
    const slot = this.l.slots[i];
    return Math.atan2(target.y - slot.y, target.x - slot.x);
  }

  private effect(ev: SimEvent, previous: State) {
    const { slots, step, hero, stageW, stageH } = this.l;
    const s = this.state;
    switch (ev.type) {
      case 'sand_drain': {
        const b = previous.blocks.find(b => b.id === ev.blockId)!;
        const gate = gatePosition(this.l, s, s.gates.find(g => g.id === ev.gateId)!);
        const end = { r: ev.cells[0].r - b.cells[0].dr, c: ev.cells[0].c - b.cells[0].dc };
        this.draining.push({ block: b, start: this.motion.get(b.id) ?? b, end, age: 0 });
        this.motion.delete(b.id);
        for (const p of ev.cells) {
          const { x, y } = this.corner(p);
          this.vfx.emitSandStream(x + this.cell / 2, y + this.cell / 2, gate.x, gate.y, ev.color, 30);
        }
        break;
      }
      case 'cannon_fire': {
        const target = this.voxel(ev.voxelId);
        const slot = slots[ev.slotIndex], barrel = this.barrels[ev.slotIndex];
        barrel.kick = 1;
        barrel.angle = this.aim(ev.slotIndex, target);
        // The critter spout retracts by six local units on impact.
        const length = (40 - 6 * barrel.kick) * step / 80;
        this.vfx.emitBeam(slot.x + length * Math.cos(barrel.angle), slot.y + length * Math.sin(barrel.angle),
          target.x, target.y, ev.color);
        break;
      }
      case 'voxel_shatter': {
        const p = this.voxel(ev.voxelId);
        this.vfx.emitVoxelShatter(p.x, p.y, ev.color, 8);
        const last = this.scoreBadge;
        const carry = last && this.time - last.time <= 0.18 ? last.points : 0;
        this.scoreBadge = { points: carry + ev.damagePopup, time: this.time };
        this.shake = Math.min(5.4, this.shake + 3.7);
        break;
      }
      case 'ice_melt': {
        const b = s.blocks.find(b => b.id === ev.blockId)!;
        const p = blockCenter(b, this.blockPosition(b), this.cell);
        this.vfx.emitIceBurst(p.x, p.y);
        break;
      }
      case 'gate_unlock': {
        const p = gatePosition(this.l, s, s.gates.find(g => g.id === ev.gateId)!);
        this.vfx.emitKeyBurst(p.x, p.y);
        break;
      }
      case 'level_won':
        this.winRevealTimer = 0;
        this.vfx.emitVictoryBurst(hero.x, hero.y, stageW, stageH);
        break;
    }
  }

  private drawStage(danger: number) {
    const { ctx, l, state: s, time: t, model } = this;
    const { toyScale } = l;
    sunlight(ctx, l, t);
    ctx.save();
    ctx.translate(this.origin.x, this.origin.y);
    ctx.scale(toyScale, toyScale);
    toys[model.chapter](ctx, t);
    const { width, height, points } = model;
    for (const i of model.order) {
      const v = s.golemVoxels[i];
      if (!v.alive) continue;
      const outer = s.golemVoxels[model.front[i]];
      const exposed = !outer?.alive;
      const cracked = !!outer && exposed;
      const p = points.get(v.id)!;
      const key = v.color + exposed + cracked;
      if (!this.sprites.has(key)) {
        this.sprites.set(key, voxelSprite(v.color, exposed, cracked, width * toyScale * this.dpr * 1.4));
      }
      ctx.drawImage(this.sprites.get(key)!, p.x - 0.52 * width, p.y - 1.4 * height, width * 2, height * 2);
      if (exposed && v.part === 'core') {
        circle(ctx, p.x, p.y, height * 0.349, cream, palette[v.color].deep, height * 0.046);
        drawAlchemyRune(ctx, v.color, p.x, p.y, height * 0.57);
      }
    }
    toyRim(ctx, model.chapter);
    ctx.restore();
    colorChips(ctx, l, s, danger);
  }

  private drawTiles() {
    const { l, state: s, cell } = this;
    const x = Math.round((l.board.x - l.size * 0.61) * this.dpr) / this.dpr;
    const y = Math.round((l.board.y - l.size * 0.61) * this.dpr) / this.dpr;
    const idle = s.blocks.filter(b => {
      const p = this.motion.get(b.id)!;
      return b.id !== this.drag?.id && b.id !== this.frost?.id && Math.abs(p.r - b.r) + Math.abs(p.c - b.c) < 0.001;
    });
    const key = s.gates.map(g => +g.locked).join('') + '/' + idle.map(b => b.id + ':' + b.r + ',' + b.c + ',' + b.iceCount).join('/');
    if (key !== this.boardKey) {
      const ctx = this.boardLayer.getContext('2d', { willReadFrequently: true })!;
      ctx.resetTransform();
      ctx.clearRect(0, 0, this.boardLayer.width, this.boardLayer.height);
      ctx.scale(this.dpr, this.dpr);
      ctx.translate(-x, -y);
      for (const b of idle) piece(ctx, b, this.corner(b), cell);
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const gate of s.gates) mouth(ctx, l, s, gate, 0);
      this.boardKey = key;
    }
    const size = this.boardLayer.width / this.dpr;
    this.ctx.drawImage(this.boardLayer, x, y, size, size);
    for (const b of s.blocks) {
      if (!idle.includes(b) && b.id !== this.drag?.id) piece(this.ctx, b, this.blockPosition(b), cell);
    }
  }

  private drawBoard() {
    const { ctx, state: s, l, drag, cell, time } = this;
    const age = time - this.hintStart;
    const pulse = Math.cos(age * 5.2) * 0.5 + 0.5;
    const melt = this.pressed === 'tool:melt' ? meltTarget(s) : null;
    const tutorial = s.tutorialActive && s.level === 1 && !s.moves ? getLevel(1).tutorialHint : undefined;
    const hint = drag || melt ? undefined : s.hintMove ?? tutorial;
    this.drawTiles();
    for (const gate of s.gates) {
      const lit = hint?.gateId === gate.id || (!drag?.outside && drag?.gateId === gate.id);
      const snap = drag?.readyGateId === gate.id || (melt && 'gateId' in melt && melt.gateId === gate.id);
      if (snap || lit) mouth(ctx, l, s, gate, snap ? 1.6 + pulse : 0.45 + 0.5 * pulse);
    }
    if (melt && 'blockId' in melt) {
      const frozen = s.blocks.find(b => b.id === melt.blockId)!;
      outline(ctx, frozen, this.blockPosition(frozen), cell, '#FFED6A', 1.5 + pulse);
    }
    const selected = s.blocks.find(b => b.id === drag?.id);
    if (drag && selected) {
      const p = palette[selected.color];
      const seen = new Set<number>();
      for (const anchor of drag.reachable) {
        for (const c of selected.cells) {
          const r = anchor.r + c.dr, col = anchor.c + c.dc;
          const id = r * s.cols + col;
          if (seen.has(id)) continue;
          seen.add(id);
          const { x, y } = this.corner({ r, c: col });
          box(ctx, x + 3, y + 3, cell - 6, cell - 6, cell * 0.12, p.main + '27', p.light + '59');
        }
      }
    }
    for (const d of this.draining) {
      const t = Math.min(1, d.age / 0.16);
      const a = 1 - (1 - t) ** 4;
      const pos = this.corner({ r: d.start.r + (d.end.r - d.start.r) * a, c: d.start.c + (d.end.c - d.start.c) * a });
      ctx.save();
      ctx.globalAlpha = 1 - t * t;
      piece(ctx, d.block, pos, cell);
      ctx.restore();
    }
    if (selected) {
      const p = this.blockPosition(selected);
      piece(ctx, selected, p, cell);
      outline(ctx, selected, p, cell, cream, 0.6);
    }
    const b = s.blocks.find(b => b.id === hint?.blockId);
    if (!hint || !b) return;
    const p = this.blockPosition(b);
    const tint = s.hintMove ? '#FF9F24' : '#FFD83A';
    outline(ctx, b, p, cell, tint, pulse);
    const gate = s.gates.find(g => g.id === hint.gateId);
    const from = blockCenter(b, p, cell);
    let target: Point;
    if (gate) target = gatePosition(l, s, gate);
    else if (s.hintMove) {
      const { targetR, targetC } = s.hintMove;
      const dest = this.corner({ r: targetR, c: targetC });
      target = blockCenter(b, dest, cell);
      ctx.save();
      for (const { dr, dc } of b.cells) {
        if (b.cells.some(c => b.r + c.dr === targetR + dr && b.c + c.dc === targetC + dc)) continue;
        const x = dest.x + dc * cell, y = dest.y + dr * cell;
        drawRoundedRect(ctx, x + 3, y + 3, cell - 6, cell - 6, cell * 0.13);
        fill(ctx, '#FFDF517A', '#E24928', cell * (0.098 + pulse * 0.04));
        ctx.setLineDash([cell * 0.17, cell * 0.12]);
        ctx.lineDashOffset = -age * cell * 0.58;
        stroke(ctx, '#FFFF82', cell * 0.063);
        ctx.setLineDash([]);
      }
      ctx.restore();
    } else return;
    // Start beside the fruit. Keep a short setup arrow clear of the axis chevrons.
    const dx = target.x - from.x, dy = target.y - from.y;
    const scale = cell / (Math.hypot(dx, dy) || cell);
    const offset = b.axisLock && b.cells.length === 1 ? 0.28 : 0;
    const inset = gate ? 0.21 : 0.04;
    from.x += (dx * inset - dy * offset) * scale;
    from.y += (dy * inset + dx * offset) * scale;
    guideArrow(ctx, from, target, cell, age);
  }

  private drawSlotWait() {
    const { ctx, l } = this;
    const { step, rail, portrait } = l;
    const t = (this.time - this.waitStart) / SLOT_WAIT_SEC;
    const { x, y, w, h } = railBounds(l);
    const pad = step * (0.025 + 0.025 * Math.sin(Math.PI * t));
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    drawRoundedRect(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, step * 0.27);
    stroke(ctx, '#FF962FA8', step * 0.065);
    stroke(ctx, '#FFF4A9', step * 0.028);
    const cy = rail.y + step * ((portrait ? -0.62 : 0.03) - 0.09 * t);
    const size = Math.min(17, step * 0.18);
    const text = 'WAIT SLOT!';
    box(ctx, rail.x - size * 4.6, cy - size, size * 9.2, size * 2, size, '#FFF6C9', '#D86D25', 2);
    label(ctx, text, rail.x, cy, size, ink);
    ctx.restore();
    return text;
  }

  private drawScore() {
    if (!this.scoreBadge) return;
    const { ctx, l, scoreBadge } = this;
    const age = this.time - scoreBadge.time;
    if (age >= 0.64) return;
    const width = l.portrait ? Math.min(l.w * 0.185, 76) : 104;
    // Right rim only, opposite the portrait target chips. Keep the full pill
    // outside the face at all times, even when the text grows to four digits.
    const x = Math.min(l.w - width / 2 - 5, l.hero.x + 91 * l.toyScale + width * 0.35);
    const y = l.hero.y + l.toyScale * (36 - 58 * age);
    const height = width * (0.4 + Math.exp(-age * 26) * 0.05);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (0.64 - age) * 4);
    box(ctx, x - width / 2, y - height / 2, width, height, height / 2, '#FFF6C9', '#D86D25', 2);
    label(ctx, '+' + scoreBadge.points, x, y, height * 0.58, ink, width * 0.83);
    ctx.restore();
  }

  // Update interaction geometry and event effects immediately, even if several
  // inputs arrive before the next animation frame. Only rasterize once per frame.
  update(s: State, dt: number, events: SimEvent[]) {
    const { l } = this;
    const previous = this.state;
    this.state = s;
    this.time += dt;
    if (s.cannons.includes(null)) this.waitStart = -Infinity;
    this.shake *= Math.exp(-dt * 15);
    this.winRevealTimer = Math.min(REVEAL_SEC, this.winRevealTimer + dt);
    const clearance = l.hero.y - l.hud - 117 * l.toyScale;
    const bounce = Math.sin(Math.PI * this.winRevealTimer / REVEAL_SEC)
      * Math.max(3, Math.min(11, clearance / l.toyScale - 2));
    this.origin = point(l.hero.x + Math.sin(this.time * 38) * this.shake * l.toyScale,
      l.hero.y + (Math.sin(this.time * 2.35) * 2.5 - this.shake - bounce) * l.toyScale);
    this.vfx.update(dt);
    if (this.frost && this.time - this.frost.time > 0.24) this.frost = undefined;
    for (let i = this.draining.length - 1; i >= 0; i--) {
      if ((this.draining[i].age += dt) >= 0.16) this.draining.splice(i, 1);
    }
    for (const b of s.blocks) {
      const prev = this.motion.get(b.id) ?? b;
      const drag = this.drag?.id === b.id ? this.drag : null;
      this.motion.set(b.id, {
        r: drag?.r ?? ease(prev.r, b.r, dt, 26),
        c: drag?.c ?? ease(prev.c, b.c, dt, 26),
      });
    }
    s.cannons.forEach((c, i) => {
      const target = c?.lastTargetVoxelId ? this.voxel(c.lastTargetVoxelId) : this.origin;
      const barrel = this.barrels[i];
      barrel.angle = ease(barrel.angle, this.aim(i, target), dt, 24);
      barrel.kick *= Math.exp(-dt * 19);
    });
    for (const ev of events) this.effect(ev, previous);
    const revealing = s.status === 'won' && this.winRevealTimer < REVEAL_SEC;
    this.buttons = controls(l, s, this.selecting, revealing);
  }

  render(muted: boolean, haptics: boolean) {
    const { ctx, l, state: s } = this;
    const modal = this.selecting || s.status === 'lost' || (s.status === 'won' && this.winRevealTimer >= REVEAL_SEC);
    this.drawScene(muted, haptics);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, l.hud, l.w, l.h - l.hud);
    ctx.clip();
    this.vfx.render(ctx);
    ctx.restore();
    this.drawScore();
    const description = modal ? modalCard(ctx, l, s, this.buttons, this.selecting, this.records, this.pressed)
      : this.time - this.waitStart < SLOT_WAIT_SEC ? this.drawSlotWait() : this.playLabel;
    if (this.canvas.ariaLabel !== description) this.canvas.ariaLabel = description;
  }

  private drawScene(muted: boolean, haptics: boolean) {
    const { ctx, l, state: s } = this;
    ctx.drawImage(this.staticCache, 0, 0, l.w, l.h);
    const danger = s.cannons.filter(c => c?.state === 'waiting').length >= 3
      ? 0.55 + 0.45 * Math.sin(this.time * 7) : 0;
    this.drawStage(danger);
    conduits(ctx, l, s, this.time);
    this.drawBoard();
    const crowded = s.cannons.filter(Boolean).length >= 3;
    l.slots.forEach((p, i) => {
      const cannon = s.cannons[i];
      if (!cannon) {
        if (danger) {
          const u = l.step / 100;
          const y = p.y + u * 7;
          oval(ctx, p.x, y, (41 + danger * 3) * u, (25 + danger * 3) * u, '#FF87512B', '#F14B38', u * (3 + 2 * danger));
          oval(ctx, p.x, y, 39 * u, 23 * u, '#FF744D', '#FFF3AC', 2 * u);
          label(ctx, '1 SLOT!', p.x, y, 13 * u, white, u * 65, '#9E3925');
        }
        return;
      }
      const { angle, kick } = this.barrels[i];
      drawAlchemyCannon(ctx, p.x, p.y, l.step / 80, angle, cannon.color, {
        chargeProgress: cannon.chargeProgress, recoil: kick, ammo: cannon.ammo,
        state: cannon.state, crowded, pulseTime: this.time,
      });
    });
    const hudButtons = this.selecting || s.status !== 'playing' ? controls(l, { ...s, status: 'playing' }, false) : this.buttons;
    hudBar(ctx, l, s, hudButtons, this.pressed, muted, haptics);
  }
}
