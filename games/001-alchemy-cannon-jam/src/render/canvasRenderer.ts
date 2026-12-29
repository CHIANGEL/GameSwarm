import { drainPath } from '../core/board';
import { emptyCounts, slotForColor } from '../core/rules';
import { meltTarget, railTemporarilyFull } from '../core/simulation';
import { getLevel } from '../core/levels';
import type { BoardBlock, BoardGate, CoreState, InteractiveTarget, Position, SimEvent } from '../core/types';
import { CAFE, ALCHEMY_PALETTE as palette, THEME_COLORS, type ThemeColorKey } from './theme';
import {
  drawRoundedRect, drawAlchemyLabel, drawAlchemyRune, drawCrystalTile, drawIceOverlay,
  drawKeyBadge, drawPadlockBadge, drawAxisLock, drawBrassFrame, drawGlassPipe, drawAlchemyCannon,
  drawPolyominoPreview, drawRulesCardIllustration, drawLevelTagBadge, drawBlockAmmoPill, drawSpotlightPulseRing,
  drawPolyominoPulseRing, tracePolyomino,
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
  blocked?: boolean;
}

export interface TutorialView {
  step: 0 | 1 | 2 | 3;
  target?: { blockId: string; gateId: string; color: ThemeColorKey };
  age: number;
  celebrate: boolean;
  mechanicToast: string | null;
  mechanicBlockId?: string;
  mechanicGateId?: string;
}

export const MECHANIC_TOAST_SEC = 3.0;
const MECHANIC_FLASH_SEC = 2;
const SPAWN_SEC = 0.22;
const MERGE_SEC = 0.35;
const REVEAL_SEC = 0.65;
const SLOT_WAIT_SEC = 0.55;
const tau = Math.PI * 2;
const { ink, inkSoft, card, border } = CAFE;
const [maple, honey, caramel, bark] = CAFE.wood;
const cream = '#FFF5DA', white = '#FFFFFF';
const chapters = ['BAKERY', 'HARBOR', 'CARNIVAL', 'EXPRESS', 'KINGDOM'];
const chapterSize = 10;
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

type Rect = Point & { w: number; h: number };

function centeredRect(p: Point, w: number, h: number): Rect {
  return { x: p.x - w / 2, y: p.y - h / 2, w, h };
}

function blockRect(b: BoardBlock, pos: Point, cell: number): Rect {
  const w = 1 + Math.max(...b.cells.map(c => c.dc));
  const h = 1 + Math.max(...b.cells.map(c => c.dr));
  const pad = cell * 0.065;
  return { x: pos.x - pad, y: pos.y - pad, w: w * cell + 2 * pad, h: h * cell + 2 * pad };
}

function layout(w: number, h: number) {
  const portrait = w / h < 1.05;
  // Short phones split tools between the two upper corners, keeping both
  // lower corners free for exposed colors and the bottom shelf for the board.
  const sideTools = portrait && w / h > 0.515 && h >= 560;
  const sideW = sideTools ? Math.min(72, w * 0.17) : 0;
  const hud = portrait ? Math.min(52, Math.max(46, h * 0.057)) : Math.min(64, h * 0.098);
  const hudRect = { x: 0, y: 0, w, h: hud };
  const shelf = portrait ? Math.min(58, Math.max(50, h * 0.062)) : Math.min(w * 0.21, h * 0.132, 98);
  const toolD = Math.min(w * 0.205, shelf * (portrait ? 0.88 : 0.79));
  const bottom = sideTools ? 8 : shelf;
  const field = h - hud - bottom;
  const span = Math.min(w, (h - hud) * 2.14);
  const left = (w - span) / 2;
  // Divide the space left after the HUD, tools, supply strip and rail. The
  // square includes the entire wooden frame, just as it does in landscape.
  const dockH = Math.min(66, Math.max(56, h * 0.071));
  const nextH = portrait ? Math.min(30, Math.max(26, h * 0.035)) : Math.min(40, field * 0.066);
  const available = field - dockH - nextH;
  const outer = portrait ? Math.max(1, Math.min(w * 0.90, available * (sideTools ? 0.54 : 0.516), available - h * 0.371))
    : Math.min(span * 0.32, field * 0.81) * 1.12;
  const size = outer / (portrait ? 1.1 : 1.12);
  const board = point(portrait ? w / 2 : left + span * 0.196,
    portrait ? h - bottom - outer / 2 : hud + field / 2);
  const boardRect = { x: board.x - outer / 2, y: board.y - outer / 2, w: outer, h: outer };
  const step = portrait ? Math.min(w * 0.216, outer * 0.283) : Math.min(span * 0.084, field * 0.218);
  const rail = portrait ? point(board.x, boardRect.y - dockH * 0.535) : point(left + span * 0.46, board.y);
  const slots = Array.from({ length: 4 }, (_, i) => {
    const d = (i - 1.5) * step;
    return point(rail.x + (portrait ? d : 0), rail.y + (portrait ? 0 : d));
  });
  const dockRect = portrait ? { x: rail.x - step * 2.09, y: boardRect.y - dockH, w: step * 4.18, h: dockH }
    : { x: boardRect.x + outer, y: rail.y - step * 2.03, w: rail.x + step * 0.51 - boardRect.x - outer, h: step * 4.12 };
  const nextW = Math.min(outer * 0.95, nextH * 10);
  const nextRect = { x: board.x - nextW / 2, w: nextW, h: nextH,
    y: portrait ? dockRect.y - nextH : board.y + (field + outer) / 4 - nextH / 2 + 5 };
  const stageH = portrait ? nextRect.y - hud : h - hud - 6;
  const stageW = portrait ? w - sideW * 2 : span * 0.484;
  const stageRect = { x: portrait ? sideW : left + span * 0.51, y: hud, w: stageW, h: stageH };
  const toolsRect = sideTools ? { x: w - sideW, y: hud, w: sideW, h: stageH * 0.54 }
    : { x: 0, y: h - shelf, w: portrait ? w : span * 0.4 + left, h: shelf };
  const chip = portrait ? Math.min(stageH * 0.091, sideTools ? sideW / 2.65 : w * 0.072, 29)
    : Math.min(stageW / (THEME_COLORS.length * 2.52), stageH * 0.09, 48);
  const stageFooter = portrait ? 0 : chip * 1.65;
  const hero = point(stageRect.x + stageW / 2, hud + (stageH - stageFooter) / 2);
  const toyScale = Math.min(stageW / 245, (stageH - stageFooter) / 240);
  const modalScale = Math.min(w / 366, h / 370, 1.23);
  const modal = point(w / 2, h / 2);
  const hudWidth = Math.min(w - Math.min(w * 0.04, hud * 0.8), portrait ? 640 : 1320);
  const hudY = portrait ? Math.max(22, hud * 0.47) : hud / 2;
  const hudHeight = hud * (portrait ? 0.78 : 0.72);
  return { w, h, portrait, sideTools, hud, hudRect, hudWidth, hudY, hudHeight, shelf, toolD, step, size, board, rail, slots,
    hero, stageW, stageH, stageRect, stageFooter, chip, toyScale, modal, modalScale, nextRect, dockRect, boardRect, toolsRect };
}
type Layout = ReturnType<typeof layout>;

// The burst stays at the muzzle. Float the number clear of the whole tray,
// or above NEXT between the fruit counts on phones.
function mergeLabel(l: Layout, slot: Point) {
  if (!l.portrait) return { x: l.dockRect.x + l.dockRect.w + 22, y: slot.y, besideDock: true };
  return {
    x: l.hero.x + (slot.x - l.hero.x) * (l.sideTools ? 0.5 : 0.64),
    y: l.nextRect.y - Math.min(64, l.stageH * 0.23), besideDock: false,
  };
}

function enabled(s: State, id: string) {
  switch (id) {
    case 'tool:undo': return s.canUndo && s.tools.undo > 0;
    case 'tool:hint': return s.status === 'playing' && s.tools.hint > 0 &&
      s.blocks.some(b => !b.iceCount && slotForColor(s, b.color) >= 0 && (s.cannons.includes(null) || drainPath(s, b)));
    case 'tool:melt': return !!meltTarget(s);
    default: return true;
  }
}

function ruleLayout(l: Layout) {
  const rows = l.portrait ? 4 : 2;
  const width = l.portrait ? 360 : 780, height = l.portrait ? 666 : 594;
  const k = Math.min((l.w - 18) / width, (l.h - 20) / height, l.portrait ? 1.3 : 1.12);
  return { width, height, k, rows };
}

function bannerLayout(l: Layout, s: State, above = false) {
  // The first two cues fit beside the loaded pet. Keep the rail free
  // throughout crossfire, even when the first slot empties.
  if (l.portrait && !above && !s.cannons.slice(1).some(Boolean)) {
    const right = Math.min(l.w - 10, l.rail.x + 220);
    const left = s.cannons[0] ? l.slots[0].x + l.step * 0.44 : l.w - right;
    return { x: (left + right) / 2, y: l.rail.y, w: right - left, h: 39 };
  }
  if (l.portrait) {
    const inset = l.sideTools ? l.stageRect.x : 8;
    const w = Math.min(340, l.w - inset - (l.sideTools ? inset : 56));
    return { x: inset + w / 2, y: l.hud + 27, w, h: 40 };
  }
  return { x: l.board.x, y: (l.hud + l.boardRect.y) / 2, w: Math.min(490, l.boardRect.w),
    h: Math.min(40, l.boardRect.y - l.hud - 9) };
}

function selectorLayout(l: Layout) {
  const width = l.portrait ? 360 : 740, height = l.portrait ? 568 : 428;
  const k = Math.min((l.w - 16) / width, (l.h - 18) / height, 1.28);
  const cols = l.portrait ? 2 : 5, gap = 10;
  const x = l.modal.x - width * k / 2, y = l.modal.y - height * k / 2;
  const tileW = (width - 40 - (cols - 1) * gap) / cols;
  const tileH = (height - 166 - 60 + gap) / (chapterSize / cols) - gap;
  const tabW = (width - 40 - 4 * 5) / chapters.length;
  return { width, height, k, cols, gap, x, y, tileW, tileH, tabW };
}

function victoryLayout(l: Layout, finale: boolean) {
  const height = finale ? 544 : 492;
  const k = Math.min((l.w - 18) / 356, (l.h - 26) / height, 1.3);
  return { height, k, top: l.modal.y - height * k / 2 };
}

