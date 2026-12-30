import type { CoreState, Plane, Pet, GameEvent } from './types.ts';

// Times in integral 1/120s units. Only the remainder depends on rendering cadence.
export const HZ = 120,
  TAXI = 44,
  RUN = 47,
  ROLL = 30,
  FLY = 115;
export const chapters = ['Sunny Shores', 'Rainbow Bay', 'Paw Festival'];
const orders = [
  [2, 1, 3, 0, 4],
  [0, 4, 1, 3, 2],
  [1, 3, 2, 4, 0],
  [4, 3, 2, 1, 0],
  [0, 2, 4, 1, 3],
];
function makeLevel(level: number): CoreState {
  const fleet = [
    15, 15, 15, 15, 16, 16, 15, 17, 16, 17, 17, 18, 18, 19, 18, 19, 20, 19, 20, 20, 21, 20, 22, 22, 23,
    22, 24, 23, 24, 25,
  ][level - 1];
  const lanes: Plane[][] = Array.from({ length: 5 }, () => []);
  const queue: Pet[] = [];
  const colors = level <= 3 ? 3 : level <= 10 ? 4 : 5;
  for (let id = 0; id < fleet; id++) {
    const row = Math.floor(id / 5);
    const lane = orders[(level - 1 + row * 2) % 5][id % 5];
    const color =
      level === 1
        ? [0, 1, 2, 2, 1, 0, 1, 2, 0, 1, 1, 2, 0, 2, 0][id]
        : (lane * (level % 2 ? 1 : colors - 1) +
            level +
            row * (1 + (level % 3)) +
            (level % 4 === 0 ? lane * row : 0)) %
          colors;
    const rank = (id * 7 + level * 3 + row) % 10;
    const capacity =
      id === 0
        ? 4
        : level <= 10
          ? rank < 2 + level / 3
            ? 6
            : 4
          : rank < (level - 10) * 0.34
            ? 8
            : rank < 8
              ? 6
              : 4;
    lanes[lane].push({
      id,
      lane,
      color,
      capacity,
      seats: 0,
      reserved: 0,
      gate: -1,
      sent: -1,
      lastSeat: -100,
    });
    for (let i = 0; i < capacity; i++) {
      const vip =
        (id === 0 && i === 2) || (id > 0 && (id + level) % (level > 20 ? 3 : 5) === 0 && i === 1);
      queue.push({
        id: queue.length,
        color: vip ? -1 : color,
        species: vip ? 0 : (queue.length + level - 1) % 5,
      });
    }
  }
  return {
    level,
    maxLevels: 30,
    status: 'playing',
    time: 0,
    start: -1,
    lanes,
    moved: Array(5).fill(-100),
    queue,
    apron: [],
    running: [],
    flights: 0,
    boarded: 0,
    total: queue.length,
    fleet,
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
    return s.apron.length === 5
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
    s.lanes[p.lane].shift();
    s.moved[p.lane] = p.sent = s.time;
    p.gate = gate;
    s.apron.push(p);
    this.onEvent?.({ kind: 'taxi', plane: p });
    return true;
  }
  // An early VIP can take any flight. If its original seat is on a different
  // flight, rebook one still unseen passenger into the open seat. Never change
  // a visible hat, and never strand a ticket without a matching seat.
  private call(p: Plane) {
    const s = this.state;
    let i = s.queue.findIndex((t) => t.color === p.color);
    const flexible = s.queue.findIndex((t) => t.color < 0);
    // A VIP can board early only if a spare seat of this color exists.
    if (flexible >= 0 && (i < 0 || flexible < i)) {
      const spare = [0, 0, 0, 0, 0];
      for (const row of s.lanes) for (const a of row) spare[a.color] += a.capacity;
      for (const a of s.apron) spare[a.color] += a.capacity - a.reserved;
      for (const q of s.queue) if (q.color >= 0) spare[q.color]--;
      if (spare[p.color] > 0) i = flexible;
      else {
        const donor = spare.findIndex((n) => n > 0);
        for (let j = s.queue.length - 1; j >= 10; j--)
          if (s.queue[j].color === p.color) {
            s.queue[j].color = donor;
            i = flexible;
            break;
          }
      }
    }
    if (i < 0) throw new Error('No eligible passenger');
    const pet = s.queue.splice(i, 1)[0];
    s.running.push({ pet, plane: p, from: Math.min(9, i), start: s.time });
    p.reserved++;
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
    if (s.status === 'won') return;
    this.fraction += dt * HZ;
    const steps = Math.floor(this.fraction + 1e-8);
    this.fraction -= steps;
    for (let k = 0; k < steps; k++) {
      s.time++;
      for (const p of s.apron) if (s.time - p.sent === TAXI) this.onEvent?.({ kind: 'dock', plane: p });
      if (s.time >= this.nextCall && s.queue.length) {
        const p = s.apron.find((a) => a.reserved < a.capacity && s.time - a.sent >= TAXI);
        if (p) this.call(p);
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
