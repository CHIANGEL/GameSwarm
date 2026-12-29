import { CHAPTERS } from '../core/levels';
import { MAX_CHARMS, twinArmed } from '../core/charms';
import type { GameSimulation } from '../core/simulation';
import { destination, solveFromCurrentState } from '../core/solver';
import type {
  BridgeDef, CanalEdge, CharmId, CoreState, InteractiveTarget, JunctionPreview, LevelDef, LevelTag, Point2D as Point,
} from '../core/types';
import type { OptimalRoute } from '../debug/debugBridge';
import { OPENING_CHOICE, tutorialPath, type OnboardingSpotlight, type Tutorial } from '../tutorial';
import { Spotlight } from './spotlight';
import {
  BRIDGES, drawBridgeDeck, drawBridgeBadge, drawCartoonTree, drawCharmMedallion, drawComicButton, drawFirefly,
  drawDockAnchor, drawHudLanternPill, drawOtterCaptain, drawVillageCottage, drawChimneySmoke, drawWildflower,
  drawRuleIllustration,
} from './cartoonSprites';
import { PALETTE as P } from './palette';
import { drawVectorText, vectorTextWidth } from './vectorText';

type Ctx = CanvasRenderingContext2D;
type State = Readonly<CoreState>;
type Box = Point & { w: number; h: number }; // Center and full dimensions.
const REVEAL_DELAY = 0.26;
export const DOCK_HOLD_MS = 450;
const SETTLE_SEC = 0.12;
const CHARM_WELCOME = 1.6;
const CHARM_FLIGHT = 0.55;
const BEAT = 0.14;
const FORMULA_HEIGHT = 44;
const THUMB_RADIUS = 48;
const DOCK_BADGE_HEIGHT = 40;
const TAU = Math.PI * 2;
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const contains = (b: Box, p: Point) => Math.abs(b.x - p.x) <= b.w / 2 && Math.abs(b.y - p.y) <= b.h / 2;
const overlaps = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
const boxDistance = (b: Box, p: Point) => Math.hypot(
  Math.max(0, Math.abs(p.x - b.x) - b.w / 2), Math.max(0, Math.abs(p.y - b.y) - b.h / 2));
const pulse = (t: number) => (1 + Math.sin(t)) / 2;
const tint = [P.fireflyGold, P.coralBridge, P.berryLight, P.meadowLight, P.cream];
const IMPACT_SEC = 0.48;
const SWEEP_SEC = 0.52;
const MAX_PARTICLES = 240;

// Four eased legs, sampled from the crossing timestamp even on a slow frame.
function jellyScale(age: number) {
  if (age >= IMPACT_SEC) return 1;
  const ease = (t: number) => t * t * (3 - 2 * t);
  if (age < 0.08) return 1 + 0.38 * ease(age / 0.08);
  if (age < 0.2) return 1.38 - 0.50 * ease((age - 0.08) / 0.12);
  if (age < 0.32) return 0.88 + 0.24 * ease((age - 0.2) / 0.12);
  return 1.12 - 0.12 * ease((age - 0.32) / 0.16);
}

function hitFlash(age: number) {
  return clamp((0.12 - age) / 0.09);
}

export function isAlternateDock(s: State, id: string, level: LevelDef) {
  if (s.status !== 'playing' || s.moves || id === s.startNodeId || !s.validStartNodeIds.includes(id)) {
    return false;
  }
  // Keep docks reachable in one crossing as sail destinations, consistent with Night 1.
  return !level.edges.some(e =>
    (e.from === s.currentNodeId && e.to === id) || (!e.directed && e.to === s.currentNodeId && e.from === id));
}

function bridgesLeft(s: State) {
  return s.status === 'playing' && s.score >= s.targetScore ? s.totalEdges - s.visitedEdgeIds.length : 0;
}

// A restored master win proves its own goal even in older checkpoints
// that only saved the completed route.
function crownGoal(s: State) {
  return s.isMasterDock ? s.score : s.masteryTargetScore;
}

function bridgeLabel(sim: GameSimulation, bridge: BridgeDef) {
  const s = sim.getState();
  if (bridge.op !== 'mul' || !s.equippedCharms.includes('twin_windmill')) return bridge.label;
  const { edges, legacyCharms } = sim.getCurrentLevel();
  const multiplied = edges.some(e => e.bridge.op === 'mul' && s.visitedEdgeIds.includes(e.id));
  return twinArmed(s.moves, multiplied, legacyCharms) ? '×' + (bridge.value + 1) : bridge.label;
}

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
  deck: Point;
  deckT = 0.5;
  get angle() { return this.heading(this.deckT) + Math.PI / 2; }
  private readonly samples: Point[];
  private readonly arc = [0];
  readonly length: number;

  constructor(readonly edge: CanalEdge, readonly a: Point, readonly ctrl: Point, readonly b: Point) {
    this.path.moveTo(a.x, a.y);
    this.path.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
    this.samples = Array.from({ length: 64 }, (_, i) => this.quadratic(i / 63));
    for (let i = 1; i < this.samples.length; i++) {
      this.arc.push(this.arc[i - 1] + distance(this.samples[i - 1], this.samples[i]));
    }
    this.length = this.arc.at(-1)!;
    this.mid = this.at(0.5);
    this.deck = this.mid;
  }

  private quadratic(t: number): Point {
    const u = 1 - t;
    const { a, ctrl, b } = this;
    return {
      x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y,
    };
  }

  // Only this lookup converts distance along the water back to a Bézier parameter.
  private parameter(progress: number) {
    const px = clamp(progress) * this.length;
    let lo = 0, hi = this.arc.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (this.arc[mid] < px) lo = mid;
      else hi = mid;
    }
    return (lo + (px - this.arc[lo]) / (this.arc[hi] - this.arc[lo])) / (this.arc.length - 1);
  }

  at(progress: number) {
    return this.quadratic(this.parameter(progress));
  }

  // De Casteljau subdivision gives the exact wake from either bank to the boat.
  wake(progress: number, fromEnd: boolean) {
    const t = this.parameter(progress), p = this.quadratic(t);
    const start = fromEnd ? this.b : this.a, f = fromEnd ? 1 - t : t;
    const path = new Path2D();
    path.moveTo(start.x, start.y);
    path.quadraticCurveTo(start.x + f * (this.ctrl.x - start.x), start.y + f * (this.ctrl.y - start.y), p.x, p.y);
    return path;
  }

  heading(progress: number) {
    const t = this.parameter(progress);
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
        t = (this.arc[i - 1] + f * (this.arc[i] - this.arc[i - 1])) / this.length;
      }
    }
    return { dist, progress: this.edge.from === from ? t : 1 - t };
  }
}

