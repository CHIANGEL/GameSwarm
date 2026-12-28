export type HapticKind = 'tap' | 'mark' | 'charge' | 'hit' | 'combo' | 'win' | 'fail';

export interface HapticEvent {
  timeMs: number;
  kind: HapticKind;
  pattern: number[];
  supported: boolean;
}

const PATTERNS: Record<HapticKind, number[]> = {
  tap: [10],
  mark: [8],
  charge: [12, 24, 14],
  hit: [16],
  combo: [18, 22, 28],
  win: [25, 45, 55],
  fail: [40, 30, 40],
};

function vibrate(pattern: number | number[]): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
      return true;
    }
  } catch {
    // A sandboxed frame can expose the API but deny the request.
  }
  return false;
}

export class HapticsController {
  private enabled = true;
  private backgrounded = false;
  private lastPulseMs = -Infinity;
  private readonly log: HapticEvent[] = [];

  setBackgrounded(bg: boolean): void {
    if (this.backgrounded === bg) return;
    this.backgrounded = bg;
    if (bg) vibrate(0);
  }

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled && !this.backgrounded) vibrate(0);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  trigger(kind: HapticKind): void {
    if (!this.enabled || this.backgrounded) return;
    const timeMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const priority = kind === 'combo' || kind === 'win' || kind === 'fail';
    if (!priority && timeMs - this.lastPulseMs < 65) return;
    this.lastPulseMs = timeMs;
    const pattern = PATTERNS[kind];
    const supported = vibrate(pattern);
    this.log.push({ timeMs, kind, pattern, supported });
    if (this.log.length > 150) this.log.shift();
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.map(entry => ({ ...entry, pattern: entry.pattern.slice() }));
  }

  clearLog(): void {
    this.log.length = 0;
  }
}
