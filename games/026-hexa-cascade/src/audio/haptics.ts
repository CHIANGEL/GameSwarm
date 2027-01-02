/**
 * Tiered mobile haptic feedback controller with debug telemetry logging.
 * Safe on desktop browsers (gracefully no-ops when navigator.vibrate is absent)
 * while always recording pattern events for automated internal playtest audits.
 */
export interface HapticEvent {
  timeMs: number;
  kind: 'tick' | 'tap' | 'charge' | 'hit' | 'star' | 'combo' | 'win' | 'fail';
  pattern: number[];
  supported: boolean;
}

export class HapticsController {
  private enabled = true;
  private last=-Infinity;
  private queued?:number;
  private pending:{kind:HapticEvent['kind'],pattern?:number[]}[]=[];
  cancelPending(){
    clearTimeout(this.queued);
    this.queued=undefined;
    this.pending.length=0;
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
    // A late hit and the win event may share a frame at 2×. Milestones
    // have their own slots. Ordinary contacts never queue behind them.
    const milestone=kind==='star'||kind==='win'||kind==='fail';
    const last=this.pending.at(-1)?.kind;
    if(last==='combo'||last==='charge'){
      if(!milestone && kind!=='combo' && kind!=='charge')return;
      this.pending.pop();
    }else if(last && !milestone)return;
    const now=performance.now();
    if(!milestone && kind!=='charge' && kind!=='combo' && now-this.last<this.gap())return;
    this.pending.push({kind,pattern});
    if(this.queued===undefined)this.pulse();
  }

  private gap(){
    return this.log.at(-1)?.kind==='star'?74:52;
  }

  private pulse(){
    this.queued=undefined;
    if(!this.enabled || document.hidden || !document.hasFocus()){
      this.cancelPending();return;
    }
    const now=performance.now();
    const delay=this.gap()-(now-this.last);
    if(delay>0){
      this.queued=window.setTimeout(()=>this.pulse(),Math.ceil(delay));return;
    }
    const {kind,pattern}=this.pending.shift()!;
    this.last=now;
    const defaultPatterns: Record<HapticEvent['kind'], number[]> = {
      tick: [8],
      tap: [10],
      charge: [12, 24, 14],
      hit: [16],
      combo: [22],
      star: [18,24,28],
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
    if(this.pending.length)this.queued=window.setTimeout(()=>this.pulse(),this.gap());
  }
}