function controls(l: Layout, s: State, chapter: number, revealing = false, justCompletedAll = false, rulesOpen = false, tutorialStep = 0) {
  const { w, h, hudWidth, hudY, hudHeight, portrait, modal, modalScale: k, shelf, board, toolD } = l;
  const buttons: Control[] = [];
  function add(id: string, name: string, x: number, y: number, w: number, h = w, round = false) {
    buttons.push({ id, label: name, x, y, w, h, radius: Math.min(w, h) / 2, round });
  }
  function orb(id: string, name: string, x: number, y: number, d: number) {
    add(id, name, x, y, d, d, true);
  }
  if (rulesOpen) {
    const { width, height, k } = ruleLayout(l);
    const y = modal.y + (height / 2 - 47) * k;
    const space = (width / 2 - 30) * k;
    const shift = (space + 12 * k) / 2;
    orb('ui:rules_x', 'Close rules', modal.x + (width / 2 - 37) * k, modal.y - (height / 2 - 38) * k, Math.max(44, 44 * k));
    add('ui:replay_tutorial', 'Replay Tutorial', modal.x - shift, y, space, 48 * k);
    add('ui:close_rules', 'Got It!', modal.x + shift, y, space, 48 * k);
  } else if (revealing) {
    add('ui:skip', 'Show results', w / 2, h / 2, w, h);
  } else if (chapter) {
    const { width, k, cols, gap, x, y, tileW, tileH, tabW } = selectorLayout(l);
    for (const [i, name] of chapters.entries()) {
      add('chapter:' + (i + 1), 'CH' + (i + 1) + ' ' + name,
        x + (20 + tabW / 2 + i * (tabW + 5)) * k, y + 117 * k, tabW * k, 62 * k);
    }
    for (let i = 0; i < chapterSize; i++) {
      const n = (chapter - 1) * chapterSize + i + 1;
      add('level:' + n, String(n), x + (20 + tileW / 2 + i % cols * (tileW + gap)) * k,
        y + (166 + tileH / 2 + Math.floor(i / cols) * (tileH + gap)) * k, tileW * k, tileH * k);
    }
    orb('ui:close', 'Close', x + (width - 39) * k, y + 40 * k, Math.max(44, 44 * k));
  } else if (s.status === 'playing') {
    const pad = hudHeight * 0.18;
    const levelW = portrait ? s.levelTag === 'normal' ? Math.min(70, hudWidth * 0.18) : Math.max(44, hudWidth * 0.126)
      : Math.min(hudWidth * 0.265, hudHeight * 5.16);
    const d = portrait ? 44 : Math.min(hudWidth * 0.087, Math.max(44, hudHeight * 0.8));
    add('ui:levels', 'Levels', (w - hudWidth + levelW) / 2 + pad, hudY, levelW, d);
    const end = (w + hudWidth - d) / 2 - pad;
    const gap = d + (portrait ? 1 : Math.min(hudWidth * 0.009, d * 0.24));
    orb('ui:rules', 'How to play', end - gap * 3, hudY, d);
    orb('ui:mute', 'Sound', end - gap * 2, hudY, d);
    orb('ui:haptics', 'Haptics', end - gap, hudY, d);
    orb('ui:retry', 'Restart', end, hudY, d);
    const dial = portrait ? 44 : Math.min(58, l.stageH * 0.18);
    const inset = dial / 2 + 3;
    const column = l.toolsRect.w / 2;
    orb('ui:autorotate', s.autoRotate ? 'Pause rotation' : 'Resume rotation',
      l.sideTools ? w - column : l.stageRect.x + l.stageW - (portrait ? inset : dial * 0.8),
      l.stageRect.y + (l.sideTools ? l.toolsRect.h / 4 : portrait ? inset : dial * 0.83), dial);
    for (const [i, name] of ['Undo', 'Melt', 'Hint'].entries()) {
      const x = l.sideTools ? (i < 2 ? column : w - column) : board.x + (i - 1) * toolD * 1.47;
      const y = l.sideTools ? l.hud + (i ? 0.75 : 0.25) * l.toolsRect.h : h - shelf * (portrait ? 0.51 : 0.54);
      orb('tool:' + name.toLowerCase(), name, x, y, toolD);
    }
    if (tutorialStep) {
      const banner = bannerLayout(l, s, tutorialStep === 3);
      add('ui:tutorial_skip', 'Skip', banner.x + banner.w / 2 - 34, banner.y, 60, 44);
    }
    if (!s.blocks.length && s.remainingVoxels) orb('ui:fast', 'Fast forward', board.x, board.y, Math.min(toolD, l.size * 0.18));
  } else {
    const y = modal.y + 113 * k;
    if (s.status === 'won') {
      const finale = justCompletedAll || s.level === s.maxLevels;
      const { top, height, k } = victoryLayout(l, finale);
      const primary = top + (height - 101) * k;
      const secondary = top + (height - 43) * k;
      add('ui:next', s.level === s.maxLevels ? 'Play Again' : 'Next Level', modal.x, primary, 298 * k, 52 * k);
      add('ui:retry', 'Replay', modal.x - 78 * k, secondary, 142 * k, 44 * k);
      add('ui:save_card', 'Save Card', modal.x + 78 * k, secondary, 142 * k, 44 * k);
      if (finale) add('ui:levels', 'Levels', modal.x + 103 * k, top + 382 * k, 92 * k, 44 * k);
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
  const h = portrait ? l.dockRect.h - 19 : step * 4.12;
  const y = portrait ? l.dockRect.y + 3 : rail.y - h / 2 + step * 0.03;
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
    case 'ui:rules':
      shape(ctx, 'M-9 -8C-9 -19 10 -19 10 -8C10 -1 0 -3 0 4', null, cocoa, 5.8);
      circle(ctx, 0, 13, 3.3, cocoa);
      break;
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
    case 'ui:rules_x':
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

function hudDetails(l: Layout, s: State, buttons: Control[]) {
  const { hudHeight: h, hudY: y, portrait } = l;
  const level = buttons.find(b => b.id === 'ui:levels')!;
  const rules = buttons.find(b => b.id === 'ui:rules')!;
  let left = level.x + level.w / 2 + h * (portrait ? 0.12 : 0.32);
  const end = rules.x - rules.radius - h * (portrait ? 0.08 : 0.32);
  let tagRect: Rect | null = null;
  let compact = false;
  if (s.levelTag !== 'normal') {
    const ratio = s.levelTag === 'relief' ? 3.375 : 3;
    compact = end - left < 60 + ratio * 16;
    const size = compact ? h * 0.62 : Math.min(h * 0.62, (end - left - 60) / ratio);
    tagRect = { x: left, y: y - size / 2, w: size * (compact ? 1 : ratio), h: size };
    left += tagRect.w + (portrait ? 3 : 14);
  }
  const stats = portrait ? 0 : Math.min((end - left) * 0.4, h * 4.6);
  const progressRect = { x: left, y: y - h / 2, w: end - stats - left, h };
  return { level, tagRect, compact, progressRect, end, stats };
}

function progress(ctx: Ctx, s: State, rect: Rect) {
  const y = rect.y + rect.h / 2, small = rect.w < 78;
  const bh = Math.min(rect.h * 0.49, rect.w * 0.38);
  const x = rect.x + (small ? 4 : bh * 0.79), bar = rect.x + rect.w - 4 - x;
  if (bh <= 0) return;
  box(ctx, x - 4, y - bh / 2 - 4, bar + 8, bh + 8, bh, '#FFE7BE', border, 1.5);
  box(ctx, x, y - bh / 2, bar, bh, bh, gradient(ctx, y - bh / 2, bh, '#BD8057', '#EDC18B'), '#B87545', 1.8);
  ctx.save();
  ctx.clip();
  let start = x;
  const counts = emptyCounts();
  for (const v of s.golemVoxels) if (v.alive) counts[v.color]++;
  for (const c of THEME_COLORS) {
    const n = counts[c];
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
  label(ctx, s.remainingVoxels + '/' + s.totalVoxels, x + bar * (small ? 0.5 : 0.54), y,
    bh * (small ? 0.58 : 0.64), white, bar * (small ? 0.94 : 0.74), ink);
  if (!small) star(ctx, x - bh * 0.05, y, bh * 0.73);
}

function hudBar(ctx: Ctx, l: Layout, s: State, buttons: Control[], pressed: string, muted: boolean, haptics: boolean) {
  const { w, hudWidth: width, hudHeight: height, hudY: y, portrait } = l;
  const { level, tagRect, compact, progressRect, end, stats } = hudDetails(l, s, buttons);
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
  }
  const lh = height * 0.64, lx = level.x - level.w / 2, ly = y - lh / 2 + (pressed === level.id ? 2 : 0);
  box(ctx, lx, ly + 2, level.w, lh, lh, '#E99431', '#C0793F', 1.5);
  box(ctx, lx, ly, level.w, lh, lh, gradient(ctx, ly, lh, '#FFEC99', '#FFCD5D'), '#D8943F', 1.5);
  box(ctx, lx + 4, ly + 3, level.w - 8, lh * 0.33, lh, '#FFF8CD80');
  const title = (portrait && tagRect ? 'LV ' : 'LVL ') + s.level + (portrait ? '' : ' · ' + s.levelName.toUpperCase());
  label(ctx, title, level.x - lh * 0.189, ly + lh / 2, lh * (portrait ? 0.39 : 0.43), ink, level.w - lh * 0.86);
  ctx.beginPath();
  const tip = lx + level.w - lh * 0.38;
  ctx.moveTo(tip - lh * 0.1, y - 1);
  ctx.lineTo(tip, y + lh * 0.07);
  ctx.lineTo(tip + lh * 0.1, y - 1);
  stroke(ctx, ink, lh * 0.077);
  if (tagRect && s.levelTag !== 'normal') drawLevelTagBadge(ctx, tagRect.x, tagRect.y, tagRect.h, s.levelTag, compact);
  progress(ctx, s, progressRect);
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
    orb(ctx, portrait && count !== undefined ? { ...button, radius: b.radius * 0.94 } : button, b.id === pressed, off || inactive, count);
    ctx.globalAlpha = 1;
    if (!inactive && b.id === 'tool:melt' && s.gates.some(g => g.locked)) {
      drawKeyBadge(ctx, b.x - b.radius * 0.79, b.y - b.radius * 0.52, b.radius * 0.38);
    }
  }
}

function swipeArc(ctx: Ctx, x: number, y: number, scale: number, age: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const bow = 'M-68 -9Q0 28 68 -9';
  shape(ctx, bow, null, '#AF5129', 10);
  shape(ctx, bow, null, '#FFD447', 7);
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -Math.sin(age * 3.2) * 56;
  shape(ctx, bow, null, '#FFFBE3', 3);
  ctx.setLineDash([]);
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    shape(ctx, 'M54 -15L77 -13L65 6Z', '#FFF678', '#B7592A', 2.6);
    ctx.restore();
  }
  ctx.restore();
}

function pointer(ctx: Ctx, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.35);
  const glove = 'M-5 24V5C-5 -2 5 -2 5 5V16C5 10 14 10 14 16C16 10 23 13 23 19C26 14 32 17 32 23V32Q32 38 26 45H3Q-1 42 -13 28C-19 21 -12 17 -5 24Z';
  ctx.translate(1, 3);
  shape(ctx, glove, '#96482477');
  ctx.translate(-1, -3);
  shape(ctx, glove, gradient(ctx, 20, 24, white, '#FFE1A3'), ink, 2.8);
  box(ctx, 1, 42, 27, 9, 4, '#FFB136', ink, 2.4);
  shape(ctx, 'M5 16V20M14 16V20M23 19V22', null, ink, 2.2);
  ctx.restore();
}

