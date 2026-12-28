import type { SimEvent } from '../core/types';

const PATTERNS = {
  tap: [10],
  lane: [8],
  fire: [12],
  charge: [12, 22, 14],
  hit: [16],
  combo: [16, 18, 22],
  ricochet: [14, 18, 22, 18, 28],
  explosion: [32, 24, 20],
  evolve: [18, 24, 32],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};

const CHAIN_PATTERN = [14, 16, 26, 16, 30];
const PRIORITY: Record<SimEvent['type'], number> = {
  level_won: 12,
  level_failed: 11,
  kill_boss: 10,
  player_hit: 9,
  weapon_evolve: 8,
  crystal_ricochet: 7,
  barrel_explode: 6,
  ammo_pickup: 5,
  kill_zombie: 4, kill_brute: 4,
  hit_zombie: 3, hit_brute: 3, hit_boss: 3, barricade_clank: 3,
  fire: 2, dry_fire: 2,
  lane_switch: 1,
  tutorial_advance: 0,
};

export interface HapticEvent {
  timeMs: number;
  kind: keyof typeof PATTERNS;
  pattern: number[];
  supported: boolean;
}

const nowMs = () => typeof performance === 'undefined' ? Date.now() : performance.now();

export class HapticsController {
  private enabled = true;
  private autoMuted = false;
  private lastPulse = -Infinity;
  private lastKind?: HapticEvent['kind'];
  private vibratingUntil = 0;
  private pending?: SimEvent;
  private hasBarrel = false;
  private readonly log: HapticEvent[] = [];

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setAutoMuted(muted: boolean): void {
    this.autoMuted = muted;
    if (muted) this.stop();
  }

  private stop(): void {
    this.pending = undefined;
    this.hasBarrel = false;
    const now = nowMs();
    if (now >= this.vibratingUntil) return;
    // Even a cancellation is a device call. Avoid issuing two in the same
    // instant on blur, and never let a delayed stop cancel a newer pattern.
    const pulse = this.lastPulse;
    const cancel = () => {
      const time = nowMs();
      if (this.lastPulse !== pulse || time >= this.vibratingUntil) return;
      this.vibratingUntil = 0;
      this.lastPulse = time;
      this.lastKind = undefined;
      try { navigator.vibrate(0); } catch { /* restricted iframe */ }
    };
    const delay = Math.ceil(pulse + 7 - now);
    if (delay > 0) setTimeout(cancel, delay);
    else cancel();
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map(entry => ({ ...entry, pattern: entry.pattern.slice() }));
  }

  clearLog(): void {
    this.log.length = 0;
  }

  trigger(kind: HapticEvent['kind'], pattern: number[] = PATTERNS[kind]): void {
    if (!this.enabled || this.autoMuted) return;
    const now = nowMs();
    const terminal = kind === 'win' || kind === 'fail';
    const gap = terminal ? (kind === this.lastKind ? 35 : 25) : 70;
    if (now - this.lastPulse < gap) return;
    this.lastPulse = now;
    this.lastKind = kind;
    const end = now + pattern.reduce((total, ms) => total + ms, 0);

    let supported = false;
    try {
      supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      if (supported && navigator.userActivation?.hasBeenActive !== false && navigator.vibrate(pattern)) {
        this.vibratingUntil = end;
      }
    } catch {
      supported = false;
    }
    this.log.push({ timeMs: Math.round(now), kind, pattern: pattern.slice(), supported });
    if (this.log.length > 120) this.log.shift();
  }

  playEvent(ev: SimEvent): void {
    if (!this.enabled || this.autoMuted || !PRIORITY[ev.type]) return;
    // Legacy callers drain the tick in a synchronous loop. Wait for its last
    // event before sending a waveform, without waiting for another frame.
    if (!this.pending) queueMicrotask(this.flush);
    this.consider(ev);
  }

  playEvents(events: ReadonlyArray<SimEvent>): void {
    if (!this.enabled || this.autoMuted || !events.length) return;
    for (const ev of events) this.consider(ev);
    this.flush();
  }

  private consider(ev: SimEvent): void {
    if (ev.type === 'barrel_explode') this.hasBarrel = true;
    const previous = this.pending;
    if (!previous || PRIORITY[ev.type] > PRIORITY[previous.type] ||
        (PRIORITY[ev.type] === PRIORITY[previous.type] && (ev.combo ?? 0) > (previous.combo ?? 0))) {
      this.pending = ev;
    }
  }

  private readonly flush = (): void => {
    const ev = this.pending;
    if (!ev) return;
    const chain = this.hasBarrel;
    this.pending = undefined;
    this.hasBarrel = false;
    switch (ev.type) {
      case 'lane_switch': return this.trigger('lane');
      case 'fire': return this.trigger('fire', ev.tier === 2 || ev.tier === 4 ? [16] : [12]);
      case 'dry_fire': return this.trigger('tap');
      case 'hit_zombie':
      case 'hit_brute':
      case 'hit_boss':
      case 'player_hit':
      case 'barricade_clank': return this.trigger('hit');
      case 'kill_zombie':
      case 'kill_brute': return this.trigger((ev.combo ?? 1) > 1 ? 'combo' : 'hit');
      case 'barrel_explode':
      case 'kill_boss': return this.trigger('explosion');
      case 'crystal_ricochet': return this.trigger('ricochet', chain ? CHAIN_PATTERN : PATTERNS.ricochet);
      case 'ammo_pickup': return this.trigger('charge');
      case 'weapon_evolve': return this.trigger('evolve');
      case 'level_won': return this.trigger('win');
      case 'level_failed': return this.trigger('fail');
      case 'tutorial_advance': return; // Its triggering action already provided feedback.
    }
  };
}
