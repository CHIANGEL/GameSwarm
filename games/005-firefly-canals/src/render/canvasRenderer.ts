import { CHARMS } from '../core/charms';
import type { GameSimulation } from '../core/simulation';
import { solveFromCurrentState } from '../core/solver';
import type {
  CanalEdge, CoreState, InteractiveTarget, JunctionPreview, LevelDef, Point2D as Point,
} from '../core/types';
import type { OptimalRoute } from '../debug/debugBridge';
import {
  drawCartoonBridge, drawCartoonTree, drawCharmMedallion, drawComicButton, drawFirefly,
  drawHudLanternPill, drawOtterCaptain, drawVillageCottage, drawWildflower,
} from './cartoonSprites';
import { PALETTE as P } from './palette';
import { drawVectorText, vectorTextWidth } from './vectorText';

type Ctx = CanvasRenderingContext2D;
type State = Readonly<CoreState>;
type Box = Point & { w: number; h: number }; // Center and full dimensions.
const TAU = Math.PI * 2;
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const contains = (b: Box, p: Point) => Math.abs(b.x - p.x) <= b.w / 2 && Math.abs(b.y - p.y) <= b.h / 2;
const overlaps = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
const pulse = (t: number) => (1 + Math.sin(t)) / 2;
const tint = [P.fireflyGold, P.coralBridge, P.berryLight, P.meadowLight, P.cream];

function paint(c: Ctx, path: Path2D, fill: string | CanvasGradient | null, width = 0, ink: string = P.ink) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke(path);
  }
}

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number,
             fill: string, width = 0, ink: string = P.ink) {
  const path = new Path2D();
  path.roundRect(x - w / 2, y - h / 2, w, h, r);
  paint(c, path, fill, width, ink);
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number,
              fill: string | null, width = 0, ink: string = P.ink) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, 0, 0, TAU);
  paint(c, path, fill, width, ink);
}

function halo(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

const sparkle = new Path2D('M0 -1Q.12 -.12 .82 0Q.12 .12 0 1Q-.12 .12 -.82 0Q-.12 -.12 0 -1');
function twinkle(c: Ctx, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  paint(c, sparkle, color);
  c.restore();
}

/** The same projected quadratic drives strokes, snapping, the boat and QA. */
export class CanalCurve {
  readonly path = new Path2D();
  readonly mid: Point;
  readonly angle: number;
  private readonly samples: Point[];

  constructor(readonly edge: CanalEdge, readonly a: Point, readonly ctrl: Point, readonly b: Point) {
    this.path.moveTo(a.x, a.y);
    this.path.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
    this.mid = this.at(0.5);
    this.angle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    this.samples = Array.from({ length: 25 }, (_, i) => this.at(i / 24));
  }

  at(t: number): Point {
    const u = 1 - t;
    const { a, ctrl, b } = this;
    return {
      x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y,
    };
  }

  heading(t: number) {
    const { a, ctrl, b } = this;
    return Math.atan2((1 - t) * (ctrl.y - a.y) + t * (b.y - ctrl.y),
                      (1 - t) * (ctrl.x - a.x) + t * (b.x - ctrl.x));
  }

  closest(p: Point, from: string) {
    let dist = Infinity, t = 0;
    for (let i = 1; i < this.samples.length; i++) {
      const a = this.samples[i - 1], b = this.samples[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const f = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy));
      const d = Math.hypot(p.x - a.x - f * dx, p.y - a.y - f * dy);
      if (d < dist) {
        dist = d;
        t = (i - 1 + f) / (this.samples.length - 1);
      }
    }
    return { dist, progress: this.edge.from === from ? t : 1 - t };
  }
}

function layout(width: number, height: number, level: LevelDef) {
  const compact = width < 610;
  const ui = Math.min(1.3, width / (compact ? 390 : 650), height / 700);
  const top = 88 * ui, bottom = height - 78 * ui;
  const w = Math.min(width - 18 * ui, (bottom - top) * 1.53);
  const h = Math.min(bottom - top, w * 1.68);
  const boardRect = { x: (width - w) / 2, y: (bottom + top - h) / 2, w, h };
  const project = (p: Point) => ({ x: boardRect.x + p.x * w, y: boardRect.y + p.y * h });
  const nodes: Record<string, Point> = Object.fromEntries(level.nodes.map(n => [n.id, project(n)]));
  const curves: Record<string, CanalCurve> = {};
  for (const edge of level.edges) {
    curves[edge.id] = new CanalCurve(edge, nodes[edge.from], project(edge.ctrl), nodes[edge.to]);
  }
  const unit = Math.min(w, h) / 540;
  const density = clamp((level.edges.length - 4) / 6);
  const bridge = unit * (1.15 - density * 0.23);
  const canal = unit * (69 - density * 19);
  const boat = unit * (1.2 - density * 0.22);
  const cottage = unit * (1.1 - density * 0.25);
  // The captain's origin is at the waist. Where a bridge rises immediately
  // below a dock, align the waterline (rather than the waist) with the dock.
  const lift: Record<string, number> = {};
  for (const [id, node] of Object.entries(nodes)) {
    lift[id] = 6 * boat;
    for (const { mid } of Object.values(curves)) {
      const dy = mid.y - 39 * bridge - node.y;
      if (dy > 0 && Math.abs(mid.x - node.x) < 51 * boat + 31 * bridge) {
        lift[id] = clamp(40 * boat + 23 * bridge - dy, lift[id], 39 * boat);
      }
    }
  }
  const bridges = Object.values(curves).sort((a, b) => a.mid.y - b.mid.y);
  return { width, height, ui, compact, top, bottom, boardRect, project, nodes, curves, bridges, unit, bridge, canal, boat, cottage, lift };
}
type Board = ReturnType<typeof layout>;

