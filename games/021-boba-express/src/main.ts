import './style.css';
import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { GameSimulation, HZ, levelNumber } from './core/simulation';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';
import { drawCard, drawTip, illustrations } from './render/cards';

const defaults = {
  currentLevel:1, highestUnlockedLevel:1, bestScore:0, soundEnabled:true,
  hapticsEnabled:true, tutorialCompleted:false, sideTipSeen:false, doubleSpeed:false, bestTimes:""
};
export type Progress=typeof defaults;
const save=new SaveManager<Progress>({
  gameId:'021-boba-express',schemaVersion:1,defaults,
  normalize(d){
    d.currentLevel=levelNumber(d.currentLevel);
    d.highestUnlockedLevel=Math.max(d.currentLevel,levelNumber(d.highestUnlockedLevel));
    d.bestScore=Math.max(0,Math.trunc(d.bestScore));
    return d;
  }
});
const el=(id:string)=>document.getElementById(id)!;
const show=(id:string,active:boolean)=>{el(id).hidden=!active;};
const pressed=(id:string,active:boolean)=>el(id).setAttribute('aria-pressed',String(active));

async function start(){
  await save.init();
  const audio=new ProceduralAudio(), haptics=new HapticsController();
  const canvas=el('game') as HTMLCanvasElement;
  let sim=new GameSimulation(save.get().currentLevel);
  const renderer=new CanvasRenderer(canvas,sim.state);
  let blurred=!document.hasFocus(), modal=false;
  let timeToInteractiveMs=0, firstInput:number|null=null, firstSnap:number|null=null;
  let misses=0, blocked=0, full=0, cancels=0, restarts=0, lastRestartMs=0;
  let last=performance.now();
  const frames:number[]=[];
  const events:{timeMs:number;kind:string}[]=[];
  // Rank by active wall time, excluding help and background pauses. Automatic Rush is free.
  let runningSince:number|null=null, activeMs=0, usedBoost=false;
  function syncWatch(now:number) {
    if(runningSince!==null)activeMs+=now-runningSince;
    runningSince=sim.state.started && sim.state.status==='playing' && !blurred && !modal ? now : null;
  }
  function preferences(){
    const data=save.get();
    audio.mute(blurred || modal || !data.soundEnabled);
    haptics.setEnabled(!blurred && !modal && data.hapticsEnabled);
    sim.state.speed=data.doubleSpeed?2:1;
    if(sim.state.started && data.doubleSpeed)usedBoost=true;
    pressed('vibration',data.hapticsEnabled);
    pressed('sound',data.soundEnabled);
    pressed('speed',data.doubleSpeed);
    el('speed').textContent=sim.state.speed+'×';
  }
  function focus(out:boolean) {
    blurred=out;
    syncWatch(performance.now());
    last=performance.now();
    preferences();
  }
  window.addEventListener('blur',()=>focus(true));
  window.addEventListener('focus',()=>focus(document.hidden));
  document.addEventListener('visibilitychange',()=>focus(document.hidden || !document.hasFocus()));
  window.addEventListener('pagehide',()=>focus(true));
  window.addEventListener('pageshow',()=>focus(document.hidden || !document.hasFocus()));
  window.addEventListener('resize',()=>renderer.resize());

  function rules(open:boolean) {
    modal=open;
    syncWatch(performance.now());
    show('overlay',modal || sim.state.status!=='playing');
    show('jam',!modal && sim.state.status==='jammed');
    show('win',!modal && sim.state.status==='won');
    show('rules',modal);
    el('app').querySelector('header')!.inert=modal || sim.state.status!=='playing';
    el('skip').inert=modal;
    preferences();
    last=performance.now();
  }
  function finishTutorial(){
    if(!renderer.tutorial)return;
    renderer.tutorial=false;
    show('skip',false);
    if(sim.state.level===1)save.patch({tutorialCompleted:true});
    if(sim.state.level===2)save.patch({sideTipSeen:true});
  }
  function updateProgress(){
    const s=sim.state;
    el('level').textContent='Level '+s.level;
    el('served').textContent=s.served+' / '+s.total;
    el('fill').style.width=(s.served/s.total*100)+'%';
  }
  function onEvent(e:Parameters<GameSimulation['onEvent']>[0]){
    const s=sim.state, now=Math.round(performance.now());
    events.push({timeMs:now,kind:e.kind});
    if(events.length>2048)events.splice(0,256);
    renderer.handle(e);
    switch(e.kind){
      case 'tap':
        firstInput??=now;
        if(s.speed===2)usedBoost=true;
        syncWatch(performance.now());
        audio.tap();haptics.trigger('tap');break;
      case 'blocked':case 'full':
        if(e.kind==='blocked')blocked++;else full++;
        audio.blocked();haptics.trigger('fail');break;
      case 'pour':
        audio.pour();haptics.trigger('charge');break;
      case 'hit':
        audio.hit(e.order!.filled,s.combo);
        if(e.order!.filled===1)haptics.trigger('hit');break;
      case 'snap':
        firstSnap??=now;
        audio.snap(s.combo);haptics.trigger('combo');
        if(s.served>=(s.level===2?1:3))finishTutorial();
        updateProgress();break;
      case 'rush':audio.cheer(false);break;
      case 'send':audio.send();break;
      case 'jammed':
        syncWatch(performance.now());
        drawTip(s);
        audio.blocked();haptics.trigger('fail');
        rules(false);
        break;
      case 'win':{
        finishTutorial();
        const data=save.get();
        syncWatch(performance.now());
        const centis=Math.max(1,Math.round(activeMs/10));
        const times=data.bestTimes.split(',').slice(0,60);
        const slot=(s.level-1)*2+Number(usedBoost);
        const previous=Number(times[slot]);
        const best=Number.isSafeInteger(previous) && previous>0 ? Math.min(previous,centis) : centis;
        times[slot]=String(best);
        drawCard(s,centis,best,usedBoost,centis===best && previous!==best);
        save.patch({bestTimes:times.join(','),highestUnlockedLevel:Math.max(data.highestUnlockedLevel,levelNumber(s.level+1)),
          bestScore:Math.max(data.bestScore,s.score),currentLevel:levelNumber(s.level+1)});
        audio.cheer(true);haptics.trigger('win');
        el('next').textContent=s.level===30?'Play from level 1':'Next level   ›';
        rules(false);
        break;
      }
    }
  }

  function reset(level:number,forceTutorial=false){
    const t=performance.now();
    const data=save.get();
    runningSince=null;activeMs=0;usedBoost=false;
    sim=new GameSimulation(level);
    sim.onEvent=onEvent;
    const s=sim.state;
    const tutorial=forceTutorial || (s.level===1 && !data.tutorialCompleted) || (s.level===2 && !data.sideTipSeen);
    el('app').className=['','matcha','night'][s.chapter];
    show('skip',tutorial);
    firstInput=firstSnap=null;
    events.length=0;
    frames.length=0;
    rules(false);updateProgress();
    renderer.reset(s,tutorial);
    lastRestartMs=performance.now()-t;
    restarts++;
  }
  function loadLevel(level:number){
    save.patch({currentLevel:levelNumber(level)});
    reset(level);
  }
  reset(sim.state.level);
  illustrations();
  function listen(id:string,fn:()=>void){
    el(id).addEventListener('click',()=>{
      if(blurred)return;
      audio.unlock();
      fn();
    });
  }
  listen('sound',()=>{save.patch({soundEnabled:!save.get().soundEnabled});preferences();audio.tap();});
  listen('vibration',()=>{save.patch({hapticsEnabled:!save.get().hapticsEnabled});preferences();haptics.trigger('tap');});
  listen('speed',()=>{save.patch({doubleSpeed:!save.get().doubleSpeed});preferences();audio.tap();});
  listen('restart',()=>loadLevel(sim.state.level));
  listen('skip',finishTutorial);
  listen('help',()=>rules(true));
  for(const id of ['close','resume'])listen(id,()=>rules(false));
  listen('tutorial',()=>reset(sim.state.level,true));
  listen('next',()=>loadLevel(sim.state.level%30+1));
  listen('retry',()=>loadLevel(sim.state.level));
  listen('replay',()=>loadLevel(sim.state.level));
  listen('download',()=>{
    const link=document.createElement('a');
    link.download='Boba-Express-Level-'+sim.state.level+'.png';
    link.href=(el('postcard') as HTMLCanvasElement).toDataURL('image/png');
    link.click();
  });
  window.addEventListener('keydown',ev=>{if(ev.key==='Escape' && modal)rules(false);});
  function pick(e:PointerEvent){
    const r=canvas.getBoundingClientRect();
    return renderer.targets(true).find(t=>
      Math.abs(e.clientX-r.left-t.x)<t.width/2 && Math.abs(e.clientY-r.top-t.y)<t.height/2);
  }
  // An embedded game's first pointerdown can precede the browser's focus event.
  canvas.tabIndex=-1;
  canvas.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary || ev.button!==0 || modal || sim.state.status!=='playing')return;
    if(blurred && ev.isTrusted && !document.hidden && !document.hasFocus()){
      canvas.focus({preventScroll:true});
      if(document.hasFocus())focus(false);
    }
    if(blurred)return;
    audio.unlock();
    const t=pick(ev);
    if(t)sim.applyAction(t.id);
    else misses++;
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    const t=pick(e);
    renderer.hover=t?.id??-1;
    canvas.style.cursor=t?.open?'pointer':'default';
  });
  canvas.addEventListener('pointercancel',()=>{cancels++;});
  canvas.addEventListener('pointerleave',()=>{renderer.hover=-1;});
  attachDebugBridge({
    version:'2.0',getState:()=>structuredClone({...sim.state,paused:modal||blurred,
      tutorial:renderer.tutorial,muted:audio.muted,elapsedSec:sim.state.elapsed/HZ}),
    getInteractiveTargets:()=>modal||blurred?[]:renderer.targets(),
    getAudioLog:()=>audio.getLog(),getHapticsLog:()=>haptics.getLog(),
    getTelemetry(){
      const sorted=[...frames].sort((a,b)=>a-b);
      const quantile=(q:number)=>+(sorted[Math.floor(sorted.length*q)]??0).toFixed(2);
      return {timeToInteractiveMs,timeToFirstInputMs:firstInput,timeToFirstDopamineHitMs:firstSnap,
        firstRewardSec:firstSnap===null?null:firstSnap/1000,p50FrameMs:quantile(.5),p95FrameMs:quantile(.95),
        misses,blocked,full,cancels,restarts:restarts-1,lastRestartMs,events:events.slice(),muted:audio.muted};
    },
    loadLevel,resetLevel:()=>loadLevel(sim.state.level),
    save:{
      get:()=>save.get(),meta:()=>save.meta(),flush:()=>save.flush(),jumpToLevel:loadLevel,
      reset(){save.reset();reset(save.get().currentLevel);},
      patch(changes){
        if(!save.patch(changes))return;
        if('currentLevel' in changes)reset(save.get().currentLevel);
        else preferences();
      }
    }
  });
  timeToInteractiveMs=Math.round(performance.now());
  function frame(now:number){
    const raw=Math.max(0,now-last);
    const dt=Math.min(raw/1000,.05);
    last=now;
    if(blurred && !document.hidden && !sim.state.started && !modal)renderer.render(dt);
    if(!blurred && !modal && sim.state.status==='playing'){
      frames.push(raw);if(frames.length>3600)frames.shift();
      sim.tick(dt);
      renderer.render(dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
void start();
