/**
 * Tiered mobile haptic feedback controller with debug telemetry logging.
 * Safe on desktop browsers (gracefully no-ops when navigator.vibrate is absent)
 * while always recording pattern events for automated internal playtest audits.
 */
export interface HapticEvent {
  timeMs: number;
  kind: 'tap' | 'charge' | 'hit' | 'combo' | 'win' | 'fail';
  pattern: number[];
  supported: boolean;
}

export class HapticsController {
  private enabled = true;
  private log: HapticEvent[] = [];

  setEnabled(enabled: boolean): void {
    if (this.enabled && !enabled && this.log.length) {
      try {
        navigator.vibrate?.(0);
      } catch {
        /* unsupported */
      }
    }
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getLog(): ReadonlyArray<HapticEvent> {
    return this.log.slice(-120);
  }

  clearLog(): void {
    this.log = [];
  }

  trigger(kind: HapticEvent['kind'], pattern?: number[], terminal = false): void {
    if (!this.enabled) return;
    const last = this.log.at(-1);
    if (
      !terminal &&
      last &&
      kind !== 'win' &&
      performance.now() - last.timeMs < (kind === 'fail' ? 400 : 90)
    )
      return;
    const defaultPatterns: Record<HapticEvent['kind'], number[]> = {
      tap: [10],
      charge: [12, 24, 14],
      hit: [16],
      combo: [22],
      win: [25, 45, 55],
      fail: [40, 30, 40],
    };
    const pat = pattern ?? defaultPatterns[kind];
    let supported = false;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        supported = true;
        navigator.vibrate(pat);
      }
    } catch {
      // Ignore restricted environments
    }
    this.log.push({
      timeMs: Math.round(typeof performance !== 'undefined' ? performance.now() : Date.now()),
      kind,
      pattern: pat,
      supported,
    });
    if (this.log.length > 200) this.log.shift();
  }
}
