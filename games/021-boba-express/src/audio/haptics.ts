const patterns = {
  tap:[10], charge:[12,24,14], hit:[16], combo:[22], win:[25,45,55], fail:[40,30,40]
};
export interface HapticEvent {
  timeMs:number;
  kind:keyof typeof patterns;
  pattern:number[];
  supported:boolean;
}
export class HapticsController {
  private enabled=true;
  private log:HapticEvent[]=[];
  private next=0;
  setEnabled(enabled:boolean) {
    if(this.enabled && !enabled && this.log.length){
      try {navigator.vibrate?.(0);} catch { /* optional device API */ }
    }
    this.enabled=enabled;
  }
  getLog() {return this.log.slice();}
  trigger(kind:HapticEvent['kind']) {
    const timeMs=Math.round(performance.now());
    if(!this.enabled || (timeMs<this.next && kind!=='win'))return;
    const pattern=patterns[kind];
    let supported=false;
    try {supported=navigator.vibrate?.(pattern)===true;} catch { /* restricted iframe */ }
    this.log.push({timeMs,kind,pattern,supported});
    if(this.log.length>512)this.log.shift();
    this.next=timeMs+(kind==='fail'?260:kind==='win'?180:110);
  }
}
