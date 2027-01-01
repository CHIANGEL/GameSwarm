import type { AudioLogEntry } from '../debug/debugBridge';

const scale=[0,2,4,7,9];
export class ProceduralAudio {
  private ctx?:AudioContext;
  private out?:GainNode;
  private channels:GainNode[]=[];
  private cursor=0;
  private auto=false;
  private muted=false;
  log:AudioLogEntry[]=[];
  get silent(){return this.auto||this.muted;}
  unlock(){
    try {
      if (!this.ctx) {
        const c=new AudioContext({latencyHint:'interactive'});
        const compressor=c.createDynamicsCompressor();
        compressor.threshold.value=-15;
        compressor.ratio.value=8;
        compressor.attack.value=.002;
        compressor.release.value=.12;
        this.ctx=c;
        this.out=c.createGain();
        this.out.gain.value=this.silent?0:.82;
        compressor.connect(this.out).connect(c.destination);
        this.channels=Array.from({length:16},()=>{
          const bus=c.createGain();bus.connect(compressor);return bus;
        });
      }
      if (!this.silent && this.ctx.state==='suspended') void this.ctx.resume().catch(()=>{});
    } catch { /* audio output can be denied in embedded pages */ }
  }
  setMute(user:boolean,auto:boolean){
    this.muted=user;this.auto=auto;
    if (this.out && this.ctx) {
      this.out.gain.setValueAtTime(this.silent?0:.82,this.ctx.currentTime);
      if (!this.silent) this.unlock();
    }
  }
  private note(sound:string,hz:number,combo:number,gain:number,length:number,delay=0) {
    const c=this.ctx;
    if (!c||this.silent) return;
    const t=c.currentTime+delay;
    const bus=this.channels[this.cursor++%16];
    // A pitched ceramic body, a much shorter rim resonance and a falling click.
    for (const [ratio,amp,decay] of [[1,1,length],[2.01,.23,length*.45],[3.4,.32,.024]]) {
      const osc=c.createOscillator(),env=c.createGain();
      osc.frequency.setValueAtTime(hz*ratio,t);
      if (ratio>3) osc.frequency.exponentialRampToValueAtTime(hz*.8,t+decay);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(gain*amp,t+.003);
      env.gain.exponentialRampToValueAtTime(.0001,t+decay);
      osc.connect(env).connect(bus);
      osc.start(t);osc.stop(t+decay+.002);
    }
    this.log.push({timeMs:Math.round(performance.now()+delay*1000),sound,freqHz:+hz.toFixed(2),combo,gain,muted:false});
    if(this.log.length>800)this.log.shift();
  }
  play(kind:'tap'|'place'|'fail'|'flip'|'clear'|'win'|'tick'|'slide'|'mega'|'finale',n=0){
    if(kind==='slide'){
      this.note(kind,523,0,.048,.078,.012);
      this.note(kind,698,0,.036,.09,.062);
    } else if(kind==='mega'){
      const root=n>=16?880:660;
      for(const [i,k] of [0,4,7,12].entries())this.note(kind,root*2**(k/12),n,.072,.32,i*.024);
    } else if(kind==='finale'){
      const root=440*2**(scale[n%5]/12);
      for(const [i,k] of [0,7,12,16].entries())this.note(kind,root*2**(k/12),n+1,.092,.44,i*.026);
    } else if(kind==='tick'){
      this.note('tick',784,0,.046,.048);
    } else if (kind==='flip') {
      // Cycle the voicing at the top of the audible register.
      const i=n<15?n:10+n%5;
      this.note(kind,220*2**(Math.floor(i/5)+scale[i%5]/12),n+1,.119,.175);
    } else if (kind==='clear'||kind==='win') {
      const root=kind==='win'?440:330;
      const chord=kind==='win'?[0,4,7,12,16,19,24]:[0,7,12,16,19];
      chord.forEach((x,i)=>this.note(kind,root*2**(x/12),n,.098,.55,i*(kind==='win'?.076:.04)));
    } else {
      this.note(kind,{tap:440,place:246.94,fail:155.56}[kind],0,.13,.135);
    }
  }
}
