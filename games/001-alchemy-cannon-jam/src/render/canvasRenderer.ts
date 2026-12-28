import { meltTarget } from '../core/simulation';
import { getLevel } from '../core/levels';
import type { BoardBlock, BoardGate, CoreState, InteractiveTarget, Position, SimEvent } from '../core/types';
import { CAFE, ALCHEMY_PALETTE as palette, type ThemeColorKey } from './theme';
import {
  drawRoundedRect, drawAlchemyLabel, drawAlchemyRune, drawCrystalTile, drawIceOverlay,
  drawKeyBadge, drawPadlockBadge, drawAxisLock, drawBrassFrame, drawGlassPipe, drawAlchemyCannon,
} from './primitives';
import { VoxelStage3D } from './voxelStage3d';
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

// Reuse the vector icons across frames and level changes.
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
  const hud = Math.min(64, h * (portrait ? 0.069 : 0.098), w * 0.16);
  const dock = Math.min(w * 0.21, h * (portrait ? 0.088 : 0.132), 98);
  const toolD = Math.min(w * 0.205, dock * 0.79);
  const field = h - dock - hud;
  const span = Math.min(w, (h - hud) * 2.14);
  const left = (w - span) / 2;
  const size = portrait ? Math.min(w * 0.69, field * 0.303) : Math.min(span * 0.32, field * 0.81);
  const board = point(portrait ? w / 2 : left + span * 0.196,
    portrait ? h - dock - size * 0.585 : hud + field / 2);
  const step = portrait ? Math.min(w * 0.214, field * 0.1) : Math.min(span * 0.084, field * 0.218);
  const rail = portrait ? point(board.x, board.y - size * 0.56 - step * 0.79)
    : point(left + span * 0.46, board.y);
  const slots = Array.from({ length: 4 }, (_, i) => {
    const d = (i - 1.5) * step;
    return point(rail.x + (portrait ? d : 0), rail.y + (portrait ? 0 : d));
  });
  const stageH = portrait ? rail.y - hud - step * 0.51 : h - hud - dock * 0.66;
  const stageW = portrait ? w : span * 0.484;
  const stageRect = { x: portrait ? 0 : left + span * 0.51, y: hud, w: stageW, h: stageH };
  const chip = Math.min(stageW / 10.6, stageH * 0.078, portrait ? 34 : 48);
  const footer = portrait ? chip * 1.37 : 0;
  const hero = point(stageRect.x + stageW / 2, hud + (stageH - footer) / 2);
  const toyScale = Math.min(stageW / 245, (stageH - footer) / 240);
  const modalScale = Math.min(w / 366, h / 370, 1.23);
  const modal = point(w / 2, h / 2);
  const hudWidth = Math.min(w - Math.min(w * 0.05, hud * 0.8), portrait ? 640 : 1320);
  const hudY = hud * (portrait ? 0.59 : 0.5);
  const hudHeight = hud * (portrait ? 0.66 : 0.72);
  return { w, h, portrait, hud, hudWidth, hudY, hudHeight, dock, toolD, step, size, board, rail, slots,
    hero, stageW, stageH, stageRect, chip, footer, toyScale, modal, modalScale };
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

function controls(l: Layout, s: State, selecting: boolean, revealing = false, justCompletedAll = false) {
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
    const dial = Math.min(portrait ? 46 : 58, l.stageH * 0.18);
    orb('ui:autorotate', s.autoRotate ? 'Pause rotation' : 'Resume rotation',
      l.stageRect.x + l.stageW - dial * 0.8, l.hud + dial * 0.83, dial);
    orb('tool:undo', 'Undo', board.x - toolD * 1.47, h - dock * 0.54, toolD);
    orb('tool:melt', 'Melt', board.x, h - dock * 0.54, toolD);
    orb('tool:hint', 'Hint', board.x + toolD * 1.47, h - dock * 0.54, toolD);
    if (!s.blocks.length && s.remainingVoxels) orb('ui:fast', 'Fast forward', board.x, board.y, Math.min(toolD, l.size * 0.18));
  } else {
    const y = modal.y + 98 * k;
    if (s.status === 'won') {
      const finale = justCompletedAll || s.level === s.maxLevels;
      add(finale ? 'ui:levels' : 'ui:next', finale ? 'Level Select' : 'Next Level', modal.x, modal.y + 59 * k, 245 * k, 49 * k);
      add(finale ? 'ui:next' : 'ui:retry', finale ? (s.level === s.maxLevels ? 'Play Again' : 'Next Level') : 'Replay', modal.x, modal.y + 115 * k, 195 * k, 42 * k);
    } else {
      add('ui:retry', 'Retry', modal.x + (s.canUndo ? 72 : 0) * k, y, (s.canUndo ? 130 : 218) * k, 52 * k);
      if (s.canUndo) add('tool:undo', 'Undo', modal.x - 72 * k, y, 130 * k, 52 * k);
    }
  }
  return buttons;
}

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

