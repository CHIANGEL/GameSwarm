import { LEVELS } from '../core/levels';
import { hasCell, sameCell } from '../core/solver';
import type { CellPos, CoreState, HarvestPreview, SimEvent } from '../core/types';
import {
  CORAL_CONFLICT, CREAM, GOLD_BRIGHT, INK, WOOD_DARK, WOOD_LIGHT,
  drawExcludeMark, drawHarvestBasket, drawOutlinedText, drawPicketFence, drawPiglet,
  drawPinwheel, drawRegionTile, drawStar, drawVictoryMedal, drawWheatGrain,
  drawWoodCircleButton, drawWoodPlaque, drawWoodTableBackground, drawWoodenFrame,
} from './sprites';

export type Modal = 'none' | 'levels' | 'win' | 'rules';
export type Progress = Record<string, { stars: number; score: number }>;
export interface View {
  modal: Modal;
  progress: Progress;
  dailyStreak: number;
  today: string;
  muted: boolean;
  haptics: boolean;
  onboardingActive: boolean;
  onboardingSkipped: boolean;
  lv6TipDismissed: boolean;
  pressed?: string;
  preview: HarvestPreview | null;
  previewKind: 'guide' | 'hover' | 'hold';
}

type Ctx = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type Bounds = Point & { w: number; h: number };
export type Control = Point & { radius: number; w?: number; h?: number };
type Rects = Record<string, Control>;
const TAU = Math.PI * 2;
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(n, hi));
const easeOut = (p: number) => 1 - (1 - clamp(p)) ** 3;
const circle = (x: number, y: number, radius: number): Control => ({ x, y, radius });
const rect = (x: number, y: number, w: number, h: number) => ({ x, y, w, h, radius: Math.min(w, h) / 2 });

// The simulation already checks the entire optimal prefix, including conflicts.
// Step zero is free play, so an undo can bring back the correct lesson.
const lessons = [
  ['TIP:', 'SAVE ×2 FOR LATER', 'TO HIT 24!'],
  ['1/4', '1 PER FIELD, ROW, COL', '- TAP +8'],
  ['2/4', 'NO TOUCHING!', 'BUILD +4 BEFORE ×2'],
  ['3/4', 'NOW SPIN ×2', 'TO DOUBLE TO 24!'],
  ['4/4', 'DRAG TO MARK ×', '- TAP LAST PIG!'],
];

export function coachAction(s: CoreState, view: View) {
  if (!s.isDaily && s.status === 'playing') {
    if (s.level === 1 && view.onboardingActive) return 'skip_onboarding';
    if (s.level === 6 && !s.moves && !view.lv6TipDismissed) return 'dismiss_lv6';
  }
  return null;
}

export function onboardingState(s: CoreState, view: View) {
  const active = coachAction(s, view) === 'skip_onboarding';
  const step = active && s.tutorialFocus ? s.placementOrder.length + 1 : 0;
  const [badge, line1, line2] = lessons[step];
  const text = active ? badge + (step ? '  ' : ' ') + line1 + ' ' + line2 : '';
  return { active, step, totalSteps: lessons.length - 1, skipped: view.onboardingSkipped, text };
}

export function previewLabel(preview: HarvestPreview) {
  return preview.isPinwheel ? '×2 → ' + preview.postHarvest : '+' + preview.deltaHarvest;
}

export function hitControl(controls: Rects, x: number, y: number) {
  return Object.keys(controls).find(key => {
    const b = controls[key];
    return b.w && b.h ? Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2
      : Math.hypot(x - b.x, y - b.y) <= b.radius;
  });
}

// All geometry is in CSS pixels, including the coordinates exported for testing.
// Rectangles and circles both use center anchors.
function layout(cx: number, cy: number, w: number, h: number, coach: ReturnType<typeof coachAction>) {
  const top = cy - h / 2;
  const stacked = w < 560 || (w < 760 && h > w * 0.84);
  const margin = stacked ? clamp(w / 39, 8, 24) : Math.min(w * 0.04, 40);
  const tr = stacked ? clamp(w / 16.25, 24, 33) : clamp(Math.min(w * 0.024, h * 0.044), 24, 42);
  const ty = top + Math.max(tr + 7, Math.min(h * 0.075, tr * (coach && !stacked ? 1.58 : 2.15)));
  const stride = tr * (2 + 1 / 3);
  const rightX = cx + w / 2 - margin - tr;
  const plaqueW = Math.max(50, Math.min(tr * (stacked ? 104 / 24 : 5.25), w - margin * 2 - stride * 4));
  const controls: Rects = {
    levels: rect(cx - w / 2 + margin + plaqueW / 2, ty, plaqueW, Math.max(50, tr * 1.76)),
    help: circle(rightX - stride * 3, ty, tr),
    audio: circle(rightX - stride * 2, ty, tr),
    haptics: circle(rightX - stride, ty, tr),
    restart: circle(rightX, ty, tr),
  };

  const barLeft = controls.levels.x + plaqueW / 2 + 15;
  const barRight = controls.help.x - tr - 15;
  const fullWidth = stacked ? Math.min(500, w - margin * 2) : Math.min(tr * 20.5, barRight - barLeft);
  const mid = stacked ? cx : clamp(cx, barLeft + fullWidth / 2, barRight - fullWidth / 2);
  const bh = stacked ? Math.min(fullWidth / 8.25, h * 0.060) : Math.min(fullWidth / 11.5, tr * 1.65);
  const by = stacked ? ty + Math.max(32, tr * 1.7) + bh * 0.86 : ty;
  const barW = fullWidth - (stacked ? 0 : bh * 2.4);
  const bar = rect(mid - (fullWidth - barW) / 2, by, barW, bh);
  const wheat = circle(mid - fullWidth / 2 + bh * 0.73, by, bh * 0.73);
  const barBottom = by + bh * 0.77;
  const gold = coach === 'dismiss_lv6';
  const bannerW = Math.min(w - 20, gold ? 474 : 624);
  const bannerH = !gold && bannerW < 500 ? 66 : 50;
  const reserve = coach ? bannerH + (stacked ? 20 : 16) : 0;
  const topEdge = barBottom + (stacked ? bh * 1.1 + 14 : 10) + reserve;
  const split = w < 320;
  const radius = Math.max(26, Math.min(46, w / 13.9, h * 0.052));
  const pitch = Math.max(radius * 2 + 1, Math.min(radius * 2.4, (w - 2 * radius - 24) / (split ? 2 : 5)));
  // Reserve the same strip even with no hint, so asking for help never
  // moves a cell. Leave room for the frame shake/shadow and the dock rim.
  const badgeH = clamp(Math.min(w, h) * 0.045, 30, 36);
  const dockGap = badgeH + 24;
  const bottomArea = radius * 2 + (split ? pitch : 0) + dockGap + 17;
  const space = Math.max(12, top + h - bottomArea - topEdge);
  const side = Math.min(space, w - Math.min(26, w * 0.074));
  const spare = space - side;
  const frameY = topEdge + spare * 0.34;
  const border = side * 0.038;
  const board = { left: cx - side / 2 + border, top: frameY + border, span: side - 2 * border, border };
  const pigs = stacked ? rect(cx, (barBottom + frameY - reserve) / 2, bh * 2.45, bh * 0.95)
    : rect(mid + fullWidth / 2 - bh * 1.02, by, bh * 2.04, bh * 0.89);
  const bannerTop = stacked ? pigs.y + pigs.h / 2 : barBottom;
  const banner = rect(cx, (bannerTop + frameY) / 2, bannerW, bannerH);
  // The extra pixel on each edge absorbs fractional pointer coordinates.
  const actionW = gold ? 50 : clamp(bannerW * 0.19, 72, 90);
  const dismiss = rect(cx + (bannerW - actionW) / 2 - 8, banner.y, actionW, 50);

  const bottom = frameY + side + radius + dockGap + spare * 0.34;
  const hintBadge = { x: cx, y: (frameY + side + bottom - radius) / 2, w: Math.min(w - 16, badgeH * 5.6), h: badgeH };
  ['undo', 'pig', 'mode', 'cycle', 'autox', 'hint'].forEach((id, i) => {
    const x = cx + (split ? i % 3 - 1 : i - 2.5) * pitch;
    controls[id] = circle(x, bottom + (split && i >= 3 ? pitch : 0), radius);
  });

  const cols = w >= 600 && w > h ? 5 : 4;
  const rows = Math.ceil(LEVELS.length / cols);
  const panel = rect(cx, cy, Math.min(w * 0.94, cols * 144), Math.min(h * 0.93, rows * 100 + 176));
  const pad = Math.min(panel.w * 0.05, panel.h * 0.044);
  const head = Math.min(panel.h * 0.115, 68);
  const closeR = Math.min(24, head * 0.37);
  const y0 = cy - panel.h / 2 + pad;
  const levels: Rects = {
    close: circle(cx + panel.w / 2 - pad - closeR, y0 + head * 0.4, closeR),
    daily: rect(cx, y0 + head * 1.52, panel.w - 2 * pad, head),
  };
  const dx = (panel.w - 2 * pad) / cols;
  const dy = (panel.h - 2 * pad - head * 2.15) / rows;
  const gap = Math.min(dx, dy) * 0.1;
  for (const { id } of LEVELS) {
    const x = cx + ((id - 1) % cols + 0.5 - cols / 2) * dx;
    const y = y0 + head * 2.15 + (Math.floor((id - 1) / cols) + 0.5) * dy;
    levels['level-' + id] = rect(x, y, dx - gap, dy - gap);
  }
  const victory = rect(cx, cy, Math.min(w * 0.92, 470), Math.min(h * 0.91, 452, w * 1.12));
  const buttonY = cy + victory.h * 0.355;
  const win: Rects = {
    next: rect(cx + victory.w * 0.185, buttonY, victory.w * 0.45, victory.h * 0.15),
    replay: rect(cx - victory.w * 0.25, buttonY, victory.w * 0.32, victory.h * 0.15),
  };
  const book = rulesLayout(cx, cy, w, h);
  return { cx, cy, w, h, controls, board, bar, pigs, wheat, win, levels, panel, victory, split, pitch,
    banner, dismiss, hintBadge, book };
}
type Layout = ReturnType<typeof layout>;

