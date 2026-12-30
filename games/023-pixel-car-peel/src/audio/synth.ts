import type {AudioLogEntry} from '../debug/debugBridge'
type Note={osc:OscillatorNode;amp:GainNode;end:number}
export class ProceduralAudio {
  private ctx?:AudioContext
  private master?:GainNode
  private meter?:AnalyserNode
  private samples=new Float32Array(1024)
  private voices:Note[]=[]
  private log:AudioLogEntry[]=[]
  private userMuted=false
  private autoMuted=false
  private last=-1
  private maxVoices=0
  unlock(){
    if(this.autoMuted||this.userMuted)return
    try {
      if(!this.ctx){
        const Audio=window.AudioContext||(window as any).webkitAudioContext
        if(!Audio)return
        const ctx:AudioContext=this.ctx=new Audio()
        const limiter=ctx.createDynamicsCompressor()
        limiter.threshold.value=-13
        limiter.ratio.value=12
        limiter.attack.value=.002
        limiter.release.value=.095
        this.master=ctx.createGain()
        this.master.gain.value=.64
        this.meter=ctx.createAnalyser()
        this.meter.fftSize=1024
        limiter.connect(this.master).connect(this.meter).connect(ctx.destination)
        this.bus=limiter
      }
      if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{})
    } catch { /* Restricted WebView. Gameplay remains available. */ }
  }
  private bus?:DynamicsCompressorNode
  isMuted(){return this.userMuted||this.autoMuted}
  setUserMuted(m:boolean){this.userMuted=m;this.sync()}
  setAutoMuted(m:boolean){this.autoMuted=m;this.sync()}
  private sync(){
    if(!this.ctx||!this.master)return
    this.master.gain.value=this.isMuted()?0:.64
    if(this.isMuted()){
      for(const v of this.voices){v.amp.disconnect();v.osc.stop()}
      this.voices=[]
    }else this.unlock()
  }
  getLog(){return this.log.slice()}
  getPeakVoices(){return this.maxVoices}
  peak(){
    if(!this.meter||this.isMuted())return 0
    this.meter.getFloatTimeDomainData(this.samples)
    let p=0
    for(const v of this.samples)p=Math.max(p,Math.abs(v))
    return Number(p.toFixed(4))
  }
  private note(sound:string,freqHz:number,combo:number,gain:number,duration:number,bend:number,delay=0){
    if(!this.ctx||!this.bus||this.isMuted())return
    const ctx=this.ctx,t=ctx.currentTime+delay
    this.voices=this.voices.filter(v=>v.end>ctx.currentTime)
    if(this.voices.length>=16){
      const v=this.voices.shift()!
      v.amp.disconnect();v.osc.stop()
    }
    const osc=ctx.createOscillator(),amp=ctx.createGain()
    osc.type=sound==='click'?'triangle':'sine'
    osc.frequency.setValueAtTime(freqHz,t)
    osc.frequency.exponentialRampToValueAtTime(freqHz*bend,t+duration*.42)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(gain,t+.004)
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(amp).connect(this.bus)
    osc.start(t);osc.stop(t+duration+.005)
    this.voices.push({osc,amp,end:t+duration+.005})
    this.maxVoices=Math.max(this.maxVoices,this.voices.length)
    this.log.push({timeMs:Math.round(performance.now()+delay*1000),sound,freqHz,combo,gain,muted:false})
    if(this.log.length>2048)this.log.splice(0,128)
  }
  play(sound:'tap'|'hit'|'win'|'lost'|'breach'|'park'|'resume'|'launch',combo=0){
    if(!this.ctx||this.isMuted())return
    if(sound==='hit'){
      if(this.ctx.currentTime-this.last<.016)return
      this.last=this.ctx.currentTime
      const step=(combo-1)%24
      const f=Math.round(310*Math.pow(2,step/24+Math.min(.32,combo/1100)))
      this.note('pop',f,combo,.092,.119,1.23)
      this.note('click',f*2.02,combo,.029,.044,.8)
      if(combo%12===0)this.note('chime',f*1.5,combo,.08,.25,1.05)
    }else if(sound==='win'){
      for(const [i,f] of [523,659,784,1047].entries())this.note('win',f,combo,.16,.34,1.01,i*.075)
    }else if(sound==='breach'){
      this.note(sound,628,0,.14,.21,1.55)
      this.note(sound,926,0,.115,.27,1.32,.066)
    }else if(sound==='lost'){
      this.note(sound,350,0,.15,.24,.64)
      this.note(sound,268,0,.16,.29,.62,.15)
    }else if(sound==='park')this.note(sound,392,0,.11,.135,.68)
    else{
      this.note(sound,sound==='tap'?470:236,0,.16,.15,1.75)
      this.note('click',866,0,.04,.063,.74)
    }
  }
}
