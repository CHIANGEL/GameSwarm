import { getLevel } from '../core/levels';
import type { BoardBlock, BoardGate, CoreState, GolemVoxel, InteractiveTarget, Position, SimEvent } from '../core/types';
import { WORKSHOP, ALCHEMY_PALETTE as palette, type ThemeColorKey } from './theme';
import {
  drawRoundedRect, drawAlchemyLabel, drawAlchemyRune, drawCrystalTile, drawIceOverlay,
  drawKeyBadge, drawPadlockBadge, drawBrassFrame, drawGlassPipe, drawAlchemyCannon, drawIsoVoxel,
} from './primitives';
import { VfxPool } from './particles';

type Ctx = CanvasRenderingContext2D;
type State = Readonly<CoreState>;
type Point = { x: number; y: number };
type Paint = string | CanvasGradient;
type Control = InteractiveTarget & { w: number; h: number; round: boolean };
export interface DragView extends Position {
  id: string;
  reachable: Position[];
  gateId?: string;
}

const tau = Math.PI * 2;
const [gold, brass, bronze, umber] = WORKSHOP.brass;
const cream = '#fff1bd', ink = '#081225', frost = '#d4efff';
const colors: ThemeColorKey[] = ['red', 'green', 'blue', 'amber'];
const point = (x: number, y: number) => ({ x, y });
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const ease = (a: number, b: number, dt: number, rate = 22) => a + (b - a) * (1 - Math.exp(-dt * rate));

function gradient(ctx: Ctx, y: number, h: number, ...stops: string[]) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  return g;
}

function metal(ctx: Ctx, y: number, h: number) {
  return gradient(ctx, y, h, '#fff5c2', gold, '#ce9051', '#83502c', '#65351f', brass);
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

function bolt(ctx: Ctx, x: number, y: number, r: number) {
  circle(ctx, x, y + r * 0.3, r * 1.1, '#241622');
  circle(ctx, x, y, r, metal(ctx, y - r, 2 * r), umber, r * 0.2);
}

function star(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const length = i % 2 ? r * 0.28 : r;
    ctx.lineTo(x + length * Math.cos(i * tau / 8), y + length * Math.sin(i * tau / 8));
  }
  ctx.closePath();
  fill(ctx, color);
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
  const hud = Math.min(62, w * 0.17, h * (portrait ? 0.09 : 0.12));
  const dock = Math.min(w * 0.21, (h - hud) * (portrait ? 0.107 : 0.15), 92);
  const bottom = h - dock;
  const field = bottom - hud;
  const span = Math.min(w, (h - hud) * 2.12);
  const left = (w - span) / 2;
  const size = portrait ? Math.min(w * 0.789, field * 0.45) : Math.min(span * 0.39, field * 0.77);
  const board = point(portrait ? w / 2 : left + span * 0.255, portrait ? bottom - size * 0.65 : hud + field * 0.5);
  const step = portrait ? Math.min(w * 0.224, field * 0.131) : Math.min(span * 0.107, field * 0.222);
  const rail = portrait ? point(board.x, board.y - size * 0.595 - step * 0.78)
    : point(left + span * 0.577, board.y);
  const slots = Array.from({ length: 4 }, (_, i) => {
    const d = (i - 1.5) * step;
    return point(rail.x + (portrait ? d : 0), rail.y + (portrait ? 0 : d));
  });
  const stageH = portrait ? Math.min(rail.y - hud - step * 0.53, w * 0.78) : field * 0.8;
  const stageW = portrait ? Math.min(w * 0.91, stageH * 1.65) : span * 0.355;
  const hero = point(portrait ? w / 2 : left + span * 0.812, portrait
    ? (hud + rail.y - step * 0.53) / 2 : hud + stageH * 0.5 + field * 0.04);
  const base = hero.y + stageH * 0.465;
  const modalScale = Math.min(w / 370, (h - hud) / 365, 1.19);
  const modal = point(w / 2, (h + hud) / 2);
  return { w, h, portrait, hud, dock, step, size, board, rail, slots, hero, stageW, stageH, base, modal, modalScale };
}
type Layout = ReturnType<typeof layout>;

function controls(l: Layout, s: State, selecting: boolean) {
  const { w, h, hud, portrait, modal, modalScale: k, dock, board } = l;
  const buttons: Control[] = [];
  function add(id: string, name: string, x: number, y: number, w: number, h = w, round = false) {
    buttons.push({ id, label: name, x, y, w, h, radius: Math.min(w, h) / 2, round });
  }
  function orb(id: string, name: string, x: number, y: number, d: number) {
    add(id, name, x, y, d, d, true);
  }
  const levelW = portrait ? hud * 1.36 : Math.min(w * 0.33, hud * 5.2);
  if (s.status === 'playing' || selecting) {
    add('ui:levels', 'Levels', hud * 0.19 + levelW / 2, hud / 2, levelW, hud * 0.61);
  }
  if (selecting) {
    for (let i = 0; i < s.maxLevels; i++) {
      add('level:' + (i + 1), String(i + 1), modal.x + ((i % 5) - 2) * 61 * k,
        modal.y + (Math.floor(i / 5) * 62 - 70) * k, 52 * k, 52 * k);
    }
    orb('ui:close', 'Close', modal.x + 132 * k, modal.y - 131 * k, 32 * k);
  } else if (s.status === 'playing') {
    orb('ui:mute', 'Sound', w - 1.44 * hud, hud / 2, hud * 0.66);
    orb('ui:retry', 'Restart', w - 0.57 * hud, hud / 2, hud * 0.66);
    const d = dock * 0.68;
    orb('tool:undo', 'Undo', board.x - d * 1.52, h - dock * 0.54, d);
    orb('tool:melt', 'Melt', board.x, h - dock * 0.54, d);
    orb('tool:hint', 'Hint', board.x + d * 1.52, h - dock * 0.54, d);
    if (!s.blocks.length && s.remainingVoxels) orb('ui:fast', 'Fast forward', board.x, board.y, Math.min(d, l.size * 0.18));
  } else {
    const won = s.status === 'won';
    const second = won || s.canUndo;
    add(won ? 'ui:next' : 'ui:retry', won ? (s.level < s.maxLevels ? 'Next level' : 'Play again') : 'Retry',
      modal.x, modal.y + (second ? 44 : 70) * k, 245 * k, 53 * k);
    if (second) add(won ? 'ui:retry' : 'tool:undo', won ? 'Replay' : 'Undo', modal.x, modal.y + 109 * k, 200 * k, 42 * k);
  }
  return buttons;
}

