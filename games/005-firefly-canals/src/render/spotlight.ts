import type { Point2D as Point } from '../core/types';
import { OPENING_CHOICE, type OnboardingSpotlight, type tutorialPath } from '../tutorial';
import type { CanvasRenderer } from './canvasRenderer';
import { drawFirefly, drawTutorialHand } from './cartoonSprites';

type Board = CanvasRenderer['geometry'];
type Ctx = CanvasRenderingContext2D;
type Box = Point & { w: number; h: number };
type Path = ReturnType<typeof tutorialPath>;

const GOLD = '#FFE85C', CYAN = '#38F5FF';
const TAU = 2 * Math.PI;
const HZ = 3.35;
const GLOVE = 0.92 * 1.18;

// A badge can lie directly on the swipe. Plan one continuous gesture when the
// cue changes, keeping the fingertip and the wider palm clear of the labels.
// The dashed line always follows the exact canal, even on crowded forks where
// only the approach to the bridge has room for a full-size glove.
function handPose(b: Board, samples: Point[], obstacles: Box[], face: Box) {
  const size = GLOVE * b.unit, pitch = 14 * b.unit;
  const { x, y, w, h } = b.boardRect;
  const cols = Math.ceil(w / pitch) + 2, rows = Math.ceil(h / pitch) + 2;
  const grid = Array.from({ length: cols * rows }, (_, j) => ({
    x: x + (j % cols - 1) * pitch, y: y + (Math.floor(j / cols) - 1) * pitch,
  }));
  const clear = (x: number, y: number, r: number) =>
    x > r && x < b.width - r && y > b.top + r && y < b.bottom - r &&
    obstacles.every(o => Math.max(0, Math.abs(x - o.x) - o.w / 2) ** 2 +
                         Math.max(0, Math.abs(y - o.y) - o.h / 2) ** 2 >= r * r);
  // Keep one empty border cell so adjacent indices never wrap across rows.
  const tips = grid.map((p, j) => j >= cols && j < grid.length - cols && j % cols > 0 && j % cols < cols - 1 &&
    clear(p.x, p.y, 15 * size));
  // All poses share the same fingertip candidates. Start at the boat,
  // then allow room for a detour around a badge and its preview.
  const candidates = samples.map((p, i) => {
    const cells: { j: number; distanceSq: number }[] = [];
    const range = i === 0 ? 26 : 130;
    grid.forEach((q, j) => {
      if (!tips[j]) return;
      const distanceSq = ((q.x - p.x) ** 2 + (q.y - p.y) ** 2) / (size * size);
      if (distanceSq <= range * range) cells.push({ j, distanceSq });
    });
    return cells;
  });
  const links = new Uint16Array(samples.length * grid.length);
  let prev = new Float32Array(grid.length), next = new Float32Array(grid.length);
  let best = { angle: 0, mirror: 1, cost: Infinity, points: [] as Point[] };
  for (const tilt of [0, -0.78, -1.55, 0.78, 1.55]) {
    for (const mirror of [1, -1]) {
      const dx = (26 * Math.cos(tilt) - 35 * Math.sin(tilt)) * size * mirror;
      const dy = (26 * Math.sin(tilt) + 35 * Math.cos(tilt)) * size;
      // Test the palm and cuff once per cell for this wrist angle.
      const palm = grid.map((p, j) => tips[j] && clear(p.x + dx, p.y + dy, 35 * size));
      prev.fill(0);
      let end = -1, length = 0;
      for (const cells of candidates) {
        next.fill(Infinity);
        let nearest = -1;
        for (const { j, distanceSq } of cells) {
          if (!palm[j]) continue;
          let from = j;
          for (let row = j - cols; row <= j + cols; row += cols) {
            for (let k = row - 1; k <= row + 1; k++) if (prev[k] < prev[from]) from = k;
          }
          if (!Number.isFinite(prev[from])) continue;
          const q = grid[j];
          const overFace = Math.abs(q.x + dx - face.x) < 30 * size + face.w / 2 &&
                           Math.abs(q.y + dy - face.y) < 30 * size + face.h / 2;
          next[j] = prev[from] + distanceSq + (overFace ? 600 : 0);
          links[length * grid.length + j] = from;
          if (nearest < 0 || next[j] < next[nearest]) nearest = j;
        }
        if (nearest < 0) break;
        end = nearest;
        length++;
        [prev, next] = [next, prev];
      }
      // Prefer the longest clear swipe, then the smallest detour.
      if (end < 0 || length < best.points.length) continue;
      const cost = prev[end] + Math.abs(tilt) * length * 100;
      if (length === best.points.length && cost >= best.cost) continue;
      const points: Point[] = [];
      for (let i = length - 1; i >= 0; i--) {
        points[i] = grid[end];
        end = links[i * grid.length + end];
      }
      best = { angle: tilt * mirror, mirror, cost, points };
    }
  }
  if (!best.points.length) best.points = samples;
  return best;
}