const rules = [
  ['1. 1 CELL = 4 SHOTS', 'EACH CELL LOADS 4 RAPID SHOTS!', 'TAP TO SLIDE OR DRAG TO GATE', 'SAME COLOR MERGES 32-60+ AMMO!'],
  ['2. FRONT BLAST', 'HITS FRONT CUBES ONLY (±52°)', 'CLEAR OUTER SHELL TO REVEAL INNER', 'TRAY JAMMED? UNDO OR RETRY'],
  ['3. CONTINUOUS WAVES', 'NEW BLOCKS DROP IN AS YOU CLEAR', 'WATCH NEXT BAR FOR UPCOMING', 'MAKE ROOM FOR BIG BLOCKS'],
  ['4. SPIN 360° & SPECIALS', 'DRAG 3D TOY TO AIM BACK', 'CLEAR TO THAW · KEY UNLOCKS', 'RAIL BLOCKS FOLLOW ARROWS'],
];

function drawRules(ctx: Ctx, l: Layout, buttons: Control[], pressed: string) {
  const { width, height, k, rows } = ruleLayout(l);
  const mobile = rows === 4;
  const cols = 4 / rows;
  const cw = (width - 40 - 10 * (cols - 1)) / cols, ch = (height - 154 - 10 * (rows - 1)) / rows;
  ctx.save();
  ctx.fillStyle = '#47232088';
  ctx.fillRect(0, 0, l.w, l.h);
  ctx.translate(l.modal.x, l.modal.y);
  ctx.scale(k, k);
  const x = -width / 2, y = -height / 2;
  box(ctx, x, y, width, height, 28, '#FFF6DA');
  drawBrassFrame(ctx, x, y, width, height, 13);
  star(ctx, x + 39, y + 38, 17);
  label(ctx, 'HOW TO PLAY', 0, y + 39, mobile ? 24 : 29, ink);
  for (const [i, [heading, ...lines]] of rules.entries()) {
    const accent = ['#C8274B', '#BD530A', '#246FC1', '#16775B'][i];
    const cx = x + 20 + cw / 2 + (i % cols) * (cw + 10);
    const cy = y + 68 + ch / 2 + Math.floor(i / cols) * (ch + 10);
    ctx.save();
    ctx.translate(cx, cy);
    box(ctx, -cw / 2, -ch / 2 + 3, cw, ch, 16, '#EEC893');
    box(ctx, -cw / 2, -ch / 2, cw, ch, 16, gradient(ctx, -ch / 2, ch, white, '#FFFCF3'), '#E6B57C', 1.6);
    ctx.save();
    ctx.translate(mobile ? -97 : 0, mobile ? 0 : -19);
    ctx.scale(mobile ? 0.76 : 1, mobile ? 0.76 : 1);
    oval(ctx, 0, 0, 78, 53, accent + '18');
    drawRulesCardIllustration(ctx, i);
    ctx.restore();
    const tx = mobile ? 58 : 0, max = mobile ? 185 : cw - 22;
    label(ctx, heading, tx, mobile ? -34 : -82, mobile ? 16.5 : 19, accent, max, white);
    lines.forEach((line, j) => {
      const ly = mobile ? -6 + j * 21 : 45 + j * 20;
      label(ctx, line, tx, ly, mobile ? 12.3 : 14, j ? inkSoft : ink, max);
    });
    ctx.restore();
  }
  ctx.restore();
  for (const b of buttons) {
    if (b.round) { orb(ctx, b, pressed === b.id); continue; }
    const ok = b.id === 'ui:close_rules';
    const edge = ok ? '#117646' : bark;
    const top = b.y - b.h / 2 + (pressed === b.id ? 3 : 0);
    const bx = b.x - b.w / 2;
    const face = ok ? gradient(ctx, top, b.h, '#8CF0AE', '#21C878', '#129357')
      : gradient(ctx, top, b.h, '#FFEEBB', '#FFCF73', '#F6A742');
    box(ctx, bx, top + 4, b.w, b.h, b.h / 2, edge);
    box(ctx, bx, top, b.w, b.h, b.h / 2, face, edge, 2);
    box(ctx, bx + 9, top + 3, b.w - 18, b.h * 0.38, b.h / 4, '#FFFFFF40');
    label(ctx, b.label.toUpperCase(), b.x, top + b.h / 2, (ok ? 19 : 16) * k,
      ok ? white : ink, b.w * 0.86, ok ? edge : undefined);
  }
  return 'HOW TO PLAY. ' + rules.flat().join('. ');
}

function progressLine(ctx: Ctx, text: string, y: number, height: number) {
  const width = text.length * height * 0.8;
  label(ctx, text, -height * 0.79, y, height, inkSoft);
  star(ctx, width / 2, y, height * 0.64);
}

function drawSelector(ctx: Ctx, l: Layout, s: State, buttons: Control[], chapter: number, records: Records, pressed: string) {
  const { x, y, width, height, k } = selectorLayout(l);
  const totals = chapters.map(() => 0);
  for (const [id, entry] of Object.entries(records)) totals[Math.floor((Number(id) - 1) / chapterSize)] += entry.stars;
  const total = totals.reduce((a, b) => a + b, 0) + '/' + s.maxLevels * 3;
  ctx.fillStyle = '#47232088';
  ctx.fillRect(0, 0, l.w, l.h);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  box(ctx, 0, 0, width, height, 26, gradient(ctx, 0, height, '#FFFDF5', '#FFEDCB'));
  drawBrassFrame(ctx, 0, 0, width, height, 12);
  ctx.translate(width / 2, 0);
  label(ctx, 'SELECT LEVEL', 0, 36, 23, ink);
  progressLine(ctx, total, 64, 16);
  star(ctx, 41 - width / 2, 41, 17);
  for (const [i, tag] of (['hard', 'relief', 'boss'] as const).entries()) {
    const h = l.portrait ? 24 : 29;
    const cx = (i - 1) * h * 3.95;
    drawLevelTagBadge(ctx, cx - h * (tag === 'relief' ? 1.6875 : 1.5), height - 31 - h / 2, h, tag);
  }
  ctx.restore();

  for (const b of buttons) {
    if (b.round) { orb(ctx, b, pressed === b.id); continue; }
    const tab = b.id.startsWith('chapter:');
    const n = Number(b.id.split(':')[1]);
    const active = n === (tab ? chapter : s.level);
    const [light, middle, shade, edge] = active
      ? tab ? ['#78F2CE', '#24BE99', '#0B977F', '#076652'] : ['#FFF697', '#FFD454', '#FFAF2C', '#B46C19']
      : tab ? ['#FFF5D9', '#FFE6B3', '#FFD394', '#C78648'] : ['#FFFFFF', '#FFFAE8', '#FFE9BE', '#CF9058'];
    ctx.save();
    ctx.translate(b.x, b.y + (pressed === b.id ? 3 * k : 0));
    ctx.scale(k, k);
    const w = b.w / k, h = b.h / k, r = tab ? 12 : 15;
    box(ctx, -w / 2, 3 - h / 2, w, h, r, edge);
    box(ctx, -w / 2, -h / 2, w, h, r, gradient(ctx, -h / 2, h, light, middle, shade), edge, 1.8);
    box(ctx, 4 - w / 2, 3 - h / 2, w - 8, h * 0.37, r, '#FFFFFF40');
    if (tab) {
      label(ctx, 'CH' + n, 0, -16, 14, active ? white : ink, w - 9, active ? edge : undefined);
      label(ctx, chapters[n - 1], 0, 1, l.portrait ? 10 : 12, active ? white : inkSoft, w - 6, active ? edge : undefined);
      label(ctx, totals[n - 1] + '/30', -7, 18, 10, active ? white : ink, w - 23, active ? edge : undefined);
      star(ctx, l.portrait ? 19 : 23, 18, 6.3);
    } else {
      const { levelTag } = getLevel(n);
      const record = records[n];
      const cx = l.portrait ? 5 : 0;
      const cy = (l.portrait ? 0 : 19) - (record?.bestMoves ? 8 : 0);
      label(ctx, b.label, l.portrait ? -50 : 0, l.portrait ? 0 : -20, l.portrait ? 21 : 23, ink);
      for (let i = 0; i < 3; i++) star(ctx, cx + (i - 1) * 22, cy, 9.5, i < (record?.stars ?? 0));
      if (record?.bestMoves) label(ctx, record.bestMoves + ' MOVES', cx, cy + 21, 9, inkSoft, 62);
      if (levelTag !== 'normal') {
        drawLevelTagBadge(ctx, w / 2 - 36, l.portrait ? -13 : 7 - h / 2, 26, levelTag, true);
      }
    }
    ctx.restore();
  }
  return 'SELECT LEVEL · ' + total + ' ★ · ' + buttons.filter(b => b.id.startsWith('chapter:'))
    .map((b, i) => b.label + ' ' + totals[i] + '/30 ★').join(' · ') + ' · HARD · BONUS · BOSS';
}

function drawLoss(ctx: Ctx, s: State) {
  label(ctx, 'TRAY FULL!', 0, -126, 26, ink);
  label(ctx, 'NO MATCHING FRUIT!', 0, -98, 14, inkSoft);
  const row = (name: string, y: number, fruit: ThemeColorKey[]) => {
    box(ctx, -140, y - 21, 280, 42, 16, name === 'TRAY' ? '#FFE2CB' : '#DDF6C7');
    label(ctx, name, -92, y, 15, ink);
    const step = Math.min(44, 180 / fruit.length);
    fruit.forEach((c, i) => {
      const x = -26 + i * step;
      circle(ctx, x, y, 17, cream, palette[c].dark, 2);
      drawAlchemyRune(ctx, c, x, y, 29);
    });
  };
  row('TRAY', -59, s.cannons.flatMap(c => c ? [c.color] : []));
  row('NEED', -10, THEME_COLORS.filter(c => s.exposedColorCounts[c]));
  const tip = s.failTip ?? 'CHECK EXPOSED 3D COLORS FIRST!';
  const pillWidth = 306;
  box(ctx, -pillWidth / 2, 24, pillWidth, 44, 22, '#FFF2C7', '#E9AF59', 1.8);
  label(ctx, tip, 0, 46, 13.5, ink, pillWidth - 24);
}

function canDownloadCard(): 'allowed' | 'blocked' {
  if (window.self === window.top) return 'allowed';
  try {
    // The element belongs to the parent realm. Opaque and cross-origin
    // embeds can hide it entirely, so their permissions are unverifiable.
    const frame = window.frameElement as HTMLIFrameElement | null;
    if (!frame) return 'blocked';
    if (!frame.hasAttribute('sandbox')) return 'allowed';
    return frame.sandbox?.contains('allow-downloads') ? 'allowed' : 'blocked';
  } catch {
    return 'blocked';
  }
}

function victoryText(s: State, records: Records, justCompletedAll: boolean) {
  const wins = Object.values(records);
  const finale = justCompletedAll || s.level === s.maxLevels;
  const stars = wins.reduce((n, entry) => n + entry.stars, 0);
  return {
    ribbon: 'JUICY CRITTER JAM · LV.' + s.level + ' ' + s.levelName.toUpperCase(),
    heading: finale ? (wins.length === s.maxLevels ? 'ALL ' : 'LEVEL ') + s.maxLevels + ' CLEAR!' : 'SWEET VICTORY!',
    combo: s.maxCombo + '× COMBO',
    moves: s.moves + ' MOVES',
    challenge: 'CAN YOU MATCH IT IN ' + s.moves + ' MOVES?',
    progress: finale ? wins.length + '/' + s.maxLevels + ' LEVELS · ' + stars + '/' + s.maxLevels * 3 : '',
  };
}

