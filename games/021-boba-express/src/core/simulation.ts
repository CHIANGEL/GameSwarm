import { recipe } from './levels.ts';
import type { CoreState, Tray, Order, GameEvent } from './types.ts';

export const HZ = 120;
export const SLIDE = 28, JUMP = 40, PRESS = 39, SEND = 50;
export const MAX_LEVEL = 30;
export const levelNumber = (level: number) =>
  Math.min(MAX_LEVEL, Math.max(1, Math.trunc(level) || 1));

function makeLevel(input: number, speed: number): CoreState {
  const level = levelNumber(input);
  const chapter = Math.floor((level - 1) / 10);
  const {cols, board, lanes, waveTier} = recipe(level);
  const total = board.length;
  const rows = level >= 11 ? 4 : 3;
  return { level, waveTier, maxLevels: MAX_LEVEL, chapter, cols, rows, total, board, lanes,
    orders: [], flights: [], feeds: [-100,-100], status:'playing', tick:0, elapsed:0,
    started:false, speed, served:0, pearls:0, combo:0, peak:0, rush:0, rushes:0, lastSeal:-9999, score:0 };
}

export function isOpen(s: CoreState, t: Tray): boolean {
  if (t.row >= s.rows) return false;
  // Columns always compact toward the counter. Horizontal arrows point outwards only.
  if (t.dir === 0) return t.row === 0;
  return !s.board.some(b => b.row === t.row && (b.col - t.col) * t.dir > 0);
}

export class GameSimulation {
  state: CoreState;
  onEvent: (e: GameEvent) => void = () => {};
  private remainder = 0;
  private lane = 0;
  private lastLaunch = -100;
  private streak = 0;
  constructor(level: number, speed = 1) { this.state = makeLevel(level, speed); }

  applyAction(id: number) {
    const s = this.state;
    const index = s.board.findIndex(t => t.id === id);
    const tray = s.board[index];
    if (!tray || s.status !== 'playing' || tray.row >= s.rows) return false;
    if (!isOpen(s, tray) || s.orders.length === 5) {
      this.onEvent({kind: s.orders.length === 5 ? 'full' : 'blocked', tray});
      return false;
    }
    const slot = [2,1,3,0,4].find(i => !s.orders.some(o => o.slot === i))!;
    const order: Order = {...tray, slot, start:s.tick, filled:0, sent:0, lastHit:-100, sealed:-1};
    s.orders.push(order);
    s.started = true;
    s.board.splice(index,1);
    for (const t of s.board) {
      if (t.col === tray.col && t.row > tray.row) {
        t.row--;
        t.moved = s.tick;
        if (t.row === 0) t.dir = 0;
      }
    }
    this.onEvent({kind:'tap', tray, order});
    return true;
  }

  tick(dt: number) {
    const s = this.state;
    if (!s.started || s.status !== 'playing') return;
    this.remainder += Math.min(.05, Math.max(0, dt)) * HZ;
    while (this.remainder >= 1 && s.status === 'playing') {
      this.remainder--;
      s.elapsed++;
      if (s.elapsed - s.lastSeal > 3 * HZ) s.combo = this.streak = 0;
      const steps = s.rush > 0 ? 2 : s.speed;
      if (s.rush > 0) s.rush--;
      // A delivery may finish on the first substep of a 2× update.
      // Never re-enter the simulation after publishing the win.
      for (let i = 0; i < steps && s.status === 'playing'; i++) this.step(s);
    }
  }

  private step(s: CoreState) {
    s.tick++;
    if (s.tick - this.lastLaunch >= 11 && s.orders.some(o => o.sent < o.cap && s.tick - o.start >= SLIDE)) {
      for (let k = 0; k < 2; k++) {
        const lane = (this.lane + k) % 2;
        const beads = s.lanes[lane];
        // Only the intro recirculates. In every puzzle a blocked head
        // stops its own rail, while the other can still release a slot.
        const canFeed = (c:number) => s.orders.some(o =>
          o.color === c && o.sent < o.cap && s.tick - o.start >= SLIDE);
        if (s.level === 1) {
          const index = beads.findIndex(canFeed);
          if (index < 0) continue;
          if (index) beads.push(...beads.splice(0,index));
        } else if (!canFeed(beads[0])) continue;
        const color = beads.shift()!;
        const order = s.orders.find(o => o.color === color && o.sent < o.cap && s.tick - o.start >= SLIDE)!;
        this.lane = 1 - lane;
        this.lastLaunch = s.feeds[lane] = s.tick;
        if (++order.sent === 1) this.onEvent({kind:'pour', order});
        s.flights.push({order,lane,start:s.tick});
        break;
      }
    }
    while (s.flights.length && s.tick - s.flights[0].start >= JUMP) {
      const {order} = s.flights.shift()!;
      order.filled++;
      order.lastHit = s.tick;
      s.pearls++;
      s.score += 10;
      this.onEvent({kind:'hit', order});
      if (order.filled === order.cap) {
        order.sealed = s.tick;
        s.peak = Math.max(s.peak, ++s.combo);
        s.lastSeal = s.elapsed;
        s.served++;
        s.score += 100 * s.combo;
        this.onEvent({kind:'snap', order});
        if (!s.rush && ++this.streak === 3) {
          s.rush = 5 * HZ;
          s.rushes++;
          this.streak = 0;
          this.onEvent({kind:'rush', order});
        }
      }
    }
    for (let i=s.orders.length-1; i>=0; i--) {
      const order = s.orders[i];
      if (order.sealed < 0) continue;
      const age = s.tick - order.sealed;
      if (age === PRESS) this.onEvent({kind:'send', order});
      if (age >= PRESS + SEND) s.orders.splice(i,1);
    }
    if (!s.board.length && !s.orders.length) {
      s.status = 'won';
      this.onEvent({kind:'win'});
    } else if (s.orders.length===5 && !s.flights.length && s.orders.every(o =>
      o.sealed<0 && s.tick-o.start>=SLIDE && !s.lanes.some(q=>q[0]===o.color))) {
      // No pending delivery, flight or slide can free a slot.
      s.status='jammed';
      this.onEvent({kind:'jammed'});
    }
  }
}
