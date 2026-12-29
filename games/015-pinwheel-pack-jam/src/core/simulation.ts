import { allowed, best, glassFirst, levelBoard, open, order, play, transfer } from './board';
import { Pile, type Piece } from './pile';
import type { Board, Change, Move, Outcome } from './types';

interface Turn {
  board: Board;
  pieces: Piece[];
  score: number;
  last: number;
  combo: number;
}
// The renderer and the sound cues use the same staggered flight clock.
export const flight = 0.224;
export const stagger = 0.064;
const arrival = (i: number) => flight + stagger * i;
const flightDuration = (count: number) => arrival(count - 1) + 0.05;
type Landing = { type: 'land'; cell: number; slot: number; pitch: number };
type Stage = Change | { type: 'drop'; cell: number };
export interface Resolution {
  action: Outcome;
  stage: Stage;
  index: number;
  elapsed: number;
  duration: number;
}
export class GameSimulation {
  board: Board;
  pile: Pile;
  picked: Piece[] = [];
  history: (Turn & { cell: number; shipments: Extract<Change, { type: 'pack' }>[] })[] = [];
  get bestDrop() {
    let best = this.history[0];
    for (const drop of this.history) {
      if (drop.shipments.length > best.shipments.length) best = drop;
    }
    return best;
  }
  time = 0;
  elapsedSec = 0;
  score = 0;
  lastPack = -100;
  combo = 0;
  settling: Resolution | null = null;
  events: (Stage | Landing)[] = [];
  private remainder = 0;
  private start: Turn;
  constructor(level = 1) {
    this.board = levelBoard(level);
    this.pile = new Pile(this.board);
    this.start = this.save();
  }
  get hand() {
    return this.picked.map((p) => p.kind);
  }
  get glass() {
    return glassFirst(this.board);
  }
  get active() {
    return !this.settling && this.board.status === 'playing';
  }
  get comboTime() {
    return Math.max(0, 8 - (this.time - this.lastPack));
  }
  get stars() {
    return this.board.status === 'won'
      ? this.board.limit && this.board.moves === this.board.limit && this.combo < 2
        ? 2
        : 3
      : 0;
  }
  hint(): Move | undefined {
    return best(this.board, this.hand)?.move;
  }
  recipe() {
    const remaining = (order(this.board) ?? (this.hand.length ? Array(3).fill(this.hand[0]) : [])).slice();
    for (const k of this.hand) remaining.splice(remaining.indexOf(k), 1);
    return [...this.hand, ...remaining] as number[];
  }
  canPick(p: Piece) {
    return this.active && (!this.glass || p.glass) && allowed(this.board, this.hand, p.kind);
  }
  pick(p: Piece) {
    const i = this.pile.pieces.indexOf(p);
    if (i === -1 || !this.canPick(p)) return false;
    this.pile.pieces.splice(i, 1);
    this.picked.push(p);
    return true;
  }
  private save(): Turn {
    return {
      board: this.board,
      pieces: this.pile.pieces.map((p) => ({ ...p })),
      score: this.score,
      last: this.lastPack,
      combo: this.combo,
    };
  }
  undo() {
    if (this.picked.length) {
      this.pile.pieces.push({ ...this.picked.pop()!, z: 0, vx: 0, vy: 0, spin: 0, vz: 0 });
      return true;
    }
    const turn = this.history.pop();
    if (!turn) return false;
    this.start = turn;
    this.board = turn.board;
    this.score = turn.score;
    this.combo = turn.combo;
    this.lastPack = turn.last;
    this.settling = null;
    this.events = [];
    this.pile.pieces = turn.pieces.map((p) => ({ ...p }));
    return true;
  }
  preview(cell: number) {
    return this.active && open(this.board, cell) ? play(this.board, { hand: this.hand, cell }) : null;
  }
  place(cell: number) {
    const action = this.preview(cell);
    if (!action) return false;
    this.history.push({ ...this.start, cell, shipments: action.events.filter((e) => e.type === 'pack') });
    const b = this.board;
    this.board = {
      ...b,
      cells: b.cells.map((a) => a.slice()),
      hidden: b.hidden.slice(),
      locks: b.locks.slice(),
      moves: action.next.moves,
      stock: action.next.stock,
    };
    this.board.cells[cell] = (order(b) ?? this.hand).slice();
    this.picked = [];
    this.settling = {
      action,
      stage: { type: 'drop', cell },
      index: -1,
      elapsed: 0,
      duration: flightDuration(3),
    };
    this.events.push(this.settling.stage);
    return true;
  }
  private settle(r: Resolution) {
    const { stage, action } = r;
    const b = this.board;
    switch (stage.type) {
      case 'fly':
        transfer(b.cells, stage);
        break;
      case 'unlock':
        b.hidden = b.hidden.filter((i) => i !== stage.cell);
        b.locks = b.locks.filter((i) => i !== stage.cell);
        break;
      case 'pack':
        b.cells[stage.cell] = [];
        b.packed++;
        break;
    }
    const next = action.events[++r.index];
    if (!next) {
      this.board = action.next;
      this.settling = null;
      this.start = this.save();
      return;
    }
    if (next.type === 'refill') {
      this.board = { ...action.next, status: 'playing' };
      this.pile.refill(this.board);
    }
    if (next.type === 'pack') {
      this.combo = this.comboTime > 0 ? Math.min(5, this.combo + 1) : 1;
      this.lastPack = this.time;
      this.score += 100 * (next.bonus ? 2 : 1) * (b.level >= 11 ? this.combo : 1);
    }
    this.events.push(next);
    r.elapsed -= r.duration;
    r.duration =
      next.type === 'refill'
        ? 0.86
        : next.type === 'fly'
          ? flightDuration(next.count)
          : next.type === 'pack'
            ? 0.4
            : 0.14;
    r.stage = next;
  }
  tick(dt: number) {
    this.remainder += Math.min(0.05, Math.max(0, dt));
    const step = 1 / 120;
    while (this.remainder + 1e-10 >= step) {
      this.remainder -= step;
      this.time += step;
      if (this.board.status !== 'playing') continue;
      this.elapsedSec += step;
      this.pile.step(step);
      const r = this.settling;
      if (!r) continue;
      const stage = r.stage;
      const before = r.elapsed;
      r.elapsed += step;
      if (stage.type === 'drop' || stage.type === 'fly') {
        const drop = stage.type === 'drop';
        const cell = drop ? stage.cell : stage.to;
        for (let i = 0; i < (drop ? 3 : stage.count); i++) {
          if (before < arrival(i) && r.elapsed >= arrival(i)) {
            const slot = (drop ? 0 : this.board.cells[cell].length) + i;
            this.events.push({
              type: 'land',
              cell,
              slot,
              pitch: drop ? i + 1 : 4 + i + (this.comboTime ? this.combo : 0),
            });
          }
        }
      }
      if (r.elapsed >= r.duration) this.settle(r);
    }
  }
}