function rulesLayout(cx: number, cy: number, w: number, h: number) {
  const stack = w < 720 && h > w;
  const width = Math.min(w - 22, stack ? 520 : 1090);
  const height = Math.min(h - 32, stack ? 766 : 546);
  const pad = clamp(Math.min(width, height) * 0.045, 10, 25);
  const gap = pad * 0.72;
  const head = clamp(height * 0.15, 58, 80);
  const buttonH = clamp(height * 0.115, 48, 60);
  const buttonW = Math.min(258, (width - 2 * pad - gap) / 2);
  const buttonY = cy + height / 2 - pad - buttonH / 2 - 2;
  const top = cy - height / 2 + head;
  const innerH = buttonY - buttonH / 2 - gap - top;
  const cardW = (width - 2 * pad - (stack ? 0 : 2 * gap)) / (stack ? 1 : 3);
  const cardH = (innerH - (stack ? 2 * gap : 0)) / (stack ? 3 : 1);
  const cards = [0, 1, 2].map(i => rect(cx + (stack ? 0 : (i - 1) * (cardW + gap)),
    top + cardH / 2 + (stack ? i * (cardH + gap) : 0), cardW, cardH));
  const closeR = Math.max(24, head * 0.34);
  const buttons = {
    rules_play: rect(cx + (buttonW + gap) / 2, buttonY, buttonW, buttonH),
    rules_tutorial: rect(cx - (buttonW + gap) / 2, buttonY, buttonW, buttonH),
    rules_close: circle(cx + width / 2 - pad - closeR, top - head / 2, closeR),
  };
  return { panel: rect(cx, cy, width, height), buttons, cards, stack };
}

function gradient(c: Ctx, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number,
             fill: string | CanvasGradient | null, stroke?: string, line = 1) {
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = line;
    c.stroke();
  }
}

function label(c: Ctx, text: string, x: number, y: number, size: number, maxWidth: number,
               fill = INK, strokeWidth = 0) {
  drawOutlinedText(c, text, x, y, { size, fill, strokeWidth, maxWidth });
}

function sparkle(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + r * 0.1, y - r * 0.1, x + r * 0.79, y);
  c.quadraticCurveTo(x + r * 0.1, y + r * 0.1, x, y + r);
  c.quadraticCurveTo(x - r * 0.1, y + r * 0.1, x - r * 0.79, y);
  c.quadraticCurveTo(x - r * 0.1, y - r * 0.1, x, y - r);
  c.fillStyle = '#FFFED9';
  c.fill();
}

// A few stems and wildflowers on the tabletop, outside the play area.
function sprig(c: Ctx, x: number, y: number, size: number, mirror: number) {
  c.save();
  c.translate(x, y);
  c.scale(size * mirror, size);
  c.rotate(0.2);
  for (const angle of [0.19, 0.58, 0.98]) {
    c.save();
    c.rotate(angle);
    const length = angle === 0.58 ? 75 : 62;
    c.beginPath();
    c.moveTo(-8, 15);
    c.quadraticCurveTo(-1, -14, 0, -length);
    c.strokeStyle = '#BB782D';
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = '#FFDF78';
    c.lineWidth = 2;
    c.stroke();
    drawWheatGrain(c, 0, -length, 0, 1.65, 1);
    c.restore();
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.fillStyle = '#A8BF5C';
    c.strokeStyle = '#837631';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(16, -20, 32, -7);
    c.quadraticCurveTo(12, 6, 0, 0);
    c.fill();
    c.stroke();
    c.restore();
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8);
    box(c, 0, -10, 9, 17, 6, CREAM, '#B97A42', 1.2);
  }
  box(c, 0, 0, 14, 14, 8, GOLD_BRIGHT, '#BE7224', 1.6);
  c.restore();
}

// Small inlaid buttons share the same edge and highlight on the two storybook cards.
function enamel(c: Ctx, b: Control, pressed: boolean, tint: 'green' | 'gold' | 'cream') {
  const { x, radius } = b;
  const w = b.w ?? radius * 2;
  const h = b.h ?? radius * 2;
  const y = b.y + (pressed ? 2 : 0);
  const r = Math.min(radius * 0.53, 19);
  const colors = tint === 'green' ? ['#C4EC73', '#89C341', '#69A236'] :
    tint === 'gold' ? ['#FFF8AE', '#FFD85D', '#F2AB35'] : ['#FFFCEF', '#FFF3D3', '#F1C98F'];
  box(c, x, b.y + 3, w, h, r, tint === 'green' ? '#43602A' : '#9B5B2D', INK, 1.8);
  box(c, x, y, w, h, r, gradient(c, y, h, ...colors), '#743C21', 1.45);
  box(c, x, y, w - 5, h - 5, r - 2, null, '#FFFAD994', 1.6);
}

type Card = ReturnType<typeof rect>;

// Each illustration gets the usable paper below its heading. In narrow
// portrait the captions sit beside the miniature field to keep the pig big.
function placementCard(c: Ctx, { x, y, w, h }: Card, stack: boolean) {
  const side = Math.min(w * (stack ? 0.42 : 0.78), h * (stack ? 0.89 : 0.66));
  const mx = stack ? x - w / 2 + side / 2 + w * 0.03 : x;
  const my = stack ? y : y - h * 0.13;
  const d = side / 3;
  const fields = [2, 2, 3, 2, 0, 3, 0, 0, 3];
  box(c, mx, my + d * 0.06, side * 1.07, side * 1.07, d * 0.32, '#9A4524', INK, 1.5);
  box(c, mx, my, side * 1.06, side * 1.06, d * 0.32, INK, CORAL_CONFLICT, d * 0.105);
  for (const [i, field] of fields.entries()) {
    const px = mx + (i % 3 - 1) * d, py = my + (Math.floor(i / 3) - 1) * d;
    drawRegionTile(c, px - d * 0.48, py - d * 0.48, d * 0.96, field, i, false, false, 0);
    if (i === 4) drawPiglet(c, px, py, d * 0.96, 'placed', 0);
    else if (i % 2) drawExcludeMark(c, px, py, d, 'auto', 1.75);
    else drawOutlinedText(c, '×', px, py, {
      size: d, fill: '#E24937', stroke: CREAM, strokeWidth: d * 0.12,
    });
  }
  const red = '#AC3926';
  if (stack) {
    const left = mx + side / 2 + w * 0.05;
    const width = x + w / 2 - left;
    const tx = left + width / 2;
    const size = Math.min(18.5, h * 0.18);
    label(c, '1 PER ROW,', tx, y - h * 0.27, size, width);
    label(c, 'COL, FIELD', tx, y - h * 0.09, size, width);
    label(c, 'NO TOUCHING', tx, y + h * 0.15, size, width, red);
    label(c, '(8-WAY)', tx, y + h * 0.33, size, width, red);
  } else {
    const size = Math.min(w * 0.072, h * 0.094);
    label(c, '1 PER ROW, COL, FIELD', x, y + h * 0.338, size, w);
    label(c, 'NO TOUCHING (8-WAY)', x, y + h * 0.445, size, w, red);
  }
}