/** Coordinates are the center of each front face. Keep dead voxel positions for the last shot.
 * Offsets separate the helmet, shoulders and feet without changing the armor grid. */
function statue(l: Layout, state: State) {
  const voxels = state.golemVoxels;
  const middle = Math.max(...voxels.map(v => v.gx)) / 2;
  const depth = Math.max(...voxels.map(v => v.gz));
  const points = new Map<string, Point>();
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  const limbs = new Map<string, GolemVoxel>();
  const head = voxels.filter(v => v.part === 'head');
  const brow = Math.min(...head.map(v => v.gy));
  const face = head.filter(v => v.gy === brow && v.gz === Math.max(...head.map(h => h.gz)));
  const order = [...voxels].sort((a, b) => (a.gx + a.gy + a.gz) - (b.gx + b.gy + b.gz) || a.gz - b.gz);
  for (const v of order) {
    const arm = v.part.startsWith('arm'), leg = v.part.startsWith('leg');
    const side = v.part.endsWith('_l') ? -1 : 1;
    const rowX = v.gx - middle;
    const x = rowX * 0.96 + (depth - v.gz) * 0.45 + side * (arm ? 0.42 : leg ? 0.1 : 0);
    const y = -v.gy * 0.94 + rowX * 0.14 + (v.gz - depth) * 0.4
      + (v.part === 'head' ? -0.62 : leg ? 0.21 : arm ? 0.08 : 0);
    if (arm || leg) {
      const other = limbs.get(v.part);
      if (!other || other.gy > v.gy || (other.gy === v.gy && other.gz < v.gz)) limbs.set(v.part, v);
    }
    left = Math.min(left, x - (arm ? 0.81 : 0.5));
    right = Math.max(right, x + (arm ? 1.08 : 0.95));
    top = Math.min(top, y - 0.96);
    bottom = Math.max(bottom, y + (arm ? 1.45 : 0.75));
    points.set(v.id, point(x, y));
  }
  const unit = Math.min(l.stageW * 0.86 / (right - left), l.stageH * 0.84 / (bottom - top));
  for (const p of points.values()) {
    p.x = (p.x - (left + right) / 2) * unit;
    p.y = (p.y - (top + bottom) / 2) * unit;
  }
  const visor = point(0, 0);
  for (const v of face) {
    const p = points.get(v.id)!;
    visor.x += p.x / face.length;
    visor.y += p.y / face.length;
  }
  return { order, points, unit, limbs, visor, visorWidth: clamp(face.length * 0.89, 2.16, 3.1) * unit };
}

// Project the three facets of the isometric primitive onto a shallower, front-facing grid.
// Rasterize each material once at display resolution, then reuse it across the whole statue.
function voxelSprite(color: ThemeColorKey, exposed: boolean, resolution: number) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = Math.ceil(resolution * 2);
  const c = tile.getContext('2d', { willReadFrequently: true })!;
  c.scale(tile.width / 2, tile.height / 2);
  c.translate(1, 1);
  function facet(a: number, b: number, d: number, e: number, path: string) {
    c.save();
    c.transform(a / 48, b / 48, d / 48, e / 48, 0, 0);
    c.clip(new Path2D(path));
    drawIsoVoxel(c, 0, 0, 100, color, { exposed });
    c.restore();
  }
  facet(0.96, -0.33, 0, 0.94, 'M-52 -28L1 -1V52H-52Z');
  facet(0.45, 0.07, 0, 0.94, 'M-0.5 -1L52 -28V52H-0.5Z');
  facet(0.705, -0.13, 0.51, 0.54, 'M-52 -52H52V-25L0 1L-52 -25Z');
  return tile;
}

function visor(ctx: Ctx, x: number, y: number, w: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(w / 100, w * 0.146 / 100, 0, w / 100, 0, 0);
  box(ctx, -51, -13, 102, 30, 8, metal(ctx, -13, 30), '#442731', 2);
  box(ctx, -48, -12, 96, 24, 6, gradient(ctx, -12, 24, '#415674', '#0a1426', '#122844'), '#211929', 1.6);
  box(ctx, -43, -9, 86, 2, 1, '#bfe8ff49');
  for (const side of [-1, 1]) {
    const ex = side * 24;
    glow(ctx, ex, 0, 24, '#2deaffbf');
    const blink = 1 - Math.pow(Math.max(0, Math.cos(t * 1.47)), 180) * 0.9;
    box(ctx, ex - 6, -7 * blink, 12, 14 * blink, 4, '#d3ffff', '#59faff', 1.5);
    box(ctx, ex - 3.5, -5 * blink, 7, 9 * blink, 3, '#ffffff');
    bolt(ctx, side * 43, 0, 1.9);
  }
  box(ctx, -12, 10, 24, 9, 2.5, metal(ctx, 10, 9), umber, 1);
  ctx.restore();
}

function limb(ctx: Ctx, x: number, y: number, u: number, part: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  if (part.startsWith('arm')) {
    const side = part.endsWith('_l') ? -1 : 1;
    ctx.rotate(side * -0.21);
    box(ctx, -0.32, 0.1, 0.7, 0.96, 0.2, gradient(ctx, 0, 1, '#506488', ink), '#14182d', 0.05);
    box(ctx, -0.41, 0.58, 0.88, 0.22, 0.06, metal(ctx, 0.58, 0.22), umber, 0.04);
    box(ctx, -0.46, 0.81, 0.95, 0.64, 0.14, gradient(ctx, 0.8, 0.7, '#6b80a1', '#27334e', '#152038'), ink, 0.055);
    for (let i = -1; i <= 1; i++) {
      box(ctx, -0.15 + i * 0.26, 0.98, 0.24, 0.47, 0.07, metal(ctx, 0.98, 0.55), '#321f2a', 0.035);
    }
    bolt(ctx, side * 0.43, 1, 0.115);
  } else {
    ctx.transform(1, 0.146, 0, 1, 0, 0);
    box(ctx, -0.59, 0.12, 1.18, 0.6, 0.12, metal(ctx, 0.12, 0.6), '#391f27', 0.055);
    box(ctx, -0.56, 0.57, 1.12, 0.16, 0.05, '#243450', ink, 0.03);
  }
  ctx.restore();
}

