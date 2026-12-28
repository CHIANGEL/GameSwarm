export type HapticEventName =
  | 'tap' | 'slide' | 'warn' | 'charge' | 'hit' | 'combo' | 'ice_melt' | 'unlock' | 'win' | 'fail';

export interface HapticsLogEntry {
  timeMs: number;
  event: HapticEventName;
  pattern: number[];
  supported: boolean;
  enabled: boolean;
  suspended: boolean;
  throttled: boolean;
  reason?: 'suspended' | 'disabled' | 'batch' | 'cooldown' | 'impact_interval';
}

const PATTERNS: Record<HapticEventName, number[]> = {
  tap: [10],
  slide: [10],
  warn: [14, 35, 14],
  charge: [12, 22, 14],
  hit: [16],
  combo: [18, 20, 26],
  ice_melt: [14, 18, 12],
  unlock: [16, 20, 24],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};
const PRIORITY: Record<HapticEventName, number> = {
  tap: 0, slide: 0, warn: 0, hit: 1, combo: 1, charge: 2, ice_melt: 2, unlock: 3, win: 4, fail: 4,
};
const MIN_INTERVAL_MS = 70;
const HIT_INTERVAL_MS = 95;
const LOG_CAPACITY = 200;

export class HapticsEngine {
  private enabled = true;
  private autoSuspended = false;
  private nextPulseMs = 0;
  private nextImpactMs = 0;
  private comboAccentTick = 0;
  private readonly log: HapticsLogEntry[] = [];
  private next = 0;

  trigger(event: HapticEventName, combo?: number): void {
    if ((event === 'hit' || event === 'combo') && combo !== undefined) event = combo >= 4 ? 'combo' : 'hit';
    this.triggerBatch([event]);
  }

  /** Decide before touching the motor. A second vibrate() would cancel the first. */
  triggerBatch(events: readonly HapticEventName[]): void {
    if (!events.length) return;
    let winner = 0;
    for (let i = 1; i < events.length; i++) {
      if (PRIORITY[events[i]] > PRIORITY[events[winner]]) winner = i;
    }
    const timeMs = performance.now();
    events.forEach((rawEvent, i) => {
      let event = rawEvent;
      const impact = event === 'hit' || event === 'combo';
      const terminal = event === 'win' || event === 'fail';
      let reason: HapticsLogEntry['reason'];
      if (this.autoSuspended) reason = 'suspended';
      else if (!this.enabled) reason = 'disabled';
      else if (i !== winner) reason = 'batch';
      else if (!terminal && timeMs < this.nextPulseMs) reason = 'cooldown';
      else if (impact && timeMs < this.nextImpactMs) reason = 'impact_interval';

      // Shape long rapid volleys into 1 accented double-pulse per 4 impacts so dense
      // 3D salvos feel crisp and rhythmic instead of fatiguing continuous buzzes.
      if (!reason && event === 'combo') {
        if (this.comboAccentTick % 4 !== 0) event = 'hit';
        this.comboAccentTick++;
      } else if (!reason && (terminal || event === 'charge' || event === 'unlock')) {
        this.comboAccentTick = 0;
      }
      const pattern = PATTERNS[event];

      if (!reason) {
        // Model the same cadence on devices without a motor for QA. Only a
        // terminal event may interrupt a waveform, and its whole tail is reserved.
        const duration = pattern.reduce((sum, ms) => sum + ms, 0);
        this.nextPulseMs = timeMs + Math.max(MIN_INTERVAL_MS, duration);
        if (impact) this.nextImpactMs = timeMs + HIT_INTERVAL_MS;
      }
      let supported = false;
      try {
        supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
        if (supported && !reason) navigator.vibrate(pattern);
      } catch {
        // Some embedded browsers expose the API but disallow its use.
        supported = false;
      }
      this.log[this.next] = {
        timeMs, event, pattern, supported, enabled: this.enabled, suspended: this.autoSuspended,
        throttled: !!reason, reason,
      };
      this.next = (this.next + 1) % LOG_CAPACITY;
    });
  }

  setAutoSuspended(suspended: boolean): void {
    if (this.autoSuspended === suspended) return;
    this.autoSuspended = suspended;
    if (suspended) {
      this.nextPulseMs = this.nextImpactMs = 0;
      try { navigator.vibrate?.(0); } catch { /* Optional in embedded games. */ }
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  getLog(): HapticsLogEntry[] {
    return this.log.slice(this.next).concat(this.log.slice(0, this.next))
      .map(entry => ({ ...entry, pattern: [...entry.pattern] }));
  }

  clearLog(): void {
    this.next = this.log.length = 0;
    this.comboAccentTick = 0;
  }
}