// Both cards compare completed boards. The final total includes every new
// exclusion, even those earned on or after the first spin.
type OrderScores = Pick<CoreState, 'pinwheels' | 'prePinwheelHarvest' | 'worstPrePinwheelHarvest' | 'maxScore' | 'minScore'>;
function orderComparison(c: Ctx, { x, y, w, h }: Bounds, scores: OrderScores, finalHeading = 'FINAL') {
  const wheels = scores.pinwheels.length;
  const extra = (wheels - 1) * 2.85;
  const unit = w / (10.5 + extra);
  const at = (slot: number) => x - w / 2 + slot * unit;
  const heading = Math.min(18, h * 0.106);
  const headY = y - h * 0.434;
  label(c, 'BUILD', at(1.49), headY, heading, unit * 2.48, '#884322');
  label(c, 'SPIN', at(4.25 + extra / 2), headY, heading, unit * 2.4, '#884322');
  label(c, finalHeading, at(8.1 + extra), headY, heading, unit * 3.9, '#884322');

  const rowH = h * 0.245;
  const size = Math.min(rowH * 0.83, unit * 1.1);
  for (const good of [true, false]) {
    const row = y + h * (good ? -0.23 : 0.05);
    const colors = good ? ['#FFF7B5', '#FFCD53'] : ['#F8ECDC', '#E8D3B6'];
    box(c, x, row, w, rowH, rowH * 0.32, gradient(c, row, rowH, ...colors), good ? '#BD751B' : '#BD9671', 1.6);
    box(c, x, row, w - 5, rowH - 5, rowH * 0.3, null, '#FFFFFF86', 1.4);
    const wheat = good ? scores.prePinwheelHarvest : scores.worstPrePinwheelHarvest;
    label(c, String(wheat), at(1.03), row, size, unit * 1.34);
    drawWheatGrain(c, at(2.04), row, 0.42, size / 33, 1);
    for (let i = 0; i < wheels; i++) {
      const start = 2.9 + i * 2.85;
      label(c, '→', at(start), row, size * 0.7, unit * 0.65);
      drawPinwheel(c, at(start + 0.85), row, size * 1.09, 0.2, 0, false);
      label(c, '×2', at(start + 1.93), row, size * 0.82, unit * 1.1);
    }
    label(c, '=', at(5.85 + extra), row, size * 0.72, unit * 0.62);
    label(c, String(good ? scores.maxScore : scores.minScore), at(7.06 + extra), row,
      size, unit * 1.68, good ? '#395D1C' : '#875438');
    for (let i = 0; i < (good ? 3 : 1); i++) {
      drawStar(c, at(8.35 + extra + i * 0.72), row, Math.min(size * 0.37, unit * 0.33), true, good ? 0.62 : 0);
    }
  }
  const caption = Math.min(21, h * 0.126);
  label(c, 'EACH NEW × = +1 (GOLD +2)', x, y + h * 0.284, caption, w);
  label(c, 'BUILD WHEAT FIRST, DOUBLE LAST', x, y + h * 0.43, caption, w, '#395D1C');
}

function orderCard(c: Ctx, card: Card) {
  orderComparison(c, card, LEVELS[0], 'LVL 1 FINAL');
}

function controlsCard(c: Ctx, { x, y, w, h }: Card, stack: boolean) {
  const rows = [['TAP CELL', '= PLACE PIG'], ['DRAG / RIGHT-CLICK', '= MARK ×'], ['UNDO, REDO', '& 2-STEP HINT']];
  const icon = Math.min(w * 0.177, h * 0.254);
  const ix = x - w * 0.366;
  const width = w * 0.69;
  for (const [i, [line1, line2]] of rows.entries()) {
    const row = y + h * (i - 1) / 3;
    box(c, x, row, w, h * 0.295, h * 0.074, ['#FFE4CE', '#F6E2BE', '#E0F0C4'][i], '#D4AC74', 1.2);
    if (i === 2) {
      drawWoodCircleButton(c, ix - icon * 0.36, row, icon * 0.34, 'undo');
      drawWoodCircleButton(c, ix + icon * 0.36, row, icon * 0.34, 'hint');
    } else drawWoodCircleButton(c, ix, row, icon * 0.5, i === 0 ? 'pig' : 'mark');
    const tx = x + w * 0.115;
    if (stack) {
      label(c, line1 + ' ' + line2, tx, row, Math.min(h * 0.16, 16.5), width);
    } else {
      const size = Math.min(20, h * 0.098);
      label(c, line1, tx, row - h * 0.048, size, width);
      label(c, line2, tx, row + h * 0.048, size, width, '#86491F');
    }
  }
}

function pop(age: number) {
  return 1 - Math.exp(-age * 12) * Math.cos(age * 21) * 0.75;
}

interface Burst {
  event: SimEvent;
  age: number;
  grains: (CellPos & { double: boolean; extra: boolean })[];
}

