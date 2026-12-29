export type HapticKind = 'tap' | 'charge' | 'hit' | 'combo' | 'win' | 'fail';

export interface HapticEvent {
  timeMs: number;
  kind: HapticKind;
  pattern: number[];
  supported: boolean;
  reason?: string;
  edgeId?: string;
}

const PATTERNS: Record<HapticKind, number[]> = {
  tap: [10],
  charge: [12, 24, 14],
  hit: [16],
  combo: [14, 14, 18, 14, 24],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};
const MIN_GAP_MS = 55;
const ACTIVATION_TTL_MS = 2500;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function vibrate(pattern: number[]): boolean {
  try {
    return navigator.vibrate(pattern) === true;
  } catch {
    // An iframe may expose the API but deny its use.
    return false;
  }
}

export class HapticsController {
  private enabled = true;
  private nextPulseMs = 0;
  private pendingPulse?: { timer: ReturnType<typeof setTimeout>; priority: number };
  private pendingActivation?: Omit<HapticEvent, 'supported'> & { priority: number };
  private readonly log: HapticEvent[] = [];

  constructor(private readonly isAutoMuted: () => boolean = () => false) {}

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  stop(): void {
    this.clearPending();
  }

  clearPending(): void {
    // Even vibrate(0) would interrupt the active waveform and break the gap.
    this.pendingActivation = undefined;
    clearTimeout(this.pendingPulse?.timer);
    this.pendingPulse = undefined;
  }

  flushOnGesture(): void {
    const pulse = this.pendingActivation;
    if (!pulse || navigator.userActivation?.hasBeenActive === false) return;
    this.pendingActivation = undefined;
    if (nowMs() - pulse.timeMs <= ACTIVATION_TTL_MS) {
      this.trigger(pulse.kind, pulse.pattern, pulse.reason, pulse.edgeId);
    }
  }

  triggerCombo(strongCombo: boolean, edgeId?: string): void {
    this.trigger('combo', strongCombo ? [20, 16, 26, 16, 36] : PATTERNS.combo, edgeId);
  }

  triggerDiv(edgeId?: string): void {
    this.trigger('hit', [14, 18, 12], 'div_whirlpool', edgeId);
  }

  triggerThresholdUnlock(edgeId?: string): void {
    this.trigger('combo', [16, 18, 28], 'threshold_unlock', edgeId);
  }

  triggerCharmPick(): void {
    this.trigger('combo', [18, 28, 36], 'charm_pick');
  }

  triggerCharmProc(kind: 'charge' | 'hit' | 'combo'): void {
    this.trigger(kind, [12, 20, 14, 18, 22], 'charm_proc');
  }

  triggerWin(isCrown = false): void {
    this.trigger('win', isCrown ? [25, 40, 55, 40, 75] : PATTERNS.win, isCrown ? 'win_crown' : 'win');
  }

  trigger(kind: HapticKind, pattern = PATTERNS[kind], reason?: string, edgeId?: string): void {
    if (!this.enabled || this.isAutoMuted()) return this.stop();
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const now = nowMs();
    const priority = kind === 'win' || kind === 'fail' || reason === 'charm_pick' ? 4
      : reason === 'threshold_unlock' ? 3 : kind === 'tap' ? 1 : 2;
    if (navigator.userActivation?.hasBeenActive === false) {
      const old = this.pendingActivation;
      if (!old || now - old.timeMs > ACTIVATION_TTL_MS || priority >= old.priority) {
        this.pendingActivation = { timeMs: now, priority, kind, pattern: [...pattern], reason, edgeId };
      }
      return;
    }
    // Keep one pulse through the quiet period. An unlock supersedes a
    // crossing, and reaching the dock supersedes both without cutting the gap.
    if (this.pendingPulse && this.pendingPulse.priority > priority) return;
    this.clearPending();
    if (now < this.nextPulseMs) {
      if (kind !== 'tap') {
        const timer = setTimeout(() => {
          this.pendingPulse = undefined;
          this.trigger(kind, pattern, reason, edgeId);
        }, Math.ceil(this.nextPulseMs - now) + 5);
        this.pendingPulse = { timer, priority };
      }
      return;
    }
    const duration = pattern.reduce((sum, ms) => sum + ms, 0);
    const supported = vibrate(pattern);
    this.nextPulseMs = nowMs() + Math.max(MIN_GAP_MS, duration);
    this.log.push({ timeMs: Math.round(now), kind, pattern: [...pattern], supported, reason, edgeId });
    if (this.log.length > 150) this.log.shift();
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map(event => ({ ...event, pattern: [...event.pattern] }));
  }

  clearLog(): void {
    this.stop();
    this.log.length = 0;
  }
}