function pedestal(ctx: Ctx, l: Layout, t: number) {
  const r = Math.min(l.stageW * 0.43, l.stageH * (l.portrait ? 0.45 : 0.52));
  ctx.save();
  ctx.translate(l.hero.x, l.base);
  ctx.scale(r / 100, r / 100 * (l.portrait ? 0.122 : 0.205));
  glow(ctx, 0, 0, 136, '#3dc9ff66');
  if (!l.portrait) {
    circle(ctx, 0, 24, 102, '#0b1321', '#030a18', 4);
    circle(ctx, 0, 18, 102, metal(ctx, 86, 36), umber, 1);
    circle(ctx, 0, 12, 102, '#13213c', '#4f6584', 3);
    circle(ctx, 0, 0, 102, '#122b44', gold, 2.2);
  }
  circle(ctx, 0, 0, 97, '#0a1a32', '#55c8ff', 2.5);
  circle(ctx, 0, 0, 79, '#25629377', '#83eaffbc', 1.5);
  ctx.rotate(t * 0.14);
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    ctx.rotate(tau / 12);
    ctx.moveTo(0, -78);
    ctx.lineTo(68, 39);
    ctx.moveTo(0, -84);
    ctx.lineTo(0, -93);
  }
  stroke(ctx, '#95e9ff99', 1.3);
  ctx.setLineDash([2.5, 9.5]);
  circle(ctx, 0, 0, 90, '#0000', '#9be3ff', 3.8);
  ctx.restore();
}

function backdrop(ctx: Ctx, l: Layout) {
  const { w, h, hero, stageH, stageW, board, size } = l;
  const r = Math.min(stageW, stageH) * 0.61;
  ctx.fillStyle = gradient(ctx, 0, h, ...WORKSHOP.background);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, hero.x, hero.y, r * 1.8, '#235d8899');
  glow(ctx, board.x, board.y, size * 0.99, '#253d5ecc');
  ctx.save();
  ctx.beginPath();
  const gap = Math.max(21, Math.min(w, h) / 16);
  for (let x = w / 2 - Math.ceil(w / gap) * gap; x < w; x += gap) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y < h; y += gap) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  stroke(ctx, WORKSHOP.grid, 0.8);
  ctx.translate(hero.x, hero.y);
  ctx.scale(r / 100, r / 100);
  for (const radius of [74, 89, 93, 115]) circle(ctx, 0, 0, radius, '#0000', '#85daff1f', 0.45);
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    ctx.rotate(tau / 72);
    ctx.moveTo(0, 89);
    ctx.lineTo(0, i % 6 ? 90 : 94);
    if (i % 12 === 0) {
      ctx.moveTo(0, 89);
      ctx.lineTo(77, -44.5);
    }
  }
  stroke(ctx, '#bdeaff30', 0.6);
  ctx.restore();

  // Twin brass pipes bolted to a recessed rail bed.
  ctx.save();
  ctx.translate(l.rail.x, l.rail.y);
  if (!l.portrait) ctx.rotate(Math.PI / 2);
  const step = l.step, length = l.portrait ? Math.min(w, step * 4.64) : step * 4.27;
  const start = -length / 2;
  box(ctx, start, -step * 0.22, length, step * 0.44, 8, '#0b1526', '#3b455c', 2);
  for (const side of [-1, 1]) {
    const y = (side * 0.159 - 0.055) * step;
    box(ctx, start, y, length, 0.11 * step, 2, metal(ctx, y, step * 0.11), '#2f2022', 1.8);
    const x = side * (length / 2 - step * 0.085);
    box(ctx, x - step * 0.095, -step * 0.275, step * 0.19, step * 0.55, 5,
      metal(ctx, -step * 0.32, step * 0.66), umber, 2);
    for (const sy of [-1, 1]) bolt(ctx, x, step * 0.176 * sy, step * 0.031);
  }
  ctx.restore();
}

const icons: Record<string, Path2D> = {
  'ui:mute': new Path2D('M2 9H6L11 5V19L6 15H2ZM15 8Q19 12 15 16M18.5 4.8Q26 12 18.5 19.2'),
  muted: new Path2D('M2 9H6L11 5V19L6 15H2ZM16 9L22 15M16 15L22 9'),
  'ui:retry': new Path2D('M20 10A8.2 8.2 0 1 0 19.5 16M20 4V10H14'),
  'tool:undo': new Path2D('M10 3L3 9L10 15V11H14C20 11 20 18 14 18H9V20H15C25 20 24 7 15 7H10Z'),
  'tool:melt': new Path2D('M13 5A6 6 0 0 1 18 2L15 6L18 9L22 6A6 6 0 0 1 15 13L7 21C4 24 0 20 3 17L11 10Q10 7 13 5Z'),
  'tool:hint': new Path2D('M9 16Q9 14 7 12A6.2 6.2 0 1 1 17 12Q15 14 15 16ZM10 19H14M11 22H13M2 9H3M21 9H22M4 2L5 3M19 3L20 2'),
  'ui:close': new Path2D('M6 6L18 18M6 18L18 6'),
  'ui:fast': new Path2D('M3 5L11 12L3 19ZM13 5L21 12L13 19Z'),
};