export class CanvasRenderer {
  private readonly ctx: Ctx;
  private readonly screen: Ctx;
  private width = 1;
  private height = 1;
  private coachSpace: ReturnType<typeof coachAction> = null;
  private rulesFrame?: string;
  private l!: Layout;
  private time = 0;
  private winAge = 0;
  private fill = 0;
  private pulse = 0;
  private bursts: Burst[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    // Keep the vector caches and back buffer on the same raster path. Present one
    // bitmap per frame to avoid dozens of texture transfers on software adapters.
    const raster = document.implementation.createHTMLDocument();
    const buffer = raster.createElement('canvas');
    // sprites.ts allocates cached layers through the buffer's ownerDocument.
    // Preselect CPU backing for those layers only, leaving the page untouched.
    const create = raster.createElement.bind(raster);
    raster.createElement = ((name: string) => {
      const layer = create(name);
      if (layer instanceof HTMLCanvasElement) layer.getContext('2d', { willReadFrequently: true });
      return layer;
    }) as typeof raster.createElement;
    const context = buffer.getContext('2d', { alpha: false, willReadFrequently: true });
    const screen = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context || !screen) throw new Error('2D Canvas context unavailable');
    this.ctx = context;
    this.screen = screen;
  }

  // Reserve the banner slot at level entry. Dismissing it on the first mark
  // must never move the board in the middle of a drag or a victory burst.
  resize(coach: ReturnType<typeof coachAction> = this.coachSpace) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const changed = !this.l || this.width !== this.canvas.clientWidth || this.height !== this.canvas.clientHeight
      || this.ctx.getTransform().a !== dpr;
    if (!changed && this.coachSpace === coach) return false;
    this.coachSpace = coach;
    this.rulesFrame = undefined;
    if (changed) {
      this.width = this.canvas.clientWidth;
      this.height = this.canvas.clientHeight;
      this.ctx.canvas.width = this.canvas.width = Math.ceil(this.width * dpr);
      this.ctx.canvas.height = this.canvas.height = Math.ceil(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.lineJoin = this.ctx.lineCap = 'round';
    }
    const style = getComputedStyle(this.canvas);
    const inset = (side: string) => parseFloat(style.getPropertyValue('--' + side)) || 0;
    const w = this.width - inset('left') - inset('right');
    const h = this.height - inset('top') - inset('bottom');
    this.l = layout(inset('left') + w / 2, inset('top') + h / 2, w, h, coach);
    return true;
  }

  private winOffset() {
    return (1 - easeOut(this.winAge / 0.35)) * this.l.victory.h * 0.065;
  }

  getControlRects(s: CoreState, view: View): Rects {
    const { modal } = view;
    if (modal === 'rules') return this.l.book.buttons;
    if (modal === 'win') {
      const dy = this.winOffset();
      return Object.fromEntries(Object.entries(this.l.win).map(([id, b]) => [id, { ...b, y: b.y + dy }]));
    }
    if (modal === 'levels') return this.l.levels;
    const action = coachAction(s, view);
    return action ? { ...this.l.controls, [action]: this.l.dismiss } : this.l.controls;
  }

  getCellCenter(r: number, c: number, n: number) {
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= n || c >= n) return null;
    const { left, top, span } = this.l.board;
    const size = span / n;
    return { x: left + size * (c + 0.5), y: top + size * (r + 0.5), size };
  }

  cellAt(x: number, y: number, n: number): CellPos | null {
    const { left, top, span } = this.l.board;
    const r = Math.floor((y - top) * n / span);
    const c = Math.floor((x - left) * n / span);
    return r >= 0 && c >= 0 && r < n && c < n ? { r, c } : null;
  }

  onEvent(event: SimEvent) {
    if (event.kind === 'reset' || event.kind === 'undo' || event.kind === 'redo' || event.kind === 'pig_removed') {
      this.bursts = [];
      this.pulse = 0;
      this.fill = event.postHarvest ?? 0;
      this.winAge = 0;
      return;
    }
    if (event.kind === 'win') this.winAge = 0;
    if (event.r == null || event.c == null || event.kind === 'mark_removed') return;
    const golden = event.goldenExcluded ?? [];
    const grains = golden.flatMap(p => [false, true].map(extra => ({ ...p, double: true, extra })));
    for (const p of event.newlyExcluded ?? []) {
      if (!hasCell(golden, p)) grains.push({ ...p, double: false, extra: false });
    }
    this.bursts.push({ event, age: 0, grains: grains.slice(0, 16) });
  }

  render(s: CoreState, view: View, dt: number) {
    // A static page needs repainting only on entry, resize or button feedback.
    if (view.modal === 'rules') {
      const pressed = view.pressed ?? '';
      if (this.rulesFrame === pressed) return;
      this.rulesFrame = pressed;
      dt = 0;
    } else this.rulesFrame = undefined;
    this.time += dt;
    if (view.modal === 'win') this.winAge += dt;
    this.pulse = Math.max(0, this.pulse - dt * 4.5);
    this.fill += (s.harvest - this.fill) * (1 - Math.exp(-dt * 10));
    for (const fx of this.bursts) fx.age += dt;
    this.bursts = this.bursts.filter(f => f.age < (f.event.kind === 'mark_added' ? 0.31 : 1.1));
    const c = this.ctx;
    drawWoodTableBackground(c, this.width, this.height, this.time);
    this.tableDetails();
    c.save();
    const spin = this.bursts.find(f => f.event.isPinwheel && f.age < 0.18);
    if (spin) {
      const d = 2.5 * (1 - spin.age / 0.18);
      c.translate(Math.sin(spin.age * 148) * d, Math.cos(spin.age * 119) * d);
    }
    this.drawBoard(s, view);
    c.restore();
    this.drawRewards(s, dt);
    this.drawHud(s, view);
    if (view.modal === 'none') {
      this.drawClues(s, view);
      const action = coachAction(s, view);
      if (action) this.drawCoach(s, view, action);
    }
    if (view.modal !== 'none') {
      const t = view.modal === 'win' ? easeOut(this.winAge / 0.35) : 1;
      c.fillStyle = view.modal === 'rules' ? 'rgba(44,24,12,0.56)' : 'rgba(67,33,14,' + 0.47 * t + ')';
      c.fillRect(0, 0, this.width, this.height);
      if (view.modal === 'rules') this.drawRules(view);
      else if (view.modal === 'levels') this.drawLevels(s, view);
      else this.drawVictory(s, view, t);
    }
    this.screen.drawImage(c.canvas, 0, 0);
  }

  private tableDetails() {
    const c = this.ctx;
    const { cx, cy, w, h, board, pigs, bar } = this.l;
    const gutter = (w - board.span) / 2 - board.border;
    if (pigs.y !== bar.y) {
      const scale = pigs.h / 70;
      for (const side of [-1, 1]) {
        sprig(c, pigs.x + side * (pigs.w / 2 + pigs.h * 0.53), pigs.y + pigs.h * 0.19, scale, side);
      }
    } else if (gutter > 170 && h > 420) {
      const k = Math.min(gutter / 290, h / 680, 1.4);
      const y = cy + h * 0.34;
      const x = cx + w / 2 - 134 * k;
      sprig(c, cx - w / 2 + 77 * k, y + 20 * k, 1.48 * k, 1);
      c.save();
      c.translate(x, y);
      c.scale(k, k);
      c.beginPath();
      c.ellipse(0, 44, 83, 14, 0, 0, TAU);
      c.fillStyle = '#AA602539';
      c.fill();
      sprig(c, 53, 37, 0.76, 1);
      drawPiglet(c, 0, -4, 136, 'sleepy', this.time);
      sprig(c, -53, 47, 0.47, -1);
      c.restore();
    }
  }

  private drawBoard(s: CoreState, view: View) {
    const c = this.ctx;
    const { left, top, span, border } = this.l.board;
    const d = span / s.size;
    const t = this.time;
    const preview = view.modal === 'none' ? view.preview : null;
    const { hint } = s;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const tiles = s.regions;
    drawWoodenFrame(c, left - border, top - border, span + 2 * border, span + 2 * border, border);

    for (let r = 0; r < s.size; r++) for (let col = 0; col < s.size; col++) {
      const p = { r, c: col };
      const x = left + col * d, y = top + r * d;
      const gap = d * 0.017;
      const hovered = !!preview?.canPlace && sameCell(preview, p);
      drawRegionTile(c, x + gap, y + gap, d - gap * 2, tiles[r][col], r * 13 + col, hovered,
        hasCell(s.goldenCells, p), t);
      const clue = hint && hasCell(hint.highlightCells, p);
      if (clue || (preview && hasCell(preview.newlyExcluded, p))) {
        const glow = clue ? '#FFFABE58' : 'rgba(255,218,65,' + (0.12 + pulse * 0.14) + ')';
        box(c, x + d / 2, y + d / 2, d * 0.86, d * 0.86, d * 0.12, glow,
          clue ? '#FFFECA' : '#FFF4A98A', d * 0.036);
        if (!clue && view.previewKind !== 'guide') {
          drawWheatGrain(c, x + d * 0.72, y + d * 0.3, 0.52, d / 96, 0.57 + pulse * 0.25);
        }
      }
    }

    // Own each shared edge once. Perimeter edges belong to the carved frame.
    for (let r = 0; r < s.size; r++) for (let col = 0; col < s.size; col++) {
      const x = left + col * d, y = top + r * d;
      if (col > 0 && tiles[r][col] !== tiles[r][col - 1]) {
        drawPicketFence(c, x, y, x, y + d, d * 0.1, 'v');
      }
      if (r > 0 && tiles[r][col] !== tiles[r - 1][col]) {
        drawPicketFence(c, x, y, x + d, y, d * 0.088, 'h');
      }
    }

    if (preview && view.previewKind === 'guide' && view.onboardingActive) {
      const { x, y } = this.getCellCenter(preview.r, preview.c, s.size)!;
      const light = c.createRadialGradient(x, y, d * 0.42, x, y, d * 1.45);
      light.addColorStop(0, '#FFF6AA24');
      light.addColorStop(1, '#5229132B');
      c.fillStyle = light;
      c.fillRect(left, top, span, span);
    }
    // Keep the ×2 medallion and the pegs on top of the light.
    if (preview && !preview.isConflict) this.ring(preview, s.size, false);
    if (s.conflicts.length) this.drawConflicts(s);
    for (const p of s.pinwheels) {
      const { x, y } = this.getCellCenter(p.r, p.c, s.size)!;
      const fx = this.bursts.find(f => f.event.isPinwheel && f.event.r === p.r && f.event.c === p.c);
      const spinning = fx && fx.age < 0.9;
      if (hasCell(s.pigs, p) && !spinning) continue;
      const marked = hasCell(s.userMarks, p) || hasCell(s.autoMarks, p);
      const focus = preview && sameCell(p, preview);
      const shimmer = view.previewKind === 'guide' && preview && s.pigs.length === 1;
      const turn = spinning ? easeOut(fx.age / 0.9) : 0;
      c.save();
      if (spinning) c.globalAlpha = 1 - (fx.age / 0.9) ** 2;
      drawPinwheel(c, x - (marked ? d * 0.15 : 0), y - (marked ? d * 0.15 : 0),
        d * (spinning ? 1.12 : marked ? 0.52 : 0.8), t * 1.1 + turn * TAU * 3,
        spinning ? 1 - fx.age / 0.9 : focus ? pulse * 0.77 : shimmer ? pulse * 0.2 : 0, !spinning);
      if (spinning) {
        for (const start of [0, 0.14]) {
          const k = clamp((fx.age - start) / 0.68);
          if (k > 0 && k < 1) {
            c.globalAlpha = 1 - k;
            c.beginPath();
            c.arc(x, y, d * (0.27 + 0.56 * easeOut(k)), 0, TAU);
            c.lineWidth = d * 0.07 * (1 - k);
            c.strokeStyle = '#FFF8AC';
            c.stroke();
          }
        }
      }
      c.restore();
    }
    const first = view.onboardingActive && s.tutorialFocus && s.pigs.length === 1 ? s.pigs[0] : null;
    for (const kind of ['auto', 'manual'] as const) {
      for (const p of kind === 'auto' ? s.autoMarks : s.userMarks) {
        if (hasCell(s.pigs, p) || (kind === 'auto' && hasCell(s.userMarks, p))) continue;
        const { x, y } = this.getCellCenter(p.r, p.c, s.size)!;
        const wheel = hasCell(s.pinwheels, p);
        const fx = kind === 'manual' && this.bursts.find(f => f.event.kind === 'mark_added'
          && f.event.r === p.r && f.event.c === p.c);
        const offset = wheel ? d * 0.25 : hasCell(s.goldenCells, p) ? d * 0.048 : 0;
        const touching = kind === 'auto' && first && Math.max(Math.abs(p.r - first.r), Math.abs(p.c - first.c)) === 1;
        const scale = fx ? pop(fx.age) : touching ? 1 + pulse * 0.23 : 1;
        drawExcludeMark(c, x + offset, y + offset, d, kind, (wheel ? 0.82 : 1) * scale);
      }
    }

    for (const p of s.pigs) {
      const { x, y } = this.getCellCenter(p.r, p.c, s.size)!;
      const fx = this.bursts.find(f => f.event.baseGain !== undefined && f.event.r === p.r && f.event.c === p.c);
      const dizzy = hasCell(s.conflicts, p);
      const bonus = fx?.event.isPinwheel || (s.stars === 3 && this.winAge < 1.1);
      const shake = dizzy && this.bursts.find(f => f.event.kind === 'pig_conflict' && f.age < 0.35);
      const dx = shake ? Math.sin(shake.age * 108) * (1 - shake.age / 0.35) * d * 0.065 : 0;
      const stretch = fx ? 0.28 * Math.sin(fx.age * 31) * Math.exp(-fx.age * 9) : 0;
      c.save();
      c.translate(x + dx, y + d * 0.013);
      c.scale(1 - stretch, 1 + stretch);
      drawPiglet(c, 0, 0, d * 0.82, dizzy ? 'conflict' : bonus ? 'bonus' : 'placed',
        t + p.r * 0.6, fx ? pop(fx.age) : 1);
      c.restore();
    }
  }

  private drawClues(s: CoreState, view: View) {
    const { hint } = s;
    const { preview } = view;
    if (hint?.targetCell) {
      // Show the intermediate exclusions in the forced unit only on reveal.
      for (const p of hint.eliminated ?? []) {
        if (hasCell(s.userMarks, p)) continue;
        const { x, y, size } = this.getCellCenter(p.r, p.c, s.size)!;
        drawExcludeMark(this.ctx, x, y, size, 'auto', 0.9);
      }
      this.ring(hint.targetCell, s.size, false);
    }
    if (preview) {
      const guide = view.previewKind === 'guide';
      if (preview.isConflict) this.ring(preview, s.size, true);
      if (preview.canPlace) {
        // A hand alone is enough for the last zero-gain pig.
        if (!guide || preview.isPinwheel || preview.deltaHarvest) {
          this.previewCallout(s, preview, view);
        }
        if (guide && view.onboardingActive) this.hand(preview, s.size);
      }
    }
    if (hint) {
      const badge = this.getHintBadgeRect(s, view);
      if (badge) this.drawBadge(badge, hint.badgeText, false);
    }
  }

  private drawConflicts(s: CoreState) {
    const c = this.ctx;
    const { left, top, span } = this.l.board;
    const d = span / s.size;
    const bad = s.regions.map((row, r) => row.map((id, col) => s.conflicts.some(f =>
      f.conflictRows.includes(r) || f.conflictCols.includes(col) || f.conflictRegions.includes(id)
      || (f.r === r && f.c === col))));
    const edge = (x: number, y: number, dx: number, dy: number) => {
      c.moveTo(x, y);
      for (let i = 1; i <= 24; i++) {
        const k = i / 24;
        const wave = 0.019 * Math.sin(k * TAU * 3 + this.time * 7) * Math.sin(Math.PI * k);
        c.lineTo(x + dx * k - dy * wave, y + dy * k + dx * wave);
      }
    };
    c.save();
    c.beginPath();
    for (let r = 0; r < s.size; r++) for (let col = 0; col < s.size; col++) {
      if (!bad[r][col]) continue;
      const x = left + col * d, y = top + r * d;
      c.fillStyle = '#FF78652E';
      c.fillRect(x, y, d, d);
      if (!bad[r - 1]?.[col]) edge(x, y, d, 0);
      if (!bad[r + 1]?.[col]) edge(x, y + d, d, 0);
      if (!bad[r][col - 1]) edge(x, y, 0, d);
      if (!bad[r][col + 1]) edge(x + d, y, 0, d);
    }
    c.strokeStyle = '#FFE0BD';
    c.lineWidth = d * 0.086;
    c.stroke();
    c.strokeStyle = CORAL_CONFLICT;
    c.lineWidth = d * 0.05;
    c.shadowBlur = 7;
    c.shadowColor = CORAL_CONFLICT;
    c.stroke();
    c.restore();
  }

  private ring(p: CellPos, n: number, conflict: boolean) {
    const c = this.ctx;
    const { x, y, size: d } = this.getCellCenter(p.r, p.c, n)!;
    const r = d * (0.394 + 0.023 * Math.sin(this.time * 4));
    c.save();
    c.shadowColor = c.strokeStyle = conflict ? '#F47464' : '#FFB619';
    c.shadowBlur = d * 0.12;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.lineWidth = d * 0.075;
    c.stroke();
    c.strokeStyle = '#FFFBD0';
    c.lineWidth = d * 0.036;
    c.stroke();
    c.restore();
    if (conflict) {
      box(c, x + r * 0.68, y - r * 0.68, d * 0.29, d * 0.29, d, '#E86250', CREAM, 1.5);
      label(c, '!', x + r * 0.68, y - r * 0.68, d * 0.27, d * 0.19, CREAM);
    } else {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 1.5 + i * TAU / 3;
        sparkle(c, x + r * Math.cos(a), y + r * Math.sin(a), d * (0.065 + 0.025 * Math.sin(a * 6)));
      }
    }
  }

  private hand(p: HarvestPreview, n: number) {
    const { x, y, size } = this.getCellCenter(p.r, p.c, n)!;
    const hop = 0.055 * Math.sin(this.time * 4);
    // Approach the wheel from the left, clear of its lower-right ×2 badge.
    const side = p.isPinwheel ? -1 : 1;
    this.glove(x + side * size * ((p.isPinwheel ? 0.24 : 0.13) + hop), y + size * (0.12 + hop), size / 103, side);
  }

  private glove(x: number, y: number, scale: number, side = 1) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(side * scale, scale);
    c.rotate(-0.53);
    c.fillStyle = gradient(c, 6, 43, '#FFFFFF', '#FFF8E1', '#F9C77B');
    c.strokeStyle = INK;
    c.lineWidth = 2.1;
    c.shadowColor = '#64310B7F';
    c.shadowOffsetY = 3 * scale;
    const glove = new Path2D('M-9 19 Q-22 8 -18 3 Q-15 0 -10 5 L-10 -13 Q-7 -21 -3 -13 L-3 -2 Q0 -9 4 -3 Q9 -7 11 -1 Q16 -3 16 4 Q17 13 11 20 Z');
    c.fill(glove);
    c.stroke(glove);
    box(c, 1, 21, 24, 7, 3.5, '#FFFCED', INK, 2);
    c.restore();
  }

  getHintBadgeRect(s: CoreState, view: View): Bounds | null {
    return s.hint && view.modal === 'none' ? this.l.hintBadge : null;
  }

  private previewCallout(s: CoreState, p: HarvestPreview, view: View) {
    const hold = view.previewKind === 'hold';
    const text = previewLabel(p);
    const { x, y, size: d } = this.getCellCenter(p.r, p.c, s.size)!;
    const { board, pigs, bar, controls, hintBadge } = this.l;
    // A wheel can have an entire row of auto-X pegs above and below it.
    const h = clamp(d * (p.isPinwheel ? 0.30 : 0.4), 25, 42);
    const w = h * (1.16 + text.replace(/ /g, '').length * 0.48 + text.split(' ').length * 0.13);
    const pad = w / 2 + 5;
    const left = Math.max(pad, board.left - board.border + pad);
    const right = Math.min(this.width - pad, board.left + board.span + board.border - pad);
    const { banner } = this.l;
    const up = Math.max(bar.y + bar.h * 0.77, pigs.y + pigs.h / 2,
      coachAction(s, view) ? banner.y + banner.h / 2 + 4 : 0) + h / 2 + 4;
    const down = (s.hint ? hintBadge.y - hintBadge.h / 2 : controls.undo.y - controls.undo.radius) - h / 2 - 6;
    const obstacles = [...s.pigs, ...s.pinwheels, ...s.goldenCells, ...s.userMarks, ...s.autoMarks];
    // Prefer the closest clear space above a finger, or below the top row for mouse & guide.
    const direction = p.r === 0 && !hold ? 1 : -1;
    let bestCost = Infinity, bx = x, by = y;
    for (const dir of [direction, -direction]) {
      for (const shift of [0, -0.62, 0.62, -1, 1]) {
        const ax = clamp(x + shift * d, left, right);
        const dy = hold && dir < 0 ? 0.95 * d : 0.51 * d + h * 0.57;
        const ay = clamp(y + dy * dir, up, down);
        let cost = Math.abs(x - ax) / d + (dir === direction ? 0 : hold ? 12 : 1.2);
        if (Math.abs(ay - y) < h / 2 + d * 0.42) cost += 20;
        for (const q of obstacles) {
          const point = this.getCellCenter(q.r, q.c, s.size)!;
          if (Math.abs(point.x - ax) < w / 2 + d * 0.32 && Math.abs(point.y - ay) < h / 2 + d * 0.29) {
            cost += hasCell(s.autoMarks, q) ? 1.5 : 3;
          }
        }
        if (cost < bestCost) { bestCost = cost; bx = ax; by = ay; }
      }
    }
    this.drawBadge(rect(bx, by, w, h), text, true);
  }

  private drawBadge(bounds: Bounds, text: string, wheat: boolean) {
    const c = this.ctx;
    // Include the 1px stroke and 2px lower edge in the exported hint bounds.
    const { x: bx } = bounds;
    const by = bounds.y - (wheat ? 0 : 1);
    const w = bounds.w - (wheat ? 0 : 2), h = bounds.h - (wheat ? 0 : 4);
    box(c, bx, by + 2, w, h, h / 2, WOOD_DARK, INK, 2);
    box(c, bx, by, w, h, h / 2, gradient(c, by, h, '#FFFFF0', '#FFE9A6'), '#874516', 1.7);
    box(c, bx, by, w - 6, h - 6, h / 2, null, '#EFB750', 1.1);
    label(c, text, bx - (wheat ? h * 0.28 : 0), by, h * 0.64, w - h * (wheat ? 1.18 : 0.55));
    if (wheat) drawWheatGrain(c, bx + w / 2 - h * 0.55, by, 0.45, h / 36, 1);
  }

  private drawRewards(s: CoreState, dt: number) {
    const c = this.ctx;
    const { wheat, board } = this.l;
    const d = board.span / s.size;
    // Spend the particle budget on the newest harvest first during rapid play.
    let remaining = 16;
    for (let j = this.bursts.length - 1; j >= 0; j--) {
      const { age, event, grains } = this.bursts[j];
      if (event.baseGain == null || age > 0.95) continue;
      for (const [i, grain] of grains.entries()) {
        if (!remaining) break;
        const start = this.getCellCenter(grain.r, grain.c, s.size)!;
        const elapsed = age - i * 0.015;
        const u = elapsed / 0.55;
        if (elapsed >= 0.55 && elapsed - dt < 0.55) this.pulse = 1;
        if (u <= 0 || u >= 1) continue;
        remaining--;
        const v = 1 - u;
        const sign = grain.extra ? -1 : 1;
        const bend = Math.min(d, 64) * sign * (0.6 + 0.4 * Math.sin(i * 1.6));
        const x0 = start.x + (grain.double ? d * 0.09 * sign : 0);
        const mx = clamp((x0 + wheat.x) / 2 + bend, 22, this.width - 22);
        const my = Math.max(wheat.y, start.y - 0.72 * (start.y - wheat.y) - d * 1.2);
        const x = v * v * x0 + 2 * u * v * mx + u * u * wheat.x;
        const y = v * v * start.y + 2 * u * v * my + u * u * wheat.y;
        const angle = Math.atan2(v * (mx - x0) + u * (wheat.x - mx), v * (start.y - my) + u * (my - wheat.y));
        const scale = Math.min(d * 0.012, 1.03) * (grain.double ? 1.15 : 1);
        drawWheatGrain(c, x, y, angle, scale, clamp(v * 5));
        if (!grain.extra && elapsed < 0.36) {
          this.popup(grain.double ? '+2' : '+1', start.x + d * 0.21, start.y - d * 0.15,
            Math.min(22, d * 0.29), elapsed / 0.36, grain.double);
        }
      }
      const { x, y } = this.getCellCenter(event.r!, event.c!, s.size)!;
      if (event.isPinwheel) this.popup('×2!', x, y - d * 0.32, clamp(d * 0.5, 26, 54), age / 0.73, true);
      if (event.baseGain > 0) {
        const yOffset = event.isPinwheel ? 0.59 : -0.34;
        const dx = event.c === s.size - 1 ? -0.38 : 0.38;
        this.popup('+' + event.baseGain, x + dx * d, y + d * yOffset,
          clamp(d * 0.37, 19, 39), age / 0.77, true);
      }
    }
  }

  private popup(text: string, x: number, y: number, size: number, t: number, gold: boolean) {
    if (t >= 1) return;
    const c = this.ctx;
    const font = size * (1 + 0.14 * Math.sin(Math.PI * clamp(t * 3)));
    const hw = font * text.length * 0.38 + 2;
    c.save();
    c.globalAlpha = clamp((1 - t) * 2.25);
    label(c, text, clamp(x, hw, this.width - hw), clamp(y - size * 0.9 * easeOut(t), font, this.height - font),
      font, hw * 2 - 4, gold ? '#FFED75' : CREAM, font * 0.165);
    c.restore();
  }

  private drawCoach(s: CoreState, view: View, action: NonNullable<ReturnType<typeof coachAction>>) {
    const c = this.ctx;
    const { banner: { x, y, w, h }, dismiss } = this.l;
    const left = x - w / 2 + 6;
    const right = dismiss.x - dismiss.w / 2 - 7;
    const pressed = view.pressed === action;
    const gold = action === 'dismiss_lv6';
    drawWoodPlaque(c, left - 6, y - h / 2, w, h, 18);
    box(c, (left + right) / 2, y, right - left, h - 11, 13,
      gradient(c, y, h, '#FFFFF0', '#FFF4D0', '#F8D39A'), '#814819', 1.6);
    const face = rect(dismiss.x, dismiss.y - 1, dismiss.w, Math.min(dismiss.h, h - 12));
    enamel(c, face, pressed, gold ? 'gold' : 'cream');
    label(c, gold ? '×' : 'SKIP', face.x, face.y + (pressed ? 2 : 0), gold ? 32 : 19, face.w - 14);
    if (gold) {
      drawWheatGrain(c, left + 21, y, 0.46, 1.1, 1);
      label(c, 'GOLD +2 TILES + 2 PINWHEELS!', (left + right + 26) / 2, y, 20, right - left - 49);
      return;
    }

    const { step } = onboardingState(s, view);
    const [badge, first, second] = lessons[step];
    const compact = h > 50;
    const bw = compact ? 49 : 88;
    const bx = left + bw / 2;
    box(c, bx, y, bw, h - 11, 13, gradient(c, y, h, '#FFF2A3', '#FFCB4A', '#F2A532'), '#834219', 1.5);
    const ix = bx - (compact ? 0 : 22), iy = y - (compact ? 10 : 0);
    if (step === 4) {
      // Demonstrate the swipe inside the sign without painting fake marks on the board.
      const swipe = (1 - Math.cos(this.time * 3.3)) / 2;
      drawExcludeMark(c, ix - 9, iy - 6, 32, 'manual', 1.05 - 0.45 * swipe);
      drawExcludeMark(c, ix + 6, iy - 6, 32, 'manual', 0.6 + 0.45 * swipe);
      this.glove(ix - 5 + 14 * swipe, iy + 4, 0.42);
    } else drawPiglet(c, ix, iy, compact ? 29 : 35, 'placed', this.time);
    label(c, badge, bx + (compact ? 0 : 16), y + (compact ? 14 : 0), compact ? 18 : 21, 37);
    const width = right - left - bw - 19;
    const tx = (left + bw + right) / 2;
    const stars = step === 3;
    if (compact) {
      label(c, first, tx, y - 11, 17.5, width);
      label(c, second, tx - (stars ? 25 : 0), y + 11, 17.5, width - (stars ? 52 : 0), '#395D1C');
    } else {
      label(c, first + ' ' + second, tx - (stars ? 35 : 0), y, 21, width - (stars ? 71 : 0));
    }
    if (stars) for (let i = 0; i < 3; i++) {
      drawStar(c, right - (3 - i) * (compact ? 15 : 21), y + (compact ? 11 : 0), compact ? 7 : 10, true, 0.6);
    }
  }

  private drawHud(s: CoreState, view: View) {
    const c = this.ctx;
    const { controls: b, pigs, pitch, split } = this.l;
    const plaque = b.levels;
    const w = plaque.w!, h = plaque.h!;
    const y = plaque.y + (view.pressed === 'levels' ? 2 : 0);
    drawWoodPlaque(c, plaque.x - w / 2, y - h / 2, w, h, h * 0.24);
    label(c, s.isDaily ? 'DAILY' : 'LVL ' + s.level, plaque.x, y, h * 0.59, w * 0.56, CREAM, h * 0.09);
    if (s.isDaily) drawWoodCircleButton(c, plaque.x + w * 0.45, y + h * 0.29, h * 0.32, 'daily', { active: true });

    this.drawProgress(s);
    box(c, pigs.x, pigs.y + 2, pigs.w, pigs.h, pigs.h, WOOD_DARK, INK, 1.6);
    box(c, pigs.x, pigs.y, pigs.w, pigs.h, pigs.h, gradient(c, pigs.y, pigs.h, '#FFFBD9', '#F7D796'), '#89461D', 2);
    const count = s.placementOrder.length;
    drawPiglet(c, pigs.x - pigs.w * 0.27, pigs.y - pigs.h * 0.06, pigs.h * 1.03, 'placed', this.time);
    label(c, count + '/' + s.size, pigs.x + pigs.w * 0.16, pigs.y, pigs.h * 0.54, pigs.w * 0.48);

    const top = (id: string, icon: Parameters<typeof drawWoodCircleButton>[4]) => {
      const { x, y, radius } = b[id];
      drawWoodCircleButton(c, x, y, radius, icon, { pressed: view.pressed === id });
    };
    top('help', 'help');
    top('audio', view.muted ? 'audio_off' : 'audio_on');
    top('haptics', view.haptics ? 'haptics_on' : 'haptics_off');
    top('restart', 'restart');

    const r = Math.min(pitch * 0.453, b.undo.radius);
    if (!split) {
      box(c, b.mode.x, b.mode.y + 1, 3.03 * pitch, r * 2.26, r * 1.2, '#884721', INK, 1.7);
      box(c, b.mode.x, b.mode.y - 1, 3.03 * pitch - 3, r * 2.16, r * 1.2,
        gradient(c, b.mode.y, r * 2, WOOD_LIGHT, '#9E5C2E'), '#FFE4AB', 1.3);
    }
    for (const id of ['pig', 'mode', 'cycle'] as const) {
      const icon = id === 'mode' ? 'mark' : id;
      drawWoodCircleButton(c, b[id].x, b[id].y, r * 0.93, icon,
        { active: s.inputMode === icon, pressed: view.pressed === id });
    }
    drawWoodCircleButton(c, b.undo.x, b.undo.y, r, 'undo', {
      disabled: !s.undoDepth, pressed: view.pressed === 'undo',
      badge: s.undoDepth ? String(Math.min(999, s.undoDepth)) : undefined,
    });
    drawWoodCircleButton(c, b.autox.x, b.autox.y, r, 'autox', {
      badge: s.autoX ? 'ON' : 'OFF', badgeColor: s.autoX ? '#63AA35' : '#9E8677', pressed: view.pressed === 'autox',
    });
    drawWoodCircleButton(c, b.hint.x, b.hint.y, r, s.status === 'won' ? 'next' : 'hint',
      { pressed: view.pressed === 'hint', active: !!s.hint || s.status === 'won' });
  }

  private drawProgress(s: CoreState) {
    const c = this.ctx;
    const { bar: { x, y, w, h }, wheat } = this.l;
    const [, two, three] = s.starThresholds;
    const right = x + w / 2;
    const scoreX = wheat.x + wheat.radius;
    const scoreW = Math.min(w * 0.25, h * 0.65 * (String(three).length + 1));
    const goalX = scoreX + scoreW + h * 0.36;
    const start = goalX + h * 0.76;
    const end = right - h * 0.56;
    const length = end - start;
    const radius = Math.min(h * 0.39, length * 0.14);
    // Keep the last two stars legible even with close thresholds. The fill
    // follows the same two segments so it still hits each star on its score.
    const middle = Math.min(length * two / three, length - radius * 2.5);
    const width = right - wheat.x;
    const center = right - width / 2;
    const pad = h * 0.13;
    box(c, center, y + h * 0.08, width, h, h * 0.37, WOOD_DARK, INK, 1.8);
    box(c, center, y, width, h, h * 0.37, gradient(c, y, h, '#FFDF97', '#D1904F', '#B46D3C'), '#743817', 1.8);
    box(c, center, y, width - pad * 2, h - pad * 2, h * 0.28,
      gradient(c, y, h, '#623018', '#874724', '#A5683C'), '#73391A', 1.6);
    const filled = middle * clamp(this.fill / two) + (length - middle) * clamp((this.fill - two) / (three - two));
    c.save();
    c.clip();
    if (filled > 0.1) {
      box(c, start + filled / 2, y, filled + radius, h - pad * 2, h * 0.3,
        gradient(c, y, h, '#FFFCC0', '#FFE454', '#FFA30B', '#CE7116'));
      box(c, start + filled / 2, y - h * 0.2, filled, h * 0.105, h, '#FFFAC884');
    }
    c.restore();
    label(c, s.score + ' / ' + three, scoreX + scoreW / 2 + h * 0.07, y, h * 0.48, scoreW, CREAM, h * 0.07);
    drawStar(c, goalX, y, h * 0.23, true, 0.4);

    const rr = wheat.radius * (1 + 0.09 * this.pulse);
    box(c, wheat.x, y + 3, rr * 2, rr * 2, rr, WOOD_DARK, INK, 1.8);
    box(c, wheat.x, y, rr * 2, rr * 2, rr, gradient(c, y, rr * 2, '#FFEAAC', '#D79750', '#A25C32'), INK, 1.5);
    box(c, wheat.x, y, rr * 1.68, rr * 1.68, rr, gradient(c, y, rr * 2, '#693314', '#B16F38'), '#FFE5A8', 1.6);
    drawWheatGrain(c, wheat.x, y, 0.53, rr / 19, 1);
    const crossed = this.bursts.find(f => f.event.crossedStar && f.age < 0.67);
    const stars = s.status === 'won' ? s.stars : s.score >= three ? 3 : s.score >= two ? 2 : 0;
    [start, start + middle, end].forEach((sx, i) => {
      const lit = stars > i;
      const burst = crossed && lit ? Math.sin(crossed.age / 0.67 * Math.PI) : 0;
      const glow = lit ? 0.6 + 0.25 * Math.sin(this.time * 4 + i) : 0;
      drawStar(c, sx, y, radius * (1 + burst * 0.09), lit, glow, i === 2);
      if (burst) for (let j = 0; j < 6; j++) {
        const a = j * TAU / 6 + this.time;
        sparkle(c, sx + Math.cos(a) * radius * 1.32, y + Math.sin(a) * radius * 1.32, radius * burst * 0.3);
      }
    });
  }

  private drawRules(view: View) {
    const c = this.ctx;
    const { panel: { x, y, w, h }, buttons, cards, stack } = this.l.book;
    drawWoodPlaque(c, x - w / 2, y - h / 2, w, h, 26);
    const close = buttons.rules_close;
    const title = Math.min(w * 0.08, close.radius * 1.54);
    const titleX = stack ? x - 6 : x;
    label(c, 'HOW TO PLAY', titleX, close.y, title, w * 0.56, CREAM, title * 0.16);
    if (stack) drawHarvestBasket(c, x - w * 0.389, close.y, title * 1.48);
    else for (const side of [-1, 1]) {
      drawWheatGrain(c, x + side * title * 4.23, close.y, side * 0.57, title / 27, 1);
      sparkle(c, x + side * title * 4.75, close.y + 6, 6);
    }
    drawWoodCircleButton(c, close.x, close.y, close.radius, 'close', { pressed: view.pressed === 'rules_close' });
    const headings = ['1 PIG RULES', '×2 ORDER', 'CONTROLS'];
    const illustrations = [placementCard, orderCard, controlsCard];
    for (const [i, card] of cards.entries()) {
      const { x, y, w, h } = card;
      const head = Math.min(h * 0.218, w * 0.18);
      const pad = Math.min(h * 0.064, w * 0.045);
      const hy = y - h / 2 + head * 0.56;
      const radius = Math.min(19, head * 0.39);
      box(c, x, y + 3, w, h, radius, '#804322', '#693919', 2);
      box(c, x, y, w, h, radius, gradient(c, y, h, '#FFF9DC', '#FFFEED', '#FFE3AE'), '#7B4421', 2);
      box(c, x, y, w - 7, h - 7, radius - 3, null, '#DFB47B', 1.2);
      box(c, x, hy, w * 0.72, head * 0.72, head, ['#BEE680', '#FFDA62', '#A7E0F3'][i], '#925426', 1.5);
      for (const side of [-1, 1]) {
        box(c, x + side * w * 0.306, hy, head * 0.112, head * 0.112, head, '#FFFBE1', '#9A6436');
      }
      label(c, headings[i], x, hy, head * 0.49, w * 0.54);
      illustrations[i](c, rect(x, y + (head - pad) / 2, w - 2 * pad, h - head - pad), stack);
    }
    for (const id of ['rules_tutorial', 'rules_play'] as const) {
      const button = buttons[id];
      const pressed = view.pressed === id;
      const play = id === 'rules_play';
      enamel(c, button, pressed, play ? 'green' : 'cream');
      label(c, play ? 'PLAY' : 'TUTORIAL', button.x, button.y + (pressed ? 2 : 0),
        button.h * (play ? 0.53 : 0.416), button.w * 0.81, play ? CREAM : INK, play ? 4 : 0);
    }
  }

  private drawLevels(s: CoreState, view: View) {
    const c = this.ctx;
    const { panel: { x, y, w, h }, levels } = this.l;
    drawWoodPlaque(c, x - w / 2, y - h / 2, w, h, Math.min(28, w * 0.08));
    const { close, daily } = levels;
    label(c, 'LEVELS', x, close.y, close.radius * 1.54, w * 0.48, CREAM, close.radius * 0.22);
    drawWoodCircleButton(c, close.x, close.y, close.radius, 'close', { pressed: view.pressed === 'close' });
    enamel(c, daily, view.pressed === 'daily', 'gold');
    const dw = daily.w!, dh = daily.h!;
    const dy = daily.y + (view.pressed === 'daily' ? 2 : 0);
    drawHarvestBasket(c, x - dw * 0.39, dy, Math.min(dh * 0.88, dw * 0.17));
    label(c, 'DAILY HARVEST', x - dw * 0.05, dy - 0.16 * dh, dh * 0.35, dw * 0.48);
    label(c, view.today, x - dw * 0.05, dy + 0.19 * dh, dh * 0.27, dw * 0.45, '#82441B');
    box(c, x + dw * 0.35, dy, dw * 0.22, dh * 0.58, dh, '#794321', '#FFE4AE', 1.5);
    drawWheatGrain(c, x + dw * 0.3, dy, 0.44, Math.min(dh / 54, dw / 310), 1);
    label(c, String(view.dailyStreak), x + dw * 0.389, dy, dh * 0.37, dw * 0.1, CREAM);

    for (const { id, size } of LEVELS) {
      const key = 'level-' + id;
      const tile = levels[key];
      const tx = tile.x, ty = tile.y + (view.pressed === key ? 2 : 0);
      const tw = tile.w!, th = tile.h!;
      const active = s.level === id;
      const stars = view.progress[id]?.stars ?? 0;
      enamel(c, tile, view.pressed === key, active ? 'gold' : 'cream');
      const wide = tw > th * 1.13;
      const k = Math.min(th, tw);
      const badgeX = tx + (wide ? tw * 0.195 : 0);
      const badgeY = ty + th * (wide ? -0.135 : 0.047);
      label(c, String(id), tx - (wide ? tw * 0.236 : 0), ty - th * (wide ? 0.13 : 0.224),
        k * (wide ? 0.42 : 0.395), tw * (wide ? 0.36 : 0.76));
      box(c, badgeX, badgeY, k * 0.61, k * 0.244, k, '#96532A');
      label(c, size + '×' + size, badgeX, badgeY, k * 0.21, k * 0.52, CREAM);
      for (let i = 0; i < 3; i++) {
        drawStar(c, tx + (i - 1) * k * 0.238, ty + th * (wide ? 0.232 : 0.291),
          k * 0.104, i < stars, 0.35);
      }
    }
  }

  private drawVictory(s: CoreState, view: View, t: number) {
    const c = this.ctx;
    const { victory: { x, y, w, h }, win } = this.l;
    const k = Math.min(w, h);
    const best = view.progress[s.dailyDate ?? s.level]?.score ?? s.score;
    c.save();
    c.globalAlpha = t;
    c.translate(0, this.winOffset());
    drawWoodPlaque(c, x - w / 2, y - h / 2, w, h, k * 0.068);
    box(c, x, y - h * 0.046, w * 0.82, h * 0.544, k * 0.055,
      gradient(c, y, h, '#FFF4C7', '#FFF8E3', '#F5C971'), '#78421B', 2);
    label(c, s.isDaily ? 'DAILY HARVEST' : 'HARVEST!', x, y - h * 0.404, k * 0.092, w * 0.66, CREAM, k * 0.014);
    const perfect = s.stars === 3;
    if (perfect) {
      const row = y - h * 0.176;
      drawPiglet(c, x - w * 0.245, row + h * 0.019, k * 0.21, 'bonus', this.time);
      drawVictoryMedal(c, x, row, k * 0.248, s.stars, this.winAge - 0.21);
      drawHarvestBasket(c, x + w * 0.245, row + h * 0.019, k * 0.21);
    } else {
      const row = y - h * 0.214;
      drawVictoryMedal(c, x - w * 0.29, row, k * 0.167, s.stars, this.winAge - 0.21);
      drawHarvestBasket(c, x + w * 0.29, row, k * 0.155);
      orderComparison(c, rect(x, y + h * 0.045, w * 0.76, h * 0.325), s);
    }
    const sy = y + h * (perfect ? 0.046 : -0.247);
    label(c, s.score + ' / ' + s.starThresholds[2], x, sy, k * (perfect ? 0.108 : 0.09),
      w * (perfect ? 0.71 : 0.39), GOLD_BRIGHT, k * 0.016);
    label(c, 'BEST: ' + best, x, sy + k * 0.092, k * 0.054, w * (perfect ? 0.55 : 0.38), '#884322');
    for (const [id, button] of Object.entries(win)) {
      const pressed = view.pressed === id;
      enamel(c, button, pressed, id === 'next' ? 'green' : 'cream');
      label(c, id.toUpperCase(), button.x, button.y + (pressed ? 2 : 0), k * (id === 'next' ? 0.076 : 0.059),
        button.w! * 0.75, id === 'next' ? CREAM : INK, id === 'next' ? k * 0.011 : 0);
    }
    c.restore();
  }
}
