import type { SimEvent, SimEventType } from '../core/types';

const PATTERNS = {
  tap: [10],
  lane: [8],
  fire: [6],
  charge: [12, 24, 14],
  hit: [16],
  combo: [22],
  ricochet: [14, 18, 22, 18, 28],
  explosion: [22, 18, 30],
  evolve: [18, 20, 32],
  flip: [14, 18, 26],
  overdrive: [14, 16, 24, 16, 30],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};

export interface HapticEvent {
  timeMs: number;
  kind: keyof typeof PATTERNS;
  event?: SimEventType;
  pattern: number[];
  supported: boolean;
}

const CHAIN_PATTERN = [14, 16, 26, 16, 30];
const MIN_NATIVE_GAP_MS = 65;
const MIN_GAP_MS = 80;
const FIRE_GAP_MS = 150;
const nowMs = () => typeof performance === 'undefined' ? Date.now() : performance.now();

function beat(priority: number, kind: HapticEvent['kind'], pattern = PATTERNS[kind]) {
  return { priority, kind, pattern };
}

// Keep recoil lighter and less frequent than contact. One beat wins per tick.
const BEATS = {
  auto_fire: beat(1, 'fire'),
  lane_switch: beat(2, 'lane'),
  hit_zombie: beat(3, 'hit', [9]),
  crate_hit: beat(3, 'hit', [9]),
  crystal_hit: beat(3, 'hit', [9]),
  barrel_hit: beat(3, 'hit', [9]),
  hit_brute: beat(3, 'hit', [11]),
  barricade_clank: beat(3, 'hit', [11]),
  hit_boss: beat(4, 'hit', [11]),
  gate_charge: beat(4, 'charge', [11]),
  kill_zombie: beat(5, 'hit'),
  kill_brute: beat(5, 'combo'),
  crate_break: beat(6, 'combo', [16, 18, 22]),
  gate_claim_blue: beat(7, 'charge'),
  barrel_explode: beat(8, 'explosion'),
  crystal_ricochet: beat(9, 'ricochet'),
  gate_flip: beat(10, 'flip'),
  weapon_evolve: beat(11, 'evolve'),
  overdrive_start: beat(12, 'overdrive'),
  boss_phase_shift: beat(13, 'explosion', [24, 22, 34]),
  player_hit: beat(14, 'hit', [32]),
  gate_hit_red: beat(15, 'hit', [26, 20, 18]),
  kill_boss: beat(16, 'explosion', [30, 20, 45]),
  level_failed: beat(17, 'fail'),
  level_won: beat(18, 'win'),
  overdrive_end: null,
  shifter_hop: null,
  tutorial_advance: null,
} satisfies Record<SimEventType, ReturnType<typeof beat> | null>;

export class HapticsController {
  private enabled = true;
  private autoMuted = false;
  private lastPulse = -Infinity;
  private busyUntil = 0;
  private vibratingUntil = 0;
  private cancellation?: ReturnType<typeof setTimeout>;
  private deferred?: { timer: ReturnType<typeof setTimeout>; priority: number };
  private pending?: SimEvent;
  private hasBarrel = false;
  private readonly log: HapticEvent[] = [];

  setEnabled(enabled: boolean): void {
    if (!enabled) this.stop();
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setAutoMuted(muted: boolean): void {
    if (muted) this.stop();
    this.autoMuted = muted;
  }

  private canPlay(): boolean {
    return this.enabled && !this.autoMuted &&
      (typeof document === 'undefined' || (!document.hidden && document.hasFocus?.() !== false));
  }

  private stop(): void {
    if (this.deferred) clearTimeout(this.deferred.timer);
    this.deferred = undefined;
    this.pending = undefined;
    this.hasBarrel = false;
    this.cancelVibration();
  }

  // Hidden documents lose native vibration automatically. Cancel a longer
  // pattern on blur/disable as soon as the native call spacing permits it.
  private readonly cancelVibration = (): void => {
    if (this.cancellation !== undefined) clearTimeout(this.cancellation);
    this.cancellation = undefined;
    const now = nowMs();
    if (now < this.vibratingUntil && (typeof document === 'undefined' || !document.hidden)) {
      const earliest = this.lastPulse + MIN_NATIVE_GAP_MS;
      if (now < earliest) {
        if (earliest < this.vibratingUntil) {
          this.cancellation = setTimeout(this.cancelVibration, Math.ceil(earliest - now));
        }
        return;
      }
      try { navigator.vibrate(0); } catch { /* restricted iframe */ }
      this.lastPulse = nowMs();
      this.busyUntil = this.lastPulse;
    }
    this.vibratingUntil = 0;
  };

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map(entry => ({ ...entry, pattern: entry.pattern.slice() }));
  }