function orb(ctx: Ctx, b: Control, pressed: boolean, muted: boolean, count?: number) {
  const r = b.radius;
  ctx.save();
  ctx.translate(b.x, b.y + (pressed ? 2 : 0));
  const scale = r / 30 * (pressed ? 0.93 : 1);
  ctx.scale(scale, scale);
  ctx.lineJoin = ctx.lineCap = 'round';
  circle(ctx, 0, 3, 31, '#050d1cbd');
  circle(ctx, 0, 0, 30, metal(ctx, -30, 60), umber, 1.5);
  circle(ctx, 0, 0, 26.4, gradient(ctx, -26, 55, '#758eb1', '#304564', '#14243f'), '#241c27', 2);
  ctx.beginPath();
  ctx.arc(0, 0, 24, 3.73, 4.78);
  stroke(ctx, '#f3ffff80', 2.3);
  const lit = b.id === 'tool:hint' && count;
  if (lit) glow(ctx, 0, 0, 25, '#ffc440a8');
  ctx.save();
  ctx.scale(1.69, 1.69);
  ctx.translate(-12, -12);
  const path = icons[b.id === 'ui:mute' && muted ? 'muted' : b.id];
  ctx.strokeStyle = '#08172f';
  ctx.lineWidth = 3.4;
  ctx.stroke(path);
  ctx.fillStyle = ctx.strokeStyle = lit ? '#fff4af' : count === 0 ? '#8294ab' : '#e0f2ff';
  ctx.lineWidth = b.id === 'tool:melt' || b.id === 'tool:undo' ? 1.1 : 2.15;
  if (b.id !== 'ui:retry' && b.id !== 'ui:close') ctx.fill(path);
  ctx.stroke(path);
  ctx.restore();
  if (count !== undefined) {
    circle(ctx, 21, 21, 11, count ? gradient(ctx, 10, 22, '#ff8191', '#ce2344', '#7d172e') : '#33405c', ink, 1.5);
    drawAlchemyLabel(ctx, String(count), 21, 21, 12, '#fff');
  }
  ctx.restore();
}

function hudBar(ctx: Ctx, l: Layout, s: State, buttons: Control[], pressed: string, muted: boolean) {
  const { w, h, hud, dock, portrait } = l;
  const level = buttons.find(b => b.id === 'ui:levels')!;
  const toolY = h - 0.54 * dock;
  box(ctx, -2, -3, w + 4, hud + 3, 0, gradient(ctx, 0, hud, '#334765', '#192944', '#13213b'), '#43536d', 2);
  box(ctx, 0, hud - 1, w, 1, 0, '#dcb57566');
  box(ctx, level.x - level.w / 2, level.y - level.h / 2, level.w, level.h, level.h / 2,
    pressed === level.id ? '#314767' : '#0b182d', metal(ctx, 9, level.h), hud * 0.039);
  const title = 'LVL ' + s.level + (portrait ? '' : ' · ' + s.levelName);
  label(ctx, title, level.x - 0.1 * hud, level.y, hud * (portrait ? 0.218 : 0.246), cream, level.w - (portrait ? 0.52 : 0.67) * hud);
  const arrow = level.x + level.w / 2 - hud * 0.215;
  ctx.beginPath();
  ctx.moveTo(arrow - hud * 0.075, level.y - 2);
  ctx.lineTo(arrow, level.y + hud * 0.06);
  ctx.lineTo(arrow + hud * 0.075, level.y - 2);
  stroke(ctx, gold, hud * 0.045);

  const x1 = level.x + level.w / 2 + hud * 0.29;
  const x2 = w - hud * 2.01;
  const gap = x2 - x1;
  const stats = portrait ? 0 : Math.min(gap * 0.41, hud * 4.3);
  const width = Math.min(gap - stats, hud * 7);
  const x = (x1 + x2 - width - stats) / 2, y = hud / 2;
  const bar = width - hud * 0.25;
  const bh = hud * 0.334;
  box(ctx, x - 4, y - bh / 2 - 4, bar + 8, bh + 8, bh, '#091426', '#526480', 1.8);
  ctx.save();
  drawRoundedRect(ctx, x, y - bh / 2, bar, bh, bh / 2);
  ctx.clip();
  let start = x;
  for (const c of colors) {
    const n = s.golemVoxels.filter(v => v.alive && v.color === c).length;
    if (!n) continue;
    const length = bar * n / s.totalVoxels;
    const p = palette[c];
    box(ctx, start, y - bh / 2, length, bh, 0, gradient(ctx, y - bh / 2, bh, p.light, p.main, p.dark));
    start += length;
  }
  for (let i = 1; i < 7; i++) box(ctx, x + bar * i / 7, y - bh / 2, 1.5, bh, 0, '#061a3688');
  box(ctx, x, y - bh / 2 + 1, bar, bh * 0.19, 1, '#ffffff47');
  ctx.restore();
  const digits = s.remainingVoxels + '/' + s.totalVoxels;
  label(ctx, digits, x + bar * 0.48, y, bh * 0.62, '#fff', bar * 0.7, '#10192bc9');
  ctx.save();
  ctx.translate(x + bar, y);
  ctx.scale(hud / 60, hud / 60);
  glow(ctx, 0, 0, 29, '#5edbffb8');
  circle(ctx, 0, 0, 15, '#113454', '#a6efff', 2.5);
  circle(ctx, 0, 0, 9, '#0000', '#a6efff', 2.2);
  circle(ctx, 0, 0, 3, '#ecffff');
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(15, -15);
  ctx.lineTo(14, -19);
  ctx.lineTo(10, -14);
  ctx.lineTo(10, -10);
  ctx.lineTo(14, -10);
  ctx.lineTo(19, -14);
  ctx.lineTo(15, -15);
  stroke(ctx, '#ccffff', 2.3);
  ctx.restore();
  if (!portrait) {
    const sx = x + width;
    for (const [i, title, value] of [[0, 'Score', String(s.score)], [1, 'Combo', 'x' + s.combo]] as const) {
      const x = sx + stats * (0.29 + i * 0.47);
      label(ctx, title, x, hud * 0.315, hud * 0.155, '#a3bcd7', stats * 0.39);
      label(ctx, value, x, hud * 0.661, hud * 0.272, i ? gold : '#fff', stats * 0.38);
    }
  }

  const dw = dock * 3.39;
  box(ctx, l.board.x - dw / 2, toolY - dock * 0.46, dw, dock * 1.16, dock * 0.19,
    gradient(ctx, toolY - dock / 2, dock, '#344865', '#18283f', '#101a31'), '#536b86', 1.8);
  for (const side of [-1, 1]) bolt(ctx, l.board.x + side * dw * 0.454, toolY - dock * 0.294, dock * 0.032);
  for (const b of buttons) {
    if (!b.round) continue;
    const count = b.id.startsWith('tool:') ? s.tools[b.id.slice(5) as keyof State['tools']] : undefined;
    orb(ctx, b, b.id === pressed, muted, count);
  }
}