// The same 356-unit artwork goes into the live card and the square PNG.
// Only the live frame extends below the challenge for navigation.
function victorySummary(ctx: Ctx, s: State, records: Records, thumb: HTMLCanvasElement,
                        text: ReturnType<typeof victoryText>, height: number, width = 356) {
  box(ctx, -width / 2, 0, width, height, 23, gradient(ctx, 0, height, card, '#FFF2D7', '#FFE3AE'));
  drawBrassFrame(ctx, -width / 2, 0, width, height, 11);
  box(ctx, -159, 19, 318, 30, 15, '#783F31');
  label(ctx, text.ribbon, 0, 34, 12, '#FFF6D8', 301, '#783F31');
  label(ctx, text.heading, 0, 73, 25, '#FF5676', 302, '#841E3F');
  for (const i of [-1, 1, 0]) star(ctx, i * 63, i ? 130 : 125, i ? 24 : 29, i + 1 < s.starsEarned);
  for (const side of [-1, 1]) {
    sparkle(ctx, side * 109, 119, 10, '#F99B22');
    sparkle(ctx, side * 126, 135, 5, '#FFB51A');
  }

  box(ctx, -159, 164, 318, 140, 21, '#FFFCF1', '#ECBB78', 2);
  circle(ctx, -91, 234, 59, gradient(ctx, 175, 118, '#FFF39B', '#FFCA34', '#FA8B20'), '#B96025', 2);
  circle(ctx, -91, 234, 53, gradient(ctx, 181, 106, '#FFFBE6', '#FFE3AC'), white, 2);
  ctx.save();
  ctx.clip();
  ctx.drawImage(thumb, -144, 181, 106, 106);
  ctx.restore();
  sparkle(ctx, -132, 193, 9);
  sparkle(ctx, -49, 272, 7);

  label(ctx, s.maxCombo + '×', 24, 196, 36, '#FFBD35', 98, '#912B26');
  label(ctx, 'COMBO', 113, 199, 17, '#FF6D46', 70, '#912B26');
  label(ctx, text.moves, 62, 231, 20, ink, 165);
  label(ctx, 'SCORE ' + s.score + '  +' + s.efficiencyBonus + ' BONUS', 62, 263, 12, inkSoft, 173);
  const best = records[s.level];
  label(ctx, 'BEST ' + (best?.bestScore ?? s.score) + ' · MIN ' + (best?.bestMoves ?? s.moves) + ' MOVES',
    62, 284, 11, inkSoft, 173);
  box(ctx, -159, 314, 318, 38, 19, '#FFDE79', '#E79B35', 1.8);
  label(ctx, text.challenge, 0, 333, 15, ink, 296);
}

function modalCard(ctx: Ctx, l: Layout, s: State, buttons: Control[], records: Records, pressed: string,
                   justCompletedAll: boolean, thumb: HTMLCanvasElement) {
  const { w, h, modal } = l;
  const victory = s.status === 'won' ? victoryText(s, records, justCompletedAll) : null;
  const won = !!victory;
  let k = l.modalScale;
  ctx.fillStyle = 'rgba(74, 44, 42, 0.36)';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  if (victory) {
    const frame = victoryLayout(l, !!victory.progress);
    k = frame.k;
    ctx.translate(modal.x, frame.top);
    ctx.scale(k, k);
    victorySummary(ctx, s, records, thumb, victory, frame.height);
    if (victory.progress) {
      ctx.translate(-54, 0);
      progressLine(ctx, victory.progress, 382, 11);
    }
  } else {
    ctx.translate(modal.x, modal.y);
    ctx.scale(k, k);
    box(ctx, -170, -166, 340, 332, 26, card);
    drawBrassFrame(ctx, -172, -168, 344, 336, 12);
    drawLoss(ctx, s);
  }
  ctx.restore();
  for (const b of buttons) {
    const primary = b === buttons[0];
    const top = b.y - b.h / 2 + (pressed === b.id ? 3 : 0);
    const [light, middle, shade, edge] = primary
      ? won ? ['#A7F7A7', '#28CF78', '#16A563', '#19613D'] : ['#FFA891', '#FF645F', '#EF4544', '#A72B34']
      : !won || b.id === 'ui:save_card' ? ['#98E6FF', '#38BDF8', '#0284C7', '#155883'] : ['#F9CE89', '#D88A46', '#B96932', '#7D421D'];
    const x = b.x - b.w / 2, radius = b.h / 2;
    box(ctx, x, top + 3 * k, b.w, b.h, radius, edge);
    box(ctx, x, top, b.w, b.h, radius, gradient(ctx, top, b.h, light, middle, shade), edge, 1.8 * k);
    box(ctx, x + 5 * k, top + 3 * k, b.w - 10 * k, b.h * 0.39, radius, '#FFFFFF3A');
    label(ctx, b.label.toUpperCase(), b.x, top + b.h / 2, k * (primary ? 20 : 16.5), white, b.w * 0.88, edge);
  }
  if (!victory) return 'TRAY FULL! ' + s.failTip;
  const { ribbon, heading, combo, moves, challenge, progress } = victory;
  return [ribbon, heading, combo, moves, challenge, progress && progress + ' ★'].filter(Boolean).join(' · ');
}

function gatePosition(l: Layout, s: State, gate: BoardGate) {
  const { size, board } = l;
  const cells = gate.side === 'top' || gate.side === 'bottom' ? s.cols : s.rows;
  const along = size * ((gate.start + gate.span / 2) / cells - 0.5);
  const edge = (l.boardRect.w + size) / 4;
  switch (gate.side) {
    case 'top': return point(board.x + along, board.y - edge);
    case 'bottom': return point(board.x + along, board.y + edge);
    case 'left': return point(board.x - edge, board.y + along);
    case 'right': return point(board.x + edge, board.y + along);
  }
}

function gateRect(l: Layout, s: State, gate: BoardGate) {
  const wide = gate.side === 'top' || gate.side === 'bottom';
  const length = l.size * (gate.span / (wide ? s.cols : s.rows) + 0.022);
  const width = l.size * 0.096;
  return centeredRect(gatePosition(l, s, gate), wide ? length : width, wide ? width : length);
}