// Keep the logical halfway point for tracking and QA. Only move the
// illustration along its own curve, minimizing collisions with nearby decks.
function staggerDecks(curves: CanalCurve[], width: number) {
  const spacing = width * 0.92;
  const crowded = curves.filter(a => curves.some(b => b !== a && distance(a.mid, b.mid) < spacing));
  for (let pass = 0; pass < 3; pass++) {
    for (const curve of crowded) {
      let best = Infinity;
      for (const t of [0.5, 0.45, 0.55, 0.4, 0.6]) {
        const candidate = curve.at(t);
        let cost = Math.abs(t - 0.5) * spacing;
        for (const other of curves) {
          if (other !== curve) cost += Math.max(0, spacing - distance(candidate, other.deck)) ** 2;
        }
        if (cost < best) {
          best = cost;
          curve.deckT = t;
          curve.deck = candidate;
        }
      }
    }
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
  const hitScale = unit * (1.15 - density * 0.23);
  const bridge = hitScale * (width < 520 && level.edges.length >= 8 ? 0.87 : 1);
  if (width < 520) staggerDecks(Object.values(curves), hitScale * 112);
  const canal = unit * (69 - density * 19);
  const boat = unit * (1.2 - density * 0.22);
  const hero = boat * 1.12; // Keep the original dock and drag hit areas.
  const cottage = unit * (1.1 - density * 0.25);
  // The captain's origin is at the waist. Where a bridge rises immediately
  // below a dock, align the waterline (rather than the waist) with the dock.
  const lift: Record<string, number> = {};
  for (const [id, node] of Object.entries(nodes)) {
    lift[id] = 6 * hero;
    for (const { deck: mid } of Object.values(curves)) {
      const dy = mid.y - 39 * bridge - node.y;
      if (dy > 0 && Math.abs(mid.x - node.x) < 51 * hero + 31 * bridge) {
        lift[id] = clamp(40 * hero + 23 * bridge - dy, lift[id], 39 * hero);
      }
    }
  }
  const bridges = Object.values(curves).sort((a, b) => a.deck.y - b.deck.y);
  // Reserve the entire sign, including its tail, hover growth and check mark.
  const signs = bridges.map(({ deck }) => ({
    x: deck.x, y: deck.y - 35 * bridge, w: 84 * bridge, h: 66 * bridge,
  }));
  // Honeycomb Quay has room to keep even enlarged previews clear of scenery.
  const horizontalFork = level.level === 2 && level.nodes.length === 4;
  const previewScenery = horizontalFork ? [
    ...level.cottages.map(p => ({ ...project(p), w: cottage * 80, h: cottage * 86 })),
    ...level.trees.map(p => ({ ...project(p), w: cottage * p.scale * 58, h: cottage * p.scale * 68 })),
  ] : [];
  const topHeaderSafeY = top + 16 + 4 * unit; // HUD clearance plus screen shake
  const faceGap = Math.max(50, 39 * hero); // head turn, rocking and idle bob
  return { level, width, height, ui, compact, top, bottom, topHeaderSafeY, faceGap, boardRect, project, nodes,
    curves, bridges, signs, horizontalFork, previewScenery, unit, bridge, hitScale, canal, boat, hero, cottage, lift };
}
type Board = ReturnType<typeof layout>;

// Seed the landscape independently of frame rate, input and particle bursts.
function sceneryRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Sky, horizon and open water are cached with the board. Keep the
// playable canals and bridge swatches identical across all four chapters.
const twilightColors = [
  [P.skyTop, '#6964B5', '#F5A3AC', '#5369C6', '#2847A0', P.canalDeep],
  ['#102D72', '#1774A4', '#69EADC', '#288EC2', '#0D607F', '#143675'],
  ['#19144F', '#483980', '#BD94FF', '#574DAD', '#373278', '#211E5E'],
  ['#411B74', '#9955B0', '#FFBE5F', '#8C569D', '#54378C', '#312464'],
];

function twilight(c: Ctx, b: Board) {
  const { width: w, height: h, boardRect: rect, unit: u } = b;
  const horizon = rect.y + rect.h * 0.19;
  const rng = sceneryRandom(117);
  const sky = c.createLinearGradient(0, 0, 0, h);
  const chapter = b.level.chapter;
  const colors = twilightColors[chapter - 1];
  const stops = [0, horizon / h * 0.7, horizon / h, horizon / h + 0.002, 0.64, 1];
  stops.forEach((stop, i) => sky.addColorStop(stop, colors[i]));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  if (chapter === 4) {
    for (const side of [0.13, 0.87]) halo(c, w * side, horizon, horizon, '#FFB13FD9');
  }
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
  const sheen = ['#97DAFF32', '#88FFF78C', '#ABA3FF59', '#FFC47666'][chapter - 1];
  for (let i = 0; i < 230; i++) {
    const x = rng() * w, y = horizon + rng() * (h - horizon);
    oval(c, x, y, (4 + rng() * 22) * u, (0.5 + rng() * 1.2) * u, i % 4 ? sheen : '#19266949');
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
  const light = ['#70DC75C9', '#42DED8DF', '#83A7F6DF', '#FFCC56DA'][level.chapter - 1];
  grass.addColorStop(0, light);
  grass.addColorStop(0.55, '#4ADE8080');
  grass.addColorStop(1, ['#217E7DA1', '#097B9AC4', '#3F56B7C6', '#87519FB9'][level.chapter - 1]);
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
    const { deck: mid, angle } = b.curves[cottage.nearEdgeIds[0]];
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

function launchTag(b: Board, dock: Point): Box {
  const u = b.unit, r = b.canal * 0.49;
  const tag = { x: dock.x, y: dock.y - 1.08 * r - 14 * u, w: 60 * u, h: 22 * u };
  // On tight bends the next deck can be directly above the ring.
  const nearby = b.bridges.find(({ deck }) => boxDistance(tag, deck) < 32 * b.bridge);
  if (nearby) tag.x += Math.sign(dock.x - nearby.deck.x) * r;
  return tag;
}

function placeBubbles(b: Board, state: State, previews: JunctionPreview[], level: LevelDef, coach?: Coach): Bubble[] {
  const { bridge, hero, nodes, curves } = b;
  const origin = nodes[state.currentNodeId];
  const obstacles: Box[] = [{ x: origin.x, y: origin.y - b.lift[state.currentNodeId], w: hero * 112, h: hero * 95 }];
  // Keep the approach to the last two bridges clear of the formula.
  if (coach?.step === 3 && state.moves === 2 && !coach.back && previews.length === 1 && !b.compact) {
    const curve = curves[previews[0].edgeId];
    obstacles.push({ ...curve.at(0.22), w: 110 * bridge, h: 123 * bridge });
  }
  // Reserve the preview before hover so the clickable formulas stay still.
  for (const id of state.validStartNodeIds) {
    if (!isAlternateDock(state, id, level)) continue;
    const dock = nodes[id];
    obstacles.push({ ...dock, w: b.canal, h: b.canal }, launchTag(b, dock));
  }
  const decks = Object.values(curves).map(({ deck: mid, angle, edge }) => {
    obstacles.push({ x: mid.x, y: mid.y - 39 * bridge, w: 72 * bridge, h: 55 * bridge });
    if (edge.bridge.kind === 'div_whirlpool') {
      obstacles.push({ x: mid.x, y: mid.y + 20 * bridge, w: 82 * bridge, h: 54 * bridge });
    }
    // Keep the first current's direction visible beneath the four launch previews.
    if (level.level === 9 && edge.directed) {
      obstacles.push({ x: mid.x, y: mid.y + 10 * b.unit, w: 50 * b.unit, h: 50 * b.unit });
    }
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
  if (b.horizontalFork) {
    // Leave space for the speech tails even on the short portrait branches.
    const signs = b.signs.map(sign => ({ ...sign, h: sign.h + 8 * b.unit }));
    obstacles.push(...b.previewScenery, ...signs, ...decks.flatMap(d => d.span));
  }

  // Search around each fork, reserving the enlarged hover footprint too.
  // This runs only when the dock, score or viewport changes.
  const span = (p: JunctionPreview) => distance(origin, curves[p.edgeId].mid);
  previews.sort((a, d) => span(a) - span(d));
  return previews.map(preview => {
    const curve = curves[preview.edgeId];
    const anchor = curve.at(curve.edge.from === state.currentNodeId ? 0.30 : 0.70);
    const crowded = previews.length > 2 || level.edges.length >= 8;
    const size = clamp(bridge * 21, b.ui * 17, b.ui * 25) * (crowded ? 0.94 : 1);
    const w = Math.min(vectorTextWidth(preview.deltaText, size) * (crowded ? 0.82 : 0.95) + size * 0.82, size * (preview.breakdown.length > 1 ? 8.7 : 6.4));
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
        const own = distance(test, curve.deck);
        cost += 0.57 * own / size;
        // The horizontal fork fans vertically, with all three decks on the same side.
        if (!b.horizontalFork && previews.length >= 3 &&
            (test.x - origin.x) * Math.sign(curve.mid.x - origin.x) < size * 1.85) cost += 8;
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
    // Reserve the speech tail too, so stacked previews don't point at one another.
    obstacles.push({ ...test, ...pos, h: test.h + size * (crowded && !b.compact ? 2 : 0.75) });
    const tip = contains({ ...pos, w, h }, anchor) ? curve.mid : anchor;
    return { ...pos, anchor: tip, preview, w, h, size };
  });
}

function dragFormula(b: Board, preview: JunctionPreview) {
  const text = preview.scoreBefore + ' ' + preview.deltaText;
  const w = Math.min(b.width - 16, Math.max(168 * b.ui, vectorTextWidth(text, 26 * b.ui) + 34 * b.ui));
  return { text, w, h: FORMULA_HEIGHT * b.ui };
}

function dragStrip(b: Board, s: State, preview: JunctionPreview, pointer: Point, buttons: ReturnType<typeof controls>) {
  const { text, w: preferred, h } = dragFormula(b, preview);
  // A high bridge can sit immediately under NIGHT. Prefer the gap before
  // Help when the whole calculation fits alongside the crown counter.
  const { counter, night, hud } = buttons;
  const top = b.top + h / 2;
  const above = pointer.y - THUMB_RADIUS - 20 - h / 2;
  if (!b.compact && (s.masteryTargetScore !== null || above < top)) {
    const help = hud.find(q => q.id === 'ui_help')!;
    const last = counter ?? night;
    const start = last.x + last.w / 2, end = help.x - help.radius;
    if (end - start >= preferred + 20 * b.ui) {
      const pill = { x: (start + end) / 2, y: help.y, w: preferred, h };
      return { text, pill, strip: pill, tags: [] };
    }
  }
  // Use the staggered, painted signs, including a little room for shake.
  const covered = b.compact ? b.bridges.filter(({ edge }, i) =>
    edge.id !== preview.edgeId && !s.visitedEdgeIds.includes(edge.id) &&
    (edge.from === s.currentNodeId || edge.to === s.currentNodeId) &&
    distance(pointer, b.signs[i]) < THUMB_RADIUS + b.signs[i].w / 2
  ).sort((a, d) => a.deck.x - d.deck.x) : [];
  // Leave room for the gold outline when the local bubble cannot fit.
  const slot = 68 * b.ui;
  const left = covered.filter(q => q.deck.x < pointer.x).length * slot;
  const right = covered.length * slot - left;
  const w = Math.min(preferred, b.width - 16 - left - right);
  // Keep the active calculation centered whenever both margins have room.
  const x = clamp(b.width / 2, 8 + w / 2 + left, b.width - 8 - w / 2 - right);
  // Switch to the lower strip when the thumb would cover the upper one.
  const y = above < top - 12 ? b.bottom - h / 2 : top;
  const strip = { x: x + (right - left) / 2, y, w: w + left + right, h };
  const tags = covered.map(({ edge, deck }, i) => ({
    bridge: edge.bridge, x: x - left + (i + 0.5) * slot + (deck.x < pointer.x ? -w : w) / 2,
  }));
  return { text, pill: { x, y, w, h }, strip, tags };
}

function clearThumb(b: Board, bubble: Bubble, pointer: Point, others: Bubble[], pill: Box,
                    captain: Box, popups: Popup[], shiftedSigns: Box[]) {
  const pad = THUMB_RADIUS + 12;
  // Include the scaled speech tail, border and shadow in every clearance test.
  const w = bubble.w * 1.12 + 2 * bubble.size, h = bubble.h * 1.12 + 2 * bubble.size;
  const candidates = [
    bubble,
    { x: bubble.x, y: pointer.y - pad - h / 2 },
    { x: bubble.x, y: pointer.y + pad + h / 2 },
    { x: pointer.x - pad - w / 2, y: bubble.y },
    { x: pointer.x + pad + w / 2, y: bubble.y },
  ];
  let pos: Bubble | undefined, best = Infinity;
  for (const p of candidates) {
    const x = clamp(p.x, w / 2 + 5, b.width - w / 2 - 5);
    const y = clamp(p.y, b.top + h / 2, b.bottom - h / 2);
    const rect = { x, y, w, h };
    const padded = previewBounds({ ...bubble, x, y }, b.unit);
    if (boxDistance(rect, pointer) < pad || overlaps(pill, rect) || overlaps(captain, rect) ||
        b.signs.some(sign => overlaps(sign, rect)) || shiftedSigns.some(sign => overlaps(sign, rect)) ||
        b.previewScenery.some(o => overlaps(o, rect)) ||
        others.some(q => q !== bubble && overlaps(q, rect)) ||
        popups.some(p => overlaps(sweptBox(p.lane), padded))) continue;
    const cost = distance(rect, bubble);
    if (cost < best) {
      pos = { ...bubble, x, y };
      best = cost;
    }
  }
  return pos;
}

function formulaPill(c: Ctx, rect: Box, text: string, gold: boolean) {
  const { x, y, w, h } = rect;
  box(c, x, y + h * 0.11, w, h, h / 2, '#131B4C70');
  box(c, x, y, w, h, h / 2, gold ? P.fireflyGold : P.cream, h * 0.09);
  box(c, x, y, w - h * 0.16, h * 0.84, h / 2, gold ? '#A65128' : '#443982');
  drawVectorText(c, text, x, y, h * 0.58, gold ? '#FFF196' : '#FFFFFF', w - 0.58 * h);
}

function charmRibbon(c: Ctx, b: Board, from: Point, to: Point, progress: number, time: number) {
  // Sweep out from the medallion and curl down toward the rack. Even a
  // medallion directly above its plaque gets a visible sideways arc.
  const u = b.ui;
  const x = from.x * b.width, y = from.y * b.height;
  const bend = Math.max(12 * u, (x + to.x) / 2 - Math.max(126 * u, (x - to.x) * 0.4));
  const at = (t: number) => ({
    x: x * (1 - t) ** 2 + 2 * bend * t * (1 - t) + to.x * t * t,
    y: y + (to.y - y) * t * t,
  });
  const head = progress * progress * (3 - 2 * progress);
  const tail = Math.max(0, (progress - 0.45) / 0.55);
  const a = at(tail), p = at(head);
  const path = new Path2D();
  path.moveTo(a.x, a.y);
  // Recover the control point for this slice from its midpoint.
  const mid = at((tail + head) / 2);
  path.quadraticCurveTo(2 * mid.x - (a.x + p.x) / 2, 2 * mid.y - (a.y + p.y) / 2, p.x, p.y);
  const glow = c.createLinearGradient(a.x, a.y, p.x, p.y);
  glow.addColorStop(0, '#FFB32900');
  glow.addColorStop(0.65, '#FFBD2E');
  glow.addColorStop(1, '#FFFFAD');
  c.save();
  c.strokeStyle = glow;
  for (const width of [22, 12, 6]) {
    c.globalAlpha = width === 6 ? 1 : 0.28;
    c.lineWidth = width * u;
    c.stroke(path);
  }
  paint(c, path, null, 2 * u, '#FFFFD6CB');
  for (let i = 1; i <= 7; i++) {
    const q = at(head - (head - tail) * i / 8);
    const offset = Math.sin(i * 17 + time * 10) * 13 * u;
    twinkle(c, q.x + offset, q.y - offset, (8 - i * 0.6) * u, i % 2 ? P.fireflyGold : P.cream);
  }
  halo(c, p.x, p.y, 42 * u, '#FFDF42FF');
  drawFirefly(c, p.x, p.y, 2.15 * u, time, 0);
  c.restore();
}

function drawBubble(c: Ctx, bubble: Bubble, active: boolean, welcome: number) {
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
    preview.bridge.op === 'mul' ? '#EDBCFF' : preview.bridge.op === 'div' ? BRIDGES.div_whirlpool.top : '#FFD575',
    w - size * 0.68);
  if (welcome && preview.breakdown.some(beat => beat.charmId)) {
    const x = w / 2 - size * 0.2, y = -h / 2 + size * 0.1;
    const r = size * (0.19 + welcome * 0.09);
    halo(c, x, y, r * 2.6, '#FFDA50E6');
    oval(c, x, y, r, r, P.fireflyGold, size * 0.09);
    twinkle(c, x, y, r, '#FFFFFF');
  }
  c.restore();
}

interface Control extends InteractiveTarget {
  w?: number;
  h?: number;
  drawnY?: number;
}

function charmCard(b: Board, tag: Control): Box {
  const w = 246 * b.ui, h = 84 * b.ui;
  return {
    x: clamp(tag.x, w / 2 + 10 * b.ui, b.width - w / 2 - 10 * b.ui),
    y: tag.y - tag.radius * 1.35 - 19 * b.ui - h / 2, w, h,
  };
}

function drawCharmCard(c: Ctx, b: Board, tag: Control) {
  const { x, y, w, h } = charmCard(b, tag);
  const u = b.ui;
  const tip = new Path2D();
  tip.moveTo(tag.x - 12 * u, y + h / 2 - 4 * u);
  tip.lineTo(tag.x, y + h / 2 + 13 * u);
  tip.lineTo(tag.x + 12 * u, y + h / 2 - 4 * u);
  box(c, x, y + 5 * u, w, h, 17 * u, P.woodDark, 3 * u);
  paint(c, tip, '#EDAB5A', 3 * u);
  box(c, x, y, w, h, 17 * u, '#EDAB5A', 3 * u);
  box(c, x, y, w - 13 * u, h - 13 * u, 12 * u, '#FFE7A7', 2 * u, P.woodMid);
  box(c, x, y - 15 * u, w - 17 * u, 34 * u, 10 * u, P.cream);
  // Keep a short bonus with its rule, and a worked equation together.
  const split = tag.label.includes(': +') && tag.label.includes(' (')
    ? tag.label.indexOf(' (') : tag.label.indexOf(':') + 1;
  const [rule, example] = split ? [tag.label.slice(0, split), tag.label.slice(split).trim()] : tag.label.split(' · ');
  drawVectorText(c, rule, x, y - 15 * u, 21 * u, P.fireflyGold, w - 32 * u);
  drawVectorText(c, example, x, y + 16 * u, 23 * u, '#FFFFFF', w - 32 * u);
}

function control(id: NonNullable<Control['kind']>, label: string, x: number, y: number, radius: number, w?: number): Control {
  return { id, kind: id, label, x, y, radius, w, h: w && 2 * radius };
}

function coachLayout(b: Board, cue: NonNullable<ReturnType<Tutorial['cue']>>) {
  const { compact, width, ui } = b;
  // Keep the short landscape band above the high bridge on Twin Sails.
  const tight = compact && b.level.level === 3 && b.signs[0].y - b.signs[0].h / 2 < 144 * ui;
  const lines = compact && !tight && !cue.step ? cue.text.replace(': ', ':\n').split(/ · |\n| (?=HURTS)/) : [cue.text];
  const h = (tight ? 28 : lines.length > 1 ? 54 : compact ? 42 : 34) * ui;
  const inset = !compact && width < 906 * ui ? 122 : 9;
  const w = Math.min(width - inset * 2 * ui, vectorTextWidth(cue.text, 18 * ui) + 102 * ui);
  const x = width / 2, y = (tight ? 101 : lines.length > 1 ? 119 : compact ? 114 : 81) * ui;
  const skip = control('ui_tutorial_skip', 'SKIP', x + w / 2 - 35 * ui, y, h / 2, 66 * ui);
  return { ...cue, x, y, w, h, skip, lines };
}

type Coach = ReturnType<typeof coachLayout>;

function drawCoach(c: Ctx, b: Board, coach: Coach, choosing: boolean, hover?: string) {
  const { x, y, w, h, skip, text } = coach;
  const u = b.ui, inset = 5 * u;
  box(c, x, y + 3 * u, w, h, h / 2, '#171C4299');
  box(c, x, y, w, h, h / 2, P.fireflyGold, 3 * u);
  box(c, x, y, w - 6 * u, h - 6 * u, h / 2, '#30346E');
  const size = (b.compact ? 16 : 18) * u;
  const left = x - w / 2 + 13 * u;
  const room = w - 89 * u;
  if (choosing) {
    // Keep SKIP under the same fingertip when the question becomes Step 1.
    drawVectorText(c, OPENING_CHOICE.text, left + room / 2, y, (b.compact ? 26 : 22) * u, '#FFE875', room);
  } else if (coach.lines.length > 1) {
    coach.lines.forEach((line, i) => drawVectorText(c, line, left + room / 2, y + (i ? 10 : -10) * u,
      17 * u, i ? '#FFFFFF' : P.fireflyGold, room));
  } else {
    const label = coach.step && !coach.back ? text.slice(0, text.indexOf('·') + 1) : '';
    const prefix = label ? Math.min(vectorTextWidth(label, size), room * 0.26) : 0;
    if (label) drawVectorText(c, label, left + prefix / 2, y, size, P.fireflyGold, prefix);
    drawVectorText(c, text.slice(label.length), left + (room + prefix) / 2, y, size, '#FFFFFF', room - prefix);
  }
  box(c, skip.x, y, 60 * u, h - 2 * inset, h / 2, hover === skip.id ? '#FFFFFF' : '#FFE495');
  drawVectorText(c, 'SKIP', skip.x, y, 15 * u, P.ink, 46 * u, false);
}

function controls(b: Board, sim: GameSimulation, tutorial: Tutorial, debutDismissed: boolean) {
  const state = sim.getState();
  const charms = sim.getEquippedCharmDefs(), choices = sim.getCharmChoiceDefs();
  const { width: w, height: h, ui, top, bottom, compact } = b;
  const r = (compact ? 24 : 31) * ui;
  const right = w - r - (compact ? 13 : 21) * ui;
  const buttonY = h - 40 * ui;
  const side = !compact && w >= 906 * ui;
  const special = state.levelTag !== 'normal';
  const underNight = !side && (bridgesLeft(state) > 0 || overdrive(state));
  const splitRow = !side && special && (!compact || underNight);
  const tuck = !side && (state.totalCrowns > 0 || splitRow);
  const topY = (tuck ? 31 : 41) * ui, topR = side ? r : 18.5 * ui;
  const topRight = side ? right : w - topR - 10 * ui;
  const spacing = topR * (side ? 2.42 : 2.3);
  const help = control('ui_help', 'HOW TO PLAY', topRight - spacing * 2, topY, topR);
  const counter = !state.totalCrowns ? undefined : {
    x: splitRow ? w - 38 * ui : tuck ? topRight - spacing : w / 2 + 167 * ui, y: (tuck ? 72 : 41) * ui,
    w: (splitRow ? 57 : tuck ? 69 : 84) * ui, h: (tuck ? 22 : 37) * ui,
  };
  const target = crownGoal(state) ?? state.targetScore;
  const scoreW = (compact ? (target >= 100 ? 143 : 125) : 174) * ui;
  const stacked = underNight && bridgesLeft(state) > 0 && overdrive(state);
  const cue = !debutDismissed ? tutorial.cue(state) : undefined;
  const coach = cue && coachLayout(b, cue);
  const raised = !compact && coach;
  const gap = help.x - topR - (9 * ui + scoreW);
  // When score multipliers fill the center stack, the badge shares
  // the row under the sound controls with the career crown counter.
  const below = special && !splitRow && (!side || (w < 1060 * ui && !coach));
  const night = {
    x: compact ? 9 * ui + scoreW + gap / 2 : w / 2,
    y: (stacked ? 15 : underNight || below ? 26 : raised ? 31 : 41) * ui,
    w: compact ? Math.min(gap - 14 * ui, 116 * ui) : 216 * ui,
    h: (stacked ? 23 : underNight || below ? 42 : compact ? 49 : raised ? 44 : 50) * ui,
  };
  const specialPos = splitRow ? { x: w - (counter ? 104 : 71) * ui, y: 72 * ui, scale: counter ? 0.78 : 0.9 }
    : below ? { x: night.x, y: 66 * ui, scale: 0.92 }
    : { x: night.x - 164 * ui, y: night.y, scale: 1.08 };
  const levelsButton = control('ui_levels', 'SELECT NIGHT', night.x, night.y, night.h / 2, night.w);
  const hud = [
    control('ui_hint', 'Hint', right, buttonY, r),
    control('ui_undo', 'Undo', right - r * 2.42, buttonY, r),
    control('ui_haptics', 'Vibration', right - r * 4.84, buttonY, r * 0.91),
    control('ui_mute', 'Sound', topRight, topY, topR),
    control('ui_reset', 'Reset', topRight - spacing, topY, topR),
    help,
  ];
  const tagRadius = (compact ? 21 : 30) * ui;
  const tags: Control[] = charms.map(({ id, example }, i) => ({
    id: 'tag:' + id, kind: 'charm_tag', label: example,
    x: (1.48 + i * 2.35) * tagRadius, y: buttonY, radius: tagRadius,
  }));
  const rewind = state.hintMode === 'rewind' ? control('ui_rewind_hint',
    state.hintRewindCount === state.moves ? 'RESTART' : 'REWIND -' + state.hintRewindCount,
    w / 2, top + 22 * ui, 21 * ui, 165 * ui) : undefined;
  const tipLines = state.status === 'lost' ? strategyTip(b, state).split(/ · | (?=TO CROSS ALL)/) : [];
  const modal: Control[] = [];
  const dockBadge = state.status === 'won' && state.starsEarned === 3 &&
    (state.isMasterDock || state.alternateDockBestScore !== null);
  // Reserve the dock row even when there is no offer. Both hit testing and
  // painting use this same upper band, independent of where the boat stops.
  const panelHeight = (196 + DOCK_BADGE_HEIGHT) * ui;
  const panel = { x: w / 2, y: top + 24 * ui + panelHeight / 2, w: 338 * ui, h: panelHeight };
  if (state.status === 'charm_select') {
    const rad = Math.min(compact ? w * 0.193 : w * 0.134, 102 * ui, compact ? h / 8.1 : h / 5.4);
    choices.forEach(({ id, name }, i) => {
      const x = w / 2 + (compact ? [ -1.17, 1.17, 0 ][i] : (i - 1) * 2.55) * rad;
      const y = h / 2 + (compact ? (i === 2 ? 2.28 : -0.53) : 0.34) * rad;
      modal.push({ id: 'charm:' + id, kind: 'charm_option', label: name, x, y, radius: rad });
    });
  } else if (state.status === 'won') {
    const y = panel.y + panel.h / 2 - 37 * ui;
    modal.push(
      control('ui_next', state.level === state.maxLevels ? 'REPLAY' : 'NEXT', panel.x + 60 * ui, y, 25 * ui, 178 * ui),
      control('ui_reset', 'RETRY', panel.x - 97 * ui, y + 2 * ui, 21 * ui, 106 * ui),
    );
    if (dockBadge && state.alternateDockNodeId) {
      const label = (compact ? 'NEXT: OTHER DOCK ' : 'NEXT CHALLENGE · OTHER DOCK: ') + state.alternateDockBestScore + '!';
      const radius = DOCK_BADGE_HEIGHT * ui / 2;
      modal.push(control('ui_retry_alt_dock', label, panel.x, panel.y - radius + 49 * ui, radius, 302 * ui));
    }
  } else if (state.status === 'lost') {
    panel.w = (compact ? 364 : 466) * ui;
    panel.h = (tipLines.length > 1 ? 178 : 152) * ui;
    // A closed circuit often ends on the lowest dock. Give the captain
    // the opposite half of the board, clear of both the tip and buttons.
    const lowDock = b.nodes[state.currentNodeId].y > h / 2;
    panel.y = lowDock ? top + panel.h / 2 + (compact ? 7 : 27) * ui : bottom - panel.h / 2 - 15 * ui;
    const actionsY = panel.y + panel.h / 2 - 44 * ui;
    modal.push(
      control('ui_undo', 'UNDO', panel.x - 84 * ui, actionsY, 22 * ui, 138 * ui),
      control('ui_reset', 'RETRY', panel.x + 74 * ui, actionsY, 23 * ui, 160 * ui),
    );
  }
  return { hud, help, coach, rules: rulesLayout(b), tags, charms, choices, rewind, modal, panel, dockBadge,
    counter, night, levelsButton, specialPos, tipLines, scoreW, side, stacked };
}

const playArrow = new Path2D('M-6 -8Q-6 -10 -4 -9L8 -1Q10 0 8 1L-4 9Q-6 10 -6 8Z');

function glossyButton(c: Ctx, item: Control, hovered: boolean) {
  const { id, label, x, y, w } = item;
  if (!w || !item.h) return;
  const challenge = id === 'ui_retry_alt_dock';
  // Keep the whole row tappable as the face lifts on hover.
  const ui = item.h / DOCK_BADGE_HEIGHT;
  const h = challenge ? 32 * ui : item.h;
  const [shade, face, light] = challenge ? ['#48318A', '#7961CC', '#AE9CFF']
    : id === 'ui_next' || id === 'ui_help_close' || id === 'ui_levels_resume' ? ['#0C865B', '#24CA7D', '#77F399']
    : id === 'ui_undo' || id === 'ui_rewind_hint' ? ['#6B33AC', '#AE63EF', '#DA95FF'] : ['#2052C4', '#388DEE', '#74D4FF'];
  c.save();
  c.translate(x, y);
  if (hovered) {
    if (challenge) c.translate(0, -h * 0.06);
    else c.scale(1.05, 1.05);
  }
  if (challenge) {
    c.translate(0, -ui);
    box(c, 0, 5 * ui, w, h, h / 2, '#40235366');
    box(c, 0, 4 * ui, w, h, h / 2, '#372368', h * 0.075);
  } else box(c, 0, h * 0.1, w, h, h / 2, '#40235366');
  box(c, 0, 0, w, h, h / 2, shade, h * 0.075);
  box(c, 0, -h * 0.06, w - h * 0.1, h * 0.8, h / 2, face);
  box(c, 0, -h * 0.23, w - h * 0.36, h * 0.36, h / 2, light);
  box(c, h * 0.53 - w / 2, -h * 0.29, h * 0.33, h * 0.075, h, '#FFFFFFB0');
  if (challenge) {
    drawDockAnchor(c, 17 * ui - w / 2, -ui, 0.66 * ui);
    c.save();
    c.translate(35 * ui - w / 2, -ui);
    c.scale(0.84 * ui, 0.84 * ui);
    paint(c, playArrow, P.fireflyGold, 2.5);
    c.restore();
    drawVectorText(c, label, 16 * ui, -ui, 18 * ui, '#FFFFFF', w - 58 * ui);
  } else {
    const replay = id === 'ui_replay_tutorial';
    const size = replay ? Math.min(h * 0.54, w * 0.105) : h * 0.54;
    drawVectorText(c, label, 0, -h * 0.03, size, '#FFFFFF', w * (replay ? 0.87 : 0.8));
  }
  c.restore();
}

const chapters = ['MEADOW', 'RAPIDS', 'STARLIGHT', 'FESTIVAL'];
const badges = {
  hard: { text: 'HARD', color: '#EF4444' },
  boss: { text: 'BOSS', color: '#9333EA' },
  relief: { text: 'BONUS', color: '#10B981' },
};

function specialBadge(c: Ctx, tag: LevelTag, x: number, y: number, u: number) {
  if (tag === 'normal') return;
  const { text, color } = badges[tag];
  const w = (tag === 'relief' ? 81 : 70) * u;
  box(c, x, y + u, w + 3 * u, 25 * u, 13 * u, P.ink, 2 * u);
  box(c, x, y, w, 22 * u, 11 * u, color, 2.5 * u, P.fireflyGold);
  drawVectorText(c, text, x, y, 16 * u, '#FFFFFF', w - 8 * u);
}

function levelsLayout(b: Board, s: State, chapter: number, levels: readonly LevelDef[]) {
  const { width, height } = b;
  const tall = height > width * 1.15;
  const u = Math.min(width / (tall ? 390 : 880), height / (tall ? 766 : 580), 1.25);
  const w = (tall ? 366 : 842) * u, h = (tall ? 728 : 536) * u;
  const x = width / 2, y = height / 2, top = y - h / 2;
  const close = control('ui_levels_close', '×', x + w / 2 - 36 * u, top + 38 * u, 24 * u);
  const resume = control('ui_levels_resume', 'RESUME', x, top + h - 44 * u, 24 * u, 216 * u);
  const tabStep = (w - (tall ? 24 : 36) * u) / chapters.length;
  const tabs = CHAPTERS.map(({ id, startLevel, endLevel }, i) => {
    let stars = 0;
    for (let n = startLevel; n <= endLevel; n++) stars += s.bestStarsByLevel[n] ?? 0;
    const title = 'CH ' + id + ' · ' + chapters[i];
    return { ...control('ui_chapter', title, x + (i - 1.5) * tabStep, top + 106 * u,
      29 * u, tabStep - (tall ? 7 : 12) * u), id: 'ui_chapter:' + id, stars };
  });
  const cols = tall ? 2 : 5;
  const step = (w - (tall ? 32 : 48) * u) / cols;
  const row = (tall ? 91 : 142) * u;
  const firstY = top + (tall ? 234 : 226) * u;
  const tiles = levels.filter(def => def.chapter === chapter).map(({ level, tag }, i) => {
    const locked = level > s.maxUnlockedLevel;
    const label = 'Night ' + level + (tag === 'normal' ? '' : ' ' + badges[tag].text) + (locked ? ' locked' : '');
    const tx = x + (i % cols - (cols - 1) / 2) * step;
    const ty = firstY + Math.floor(i / cols) * row;
    return { ...control('ui_select_level', label, tx, ty, row / 2 - (tall ? 8 : 10) * u, step - 14 * u),
      id: 'ui_select_level:' + level, level, tag, locked };
  });
  const targets = [close, ...tabs, ...tiles, resume];
  return { chapter, panel: { x, y, w, h }, tall, u, tabs, tiles, resume, close, targets };
}

function littleStar(c: Ctx, x: number, y: number, size: number, lit = true) {
  c.save();
  c.translate(x, y);
  c.scale(size / 42, size / 42);
  paint(c, star, lit ? '#FFBF29' : '#7584A4', 4);
  if (lit) paint(c, starShine, '#FFF5B3');
  c.restore();
}

function littleCrown(c: Ctx, x: number, y: number, u: number) {
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  c.translate(39, 3);
  paint(c, crownIcon, P.fireflyGold, 2.2);
  twinkle(c, -45, -6, 3.5, '#FFFFFF');
  c.restore();
}

const shackle = new Path2D('M-7 0V-5A7 7 0 0 1 7 -5V0');
function tileLock(c: Ctx, x: number, y: number, u: number) {
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  paint(c, shackle, null, 8);
  paint(c, shackle, null, 3.5, '#EFF7FF');
  box(c, 0, 5, 23, 17, 4, '#C9D7EA', 2.8);
  oval(c, 0, 4, 2.6, 2.6, P.ink);
  box(c, 0, 6, 3, 6, 1, P.ink);
  c.restore();
}

function drawLevels(c: Ctx, b: Board, s: State, layout: ReturnType<typeof levelsLayout>, hover?: string) {
  const { panel: { x, y }, tall, u, tabs, tiles, close, resume, chapter } = layout;
  drawPanel(c, b, layout, 'SELECT NIGHT', hover);
  const statsX = tall ? x + 79 * u : x - 266 * u, statsY = tall ? y - 202 * u : close.y;
  const stars = tabs.reduce((sum, tab) => sum + tab.stars, 0);
  box(c, statsX, statsY, 174 * u, 32 * u, 16 * u, '#333674', 2.5 * u);
  littleStar(c, statsX - 69 * u, statsY, 20 * u);
  drawVectorText(c, stars + '/120', statsX - 23 * u, statsY, 17 * u, '#FFFFFF', 67 * u);
  littleCrown(c, statsX + 32 * u, statsY, u);
  drawVectorText(c, String(s.totalCrowns), statsX + 61 * u, statsY, 18 * u, '#FFF49A');
  if (tall) drawVectorText(c, chapters[chapter - 1], x - 90 * u, statsY, 20 * u, P.ink, 140 * u, false);

  tabs.forEach(({ id, x, y, w, label, stars }, i) => {
    const active = i + 1 === chapter;
    box(c, x, y + 3 * u, w!, 56 * u, 15 * u, active ? '#C26726' : '#463A82', 3 * u);
    box(c, x, y - 2 * u, w!, 54 * u, 15 * u, active ? P.fireflyGold : hover === id ? '#807ADD' : '#5456A6', 3 * u);
    drawVectorText(c, tall ? 'CH ' + (i + 1) : label, x, y - 12 * u, (tall ? 16 : 18) * u, '#FFF', w! - 16 * u);
    littleStar(c, x - 20 * u, y + 10 * u, 15 * u);
    drawVectorText(c, stars + '/30', x + 9 * u, y + 10 * u, 14 * u, active ? P.ink : '#FFF', 38 * u, false);
  });
  const bg = ['#85E7B9', '#8BDAFF', '#C9B7FF', '#FFBC96'][chapter - 1];
  for (const tile of tiles) {
    const { id, x, y, level, tag, locked } = tile;
    const w = tile.w!, h = tile.h!, active = s.level === level;
    const r = 18 * u;
    if (active) box(c, x, y, w + 10 * u, h + 9 * u, r + 5 * u, P.fireflyGold, 2.5 * u, '#BF641F');
    box(c, x, y + 2 * u, w, h, r, locked ? '#687597' : '#256699', 3 * u);
    box(c, x, y - 2 * u, w, h - 3 * u, r, locked ? '#AEBBD2' : hover === id ? '#FFF3A5' : bg, 3 * u);
    const cy = y - (tall ? 2 : 5) * u;
    drawVectorText(c, String(level), x, cy, (tall ? 27 : 41) * u, locked ? '#D7E1F2' : '#FFFFFF');
    if (locked) tileLock(c, x - 48 * u, cy, u);
    if (s.crownedLevels.includes(level)) littleCrown(c, x + 48 * u, cy, 1.25 * u);
    for (let i = 0; i < 3; i++) {
      const size = (tall ? 14 : 21) * u;
      littleStar(c, x + (i - 1) * size * 1.3, y + (tall ? 22 : 35) * u, size, i < (s.bestStarsByLevel[level] ?? 0));
    }
    specialBadge(c, tag, x, y - h / 2 + (tall ? 6 : 10) * u, u * (tall ? 0.87 : 1));
  }
  glossyButton(c, resume, hover === resume.id);
}

function rulesLayout(b: Board) {
  const { width, height } = b;
  const tall = width < height * 0.92;
  const u = Math.min(width / (tall ? 390 : 810), height / (tall ? 686 : 652), 1.25);
  const w = (tall ? 366 : 776) * u;
  const h = tall ? Math.min(714 * u, height - 36 * u) : 610 * u;
  const x = width / 2, y = height / 2;
  const top = y - h / 2, bottom = y + h / 2;
  const gap = (tall ? 10 : 16) * u;
  // Reserve the real button height, including the minimum touch size when
  // the phone is rotated and the rest of the book scales down.
  const r = Math.max(22, 24 * u);
  const actionY = bottom - 19 * u - r;
  const cardW = (w - gap) / 2 - (tall ? 12 : 20) * u;
  const cardH = (h - 130 * u - 2 * r - gap) / 2;
  const dx = (cardW + gap) / 2;
  const cards = rules.map((_, i) => ({
    x: x + (i % 2 ? dx : -dx), y: top + 76 * u + cardH / 2 + Math.floor(i / 2) * (cardH + gap),
    w: cardW, h: cardH,
  }));
  const close = control('ui_help_close', '×', x + w / 2 - 36 * u, top + 37 * u, r);
  const replay = control('ui_replay_tutorial', 'REPLAY TUTORIAL', x - dx, actionY, r, cardW);
  const resume = control('ui_help_close', 'RESUME', x + dx, actionY, r, cardW);
  return { panel: { x, y, w, h }, u, tall, cards, close, replay, resume };
}

// Keep each instruction together. A newline marks the preferred phone break.
const rules = [
  { title: 'SILKY 1:1 DRAG', color: '#B5E8FF',
    lines: ['DRAG OTTER\nALONG CANALS', 'DRAG BACK = UNDO', 'TAP = QUICK SAIL'] },
  { title: 'SCORE TO UNLOCK', color: '#FFDF9D',
    lines: ['CROSS\nEVERY BRIDGE', 'BEAT LOCK GOAL\nTO UNLOCK', '40 NIGHTS · 4 CHAPTERS'] },
  { title: '4 MATH BRIDGES', color: '#D6D8FF',
    lines: ['+ ADD  - FOG \n× MUL  ÷ DIV', 'TAKE ÷ EARLY ·\nSAVE - AFTER ×', 'FLOOR DIVIDE\n(5÷2=2)'] },
  { title: 'DOCKS & CHARMS', color: '#AFF1CF',
    lines: ['TAP ⚓ OR HOLD\nDOCK TO START', 'UP TO 4 CHARMS · CHASE 👑', 'TAP NIGHT BAR\nFOR LEVEL MAP'] },
];

function strategyTip(b: Board, state: State) {
  if (state.lossReason === 'dead_end') return 'TIP: DEAD END! UNDO TO A FORK TO CROSS ALL BRIDGES!';
  if (state.lossReason === 'score_short' && state.startDockBestScore < state.targetScore) {
    return 'TIP: THIS DOCK MAXES BELOW GOAL · TRY ANOTHER DOCK!';
  }
  const ops = state.steps.map(step => b.curves[step.edgeId].edge.bridge.op);
  if (ops.some((op, i) => op === 'div' && (i >= state.totalEdges / 2 || ops.slice(0, i).includes('mul')))) {
    return 'TIP: TAKE ÷ EARLY WHILE SCORE IS LOW!';
  }
  if (state.steps.some((step, i) => ops[i] === 'sub' && ops.slice(i + 1).includes('mul') &&
      step.scoreBefore >= b.curves[step.edgeId].edge.bridge.value)) {
    return 'TIP: STACK + & × BEFORE FOG (-N)!';
  }
  return 'TIP: BUILD + BEFORE × TO BEAT THE GOAL!';
}

function drawPanel(c: Ctx, b: Board, layout: { panel: Box; u: number; tall: boolean; close: Control },
                   title: string, hover?: string) {
  const { panel: { x, y, w, h }, u, tall, close } = layout;
  c.fillStyle = 'rgba(14, 21, 52, 0.72)';
  c.fillRect(0, 0, b.width, b.height);
  box(c, x, y + 8 * u, w, h, 32 * u, '#A85832', 5 * u);
  box(c, x, y, w, h, 32 * u, '#FFF8E3', 5 * u);
  const titleW = (tall ? 226 : 334) * u;
  box(c, x, close.y + 3 * u, titleW, 46 * u, 23 * u, '#BD5D28', 3 * u);
  box(c, x, close.y - 2 * u, titleW, 45 * u, 23 * u, P.fireflyGold, 3 * u);
  drawVectorText(c, title, x, close.y - u, (tall ? 25 : 32) * u, P.cream, titleW - 30 * u);
  drawDockAnchor(c, x - w / 2 + 36 * u, close.y, 1.26 * u);
  oval(c, close.x, close.y + 2 * u, 22 * u, 22 * u, '#BE374A', 3 * u);
  oval(c, close.x, close.y - u, 21 * u, 20 * u, hover === close.id ? P.coralLight : P.coralBridge, 3 * u);
  drawVectorText(c, '×', close.x, close.y - u, 34 * u, P.cream);
}

function drawRules(c: Ctx, b: Board, layout: ReturnType<typeof rulesLayout>, hover?: string) {
  const { panel: { x, w }, u, tall, cards, replay, resume } = layout;
  drawPanel(c, b, layout, 'HOW TO PLAY', hover);
  cards.forEach(({ x, y, w, h }, i) => {
    const { title, color, lines } = rules[i];
    box(c, x, y + 3 * u, w, h, 19 * u, '#BA875F');
    box(c, x, y, w, h, 19 * u, color, 2.7 * u);
    const top = y - h / 2;
    drawVectorText(c, title, x, top + 23 * u, (tall ? 15 : 23) * u, '#FFFFFF', w - 14 * u);
    const captionH = (tall ? 135 : 77) * u;
    const captionY = top + h - 6 * u - captionH / 2;
    const artH = h - captionH - 46 * u;
    drawRuleIllustration(c, i, x, top + 40 * u + artH / 2, Math.min(w / 252, artH / 100));
    box(c, x, captionY, w - 12 * u, captionH, 14 * u, '#FFFFFFDB');
    const rowH = (tall ? 42 : 22) * u;
    lines.forEach((line, j) => {
      const cy = captionY + (j - 1) * rowH;
      if (tall && j) box(c, x, cy - rowH / 2, w - 42 * u, 1.5 * u, u, color);
      const rows = tall ? line.split(/\n| · /) : [line.replace('\n', ' ')];
      rows.forEach((row, k) => {
        const y = cy + (k - (rows.length - 1) / 2) * 17 * u;
        drawVectorText(c, row.trim(), x, y, (tall ? 14 : 18) * u, P.ink, w - 24 * u, false);
      });
    });
  });
  drawVectorText(c, 'REPLAY RESTARTS AT NIGHT 1', x, replay.y - replay.radius - 19 * u, 15 * u, P.woodDark, w - 20 * u, false);
  glossyButton(c, replay, hover === replay.id);
  glossyButton(c, resume, hover === resume.id);
}

const star = new Path2D('M-2 -19Q0 -23 2 -19L8 -8L19 -6Q23 -5 20 -2L12 6L14 18Q14 22 10 20L0 15L-11 20Q-15 22 -14 17L-12 6L-20 -2Q-24 -6 -19 -6L-7 -8Z');
function overdrive(s: State) {
  return s.equippedCharms.length > 0 && s.score > s.star3Score;
}

function scoreRatio(s: State) {
  return '×' + (Math.floor(s.score / s.targetScore * 10) / 10).toFixed(1);
}

const crownIcon = new Path2D('M-47 5L-50 -8L-43 -4L-39 -12L-35 -4L-28 -8L-31 5Z');

function crownCount(c: Ctx, rect: Box, count: number, time: number) {
  const { x, y, w, h } = rect;
  box(c, x, y, w, h, h / 2, '#713C24', h * 0.1);
  box(c, x, y - h * 0.04, w - h * 0.1, h * 0.85, h / 2, '#FFBB38');
  box(c, x + w * 0.2, y, w * 0.49, h * 0.7, h / 2, '#723D37');
  drawVectorText(c, String(count), x + w * 0.2, y, h * 0.65, '#FFF7AE', w * 0.38);
  c.save();
  c.translate(x - w * 0.22, y);
  c.scale(h / 30, h / 30);
  c.translate(39, 3);
  paint(c, crownIcon, '#FFF098', 2);
  twinkle(c, -47, -8, 3 + pulse(time * 4) * 2, '#FFFFFF');
  c.restore();
}

function crown(c: Ctx, x: number, y: number, u: number, ratio: string) {
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  box(c, 0, 0, 114, 27, 14, '#AF5628', 3);
  box(c, 0, -2, 110, 21, 12, '#FFBF42');
  paint(c, crownIcon, '#FFF098', 2);
  drawVectorText(c, ratio, 11, -1, 19, '#FFFFBF', 71);
  c.restore();
}

function victoryRibbon(c: Ctx, x: number, y: number, ui: number, label: string, comeback = false) {
  c.save();
  c.translate(x, y);
  c.scale(ui, ui);
  const w = Math.min(306, vectorTextWidth(label, 19) + 28);
  box(c, 0, 0, w, 31, 10, P.fireflyGold, 2.5);
  box(c, 0, 0, w - 6, 25, 8, comeback ? '#007558' : '#FFDF67');
  drawVectorText(c, label, 0, 0, 19, comeback ? '#F0FFF4' : P.ink, w - 15, comeback);
  c.restore();
}

function targetBadge(c: Ctx, x: number, y: number, ui: number, s: State, time: number) {
  const ratio = s.score / s.targetScore;
  // A starred mastery goal is not the denominator of the base-score bonus.
  const target = s.isMasterDock ? 'BASE ' + s.targetScore : 'TARGET';
  const crowned = ratio >= 2;
  c.save();
  c.translate(x, y);
  c.scale(ui, ui);
  box(c, 0, 0, 158, 30, 15, '#FFBC31', 2.5, '#873A1D');
  box(c, 0, 0, 152, 24, 12, '#693428');
  if (crowned) {
    littleCrown(c, -60, 0, 0.95);
    twinkle(c, -66, -8, 4 + 3 * pulse(time * 6), '#FFFFFF');
  }
  drawVectorText(c, ratio.toFixed(2) + '× ' + target + '!', crowned ? 13 : 0, 0, 19, '#FFF38D',
    crowned ? 115 : 141, false);
  c.restore();
}

function dockSparkles(c: Ctx, w: number, ui: number, time: number) {
  for (const side of [-1, 1]) {
    twinkle(c, side * (w / 2 + 13 * ui), side * 3 * ui, (7 + pulse(time * 5 + side) * 5) * ui, P.fireflyAmber);
    twinkle(c, side * (w / 2 - 5 * ui), -side * 8 * ui, (4 + pulse(time * 5 - side) * 3) * ui, '#FFFFFF');
  }
}

function masterDock(c: Ctx, x: number, y: number, ui: number, time: number) {
  const w = 215;
  c.save();
  c.translate(x, y);
  c.scale(ui, ui);
  box(c, 0, 0, w, 32, 16, P.fireflyGold, 3);
  box(c, 0, -1, w - 6, 25, 13, '#FFAE2F');
  drawVectorText(c, 'MASTER DOCK!', 14, -0.5, 19, '#FFF5AF', w - 52);
  dockSparkles(c, w, 1, time);
  c.translate(62 - w / 2, 2);
  paint(c, crownIcon, '#FFF098', 2);
  c.restore();
}

function victoryBasin(c: Ctx, x: number, y: number, scale: number, time: number, reveal: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalAlpha = reveal;
  // Diffuse the scenery directly behind the captain, even over a cottage.
  const light = c.createRadialGradient(0, -12, 39, 0, -12, 108);
  light.addColorStop(0, '#FFF0ACFA');
  light.addColorStop(1, '#FFD16600');
  c.fillStyle = light;
  c.fillRect(-108, -120, 216, 216);
  oval(c, 0, 33, 92, 24, P.canalDeep, 3, P.fireflyGold);
  oval(c, 0, 31, 89, 21, P.canalBright);
  oval(c, 0, 29, 79, 16, '#67DFFF73');
  for (const phase of [0, 0.5]) {
    const f = (time * 0.82 + phase) % 1;
    c.globalAlpha = reveal * (1 - f);
    oval(c, 0, 35, 55 + 35 * f, 8 + 14 * f, null, 2.5, '#FFF19B');
  }
  c.globalAlpha = reveal;
  for (const side of [-1, 1]) {
    drawFirefly(c, side * (72 + 6 * Math.sin(time * 2)), -14 + 10 * Math.sin(time * 3 + side), 1, time, side);
  }
  c.restore();
}

const starShine = new Path2D('M-16 -4L-6 -6L0 -17L3 -6L-10 4Z');
function victoryStars(c: Ctx, earned: number, elapsed: number, panel: Box) {
  for (let i = 0; i < 3; i++) {
    const f = clamp((elapsed - i * 0.125) / 0.36);
    if (!f) continue;
    // Keep even the peak of the bounce between the title and score badge.
    const scale = panel.h / 196 * (i === 1 ? 1.06 : 0.88) * (1 - (1 - f) ** 2 * (1 - 2.1 * f));
    c.save();
    c.translate(panel.x + (i - 1) * panel.w * 0.16, panel.y - panel.h * (i === 1 ? 0.157 : 0.13));
    c.scale(scale, scale);
    c.rotate((i - 1) * 0.14);
    paint(c, star, i < earned ? '#E18A16' : P.bankStoneShade, 3.5);
    if (i < earned) {
      c.scale(0.93, 0.9);
      c.translate(0, -1.5);
      paint(c, star, P.fireflyGold);
      paint(c, starShine, '#FFF5B3');
      twinkle(c, 12, -8, 4 + 3 * pulse(elapsed * 7 + i), '#FFFFFF');
    }
    c.restore();
  }
}


function stars(c: Ctx, b: Board) {
  const { width, boardRect: rect, unit: u } = b;
  const rng = sceneryRandom(615);
  const starfall = b.level.chapter === 3;
  for (let i = 0; i < (starfall ? 164 : 94); i++) {
    const x = rng() * width, y = rng() * (rect.y + rect.h * 0.09);
    if (y > rect.y && x > rect.x && x < width - rect.x) continue;
    const size = u * (0.7 + 1.8 * pulse(i));
    const color = i % 3 ? '#FFFFFCB0' : '#FFE5A2';
    if (starfall && i % 10 === 0) {
      halo(c, x, y, size * 12, '#C4C1FFA8');
      twinkle(c, x, y, size * 4, '#FFFFFF');
    } else if (i % 5) oval(c, x, y, size * 0.62, size * 0.62, color);
    else twinkle(c, x, y, size * 2.2, color);
  }
}

function ambient(c: Ctx, b: Board, time: number) {
  const { width, height, boardRect: rect, unit: u } = b;
  const rng = sceneryRandom(149);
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

const arrow = new Path2D('M-4 -6L3 0L-4 6');
const flowArrow = new Path2D('M-10 0H8M2 -6L9 0L2 6');
const lightBeam = new Path2D('M0 0L370 -63V63Z');

function chevron(c: Ctx, curve: CanalCurve, t: number, reverse: boolean, size: number, color: string) {
  const p = curve.at(t);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(curve.heading(t) + (reverse ? Math.PI : 0));
  c.scale(size, size);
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
    c.beginPath();
    c.ellipse(0, 0, u * (5 + (i % 5) * 1.8), u * 1.4, 0, 0, TAU);
    c.fillStyle = i % 3 ? P.canalBright : 'rgba(147,197,253,0.38)';
    c.fill();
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
    chevron(c, curve, t, false, 1.12 * u, i % 2 ? '#80F9FF' : '#FFFFFF');
    c.restore();
  }
}

function flowBadge(c: Ctx, curve: CanalCurve, u: number, blocked: boolean, time: number) {
  const { x, y } = curve.deck;
  const f = blocked ? pulse(time * 28) : 0;
  c.save();
  c.translate(x, y + 10 * u);
  c.rotate(curve.heading(curve.deckT));
  c.scale(u * (1 + f * 0.23), u * (1 + f * 0.23));
  if (blocked) halo(c, 0, 0, 38, '#FF715FD9');
  box(c, 0, 0, 36, 24, 12, blocked ? '#FF6656' : '#147EA1', 3);
  box(c, 0, 0, 32, 20, 11, blocked ? '#D8503B' : '#067599', 2, blocked ? P.fireflyGold : '#78FCFF');
  paint(c, flowArrow, null, 4, blocked ? '#FFE775' : '#FFFFFF');
  c.restore();
}

function lighthouseFlash(c: Ctx, curve: CanalCurve, b: Board, age: number) {
  const f = clamp(age / 0.55);
  const a = curve.angle + (Math.cos(curve.angle) < 0 ? Math.PI : 0);
  const offset = Math.sin(a) < 0 ? -54 : 54;
  const scale = b.bridge * 0.72;
  const x = curve.deck.x + (offset * Math.cos(a) + 7 * Math.sin(a)) * scale;
  const y = curve.deck.y + (offset * Math.sin(a) - 7 * Math.cos(a) - 37) * scale;
  c.save();
  c.globalAlpha = Math.sin(Math.PI * Math.sqrt(f));
  halo(c, x, y, 128 * b.unit, '#FF82C7E6');
  halo(c, x, y, 67 * b.unit, '#FFFFAADF');
  const g = c.createLinearGradient(0, 0, 370, 0);
  g.addColorStop(0, '#FFF8C7');
  g.addColorStop(0.38, '#FFCA63A0');
  g.addColorStop(1, '#FF75B400');
  for (const side of [-1, 1]) {
    c.save();
    c.translate(x, y);
    c.scale(b.unit * side, b.unit);
    c.rotate((f - 0.55) * 1.6);
    paint(c, lightBeam, g);
    c.restore();
  }
  twinkle(c, x, y, 33 * b.unit, '#FFFFFF');
  for (let i = 0; i < 4; i++) {
    oval(c, x, curve.deck.y + (25 + 7 * i) * b.unit, (24 - i * 5) * b.unit, 2 * b.unit, '#FFE288');
  }
  c.restore();
}

function guide(c: Ctx, curve: CanalCurve, b: Board, time: number, from: string,
               mode: 'available' | 'hover' | 'hint' | 'back') {
  const u = b.unit;
  const reverse = from === curve.edge.to;
  const bright = mode !== 'available';
  const color = mode === 'back' ? '#CE9CFF' : mode === 'hover' ? '#FFFBAE' : P.fireflyGold;
  const flash = pulse(time * 5);
  c.save();
  if (mode === 'back') paint(c, curve.path, null, 15 * u, '#6F3CAFAD');
  if (bright) paint(c, curve.path, null, u * (15 + flash * 6), color + '39');
  c.setLineDash(bright ? [10 * u, 14 * u] : [5 * u, 12 * u]);
  c.lineDashOffset = time * (reverse ? 1 : -1) * (bright ? 38 : 19) * u;
  paint(c, curve.path, null, bright ? (4 + 2 * flash) * u : 2.5 * u, bright ? color : '#FFF8C9B5');
  if (bright) {
    c.setLineDash([]);
    for (const t of [0.26, 0.79]) {
      const f = t + 0.025 * Math.sin(time * 5);
      chevron(c, curve, reverse ? 1 - f : f, reverse, (1.25 + flash * 0.25) * u, mode === 'back' ? '#E9D5FF' : color);
    }
  }
  c.restore();
}

// Store the sprites in rows below the background on the same raster surface.
// Separate accelerated canvases force a GPU readback on every software blit.
class SpriteCache {
  private readonly images = new Map<string, { x: number; y: number; side: number }>();

  constructor(private readonly sheet: HTMLCanvasElement, private readonly dpr: number, b: Board) {
    const width = Math.round(b.width * dpr);
    const height = Math.round(b.height * dpr);
    const sprites: { key: string; side: number; render: (ctx: Ctx) => void }[] = [];
    const add = (key: string, radius: number, render: (ctx: Ctx) => void) => {
      sprites.push({ key, side: 2 * Math.ceil(radius * dpr), render });
    };
    // Prepare both states now, including sprites first seen during the win.
    for (let pose = 0; pose < 8; pose++) {
      add('fly' + pose, 23 * b.unit, ctx => drawFirefly(ctx, 0, 0, b.unit, pose * TAU / 40, 0));
    }
    add('ember', 15 * b.unit, ctx => {
      halo(ctx, 0, 0, 15 * b.unit, '#FFAB20F0');
      oval(ctx, 0, 0, 4 * b.unit, 4 * b.unit, '#FFDF3F');
      oval(ctx, 0, 0, 2.7 * b.unit, 2.7 * b.unit, '#FFFFE5');
    });
    const roofs = new Set(b.level.cottages.map(house => house.roofVariant));
    for (const lit of [false, true]) {
      for (const roofVariant of roofs) {
        add(roofVariant + lit, b.cottage * 75, ctx => drawVillageCottage(ctx, 0, 0, {
          scale: b.cottage, roofVariant, lit, litProgress: 1, smoke: false, time: 0, seed: 0,
        }));
      }
      for (const { edge, angle } of b.bridges) {
        if (edge.bridge.op === 'div') continue;
        add(edge.id + lit, 100 * b.bridge, ctx => drawBridgeDeck(ctx, 0, 0, angle, {
          kind: edge.bridge.kind, label: edge.bridge.label, scale: b.bridge, visited: lit, time: 0, popScale: 1,
        }, 'timber'));
      }
    }
    const r = b.canal * 0.49;
    add('launch', r, ctx => drawOtterCaptain(ctx, 0, 0, {
      scale: 0.0114 * r, facing: 1, mood: 'idle', time: 0, lanternGlow: 0.6,
    }));

    // Pack larger squares first and leave a transparent pixel between cells.
    sprites.sort((a, b) => b.side - a.side);
    let x = 0, y = height + 1, row = 0;
    for (const { key, side } of sprites) {
      if (x + side > width) {
        y += row + 1;
        x = row = 0;
      }
      this.images.set(key, { x, y, side });
      row = Math.max(row, side);
      x += side + 1;
    }
    if (sheet.width !== width) sheet.width = width;
    if (sheet.height < y + row) sheet.height = y + row;
    const c = sheet.getContext('2d', { willReadFrequently: true })!;
    c.resetTransform();
    c.clearRect(0, height + 1, sheet.width, sheet.height - height - 1);
    c.lineCap = c.lineJoin = 'round';
    for (const { key, render } of sprites) {
      const { x, y, side } = this.images.get(key)!;
      c.save();
      c.beginPath();
      c.rect(x, y, side, side);
      c.clip();
      c.setTransform(dpr, 0, 0, dpr, x + side / 2, y + side / 2);
      render(c);
      c.restore();
    }
  }

  draw(c: Ctx, key: string, x: number, y: number) {
    const { x: sx, y: sy, side } = this.images.get(key)!;
    const r = side / 2;
    const size = side / this.dpr;
    // Pixel-align the cached raster to keep small window frames crisp.
    const left = (Math.round(x * this.dpr) - r) / this.dpr;
    const top = (Math.round(y * this.dpr) - r) / this.dpr;
    c.drawImage(this.sheet, sx, sy, side, side, left, top, size, size);
  }
}

function litCanal(c: Ctx, curve: CanalCurve, b: Board, time: number, seed: number, cache: SpriteCache,
                  warning: boolean, end = 1, fromEnd = false) {
  const { unit: u, canal } = b;
  const size = 0.92 + 0.08 * Math.sin(time * 4 + seed);
  const path = end === 1 && !fromEnd ? curve.path : curve.wake(end, fromEnd);
  paint(c, path, null, canal * 0.64 * size, warning ? '#8B74FF88' : '#FFD1661F');
  paint(c, path, null, canal * 0.43 * size, warning ? '#8B74FF' : '#FFD16652');
  paint(c, path, null, 15 * u * size, warning ? '#EC368FCA' : '#FFB6259C');
  paint(c, path, null, 9 * u, warning ? '#FF7A90' : P.fireflyGold);
  paint(c, path, null, 3.6 * u, warning ? '#FFCFDF' : P.cream);
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.07 + i / 3 + seed * 0.71) % 1;
    if (fromEnd ? t < end : t > end) continue;
    const p = curve.at(t);
    const a = curve.heading(t);
    const d = (12 + Math.sin(time * 3 + i) * 5) * u * (i % 2 ? 1 : -1);
    const phase = time * 5 + (i + seed) * 13;
    const pose = Math.floor(phase * 8 / TAU) % 8;
    if (warning) twinkle(c, p.x - Math.sin(a) * d, p.y + Math.cos(a) * d, 7 * u, '#FF7A90');
    else cache.draw(c, 'fly' + pose, p.x - Math.sin(a) * d, p.y + Math.cos(a) * d);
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
  kind: 'firework' | 'spark' | 'droplet' | 'star';
}

interface Shockwave extends Point {
  start: number;
  radius: number;
  color: string;
}

interface TrackingPose {
  edgeId: string;
  boatT: number; // Fraction of arc length from the dock where this motion started.
  speed: number;
}

type PopupLane = Box & { rise: number };

interface Popup {
  lane: PopupLane;
  equation: boolean;
  age: number;
  life: number;
  charmId?: CharmId;
  label: string;
  color: string;
}

// Reserve the hovered bubble, its tail and shadow, plus 10 CSS pixels on
// every side. The board shakes under the previews on multiplier crossings.
function previewBounds(q: Bubble, unit: number): Box {
  const pad = 10 + q.size + 4 * unit;
  // When the tail points down, only the outline extends above the bubble.
  const trim = q.anchor.y >= q.y ? 0.84 * q.size : 0;
  return { x: q.x, y: q.y + trim / 2, w: q.w * 1.12 + 2 * pad, h: q.h * 1.12 + 2 * pad - trim };
}

// Plan around the whole glide so the face never pushes a reward through a
// preview halfway across. Cover the distance between samples using the
// quadratic's maximum speed on each axis, including lift and jump.
function glideBounds(b: Board, curve: CanalCurve, gap: number): Box[] {
  const { a, ctrl, b: end, edge } = curve;
  const steps = 8;
  const dx = Math.max(Math.abs(a.x - ctrl.x), Math.abs(end.x - ctrl.x)) / steps;
  const dy = Math.max(Math.abs(a.y - ctrl.y), Math.abs(end.y - ctrl.y)) / steps;
  const jump = (edge.bridge.kind === 'mul_lighthouse' ? 39 : 11) * 0.64 * b.hero;
  const startLift = b.lift[edge.from], endLift = b.lift[edge.to];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, p = curve.at(t);
    const lift = startLift + t * (endLift - startLift);
    return { x: p.x, y: p.y - lift - 16 * b.hero - jump / 2,
      w: 2 * (gap + dx), h: 2 * (gap + dy) + jump + Math.abs(endLift - startLift) / steps };
  });
}

// At each obstacle edge the available vertical gaps can change. Search those
// columns for the closest free strip that fits the largest beat and its rise.
function popupLane(b: Board, preferred: Box, travel: number, obstacles: Box[]): PopupLane | undefined {
  const { w, h } = preferred;
  const left = w / 2 + 12, right = b.width - left; // include the largest screen shake
  const columns = [clamp(preferred.x, left, right)];
  const top = (o: Box) => o.y - o.h / 2;
  obstacles.sort((a, b) => top(a) - top(b));
  for (const o of obstacles) {
    const offset = (o.w + w) / 2 + 1;
    columns.push(o.x - offset, o.x + offset);
  }
  let best = Infinity, lane: PopupLane | undefined;
  for (const x of columns) {
    if (x < left || x > right || Math.abs(x - preferred.x) >= best) continue;
    let ceiling = b.topHeaderSafeY;
    function tryGap(bottom: number) {
      const min = ceiling + h / 2, max = bottom - h / 2;
      if (min > max) return;
      const y = clamp(preferred.y, Math.min(max, min + travel / 2), max);
      const rise = Math.min(travel, y - min);
      const cost = Math.hypot(x - preferred.x, y - preferred.y) + (travel - rise) * 0.7;
      if (cost < best) {
        best = cost;
        lane = { x, y, w, h, rise };
      }
    }
    for (const o of obstacles) {
      if (Math.abs(x - o.x) >= (w + o.w) / 2) continue;
      tryGap(Math.min(b.bottom, top(o) - 1));
      ceiling = Math.max(ceiling, o.y + o.h / 2 + 1);
    }
    tryGap(b.bottom);
  }
  return lane;
}

function sweptBox({ x, y, w, h, rise }: PopupLane, padding = 0): Box {
  return { x, y: y - rise / 2, w: w + 2 * padding, h: h + rise + 2 * padding };
}

function equationLane(b: Board, anchor: Point, obstacles: Box[]) {
  // A compact equation at the landing reads better than full-size type
  // across the map. Keep the larger size for small position differences.
  let best: PopupLane | undefined, cost = Infinity;
  for (const width of [220, 192, 164]) {
    const rect = { ...anchor, w: width * b.unit, h: 48 * b.unit };
    const lane = popupLane(b, rect, 21 * b.unit, obstacles);
    if (!lane) continue;
    const score = distance(lane, anchor) + (220 - width) * b.unit;
    if (score < cost) {
      best = lane;
      cost = score;
    }
    if (cost <= 28 * b.unit) break;
  }
  return best;
}

function drawEquation(c: Ctx, label: string, { x, w, h }: Box, y: number, f: number) {
  const u = h / 48;
  const height = h * (0.82 + 0.1 * Math.sin(Math.PI * Math.min(1, f * 3)));
  box(c, x, y, w - 4 * u, height, h / 2, '#FFAC27', 4 * u);
  box(c, x, y, w - 11 * u, height - 7 * u, h / 2, '#412761', 2 * u, '#FFF597');
  drawVectorText(c, label, x, y, height * 0.73, '#FFF484', w - 29 * u);
}

export class CanvasRenderer {
  private readonly ctx: Ctx;
  private readonly scenery = document.createElement('canvas');
  private cache!: SpriteCache;
  private board!: Board;
  private buttons!: ReturnType<typeof controls>;
  private bubbles: Bubble[] = [];
  private popupObstacles: Box[] = [];
  private shiftedSigns: Box[] = [];
  private route?: ReturnType<typeof solveFromCurrentState>;
  private time = 0;
  private coachStart = 0;
  private debutDismissed = false;
  private spotlight?: Spotlight;
  private winRevealElapsed = 0;
  private winFrameMs?: number;
  private lastLossScore?: { level: number; score: number };
  private lights: number[] = [];
  private crossed = new Map<string, number>();
  private canalSweep?: { start: number; count: number; length: number };
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private shockwaves: Shockwave[] = [];
  private shake = { start: -Infinity, duration: 0.095, amplitude: 0 };
  private hudHitAt = -Infinity;
  private totalImpactBursts = 0;
  private nextBurst = 0;
  private facing = 1;
  private glide?: { edgeId: string; start: number; end: number; age: number; duration: number };
  private drag?: TrackingPose;
  private arrival?: TrackingPose;
  private settle?: TrackingPose & { start: number; age: number };
  private paddlePhase = 0;
  private dockHold?: { id: string; start: number };
  private unlockedAt = -Infinity;
  private activePointerPos: Point | null = null;
  private blocked?: { id: string; until: number };
  private inspectedTag?: string;
  private flashes = new Map<CharmId, { start: number; arrival: boolean }>();
  private welcome?: { id: CharmId; from?: Point };
  private hover?: string;
  private undoDock?: Point;
  private pressed?: string;
  private dragging = false;
  private launchIntroDismissed = false;
  private tooltip?: Control;
  private rulesVisible = false;
  private levels?: ReturnType<typeof levelsLayout>;
  private panelPainted = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly sim: GameSimulation,
              private readonly tutorial: Tutorial) {
    // Thousands of small vector strokes per frame are expensive to dispatch
    // individually on software WebGL. Keep the main layer on the 2D raster path.
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    this.resize();
    if (sim.getState().starsEarned) this.lights = sim.getCurrentLevel().cottages.map(() => 1);
  }

  resize() {
    this.panelPainted = false;
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(dpr * width));
    this.canvas.height = Math.max(1, Math.round(dpr * height));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.fillStyle = P.ink;
    this.ctx.fillRect(0, 0, width, height);
    this.ctx.lineCap = this.ctx.lineJoin = 'round';
    this.prepareBoard(Math.max(1, width), Math.max(1, height));
    this.updateControls();
    if (this.levels) this.showLevels(this.levels.chapter);
  }

  private prepareBoard(width: number, height: number) {
    const level = this.sim.getCurrentLevel();
    this.board = layout(width, height, level);
    this.cache = new SpriteCache(this.scenery, this.ctx.getTransform().a, this.board);
    const c = this.scenery.getContext('2d')!;
    c.save();
    c.beginPath();
    c.rect(0, 0, this.canvas.width, this.canvas.height);
    c.clip();
    c.setTransform(this.ctx.getTransform());
    twilight(c, this.board);
    stars(c, this.board);
    meadow(c, this.board, level);
    carveCanals(c, this.board);
    c.restore();
    this.popups = [];
    this.clearImpacts();
  }

  private clearImpacts() {
    this.particles.length = this.shockwaves.length = 0;
    this.nextBurst = 0;
    this.shake.start = this.hudHitAt = this.unlockedAt = -Infinity;
    this.crossed.clear();
    this.canalSweep = undefined;
  }

  private get shakeIntensity() {
    const { start, duration, amplitude } = this.shake;
    return amplitude * clamp(1 - (this.time - start) / duration) * (this.dragging ? 0.45 : 1);
  }

  private get hudPop() {
    const boost = this.unlockedAt === this.hudHitAt ? 0.44 : 0.28;
    return 1 + boost * (jellyScale(this.time - this.hudHitAt) - 1);
  }

  getImpactTelemetry() {
    const bridgeImpacts = [];
    for (const [edgeId, start] of this.crossed) {
      const age = this.time - start;
      if (age < IMPACT_SEC) bridgeImpacts.push({ edgeId, popScale: jellyScale(age), flashAlpha: hitFlash(age) });
    }
    return {
      activeParticles: this.particles.length, activeShockwaves: this.shockwaves.length,
      shakeIntensity: this.shakeIntensity, hudPop: this.hudPop,
      recentBridgeBounces: bridgeImpacts.length, bridgeImpacts, totalImpactBursts: this.totalImpactBursts,
    };
  }

  private updateControls() {
    const s = this.sim.getState();
    this.buttons = controls(this.board, this.sim, this.tutorial, this.debutDismissed);
    this.spotlight = undefined;
    // Resizing, requesting a hint or undoing a crossing must not restart the opening question.
    this.coachStart = this.time - (this.tutorialStep === 1 ? s.elapsedSec : 0);
    this.bubbles = placeBubbles(this.board, s, this.sim.getJunctionPreviews(), this.sim.getCurrentLevel(), this.buttons.coach);
    const b = this.board;
    // Even the largest check mark and speech tail stop short of the deck.
    this.popupObstacles = [...b.signs.map(q => ({ ...q, y: q.y - 2 * b.bridge, h: q.h - 4 * b.bridge })),
      ...this.bubbles.map(q => previewBounds(q, b.unit))];
    if (this.buttons.coach) this.popupObstacles.push(this.buttons.coach);
    // Any outgoing preview can become the live formula during a quick drag.
    if (this.bubbles.length) {
      // A phone drag may also need either margin for covered sign values.
      const w = b.compact ? b.width : Math.max(...this.bubbles.map(q => dragFormula(b, q.preview).w));
      const h = FORMULA_HEIGHT * b.ui;
      const pad = 10 + 4 * b.unit;
      const strip = { x: b.width / 2, y: b.top + h / 2, w: w + 2 * pad, h: h + 2 * pad };
      this.popupObstacles.push(strip);
      this.popupObstacles.push({ ...strip, y: b.bottom - h / 2 });
    }
    if (s.status === 'won' || s.status === 'lost') {
      const { panel } = this.buttons;
      this.popupObstacles.push({ ...panel, y: panel.y - 6 * b.ui, h: panel.h + 36 * b.ui });
    }
  }

  private optimal() {
    const s = this.sim.getState();
    if (this.route === undefined) {
      this.route = solveFromCurrentState(this.sim.getCurrentLevel(), s.currentNodeId, s.visitedEdgeIds,
        s.score, s.moves, s.equippedCharms);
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

  isWinCardInteractive(): boolean {
    return this.sim.getState().status === 'won' && this.winRevealElapsed >= REVEAL_DELAY;
  }

  get levelsOpen() { return !!this.levels; }
  get paused() { return this.rulesOpen || this.levelsOpen; }

  showLevels(chapter: number) {
    if (!CHAPTERS.some(ch => ch.id === chapter)) return false;
    this.levels = levelsLayout(this.board, this.sim.getState(), chapter, this.sim.getAllLevels());
    this.panelPainted = false;
    return true;
  }

  canSelectLevel(level: number) {
    return this.levels?.tiles.some(tile => tile.level === level && !tile.locked);
  }

  closeLevels() {
    this.levels = undefined;
    this.panelPainted = false;
    if (this.winFrameMs !== undefined) this.winFrameMs = performance.now();
  }

  get rulesOpen() { return this.rulesVisible; }
  get tutorialStep() { return this.buttons.coach?.step ?? 0; }
  get tutorialActive() { return !!this.buttons.coach; }

  private visibleSpotlight() {
    const coach = this.buttons.coach;
    if (!coach || this.dragging || this.paused) return;
    // A continuous drag can cross several bridges before the next frame.
    // Only prepare the hand path for the step the player actually sees.
    if (!this.spotlight) {
      const s = this.sim.getState(), b = this.board;
      const path = tutorialPath(s, b.level, this.optimal()?.edgeIds ?? []);
      if (!path.stroke.length) return;
      const signs = b.signs.map(q => ({ ...q, y: q.y - 5 * b.bridge, w: 74 * b.bridge, h: 62 * b.bridge }));
      const previews = this.bubbles.map(q => ({ x: q.x, y: q.y, w: q.w * 1.12 + 6 * b.unit, h: q.h * 1.12 + 6 * b.unit }));
      const p = b.nodes[s.currentNodeId];
      const face = { x: p.x, y: p.y - b.lift[s.currentNodeId] - 14 * b.hero, w: 39 * b.hero, h: 32 * b.hero };
      this.spotlight = new Spotlight(b, coach.step, path, [...signs, ...previews, { ...coach, h: coach.h + 8 * b.ui }], face);
    }
    return this.spotlight;
  }

  getOnboardingSpotlight(): OnboardingSpotlight {
    return this.visibleSpotlight()?.frame(this.time - this.coachStart) ?? {
      active: false, level: this.sim.getState().level, step: 0, mode: 'none',
      focusEdgeIds: [], pulsePhase: 0, pulseScale: 1, dimAlpha: 0, handPos: null,
    };
  }

  setRulesOpen(open: boolean) {
    this.rulesVisible = open;
    this.panelPainted = false;
    // Victory timings use the crossing timestamp. Exclude time spent reading.
    if (!open && this.winFrameMs !== undefined) this.winFrameMs = performance.now();
  }

  refreshTutorial() {
    this.updateControls();
  }

  getInteractiveTargets(): InteractiveTarget[] {
    const { modal, hud, tags, rewind, help, rules, coach } = this.buttons;
    const s = this.sim.getState();
    const simple = ({ id, label, kind, x, y, radius }: Control) => ({ id, label, kind, x, y, radius });
    if (this.levels) return this.levels.targets.map(simple);
    if (this.rulesOpen) return [rules.resume, rules.replay].map(simple);
    const levels = this.buttons.levelsButton;
    if (s.status === 'won' && !this.isWinCardInteractive()) return [simple(help), simple(levels)];
    if (modal.length) return [...(rewind ? [rewind] : []), ...modal, help,
      ...(s.status === 'charm_select' ? [] : [levels])].map(simple);
    const first = this.optimal()?.edgeIds[0];
    const edges = this.sim.getAvailableOutgoingEdges().sort((a, b) => Number(b.id === first) - Number(a.id === first));
    const targets: InteractiveTarget[] = edges.map(edge => ({
      id: 'edge:' + edge.id, kind: 'edge', label: bridgeLabel(this.sim, edge.bridge), ...this.board.curves[edge.id].mid,
      radius: this.board.canal * 0.46,
    }));
    const level = this.sim.getCurrentLevel();
    for (const id of s.validStartNodeIds) {
      if (isAlternateDock(s, id, level)) targets.push({
        id: 'start:' + id, kind: 'node', label: 'Dock ' + id, ...this.board.nodes[id], radius: this.board.canal * 0.49,
      });
    }
    if (rewind) targets.push(simple(rewind));
    if (coach && !this.dragging) targets.push(simple(coach.skip));
    return [...targets, ...hud.map(simple), simple(levels), ...tags.map(simple)];
  }

  get geometry() { return this.board; }

  controlAt(p: Point) {
    const { modal, hud, tags, rewind, help, coach, rules } = this.buttons;
    const { ui } = this.board;
    function hit(q: Control) {
      if (q.kind === 'charm_option') {
        const dx = Math.abs(p.x - q.x) / q.radius, dy = (p.y - q.y) / q.radius;
        // Include the lifted medallion and every corner of the lower ribbon.
        return Math.hypot(dx, dy) <= 1.07 || Math.hypot(dx, dy + 0.12) <= 1.07 ||
          (dx <= 1.14 && dy >= 0.36 && dy <= 1.59);
      }
      if (!q.w || !q.h) return distance(q, p) <= q.radius;
      // The secondary challenge keeps the whole row tappable.
      const w = q.id === 'ui_retry_alt_dock' ? q.w + 48 * ui : q.w;
      return contains({ ...q, w, h: q.h }, p);
    }
    if (this.levels) {
      if (!contains(this.levels.panel, p)) return this.levels.close.id;
      return this.levels.targets.find(hit)?.id;
    }
    if (this.rulesOpen) {
      if (hit(rules.replay)) return rules.replay.id;
      if (hit(rules.resume) || hit(rules.close) || !contains(rules.panel, p)) return rules.resume.id;
      return;
    }
    if (hit(help)) return help.id;
    if (coach && !this.dragging && hit(coach.skip)) return coach.skip.id;
    const { status, moves } = this.sim.getState();
    if (status !== 'charm_select' && hit(this.buttons.levelsButton)) return 'ui_levels';
    if (status === 'won' && !this.isWinCardInteractive()) {
      return hud.find(q => (q.id === 'ui_mute' || q.id === 'ui_haptics') && hit(q))?.id;
    }
    const selected = modal.find(hit);
    if (selected) return selected.id;
    if (status === 'charm_select') return;
    if (rewind && hit(rewind)) return rewind.id;
    const tag = tags.find(q => contains({ ...q, w: 2.18 * q.radius, h: 2.35 * q.radius }, p));
    if (tag) return tag.id;
    const id = hud.find(hit)?.id;
    if ((id === 'ui_hint' && status !== 'playing') || (id === 'ui_undo' && moves === 0)) return;
    return id;
  }

  edgeLabelAt(p: Point) {
    const bubble = this.bubbles.find(q => contains(q, p));
    if (bubble) return bubble.preview.edgeId;
    const { hitScale, bridge, bridges } = this.board;
    const s = this.sim.getState();
    return bridges.find(({ edge, deck, mid }) => {
      if (s.visitedEdgeIds.includes(edge.id) || (edge.from !== s.currentNodeId && edge.to !== s.currentNodeId)) return false;
      return [deck, mid].some(center => contains({
        x: center.x, y: center.y - bridge * 39, w: hitScale * 62, h: hitScale * 47,
      }, p));
    })?.edge.id;
  }

  toggleTag(id: string) {
    this.inspectedTag = this.inspectedTag === id ? undefined : id;
  }

  dismissTag(p?: Point) {
    if (!this.inspectedTag) return false;
    const tag = this.buttons.tags.find(q => q.id === this.inspectedTag);
    this.inspectedTag = undefined;
    // Consume a tap on the card itself, but let a board press start sailing.
    return !p || !!tag && contains(charmCard(this.board, tag), p);
  }

  blockCurrent(id: string) {
    this.blocked = { id, until: this.time + 0.45 };
  }

  dismissLaunchIntro() {
    this.launchIntroDismissed = true;
  }

  // A fresh board (including a menu re-selection) starts a new comparison.
  // Retry and Undo keep the score to beat within this session only.
  beginNight() {
    this.launchIntroDismissed = false;
    this.lastLossScore = undefined;
  }

  setMouseHover(p: Point, target?: string) {
    if (this.levels) {
      const locked = this.levels.tiles.some(tile => tile.id === target && tile.locked);
      this.setPointer(!locked && contains(this.levels.panel, p) ? target : undefined);
      return;
    }
    if (this.rulesOpen) {
      const { resume } = this.buttons.rules;
      const overResume = contains({ ...resume, w: resume.w!, h: resume.h! }, p);
      this.setPointer(target === resume.id && !overResume ? undefined : target);
      return;
    }
    this.setPointer(target);
    // Undo and Retry share IDs with dock and modal actions. Only label the circles.
    this.tooltip = target === 'ui_levels' ? this.buttons.levelsButton : this.buttons.hud.find(q => distance(q, p) <= q.radius);
    // Trust hit testing: a forced route ending at the last dock can be a finish.
    if (target === 'ui_undo' && !this.tooltip) {
      const s = this.sim.getState(), back = s.steps.at(-1);
      if (s.status === 'playing' && back) this.undoDock = this.board.nodes[back.fromNodeId];
    }
  }

  setPointer(hover?: string, pressed?: string, dragging = false) {
    if (hover !== this.hover) this.panelPainted = false;
    this.tooltip = undefined;
    this.undoDock = undefined;
    this.hover = hover;
    this.pressed = pressed;
    this.dockHold = undefined;
    this.dragging = dragging;
    if (dragging && this.buttons.coach?.step === 0) {
      this.debutDismissed = true;
      this.buttons.coach = undefined;
      this.spotlight = undefined;
    }
    this.canvas.style.cursor = dragging ? 'grabbing' : hover ? 'pointer' : 'default';
    if (!dragging) this.setDragPreview();
  }

  showDockHold(id: string) {
    this.dockHold = { id, start: this.time };
  }

  setDragPreview(edgeId?: string, progress = 0, point?: Point, speed = 0) {
    this.arrival = undefined;
    this.activePointerPos = point ?? null;
    if (!edgeId) {
      this.drag = undefined;
      return 0;
    }
    this.glide = this.settle = undefined;
    this.blocked = undefined;
    this.drag = { edgeId, boatT: clamp(progress), speed };
    return this.drag.boatT;
  }

  // The scoring radius begins just before the dock centre. Finish those last
  // pixels under the finger without replaying a click glide or arming an undo.
  approachDock(boatT: number, edgeId?: string, speed = 0) {
    if (edgeId && this.sim.getState().status === 'playing') this.arrival = { edgeId, boatT, speed };
    else if (this.arrival) this.arrival.boatT = Math.max(this.arrival.boatT, boatT);
  }

  settleDrag() {
    if (!this.drag || this.drag.boatT <= 0.08 || this.drag.boatT >= 0.9) return;
    this.settle = { ...this.drag, start: this.drag.boatT, age: 0 };
  }

  // Consume events synchronously. Several crossings can occur between frames.
  onAction(before: State, glideDuration = 0.22) {
    this.undoDock = undefined;
    const s = this.sim.getState(), event = s.lastEvent;
    this.settle = undefined;
    if (s.score < s.targetScore || s.level !== before.level) this.unlockedAt = -Infinity;
    else if (before.score < s.targetScore && event.bridgeOp) this.unlockedAt = this.time;
    if (before.status === 'won') this.lastLossScore = undefined;
    if (event.type === 'lose') {
      this.lastLossScore = s.lossReason === 'score_short' ? { level: s.level, score: s.score } : undefined;
    }
    if (event.type === 'move' || event.type === 'start_change' || event.type === 'undo') this.dismissLaunchIntro();
    this.route = undefined;
    if (s.level !== 1 && s.moves) this.debutDismissed = true;
    if (event.type === 'reset' || event.type === 'charm' || s.level !== before.level) {
      this.debutDismissed = false;
      this.welcome = undefined;
      if (before.status === 'charm_select' && event.type === 'charm') {
        // Capture the old picker before the new Night replaces its controls.
        const id = s.equippedCharms.at(-1)!;
        const picked = this.buttons.modal.find(q => q.id === 'charm:' + id)!;
        const y = picked.drawnY ?? picked.y;
        this.welcome = { id, from: { x: picked.x / this.board.width, y: y / this.board.height } };
      }
    }
    if (this.board.level !== this.sim.getCurrentLevel()) this.prepareBoard(this.board.width, this.board.height);
    if (event.type === 'win') {
      this.winRevealElapsed = 0;
      this.winFrameMs = performance.now();
      this.popups = [];
    }
    this.updateControls();
    this.inspectedTag = undefined;
    this.blocked = undefined;
    if (event.type === 'reset' || event.type === 'start_change' || event.type === 'charm' ||
        (event.type === 'hint' && before.hintMode === 'rewind')) {
      this.flashes.clear();
      this.glide = undefined;
      this.facing = 1;
      this.clearImpacts();
      this.popups = [];
      if (s.status !== 'charm_select' && event.type !== 'hint') this.lights = [];
    } else if (event.edgeId) {
      const { edgeId } = event;
      const curve = this.board.curves[edgeId];
      const end = curve.edge.to === s.currentNodeId ? 1 : 0;
      this.glide = glideDuration ? { edgeId, start: 1 - end, end, age: 0, duration: glideDuration } : undefined;
      this.facing = (curve.b.x - curve.a.x) * (end ? 1 : -1);
      if (event.type === 'undo') {
        this.flashes.clear();
        this.popups = [];
        this.clearImpacts();
      } else {
        this.crossed.set(edgeId, this.time);
        const mul = event.bridgeOp === 'mul';
        const color = mul ? '#FFDF51' : event.bridgeOp === 'sub' ? '#BDE4FF'
          : event.bridgeOp === 'div' ? BRIDGES.div_whirlpool.top : P.fireflyGold;
        const step = s.steps.at(-1)!;
        const beats = step.breakdown;
        const special = step.triggeredCharms.length > 0;
        const unlocked = before.score < s.targetScore && s.score >= s.targetScore;
        if (mul || unlocked) {
          const length = s.steps.reduce((sum, step) => sum + this.board.curves[step.edgeId].length, 0);
          this.canalSweep = { start: this.time, count: s.steps.length, length };
        }
        if (s.score > before.score) this.hudHitAt = this.time;
        this.impact(curve, color, s.combo, special, unlocked);
        const echo = step.triggeredCharms.includes('echo_bell');
        const beatTime = mul || echo ? 0.22 : BEAT;
        // Use each resolved multiplier (including boosts and echoes) before
        // any subsequent additive charm bonus.
        const labels = beats.map(({ label, scoreAfter }, i) => {
          if (mul && label.startsWith('×')) {
            const from = i ? beats[i - 1].scoreAfter : step.scoreBefore;
            return `${from} × ${label.slice(1)} → ${scoreAfter}!`;
          }
          return echo && i === 0 ? label + ' → ' + scoreAfter : label;
        });
        if (special) labels.push('=' + step.scoreAfter + (mul ? '!' : ''));
        const b = this.board, size = 44 * b.unit;
        const w = Math.min(b.width - 20, 180 * b.unit, Math.max(...labels.map(label => vectorTextWidth(label, size))));
        const h = size + 4;
        const dock = b.nodes[s.currentNodeId];
        const gap = mul ? 36 * b.hero + 4 : b.faceGap;
        const face = { x: dock.x, y: dock.y - b.lift[s.currentNodeId] - 16 * b.hero,
          w: 2 * gap, h: 2 * gap };
        const obstacles = [...this.popupObstacles, ...(glideDuration ? glideBounds(b, curve, gap) : [face])];
        if (this.activePointerPos) obstacles.push({ ...this.activePointerPos, w: 2 * THUMB_RADIUS, h: 2 * THUMB_RADIUS });
        const lane = mul
          ? equationLane(b, { x: face.x, y: face.y - gap - 30 * b.unit }, obstacles)
          : popupLane(b, { ...curve.deck, w, h }, 56 * b.unit, obstacles);
        if (lane) {
          // Retire older sequences that would collide with the new reward
          // or jump to another lane midway through this crossing.
          obstacles.push(sweptBox(lane, 8));
          this.popups = this.popups.filter(p => {
            const path = sweptBox(p.lane);
            return !obstacles.some(o => overlaps(path, o));
          });
          labels.forEach((label, i) => {
            const charmId = beats[i]?.charmId;
            const total = i === beats.length;
            const equation = mul && !!beats[i]?.label.startsWith('×');
            this.popups.unshift({ lane, equation, age: -beatTime * i, life: total ? 0.68 : special ? beatTime : 0.75,
              label, charmId, color: charmId || total ? P.fireflyGold : color });
          });
        }
      }
    }
    this.setDragPreview();
    if ((event.type === 'reset' || event.type === 'charm') && this.welcome?.id !== 'rainbow_lantern' &&
        s.status === 'playing' && s.equippedCharms.includes('rainbow_lantern')) {
      this.flash('rainbow_lantern');
    }
  }

  private flash(id: CharmId, arrival = false) {
    this.flashes.set(id, { start: this.time, arrival });
    const tag = this.buttons.tags.find(q => q.id === 'tag:' + id);
    if (!tag) return;
    const count = arrival ? 10 : 9;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * tag.radius;
      this.particles.push({ x: tag.x, y: tag.y - tag.radius * (arrival ? 1 : 0.55), vx: arrival ? spread * 0.6 : spread,
        vy: -tag.radius * (6 + Math.random() * 4), kind: 'star', size: tag.radius * 0.24,
        age: 0, life: 0.45, color: i % 2 ? P.fireflyGold : P.cream });
    }
    this.trimParticles();
  }

  private trimParticles() {
    if (this.particles.length > MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES);
  }

  private impact(curve: CanalCurve, color: string, combo: number, special: boolean, unlocked: boolean) {
    const { deck, edge: { bridge } } = curve;
    const mul = bridge.op === 'mul', big = unlocked || (mul && bridge.value >= 3);
    const start = this.time;
    this.shake = { start, amplitude: big ? 9.5 : mul ? 7 : 3.5, duration: big ? 0.21 : mul ? 0.16 : 0.095 };
    this.shockwaves.push({ ...deck, start, radius: big ? 150 : mul ? 128 : 95, color: big ? '#FFE85C' : color });
    if (mul || unlocked) {
      this.shockwaves.push({ ...deck, start, radius: big ? 116 : 98, color: unlocked ? '#52FAFF' : '#FFF7A0' });
    }
    this.totalImpactBursts++;
    const extra = (big ? 12 : mul ? 8 : 0) + (special ? 4 : 0);
    this.burst(deck, color, { count: Math.min(44, 25 + combo + extra), stars: mul || special || unlocked });
  }

  private burst(p: Point, color: string, impact?: { count: number; stars: boolean }) {
    const count = impact?.count ?? 25;
    const u = this.board.unit;
    for (let i = 0; i < count; i++) {
      const kind = !impact ? 'firework' : i % 3 === 0 ? 'droplet' : impact.stars && i % 2 ? 'star' : 'spark';
      const a = i * TAU / count + Math.random() * 0.14;
      const speed = (impact ? 235 : 150) * (0.65 + Math.random() * 0.85) * u;
      const drop = kind === 'droplet';
      this.particles.push({
        ...p, kind, vx: Math.cos(a) * speed,
        vy: drop ? -(0.55 + Math.abs(Math.sin(a))) * speed : Math.sin(a) * speed - 38 * u,
        age: 0, life: (impact ? 0.48 : 0.86) + Math.random() * 0.26,
        size: ((drop ? 4 : 7) + Math.random() * 5) * u,
        color: drop ? (i % 2 ? '#67E8F9' : '#22D3EE') : i % 4 ? color : P.cream,
      });
    }
    this.trimParticles();
  }

  private drawShockwaves() {
    if (!this.shockwaves.length) return;
    const c = this.ctx, u = this.board.unit;
    c.save();
    this.shockwaves = this.shockwaves.filter(({ start, x, y, radius, color }) => {
      const f = (this.time - start) / IMPACT_SEC;
      if (f >= 1) return false;
      const r = (18 + (radius - 18) * f * (2 - f)) * u;
      c.globalAlpha = (1 - f) * 0.32;
      oval(c, x, y, r, r, null, 17 * u, color);
      c.globalAlpha = 1 - f * f;
      oval(c, x, y, r, r, null, (6 - 4 * f) * u, color);
      oval(c, x, y, r, r, null, 1.8 * u, '#FFFFFF');
      return true;
    });
    c.restore();
  }


  // Return from the latest landing at constant arc speed. A following
  // addition must not move the start of a sweep already in flight.
  private drawCanalSweep(s: State) {
    if (!this.canalSweep) return;
    const { start, count, length } = this.canalSweep;
    const f = (this.time - start) / SWEEP_SEC;
    if (f >= 1 || s.status === 'lost' || count > s.steps.length) {
      this.canalSweep = undefined;
      return;
    }
    const c = this.ctx, b = this.board, u = b.unit;
    const head = f * length, tail = Math.max(0, head - Math.min(length * 0.30, 240 * u));
    const wave = new Path2D();
    let d = 0, i = count - 1;
    let curve = b.curves[s.steps[i].edgeId], q = curve.mid;
    c.save();
    c.globalAlpha = clamp((1 - f) * 5);
    // Sample only the short moving section, including bends across docks.
    for (let j = 0; j <= 24; j++) {
      const offset = tail + (head - tail) * j / 24;
      while (i > 0 && d + curve.length < offset) {
        d += curve.length;
        curve = b.curves[s.steps[--i].edgeId];
      }
      const t = (offset - d) / curve.length;
      q = curve.at(curve.edge.from === s.steps[i].toNodeId ? t : 1 - t);
      if (j === 0) wave.moveTo(q.x, q.y);
      else wave.lineTo(q.x, q.y);
      if (j % 3 === 0) {
        const side = j % 2 ? 1 : -1;
        twinkle(c, q.x + side * 16 * u, q.y - Math.sin(j + 16 * f) * 18 * u, (4 + j / 4) * u, '#FFF690');
      }
    }
    paint(c, wave, null, b.canal * 0.93, '#FFB12166');
    paint(c, wave, null, 22 * u, '#FFCD29');
    paint(c, wave, null, 11 * u, '#FFFFB4');
    halo(c, q.x, q.y, 58 * u, '#FFEA43');
    twinkle(c, q.x, q.y, 26 * u, '#FFFFFF');
    c.restore();
  }

  private drawNetwork(s: State, choosing: boolean) {
    const c = this.ctx, b = this.board, u = b.unit;
    const t = this.time;
    const intro = s.level === 1 && s.moves === 0 && s.status === 'playing';
    // The automatic gold arrows and far-dock halo would give away the answer.
    const autoHint = intro && !choosing && !this.dragging && s.hintMode === 'none';
    const hints = s.hintMode === 'continue' ? s.hintEdgeIds : autoHint ? this.optimal()?.edgeIds.slice(0, 1) ?? [] : [];
    const available = this.sim.getAvailableOutgoingEdges();
    const beacon = bridgesLeft(s) > 0;
    const shimmer = pulse(t * 5);
    const moving = this.drag ?? this.settle;
    for (const [i, curve] of Object.values(b.curves).entries()) {
      water(c, curve, b, t, i);
      const visited = s.visitedEdgeIds.includes(curve.edge.id);
      if (curve.edge.id === moving?.edgeId) {
        const fromEnd = curve.edge.to === s.currentNodeId;
        litCanal(c, curve, b, t, i, this.cache, s.status === 'lost', fromEnd ? 1 - moving.boatT : moving.boatT, fromEnd !== visited);
      } else if (visited) litCanal(c, curve, b, t, i, this.cache, s.status === 'lost');
      else if (beacon) {
        // A broken gold trail leaves the solid wake to completed crossings.
        c.save();
        c.globalAlpha = 0.62 + 0.38 * shimmer;
        paint(c, curve.path, null, b.canal * (0.53 + 0.21 * shimmer), '#FFB02073');
        if (!available.includes(curve.edge)) {
          c.setLineDash([0, 18 * u]);
          paint(c, curve.path, null, (6 + 4 * shimmer) * u, P.fireflyGold);
        }
        c.restore();
      }
    }
    const chain = !this.dragging && this.hover?.startsWith('chain:') ? this.hover.slice(6).split(',') : [];
    for (const edge of available) {
      if (!hints.includes(edge.id) && !chain.includes(edge.id)) {
        const mode = this.focused(edge.id) ? 'hover' : beacon ? 'hint' : 'available';
        guide(c, b.curves[edge.id], b, t, s.currentNodeId, mode);
      }
    }
    for (const id of hints) {
      if (!chain.includes(id)) guide(c, b.curves[id], b, t, s.currentNodeId, 'hint');
    }
    let from = s.currentNodeId;
    for (const id of chain) {
      if (s.visitedEdgeIds.includes(id)) continue;
      const curve = b.curves[id];
      guide(c, curve, b, t, from, 'hover');
      from = destination(curve.edge, from)!;
    }
    const back = s.steps.at(-1);
    if (s.hintMode === 'rewind' && s.hintRewindCount) {
      for (const step of s.steps.slice(-s.hintRewindCount)) {
        guide(c, b.curves[step.edgeId], b, t, step.toNodeId, 'back');
      }
    } else if (back && (this.undoDock || this.drag?.edgeId === back.edgeId)) {
      guide(c, b.curves[back.edgeId], b, t, s.currentNodeId, 'back');
    }
    for (const curve of b.bridges) {
      if (!curve.edge.directed) continue;
      if (!s.visitedEdgeIds.includes(curve.edge.id)) rapids(c, curve, u, t);
      if (this.blocked?.id === curve.edge.id && this.blocked.until > t) {
        paint(c, curve.path, null, b.canal * 0.82, '#FF61497F');
        for (const f of [0.24, 0.76]) chevron(c, curve, f, false, u * (1.7 + pulse(t * 28)), '#FFEC80');
      }
    }
    this.drawCanalSweep(s);
    const firstSpan = intro && hints.length ? b.curves[hints[0]].edge : undefined;
    const introDock = firstSpan && destination(firstSpan, s.currentNodeId);
    // Demonstrate an alternate launch on the first fog circuit.
    let cueDock: string | undefined;
    if (s.level === 3 && s.status === 'playing' && !s.moves && s.lastEvent.type !== 'start_change' &&
        !this.launchIntroDismissed && s.elapsedSec < 2.4 && !this.hover && !this.dragging) {
      const anchors = s.validStartNodeIds.filter(id => isAlternateDock(s, id, b.level));
      cueDock = anchors.find(id => id === s.alternateDockNodeId) ?? anchors.at(-1);
    }
    let launchPreview: { p: Point; alpha: number } | undefined;
    for (const [id, p] of Object.entries(b.nodes)) {
      const current = id === s.currentNodeId;
      const hover = this.hover === 'node:' + id;
      const r = b.canal * 0.49;
      if (isAlternateDock(s, id, b.level)) {
        const f = pulse(t * 3.6);
        const radius = r * (1.03 + 0.11 * (hover ? 1 : f));
        oval(c, p.x, p.y, r, r * 0.9, hover ? '#82FFEE70' : '#76D4FF30');
        c.save();
        c.lineCap = 'round';
        c.setLineDash([0, radius * 0.375]);
        c.globalAlpha = hover ? 1 : 0.6 + 0.34 * f;
        oval(c, p.x, p.y, radius, radius * 0.9, null, (hover ? 6 : 4.5) * u, '#A3FFF3');
        c.restore();
        if (id === cueDock) launchPreview = { p, alpha: clamp((2.4 - s.elapsedSec) / 0.5) };
        else if (hover && !this.dragging) launchPreview = { p, alpha: 1 };
        else drawDockAnchor(c, p.x, p.y, 0.036 * r);
      } else if (id === introDock) {
        // Match the first arrow's rhythm at its far end (dock B on entry).
        const radius = r * (0.94 + 0.16 * shimmer);
        halo(c, p.x, p.y, r * 1.6, '#FFD16692');
        oval(c, p.x, p.y, radius, radius * 0.9, '#FFDB5326', (4 + 2 * shimmer) * u, P.fireflyGold);
        oval(c, p.x, p.y, radius - 3 * u, radius * 0.9 - 3 * u, null, 1.8 * u, '#FFF7B4');
      } else if (current || intro) {
        if (current && s.lastEvent.type === 'start_change' && s.elapsedSec < 0.8) {
          const f = s.elapsedSec / 0.8;
          const radius = r * (1.5 + 1.3 * f);
          c.save();
          c.globalAlpha = 1 - f;
          oval(c, p.x, p.y, radius, radius * 0.85, null, 5 * u, P.fireflyGold);
          c.restore();
        }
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
    if (this.dockHold) {
      const p = b.nodes[this.dockHold.id], f = clamp((t - this.dockHold.start) * 1000 / DOCK_HOLD_MS);
      const ring = new Path2D();
      ring.arc(p.x, p.y, b.canal * 0.52, -Math.PI / 2, TAU * f - Math.PI / 2);
      paint(c, ring, null, 6 * u, '#91FFF6');
      launchPreview = { p, alpha: f };
    }
    // Paint the preview above the scenery so tree crowns can't hide START.
    return launchPreview;
  }

  private drawLaunchPreview(p: Point, alpha: number) {
    const c = this.ctx, b = this.board, r = b.canal * 0.49;
    // Composite the whole boat once so overlapping strokes stay translucent.
    c.save();
    c.globalAlpha = 0.48 * alpha;
    this.cache.draw(c, 'launch', p.x, p.y - 0.4 * r);
    c.globalAlpha = alpha;
    const tag = launchTag(b, p);
    box(c, tag.x, tag.y, tag.w, tag.h, tag.h / 2, P.ink, 2.5 * b.unit, '#A3FFF3');
    drawVectorText(c, 'START', tag.x, tag.y, 13 * b.unit, P.cream);
    c.restore();
    drawDockAnchor(c, p.x, p.y + 0.515 * r * alpha, (0.036 - 0.018 * alpha) * r);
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
      // Smoke moves independently of the two cached lighting states.
      if (light < 0.99) this.cache.draw(c, house.roofVariant + false, p.x, p.y);
      if (light > 0.01) {
        c.save();
        c.globalAlpha = light;
        drawChimneySmoke(c, p.x, p.y, {
          scale: b.cottage, roofVariant: house.roofVariant, time, seed: i * 0.23, litProgress: light,
        });
        this.cache.draw(c, house.roofVariant + true, p.x, p.y);
        c.restore();
      }
    });
  }

  private drawBridges(s: State, captain: Box, spotlight?: OnboardingSpotlight, foreground = false) {
    const c = this.ctx, b = this.board, time = this.time;
    const beacon = bridgesLeft(s) > 0;
    for (const curve of b.bridges) {
      const { edge, deck } = curve;
      const focus = spotlight?.focusEdgeIds.includes(edge.id) ? spotlight : undefined;
      if (!!focus !== foreground) continue;
      const age = time - (this.crossed.get(edge.id) ?? -Infinity);
      const popScale = jellyScale(age);
      const visited = s.visitedEdgeIds.includes(edge.id);
      const adjacent = !visited && s.status === 'playing' &&
        (edge.from === s.currentNodeId || (!edge.directed && edge.to === s.currentNodeId));
      const lanternLit = edge.bridge.op === 'mul' && (age < 0.84 || this.focused(edge.id) || this.glide?.edgeId === edge.id);
      const label = visited ? edge.bridge.label : bridgeLabel(this.sim, edge.bridge);
      const opts = {
        adjacent, lanternLit,
        kind: edge.bridge.kind, label, boosted: label !== edge.bridge.label, time, popScale,
        scale: b.bridge * (focus?.pulseScale ?? 1), guidePulse: focus?.pulsePhase,
        visited, hovered: this.focused(edge.id), beacon: beacon && !visited, flashAlpha: hitFlash(age),
      };
      // The eddy passes behind the deck. Other bridges can reuse the timber
      // between hits while sails, fog, beams and labels stay live.
      if (edge.bridge.op !== 'div' && !opts.beacon && !focus && !lanternLit && age >= IMPACT_SEC) {
        this.cache.draw(c, edge.id + visited, deck.x, deck.y);
        if (visited || edge.bridge.op !== 'add') drawBridgeDeck(c, deck.x, deck.y, curve.angle, opts, 'animated');
      } else drawBridgeDeck(c, deck.x, deck.y, curve.angle, opts);
      if (edge.directed) flowBadge(c, curve, b.unit, this.blocked?.id === edge.id && this.blocked.until > time, time);
      if (edge.bridge.kind === 'mul_lighthouse' && age < 0.55) lighthouseFlash(c, curve, b, age);
      // Keep the value beside the boat while it crosses the sign. The
      // tether stays anchored to the deck, independent of input tracking.
      const sign = { x: deck.x, y: deck.y - 39 * b.bridge, w: 84 * b.bridge, h: 70 * b.bridge };
      const moving = this.drag ?? this.glide ?? this.settle ?? this.arrival;
      if (moving && overlaps(sign, captain)) {
        const obstacles = [...this.popupObstacles, ...this.shiftedSigns,
          ...this.popups.map(p => sweptBox(p.lane, 4)), captain];
        const anchor = { ...sign, y: Math.min(sign.y - sign.h, captain.y - (captain.h + sign.h) / 2 - 2) };
        const lane = popupLane(b, anchor, 0, obstacles);
        if (lane) {
          this.shiftedSigns.push(lane);
          const post = new Path2D();
          post.moveTo(deck.x, deck.y);
          post.lineTo(lane.x, lane.y);
          paint(c, post, null, 5 * b.unit, P.ink);
          paint(c, post, null, 2.5 * b.unit, P.fireflyGold);
          drawBridgeBadge(c, lane.x, lane.y + 39 * opts.scale, opts);
          continue;
        }
      }
      drawBridgeBadge(c, deck.x, deck.y, opts);
    }
  }

  private boatPose(s: State, dt: number, lanternGlow: number) {
    const b = this.board, time = this.time;
    const moving = this.drag ?? this.settle ?? this.arrival;
    let tilt: number | undefined;
    let pos = b.nodes[s.currentNodeId], bounce = 0, lift = b.lift[s.currentNodeId];
    if (this.glide) {
      const g = this.glide;
      const f = clamp((g.age += dt) / g.duration);
      const t = g.start + (g.end - g.start) * f * (2 - f);
      const curve = b.curves[g.edgeId];
      pos = curve.at(t);
      lift = b.lift[curve.edge.from] * (1 - t) + b.lift[curve.edge.to] * t;
      bounce = Math.sin(f * Math.PI) * (curve.edge.bridge.kind === 'mul_lighthouse' && s.lastEvent.type !== 'undo' ? 39 : 11);
      if (f === 1) this.glide = undefined;
    } else if (moving) {
      const curve = b.curves[moving.edgeId];
      const forward = (curve.edge.from === s.currentNodeId) !== !!this.arrival;
      const t = forward ? moving.boatT : 1 - moving.boatT;
      pos = curve.at(t);
      const docked = this.settle ? this.settle.age / SETTLE_SEC : 0;
      lift *= docked;
      const heading = curve.heading(t) + (forward ? 0 : Math.PI);
      // Pick a stable mirror for the whole arc. Reversing it at a vertical
      // tangent would flip the captain across the hull halfway through a bend.
      this.facing = (curve.b.x - curve.a.x) * (forward ? 1 : -1);
      const cos = Math.cos(heading) * (this.facing < 0 ? -1 : 1);
      tilt = Math.atan2(Math.sin(heading), cos) * (1 - docked);
      this.paddlePhase += dt * (3 + moving.speed * 15);
      moving.speed *= Math.exp(-8 * dt);
    }
    const mood = (this.glide || this.dragging) && s.status === 'playing' ? 'speeding' : s.otterMood;
    if (this.blocked && time < this.blocked.until) {
      const remaining = this.blocked.until - time;
      pos = { ...pos, x: pos.x + Math.sin(remaining * 61) * remaining * 14 * b.unit };
    }
    const scale = b.hero;
    let basin: { x: number; y: number; reveal: number } | undefined;
    if (s.status === 'won') {
      const { panel } = this.buttons;
      const bottom = panel.y + panel.h / 2 + 8 * b.ui; // include the shadow
      const dockY = b.nodes[s.currentNodeId].y - b.lift[s.currentNodeId];
      // Allow for the full hat, rocking and raised paws at the final scale.
      const minY = bottom + 56 + 54 * scale;
      if (dockY < minY) {
        const t = clamp((this.winRevealElapsed - 0.1) / (REVEAL_DELAY - 0.1));
        const f = t * t * (3 - 2 * t);
        const y = Math.max(minY, (bottom + b.bottom) / 2);
        basin = { x: panel.x, y, reveal: f };
        pos = { x: pos.x + (panel.x - pos.x) * f, y: pos.y + (y - pos.y) * f };
        lift *= 1 - f;
        bounce *= 1 - f;
      }
    }
    // Resolve the pose once, before bridge signs, then paint above the decks.
    const captain = { x: pos.x, y: pos.y - lift - (25 + bounce) * 0.64 * scale, w: 126 * scale, h: 122 * scale };
    const draw = () => {
      if (basin) victoryBasin(this.ctx, basin.x, basin.y, scale, time, basin.reveal);
      halo(this.ctx, pos.x, pos.y - lift, 89 * scale, mood === 'dizzy' ? '#FF7A907F' : '#FFE87580');
      drawOtterCaptain(this.ctx, pos.x, pos.y - lift, {
        scale, facing: this.facing, mood, time, lanternGlow, bounce, tilt,
        paddlePhase: moving ? this.paddlePhase : undefined,
      });
    };
    return { captain, draw };
  }

  private effects(s: State, dt: number, captain: Box) {
    const c = this.ctx, { width, height, unit: u } = this.board;
    if (s.status === 'won' && (this.nextBurst -= dt) <= 0) {
      // Launch the first pair outside the area reserved for the card.
      const first = this.winRevealElapsed < 0.2;
      const y = height * (0.53 + 0.11 * Math.random());
      const side = Math.random() < 0.5 ? 0.26 : 0.74;
      this.burst({ x: width * side, y }, first ? P.fireflyGold : tint[Math.floor(Math.random() * tint.length)]);
      if (first) this.burst({ x: width * (1 - side), y: y - 24 * u }, P.fireflyGold);
      this.nextBurst = 0.29;
    }
    c.save();
    this.particles = this.particles.filter(p => {
      const f = (p.age += dt) / p.life;
      if (f >= 1) return false;
      if (p.kind === 'spark') {
        // Integrate a turning velocity so each firefly curls out of the splash.
        const angle = dt * 3.6, x = p.vx, y = p.vy;
        p.vx = Math.cos(angle) * x - Math.sin(angle) * y;
        p.vy = Math.sin(angle) * x + Math.cos(angle) * y;
        p.x += (x + p.vx) * dt / 2;
        p.y += (y + p.vy) * dt / 2;
      } else {
        const accel = (p.kind === 'droplet' ? 1090 : 198) * u;
        p.x += dt * p.vx;
        p.y += dt * (p.vy + 0.5 * dt * accel);
        p.vy += dt * accel;
      }
      c.globalAlpha = clamp((1 - f) * 2);
      const faceGap = s.status === 'won' ? 20 : 4;
      c.globalAlpha *= clamp((boxDistance(captain, p) - faceGap * u) / (14 * u));
      if (!c.globalAlpha) return true;
      // Keep even the long launch streaks away from the sign lettering.
      if (this.board.signs.some(sign => contains(sign, p)) || this.shiftedSigns.some(sign => contains(sign, p))) return true;
      if (p.kind === 'firework') {
        const gap = Math.min(p.x, p.y, width - p.x, height - p.y);
        if (gap < 12 * u) return false;
        c.globalAlpha *= clamp((gap / u - 12) / 22);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.075, p.y - p.vy * 0.075);
        c.strokeStyle = p.color;
        c.lineWidth = 3 * u;
        c.stroke();
      }
      const r = p.size * (1 - f * 0.6);
      if (p.kind === 'spark') {
        c.globalAlpha *= 0.72 + 0.28 * Math.cos(19 * p.age + p.size);
        this.cache.draw(c, 'ember', p.x, p.y);
      } else if (p.kind === 'droplet') {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(Math.atan2(-p.vx, p.vy));
        oval(c, 0, 0, r * 0.64, r, p.color, 1.5 * u, '#0E7490');
        oval(c, -0.2 * r, -0.35 * r, r * 0.23, r * 0.3, P.cream);
        c.restore();
      } else twinkle(c, p.x, p.y, r, p.color);
      return true;
    });
    // Reflow can bring previously separate lanes together. Give the newest
    // crossing first choice, then keep only older labels clear of its rise.
    const occupied: Box[] = [];
    this.popups = this.popups.filter(p => {
      if (p.age <= 0 && p.age + dt > 0 && p.charmId) this.flash(p.charmId);
      const f = (p.age += dt) / p.life;
      if (f < 0) return true;
      if (f >= 1) return false;
      c.globalAlpha = clamp((1 - f) * 5);
      const size = u * (35 + 9 * Math.sin(Math.PI * f));
      // A rapid next crossing or drag can move the obstacles while an older
      // reward is fading. Recheck its whole lane, including the remaining beats.
      const { lane } = p;
      const path = sweptBox(lane);
      const gap = p.equation ? 36 * this.board.hero + 4 : s.status === 'won' ? captain.w / 2 + 8 : this.board.faceGap;
      const thumb = this.activePointerPos;
      if (boxDistance(path, captain) < gap || (thumb && boxDistance(path, thumb) < THUMB_RADIUS) ||
          this.popupObstacles.some(o => overlaps(path, o)) || this.shiftedSigns.some(o => overlaps(path, o))) {
        const face = { ...captain, w: 2 * gap, h: 2 * gap };
        const obstacles = [...this.popupObstacles, ...this.shiftedSigns, face];
        if (thumb) obstacles.push({ ...thumb, w: 2 * THUMB_RADIUS, h: 2 * THUMB_RADIUS });
        const next = p.equation ? equationLane(this.board, lane, obstacles) : popupLane(this.board, lane, lane.rise, obstacles);
        if (!next) return true;
        Object.assign(lane, next);
      }
      if (occupied.some(o => overlaps(sweptBox(lane), o))) return false;
      occupied.push(sweptBox(lane, 8));
      const rise = p.life < 0.3 ? Math.min(16 * u, lane.rise) : lane.rise;
      if (p.equation) drawEquation(c, p.label, lane, lane.y - rise * f, f);
      else drawVectorText(c, p.label, lane.x, lane.y - rise * f, size, p.color, lane.w);
      return true;
    });
    c.restore();
  }

  private drawPreviews(captain: Box, welcome: number) {
    const { ctx: c, board: b, activePointerPos: p } = this;
    const active = this.bubbles.find(q => this.focused(q.preview.edgeId));
    for (const q of this.bubbles) {
      if (q === active || ((this.drag || this.settle || this.arrival) && overlaps(q, captain))) continue;
      drawBubble(c, q, false, welcome);
    }
    if (!active) return;
    if (!p) return drawBubble(c, active, true, welcome);
    const { text, pill, strip, tags } = dragStrip(b, this.sim.getState(), active.preview, p, this.buttons);
    const { w, h, y } = pill;
    const bubble = clearThumb(b, active, p, this.bubbles, strip, captain, this.popups, this.shiftedSigns);
    if (bubble) drawBubble(c, bubble, true, welcome);
    else box(c, pill.x, pill.y, w + 7 * b.ui, h + 7 * b.ui, h, P.fireflyGold, 3 * b.ui, '#FFD16678');
    formulaPill(c, pill, text, active.preview.willExceedTarget);
    for (const { bridge, x } of tags) {
      box(c, x, y, 49 * b.ui, 33 * b.ui, 11 * b.ui, BRIDGES[bridge.kind].base, 3 * b.ui);
      drawVectorText(c, bridgeLabel(this.sim, bridge), x, y, 22 * b.ui, '#FFFFFF');
    }
  }

  private drawHud(s: State, muted: boolean, vibration: boolean, lanternGlow: number, welcome: number) {
    const { ui, compact } = this.board;
    const c = this.ctx, time = this.time;
    const { rewind, tags, counter, night, scoreW: w, side, stacked } = this.buttons;
    const { x: center, y: badgeY, w: badgeW, h: badgeH } = night;
    const left = bridgesLeft(s);
    const goal = crownGoal(s);
    if (this.tutorialStep === 3 && !this.buttons.coach?.back && !this.dragging) {
      const x = w / 2 + (compact ? 9 : 20) * ui;
      const f = pulse(time * 6);
      halo(c, x, 46 * ui, w * 0.82, '#FFCB4DDC');
      box(c, x, 46 * ui, w + 6 * ui, 79 * ui, 30 * ui,
        '#FFD76969', (2 + f * 3) * ui, '#FFF599');
    }
    const pillX = w / 2 + (compact ? 9 : 20) * ui, pillY = 47 * ui;
    const pop = this.hudPop, surge = clamp((time - this.hudHitAt) / IMPACT_SEC);
    c.save();
    c.translate(pillX, pillY);
    c.scale(1 + (pop - 1) * 0.56, pop);
    if (surge < 1) {
      c.globalAlpha = 1 - surge;
      halo(c, 0, -12 * ui, w * 0.8, '#FFCF47FF');
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        twinkle(c, w * (0.46 + 0.12 * surge) * Math.cos(a),
          (30 + 22 * surge) * ui * Math.sin(a) - 8 * ui, 10 * ui, '#FFEF73');
      }
      c.globalAlpha = 1;
    }
    drawHudLanternPill(c, 0, 0, w, 77 * ui, {
      score: s.score, target: goal ?? s.targetScore, mastery: goal !== null,
      unlockProgress: clamp((time - this.unlockedAt) / 0.65),
      star2Score: s.star2Score, star3Score: s.star3Score, time, lanternGlow,
    });
    c.restore();
    box(c, center, badgeY + 5 * ui, badgeW, badgeH, badgeH, '#16184680');
    box(c, center, badgeY, badgeW, badgeH, badgeH, '#3B3B98', 4 * ui,
      this.hover === 'ui_levels' ? P.fireflyGold : P.ink);
    box(c, center, badgeY - 2 * ui, badgeW - 7 * ui, badgeH - 8 * ui, badgeH, '#5B5BC0');
    box(c, center, badgeY + ui, badgeW - 10 * ui, badgeH - 13 * ui, badgeH, '#4949AD');
    const twoLines = compact && !stacked;
    const grid = (compact || stacked ? 4 : 7) * ui;
    const iconX = twoLines ? center + 29 * ui : center + badgeW / 2 - grid * 3.25;
    const titleY = badgeY - (twoLines ? 8 * ui : 0);
    for (const dx of [-0.76, 0.76]) for (const dy of [-0.76, 0.76]) {
      box(c, iconX + dx * grid, titleY + dy * grid, grid, grid, grid / 4, P.fireflyGold);
    }
    const number = s.level + '/' + s.maxLevels;
    if (twoLines) {
      drawVectorText(c, 'NIGHT', center - 7 * ui, titleY, 14 * ui, '#FFFFFF');
      drawVectorText(c, number, center, badgeY + 8 * ui, 17 * ui, '#FFFFFF');
    } else {
      drawVectorText(c, 'NIGHT ' + number, center - 1.75 * grid, badgeY,
        (stacked ? 14 : 26) * ui, '#FFFFFF', badgeW - 7 * grid);
    }
    const badge = this.buttons.specialPos;
    specialBadge(c, s.levelTag, badge.x, badge.y, badge.scale * ui);
    if (counter) crownCount(c, counter, s.totalCrowns, time);
    if (left) {
      const y = side && !overdrive(s) ? 41 : stacked ? 43 : 65;
      formulaPill(c, { x: side ? 265 * ui : center, y: y * ui, w: (compact ? 90 : 108) * ui,
        h: (stacked ? 23 : 26) * ui }, left + ' LEFT', true);
    }

    if (overdrive(s) && !this.isWinCardInteractive()) {
      // Hand the ratio off to the crown when the win card appears.
      const y = side ? (left ? 26 : 41) : stacked ? 70 : compact ? 74 : 79;
      crown(c, side ? 265 * ui : center, y * ui,
        ui * (side ? 1 : 0.82), scoreRatio(s));
    }
    if (rewind && !this.drag) glossyButton(c, rewind, this.hover === rewind.id);
    tags.forEach(({ id, x, y: baseY, radius }, i) => {
      const { id: charmId, badge } = this.buttons.charms[i];
      const flash = this.flashes.get(charmId);
      const f = flash ? clamp((time - flash.start) / 0.49) : 1;
      const bounce = Math.sin(Math.PI * f);
      const r = radius * (1 + (flash?.arrival ? 0.32 : 0.28) * bounce);
      const y = baseY - (flash?.arrival ? 7 * ui * bounce : 0);
      if (welcome && charmId === this.welcome?.id) {
        const ring = radius * (1.13 + 0.17 * welcome);
        c.save();
        c.globalAlpha = welcome;
        halo(c, x, y, radius * 2, '#FFDF6BF0');
        oval(c, x, y, ring, ring, null, 3 * ui, P.fireflyGold);
        twinkle(c, x + ring * 0.7, y - ring * 0.7, 6 * ui, '#FFFFC2');
        c.restore();
      }
      if (f < 1) {
        halo(c, x, y, radius * 2, '#FFDB54DD');
        oval(c, x, y, r * 1.08, r * 1.08, null, 4 * ui, P.fireflyGold);
      }
      drawCharmMedallion(c, x, y, r, {
        style: 'plaque', badge, time, charmId,
        selected: f < 1 || this.inspectedTag === id, hovered: this.hover === id,
      });
    });
    for (const { x, y, radius, id } of this.buttons.hud) {
      const kind = id === 'ui_mute' ? (muted ? 'sound_off' : 'sound_on')
        : id === 'ui_haptics' ? (vibration ? 'vibrate_on' : 'vibrate_off')
        : id === 'ui_reset' ? 'reset' : id === 'ui_undo' ? 'undo' : id === 'ui_help' ? 'help' : 'hint';
      const highlight = id === 'ui_undo' && rewind;
      if (highlight) halo(c, x, y, radius * 1.75, '#FFD463DC');
      drawComicButton(c, x, y, radius * (highlight ? 1 + pulse(time * 8) * 0.1 : 1), {
        kind, hovered: this.hover === id, pressed: this.pressed === id, time,
        disabled: (kind === 'undo' && s.moves === 0) || (kind === 'hint' && s.status !== 'playing'),
      });
    }
  }

  private drawTooltip(muted: boolean, vibration: boolean) {
    if (!this.tooltip || this.dragging) return;
    const { id, x, y, radius } = this.tooltip;
    const { width, height, ui } = this.board;
    const text = id === 'ui_levels' ? 'SELECT NIGHT' : id === 'ui_mute' ? (muted ? 'SOUND OFF' : 'SOUND ON')
      : id === 'ui_haptics' ? (vibration ? 'VIBRATE ON' : 'VIBRATE OFF')
      : id === 'ui_reset' ? 'RETRY' : id === 'ui_undo' ? 'UNDO' : id === 'ui_help' ? 'HOW TO PLAY' : 'HINT';
    const w = vectorTextWidth(text, 17 * ui) + 24 * ui, h = 30 * ui;
    const margin = w / 2 + 7 * ui;
    const top = y < height / 2;
    const cy = top ? Math.max(y + radius + 12 * ui, this.board.top) + h / 2 : y - radius - 12 * ui - h / 2;
    formulaPill(this.ctx, { x: clamp(x, margin, width - margin), y: cy, w, h }, text, false);
  }

  private overlay(s: State) {
    if (s.status === 'playing' || (s.status === 'won' && !this.isWinCardInteractive())) return;
    const { width, height, ui } = this.board;
    const { panel, modal, dockBadge } = this.buttons;
    const { x, y, w, h } = panel;
    const c = this.ctx;
    if (s.status === 'charm_select') {
      // Older v1 pending deals had no completed route to show behind the picker.
      c.fillStyle = s.moves ? 'rgba(14, 21, 56, 0.78)' : '#141B38';
      c.fillRect(0, 0, width, height);
      const help = this.buttons.help;
      drawComicButton(c, help.x, help.y, help.radius, { kind: 'help', hovered: this.hover === help.id });
      const header = modal[0].y - modal[0].radius - 100 * ui;
      drawVectorText(c, 'PICK A CHARM', width / 2, header, 44 * ui, P.fireflyGold, width * 0.88);
      formulaPill(c, { x: width / 2, y: header + 46 * ui, w: 321 * ui, h: 31 * ui },
        `CHARM ${s.equippedCharms.length + 1} / ${MAX_CHARMS} · KEEPS ALL RUN`, true);
      modal.forEach((button, i) => {
        const { id, accentColor, badge, example } = this.buttons.choices[i];
        const hovered = this.hover === button.id;
        const px = button.x, py = button.y - (hovered ? 9 * ui : 0);
        button.drawnY = py;
        const r = button.radius;
        halo(c, px, py, r * 1.55, accentColor + '90');
        for (let j = 0; j < 7; j++) {
          const a = j * TAU / 7 + this.time * 0.23 + i;
          twinkle(c, px + Math.cos(a) * r * 1.14, py + Math.sin(a) * r * 1.13,
            (3 + pulse(this.time * 4 + j) * 7) * ui, '#FFF7B8');
        }
        drawCharmMedallion(c, px, py, r, {
          style: 'medallion', example, time: this.time, badge, charmId: id, hovered,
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
    const score = s.score + ' / ' + (s.isMasterDock ? s.score + '★' : s.targetScore);
    if (win) {
      const center = y - DOCK_BADGE_HEIGHT * ui / 2;
      const title = s.level === s.maxLevels ? 'ALL 40 NIGHTS!'
        : s.levelTag === 'boss' ? 'CHAPTER ' + s.chapter + ' CLEAR!' : 'NIGHT CLEAR!';
      drawVectorText(c, title,
        x, center - 70 * ui, 26 * ui, P.fireflyGold, w * 0.88);
      const ratio = s.score / s.targetScore;
      const flex = ratio >= 1.25;
      const order = s.level === 1 && s.score >= 18;
      const loss = this.lastLossScore;
      const stampY = center - 103 * ui;
      if (loss?.level === s.level && s.score > loss.score) {
        victoryRibbon(c, x, stampY, ui, `COMEBACK! ${loss.score} → ${s.score} (+${s.score - loss.score})`, true);
      } else if (overdrive(s) && ratio >= 2) {
        victoryRibbon(c, x, stampY, ui, ratio >= 10 ? '×10+ ULTRA!' : ratio >= 5 ? '×5+ MEGA!' : '×2+ SUPER!');
      }
      const secondRow = order || dockBadge || s.starsEarned < 3;
      victoryStars(c, s.starsEarned, this.winRevealElapsed - REVEAL_DELAY,
        { x, y: secondRow ? center : y - 10 * ui, w, h: 196 * ui });
      const scoreY = (secondRow ? center : y) + 12 * ui;
      drawVectorText(c, score, x - (flex ? 83 : 0) * ui, scoreY, 28 * ui, '#FFFFFF', (flex ? 134 : 260) * ui);
      if (flex) targetBadge(c, x + 72 * ui, scoreY, ui, s, this.time);
      const rowY = center + 49 * ui;
      if (order) victoryRibbon(c, x, rowY, ui, '×2 FIRST: 11 (LOCK) · ×2 LAST: 18!');
      else if (s.starsEarned < 3) {
        formulaPill(c, { x, y: rowY, w: 130 * ui, h: 29 * ui }, '3★: ' + s.star3Score, true);
      } else if (s.isMasterDock) masterDock(c, x, rowY, ui, this.time);
    } else {
      const headline = s.lossReason === 'score_short'
        ? score + ' · NEED +' + (s.targetScore - s.score) + ' TO UNLOCK!' : 'STUCK! NO WAY OUT HERE';
      const top = y - h / 2;
      drawVectorText(c, headline, x, top + 32 * ui, 26 * ui, '#FFAD73', w - 42 * ui);
      this.buttons.tipLines.forEach((line, i) => {
        drawVectorText(c, line, x, top + (62 + 22 * i) * ui, 17 * ui, P.ink, w - 44 * ui, false);
      });
    }
    for (const item of modal) glossyButton(c, item, this.hover === item.id);
  }

  render(dt: number, muted: boolean, vibration: boolean) {
    // The canvas retains its pixels. A paused panel only needs repainting
    // when a button changes hover state or the viewport changes.
    if (this.panelPainted) return;
    const c = this.ctx, b = this.board, s = this.sim.getState();
    this.time += dt;
    if (this.settle) {
      const f = clamp((this.settle.age += dt) / SETTLE_SEC);
      this.settle.boatT = this.settle.start * (1 - f) ** 3;
      if (f === 1) this.settle = undefined;
    }
    if (s.status === 'won' && !this.paused) {
      // Exclude the part of the first frame before the crossing. A saved
      // victory opens fully revealed on its first paint, without a new delay.
      if (this.winFrameMs === undefined) this.winRevealElapsed = 1;
      const now = performance.now();
      this.winRevealElapsed += Math.min(0.05, (now - (this.winFrameMs ?? now)) / 1000);
      this.winFrameMs = now;
    }
    const lanternGlow = 0.4 + clamp(s.score / s.targetScore);
    c.save();
    const amount = this.shakeIntensity;
    if (amount) {
      const phase = (this.time - this.shake.start) * 112;
      c.fillStyle = P.canalDeep;
      c.fillRect(0, 0, b.width, b.height);
      // Move whole device pixels so cached scenery stays sharp.
      const dpr = this.canvas.width / b.width;
      c.translate(Math.round(amount * dpr * Math.cos(phase)) / dpr, Math.round(amount * dpr * Math.sin(phase)) / dpr);
    }
    c.drawImage(this.scenery, 0, 0, this.canvas.width, this.canvas.height, 0, 0, b.width, b.height);
    ambient(c, b, this.time);
    const coach = !this.dragging && !this.paused ? this.buttons.coach : undefined;
    const spotlight = this.visibleSpotlight(), age = this.time - this.coachStart;
    const frame = spotlight?.frame(age);
    const choosing = frame?.handPos === null;
    const launchPreview = this.drawNetwork(s, choosing);
    this.drawShockwaves();
    this.drawVillage(s, dt);
    const boat = this.boatPose(s, dt, lanternGlow);
    const { captain } = boat;
    this.shiftedSigns.length = 0;
    this.drawBridges(s, captain, frame);
    if (spotlight && frame) {
      // Keep every target at full brightness, including multi-bridge cues.
      spotlight.shade(c, age);
      spotlight.drawTrail(c, frame, age);
      this.drawBridges(s, captain, frame, true);
    }
    if (launchPreview) this.drawLaunchPreview(launchPreview.p, launchPreview.alpha);
    if (this.undoDock) {
      const { x, y } = this.undoDock, u = b.unit;
      box(c, x, y, 58 * u, 24 * u, 12 * u, '#602DA0', 2.5 * u, '#E7CCFF');
      drawVectorText(c, 'UNDO', x, y, 15 * u, P.cream);
    }
    boat.draw();
    if (spotlight && frame) spotlight.drawHand(c, frame, age);
    this.effects(s, dt, captain);
    c.restore();
    if (this.welcome?.from && s.status === 'playing') {
      if (s.elapsedSec < CHARM_FLIGHT) {
        charmRibbon(c, b, this.welcome.from, this.buttons.tags.at(-1)!, s.elapsedSec / CHARM_FLIGHT, this.time);
      } else {
        this.flash(this.welcome.id, true);
        this.welcome.from = undefined;
      }
    }
    const welcome = this.welcome && s.status === 'playing'
      ? clamp((CHARM_WELCOME - s.elapsedSec) / 0.22) * (0.58 + 0.42 * pulse(s.elapsedSec * 8)) : 0;
    this.drawHud(s, muted, vibration, lanternGlow, welcome);
    this.drawPreviews(captain, welcome);
    if (coach && !(this.tooltip && this.tooltip.y < b.top && (this.tooltip.id === 'ui_levels' || b.width < 1050 * b.ui))) {
      drawCoach(c, b, coach, choosing, this.hover);
    }
    if (!this.dragging && s.status === 'playing') {
      const tag = this.buttons.tags.find(q => q.id === this.inspectedTag) ??
        (!b.compact && this.buttons.tags.find(q => q.id === this.hover));
      if (tag) drawCharmCard(c, b, tag);
    }
    this.overlay(s);
    if (this.levels) {
      drawLevels(c, b, s, this.levels, this.hover);
      this.panelPainted = true;
    } else if (this.rulesOpen) {
      drawRules(c, b, this.buttons.rules, this.hover);
      this.panelPainted = true;
    } else if (s.status !== 'charm_select' || this.tooltip?.id === 'ui_help') this.drawTooltip(muted, vibration);
  }
}
