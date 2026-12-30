import { levels, unpack } from './levels.ts';
import { nextBoarder, reserve, review } from './boarding.ts';
import type { CoreState, Plane, Pet, GameEvent } from './types.ts';

// Times in integral 1/120s units. Only the remainder depends on rendering cadence.
export const HZ = 120,
  TAXI = 44,
  RUN = 47,
  ROLL = 30,
  FLY = 115;
export const chapters = ['Sunny Shores', 'Rainbow Bay', 'Paw Festival'];
function makeLevel(level: number): CoreState {
  const data = levels[level - 1];
  const board = unpack(data, level);
  return {
    ...board,
    history: [],
    waveTier: data.waveTier,
    maxLevels: levels.length,
    status: 'playing',
    time: 0,
    start: -1,
    moved: Array(5).fill(-100),
    running: [],
    flights: 0,
    boarded: 0,
    total: board.queue.length,
    fleet: board.lanes.flat().length,
    combo: 0,
    best: 0,
    lastFlight: -1000,
    vip: 0,
  };
}

export class GameSimulation {
  state: CoreState;
  private fraction = 0;
  private nextCall = 0;
  onEvent?: (event: GameEvent) => void;
  constructor(level: number) {
    this.state = makeLevel(level);
  }
  reset(level = this.state.level) {
    this.state = makeLevel(level);
    this.fraction = this.nextCall = 0;
  }
  ready() {
    const s = this.state;
    return s.status !== 'playing' || s.apron.length === 5
      ? []
      : s.lanes
          .filter((l, i) => l.length && s.time - s.moved[i] >= ROLL)
          .map((l) => l[0])
          .sort((a, b) => a.id - b.id);
  }
  dispatch(id: number) {
    const s = this.state,
      p = this.ready().find((a) => a.id === id);
    if (!p) return false;
    const gate = [0, -1, 1, -2, 2, -3, 3, -4, 4]
      .map((d) => p.lane + d)
      .find((g) => g >= 0 && g < 5 && !s.apron.some((a) => a.gate === g))!;
    if (s.start < 0) s.start = s.time;
    s.history.push(p.lane);
    s.lanes[p.lane].shift();
    s.moved[p.lane] = p.sent = s.time;
    p.gate = gate;
    s.apron.push(p);
    this.onEvent?.({ kind: 'taxi', plane: p });
    return true;
  }
  private call() {
    const s = this.state;
    const match = nextBoarder(s, s.time - TAXI);
    if (!match) {
      // All five have actually docked. Wait for the last running pet before
      // evaluating the jam: an incoming pet can still free up a gate.
      if (s.apron.length === 5 && !s.running.length && s.time - s.apron[4].sent >= TAXI) {
        s.status = 'lost';
        s.review = review(s.level, s.history);
        this.onEvent?.({ kind: 'lose' });
      }
      return;
    }
    const { p, i } = match;
    const pet = reserve(s, match);
    s.running.push({ pet, plane: p, from: Math.min(9, i), start: s.time });
    const finale = s.flights + s.apron.length === s.fleet;
    const gap = finale ? 17 : s.level > 20 ? 23 : s.level <= 10 ? 31 : 26;
    this.nextCall = s.time + (pet.color < 0 ? 12 : gap);
    this.onEvent?.({ kind: 'run', plane: p, pet });
  }
  private seat(p: Plane, pet: Pet) {
    const s = this.state;
    p.seats++;
    p.lastSeat = s.time;
    if (!p.captain || pet.color < 0) p.captain = pet;
    if (pet.color < 0) s.vip++;
    s.boarded++;
    this.onEvent?.({ kind: 'seat', plane: p, pet });
    if (p.seats === p.capacity) {
      s.apron.splice(s.apron.indexOf(p), 1);
      s.flights++;
      s.combo = s.time - s.lastFlight < 300 ? s.combo + 1 : 1;
      s.best = Math.max(s.best, s.combo);
      s.lastFlight = s.time;
      this.onEvent?.({ kind: 'launch', plane: p });
    }
  }
  tick(dt: number) {
    const s = this.state;
    if (s.status !== 'playing') return;
    this.fraction += dt * HZ;
    const steps = Math.floor(this.fraction + 1e-8);
    this.fraction -= steps;
    for (let k = 0; k < steps; k++) {
      s.time++;
      for (const p of s.apron) if (s.time - p.sent === TAXI) this.onEvent?.({ kind: 'dock', plane: p });
      if (s.time >= this.nextCall && s.queue.length) {
        this.call();
        if (s.review) return;
      }
      if (s.running.length && s.time - s.running[0].start >= RUN) {
        const { plane, pet } = s.running.shift()!;
        this.seat(plane, pet);
      }
      if (s.flights === s.fleet && s.time - s.lastFlight >= FLY) {
        s.status = 'won';
        this.onEvent?.({ kind: 'win' });
        return;
      }
    }
  }
}