function modalCard(ctx: Ctx, l: Layout, s: State, buttons: Control[], selecting: boolean, stars: Set<number>, pressed: string) {
  const { w, h, modal, modalScale: k } = l;
  const won = s.status === 'won';
  const vignette = ctx.createRadialGradient(modal.x, modal.y, 0, modal.x, modal.y, Math.max(w, h) * 0.64);
  vignette.addColorStop(0, '#03071966');
  vignette.addColorStop(1, '#030919eb');
  box(ctx, 0, selecting ? l.hud : 0, w, h, 0, vignette);
  ctx.save();
  ctx.translate(modal.x, modal.y);
  ctx.scale(k, k);
  box(ctx, -172, -168, 344, 336, 23, gradient(ctx, -160, 320, selecting || won ? '#284563' : '#683347', '#14233b', ink));
  drawBrassFrame(ctx, -172, -168, 344, 336, 12);
  if (selecting) {
    label(ctx, 'Select level', -6, -130, 17, cream);
  } else {
    glow(ctx, 0, -115, 120, won ? '#26efbd26' : '#ff5d6933');
    label(ctx, won ? 'Victory!' : 'Rail jammed!', 0, -102, 29, won ? cream : '#ffbc86', 278);
    label(ctx, won ? s.levelName : 'All 4 cannon slots full — try a different order!', 0, -59, won ? 14 : 10, frost, 294);
    for (const side of [-1, 1]) {
      label(ctx, (side < 0 ? 'Score  ' + s.score : 'Moves  ' + s.moves), side * 72, -12, 13, gold, 128);
    }
    star(ctx, 0, -12, 6, gold);
  }
  ctx.restore();
  for (const b of buttons) {
    if (b.id === 'ui:levels') continue;
    if (b.round) {
      orb(ctx, b, b.id === pressed, false);
      continue;
    }
    const active = selecting && b.id === 'level:' + s.level;
    const primary = !selecting && b === buttons[0];
    const top = b.y - b.h / 2 + (pressed === b.id ? 2 : 0);
    const edge = active || primary ? gold : '#6684a8';
    const shade = primary ? (won ? ['#5df5b6', '#0bb980', '#006e55'] : ['#ffbd61', '#e56247', '#a73136'])
      : active ? ['#6098b6', '#12537c'] : ['#354e6d', '#1a2c49'];
    ctx.save();
    if (primary) {
      ctx.shadowBlur = 18;
      ctx.shadowColor = won ? '#33ec9988' : '#ff786488';
    }
    box(ctx, b.x - b.w / 2, top, b.w, b.h, k * 11, gradient(ctx, top, b.h, ...shade), edge, active || primary ? 2.6 : 1.4);
    ctx.restore();
    const passed = selecting && stars.has(Number(b.label));
    const cy = top + b.h / 2 - (passed ? 4 * k : 0);
    label(ctx, b.label, b.x, cy, k * 16, '#ffffff', b.w * 0.9, '#10244280');
    if (passed) star(ctx, b.x, b.y + 14 * k, k * 7.5, '#ffe88b');
  }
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
    ctx.shadowBlur = 12 + 14 * highlight;
    ctx.shadowColor = cream;
  }
  box(ctx, -span / 2, -1.84, span, 4.2, 1, '#17263e', highlight ? cream : umber, highlight ? 0.65 : 0.42);
  box(ctx, -span / 2 + 0.7, -1.46, span - 1.4, 3.4, 1, gradient(ctx, -1.46, 3.4, p.deep, p.main, p.light, p.dark));
  ctx.shadowBlur = 0;
  for (const side of [-1, 1]) {
    box(ctx, side * (span / 2 - 0.95) - 1, -2.54, 2, 5.28, 0.6, metal(ctx, -2.54, 5.28), umber, 0.26);
    for (const k of [0.22, 0.33]) {
      const x = side * span * k;
      ctx.beginPath();
      ctx.moveTo(x - 1.1, 0.91);
      ctx.lineTo(x, -0.45);
      ctx.lineTo(x + 1.1, 0.91);
      stroke(ctx, '#fffee1dc', 0.56);
    }
  }
  drawGlassPipe(ctx, [[0, -2], [0, -8.1]], 5, gate.color, 1, false, 0, false);
  box(ctx, -5, -3.6, 10, 6.25, 1.2, metal(ctx, -3.6, 6.25), umber, 0.47);
  box(ctx, -3.94, -3.12, 7.88, 5.47, 1.07, gradient(ctx, -3.12, 5.47, p.light, p.main, p.dark), p.deep, 0.33);
  ctx.rotate(-angle);
  if (gate.locked) drawPadlockBadge(ctx, 0, 0, 3.9);
  else drawAlchemyRune(ctx, gate.color, 0, -0.19, 4.22);
  ctx.restore();
}

// A common inlet behind the frame feeds each of the four sockets. Route the far gate
// around the perimeter so the flowing glass never covers a playable square.
function conduits(ctx: Ctx, l: Layout, s: State, t: number) {
  const { board, rail, slots, size, step, portrait } = l;
  const outside = size * 0.61;
  const width = Math.min(step * 0.156, size * 0.043);
  const distance = portrait ? board.y - rail.y : rail.x - board.x;
  ctx.save();
  ctx.translate(board.x, board.y);
  if (!portrait) ctx.rotate(Math.PI / 2);
  const routes = s.gates.map(gate => {
    const mouth = gatePosition(l, s, gate);
    const x = portrait ? mouth.x - board.x : mouth.y - board.y;
    const y = portrait ? mouth.y - board.y : board.x - mouth.x;
    const path = [point(x, y)];
    if (y > size * 0.5) path.push(point(x, outside), point(outside, outside), point(outside, -outside));
    if (Math.abs(x) > size * 0.5) {
      const side = Math.sign(x) * outside;
      path.push(point(side, y), point(side, -outside));
    }
    path.push(point(0, -outside));
    return { gate, path };
  });
  for (const { gate, path } of routes) {
    const cannon = s.cannons.find(c => c?.sourceGateId === gate.id);
    if (cannon) continue;
    drawGlassPipe(ctx, path, width * 0.78, gate.color, 0, false, t, false);
  }
  for (const { gate, path } of routes) {
    const cannon = s.cannons.find(c => c?.sourceGateId === gate.id);
    if (!cannon) continue;
    drawGlassPipe(ctx, path, width * 0.8, gate.color, Math.min(1, cannon.chargeProgress * 1.6), gate.locked, t, false);
  }
  for (let i = 0; i < slots.length; i++) {
    const c = s.cannons[i];
    const x = (i - 1.5) * step;
    const inlet = (i - 1.5) * width * 1.12;
    const bend = -distance + step * (i === 0 || i === 3 ? 0.41 : 0.54);
    drawGlassPipe(ctx, [[inlet, -0.54 * size], [inlet, bend], [x, bend], [x, -distance + 0.19 * step]],
      width, c?.color ?? 'blue', c?.chargeProgress ?? 0, false, t, false);
  }
  ctx.restore();
  // Keep full indicators upright on both rails and clear of the neighboring pipes.
  for (const [i, c] of s.cannons.entries()) {
    if (c?.chargeProgress !== 1) continue;
    const p = slots[i];
    const x = portrait ? p.x : p.x - step * 0.65;
    const y = portrait ? p.y + step * 0.46 : p.y;
    const u = Math.min(step * 0.01, 1.12);
    box(ctx, x - 26 * u, y - 10 * u, 52 * u, 20 * u, 8 * u,
      gradient(ctx, y - 10 * u, 20 * u, palette[c.color].dark, palette[c.color].deep), gold, 1.9 * u);
    drawAlchemyLabel(ctx, '100%', x, y, 12 * u, cream);
  }
}