// Seed the landscape independently of frame rate, input and particle bursts.
function sceneryRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function twilight(c: Ctx, b: Board) {
  const { width: w, height: h, boardRect: rect, unit: u } = b;
  const horizon = rect.y + rect.h * 0.19;
  const rng = sceneryRandom(117);
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(horizon / h * 0.7, '#6964B5');
  sky.addColorStop(horizon / h, '#F5A3AC');
  sky.addColorStop(horizon / h + 0.002, '#5369C6');
  sky.addColorStop(0.64, '#2847A0');
  sky.addColorStop(1, P.canalDeep);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  const moon = { x: w * (b.compact ? 0.77 : 0.8), y: horizon * 0.45 };
  halo(c, moon.x, moon.y, 104 * u, '#FFE4B56A');
  c.save();
  c.translate(moon.x, moon.y);
  c.scale(u, u);
  paint(c, new Path2D('M6 -24A25 25 0 1 0 24 7A23 23 0 0 1 6 -24'), '#FFEDBE');
  twinkle(c, 14, -13, 6, '#FFF7CC');
  c.restore();
  for (let j = 0; j < 2; j++) {
    const hills = new Path2D();
    hills.moveTo(0, horizon);
    for (let x = 0; x <= w + 6; x += 6) {
      hills.lineTo(x, horizon - u * (40 - 20 * j + 16 * Math.cos(x / (105 * u) + 2 * j)
        + 5 * Math.cos(x / (43 * u)) + rng() * 2));
    }
    hills.lineTo(w, horizon);
    paint(c, hills, j ? '#383D83' : '#635393');
  }
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) { c.translate(w, 0); c.scale(-1, 1); }
    for (let i = 0; i < 48; i++) {
      const x = rng() * w * 0.27, y = horizon - 10 * u;
      const size = u * (15 + rng() * 30) * (1.3 - x / w * 4);
      oval(c, x, y - size * 0.4, size * 0.48, size * 0.7, '#272F69');
    }
    oval(c, 0, horizon - 5 * u, w * 0.28, 14 * u, '#272F69');
    for (let i = 0; i < 16; i++) {
      const x = rng() * w * 0.2;
      oval(c, x, horizon - (8 + rng() * 17) * u, 1.6 * u, 2 * u, '#FFD682');
      oval(c, x, horizon + (15 + rng() * 15) * u, 4 * u, u, '#FFC58A8F');
    }
    c.restore();
  }
  for (let i = 0; i < 230; i++) {
    const x = rng() * w, y = horizon + rng() * (h - horizon);
    oval(c, x, y, (4 + rng() * 22) * u, (0.5 + rng() * 1.2) * u, i % 4 ? '#97DAFF32' : '#19266949');
  }
  for (let i = 0; i < 35; i++) {
    const y = rng();
    oval(c, moon.x + (rng() - 0.5) * 125 * u, horizon + y * 245 * u, (6 + rng() * 22) * u, 1.6 * u, '#FBE4BE42');
  }
  // Small groups of lily pads break up the open water beside a wide island.
  if (rect.x > 96 * u) {
    const leaf = new Path2D('M0 0L17 -4A18 9 0 1 0 17 4Z');
    for (const [x, y] of [[0.55, 0.43], [0.32, 0.76], [1.63, 0.55], [1.34, 0.81]]) {
      c.save();
      c.translate(x > 1 ? w - (x - 1) * rect.x : x * rect.x, h * y);
      c.scale(u, u);
      oval(c, 0, 4, 41, 11, null, 1.4, '#A9D1FC52');
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate([17, -19, 4][i], [-4, 0, 8][i]);
        c.rotate(i * 0.19);
        c.scale(i === 1 ? -1 : 0.79, 0.82);
        paint(c, leaf, i === 1 ? '#3CB48A' : '#257F81', 2.2, '#192D62');
        oval(c, -4, -4, 7, 1.2, '#7FE3C5A6');
        c.restore();
      }
      drawWildflower(c, -20, -5, 0.93, '#FFC5DD');
      c.restore();
    }
  }
}

// The soft coves leave room for the quays and the four outer houses.
const shoreline = new Path2D(
  'M65 64Q143 -1 295 28Q393 49 476 22Q557 3 683 31Q753 44 825 28' +
  'Q971 11 988 153Q998 223 970 296Q950 359 982 429Q1011 488 977 578' +
  'Q951 651 983 745Q1020 890 900 942Q835 974 722 956Q641 941 564 966' +
  'Q477 994 386 962Q330 940 215 962Q52 980 18 870Q-2 809 29 718' +
  'Q56 642 23 574Q-7 506 23 426Q54 356 27 278Q-12 144 65 64Z');

function meadow(c: Ctx, b: Board, level: LevelDef) {
  const { boardRect: rect, unit: u, project } = b;
  const rng = sceneryRandom(11 + level.level);
  const path = new Path2D();
  path.addPath(shoreline, new DOMMatrix([rect.w / 1000, 0, 0, rect.h / 1000, rect.x, rect.y]));
  c.save();
  c.translate(0, 18 * u);
  paint(c, path, '#16226199', 18 * u, '#12256442');
  paint(c, path, null, 9 * u, '#79DBFA8C');
  c.translate(0, -4 * u);
  paint(c, path, P.bankStoneShade, 6 * u);
  c.translate(0, -4 * u);
  paint(c, path, P.bankStone, 2 * u, '#AABACE');
  paint(c, path, null, 2 * u, '#414F74');
  c.translate(0, -6 * u);
  paint(c, path, P.meadowShade, 3 * u);
  c.translate(0, -5 * u);
  paint(c, path, P.meadowLight, 2 * u, '#94ED9A');
  c.restore();

  c.save();
  c.clip(path);
  const grass = c.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  grass.addColorStop(0, '#70DC75C9');
  grass.addColorStop(0.55, '#4ADE8080');
  grass.addColorStop(1, '#217E7DA1');
  c.fillStyle = grass;
  c.fillRect(rect.x, rect.y, rect.w, rect.h);
  for (let i = 0; i < 48; i++) {
    const x = rect.x + rng() * rect.w, y = rect.y + rng() * rect.h;
    const r = (12 + 60 * rng()) * u;
    const color = i % 3 ? '#86EFAC50' : '#15856820';
    oval(c, x, y, r, r * 0.45, color);
    oval(c, x + r, y + r * 0.12, r * 0.42, r * 0.24, color);
  }

  for (const cottage of level.cottages) {
    const p = project(cottage);
    const { mid, angle } = b.curves[cottage.nearEdgeIds[0]];
    const sign = Math.sign((p.x - mid.x) * Math.cos(angle) + (p.y - mid.y) * Math.sin(angle));
    const trail = new Path2D();
    trail.moveTo(p.x - 16 * b.cottage, p.y + 18 * b.cottage);
    trail.bezierCurveTo(p.x - 24 * b.cottage, p.y + 85 * b.cottage,
      mid.x + sign * Math.cos(angle) * 102 * u, mid.y + sign * Math.sin(angle) * 102 * u, mid.x, mid.y);
    paint(c, trail, null, 24 * u, '#A5BD65');
    paint(c, trail, null, 20 * u, '#F2D491');
    c.setLineDash([3 * u, 19 * u]);
    paint(c, trail, null, 4 * u, '#CE9B69A6');
    c.setLineDash([]);
  }
  const sprig = new Path2D('M-6 -5Q-3 -4 -3 0M0 -1Q0 -6 1 -8M4 -1L7 -4');
  for (let i = 0; i < 135; i++) {
    const p = project({ x: 0.04 + rng() * 0.92, y: 0.065 + rng() * 0.86 });
    c.save();
    c.translate(p.x, p.y);
    c.scale(u, u);
    if (i % 5 === 0) {
      drawWildflower(c, 0, 0, 0.76, i % 3 ? '#FFF9DB' : '#FFA4B6');
      drawWildflower(c, 10, 5, 0.46, '#FFEB82');
    } else if (i % 2) {
      paint(c, sprig, null, 2.4, '#2896579C');
    } else {
      oval(c, 0, 0, 3, 2, '#CBF68A');
      oval(c, 6, -3, 1.6, 1.2, '#CBF68A');
    }
    c.restore();
  }
  c.restore();
}