// Use an actual path for ↻ on fontless webviews.
function turnArrow(ctx: Ctx, paint: string) {
  shape(ctx, 'M14 3A14 14 0 1 1 10 -10', null, paint, 4.5);
  shape(ctx, 'M13 -17L15 -6L4 -8Z', paint, paint, 1.6);
}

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
    case 'ui:autorotate':
      box(ctx, -10, -12, 7, 24, 2.5, cocoa);
      box(ctx, 3, -12, 7, 24, 2.5, cocoa);
      break;
    case 'ui:resume':
      turnArrow(ctx, cocoa);
      shape(ctx, 'M-4 -6L6 0L-4 6Z', cocoa, cocoa, 1.5);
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
    const button = b.id === 'ui:autorotate' && !s.autoRotate ? { ...b, id: 'ui:resume' } : b;
    orb(ctx, button, b.id === pressed, off || inactive, count);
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

function modalCard(ctx: Ctx, l: Layout, s: State, buttons: Control[], selecting: boolean, records: Records, pressed: string, justCompletedAll: boolean) {
  const { w, h, modal, modalScale: k } = l;
  const won = s.status === 'won';
  const finale = won && (justCompletedAll || s.level === s.maxLevels);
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
    const turn = waiting && s.exposedColorCounts[c.color] > 0;
    const p = slots[i];
    const mid = (start + end) / 2;
    const x = portrait ? p.x : board.x - mid;
    const y = portrait ? board.y + mid : p.y;
    const u = Math.min(step * 0.0116, portrait ? 1 : Math.abs(end - start) / 55, 1.19);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.08);
    ctx.scale(u, u);
    box(ctx, -27, -11, 54, 24, 8, '#C17026', '#984A21', 1.6);
    box(ctx, -27, -12, 54, 22, 8, gradient(ctx, -12, 23, '#FFF69E', '#FFC038'), '#C17026', 1.5);
    if (turn) {
      label(ctx, 'TURN', 6, -1, 12, ink, 34);
      ctx.translate(-18, -1);
      ctx.scale(0.37, 0.37);
      turnArrow(ctx, ink);
    } else drawAlchemyLabel(ctx, waiting ? 'WAIT' : '100%', 0, -1, 13.4, waiting ? ink : white, waiting ? undefined : ink);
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
  const unit = l.chip;
  for (const [i, c] of exposed.entries()) {
    const p = palette[c];
    const offset = i - (exposed.length - 1) / 2;
    const x = l.hero.x + offset * 2.45 * unit;
    const y = l.hud + l.stageH + (l.portrait ? -l.footer / 2 : l.dock * 0.29);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit / 40, unit / 40);
    if (s.frontFacingColorCounts[c]) {
      box(ctx, -45, -25, 90, 50, 25, '#FFE941', '#E68D0A', 2.5);
      box(ctx, -43, -23, 86, 46, 23, '#FFF8B7', '#FFF976', 2);
    }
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
  justCompletedAll = false;
  private readonly stage = new VoxelStage3D();
  private readonly vfx = new VfxPool();
  private readonly motion = new Map<string, Position>();
  private scoreBadge?: { time: number; points: number };
  private readonly barrels = Array.from({ length: 4 }, () => ({ angle: 0, kick: 0 }));
  private readonly draining: Array<{ block: BoardBlock; start: Position; end: Position; age: number }> = [];
  private l!: Layout;
  private time = 0;
  private dpr = 1;
  private buttons: Control[] = [];
  drag?: DragView;
  pressed = '';
  selecting = false;
  readonly records: Records = {};

  constructor(private canvas: HTMLCanvasElement, private state: State) {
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
    const { selecting, winRevealTimer, justCompletedAll } = this;
    this.reset(this.state);
    this.selecting = selecting;
    this.winRevealTimer = winRevealTimer;
    this.justCompletedAll = justCompletedAll;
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
    const { slots, step } = this.l;
    const tray = railBounds(this.l);
    woodTray(bg, tray.x, tray.y, tray.w, tray.h, step * 0.27, step * 0.095);
    boardBase(bg, this.l, this.state);
    conduits(bg, this.l, this.state, 0, true);
    for (const p of slots) socket(bg, p, step);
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
    this.justCompletedAll = false;
    this.vfx.clear();
    this.drag = undefined;
    this.pressed = '';
    this.selecting = false;
    this.stage.reset(s);
    this.barrels.forEach((v, i) => {
      v.kick = 0;
      v.angle = this.aim(i, this.l.hero);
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

  get stageRect() { return this.l.stageRect; }
  isWebGLActive() { return this.stage.isWebGLActive(); }
  adjustPitch(delta: number) { this.stage.adjustPitch(delta); }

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
        const target = this.stage.projectVoxelToScreen(ev.gx, ev.gy, ev.gz, this.stageRect);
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
        const last = this.scoreBadge;
        const carry = last && this.time - last.time <= 0.18 ? last.points : 0;
        this.scoreBadge = { points: carry + ev.damagePopup, time: this.time };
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

  private drawTurnHint() {
    const { ctx, l, time } = this;
    const scale = Math.min(l.stageW / 300, l.stageH / 350, 1.3);
    ctx.save();
    ctx.translate(l.hero.x, l.hud + l.stageH - l.footer - scale * (31 + 3 * Math.sin(time * 5)));
    ctx.scale(scale, scale);
    box(ctx, -94, -15, 188, 32, 16, '#AE581D');
    box(ctx, -94, -17, 188, 31, 16, gradient(ctx, -17, 31, '#FFF9BA', '#FFD23D'), '#C57026', 1.7);
    label(ctx, 'ROTATE TO AIM', 0, -1, 13.5, ink, 132);
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 77, -1);
      ctx.scale(dir * 0.53, 0.53);
      turnArrow(ctx, ink);
      ctx.restore();
    }
    ctx.restore();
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
    // Keep long score popups on the right rim, away from the face.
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
    this.winRevealTimer = Math.min(REVEAL_SEC, this.winRevealTimer + dt);
    this.stage.update(s, dt, events, l.stageRect, l.footer, this.time);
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
      const target = c?.lastTargetVoxelId ? this.stage.projectById(c.lastTargetVoxelId, l.stageRect) : l.hero;
      const barrel = this.barrels[i];
      barrel.angle = ease(barrel.angle, this.aim(i, target), dt, 24);
      barrel.kick *= Math.exp(-dt * 19);
    });
    for (const ev of events) this.effect(ev, previous);
    const revealing = s.status === 'won' && this.winRevealTimer < REVEAL_SEC;
    this.buttons = controls(l, s, this.selecting, revealing, this.justCompletedAll);
  }

  render(muted: boolean, haptics: boolean) {
    const { ctx, l, state: s } = this;
    const modal = this.selecting || s.status === 'lost' || (s.status === 'won' && this.winRevealTimer >= REVEAL_SEC);
    const danger = this.drawScene();
    this.stage.draw(ctx, s, l.stageRect);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, l.hud, l.w, l.h - l.hud);
    ctx.clip();
    this.vfx.render(ctx);
    ctx.restore();
    colorChips(ctx, l, s, danger);
    if (s.needsRotate) this.drawTurnHint();
    this.drawScore();
    const hudButtons = this.selecting || s.status !== 'playing' ? controls(l, { ...s, status: 'playing' }, false) : this.buttons;
    hudBar(ctx, l, s, hudButtons, this.pressed, muted, haptics);
    const description = modal ? modalCard(ctx, l, s, this.buttons, this.selecting, this.records, this.pressed, this.justCompletedAll)
      : this.time - this.waitStart < SLOT_WAIT_SEC ? this.drawSlotWait() : this.playLabel;
    if (this.canvas.ariaLabel !== description) this.canvas.ariaLabel = description;
  }

  private drawScene() {
    const { ctx, l, state: s } = this;
    ctx.drawImage(this.staticCache, 0, 0, l.w, l.h);
    const danger = s.cannons.filter(c => c?.state === 'waiting' && !s.exposedColorCounts[c.color]).length >= 3
      ? 0.55 + 0.45 * Math.sin(this.time * 7) : 0;
    sunlight(ctx, l, this.time);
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
    return danger;
  }
}