function boardBase(ctx: Ctx, l: Layout, s: State) {
  const { board, size } = l;
  const x = board.x - size / 2, y = board.y - size / 2;
  const frame = size * 0.054, cell = size / s.cols;
  ctx.save();
  ctx.shadowBlur = 22;
  ctx.shadowColor = '#010619';
  ctx.shadowOffsetY = 9;
  box(ctx, x - frame, y - frame, size + 2 * frame, size + 2 * frame, frame * 1.57, '#071022');
  ctx.restore();
  drawBrassFrame(ctx, x - frame, y - frame, size + 2 * frame, size + 2 * frame, frame * 0.92);
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      const sx = x + c * cell, sy = y + r * cell;
      box(ctx, sx + 1, sy + 1, cell - 2, cell - 2, cell * 0.12, WORKSHOP.bevel);
      box(ctx, sx + 1, sy + 1, cell - 2, cell * 0.966 - 2, cell * 0.12,
        gradient(ctx, sy, cell, '#101d30', (r + c) % 2 ? WORKSHOP.floor : '#1D2A40', '#23354e'));
    }
  }
}

function piece(ctx: Ctx, b: BoardBlock, pos: Point, cell: number) {
  const has = (row: number, col: number) => b.cells.some(p => p.dr === row && p.dc === col);
  for (const { dr, dc } of b.cells) {
    const x = pos.x + dc * cell, y = pos.y + dr * cell;
    drawCrystalTile(ctx, x, y, cell, b.color, {
      connectLeft: has(dr, dc - 1), connectRight: has(dr, dc + 1),
      connectTop: has(dr - 1, dc), connectBottom: has(dr + 1, dc),
    });
    if (b.iceCount) drawIceOverlay(ctx, x, y, cell, b.iceCount);
  }
  const top = b.cells[0];
  const size = Math.min(22, cell * 0.352);
  const x = pos.x + top.dc * cell + size * 0.65;
  const y = pos.y + top.dr * cell + size * 0.5;
  box(ctx, x - 0.61 * size, y - size * 0.48, size * 1.22, size * 0.96, size / 2, '#0a1835f2', '#ecf7ffd9', size * 0.07);
  drawAlchemyLabel(ctx, String(b.ammo), x, y, size * 0.56, '#fff', undefined, size * 0.92);
  if (b.hasKey) drawKeyBadge(ctx, pos.x + (top.dc + 0.85) * cell, pos.y + (top.dr + 0.18) * cell, cell * 0.215);
  if (b.axisLock) {
    ctx.save();
    ctx.translate(pos.x + (top.dc + 0.5) * cell, pos.y + (top.dr + 0.5) * cell);
    if (b.axisLock === 'vertical') ctx.rotate(Math.PI / 2);
    ctx.scale(cell / 100, cell / 100);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(46 * side, 0);
      ctx.lineTo(31 * side, -11);
      ctx.lineTo(31 * side, 11);
      ctx.closePath();
      fill(ctx, cream, palette[b.color].deep, 2.5);
    }
    ctx.restore();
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
  ctx.shadowBlur = 9 + pulse * 9;
  ctx.shadowColor = tint;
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
  const tip = len - (0.27 + 0.046 * Math.sin(t * 5)) * u;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(tip * 0.48, -u * 0.31, tip, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.setLineDash([u * 0.105, u * 0.145]);
  ctx.lineDashOffset = -t * u * 0.68;
  stroke(ctx, '#57351ccc', u * 0.102);
  ctx.shadowColor = '#ffdc55';
  ctx.shadowBlur = 9;
  stroke(ctx, '#fff7ac', u * 0.065);
  ctx.setLineDash([]);
  ctx.translate(tip, 0);
  ctx.rotate(Math.atan2(u * 0.62, tip * 1.04));
  ctx.beginPath();
  ctx.moveTo(-u * 0.17, -u * 0.139);
  ctx.lineTo(u * 0.065, 0);
  ctx.lineTo(-u * 0.17, u * 0.139);
  ctx.closePath();
  fill(ctx, '#fffbd6', '#ffa64a', u * 0.034);
  ctx.restore();
}

function socket(ctx: Ctx, p: Point, step: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(step / 100, step / 100);
  box(ctx, -29, -26, 58, 54, 9, '#111c32', '#211724', 2.4);
  box(ctx, -29, -28, 58, 52, 8, gradient(ctx, -28, 53, '#49607e', '#263451', '#1a253c'), metal(ctx, -28, 54), 2);
  circle(ctx, 0, -2, 22, metal(ctx, -24, 44), '#0a0f1f', 1.8);
  circle(ctx, 0, -2, 18.8, gradient(ctx, -20, 37, '#040b1b', '#1e2f49'), '#4a2a22', 1.2);
  ctx.setLineDash([3, 5]);
  circle(ctx, 0, -2, 14, '#0000', '#6286a599', 1.5);
  ctx.setLineDash([]);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) bolt(ctx, 22 * sx, 17 * sy - 2, 2.55);
  ctx.restore();
}