function carveCanals(c: Ctx, b: Board) {
  const { canal: w, unit: u } = b;
  const network = new Path2D();
  for (const curve of Object.values(b.curves)) network.addPath(curve.path);
  // Apply each bevel to the whole network before the next pass. Junctions
  // then open onto one continuous water surface, without crosswise seams.
  function layer(width: number, color: string, drop = 0) {
    c.save();
    c.translate(0, drop);
    paint(c, network, null, width, color);
    for (const { x, y } of Object.values(b.nodes)) {
      const r = width / 2 + w * 0.18;
      oval(c, x, y, r, r, color);
    }
    c.restore();
  }
  layer(w + 19 * u, '#2B9E66');
  layer(w + 13 * u, P.ink);
  layer(w + 8 * u, '#A6B4BC');
  layer(w + 7 * u, P.bankStone, u);
  layer(w, P.canalDeep, 2 * u);
  layer(w * 0.78, P.canalMid, 3 * u);
  layer(w * 0.68, '#3154B3', 3 * u);
}


interface Bubble extends Box {
  preview: JunctionPreview;
  anchor: Point;
  size: number;
}

function placeBubbles(b: Board, state: State, previews: JunctionPreview[], level: LevelDef): Bubble[] {
  const { bridge, boat, nodes, curves } = b;
  const origin = nodes[state.currentNodeId];
  const obstacles: Box[] = [{ x: origin.x, y: origin.y - b.lift[state.currentNodeId], w: boat * 106, h: boat * 89 }];
  const decks = Object.values(curves).map(({ mid, angle, edge }) => {
    obstacles.push({ x: mid.x, y: mid.y - 39 * bridge, w: 72 * bridge, h: 55 * bridge });
    return {
      id: edge.id, mid,
      span: [-36, 0, 36].map(offset => ({
        x: mid.x + Math.cos(angle) * offset * bridge, y: mid.y + Math.sin(angle) * offset * bridge,
        w: 43 * bridge, h: 46 * bridge,
      })),
    };
  });
  const houses = level.cottages.map(p => ({ ...b.project(p), w: b.cottage * 64, h: b.cottage * 62 }));
  const trees = level.trees.map(p => b.project(p));
  const docks = Object.values(nodes);

  // Search around each fork, reserving the enlarged hover footprint too.
  // This runs only when the dock, score or viewport changes.
  const span = (p: JunctionPreview) => distance(origin, curves[p.edgeId].mid);
  previews.sort((a, d) => span(a) - span(d));
  return previews.map(preview => {
    const curve = curves[preview.edgeId];
    const anchor = curve.at(curve.edge.from === state.currentNodeId ? 0.30 : 0.70);
    const crowded = previews.length > 2 || level.edges.length >= 8;
    const size = clamp(bridge * 21, b.ui * 17, b.ui * 25) * (crowded ? 0.94 : 1);
    const w = Math.min(vectorTextWidth(preview.deltaText, size) * (crowded ? 0.82 : 0.95) + size * 0.82, size * 6.4);
    const h = size * 1.54;
    const test = { ...anchor, w: w * 1.12 + 7 * b.ui, h: h * 1.12 + 7 * b.ui };
    let best = Infinity, pos = anchor;
    for (let iy = -16; iy <= 16; iy++) {
      for (let ix = -16; ix <= 16; ix++) {
        test.x = clamp(anchor.x + ix * size * 0.62, test.w / 2, b.width - test.w / 2);
        test.y = clamp(anchor.y + iy * size * 0.56, b.top + test.h / 2, b.bottom - test.h / 2);
        const dx = Math.max(0, Math.abs(test.x - anchor.x) - w / 2);
        const dy = Math.max(0, Math.abs(test.y - anchor.y) - h / 2);
        const gap = Math.hypot(dx, dy) / size;
        let cost = Math.abs(gap - 0.68) * 2 + distance(anchor, test) / size;
        const own = distance(test, curve.mid);
        cost += 0.57 * own / size;
        // Keep adjacent branches on their own side of a crowded fork.
        if (previews.length >= 3 && (test.x - origin.x) * Math.sign(curve.mid.x - origin.x) < size * 1.85) cost += 8;
        if (cost >= best) continue;
        if (obstacles.some(o => overlaps(test, o))) cost += 1000;
        if (cost >= best) continue;
        for (const deck of decks) {
          const same = deck.id === preview.edgeId;
          if (!same) cost += Math.max(0, own - distance(test, deck.mid)) * 2 / size;
          if (contains(test, deck.mid)) cost += same ? 6 : 18;
          if (deck.span.some(o => overlaps(test, o))) cost += crowded ? 2 : 8;
        }
        if (houses.some(o => overlaps(test, o))) cost += 1.8;
        if (trees.some(tree => contains(test, tree))) cost += 1.5;
        if (docks.some(n => contains(test, n))) cost += 6;
        if (cost < best) {
          pos = { x: test.x, y: test.y };
          best = cost;
        }
      }
    }
    obstacles.push({ ...test, ...pos });
    const tip = contains({ ...pos, w, h }, anchor) ? curve.mid : anchor;
    return { ...pos, anchor: tip, preview, w, h, size };
  });
}

