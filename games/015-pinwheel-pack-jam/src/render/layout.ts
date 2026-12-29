import { center, type Piece, pond } from '../core/pile';
import type { InteractiveTarget, Point } from '../core/types';

export type Rect = Point & { w: number; h: number };
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const point = (x: number, y: number) => ({ x, y });
export const dist = (p: Point, q: Point) => Math.hypot(q.x - p.x, q.y - p.y);
export class Layout {
  wide: boolean;
  scale: number;
  ox: number;
  oy: number;
  pool: Rect;
  board: Rect;
  basket: Rect;
  buttons: InteractiveTarget[] = [];
  guide: Point;
  gift: Point;
  diameter: number;
  unit: number;
  constructor(
    public width: number,
    public height: number,
  ) {
    this.wide = width / height >= 1.1;
    const w = this.wide ? 1180 : 390,
      h = this.wide ? 668 : 748;
    this.scale = Math.min(width / w, height / h);
    const gap = this.wide ? 0 : clamp(height / this.scale - h, 0, 100);
    this.ox = (width - w * this.scale) * 0.5;
    this.oy = (height - (h + gap) * this.scale) * 0.5;
    const button = (id: string, label: string, x: number, y: number, radius: number) => {
      this.buttons.push({ id, label, x, y, radius });
    };
    if (this.wide) {
      this.pool = { x: 52, y: 182, w: 572, h: 360 };
      this.board = { x: 654, y: 164, w: 474, h: 442 };
      this.guide = point(338, 146);
      this.gift = point(590, 86);
      this.basket = { x: 226, y: 556, w: 224, h: 74 };
      button('levels', 'Levels', 183, 66, 57);
      button('help', 'How to play', 1021, 74, 33);
      button('sound', 'Sound', 880, 74, 26);
      button('haptics', 'Vibration', 946, 74, 26);
      button('shake', 'Shake', 151, 593, 33);
      button('undo', 'Undo', 526, 593, 33);
      button('skip', 'Skip', 542, 146, 29);
    } else {
      this.pool = { x: 15, y: 142 + gap * 0.27, w: 360, h: 228 + gap * 0.18 };
      this.board = { x: 19, y: 456 + gap * 0.63, w: 352, h: 273 + gap * 0.37 };
      this.guide = point(195, 114 + gap * 0.21);
      this.gift = point(195, 63 + gap * 0.11);
      this.basket = { x: 114, y: 387 + gap * 0.53, w: 162, h: 54 };
      button('levels', 'Levels', 59, this.gift.y, 38);
      button('help', 'How to play', 337, this.gift.y, 24);
      button('sound', 'Sound', 307, this.basket.y + 27, 20);
      button('haptics', 'Vibration', 356, this.basket.y + 27, 20);
      button('shake', 'Shake', 32, this.basket.y + 27, 21);
      button('undo', 'Undo', 81, this.basket.y + 27, 20);
      button('skip', 'Skip', 340, this.guide.y, 27);
    }
    this.diameter = Math.min(this.board.w * 0.286, this.board.h * 0.345);
    this.unit = (this.pool.w * 0.875) / pond.w;
  }
  // Reserve room for the outermost arc of each HUD spotlight.
  get forecast() {
    return this.wide ? point(369, 76) : point(68, this.guide.y - 26);
  }
  get bonus() {
    return this.wide ? point(this.board.x + this.board.w - 97, 140) : point(322, this.guide.y - 28);
  }
  get hand() {
    return point(this.basket.x + this.basket.w * 0.5, this.basket.y + this.basket.h * 0.5);
  }
  slot(i: number) {
    return point(this.hand.x + (i - 1) * this.basket.w * 0.294, this.hand.y);
  }
  cell(i: number) {
    const { x, y, w, h } = this.board;
    return point(x + w * (0.5 + ((i % 3) - 1) * 0.311), y + h * (0.47 + (Math.floor(i / 3) - 1) * 0.315));
  }
  hole(i: number, k: number) {
    const p = this.cell(i),
      a = (k * Math.PI) / 3;
    return point(
      p.x + Math.sin(a) * this.diameter * 0.303,
      p.y - Math.cos(a) * this.diameter * 0.251 + this.diameter * 0.025,
    );
  }
  get mid() {
    return point(this.pool.x + this.pool.w * 0.5, this.pool.y + this.pool.h * 0.498);
  }
  piece(p: Piece) {
    const q = center(p);
    return point(this.mid.x + (q.x - 180) * this.unit, this.mid.y + (q.y - 109) * this.unit);
  }
  world(p: Point) {
    return point((p.x - this.mid.x) / this.unit + 180, (p.y - this.mid.y) / this.unit + 109);
  }
  local(x: number, y: number) {
    return point((x - this.ox) / this.scale, (y - this.oy) / this.scale);
  }
  px(p: Point) {
    return point(p.x * this.scale + this.ox, p.y * this.scale + this.oy);
  }
  button(id: string) {
    return this.buttons.find((b) => b.id === id)!;
  }
  inside(p: Point, rect: Rect, margin = 0) {
    return (
      p.x >= rect.x - margin &&
      p.x <= rect.x + rect.w + margin &&
      p.y >= rect.y - margin &&
      p.y <= rect.y + rect.h + margin
    );
  }
  closest(p: Point) {
    let id = -1,
      nearest = Infinity;
    for (let i = 0; i < 9; i++) {
      const distance = dist(p, this.cell(i));
      if (distance < 0.78 * this.diameter && distance < nearest) {
        nearest = distance;
        id = i;
      }
    }
    return id;
  }
}
