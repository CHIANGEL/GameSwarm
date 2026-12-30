import type { AudioLogEntry } from '../debug/debugBridge';

export class ProceduralAudio {
  private ctx?:AudioContext;
  private master?:GainNode;
  private voices:GainNode[]=[];
  private noise?:AudioBuffer;
  private cursor=0;
  private log:AudioLogEntry[]=[];
  muted=false;
  getLog(){return this.log.slice();}
  unlock(){
    if(this.muted)return;
    try {
      if(!this.ctx && window.AudioContext){
        const c=this.ctx=new AudioContext();
        const compressor=c.createDynamicsCompressor();
        compressor.threshold.value=-13;
        compressor.knee.value=9;
        compressor.ratio.value=12;
        compressor.attack.value=.002;
        compressor.release.value=.13;
        this.master=c.createGain();
        this.master.gain.value=.72;
        compressor.connect(this.master).connect(c.destination);
        this.voices=Array.from({length:16},()=>{const v=c.createGain();v.connect(compressor);return v;});
        this.noise=c.createBuffer(1,Math.floor(c.sampleRate*.25),c.sampleRate);
        const wave=this.noise.getChannelData(0);
        for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1;
      }
      if(this.ctx?.state==='suspended')void this.ctx.resume().catch(()=>{});
    }catch { /* Embedded browsers may disallow Web Audio. */ }
  }
  mute(value:boolean){
    if(this.muted===value)return;
    this.muted=value;
    if(this.ctx && this.master){
      this.master.gain.value=value?0:.72;
      if(value)for(const v of this.voices){
        v.gain.cancelScheduledValues(this.ctx.currentTime);
        v.gain.value=0;
      }
      if(!value)this.unlock();
    }
  }
  private voice(sound:string, freqHz:number, gain:number, duration:number, end=1, delay=0, combo=0, noise=false) {
    const c=this.ctx;
    if(this.muted || !c || !this.voices.length)return;
    const now=c.currentTime, t=now+delay;
    const v=this.voices[this.cursor++%16];
    // Recycle only the envelope bus. Each one-shot disconnects on completion.
    v.gain.cancelScheduledValues(now);
    v.gain.setValueAtTime(.0001,now);
    v.gain.setValueAtTime(.0001,t);
    v.gain.linearRampToValueAtTime(gain,t+.004);
    v.gain.exponentialRampToValueAtTime(.0001,t+duration);
    let source:AudioScheduledSourceNode;
    if(noise){
      const n=c.createBufferSource();
      n.buffer=this.noise!;
      const f=c.createBiquadFilter(); f.type='bandpass';
      f.frequency.setValueAtTime(freqHz,t);
      f.frequency.exponentialRampToValueAtTime(freqHz*end,t+duration);
      n.connect(f).connect(v); source=n;
    }else{
      const osc=c.createOscillator();
      osc.frequency.setValueAtTime(freqHz,t);
      osc.frequency.exponentialRampToValueAtTime(freqHz*end,t+Math.min(duration*.41,.09));
      osc.connect(v); source=osc;
    }
    source.onended=()=>source.disconnect();
    source.start(t);source.stop(t+duration+.002);
    this.log.push({timeMs:Math.round(performance.now()+delay*1000),sound,freqHz:+freqHz.toFixed(2),gain,combo,muted:false});
    if(this.log.length>2048)this.log.splice(0,256);
  }
  tap(){this.voice('tap',460,.13,.098,.54);this.voice('glide',1500,.075,.16,2,0,0,true);}
  blocked(){this.voice('blocked',190,.1,.11,.63);}
  pour(){this.voice('pour',320,.09,.15,2.11);}
  hit(step:number,combo:number){
    const f=370*2**((step-1+Math.min(combo,6))/12);
    this.voice('marimba',f,.14,.21,1,0,combo);
    this.voice('bubble',f*.74,.106,.13,2.05,.006,combo);
    this.voice('overtone',f*3,.028,.08,1,0,combo);
  }
  snap(combo:number){
    this.voice('press',265,.17,.091,.43,0,combo);
    this.voice('snap',4300,.34,.075,.66,.016,combo,true);
    this.voice('click',2400,.19,.065,1.64,.062,combo,true);
    this.voice('bell',988*2**(Math.min(combo,8)/12),.11,.44,1,.088,combo);
  }
  send(){this.voice('whoosh',930,.13,.23,3.2,0,0,true);}
  cheer(win:boolean){
    for(const [i,f] of (win?[587,740,880,1175]:[659,988,1318]).entries())
      this.voice(win?'win':'rush',f,.125,.46,1,i*.064);
  }
}
