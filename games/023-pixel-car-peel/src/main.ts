/// <reference types="vite/client" />
import titleFont from '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2?inline'
import bodyFont from '@fontsource/fredoka/files/fredoka-latin-600-normal.woff2?inline'
import './ui.css'
import { SaveManager } from '../../../shared/save-sdk'
import { HapticsController } from './audio/haptics'
import { ProceduralAudio } from './audio/synth'
import { colorNames } from './core/art'
import { levels } from './core/levels'
import { GameSimulation } from './core/simulation'
import type { Effect } from './core/types'
import { attachDebugBridge } from './debug/debugBridge'
import { CanvasRenderer } from './render/canvasRenderer'
import { diagrams,postcard,car,label } from './render/sprites'

const maxLevels=30
const defaults={
  currentLevel:1,highestUnlockedLevel:1,bestScore:0,coins:0,soundEnabled:true,
  hapticsEnabled:true,tutorialCompleted:false,waveSeen:false,doubleSpeed:false,bestTimes:"",
}
export type Progress=typeof defaults
const levelNumber=(n:number)=>Math.max(1,Math.min(maxLevels,Math.trunc(n)))
const save=new SaveManager<Progress>({
  gameId:'023-pixel-car-peel',schemaVersion:1,defaults,
  normalize(data){
    data.currentLevel=levelNumber(data.currentLevel)
    data.highestUnlockedLevel=Math.max(data.currentLevel,levelNumber(data.highestUnlockedLevel))
    data.coins=Math.max(0,Math.trunc(data.coins))
    data.bestScore=Math.max(0,Math.trunc(data.bestScore))
    return data
  }
})
const el=(id:string)=>document.getElementById(id)!
// Load both faces from bytes before the very first text measurement, even in
// opaque-origin frames with no accessible system fonts.
async function face(name:string,url:string,weight:string){
  if(typeof FontFace==='undefined')return
  const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
  const f=new FontFace(name,bytes,{weight})
  document.fonts.add(await f.load())
}
async function start(){
  await Promise.all([save.init(),Promise.allSettled([
    face('Lilita One',titleFont,'400'),face('Fredoka',bodyFont,'600')
  ])])
  const canvas=el('game-canvas') as HTMLCanvasElement
  const card=el('prize') as HTMLCanvasElement
  const audio=new ProceduralAudio()
  const haptics=new HapticsController()
  let sim=new GameSimulation(save.get().currentLevel,effect)
  let renderer=new CanvasRenderer(canvas,sim)
  // A help replay is a disposable demo. Keep the actual board, projectiles,
  // combo timer and renderer intact, and never change the saved level.
  let parkedRound:{sim:GameSimulation;renderer:CanvasRenderer;spent:number;tutorial:boolean}|undefined
  let correction:ReturnType<GameSimulation['correction']>
  let demoOutro=0
  diagrams()
  let blurred=document.hidden||!document.hasFocus(),rules=false,wonTime=0
  let tutorial=false,speed=1,spent=0,misses=0,firstRewardSec:number|null=null
  let press:{id:number;lane:number;x:number;y:number}|undefined
  let dragRollbacks=0
  function cancelPress(){
    if(press)dragRollbacks++
    renderer.pressed=-1
    press=undefined
  }
  let timeToFirstInputMs:number|null=null,timeToFirstDopamineHitMs:number|null=null
  const frames:number[]=[],eventsPerSecond=Array(16).fill(0),audioPeakPerSecond=Array(16).fill(0)
  function effect(e:Effect){
    renderer.effect(e)
    const now=performance.now()
    if(e.type==='hit'){
      const sec=Math.floor(now/1000)
      if(sec<16)eventsPerSecond[sec]++
      firstRewardSec??=now/1000
      if(sim.state.score>=8)timeToFirstDopamineHitMs??=Math.round(now)
      audio.play('hit',e.combo)
      // Reserve the last few hits for the single celebration pattern.
      if(sim.state.total-sim.state.score<5)return
      if(e.combo%12===0)haptics.trigger('combo')
      else if(e.combo%6===1)haptics.trigger('hit')
    }
    if(e.type==='launch'||e.type==='resume'||e.type==='park'){
      audio.play(e.type)
      haptics.trigger(e.type==='launch'?'tap':e.type==='resume'?'charge':'hit')
    }
    if(e.type==='breach'){
      audio.play('breach')
      haptics.trigger('charge')
    }
    if(e.type==='lost'){
      cancelPress()
      audio.play('lost')
      haptics.trigger('fail')
      correction=sim.correction()
      const {move,lane,car:choice,avoid}=correction!
      const hint=el('hint-car') as HTMLCanvasElement
      const ctx=hint.getContext('2d')!
      ctx.clearRect(0,0,hint.width,hint.height)
      ctx.save()
      ctx.scale(3,3)
      for(let i=1;i<=4;i++){
        if(i===lane)car(ctx,i*80-40,41,76,choice.hue,choice.ammo)
        else label(ctx,String(i),i*80-40,42,32,'#ac97db','')
      }
      ctx.restore()
      el('recap').textContent='On tap '+move+', send the '+colorNames[choice.hue]+' '+choice.ammo+' in lane '+lane+' before lane '+avoid+'.'
      el('loss').hidden=false
    }
    if(e.type==='win'){
      const s=sim.state
      audio.play('win',s.peak);haptics.trigger('win')
      const times=save.get().bestTimes.split(',').slice(0,maxLevels)
      const record=Number(times[s.level-1])
      const pb=record>0?Math.min(record,spent):spent
      times[s.level-1]=String(pb)
      save.patch({bestTimes:times.join(','),bestScore:Math.max(s.peak,save.get().bestScore),highestUnlockedLevel:Math.max(save.get().highestUnlockedLevel,Math.min(30,s.level+1))})
      postcard(card,s.level,sim.art,s.peak,spent,pb)
      el('next').textContent=s.level===maxLevels?'Play again':'Next level  ›'
    }
  }
  function sound(){
    const p=save.get()
    audio.setAutoMuted(blurred||rules)
    audio.setUserMuted(!p.soundEnabled)
    haptics.setEnabled(!blurred&&!rules&&p.hapticsEnabled)
    speed=p.doubleSpeed?2:1
    for(const [id,enabled] of [['sound',p.soundEnabled],['buzz',p.hapticsEnabled],['speed',p.doubleSpeed]] as const)
      el(id).setAttribute('aria-pressed',String(enabled))
  }
  function leaveDemo(){
    if(!parkedRound)return
    ;({sim,renderer,spent,tutorial}=parkedRound)
    parkedRound=undefined
    demoOutro=0
    el('skip').textContent='SKIP'
    renderer.resize()
    renderer.render(0,tutorial,wonTime)
    last=performance.now()
  }
  function replay(){
    showRules(false)
    if(sim.state.level===1&&!parkedRound){
      save.patch({tutorialCompleted:false})
      restart()
      return
    }
    parkedRound??={sim,renderer,spent,tutorial}
    tutorial=true
    demoOutro=spent=0
    sim=new GameSimulation(1,effect)
    renderer=new CanvasRenderer(canvas,sim)
    el('skip').textContent='SKIP'
    renderer.render(0,true,0)
  }
  function restart(){
    cancelPress()
    leaveDemo()
    el('loss').hidden=true;el('win').hidden=true;el('rules').hidden=true;rules=false
    wonTime=spent=0
    const p=save.get()
    tutorial=p.currentLevel===1?!p.tutorialCompleted:p.currentLevel===2&&!p.waveSeen
    sim.reset(p.currentLevel);renderer.reset();sound()
    renderer.render(0,tutorial,0)
  }
  function loadLevel(currentLevel:number){
    save.patch({currentLevel})
    restart()
  }
  function guideDone(){
    tutorial=false
    el('tip').hidden=true
    if(parkedRound)leaveDemo()
    else if(sim.state.level===2)save.patch({waveSeen:true})
    else save.patch({tutorialCompleted:true})
  }
  function focusChange(value:boolean){
    if(value) cancelPress()
    blurred=value
    last=performance.now()
    sound()
  }
  let last=performance.now()
  document.addEventListener('visibilitychange',()=>focusChange(document.hidden||!document.hasFocus()))
  window.addEventListener('blur',()=>focusChange(true))
  window.addEventListener('focus',()=>focusChange(document.hidden))
  window.addEventListener('pagehide',()=>focusChange(true))
  window.addEventListener('pageshow',()=>focusChange(document.hidden||!document.hasFocus()))
  window.addEventListener('resize',()=>{renderer.resize();renderer.render(0,tutorial,wonTime)})
  function bind(id:string,run:()=>void){
    el(id).onclick=()=>{
      run();audio.unlock();audio.play('tap');haptics.trigger('tap')
    }
  }
  function showRules(value:boolean){cancelPress();rules=value;el('rules').hidden=!rules;sound()}
  bind('restart',restart)
  bind('sound',()=>{save.patch({soundEnabled:!save.get().soundEnabled});sound()})
  bind('buzz',()=>{save.patch({hapticsEnabled:!save.get().hapticsEnabled});sound()})
  bind('speed',()=>{save.patch({doubleSpeed:!save.get().doubleSpeed});sound()})
  bind('help',()=>showRules(true));bind('resume',()=>showRules(false));bind('close',()=>showRules(false))
  bind('tutorial',replay)
  bind('skip',guideDone)
  bind('next',()=>loadLevel(sim.state.level%maxLevels+1))
  bind('again',restart)
  bind('retry',()=>{
    const hint=correction
    restart()
    renderer.retry=hint
  })
  bind('export',()=>{
    const link=document.createElement('a')
    link.href=card.toDataURL('image/png')
    link.download='Pixel-Car-Peel-'+sim.state.level+'.png'
    link.click()
  })
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&rules)showRules(false)})
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||blurred||rules||demoOutro||sim.state.status!=='playing'||sim.blocked)return
    audio.unlock()
    const lane=renderer.laneAt(e.clientX,e.clientY)
    if(!sim.lanes[lane]?.length){misses++;return}
    canvas.setPointerCapture(e.pointerId)
    renderer.pressed=lane
    press={id:e.pointerId,lane,x:e.clientX,y:e.clientY}
  })
  const movedAway=(e:PointerEvent)=>press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>Math.min(36,innerWidth*.09)
  canvas.addEventListener('pointercancel',e=>{if(e.pointerId===press?.id)cancelPress()})
  canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===press?.id)cancelPress()})
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==press?.id)return
    if(movedAway(e)){cancelPress();return}
    const {lane}=press
    press=undefined
    renderer.pressed=-1
    if(sim.launch(lane)){
      timeToFirstInputMs??=Math.round(performance.now())
      if(tutorial&&sim.state.moves>=4){
        if(parkedRound)demoOutro=.95
        else guideDone()
      }
    }else misses++
  })
  canvas.addEventListener('pointermove',e=>{
    if(press?.id===e.pointerId&&movedAway(e))cancelPress()
    canvas.style.cursor=sim.lanes[renderer.laneAt(e.clientX,e.clientY)]?.length?'pointer':'default'
  })
  restart()
  const timeToInteractiveMs=Math.round(performance.now())
  attachDebugBridge({
    version:'3.0',
    getState:()=>({...sim.state,waveTier:levels[sim.state.level-1].waveTier,layer:sim.plan?.band,available:sim.plan?.left,queued:sim.queued,paused:rules||blurred,speed,lanes:sim.lanes,slots:sim.slots,active:sim.active,tutorial,replayReturnLevel:parkedRound?.sim.state.level}),
    getInteractiveTargets:()=>rules||blurred?[]:renderer.targets(),
    getAudioLog:()=>audio.getLog(),getHapticsLog:()=>haptics.getLog(),
    getTelemetry:()=>{
      const f=frames.slice().sort((a,b)=>a-b)
      return {timeToInteractiveMs,timeToFirstInputMs,timeToFirstDopamineHitMs,eventsPerSecond,audioPeakPerSecond,
        firstRewardSec,misTaps:misses,dragRollbacks,frameMs:{p50:f[Math.floor(f.length*.5)],p95:f[Math.floor(f.length*.95)]},
        muted:audio.isMuted(),peakVoices:audio.getPeakVoices(),hapticsEnabled:haptics.isEnabled(),spent}
    },
    loadLevel,resetLevel:restart,
    save:{
      get:()=>save.get(),meta:()=>save.meta(),jumpToLevel:loadLevel,
      patch(changes){
        if(!save.patch(changes))return
        if(save.get().currentLevel!==sim.state.level)restart()
        else sound()
      },
      reset(){save.reset();restart()},flush:()=>save.flush()
    }
  })
  function loop(now:number){
    const elapsed=Math.max(0,now-last);last=now
    if(!blurred&&!rules&&el('win').hidden&&el('loss').hidden){
      const dt=Math.min(.05,elapsed/1000)
      frames.push(elapsed);if(frames.length>900)frames.shift()
      if(sim.state.moves&&sim.state.status==='playing')spent+=elapsed/1000
      sim.tick(dt*speed)
      if(sim.state.status==='won'){
        wonTime+=dt
        if(wonTime>=.62)el('win').hidden=false
      }
      renderer.render(dt,tutorial,wonTime)
      if(parkedRound){
        el('level').textContent='TUTORIAL'
        if(demoOutro){
          el('tip').hidden=false
          el('tip').firstElementChild!.textContent='Back to level '+parkedRound.sim.state.level
          demoOutro=Math.max(0,demoOutro-dt)
          if(!demoOutro)guideDone()
        }
      }
      const sec=Math.floor(now/1000)
      if(sec<16)audioPeakPerSecond[sec]=Math.max(audioPeakPerSecond[sec],audio.peak())
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}
void start()