function colorChips(ctx: Ctx, l: Layout, s: State) {
  const exposed = colors.filter(c => s.exposedColorCounts[c]);
  const n = exposed.length;
  const unit = l.portrait ? Math.min(l.stageH * 0.098, l.w * 0.056) : Math.min(l.stageW / 11, l.dock * 0.48);
  for (const [i, c] of exposed.entries()) {
    const p = palette[c];
    const x = l.portrait ? l.hero.x - l.stageW * 0.455 : l.hero.x + (i - (n - 1) / 2) * 2.32 * unit;
    const y = l.portrait ? l.hero.y + (i - (n - 1) / 2) * 1.28 * unit : l.h - l.dock * 0.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit / 40, unit / 40);
    if (l.portrait) {
      circle(ctx, 0, 0, 18, p.dark, p.light, 2);
      drawAlchemyRune(ctx, c, 0, 0, 23);
    } else {
      box(ctx, -40, -19, 80, 38, 19, gradient(ctx, -19, 38, '#263854', '#0b1427'), '#4a6280', 1.4);
      circle(ctx, -19, 0, 14, gradient(ctx, -14, 28, p.main, p.dark), p.light, 1.6);
      drawAlchemyRune(ctx, c, -19, 0, 17);
      drawAlchemyLabel(ctx, String(s.exposedColorCounts[c]), 15, 0, 16, p.light);
    }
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
  private readonly background = document.createElement('canvas');
  private readonly boardLayer = document.createElement('canvas');
  private boardKey = '';
  private readonly blur = document.createElement('canvas');
  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private readonly vfx = new VfxPool();
  private readonly motion = new Map<string, Position>();
  private readonly scoreLabels: Array<Point & { time: number }> = [];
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
  readonly stars = new Set<number>();

  constructor(private canvas: HTMLCanvasElement, private state: State) {
    // The victory/selection blur samples the framebuffer. Keep all layers on the
    // same backing store to avoid costly GPU readbacks on software WebGL hosts.
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.l = layout(Math.max(1, rect.width), Math.max(1, rect.height));
    this.canvas.width = this.background.width = Math.ceil(this.l.w * this.dpr);
    this.canvas.height = this.background.height = Math.ceil(this.l.h * this.dpr);
    this.blur.width = Math.ceil(this.l.w / 6);
    this.blur.height = Math.ceil(this.l.h / 6);
    this.boardLayer.width = this.boardLayer.height = Math.ceil(this.l.size * 1.22 * this.dpr);
    const bg = this.background.getContext('2d', { willReadFrequently: true })!;
    for (const c of [this.ctx, bg]) {
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.lineCap = c.lineJoin = 'round';
    }
    backdrop(bg, this.l);
    this.reset(this.state);
  }

  reset(s: State) {
    this.state = s;
    this.motion.clear();
    this.scoreLabels.length = 0;
    this.boardKey = '';
    this.draining.length = 0;
    this.sprites.clear();
    this.shake = 0;
    this.vfx.clear();
    this.drag = undefined;
    this.pressed = '';
    this.selecting = false;
    this.model = statue(this.l, s);
    this.origin = this.l.hero;
    this.barrels.forEach((v, i) => {
      v.kick = 0;
      v.angle = this.aim(i, this.origin);
    });
  }

  get cell() { return this.l.size / this.state.cols; }

  private corner(p: Position) {
    const { board, size } = this.l;
    return point(board.x - size / 2 + p.c * this.cell, board.y - size / 2 + p.r * this.cell);
  }

  private blockPosition(b: BoardBlock) {
    return this.corner(this.motion.get(b.id) ?? b);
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
      ? Math.hypot(x - b.x, y - b.y) <= b.radius * 1.09
      : Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2);
  }

  outsideModal(x: number, y: number) {
    const { modal, modalScale } = this.l;
    return Math.abs(x - modal.x) > 172 * modalScale || Math.abs(y - modal.y) > 168 * modalScale;
  }

  private voxel(id: string) {
    const p = this.model.points.get(id)!;
    return point(this.origin.x + p.x, this.origin.y + p.y);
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
        const length = step * 0.481;
        this.vfx.emitBeam(slot.x + length * Math.cos(barrel.angle), slot.y + length * Math.sin(barrel.angle),
          target.x, target.y, ev.color);
        break;
      }
      case 'voxel_shatter': {
        const p = this.voxel(ev.voxelId);
        this.vfx.emitVoxelShatter(p.x, p.y, ev.color);
        // A volley can hit several layers in the same column within 85 ms. Reserve
        // space for rising text while keeping every impact and shard at its hit point.
        if (!this.scoreLabels.some(a => Math.abs(a.x - p.x) < 60 && Math.abs(a.y - p.y) < 72)) {
          this.vfx.emitPopup(p.x, p.y, '+' + ev.damagePopup, ev.color);
          this.scoreLabels.push({ ...p, time: this.time });
        }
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
        this.vfx.emitVictoryBurst(hero.x, hero.y, stageW, stageH);
        break;
    }
  }

  private drawStage() {
    const { ctx, l, state: s, time: t, model } = this;
    const { hero, stageW, stageH } = l;
    const r = Math.min(stageW, stageH);
    pedestal(ctx, l, t);
    glow(ctx, hero.x, hero.y, r * 0.68, '#49cffc35');
    for (let i = 0; i < 38; i++) {
      const a = i * 1.8, phase = i * 0.13 + t * 0.07;
      const p = (phase % 1);
      const x = hero.x + (0.32 + Math.cos(i * 11) * 0.13) * Math.sin(a) * stageW;
      const y = l.base - p * stageH * 0.86;
      const brightness = Math.sin(p * Math.PI);
      const color = i % 3 === 0 ? '#ffd38e' : '#a5ecff';
      ctx.globalAlpha = brightness * 0.84;
      glow(ctx, x, y, 8, color + '54');
      star(ctx, x, y, i % 5 === 0 ? 4 : 1.7, color);
    }
    ctx.globalAlpha = 1;
    const live = new Set(s.golemVoxels.filter(v => v.alive).map(v => v.id));
    const { unit, points } = model;
    ctx.save();
    ctx.translate(this.origin.x, this.origin.y);
    for (const [part, v] of model.limbs) {
      if (s.golemVoxels.some(a => a.alive && a.part === part && a.gy === v.gy)) {
        const p = points.get(v.id)!;
        limb(ctx, p.x, p.y, unit, part);
      }
    }
    for (const v of model.order) {
      if (!live.has(v.id)) continue;
      const exposed = !s.golemVoxels.some(a => a.alive && a.gx === v.gx && a.gy === v.gy && a.gz === v.gz + 1);
      const p = points.get(v.id)!;
      const key = v.color + exposed;
      if (!this.sprites.has(key)) this.sprites.set(key, voxelSprite(v.color, exposed, unit * this.dpr * 1.4));
      ctx.drawImage(this.sprites.get(key)!, p.x - 0.52 * unit, p.y - 1.4 * unit, unit * 2, unit * 2);
      if (exposed && v.part === 'core') {
        circle(ctx, p.x, p.y, unit * 0.329, palette[v.color].deep, gold, unit * 0.059);
        drawAlchemyRune(ctx, v.color, p.x, p.y, unit * 0.4);
        glow(ctx, p.x, p.y, unit * 0.53, '#fcfacc6b');
      }
    }
    if (s.golemVoxels.some(v => v.alive && v.part === 'head')) {
      visor(ctx, model.visor.x, model.visor.y + 0.62 * unit, model.visorWidth, t);
    }
    ctx.restore();
    colorChips(ctx, l, s);
  }

  private drawTiles() {
    const { l, state: s, cell } = this;
    const x = Math.round((l.board.x - l.size * 0.61) * this.dpr) / this.dpr;
    const y = Math.round((l.board.y - l.size * 0.61) * this.dpr) / this.dpr;
    const idle = s.blocks.filter(b => {
      const p = this.motion.get(b.id)!;
      return b.id !== this.drag?.id && Math.abs(p.r - b.r) + Math.abs(p.c - b.c) < 0.001;
    });
    const key = s.cols + '/' + idle.map(b => b.id + ':' + b.r + ',' + b.c + ',' + b.iceCount).join('/');
    if (key !== this.boardKey) {
      const ctx = this.boardLayer.getContext('2d', { willReadFrequently: true })!;
      ctx.resetTransform();
      ctx.clearRect(0, 0, this.boardLayer.width, this.boardLayer.height);
      ctx.scale(this.dpr, this.dpr);
      ctx.translate(-x, -y);
      boardBase(ctx, l, s);
      for (const b of idle) piece(ctx, b, this.corner(b), cell);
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
    const pulse = Math.sin(time * 4.6) * 0.5 + 0.5;
    const tutorial = s.tutorialActive && s.level === 1 && !s.moves ? getLevel(1).tutorialHint : undefined;
    const hint = drag ? undefined : s.hintMove ?? tutorial;
    this.drawTiles();
    for (const gate of s.gates) {
      const lit = hint?.gateId === gate.id || drag?.gateId === gate.id;
      mouth(ctx, l, s, gate, lit ? 0.5 + 0.5 * pulse : 0);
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
      outline(ctx, selected, p, cell, '#eeffff', 0.6);
    }
    const b = s.blocks.find(b => b.id === hint?.blockId);
    if (!hint || !b) return;
    const p = this.blockPosition(b);
    const tint = s.hintMove ? '#ffdd5e' : '#fff0ad';
    outline(ctx, b, p, cell, tint, pulse);
    const gate = s.gates.find(g => g.id === hint.gateId);
    const from = blockCenter(b, p, cell);
    if (gate) {
      guideArrow(ctx, from, gatePosition(l, s, gate), cell, time);
    } else if (s.hintMove) {
      const dest = this.corner({ r: s.hintMove.targetR, c: s.hintMove.targetC });
      outline(ctx, b, dest, cell, '#ffe072', 1 - pulse);
      guideArrow(ctx, point(p.x + cell / 2, p.y + cell / 2), point(dest.x + cell / 2, dest.y + cell / 2), cell, time);
    }
  }

  render(s: State, dt: number, events: SimEvent[], muted: boolean) {
    const { ctx, l } = this;
    const previous = this.state;
    this.state = s;
    this.time += dt;
    this.shake *= Math.exp(-dt * 15);
    this.origin = point(l.hero.x + Math.sin(this.time * 102) * this.shake,
      l.hero.y + Math.sin(this.time * 2.2) * 4 + Math.cos(this.time * 83) * this.shake);
    this.vfx.update(dt);
    while (this.scoreLabels.length && this.time - this.scoreLabels[0].time > 0.67) this.scoreLabels.shift();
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
    this.buttons = controls(l, s, this.selecting);
    ctx.drawImage(this.background, 0, 0, l.w, l.h);
    this.drawStage();
    conduits(ctx, l, s, this.time);
    this.drawBoard();
    const crowded = s.cannons.filter(Boolean).length >= 3;
    l.slots.forEach((p, i) => {
      const cannon = s.cannons[i];
      if (!cannon) return socket(ctx, p, l.step);
      const { angle, kick } = this.barrels[i];
      drawAlchemyCannon(ctx, p.x, p.y, l.step / 80, angle, cannon.color, {
        chargeProgress: cannon.chargeProgress, recoil: kick, ammo: cannon.ammo,
        state: cannon.state, crowded, pulseTime: this.time,
      });
    });
    const modal = this.selecting || s.status !== 'playing';
    const hudButtons = modal ? controls(l, { ...s, status: 'playing' }, false) : this.buttons;
    hudBar(ctx, l, s, hudButtons, this.pressed, muted);
    if (modal) {
      const blur = this.blur.getContext('2d', { willReadFrequently: true })!;
      blur.filter = 'blur(0.8px)';
      blur.drawImage(this.canvas, 0, 0, this.blur.width, this.blur.height);
      ctx.save();
      if (this.selecting) {
        ctx.beginPath();
        ctx.rect(0, l.hud, l.w, l.h - l.hud);
        ctx.clip();
      }
      ctx.drawImage(this.blur, 0, 0, l.w, l.h);
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, l.hud, l.w, l.h - l.hud);
    ctx.clip();
    this.vfx.render(ctx);
    ctx.restore();
    if (modal) modalCard(ctx, l, s, this.buttons, this.selecting, this.stars, this.pressed);
  }
}