function glow(c: Ctx, p: Point, r: number, color: string) {
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
}

function ring(c: Ctx, p: Point, r: number, width: number, color: string) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, TAU);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

export class Spotlight {
  private readonly hand;
  private readonly handDelay;
  private readonly dimAlpha;
  private readonly dock?: Point;
  private readonly bridges: { curve: Board['curves'][string]; reverse: boolean }[];
  private readonly focus;

  constructor(private readonly board: Board, private readonly step: number, path: Path, obstacles: Box[], face: Box) {
    const b = board;
    this.handDelay = step === 1 ? OPENING_CHOICE.seconds : 0;
    this.dimAlpha = step ? 0.56 : 0.50;
    this.bridges = path.stroke.map(({ id, reverse }) => ({ curve: b.curves[id], reverse }));
    this.focus = path.focusIds.map(id => b.curves[id]);
    const samples: Point[] = [];
    for (const { curve, reverse } of this.bridges) {
      // On a whirlpool debut, point into the eddy below the sign.
      const end = !step && curve.edge.bridge.op === 'div' ? 0.45 : 1;
      const n = Math.ceil(end * curve.length / (9 * b.unit));
      for (let i = samples.length ? 1 : 0; i <= n; i++) samples.push(curve.at(reverse ? 1 - end * i / n : end * i / n));
    }
    if (step === 1 || b.level.level === 2) this.dock = samples[0];
    this.hand = handPose(b, samples, obstacles, face);
  }

  private gestureProgress(time: number) {
    return (time - this.handDelay) / (1.6 + (this.bridges.length - 1) * 0.77) % 1;
  }

  private guideOpacity(time: number) {
    if (!this.handDelay) return 1;
    const f = Math.max(0, Math.min(1, (time - this.handDelay) / 0.16));
    return f * f * (3 - 2 * f);
  }

  frame(time: number): OnboardingSpotlight {
    // Only the gesture waits. The pulse phase runs continuously across the reveal.
    const pulsePhase = 0.5 + 0.5 * Math.sin(TAU * HZ * time);
    const choosing = time < this.handDelay;
    return {
      active: true, level: this.board.level.level, step: this.step, mode: this.step ? 'lv1_step' : 'mechanic_debut',
      focusEdgeIds: choosing ? [...OPENING_CHOICE.edgeIds] : this.focus.map(q => q.edge.id),
      pulsePhase, pulseScale: 1 + 0.09 * pulsePhase, dimAlpha: this.dimAlpha,
      handPos: choosing ? null : this.handPosition(time),
    };
  }

  private handPosition(time: number) {
    // Ease in and out and round the corners between neighbouring samples.
    const travel = Math.max(0, Math.min(1, (this.gestureProgress(time) - 0.09) / 0.78));
    const { points } = this.hand;
    const index = travel * travel * (3 - 2 * travel) * (points.length - 1);
    const i = Math.floor(index), t = index - i;
    const a = points[i - 1] ?? points[i], p = points[i], z = points[i + 1] ?? points[i];
    const smooth = (k: 'x' | 'y') => p[k] + 0.5 * ((a[k] - p[k]) * (1 - t) ** 2 + (z[k] - p[k]) * t ** 2);
    const bob = 2.5 * this.board.unit * Math.cos(TAU * time * 1.7);
    return { x: smooth('x'), y: smooth('y') + bob };
  }