function drawBubble(c: Ctx, bubble: Bubble, active: boolean) {
  const { x, y, w, h, size, anchor, preview } = bubble;
  c.save();
  c.translate(x, y);
  if (active) c.scale(1.12, 1.12);
  const dx = anchor.x - x, dy = anchor.y - y;
  const shape = new Path2D();
  shape.roundRect(-w / 2, -h / 2, w, h, h * 0.34);
  const vertical = Math.abs(dy) / h > Math.abs(dx) / w;
  const tx = vertical ? clamp(dx, -w * 0.29, w * 0.29) : Math.sign(dx) * (w / 2 - size * 0.16);
  const ty = vertical ? Math.sign(dy) * (h / 2 - size * 0.16) : clamp(dy, -h * 0.1, h * 0.1);
  const angle = Math.atan2(dy - ty, dx - tx);
  const tip = new Path2D();
  tip.moveTo(tx + (vertical ? -1 : 0) * size * 0.32, ty + (vertical ? 0 : -1) * size * 0.32);
  tip.lineTo(tx + Math.cos(angle) * size * 0.73, ty + Math.sin(angle) * size * 0.73);
  tip.lineTo(tx + (vertical ? 1 : 0) * size * 0.32, ty + (vertical ? 0 : 1) * size * 0.32);
  const fill = active ? '#FFE38B' : P.cream;
  c.save();
  c.translate(0, size * 0.16);
  paint(c, shape, '#0C163C61');
  c.restore();
  for (const item of [shape, tip]) paint(c, item, null, size * 0.25);
  if (active || preview.willExceedTarget) {
    for (const item of [shape, tip]) paint(c, item, null, size * 0.12, P.fireflyGold);
  }
  for (const item of [shape, tip]) paint(c, item, fill);
  drawVectorText(c, preview.deltaText, 0, 0, size,
    preview.bridge.op === 'mul' ? '#EDBCFF' : '#FFD575', w - size * 0.68);
  c.restore();
}

interface Control extends InteractiveTarget {
  w?: number;
  h?: number;
}
function control(id: NonNullable<Control['kind']>, label: string, x: number, y: number, radius: number, w?: number): Control {
  return { id, kind: id, label, x, y, radius, w, h: w && 2 * radius };
}

function controls(b: Board, state: State) {
  const { width: w, height: h, ui, top, bottom, compact } = b;
  const r = (compact ? 24 : 31) * ui;
  const right = w - r - (compact ? 13 : 21) * ui;
  const buttonY = h - 40 * ui;
  const hud = [
    control('ui_hint', 'Hint', right, buttonY, r),
    control('ui_undo', 'Undo', right - r * 2.42, buttonY, r),
    control('ui_mute', 'Sound', right, 41 * ui, r),
    control('ui_reset', 'Reset', right - r * 2.42, 41 * ui, r),
  ];
  const modal: Control[] = [];
  const panel = { x: w / 2, y: h / 2, w: 338 * ui, h: 196 * ui };
  if (state.status === 'charm_select') {
    const rad = Math.min(compact ? w * 0.193 : w * 0.134, 102 * ui);
    state.charmChoices.forEach((id, i) => {
      const x = w / 2 + (compact ? [ -1.17, 1.17, 0 ][i] : (i - 1) * 2.55) * rad;
      const y = h / 2 + (compact ? (i === 2 ? 1.67 : -0.53) : 0.34) * rad;
      modal.push({ id: 'charm:' + id, kind: 'charm_option', label: CHARMS[id].name, x, y, radius: rad });
    });
  } else if (state.status === 'won') {
    const captain = b.nodes[state.currentNodeId];
    const sideRoom = b.boardRect.x;
    if (sideRoom > panel.w + 25 * ui) {
      panel.x = w - sideRoom / 2;
    } else {
      panel.y = captain.y > h / 2 ? top + panel.h * 0.62 : bottom - panel.h * 0.62;
    }
    const y = panel.y + 61 * ui;
    modal.push(
      control('ui_next', state.level === state.maxLevels ? 'REPLAY' : 'NEXT', panel.x + 60 * ui, y, 25 * ui, 178 * ui),
      control('ui_reset', 'RETRY', panel.x - 97 * ui, y + 2 * ui, 21 * ui, 106 * ui),
    );
  } else if (state.status === 'lost') {
    panel.w = 355 * ui;
    panel.h = 70 * ui;
    panel.y = w < 933 * ui ? bottom - 39 * ui : h - 54 * ui;
    modal.push(
      control('ui_undo', 'UNDO', panel.x + 10 * ui, panel.y, 22 * ui, 100 * ui),
      control('ui_reset', 'RETRY', panel.x + 119 * ui, panel.y, 22 * ui, 97 * ui),
    );
  }
  return { hud, modal, panel };
}

function glossyButton(c: Ctx, item: Control, hovered: boolean) {
  const { id, label, x, y, w, h } = item;
  if (!w || !h) return;
  const [shade, face, light] = id === 'ui_next' ? ['#0C865B', '#24CA7D', '#77F399']
    : id === 'ui_undo' ? ['#6B33AC', '#AE63EF', '#DA95FF'] : ['#2052C4', '#388DEE', '#74D4FF'];
  c.save();
  c.translate(x, y);
  if (hovered) c.scale(1.05, 1.05);
  box(c, 0, h * 0.1, w, h, h / 2, '#40235366');
  box(c, 0, 0, w, h, h / 2, shade, h * 0.075);
  box(c, 0, -h * 0.06, w - h * 0.1, h * 0.8, h / 2, face);
  box(c, 0, -h * 0.23, w - h * 0.36, h * 0.36, h / 2, light);
  box(c, h * 0.53 - w / 2, -h * 0.29, h * 0.33, h * 0.075, h, '#FFFFFFB0');
  drawVectorText(c, label, 0, -h * 0.03, h * 0.54, '#FFFFFF', w * 0.8);
  c.restore();
}

const star = new Path2D('M-2 -19Q0 -23 2 -19L8 -8L19 -6Q23 -5 20 -2L12 6L14 18Q14 22 10 20L0 15L-11 20Q-15 22 -14 17L-12 6L-20 -2Q-24 -6 -19 -6L-7 -8Z');
function victoryStars(c: Ctx, earned: number, elapsed: number, panel: Box) {
  for (let i = 0; i < 3; i++) {
    const f = clamp((elapsed - i * 0.125) / 0.36);
    if (!f) continue;
    const scale = panel.h / 196 * (i === 1 ? 1.06 : 0.88) * (1 - (1 - f) ** 2 * (1 - 4.2 * f));
    c.save();
    c.translate(panel.x + (i - 1) * panel.w * 0.16, panel.y - panel.h * (i === 1 ? 0.157 : 0.13));
    c.scale(scale, scale);
    c.rotate((i - 1) * 0.14);
    paint(c, star, i < earned ? '#E18A16' : P.bankStoneShade, 3.5);
    if (i < earned) {
      c.scale(0.93, 0.9);
      c.translate(0, -1.5);
      paint(c, star, P.fireflyGold);
      paint(c, new Path2D('M-16 -4L-6 -6L0 -17L3 -6L-10 4Z'), '#FFF5B3');
      twinkle(c, 12, -8, 4 + 3 * pulse(elapsed * 7 + i), '#FFFFFF');
    }
    c.restore();
  }
}


