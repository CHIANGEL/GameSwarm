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

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function vibrate(pattern: number[]): boolean {
  try {
    // The debug bridge can sail before the first user gesture. Chromium
    // rejects vibration until activation and reports it as a console error.
    return typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive !== false &&
      typeof navigator.vibrate === 'function' && navigator.vibrate(pattern) === true;
  } catch {
    // An iframe may expose the API but deny its use.
    return false;
  }
}

export class HapticsController {
  private enabled = true;
  private nextPulseMs = 0;
  private pendingPulse?: ReturnType<typeof setTimeout>;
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
    // Even vibrate(0) would interrupt the active waveform and break the gap.
    clearTimeout(this.pendingPulse);
    this.pendingPulse = undefined;
  }

  triggerCombo(strongCombo: boolean, edgeId?: string): void {
    this.trigger('combo', strongCombo ? [20, 16, 26, 16, 36] : PATTERNS.combo, edgeId);
  }

  triggerDiv(edgeId?: string): void {
    this.trigger('hit', [14, 18, 12], 'div_whirlpool', edgeId);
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
    // A fast drag can reach the dock during the launch tap's quiet period.
    // Keep at most one deferred crossing. Outcomes and charm picks supersede it.
    const priority = kind === 'win' || kind === 'fail' || reason === 'charm_pick';
    if (priority) this.stop();
    else if (this.pendingPulse !== undefined) return;
    const now = nowMs();
    if (now < this.nextPulseMs) {
      if (kind !== 'tap') {
        this.pendingPulse = setTimeout(() => {
          this.pendingPulse = undefined;
          this.trigger(kind, pattern, reason, edgeId);
        }, Math.ceil(this.nextPulseMs - now) + 5);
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
