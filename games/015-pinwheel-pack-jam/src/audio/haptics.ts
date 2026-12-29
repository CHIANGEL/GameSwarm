export interface HapticEvent {
  timeMs: number;
  kind: 'tap' | 'charge' | 'hit' | 'combo' | 'win' | 'fail';
  pattern: number[];
  supported: boolean;
}

const patterns: Record<HapticEvent['kind'], number[]> = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [16],
  combo: [22],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};

function vibrate(pattern: number[] | number): boolean | undefined {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    if (navigator.userActivation?.hasBeenActive === false) return undefined;
    return navigator.vibrate(pattern) !== false;
  } catch {
    // A sandboxed frame can expose the API but deny its use.
    return false;
  }
}

export class HapticsController {
  private enabled = true;
  private autoMuted = false;
  private log: HapticEvent[] = [];
  private lastKind?: HapticEvent['kind'];
  private nextPulseMs = 0;
  private hasPulse = false;
  private pendingTap?: AbortController;

  setEnabled(enabled: boolean): void {
    if (this.enabled && !enabled) this.cancel();
    this.enabled = enabled;
  }

  setAutoMuted(muted: boolean): void {
    if (muted && !this.autoMuted) this.cancel();
    this.autoMuted = muted;
  }

  private cancel(): void {
    this.pendingTap?.abort();
    // Even vibrate(0) can raise a browser policy error before the first gesture.
    if (this.hasPulse) vibrate(0);
    this.hasPulse = false;
    this.nextPulseMs = 0;
  }

  // Pausing must not alter the player's switch in settings.
  isEnabled(): boolean {
    return this.enabled;
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map((event) => ({ ...event, pattern: [...event.pattern] }));
  }

  clearLog(): void {
    this.log = [];
  }

  trigger(kind: HapticEvent['kind'], pattern?: number[]): void {
    if (!this.enabled || this.autoMuted) return;
    const timeMs = Math.round(typeof performance !== 'undefined' ? performance.now() : Date.now());
    // Repeated drag/collision events must not keep restarting the same pulse.
    if (!pattern && kind === this.lastKind && timeMs < this.nextPulseMs) return;
    const pulse = [...(pattern ?? patterns[kind])];
    this.pendingTap?.abort();
    this.pendingTap = undefined;
    const supported = vibrate(pulse);
    // A first touch can grant vibration access only on release. Do not replay
    // a canceled gesture, long drag or input from before a pause.
    if (supported === undefined && typeof window !== 'undefined') {
      const pending = (this.pendingTap = new AbortController());
      const options = { capture: true, signal: pending.signal };
      window.addEventListener('pointercancel', () => pending.abort(), options);
      window.addEventListener(
        'pointerup',
        () => {
          pending.abort();
          if (navigator.userActivation?.hasBeenActive && performance.now() - timeMs < 350) {
            this.trigger(kind, pulse);
          }
        },
        options,
      );
      return;
    }
    this.lastKind = kind;
    this.nextPulseMs = timeMs + Math.max(45, pulse.reduce((sum, ms) => sum + ms, 0) + 16);
    if (supported) this.hasPulse = true;
    this.log.push({ timeMs, kind, pattern: pulse, supported: !!supported });
    if (this.log.length > 120) this.log.shift();
  }
}