function ambient(c: Ctx, b: Board, time: number) {
  const { width, height, boardRect: rect, unit: u } = b;
  const rng = sceneryRandom(615);
  for (let i = 0; i < 94; i++) {
    const x = rng() * width, y = rng() * (rect.y + rect.h * 0.09);
    if (y > rect.y && x > rect.x && x < width - rect.x) continue;
    const size = u * (0.7 + 1.8 * pulse(i + time * 2));
    const color = i % 3 ? '#FFFFFCB0' : '#FFE5A2';
    if (i % 5) oval(c, x, y, size * 0.62, size * 0.62, color);
    else twinkle(c, x, y, size * 2.2, color);
  }
  for (let i = 0; i < 32; i++) {
    const x = rng() * width;
    const y = rect.y + rect.h * 0.25 + rng() * (height - rect.y - rect.h * 0.25);
    if (y < rect.y + rect.h + u * 30 && x > rect.x - 30 * u && x < width - rect.x + 30 * u) continue;
    const f = (time * 0.36 + i * 0.41) % 1;
    c.save();
    c.globalAlpha = Math.sin(f * Math.PI) * 0.56;
    oval(c, x, y, (8 + 26 * f) * u, (1 + 5 * f) * u, null, 1.7 * u, '#9ED6FF');
    if (i % 2) twinkle(c, x + f * 9, y - 6 * u, 4.2 * u, P.cream);
    c.restore();
  }
  for (let i = 0; i < 4; i++) {
    const x = rect.x + rect.w * [0.21, 0.69, 0.31, 0.78][i] + u * 12 * Math.sin(time + i * 3);
    const y = rect.y + rect.h * (i < 2 ? 0.072 : 0.91) + u * 6 * Math.cos(time * 1.4 + i);
    halo(c, x, y, (20 + 6 * pulse(time * 4 + i)) * u, '#FFE38D96');
    drawFirefly(c, x, y, u * 0.88, time, i);
    twinkle(c, x - u * 10, y + u * 8, (1 + 3 * pulse(time * 3 + i)) * u, P.cream);
  }
}

function chevron(c: Ctx, curve: CanalCurve, t: number, reverse: boolean, size: number, color: string) {
  const p = curve.at(t);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(curve.heading(t) + (reverse ? Math.PI : 0));
  c.scale(size, size);
  const arrow = new Path2D('M-4 -6L3 0L-4 6');
  paint(c, arrow, null, 8, '#16255FA0');
  paint(c, arrow, null, 4.8, color);
  c.restore();
}

function water(c: Ctx, curve: CanalCurve, b: Board, time: number, seed: number) {
  const { unit: u, canal } = b;
  for (let i = 0; i < 8; i++) {
    const t = (i * 0.129 + time * (curve.edge.directed ? 0.31 : 0.061) + seed * 0.2) % 1;
    const p = curve.at(t);
    const a = curve.heading(t);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(a);
    c.translate(0, (i % 2 ? 1 : -1) * canal * (0.24 + 0.13 * Math.sin(i * 31 + time)));
    c.globalAlpha = Math.sin(t * Math.PI);
    oval(c, 0, 0, u * (5 + (i % 5) * 1.8), u * 1.4, i % 3 ? P.canalBright : 'rgba(147,197,253,0.38)');
    c.restore();
  }
}

function rapids(c: Ctx, curve: CanalCurve, u: number, time: number) {
  // Keep a moving pair visible on each side, even on a short canal.
  for (let i = 0; i < 4; i++) {
    const f = (time * 1.28 + i * 0.5) % 1;
    const t = (i < 2 ? 0.04 : 0.61) + f * 0.35;
    c.save();
    c.globalAlpha = Math.min(1, Math.sin(f * Math.PI) * 2);
    chevron(c, curve, t, false, 1.12 * u, i % 2 ? '#80F9FF' : '#FFE589');
    c.restore();
  }
}

function guide(c: Ctx, curve: CanalCurve, b: Board, time: number, from: string,
               mode: 'available' | 'hover' | 'hint' | 'back') {
  const u = b.unit;
  const reverse = from === curve.edge.to;
  const bright = mode !== 'available';
  const color = mode === 'back' ? '#DEB1FF' : mode === 'hover' ? '#FFFBAE' : P.fireflyGold;
  const flash = pulse(time * 5);
  c.save();
  if (bright) paint(c, curve.path, null, u * (15 + flash * 6), color + '39');
  c.setLineDash(bright ? [10 * u, 14 * u] : [5 * u, 12 * u]);
  c.lineDashOffset = time * (reverse ? 1 : -1) * (bright ? 38 : 19) * u;
  paint(c, curve.path, null, bright ? (4 + 2 * flash) * u : 2.5 * u, bright ? color : '#FFF8C9B5');
  if (bright) {
    c.setLineDash([]);
    for (const t of [0.26, 0.79]) {
      const f = t + 0.025 * Math.sin(time * 5);
      chevron(c, curve, reverse ? 1 - f : f, reverse, (1.25 + flash * 0.25) * u, color);
    }
  }
  c.restore();
}

function litCanal(c: Ctx, curve: CanalCurve, b: Board, time: number, seed: number) {
  const { unit: u, canal } = b;
  const size = 0.92 + 0.08 * Math.sin(time * 4 + seed);
  paint(c, curve.path, null, canal * 0.64 * size, '#FFD1661F');
  paint(c, curve.path, null, canal * 0.43 * size, 'rgba(255,209,102,0.32)');
  paint(c, curve.path, null, 15 * u * size, '#FFB6259C');
  paint(c, curve.path, null, 9 * u, P.fireflyGold);
  paint(c, curve.path, null, 3.6 * u, P.cream);
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.07 + i / 3 + seed * 0.71) % 1;
    const p = curve.at(t);
    const a = curve.heading(t);
    const d = (12 + Math.sin(time * 3 + i) * 5) * u * (i % 2 ? 1 : -1);
    drawFirefly(c, p.x - Math.sin(a) * d, p.y + Math.cos(a) * d, u, time, i + seed);
    twinkle(c, p.x, p.y, (2 + 4 * pulse(time * 4 + i)) * u, '#FFFFFF');
  }
}

interface Particle extends Point {
  vx: number;
  vy: number;
  age: number;
  life: number;
  color: string;
  size: number;
  firework: boolean;
}

interface Popup extends Point {
  age: number;
  label: string;
  color: string;
}