  clearLog(): void {
    this.log.length = 0;
  }

  trigger(kind: HapticEvent['kind'], pattern: number[] = PATTERNS[kind]): void {
    const priority = kind === 'win' ? BEATS.level_won.priority : kind === 'fail' ? BEATS.level_failed.priority : 0;
    this.pulse(kind, pattern, priority);
  }

  private pulse(kind: HapticEvent['kind'], pattern: number[], priority: number, event?: SimEventType): void {
    if (!this.canPlay()) return;
    const now = nowMs();
    const gap = kind === 'fire' ? FIRE_GAP_MS : MIN_GAP_MS;
    const wait = Math.max(this.lastPulse + gap, this.busyUntil) - now;

    // Drop stale micro-pulses. A major impact arriving just after a shot
    // reserves the next free slot, even when the last frame ends the level.
    if (this.deferred) {
      if (this.deferred.priority >= priority) return;
      clearTimeout(this.deferred.timer);
      this.deferred = undefined;
    }
    if (wait > 0) {
      if (priority >= BEATS.crate_break.priority) {
        const timer = setTimeout(() => {
          this.deferred = undefined;
          this.pulse(kind, pattern, priority, event);
        }, Math.ceil(wait));
        this.deferred = { timer, priority };
      }
      return;
    }

    let duration = 0;
    if (this.cancellation !== undefined) clearTimeout(this.cancellation);
    this.cancellation = undefined;
    for (const ms of pattern) duration += ms;
    let supported = false;
    let playing = false;
    try {
      supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      if (supported && navigator.userActivation?.hasBeenActive !== false) {
        playing = navigator.vibrate(pattern);
      }
    } catch {
      supported = false;
    }
    this.lastPulse = nowMs();
    this.busyUntil = this.lastPulse + duration;
    this.vibratingUntil = playing ? this.busyUntil : 0;
    this.log.push({ timeMs: Math.round(this.lastPulse), kind, event, pattern: pattern.slice(), supported });
    if (this.log.length > 120) this.log.shift();
  }

  playEvent(ev: SimEvent): void {
    if (!this.canPlay() || !BEATS[ev.type]) return;
    // Legacy synchronous event drains share the same merge as playEvents.
    if (!this.pending) queueMicrotask(this.flush);
    this.consider(ev);
  }

  playEvents(events: ReadonlyArray<SimEvent>): void {
    if (!events.length || !this.canPlay()) return;
    for (const ev of events) this.consider(ev);
    this.flush();
  }

  private consider(ev: SimEvent): void {
    const candidate = BEATS[ev.type];
    if (!candidate) return;
    if (ev.type === 'barrel_explode') this.hasBarrel = true;
    const previous = this.pending;
    const priority = previous ? BEATS[previous.type]!.priority : 0;
    if (!previous || candidate.priority > priority ||
        (candidate.priority === priority && (ev.combo ?? 0) > (previous.combo ?? 0))) {
      this.pending = ev;
    }
  }

  private readonly flush = (): void => {
    const ev = this.pending;
    if (!ev) return;
    const chain = this.hasBarrel && ev.type === 'crystal_ricochet';
    this.pending = undefined;
    this.hasBarrel = false;
    const { priority, kind, pattern } = BEATS[ev.type]!;
    if (ev.type === 'kill_zombie' && (ev.combo ?? 0) > 1) {
      this.pulse('combo', PATTERNS.combo, priority, ev.type);
    } else {
      this.pulse(kind, chain ? CHAIN_PATTERN : pattern, priority, ev.type);
    }
  };
}

export { HapticsController as HapticsEngine };
