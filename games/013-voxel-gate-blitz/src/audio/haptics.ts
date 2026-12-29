import type { GameEvent } from '../core/types';

export interface HapticEvent {
  timeMs: number;
  kind: 'tap' | 'charge' | 'hit' | 'combo' | 'evolve' | 'win' | 'fail';
  pattern: number[];
  supported: boolean;
}

type Kind = HapticEvent['kind'];

const PATTERNS: Record<Kind, number[]> = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [15],
  combo: [18, 22, 26],
  evolve: [20, 28, 34],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};

const COOLDOWN_MS: Record<Kind, number> = {
  tap: 150, charge: 115, hit: 110, combo: 180, evolve: 60, fail: 60, win: 60,
};
const PRIORITY: Record<Kind, number> = {
  tap: 1, charge: 2, hit: 1, combo: 3, evolve: 4, fail: 5, win: 5,
};
const QUIET_MS = 40;

function patternDurationMs(pattern: number[]): number {
  return pattern.reduce((sum, ms) => sum + ms, 0);
}

function feedbackFor(event: GameEvent): Kind | undefined {
  switch (event.type) {
    case 'gate_tick': return 'charge';
    case 'gate_flipped': return 'combo';
    case 'gate_passed': return event.isPositive ? 'combo' : 'hit';
    case 'barrel_hit':
    case 'barrel_destroyed':
    case 'voxel_destroyed': return 'hit';
    case 'weapon_evolved': return 'evolve';
    case 'boss_phase_started': return 'combo';
    case 'boss_defeated':
    case 'endless_wave_cleared': return 'win';
    case 'wall_impact':
    case 'player_lost': return 'fail';
  }
}

/** Log accepted patterns even on desktops so playtesters can audit their timing. */
export class HapticsController {
  private enabled = true;
  private autoSuppressed = false;
  private readonly log: HapticEvent[] = [];
  private readonly nextAllowed: Partial<Record<Kind, number>> = {};
  private busyUntilMs = -Infinity;
  private vibrating = false;
  private readonly pending: { kind: Kind; pattern: number[] }[] = [];
  private timer?: ReturnType<typeof setTimeout>;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  setAutoSuppressed(suppressed: boolean): void {
    this.autoSuppressed = suppressed;
    if (suppressed) this.cancel();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.slice();
  }

  clearLog(): void {
    this.cancelPending();
    this.log.length = 0;
  }

  private cancelPending(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.pending.length = 0;
  }

  private cancel(): void {
    this.cancelPending();
    // Keep the full pattern's deadline even on an immediate return to the tab.
    if (!this.vibrating || this.busyUntilMs <= performance.now()) return;
    this.vibrating = false;
    try {
      if (typeof navigator !== 'undefined') navigator.vibrate?.(0);
    } catch {
      // The embedder may have revoked vibration access on blur.
    }
  }

  trigger(kind: Kind, pattern: number[] = PATTERNS[kind]): void {
    if (!this.enabled || this.autoSuppressed) return;
    const now = performance.now();
    if (now < (this.nextAllowed[kind] ?? 0)) return;
    if (this.pending.length || now < this.busyUntilMs + QUIET_MS) {
      // Reserve the next slots for distinct upgrades and outcomes, in order.
      if (PRIORITY[kind] < PRIORITY.evolve || this.pending.some(cue => cue.kind === kind)) return;
      this.pending.push({ kind, pattern: pattern.slice() });
      if (this.pending.length === 1) this.flushPending();
      return;
    }
    this.emit(kind, pattern, now);
  }

  private flushPending(): void {
    this.timer = undefined;
    if (!this.pending.length) return;
    const now = performance.now();
    if (now < this.busyUntilMs + QUIET_MS) {
      // Allow 4 ms for timer precision, then recheck the actual clock on wakeup.
      const delay = Math.ceil(this.busyUntilMs + QUIET_MS + 4 - now);
      this.timer = setTimeout(() => this.flushPending(), delay);
      return;
    }
    const { kind, pattern } = this.pending.shift()!;
    this.emit(kind, pattern, now);
    this.flushPending();
  }

  private emit(kind: Kind, pattern: number[], now: number): void {
    // A timer can wake before the browser dispatches blur or visibilitychange.
    if (typeof document !== 'undefined' && (document.hidden || !document.hasFocus())) return;
    this.nextAllowed[kind] = now + COOLDOWN_MS[kind];
    let supported = false;
    try {
      supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      if (supported) navigator.vibrate(pattern);
    } catch {
      supported = false;
    }
    this.vibrating = supported;
    this.busyUntilMs = performance.now() + patternDurationMs(pattern);
    this.log.push({ timeMs: Math.round(now), kind, pattern: pattern.slice(), supported });
    if (this.log.length > 120) this.log.shift();
  }

  handleEvents(events: GameEvent[]): void {
    if (!this.enabled || this.autoSuppressed) return;
    // Each vibrate() replaces the previous pattern. Pick the strongest cue in this frame.
    let best: Kind | undefined;
    for (const event of events) {
      const kind = feedbackFor(event);
      if (kind && (!best || PRIORITY[kind] > PRIORITY[best])) best = kind;
    }
    if (best) this.trigger(best);
  }
}