export class CanvasRenderer {
  private readonly ctx: Ctx;
  private readonly scenery = document.createElement('canvas');
  private board!: Board;
  private buttons!: ReturnType<typeof controls>;
  private bubbles: Bubble[] = [];
  private route?: ReturnType<typeof solveFromCurrentState>;
  private time = 0;
  private statusAge = 0;
  private lights: number[] = [];
  private crossed = new Map<string, number>();
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private shake = 0;
  private nextBurst = 0;
  private facing = 1;
  private glide?: { edgeId: string; start: number; end: number; age: number };
  private drag?: { edgeId: string; progress: number };
  private lean = 0;
  private hover?: string;
  private pressed?: string;
  private dragging = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly sim: GameSimulation) {
    // Thousands of small vector strokes per frame are expensive to dispatch
    // individually on software WebGL. Keep both layers on the 2D raster path.
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    this.resize();
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.scenery.width = Math.max(1, Math.round(dpr * width));
    this.canvas.height = this.scenery.height = Math.max(1, Math.round(dpr * height));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.lineCap = this.ctx.lineJoin = 'round';
    this.prepareBoard(Math.max(1, width), Math.max(1, height));
    this.updateControls();
  }

  private prepareBoard(width: number, height: number) {
    const level = this.sim.getCurrentLevel();
    this.board = layout(width, height, level);
    const c = this.scenery.getContext('2d', { alpha: false, willReadFrequently: true })!;
    c.setTransform(this.ctx.getTransform());
    c.lineCap = c.lineJoin = 'round';
    twilight(c, this.board);
    meadow(c, this.board, level);
    carveCanals(c, this.board);
    this.popups = [];
    this.particles = [];
  }

  private updateControls() {
    const s = this.sim.getState();
    this.buttons = controls(this.board, s);
    this.bubbles = placeBubbles(this.board, s, this.sim.getJunctionPreviews(), this.sim.getCurrentLevel());
  }

  private optimal() {
    const s = this.sim.getState();
    if (this.route === undefined) {
      this.route = solveFromCurrentState(this.sim.getCurrentLevel(), s.currentNodeId, s.visitedEdgeIds,
        s.score, s.moves, s.equippedCharms, s.startNodeId);
    }
    return this.route;
  }

  getOptimalRoute(): OptimalRoute {
    const route = this.optimal();
    const edgeIds = route?.edgeIds ?? [];
    return {
      edgeIds: [...edgeIds], score: route?.finalScore ?? this.sim.getState().score,
      edgeMidpoints: edgeIds.map(edgeId => ({ edgeId, ...this.board.curves[edgeId].mid })),
      nodePositions: Object.fromEntries(Object.entries(this.board.nodes).map(([id, p]) => [id, { ...p }])),
    };
  }

  getInteractiveTargets(): InteractiveTarget[] {
    const { modal, hud } = this.buttons;
    const s = this.sim.getState();
    const simple = ({ id, label, kind, x, y, radius }: Control) => ({ id, label, kind, x, y, radius });
    if (modal.length) return modal.map(simple);
    const first = this.optimal()?.edgeIds[0];
    const edges = this.sim.getAvailableOutgoingEdges().sort((a, b) => Number(b.id === first) - Number(a.id === first));
    const targets: InteractiveTarget[] = edges.map(edge => ({
      id: 'edge:' + edge.id, kind: 'edge', label: edge.bridge.label, ...this.board.curves[edge.id].mid,
      radius: this.board.canal * 0.46,
    }));
    return [...targets, ...hud.map(simple)];
  }

  get geometry() { return this.board; }

  controlAt(p: Point) {
    const { modal, hud } = this.buttons;
    const hit = (q: Control) => q.w && q.h
      ? contains({ ...q, w: q.w, h: q.h }, p) : distance(q, p) <= q.radius;
    const selected = modal.find(hit);
    if (selected) return selected.id;
    const { status, moves } = this.sim.getState();
    if (status === 'charm_select') return;
    const id = hud.find(hit)?.id;
    if ((id === 'ui_hint' && status !== 'playing') || (id === 'ui_undo' && moves === 0)) return;
    return id;
  }

  edgeLabelAt(p: Point) {
    const bubble = this.bubbles.find(q => contains(q, p));
    if (bubble) return bubble.preview.edgeId;
    const { bridge, curves } = this.board;
    return this.sim.getAvailableOutgoingEdges().find(({ id }) => {
      const { x, y } = curves[id].mid;
      return contains({ x, y: y - bridge * 39, w: bridge * 62, h: bridge * 47 }, p);
    })?.id;
  }

  setPointer(hover?: string, pressed?: string, dragging = false) {
    this.hover = hover;
    this.pressed = pressed;
    this.dragging = dragging;
    this.canvas.style.cursor = dragging ? 'grabbing' : hover ? 'pointer' : 'default';
    if (!dragging) this.setDragPreview();
  }

  setDragPreview(edgeId?: string, progress = 0) {
    if (edgeId !== this.drag?.edgeId) this.lean = 0;
    this.drag = edgeId ? { edgeId, progress } : undefined;
  }

  // Consume events synchronously. Several crossings can occur between frames.
  onAction(before: State) {
    const s = this.sim.getState(), event = s.lastEvent;
    this.route = undefined;
    if (before.level !== s.level) this.prepareBoard(this.board.width, this.board.height);
    if (before.status !== s.status || event.type === 'reset') this.statusAge = 0;
    if (event.type === 'reset' || event.type === 'start_change' || event.type === 'charm') {
      this.glide = undefined;
      this.facing = 1;
      this.shake = this.nextBurst = 0;
      this.crossed.clear();
      this.particles = [];
      this.popups = [];
      if (s.status !== 'charm_select') this.lights = [];
    } else if (event.edgeId) {
      const { edgeId } = event;
      const curve = this.board.curves[edgeId];
      const end = curve.edge.to === s.currentNodeId ? 1 : 0;
      const lean = this.drag?.edgeId === edgeId ? this.lean : 0;
      this.glide = { edgeId, start: end ? lean : 1 - lean, end, age: 0 };
      this.facing = (curve.b.x - curve.a.x) * (end ? 1 : -1);
      if (event.type === 'undo') {
        this.crossed.delete(edgeId);
        this.popups = [];
        this.particles = [];
        this.nextBurst = this.shake = 0;
      } else {
        this.crossed.set(edgeId, this.time);
        const mul = event.bridgeOp === 'mul';
        if (mul) this.shake = 0.16;
        const label = event.deltaLabel ?? curve.edge.bridge.label;
        const color = mul ? '#DEACFF' : event.bridgeOp === 'sub' ? '#BDE4FF' : P.fireflyGold;
        this.burst(curve.mid, false, color);
        this.popups.push({ ...curve.mid, age: 0, label: mul && !label.endsWith('⚡') ? label + '!' : label, color });
      }
    }
    this.setDragPreview();
    this.updateControls();
  }

  private burst(p: Point, firework: boolean, color: string) {
    const n = firework ? 25 : 14;
    const u = this.board.unit;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      const speed = (firework ? 150 : 100) * (0.6 + Math.random()) * u;
      this.particles.push({
        ...p, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 38 * u,
        age: 0, life: (firework ? 0.86 : 0.48) + Math.random() * 0.26, firework,
        size: (3 + Math.random() * 6) * u,
        color: i % 3 ? color : i % 2 ? P.cream : P.fireflyGold,
      });
    }
  }


  private drawNetwork(s: State) {
    const c = this.ctx, b = this.board, u = b.unit;
    const t = this.time;
    const intro = s.level === 1 && s.moves === 0 && s.status === 'playing';
    const hints = s.hintVisible ? s.hintEdgeIds : intro ? this.optimal()?.edgeIds.slice(0, 1) ?? [] : [];
    const available = this.sim.getAvailableOutgoingEdges();
    for (const [i, curve] of Object.values(b.curves).entries()) {
      water(c, curve, b, t, i);
      if (s.visitedEdgeIds.includes(curve.edge.id)) litCanal(c, curve, b, t, i);
    }
    for (const edge of available) {
      if (!hints.includes(edge.id)) {
        guide(c, b.curves[edge.id], b, t, s.currentNodeId, this.focused(edge.id) ? 'hover' : 'available');
      }
    }
    // The solver can return a full retry path for an unwinnable prefix.
    let from = s.moves && hints.some(id => s.visitedEdgeIds.includes(id)) ? s.startNodeId : s.currentNodeId;
    for (const id of hints) {
      const curve = b.curves[id];
      guide(c, curve, b, t, from, this.focused(id) ? 'hover' : 'hint');
      from = curve.edge.from === from ? curve.edge.to : curve.edge.from;
    }
    const back = s.steps.at(-1);
    if (back && this.drag?.edgeId === back.edgeId) {
      guide(c, b.curves[back.edgeId], b, t, s.currentNodeId, 'back');
    }
    for (const curve of b.bridges) {
      if (curve.edge.directed) rapids(c, curve, u, t);
    }
    for (const [id, p] of Object.entries(b.nodes)) {
      const current = id === s.currentNodeId;
      const hover = this.hover === 'node:' + id;
      const r = b.canal * 0.49;
      if (!s.visitedEdgeIds.length || current) {
        const f = (t * 0.77) % 1;
        c.save();
        c.globalAlpha = (1 - f) * (current || hover ? 0.96 : 0.62);
        oval(c, p.x, p.y, r * (0.8 + f * 0.7), r * (0.71 + f * 0.65), null, 3 * u, P.cream);
        c.restore();
        oval(c, p.x, p.y, r, r * 0.9, hover ? '#FFE67F54' : '#76D4FF1A', 2.2 * u,
          current || hover ? P.fireflyGold : '#9BDAFEB8');
      } else {
        oval(c, p.x, p.y, r, r * 0.9, null, u, '#8DCAFF55');
      }
    }
  }

  private focused(id: string) {
    return this.drag?.edgeId === id || this.hover === 'edge:' + id;
  }

  private drawVillage(s: State, dt: number) {
    const c = this.ctx, b = this.board, time = this.time;
    const level = this.sim.getCurrentLevel();
    level.trees.forEach((tree, i) => {
      const p = b.project(tree);
      drawCartoonTree(c, p.x, p.y, tree.scale * b.cottage, time, i);
    });
    level.cottages.forEach((house, i) => {
      const p = b.project(house);
      const lit = s.status === 'won' || house.nearEdgeIds.some(id => s.visitedEdgeIds.includes(id));
      const old = this.lights[i] ?? 0;
      const light = this.lights[i] = old + (Number(lit) - old) * (1 - Math.exp(-8 * dt));
      const opts = {
        scale: b.cottage, roofVariant: house.roofVariant, time, seed: i * 0.23, litProgress: light,
      };
      // Crossfade the unlit trim and windows as well as easing the sprite's glow.
      if (light < 0.99) drawVillageCottage(c, p.x, p.y, { ...opts, lit: false });
      if (light > 0.01) {
        c.save();
        c.globalAlpha = light;
        drawVillageCottage(c, p.x, p.y, { ...opts, lit: true });
        c.restore();
      }
    });
    for (const { edge, mid, angle } of b.bridges) {
      const age = time - (this.crossed.get(edge.id) ?? -Infinity);
      const popScale = age > 0.5 ? 1 : 1 + 0.43 * Math.exp(-6 * age) * Math.sin(21 * age);
      drawCartoonBridge(c, mid.x, mid.y, angle, {
        kind: edge.bridge.kind, label: edge.bridge.label, scale: b.bridge, time, popScale,
        visited: s.visitedEdgeIds.includes(edge.id), hovered: this.focused(edge.id),
      });
    }
  }

  private drawBoat(s: State, dt: number, lanternGlow: number) {
    const b = this.board, time = this.time;
    let pos = b.nodes[s.currentNodeId], bounce = 0, lift = b.lift[s.currentNodeId];
    if (this.glide) {
      const g = this.glide;
      const f = clamp((g.age += dt) / 0.22);
      const t = g.start + (g.end - g.start) * f * (2 - f);
      const curve = b.curves[g.edgeId];
      pos = curve.at(t);
      lift = b.lift[curve.edge.from] * (1 - t) + b.lift[curve.edge.to] * t;
      bounce = Math.sin(f * Math.PI) * 11;
      if (f === 1) this.glide = undefined;
    } else if (this.drag) {
      const curve = b.curves[this.drag.edgeId];
      const forward = curve.edge.from === s.currentNodeId;
      this.lean += (Math.min(0.27, this.drag.progress * 0.58) - this.lean) * (1 - Math.exp(-26 * dt));
      pos = curve.at(forward ? this.lean : 1 - this.lean);
      this.facing = (curve.b.x - curve.a.x) * (forward ? 1 : -1);
    }
    const mood = this.glide || (this.dragging && s.status === 'playing') ? 'speeding' : s.otterMood;
    const scale = b.boat * (mood === 'win' || mood === 'dizzy' ? 1.1 : 1);
    halo(this.ctx, pos.x, pos.y - lift, 73 * scale, '#FFE69069');
    drawOtterCaptain(this.ctx, pos.x, pos.y - lift, { scale, facing: this.facing, mood, time, lanternGlow, bounce });
  }

  private effects(s: State, dt: number) {
    const c = this.ctx, { width, height, unit: u } = this.board;
    if (s.status === 'won' && (this.nextBurst -= dt) <= 0) {
      const x = (Math.random() < 0.5 ? 0.12 : 0.7) + Math.random() * 0.18;
      this.burst({ x: x * width, y: height * (0.15 + 0.34 * Math.random()) }, true, tint[Math.floor(Math.random() * 4)]);
      this.nextBurst = 0.29;
    }
    c.save();
    this.particles = this.particles.filter(p => {
      const f = (p.age += dt) / p.life;
      if (f >= 1) return false;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.vy += dt * 198 * u;
      c.globalAlpha = clamp((1 - f) * 2);
      if (p.firework) {
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.075, p.y - p.vy * 0.075);
        c.strokeStyle = p.color;
        c.lineWidth = 3 * u;
        c.stroke();
      }
      twinkle(c, p.x, p.y, p.size * (1 - f * 0.6), p.color);
      return true;
    });
    this.popups = this.popups.filter(p => {
      const f = (p.age += dt) / 0.75;
      if (f >= 1) return false;
      c.globalAlpha = clamp((1 - f) * 3);
      const y = p.y - (23 + 91 * f) * u;
      drawVectorText(c, p.label, p.x, y, u * (35 + 9 * Math.sin(Math.PI * f)), p.color);
      return true;
    });
    c.restore();
  }

  private drawHud(s: State, muted: boolean, lanternGlow: number) {
    const { width, height, ui, compact } = this.board;
    const c = this.ctx, time = this.time;
    const longScore = compact && s.targetScore >= 100;
    const w = (compact ? (longScore ? 143 : 125) : 174) * ui;
    const center = compact ? width / 2 + (longScore ? 13 : 3) * ui : width / 2;
    const badgeW = (compact ? (longScore ? 98 : 108) : 171) * ui;
    const badgeH = (compact ? 39 : 50) * ui;
    drawHudLanternPill(c, w / 2 + (compact ? 9 : 20) * ui, 47 * ui, w, 77 * ui,
      { score: s.score, target: s.targetScore, progress: s.score / s.targetScore, time, lanternGlow });
    box(c, center, 46 * ui, badgeW, badgeH, badgeH, '#16184680');
    box(c, center, 41 * ui, badgeW, badgeH, badgeH, '#3B3B98', 4 * ui);
    box(c, center, 39 * ui, badgeW - 7 * ui, badgeH - 8 * ui, badgeH, '#5B5BC0');
    box(c, center, 42 * ui, badgeW - 10 * ui, badgeH - 13 * ui, badgeH, '#4949AD');
    drawVectorText(c, 'NIGHT ' + s.level, center, 41 * ui, (compact ? 19 : 27) * ui, '#FFFFFF', badgeW * 0.84);

    const radius = (compact ? 25 : 30) * ui;
    s.equippedCharms.forEach((charmId, i) => {
      const selected = s.steps.at(-1)?.triggeredCharms.includes(charmId);
      drawCharmMedallion(c, (1.5 + i * 2.33) * radius, height - 39 * ui, radius, {
        style: 'plaque', badge: CHARMS[charmId].badge, time, charmId, selected,
      });
    });
    for (const { x, y, radius, id } of this.buttons.hud) {
      const kind = id === 'ui_mute' ? (muted ? 'sound_off' : 'sound_on')
        : id === 'ui_reset' ? 'reset' : id === 'ui_undo' ? 'undo' : 'hint';
      drawComicButton(c, x, y, radius, {
        kind, hovered: this.hover === id, pressed: this.pressed === id, time,
        disabled: (kind === 'undo' && s.moves === 0) || (kind === 'hint' && s.status !== 'playing'),
      });
    }
  }

  private overlay(s: State) {
    if (s.status === 'playing') return;
    const { width, height, ui } = this.board;
    const { panel, modal } = this.buttons;
    const { x, y, w, h } = panel;
    const c = this.ctx;
    if (s.status === 'charm_select') {
      c.fillStyle = 'rgba(14, 21, 56, 0.78)';
      c.fillRect(0, 0, width, height);
      const header = modal[0].y - modal[0].radius - 71 * ui;
      drawVectorText(c, 'PICK A CHARM', width / 2, header, 44 * ui, P.fireflyGold, width * 0.88);
      modal.forEach((button, i) => {
        const id = s.charmChoices[i], hovered = this.hover === button.id;
        const px = button.x, py = button.y - (hovered ? 9 * ui : 0);
        const r = button.radius;
        halo(c, px, py, r * 1.55, CHARMS[id].accentColor + '90');
        for (let j = 0; j < 7; j++) {
          const a = j * TAU / 7 + this.time * 0.23 + i;
          twinkle(c, px + Math.cos(a) * r * 1.14, py + Math.sin(a) * r * 1.13,
            (3 + pulse(this.time * 4 + j) * 7) * ui, '#FFF7B8');
        }
        drawCharmMedallion(c, px, py, r, {
          style: 'medallion', time: this.time, badge: CHARMS[id].badge, charmId: id, hovered,
        });
      });
      return;
    }
    const win = s.status === 'won';
    const r = (win ? 33 : 35) * ui;
    box(c, x, y + 8 * ui, w, h, r, '#15153573');
    box(c, x, y, w, h, r, P.woodDark, 4.5 * ui);
    box(c, x, y - 3 * ui, w - 6 * ui, h - 9 * ui, r, '#EDAB5A');
    box(c, x, y - 2 * ui, w - 15 * ui, h - 17 * ui, r * 0.8, P.cream, 2 * ui, '#AC542D');
    const score = s.score + ' / ' + s.targetScore;
    if (win) {
      drawVectorText(c, s.level === s.maxLevels ? 'ALL 20 NIGHTS!' : 'NIGHT CLEAR!',
        x, y - 68 * ui, 30 * ui, P.fireflyGold, w * 0.88);
      victoryStars(c, s.starsEarned, this.statusAge, panel);
      drawVectorText(c, score, x, y + 12 * ui, 24 * ui, '#FFFFFF', w * 0.78);
    } else {
      drawVectorText(c, s.lossReason === 'score_short' ? score : 'STUCK!',
        x - 110 * ui, y, 21 * ui, '#FF9E86', 106 * ui);
    }
    for (const item of modal) glossyButton(c, item, this.hover === item.id);
  }

  render(dt: number, muted: boolean) {
    const c = this.ctx, b = this.board, s = this.sim.getState();
    this.time += dt;
    this.statusAge += dt;
    this.shake = Math.max(0, this.shake - dt);
    const lanternGlow = 0.4 + clamp(s.score / s.targetScore);
    c.save();
    if (this.shake) {
      const amount = this.shake * 20 * b.unit;
      c.fillStyle = P.canalDeep;
      c.fillRect(0, 0, b.width, b.height);
      c.translate(amount * Math.cos(this.time * 117), amount * Math.sin(this.time * 90));
    }
    c.drawImage(this.scenery, 0, 0, b.width, b.height);
    ambient(c, b, this.time);
    this.drawNetwork(s);
    this.drawVillage(s, dt);
    this.drawBoat(s, dt, lanternGlow);
    for (const bubble of this.bubbles) drawBubble(c, bubble, this.focused(bubble.preview.edgeId));
    this.effects(s, dt);
    c.restore();
    this.drawHud(s, muted, lanternGlow);
    this.overlay(s);
  }
}
