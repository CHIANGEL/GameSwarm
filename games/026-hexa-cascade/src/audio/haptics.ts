/**
 * Tiered mobile haptic feedback controller with debug telemetry logging.
 * Safe on desktop browsers (gracefully no-ops when navigator.vibrate is absent)
 * while always recording pattern events for automated internal playtest audits.
 */
export interface HapticEvent {
  timeMs: number;
  kind: 'tick' | 'tap' | 'charge' | 'hit' | 'combo' | 'win' | 'fail';
  pattern: number[];
  supported: boolean;
}

export class HapticsController {
  private enabled = true;
  private last=-Infinity;
  private queued?:number;
  cancelPending(){
    clearTimeout(this.queued);
    this.queued=undefined;
  }
  private log: HapticEvent[] = [];

  setEnabled(enabled: boolean): void {
    if (!enabled && this.enabled && this.log.length && navigator.userActivation?.hasBeenActive) { try { navigator.vibrate?.(0); } catch {} }
    if(!enabled)this.cancelPending();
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

  trigger(kind: HapticEvent['kind'], pattern?: number[]): void {
    if (!this.enabled || document.hidden || !document.hasFocus()) return;
    const now=performance.now();
    const delay=52-(now-this.last);
    if(delay>0){
      // Only the final drop or outcome may displace a less important pulse.
      if(kind==='charge'||kind==='win'||kind==='fail'||kind==='combo'){
        this.cancelPending();
        this.queued=window.setTimeout(()=>this.trigger(kind,pattern),Math.ceil(delay));
      }
      return;
    }
    this.cancelPending();
    this.last=now;
    const defaultPatterns: Record<HapticEvent['kind'], number[]> = {
      tick: [8],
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
        if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pat);
      }
    } catch {
      // Ignore restricted environments
    }
    this.log.push({
      timeMs: Math.round(now),
      kind,
      pattern: pat,
      supported,
    });
    if (this.log.length > 200) this.log.shift();
  }
}