  drawTrail(c: Ctx, frame: OnboardingSpotlight, time: number) {
    const { unit: u, bridge } = this.board;
    const ripple = (p: Point, r: number) => {
      glow(c, p, r * 1.5, '#FFEC75B0');
      for (const k of [0, 1]) {
        const wave = (time * HZ + k * 0.5) % 1;
        const intensity = k ? frame.pulsePhase : 1 - frame.pulsePhase;
        const radius = r * (0.88 + wave * 0.56);
        const width = (3 + 3 * intensity) * u;
        const color = k ? CYAN : GOLD;
        c.globalAlpha = 0.55 + 0.45 * intensity;
        ring(c, p, radius, width + 7 * u, color + '46');
        ring(c, p, radius, width, color);
      }
      c.globalAlpha = 1;
    };
    c.save();
    if (frame.handPos) this.drawDashes(c, time);
    for (const id of frame.focusEdgeIds) ripple(this.board.curves[id].deck, bridge * 60);
    if (this.dock) ripple(this.dock, 68 * u);
    c.restore();
  }

  private drawDashes(c: Ctx, time: number) {
    const u = this.board.unit;
    c.save();
    c.globalAlpha = this.guideOpacity(time);
    let offset = time * 94 * u;
    for (const { curve, reverse } of this.bridges) {
      c.save();
      c.setLineDash([14 * u, 14 * u]);
      c.lineDashOffset = reverse ? offset - curve.length + 14 * u : -offset;
      for (const width of [14, 8, 4]) {
        c.lineWidth = width * u;
        c.strokeStyle = width === 14 ? '#FFBC2959' : width === 8 ? '#FFBB27' : '#FFFFD8';
        c.stroke(curve.path);
      }
      c.restore();
      for (let d = ((offset / u) % 56 + 56) % 56 * u; d < curve.length; d += 56 * u) {
        const q = curve.at(reverse ? 1 - d / curve.length : d / curve.length);
        drawFirefly(c, q.x, q.y, u * 1.4, time, d / (56 * u));
      }
      offset -= curve.length;
    }
    c.restore();
  }

  shade(c: Ctx, time: number) {
    // Paint directly on the world. Blitting an accelerated mask canvas here
    // can move subsequent frames off the fast 2D path on SwiftShader.
    const { width, height, bridge } = this.board;
    // The two opening decks flank the captain at the same height. Slide the
    // center and shrink the radius together to keep the left deck fully lit.
    const { x, y } = this.focus[0].deck;
    const spread = this.handDelay ? (this.board.curves.e4.deck.x - x) * 0.5 * (1 - this.guideOpacity(time)) : 0;
    const dim = c.createRadialGradient(x + spread, y, 64 * bridge + spread, x + spread, y, 125 * bridge + spread);
    dim.addColorStop(0, 'rgba(8,12,34,0)');
    dim.addColorStop(1, 'rgba(8,12,34,' + this.dimAlpha + ')');
    c.fillStyle = dim;
    c.fillRect(0, 0, width, height);
  }

  drawHand(c: Ctx, { handPos, pulsePhase }: OnboardingSpotlight, time: number) {
    if (!handPos) return;
    const u = this.board.unit;
    c.save();
    c.globalAlpha = this.guideOpacity(time);
    c.translate(handPos.x, handPos.y);
    c.rotate(this.hand.angle);
    const press = 1 - Math.max(0, this.gestureProgress(time) - 0.88);
    c.scale(this.hand.mirror * press, press);
    const origin = { x: 0, y: 0 };
    glow(c, origin, 31 * u, '#FFF777EF');
    ring(c, origin, (11 + pulsePhase * 4) * u, 3 * u, '#FFF3BB');
    drawTutorialHand(c, 0, 0, GLOVE * u);
    c.restore();
  }
}