function mouth(ctx: Ctx, l: Layout, s: State, gate: BoardGate, highlight: number) {
  const pos = gatePosition(l, s, gate);
  const p = palette[gate.color], u = l.size / 100;
  const split = s.gates.some(g => g.side === gate.side && g.id !== gate.id);
  const span = gate.span * 100 / (gate.side === 'top' || gate.side === 'bottom' ? s.cols : s.rows) - (split ? 2 : 0);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(u, u);
  const angle = { top: 0, right: 0.25, bottom: 0.5, left: 0.75 }[gate.side] * tau;
  ctx.rotate(angle);
  if (highlight) {
    const r = 0.9 + highlight * 0.85;
    const along = split ? 0.6 : r;
    box(ctx, -span / 2 - along, -2.6 - r, span + along * 2, 5.2 + r * 2, 2.4, '#FFBB37BC', '#F46938', 0.52);
    circle(ctx, 0, 0, 4.2 + r, '#FFF478', '#F46938', 0.55);
    ctx.shadowBlur = 0;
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
  if (l.portrait && gate.side === 'bottom') ctx.scale(0.79, 0.79);
  circle(ctx, 0, 0, 4.15, p.light, p.deep, 0.4);
  circle(ctx, 0, 0, 3.63, '#FFF5DE', white, 0.42);
  if (gate.locked) drawPadlockBadge(ctx, 0, 0, 4.03);
  else drawAlchemyRune(ctx, gate.color, 0, 0, 5.6);
  ctx.restore();
}

// In rail-local coordinates the dock is always above the board. Feed the
// ends of its wooden base on separate lanes. The four short tubes stay in
// slot order no matter which order the fruit reached the gates.
function conduits(ctx: Ctx, l: Layout, s: State, t: number, staticOnly = false) {
  const { board, rail, slots, size, step, portrait } = l;
  const width = Math.min(step * 0.183, size * 0.054);
  const distance = portrait ? board.y - rail.y : rail.x - board.x;
  const rim = l.boardRect.w / 2;
  const split = s.gates.filter(g => g.side === (portrait ? 'top' : 'right')).length > 1;
  const start = !portrait && split ? -rim - width * 0.36 : -rim + 1;
  const end = portrait ? start - 13 : -distance + step * 0.51;
  ctx.save();
  ctx.translate(board.x, board.y);
  if (!portrait) ctx.rotate(Math.PI / 2);
  for (const c of s.cannons) {
    if (staticOnly || !c || c.state !== 'charging') continue;
    const gate = s.gates.find(g => g.id === c.sourceGateId)!;
    const mouth = gatePosition(l, s, gate);
    const x = portrait ? mouth.x - board.x : mouth.y - board.y;
    const y = portrait ? mouth.y - board.y : board.x - mouth.x;
    if (y < -0.5 * size) continue;
    // Give each side its own nested routes. A far-edge gate wraps around
    // the nearest corner, outside both side gates, in rail-local coordinates.
    const far = y > size * 0.5;
    const side = Math.sign(x) || -1;
    const edge = portrait ? (side < 0 ? 'left' : 'right') : (side < 0 ? 'top' : 'bottom');
    const order = s.gates.filter(g => g.side === edge &&
      (far || (portrait ? g.start < gate.start : g.start > gate.start))).length;
    const tube = Math.min(width * 0.42, portrait ? (l.w / 2 - rim) / 5 : 3.8, 5.6);
    const lane = side * (rim + tube * (1.65 + order * 1.28));
    const bend = -rim - tube * (0.8 + order * 1.25);
    // Terminate inside the tray's rounded corners. On tall phones the
    // bottom return hugs the frame above the Undo and Melt buttons.
    const port = side * step * (1.75 + order * 0.12);
    const portY = portrait ? -rim - 14 - order * 4 : -distance + step * 0.45;
    const returnY = portrait && !l.sideTools ? rim - tube * 0.12 : rim + tube * 0.8;
    const path = [point(x, y)];
    if (far) path.push(point(x, returnY), point(lane, returnY));
    else path.push(point(lane, y));
    path.push(point(lane, bend), point(port, bend), point(port, portY));
    drawGlassPipe(ctx, path, tube, c.color, Math.min(1, c.chargeProgress * 2), false, t, false);
  }
  // The four outlets take their colors in loading order. Keep them separate
  // from the two adjacent gates with a common wooden inlet in landscape.
  if (staticOnly && !portrait && split) {
    box(ctx, -size / 4, start - 2, size / 2, width * 0.48, 4, honey, bark, 1.4);
  }
  for (const [i, c] of s.cannons.entries()) {
    if (!staticOnly && !c) continue;
    const x = (i - 1.5) * step;
    const inlet = portrait ? x : (i - 1.5) * size * (split ? 0.136 : 0.166);
    const offset = (end - start) * 0.31;
    const path = [[inlet, start], [inlet, start + offset], [x, end - offset], [x, end]] as const;
    ctx.globalAlpha = !staticOnly && c?.state === 'waiting' ? 0.5 : 1;
    drawGlassPipe(ctx, path, width, c?.color ?? THEME_COLORS[i], staticOnly ? 0 : c!.chargeProgress, false, t, false);
  }
  ctx.restore();
  if (staticOnly) return;
  for (const [i, c] of s.cannons.entries()) {
    if (c?.chargeProgress !== 1) continue;
    const waiting = c.state === 'waiting';
    const turn = waiting && s.exposedColorCounts[c.color] > 0;
    const p = slots[i];
    const mid = (start + end) / 2;
    const x = portrait ? p.x - step * 0.06 : board.x - mid;
    const y = portrait ? l.boardRect.y - 8 : p.y;
    const u = Math.min(step * 0.0116, portrait ? 0.57 : Math.abs(end - start) / 55, 1.19);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(portrait ? 0 : 0.08);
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
  const frame = (l.boardRect.w - size) / 2, cell = size / s.cols;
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
  const rail = b.axisLock ? (b.hasKey ? b.cells.at(-1) : top) : undefined;
  for (const c of b.cells) {
    const { dr, dc } = c;
    const x = pos.x + dc * cell, y = pos.y + dr * cell;
    drawCrystalTile(ctx, x, y, cell, b.color, {
      connectLeft: has(dr, dc - 1), connectRight: has(dr, dc + 1),
      connectTop: has(dr - 1, dc), connectBottom: has(dr + 1, dc),
    });
    if (b.iceCount) drawIceOverlay(ctx, x, y, cell, b.iceCount);
  }
  if (b.hasKey) drawKeyBadge(ctx, pos.x + (top.dc + 0.78) * cell, pos.y + (top.dr + 0.22) * cell, cell * 0.22);
  if (rail) {
    drawAxisLock(ctx, pos.x + (rail.dc + 0.5) * cell, pos.y + (rail.dr + 0.5) * cell, cell, b.axisLock === 'vertical');
  }
  // Straddle a shared seam so both rows of berries stay visible. Leave
  // marked cells alone and keep clear of bottom-right frost counters.
  const free = b.cells.filter(c => c !== rail && !(b.hasKey && c === top));
  const across = free.find(c => free.some(p => p.dr === c.dr && p.dc === c.dc + 1));
  const down = !across && !b.iceCount && free.find(c => free.some(p => p.dc === c.dc && p.dr === c.dr + 1));
  const anchor = across || down || free[0] || top;
  const cx = pos.x + (anchor.dc + (across ? 1 : 0.5)) * cell;
  const rowOffset = across ? (b.iceCount ? 0.32 : 0.5) : (down ? 1 : 0.23);
  const cy = pos.y + (anchor.dr + rowOffset) * cell;
  drawBlockAmmoPill(ctx, cx, cy, cell, b.ammo);
}

function outline(ctx: Ctx, b: BoardBlock, pos: Point, cell: number, tint: string, pulse: number) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  tracePolyomino(ctx, b.cells, cell);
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

function cannonScale(l: Layout) {
  return l.portrait ? l.dockRect.h / 98 : l.step / 80;
}

function nextStrip(ctx: Ctx, { x, y, w, h }: Rect, queue: State['spawnQueue']) {
  const cy = y + h / 2, pad = h * 0.11;
  const titleW = w * 0.2, countW = w * 0.17;
  box(ctx, x, y + 2, w, h - 3, h / 2, caramel, bark);
  box(ctx, x, y + 1, w, h - 4, h / 2, gradient(ctx, y, h, white, cream), border);
  box(ctx, x + pad, y + pad, titleW - pad, h - pad * 2 - 1, h / 2,
    gradient(ctx, y, h, '#FFEE93', '#FFB231'), '#DF8D30');
  label(ctx, 'NEXT', x + (titleW + pad) / 2, cy, h * 0.44, ink, titleW - pad * 3);
  if (!queue.length) {
    label(ctx, 'ALL ON BOARD', x + (w + titleW) / 2, cy, h * 0.42, inkSoft, w - titleW - pad * 4);
    return;
  }
  const n = Math.min(queue.length, 3);
  const stride = (w - titleW - countW) / 3;
  for (let i = 0; i < n; i++) {
    const b = queue[i], left = x + titleW + (i + (3 - n) / 2) * stride;
    if (i) box(ctx, left, y + h * 0.24, 1.4, h * 0.46, 1, '#E7BF8C');
    drawPolyominoPreview(ctx, left + pad, y + 1, stride - pad * 2, h - 3, b.color, b.cells,
      { hasKey: b.hasKey, iceCount: b.iceCount, axisLock: b.axisLock, showCount: true });
  }
  const remaining = queue.length > n ? '+' + (queue.length - n) : String(n);
  box(ctx, x + w - countW, y + pad, countW - pad, h - pad * 2 - 1, h / 2, inkSoft, bark);
  label(ctx, remaining, x + w - (countW + pad) / 2, cy, h * 0.45, white, countW - pad * 3, ink);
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

function chipLayout(l: Layout, s: State) {
  const exposed = THEME_COLORS.filter(c => s.exposedColorCounts[c]);
  const { chip, portrait, hero, stageRect } = l;
  const inset = l.sideTools ? stageRect.x / 2 : chip * 1.39;
  // Bounds include the full front-facing outline and the pulsing danger rim.
  const w = chip * 2.34, h = chip * 1.34;
  return exposed.map((color, i) => {
    const x = portrait ? (i % 2 ? l.w - inset : inset) : hero.x + (i - (exposed.length - 1) / 2) * 2.49 * chip;
    const y = stageRect.y + stageRect.h - (portrait ? chip * (0.85 + 1.44 * Math.floor(i / 2)) : l.stageFooter / 2);
    return { color, x: x - w / 2, y: y - h / 2, w, h };
  });
}

function colorChips(ctx: Ctx, l: Layout, s: State, danger: number) {
  for (const { color: c, x, y, w, h } of chipLayout(l, s)) {
    const p = palette[c];
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(l.chip / 40, l.chip / 40);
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

type Drain = Extract<SimEvent, { type: 'sand_drain' }>;
export function isSuperMerge(s: State, drain: Drain) {
  return drain.merged === true && (s.cannons[drain.slotIndex]?.ammo ?? 0) >= 32;
}
type Spawn = Extract<SimEvent, { type: 'block_spawned' }>;
type SpawnAnim = { event: Spawn; elapsed: number | null };
type SlideSample = Position & { tMs: number; phase: 'slide' | 'suction' };
interface SlideAnim {
  block: BoardBlock;
  waypoints: Position[];
  slideSec: number;
  drain?: Drain;
  elapsed: number;
  samples: SlideSample[];
  completed: boolean;
}

function slidePose(a: SlideAnim) {
  const { elapsed, slideSec, waypoints, drain } = a;
  const progress = slideSec ? Math.min(1, elapsed / slideSec) : 1;
  const suction = drain ? Math.max(0, Math.min(1, (elapsed - slideSec) / drain.suctionSec)) : 0;
  // Ease distance, then interpolate just one BFS edge. A missed frame may
  // span several corners, but the ribbon still visits every intervening cell.
  const distance = (progress - Math.sin(tau * progress) * 0.28 / tau) * (waypoints.length - 1);
  const i = Math.min(Math.floor(distance), waypoints.length - 1);
  const from = waypoints[i], to = waypoints[i + 1] ?? from;
  const pull = 0.42 * suction * suction;
  const phase: SlideSample['phase'] = progress < 1 || !drain ? 'slide' : 'suction';
  return {
    r: from.r + (to.r - from.r) * (distance - i) + pull * (drain?.exitVector.dr ?? 0),
    c: from.c + (to.c - from.c) * (distance - i) + pull * (drain?.exitVector.dc ?? 0),
    horizontal: from.c !== to.c || (from === to && !!drain?.exitVector.dc),
    progress, suction, phase, i,
  };
}

// Adjacent BFS anchors cover the whole swept area of each orthogonal edge.
// Keep the last anchor occupied through suction, including a zero-step drag.
function crossesLanding(a: SlideAnim, spawn: Spawn) {
  const { i } = slidePose(a);
  for (let j = i; j < a.waypoints.length; j++) {
    const { r, c } = a.waypoints[j];
    if (a.block.cells.some(p => spawn.cells.some(q =>
      r + p.dr === spawn.r + q.dr && c + p.dc === spawn.c + q.dc))) return true;
  }
  return false;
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
  private waitColor?: ThemeColorKey;
  private frost?: { id: string; time: number };
  justCompletedAll = false;
  private readonly stage = new VoxelStage3D();
  private readonly sculptureThumb = document.createElement('canvas');
  private capturePending = true;
  private saveFeedback?: { label: 'Saved!' | 'Screenshot!'; until: number };
  private readonly vfx = new VfxPool();
  private readonly slides = new Map<string, SlideAnim>();
  private readonly spawns = new Map<string, SpawnAnim>();
  private lastSlide?: SlideAnim;
  private totalAnimatedDrains = 0;
  private scoreBadge?: { time: number; points: number };
  private readonly barrels = Array.from({ length: 4 }, () => ({ angle: 0, kick: 0, mergePulse: 0, firedAt: -Infinity }));
  private pulsePhase = 0;
  shakePx = 0;
  private l!: Layout;
  private time = 0;
  private dpr = 1;
  private buttons: Control[] = [];
  drag?: DragView;
  pressed = '';
  selectedChapter = 0;
  get selecting() { return this.selectedChapter !== 0; }
  rulesOpen = false;
  records: Records = {};

  constructor(private canvas: HTMLCanvasElement, private state: State, private readonly tutorial: TutorialView) {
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
    // Active slides use grid coordinates, so a resize need not interrupt a pour.
    this.boardKey = '';
    this.cacheScene();
    this.vfx.clear();
    this.stage.reset(this.state, this.l.portrait && !this.l.sideTools);
  }

  private cacheScene() {
    const bg = this.staticCache.getContext('2d', { alpha: false, willReadFrequently: true })!;
    for (const c of [this.ctx, bg]) {
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.lineCap = c.lineJoin = 'round';
    }
    backdrop(bg, this.l);
    const { board, h, shelf, toolD, portrait } = this.l;
    const dw = toolD * 4.44;
    if (!this.l.sideTools) woodTray(bg, board.x - dw / 2, h - shelf * 0.59, dw, shelf * 1.1, shelf * 0.29, 4);
    const { slots, step } = this.l;
    const tray = railBounds(this.l);
    woodTray(bg, tray.x, tray.y, tray.w, tray.h, step * 0.27, portrait ? 4 : step * 0.095);
    boardBase(bg, this.l, this.state);
    conduits(bg, this.l, this.state, 0, true);
    for (const p of slots) socket(bg, p, portrait ? Math.min(step, tray.h * 1.63) : step);
    this.cachedLevel = this.state.level;
  }

  reset(s: State) {
    this.state = s;
    this.slides.clear();
    this.spawns.clear();
    this.lastSlide = undefined;
    this.shakePx = this.pulsePhase = 0;
    if (this.cachedLevel !== s.level) this.cacheScene();
    this.scoreBadge = this.frost = undefined;
    this.waitStart = -Infinity;
    this.skipReveal();
    this.boardKey = '';
    this.justCompletedAll = false;
    this.saveFeedback = undefined;
    // Undo may restore a half-cleared toy. Keep its original portrait.
    this.capturePending = s.remainingVoxels === s.totalVoxels;
    this.vfx.clear();
    this.drag = undefined;
    this.pressed = '';
    this.selectedChapter = 0;
    this.rulesOpen = false;
    this.stage.reset(s, this.l.portrait && !this.l.sideTools);
    this.barrels.forEach((v, i) => {
      v.kick = v.mergePulse = 0;
      v.firedAt = -Infinity;
      v.angle = this.aim(i, this.l.hero);
    });
  }

  private captureSculpture() {
    const { stageRect: r, stageFooter } = this.l;
    const thumb = this.sculptureThumb;
    thumb.width = thumb.height = 224;
    // Match the main canvas. Drawing an accelerated thumbnail can move
    // subsequent 2D frames onto SwiftShader, even after the card closes.
    const ctx = thumb.getContext('2d', { willReadFrequently: true })!;
    const webgl = this.stage.isWebGLActive();
    const source = webgl ? this.stage.canvas : this.canvas;
    const scale = webgl ? source.width / r.w : this.dpr;
    // The camera frames the intact toy above the landscape chip footer.
    const side = Math.min(r.w, r.h - stageFooter);
    const x = (webgl ? 0 : r.x) + (r.w - side) / 2;
    const y = (webgl ? 0 : r.y) + (r.h - stageFooter - side) / 2;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, x * scale, y * scale, side * scale, side * scale, 0, 0, thumb.width, thumb.height);
    this.capturePending = false;
  }

  saveCard() {
    const s = this.state;
    if (s.status !== 'won') return;
    this.saveFeedback = { label: 'Screenshot!', until: this.time + 1.8 };
    if (canDownloadCard() !== 'allowed') return;
    try {
      const image = document.createElement('canvas');
      image.width = image.height = 720;
      const ctx = image.getContext('2d', { willReadFrequently: true })!;
      ctx.fillStyle = maple;
      ctx.fillRect(0, 0, 720, 720);
      ctx.translate(360, 0);
      const size = 372;
      ctx.scale(image.width / size, image.height / size);
      const text = victoryText(s, this.records, this.justCompletedAll);
      victorySummary(ctx, s, this.records, this.sculptureThumb, text, size, size);
      // Keep the download in the tap handler. Under continuous rendering,
      // toBlob's idle callback can arrive seconds later, after Next or Replay.
      const png = image.toDataURL('image/png').split(',')[1];
      if (!png) return;
      const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const link = document.createElement('a');
      link.download = 'juicy-critter-jam-lv' + s.level + '.png';
      link.href = url;
      link.click();
      this.saveFeedback = { label: 'Saved!', until: this.time + 1.4 };
    } catch { /* Keep the screenshot hint when the host rejects the download. */ }
  }

  enabled(id: string) { return enabled(this.state, id); }
  skipReveal() { this.winRevealTimer = REVEAL_SEC; }
  pulseHint() { this.hintStart = this.time; }
  waitForSlot(color: ThemeColorKey) {
    this.waitColor = color;
    this.waitStart = this.time;
  }

  knock(b: BoardBlock) {
    this.frost = { id: b.id, time: this.time };
    const p = blockCenter(b, this.blockPosition(b), this.cell);
    const x = Math.max(95, Math.min(this.l.w - 95, p.x));
    this.vfx.emitPopup(x, Math.max(this.l.hud + 76, p.y - this.cell * 0.3), 'FROZEN ' + b.iceCount, 'blue');
  }

  canSwipeBelow(y: number) {
    const { portrait, h, nextRect } = this.l;
    return portrait && y >= Math.min(h / 2, nextRect.y);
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
    const a = this.slides.get(b.id);
    const p = this.corner(this.drag?.id === b.id ? this.drag : a ? slidePose(a) : b);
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

  isBlockInteractable(blockId: string): boolean {
    const spawn = this.spawns.get(blockId);
    return !spawn || (spawn.elapsed ?? 0) > 0;
  }

  blockAt(x: number, y: number) {
    if (this.rulesOpen || this.selecting || this.state.status !== 'playing') return;
    return this.state.blocks.find(b => {
      if (!this.isBlockInteractable(b.id)) return false;
      const p = this.blockPosition(b);
      return b.cells.some(({ dr, dc }) => Math.abs((x - p.x) / this.cell - dc - 0.5) <= 0.5
        && Math.abs((y - p.y) / this.cell - dr - 0.5) <= 0.5);
    });
  }

  getLayoutMetrics() {
    const { w, h, portrait, hudRect, stageRect, nextRect, dockRect, boardRect, toolsRect } = this.l;
    const regions = { hudRect, stageRect, nextRect, dockRect, boardRect, toolsRect };
    function collisions(items: [string, Rect][]) {
      const pairs: string[][] = [];
      items.forEach(([name, a], i) => {
        for (const [other, b] of items.slice(i + 1)) {
          if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6
            && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6) pairs.push([name, other]);
        }
      });
      return pairs;
    }
    const detail: [string, Rect][] = this.buttons.map(({ id, x, y, w, h }) => [id, { x: x - w / 2, y: y - h / 2, w, h }]);
    const chipRects = chipLayout(this.l, this.state);
    const playing = !this.rulesOpen && !this.selecting && this.state.status === 'playing';
    const { tagRect, progressRect } = hudDetails(this.l, this.state, playing ? this.buttons :
      controls(this.l, { ...this.state, status: 'playing' }, 0));
    // Children deliberately sit inside HUD/stage. Check them against sibling
    // controls and NEXT, separately from the non-overlapping main regions.
    if (playing) {
      if (tagRect) detail.push(['levelTag', tagRect]);
      detail.push(['progress', progressRect], ['next', nextRect]);
      for (const chip of chipRects) detail.push(['chip:' + chip.color, chip]);
    }
    const buttonOverlaps = collisions(detail);
    return {
      viewportW: w, viewportH: h, portrait, ...structuredClone(regions), tagRect, progressRect, chipRects,
      boardWidthRatio: boardRect.w / w, stageHeightRatio: stageRect.h / h, boardHeightRatio: boardRect.h / h,
      overlapCount: collisions(Object.entries(regions)).length + buttonOverlaps.length, buttonOverlaps,
    };
  }

  get sliding() { return this.slides.size > 0; }

  getSlideAnimTelemetry() {
    const a = this.lastSlide;
    return {
      last: a ? {
        blockId: a.block.id, color: a.block.color, waypoints: a.waypoints.map(p => ({ ...p })),
        waypointCount: a.waypoints.length, durationMs: Math.round(a.slideSec * 1000),
        suctionMs: Math.round((a.drain?.suctionSec ?? 0) * 1000), frameSampleCount: a.samples.length,
        samplePositions: a.samples.map(p => ({ ...p })), completed: a.completed,
      } : null,
      active: Array.from(this.slides, ([blockId, a]) => {
        const { phase, progress, suction, r, c } = slidePose(a);
        return { blockId, phase, progress: phase === 'slide' ? progress : suction, r, c };
      }),
      spawns: Array.from(this.spawns, ([blockId, { elapsed }]) => ({
        blockId, waiting: elapsed === null, progress: (elapsed ?? 0) / SPAWN_SEC, durationMs: SPAWN_SEC * 1000,
      })),
      mergePulse: this.barrels.map(b => b.mergePulse),
      totalAnimatedDrains: this.totalAnimatedDrains,
    };
  }

  getControls(): InteractiveTarget[] {
    return this.buttons.map(({ id, label, x, y, radius }) => ({ id, label, x, y, radius }));
  }

  controlAt(x: number, y: number) {
    return this.buttons.find(b => b.round
      ? Math.hypot(x - b.x, y - b.y) <= b.radius
      : Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2);
  }

  outsideRules(x: number, y: number) {
    const { width, height, k } = ruleLayout(this.l);
    return Math.abs(x - this.l.modal.x) > width * k / 2 || Math.abs(y - this.l.modal.y) > height * k / 2;
  }

  outsideModal(x: number, y: number) {
    const panel = selectorLayout(this.l);
    return x < panel.x || y < panel.y || x > panel.x + panel.width * panel.k || y > panel.y + panel.height * panel.k;
  }

  private aim(i: number, target: Point) {
    const slot = this.l.slots[i];
    return Math.atan2(target.y - slot.y, target.x - slot.x);
  }

  private effect(ev: SimEvent, previous: State) {
    const { slots, hero, stageW, stageH } = this.l;
    const s = this.state;
    switch (ev.type) {
      case 'block_spawned':
        this.spawns.set(ev.blockId, { event: ev, elapsed: null });
        break;
      case 'block_moved':
      case 'sand_drain': {
        const block = previous.blocks.find(b => b.id === ev.blockId)!;
        const drain = ev.type === 'sand_drain' ? ev : undefined;
        this.slides.delete(block.id);
        this.spawns.delete(block.id);
        if (drain) {
          this.waitStart = -Infinity;
          this.barrels[drain.slotIndex].mergePulse = drain.merged ? 1 : 0;
          if (drain.merged) {
            const slot = slots[drain.slotIndex];
            if (isSuperMerge(s, drain)) this.shakePx = 3.5;
            this.vfx.emitCannonMerge(slot.x, slot.y, drain.color, drain.ammo, mergeLabel(this.l, slot));
          }
        }
        if (!drain && !ev.slideSec) break;
        const anim: SlideAnim = {
          block, drain, waypoints: ev.path, slideSec: ev.slideSec, elapsed: 0, samples: [], completed: false,
        };
        this.slides.set(block.id, anim);
        if (drain) this.totalAnimatedDrains++;
        this.lastSlide = anim;
        break;
      }
      case 'cannon_fire': {
        const target = this.stage.projectVoxelToScreen(ev.gx, ev.gy, ev.gz, this.stageRect);
        const slot = slots[ev.slotIndex], barrel = this.barrels[ev.slotIndex];
        // Count actual shots across adjacent frames, excluding loaded but idle cannons.
        barrel.firedAt = ev.elapsedSec;
        if (this.barrels.some(b => b !== barrel && ev.elapsedSec - b.firedAt < s.fireInterval * 1.5)) {
          this.shakePx = Math.max(this.shakePx, s.levelTag === 'boss' ? 2.6 : 1.8);
        }
        barrel.kick = 1;
        barrel.angle = this.aim(ev.slotIndex, target);
        // The critter spout retracts by six local units on impact.
        const length = (40 - 6 * barrel.kick) * cannonScale(this.l);
        this.vfx.emitBeam(slot.x + length * Math.cos(barrel.angle), slot.y + length * Math.sin(barrel.angle),
          target.x, target.y, ev.color);
        break;
      }
      case 'voxel_shatter': {
        if (s.levelTag === 'boss') this.shakePx = Math.max(this.shakePx, 1.6);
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
        if (s.levelTag === 'boss') this.shakePx = 3.5;
        this.winRevealTimer = 0;
        this.vfx.emitVictoryBurst(hero.x, hero.y, stageW, stageH);
        break;
    }
  }

  private drawTurnHint() {
    const { ctx, l, time } = this;
    const scale = Math.min(l.stageW / 300, l.stageH / 350, 1.3);
    ctx.save();
    ctx.translate(l.hero.x, l.hud + l.stageH - l.stageFooter - scale * (31 + 3 * Math.sin(time * 5)));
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
    const { l, state: s, cell, ctx } = this;
    const breathing = this.tutorial.target?.blockId;
    const x = Math.round((l.board.x - l.size * 0.61) * this.dpr) / this.dpr;
    const y = Math.round((l.board.y - l.size * 0.61) * this.dpr) / this.dpr;
    const idle = s.blocks.filter(b => b.id !== breathing && b.id !== this.drag?.id && b.id !== this.frost?.id
      && !this.slides.has(b.id) && !this.spawns.has(b.id));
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
      if (idle.includes(b) || this.slides.has(b.id) || b.id === this.drag?.id) continue;
      const anim = this.spawns.get(b.id);
      if (b.id === breathing) {
        const pos = this.blockPosition(b), center = blockCenter(b, pos, cell);
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.scale(this.breathScale, this.breathScale);
        ctx.translate(-center.x, -center.y);
        piece(ctx, b, pos, cell);
        ctx.restore();
      } else if (!anim) piece(ctx, b, this.blockPosition(b), cell);
      else if (anim.elapsed !== null && anim.elapsed > 0) this.drawSpawn(b, anim.elapsed / SPAWN_SEC);
    }
  }

  private drawSpawn(b: BoardBlock, t: number) {
    const { ctx, cell } = this;
    const pos = this.corner(b), center = blockCenter(b, pos, cell);
    const back = 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
    const scale = 0.58 + 0.42 * back;
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.3 + t * 3);
    // Clip to the actual footprint so the spring cannot sweep across a
    // neighbor tucked into the notch of a U or an L.
    ctx.beginPath();
    for (const { dr, dc } of b.cells) ctx.rect(pos.x + dc * cell, pos.y + dr * cell, cell, cell);
    ctx.clip();
    ctx.translate(center.x, center.y - (1 - back) * cell * 0.26);
    ctx.scale(scale, scale);
    ctx.translate(-center.x, -center.y);
    piece(ctx, b, pos, cell);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    ctx.shadowColor = '#FFA917';
    ctx.shadowBlur = cell * 0.22;
    outline(ctx, b, pos, cell, '#FFFA99', 1 - t);
    ctx.restore();
  }

  private drawSlide(a: SlideAnim) {
    const { ctx, cell } = this;
    const { block, elapsed, samples } = a;
    const { r, c, progress, suction, horizontal, phase, i } = slidePose(a);
    const tMs = elapsed * 1000;
    if (samples.at(-1)?.tMs !== tMs) samples.push({ tMs, r, c, phase });
    const pos = this.corner({ r, c });
    const center = blockCenter(block, pos, cell);
    const p = palette[block.color];
    ctx.save();
    if (a.waypoints.length > 1) {
      ctx.globalAlpha = 1 - suction;
      ctx.beginPath();
      for (let j = 0; j <= i; j++) {
        const q = blockCenter(block, this.corner(a.waypoints[j]), cell);
        ctx.lineTo(q.x, q.y);
      }
      ctx.lineTo(center.x, center.y);
      ctx.shadowColor = p.main;
      ctx.shadowBlur = cell * 0.22;
      stroke(ctx, p.main + '59', cell * 0.23);
      ctx.shadowBlur = 0;
      ctx.setLineDash([cell * 0.09, cell * 0.18]);
      stroke(ctx, p.main, cell * 0.11);
      stroke(ctx, '#FFFCDF', cell * 0.05);
      ctx.setLineDash([]);
    }
    const stretch = 0.07 * Math.sin(progress * Math.PI);
    const along = (1 + stretch) * (1 - suction * 0.94);
    const across = (1 - stretch * 0.55) * (1 - suction * 0.62);
    // Collapse toward the leading cells of a long piece, so its front edge
    // stays at the mouth as the last row or column is swallowed.
    if (suction && a.drain) {
      const { dr, dc } = a.drain.exitVector;
      if (dr) center.y = pos.y + cell * (0.5 + dr * Math.max(...block.cells.map(p => p.dr * dr)));
      if (dc) center.x = pos.x + cell * (0.5 + dc * Math.max(...block.cells.map(p => p.dc * dc)));
    }
    ctx.globalAlpha = 1 - suction * suction;
    ctx.translate(center.x, center.y);
    ctx.scale(horizontal ? along : across, horizontal ? across : along);
    ctx.translate(-center.x, -center.y);
    piece(ctx, block, pos, cell);
    ctx.restore();
  }

  private drawBoard() {
    const { ctx, state: s, l, drag, cell, time } = this;
    const age = time - this.hintStart;
    const pulse = Math.cos(age * 5.2) * 0.5 + 0.5;
    const melt = this.pressed === 'tool:melt' ? meltTarget(s) : null;
    const hint = drag || melt ? undefined : s.hintMove;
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
    for (const a of this.slides.values()) {
      if (a.block.id !== selected?.id) this.drawSlide(a);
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

  private get breathScale() { return 1 + 0.045 * Math.sin(this.pulsePhase); }

  // Share focus geometry between the animation and debug snapshot.
  private tutorialFocus() {
    const { tutorial, l, cell, state: s } = this;
    const { age, step } = tutorial;
    if (!step && (!tutorial.mechanicToast || age + 1e-9 >= MECHANIC_FLASH_SEC)) return;
    if (step <= 2) {
      const hint = tutorial.target;
      const block = s.blocks.find(b => b.id === (hint?.blockId ?? tutorial.mechanicBlockId));
      if (!block) return;
      const gate = s.gates.find(g => g.id === (hint?.gateId ?? tutorial.mechanicGateId));
      const pos = this.blockPosition(block);
      const targetRect = blockRect(block, pos, cell);
      const secondary = gate && gateRect(l, s, gate);
      const radius = cell * 0.21;
      if (!step || !gate) return { kind: 'mechanic' as const, targetRect, radius, secondary, block, pos, hand: null };
      const from = blockCenter(block, pos, cell);
      const to = gatePosition(l, s, gate);
      const axis = gate.side === 'top' || gate.side === 'bottom' ? 'x' : 'y';
      to[axis] = Math.max(to[axis] - cell, Math.min(to[axis] + cell, from[axis]));
      const cycle = age % 1.85;
      const tap = Math.min(1, cycle / 0.5);
      const t = Math.max(0, Math.min(1, (cycle - 0.35) / 1.12));
      const slide = t * t * (3 - 2 * t);
      const hand = this.drag ? null : point(
        from.x + (to.x - from.x) * slide - cell * 0.16 * Math.sin(Math.PI * slide),
        from.y + (to.y - from.y + cell * 0.14) * slide - cell * 0.11 * Math.cos(tap * tau) * (1 - slide));
      return { kind: 'load' as const, targetRect, radius, secondary, gate, block, pos, from, to, hand, tap, cycle };
    }

    const height = l.stageH - l.stageFooter;
    const toy = centeredRect(l.hero, Math.min(l.stageW * 0.9, height * 0.94), height * 0.94);
    const radius = toy.w * 0.32;
    // The fingertip travels 60 units either way and the glove extends
    // another 50 to the right. Leave the exposed-color counters clear.
    const room = l.portrait ? (l.w / 2 - l.chip * 2.6) / 110 : 2.25;
    const scale = Math.min(height / 350, l.stageW / 330, room);
    const cy = l.hud + height * 0.81;
    const u = Math.sin(age * 3.2);
    const hand = point(l.hero.x + u * 60 * scale, cy + scale * (9 - 14 * u * u));
    return { kind: 'rotate' as const, targetRect: toy, radius, scale, cy, hand };
  }

  getTutorialVisuals() {
    const focus = this.tutorialFocus();
    const pulsePhase = this.pulsePhase;
    // Both pulse rings share the same gold rim opacity.
    const pulseAlpha = focus ? 0.62 + 0.38 * (0.5 - 0.5 * Math.cos(pulsePhase)) : 0;
    return {
      spotlightActive: !!focus && focus.kind !== 'mechanic', mechanicFlashActive: focus?.kind === 'mechanic',
      pulsePhase, pulseAlpha, handX: focus?.hand?.x ?? null, handY: focus?.hand?.y ?? null,
      targetRect: focus?.targetRect ?? null,
      targetScale: focus?.kind === 'load' && this.drag?.id !== focus.block.id && !this.slides.has(focus.block.id)
        ? this.breathScale : 1,
    };
  }

  private drawFocus() {
    const focus = this.tutorialFocus();
    if (!focus) return;
    const { ctx, l, cell, state: s, pulsePhase } = this;
    const { hero } = l;
    const { targetRect: rect, radius } = focus;
    const { age } = this.tutorial;
    const wave = 0.5 - 0.5 * Math.cos(pulsePhase);
    const ring = (r: Rect, rad: number) => drawSpotlightPulseRing(ctx, r.x, r.y, r.w, r.h, rad, pulsePhase);
    if (focus.kind === 'mechanic') {
      drawPolyominoPulseRing(ctx, focus.pos.x, focus.pos.y, focus.block.cells, cell, pulsePhase);
      if (focus.secondary) ring(focus.secondary, cell * 0.18);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, l.hud, l.w, l.h - l.hud);
    ctx.clip();
    ctx.shadowColor = '#FFAB09';
    ctx.shadowBlur = 6 + 13 * wave;
    if (focus.kind === 'load') {
      const { gate, from, to, tap, hand, cycle, block, pos } = focus;
      // Keep the entire playfield sunlit. Trace the zigzag itself so the
      // glowing edge never picks out a neighbouring fruit.
      if (block.cells.every(c => c.dr === 0)) ring(rect, radius);
      else drawPolyominoPulseRing(ctx, pos.x, pos.y, block.cells, cell, pulsePhase);
      mouth(ctx, l, s, gate, 0.65 + wave * 1.5);
      if (hand) {
        guideArrow(ctx, point(from.x, from.y - cell * 0.18), to, cell, age * 1.8);
        if (tap < 1) {
          ctx.globalAlpha = 1 - tap;
          circle(ctx, from.x, from.y, cell * (0.13 + tap * 0.55), '#FFF6A650', white, 4);
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = Math.min(1, (1.85 - cycle) * 4.5);
        pointer(ctx, hand.x, hand.y, Math.min(1.42, cell / 42) * (1 - 0.2 * Math.sin(tap * Math.PI)));
      }
    } else {
      const { cy, scale, hand } = focus;
      swipeArc(ctx, hero.x, cy, scale * (0.94 + wave * 0.1), age);
      ctx.shadowBlur = 0;
      pointer(ctx, hand.x, hand.y, scale * (0.88 + wave * 0.08));
      if (l.portrait) {
        const margin = l.sideTools ? l.nextRect.x : (l.w - l.toolD * 4) / 2;
        const y = l.sideTools ? l.nextRect.y + l.nextRect.h / 2 : l.h - l.shelf / 2;
        ctx.globalAlpha = 0.7 + wave * 0.25;
        swipeArc(ctx, margin / 2, y, Math.min(0.5, margin / 180), age);
      }
    }
    ctx.restore();
  }

  private drawTutorial() {
    const { tutorial, ctx, l, state: s } = this;
    const { age, step, mechanicToast, celebrate } = tutorial;
    if (!step && !mechanicToast && !celebrate) return;
    const banner = bannerLayout(l, s, step === 3 || celebrate);
    if (mechanicToast || celebrate) {
      const text = mechanicToast ?? 'YOU GOT IT!';
      const w = celebrate ? 178 : Math.min(l.w - 20, 446);
      const x = banner.x, y = banner.y;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ((celebrate ? 1.4 : MECHANIC_TOAST_SEC) - age) * 4);
      box(ctx, x - w / 2, y - 17, w, 34, 17, '#FFF5CE', bark, 2);
      label(ctx, text, x, y, celebrate ? 16 : 13, ink, w - 20);
      if (celebrate) {
        for (const side of [-1, 1]) {
          star(ctx, x + side * 82, y, 13);
          sparkle(ctx, x + side * 101, y - 8, 9 + 3 * Math.sin(age * 5), '#FFA219');
        }
      }
      ctx.restore();
      return text;
    }
    const skip = this.buttons.find(b => b.id === 'ui:tutorial_skip');
    if (!skip) return;
    const [line1, line2] = [
      ['', ''],
      [tutorial.target?.color === 'red' ? 'TAP RED, THEN BLUE!' : 'TAP THE GLOWING BLOCK!', '1 CELL = 4 SHOTS'],
      ['TAP ' + (tutorial.target?.color.toUpperCase() ?? 'A FRUIT') + ' FOR', 'DUAL-CRITTER BARRAGE!'],
      ['KEEP TAPPING!', l.portrait ? 'SWIPE TO AIM' : 'SWIPE TO AIM 360°'],
    ][step];
    // Keep the cherry and the firing lanes visible between the cue and SKIP.
    const split = step === 3 && l.portrait;
    const { x, y, h } = banner;
    const bx = x - banner.w / 2;
    const w = split ? Math.min(122, banner.w * 0.39) : banner.w;
    ctx.save();
    box(ctx, bx, y - h / 2 + 3, w, h, h / 2, '#9B542B');
    box(ctx, bx, y - h / 2, w, h, h / 2, gradient(ctx, y - h / 2, h, '#FFFDF3', '#FFE1A8'), '#C7803C', 2);
    grain(ctx, bx + 12, y - h / 2 + 2, w - 24, h - 4, 5);
    const compact = w < 320;
    if (!compact) {
      const badge = Math.min(40, h - 4);
      box(ctx, bx + 5, y - badge / 2, 42, badge, badge / 2, '#FFE075', '#E59A33', 1.5);
      label(ctx, step + '/3', bx + 26, y, 13.5, ink);
    }
    const left = bx + (compact ? 10 : 52), right = split ? bx + w - 10 : skip.x - 34;
    const tx = (left + right) / 2;
    label(ctx, line1, tx, y - 8, split ? 11 : 13, ink, right - left);
    label(ctx, line2, tx, y + 8, split ? 11 : 12, inkSoft, right - left);
    const sy = y + (this.pressed === skip.id ? 2 : 0);
    ctx.shadowColor = '#FFAB09';
    ctx.shadowBlur = 8 + 4 * Math.sin(this.pulsePhase);
    box(ctx, skip.x - 28, sy - 15, 56, 30, 15, gradient(ctx, sy - 15, 30, '#EA5826', '#AD3224'), '#FFEC82', 2.5);
    ctx.shadowBlur = 0;
    label(ctx, 'SKIP', skip.x, sy, 14, white, 49, '#80221B');
    ctx.restore();
    return step + '/3 · ' + line1 + ' ' + line2 + ' · SKIP';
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
    const cy = portrait ? l.nextRect.y - 22 - 6 * t : rail.y + step * (0.03 - 0.09 * t);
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
    const x = Math.min(l.stageRect.x + l.stageW - width / 2 - 5, l.hero.x + 91 * l.toyScale + width * 0.35);
    const y = l.hero.y + l.toyScale * ((l.portrait ? 8 : 36) - 58 * age);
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
    if (this.tutorial.step || this.tutorial.mechanicToast) this.pulsePhase += dt * tau * 3.2;
    this.shakePx *= Math.exp(-16 * dt);
    if (this.shakePx < 0.02) this.shakePx = 0;
    if (this.waitColor && !railTemporarilyFull(s, this.waitColor)) this.waitStart = -Infinity;
    this.winRevealTimer = Math.min(REVEAL_SEC, this.winRevealTimer + dt);
    this.stage.update(s, dt, events, l.stageRect, l.stageFooter, this.time);
    this.vfx.update(dt);
    if (this.frost && this.time - this.frost.time > 0.24) this.frost = undefined;
    let pours = 0;
    for (const [id, a] of this.slides) {
      const { drain, slideSec } = a;
      const before = a.elapsed;
      a.elapsed += dt;
      if (drain && before < slideSec && a.elapsed >= slideSec) {
        this.pour(drain);
        pours++;
      }
      if (a.elapsed >= slideSec + (drain?.suctionSec ?? 0)) {
        a.completed = true;
        this.slides.delete(id);
      }
    }
    s.cannons.forEach((c, i) => {
      const target = c?.lastTargetVoxelId ? this.stage.projectById(c.lastTargetVoxelId, l.stageRect) : l.hero;
      const barrel = this.barrels[i];
      barrel.angle = ease(barrel.angle, this.aim(i, target), dt, 24);
      barrel.kick *= Math.exp(-dt * 19);
      barrel.mergePulse = Math.max(0, barrel.mergePulse - dt / MERGE_SEC);
    });
    for (const ev of events) {
      this.effect(ev, previous);
      if (ev.type === 'sand_drain' && !ev.slideSec) {
        this.pour(ev);
        pours++;
      }
    }
    // Dispatch particles, sound and haptics together on the first visible
    // frame. All pending work lives on the same pausable clock as the slides.
    const spawns: Spawn[] = [];
    for (const [id, anim] of this.spawns) {
      if (anim.elapsed === null) {
        if ([...this.slides.values()].some(a => crossesLanding(a, anim.event))) continue;
        // This update cleared the outgoing slide. Start the pop on the next
        // positive tick so the two animations never consume the same interval.
        anim.elapsed = 0;
        continue;
      }
      if (dt <= 0) continue;
      if (anim.elapsed === 0) {
        const b = s.blocks.find(b => b.id === id)!;
        const p = blockCenter(b, this.corner(b), this.cell);
        this.vfx.emitBlockSpawn(p.x, p.y, anim.event.color);
        spawns.push(anim.event);
      }
      anim.elapsed += dt;
      if (anim.elapsed >= SPAWN_SEC) this.spawns.delete(id);
    }
    const revealing = s.status === 'won' && this.winRevealTimer < REVEAL_SEC;
    this.buttons = controls(l, s, this.selectedChapter, revealing, this.justCompletedAll, this.rulesOpen, this.tutorial.step);
    if (this.saveFeedback && this.time < this.saveFeedback.until) {
      const save = this.buttons.find(b => b.id === 'ui:save_card');
      if (save) save.label = this.saveFeedback.label;
    }
    return { pours, spawns };
  }

  private pour(drain: Drain) {
    const gate = gatePosition(this.l, this.state, this.state.gates.find(g => g.id === drain.gateId)!);
    for (const p of drain.cells) {
      const { x, y } = this.corner(p);
      this.vfx.emitSandStream(x + this.cell / 2, y + this.cell / 2, gate.x, gate.y, drain.color, 30);
    }
  }

  render(muted: boolean, haptics: boolean) {
    const { ctx, l, state: s } = this;
    const modal = this.selecting || s.status === 'lost' || (s.status === 'won' && this.winRevealTimer >= REVEAL_SEC);
    ctx.drawImage(this.staticCache, 0, 0, l.w, l.h);
    // Only translate the action layer. The background covers the viewport
    // edges and the controls stay fixed even on the strongest impact.
    ctx.save();
    if (this.shakePx && !this.rulesOpen) {
      const angle = this.time * 93;
      ctx.translate(this.shakePx * Math.cos(angle), this.shakePx * Math.sin(angle));
    }
    const danger = this.drawScene();
    this.stage.draw(ctx, s, l.stageRect);
    if (this.capturePending && s.remainingVoxels === s.totalVoxels) this.captureSculpture();
    ctx.beginPath();
    ctx.rect(0, l.hud, l.w, l.h - l.hud);
    ctx.clip();
    this.vfx.render(ctx);
    ctx.restore();
    // The salvo travels behind the supply strip, so all previews remain
    // readable even with four beams crossing from the dock to the toy.
    nextStrip(ctx, l.nextRect, s.spawnQueue);
    const waiting = this.time - this.waitStart < SLOT_WAIT_SEC;
    const coaching = !this.rulesOpen && !modal && !waiting;
    colorChips(ctx, l, s, danger);
    if (s.needsRotate && !this.tutorial.step && !waiting) this.drawTurnHint();
    const hudButtons = this.rulesOpen || this.selecting || s.status !== 'playing' ? controls(l, { ...s, status: 'playing' }, 0) : this.buttons;
    hudBar(ctx, l, s, hudButtons, this.pressed, muted, haptics);
    if (coaching) this.drawFocus();
    this.drawScore();
    const description = this.rulesOpen ? drawRules(ctx, l, this.buttons, this.pressed)
      : this.selecting ? drawSelector(ctx, l, s, this.buttons, this.selectedChapter, this.records, this.pressed)
      : modal ? modalCard(ctx, l, s, this.buttons, this.records, this.pressed, this.justCompletedAll, this.sculptureThumb)
      : waiting ? this.drawSlotWait() : this.drawTutorial() ?? this.playLabel;
    if (this.canvas.ariaLabel !== description) this.canvas.ariaLabel = description;
  }

  private drawScene() {
    const { ctx, l, state: s } = this;
    const danger = s.cannons.filter(c => c?.state === 'waiting' && !s.exposedColorCounts[c.color]).length >= 3
      ? 0.55 + 0.45 * Math.sin(this.time * 7) : 0;
    sunlight(ctx, l, this.time);
    // A slot is reserved immediately in core. Reveal juice and the critter
    // together only as the corresponding fruit reaches its mouth.
    const cannons = s.cannons.slice();
    for (const a of this.slides.values()) {
      if (!a.drain || a.drain.merged) continue;
      const slot = a.drain.slotIndex;
      const cannon = cannons[slot];
      if (cannon?.state !== 'charging' || this.barrels[slot].mergePulse) continue;
      const fill = (a.elapsed - a.slideSec) / ((cannon.chargeDuration ?? 0.32) - a.slideSec);
      cannons[slot] = fill < 0 ? null : { ...cannon, chargeProgress: Math.min(1, fill) };
    }
    conduits(ctx, l, { ...s, cannons }, this.time);
    this.drawBoard();
    const crowded = s.cannons.filter(Boolean).length >= 3;
    l.slots.forEach((p, i) => {
      const cannon = cannons[i];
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
      const { angle, kick, mergePulse } = this.barrels[i];
      const pop = cannon.state === 'charging' ? 1 - 0.72 * Math.max(0, 1 - cannon.chargeProgress * 2) ** 3 : 1;
      drawAlchemyCannon(ctx, p.x, p.y, cannonScale(l) * pop, angle, cannon.color, {
        chargeProgress: cannon.chargeProgress, recoil: kick, ammo: cannon.ammo,
        state: cannon.state, crowded, pulseTime: this.time, mergePulse,
      });
    });
    return danger;
  }
}
