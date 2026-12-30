import './style.css';
import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { create, place, suggest, Timeline, flight, spacing, top } from './core/simulation';
import type { Step, Stack } from './core/types';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer, type View } from './render/canvasRenderer';
import { $, setIcons, rules, chapters, victory } from './render/panels';

const defaults={currentLevel:1,highestUnlockedLevel:1,completed:0,bestScore:0,bestChain:0,
  soundEnabled:true,hapticsEnabled:true,tutorialCompleted:false,fast:false};
export type Progress=typeof defaults;
const bound=(n:number)=>Number.isFinite(n)?Math.max(1,Math.min(30,Math.trunc(n))):1;
const save=new SaveManager<Progress>({
  gameId:'026-hexa-cascade',schemaVersion:1,defaults,
  normalize(p){
    p.currentLevel=bound(p.currentLevel);
    p.highestUnlockedLevel=Math.max(p.currentLevel,bound(p.highestUnlockedLevel));
    p.bestScore=Math.max(0,Math.floor(p.bestScore));
    return p;
  }
});

async function start(){
  await save.init();
  const canvas=$<HTMLCanvasElement>('#game-canvas'),renderer=new CanvasRenderer(canvas);
  const modal=$<HTMLDialogElement>('#modal'),panel=$('section');
  const audio=new ProceduralAudio(),haptics=new HapticsController();
  const frames:number[]=[];
  let firstMoveStarted=false;
  let firstInput=0,firstHit=0,firstReward=0,rollbacks=0,misdrops=0;
  let inactive=document.hidden||!document.hasFocus();
  let s=create(save.get().currentLevel);
  let v:View;
  let activePointer=-1,origin={x:0,y:0}, source=-1;
  let score=0,flips=0,played=0,finishWait=0,won=false,fast=false;
  let lastTime=performance.now();
  let lastDragSound=0;
  const copy=(b:Stack[])=>b.map(a=>a.slice());
  setIcons();
  function preferences() {
    const p=save.get();
    fast=p.fast;
    $('#speed').textContent=fast?'2×':'1×';
    $('#speed').classList.toggle('fast',fast);
    $('#sound').setAttribute('aria-pressed',String(p.soundEnabled));
    $('#buzz').setAttribute('aria-pressed',String(p.hapticsEnabled));
    audio.setMute(!p.soundEnabled,inactive||modal.open);
    haptics.setEnabled(p.hapticsEnabled&&!inactive&&!modal.open);
  }
  function hud(){
    $('#score').textContent=s.zen?score+' popped':score+' / '+s.goal;
    $('#bar').style.width=(s.zen?score%100:Math.min(100,score/s.goal*100))+'%';
    $('#levelText').textContent=s.zen?'Zen ∞':'Level '+s.level;
  }
  function coach(){
    $('#coach').hidden=!v.tutorial;
    $('#coach span').textContent=score?'Clear '+s.goal+' chips to win!':v.track.current?'Match tops. 10 or more pop!':'Drag to the glowing hex';
  }
  function cancel(){
    v.selected=-1;v.hover=-1;v.drag=undefined;
    activePointer=-1;source=-1;
    canvas.style.cursor='default';
  }
  function close(){
    modal.close();preferences();lastTime=performance.now();
  }
  function reset(level=s.level,zen=s.zen,tutorial=false){
    if (!zen) save.patch({currentLevel:level});
    s=create(level,zen);
    v={piles:copy(s.board),selected:-1,hover:-1,track:new Timeline([]),chain:0,idle:0,
      tutorial:tutorial||level===1&&!zen&&!save.get().tutorialCompleted};
    score=flips=finishWait=played=0;won=false;firstMoveStarted=false;
    cancel();close();hud();coach();renderer.reset();renderer.resize(level);renderer.render(s,v,0);
  }
  reset();
  function open(content:string,win=false){
    cancel();
    modal.classList.toggle('win',win);
    $('#close').hidden=win;
    panel.innerHTML=content;
    modal.showModal();
    modal.scrollTop=0;
    if(!win) preferences();
  }
  function win(){
    const replaying=won;
    won=true;
    save.patch({highestUnlockedLevel:Math.max(save.get().highestUnlockedLevel,bound(s.level+1)),
      completed:Math.max(s.level,save.get().completed),bestScore:Math.max(save.get().bestScore,s.score),
      bestChain:Math.max(save.get().bestChain,s.bestChain),tutorialCompleted:true});
    if(!replaying) {audio.play('win',s.bestChain);haptics.trigger('win');}
    open('<canvas id="card" width="840" height="684" aria-label="Victory card"></canvas><button id="next" class="action">'+
      (s.level===30?'Play Zen mode':'Next level')+'</button><div><button id="again" class="secondary">Replay</button>'+
      '<button id="download" class="secondary">Save PNG</button><button id="all" class="secondary">Levels</button></div>',true);
    victory(s,save.get().bestChain);
  }
  function levels(){
    open(chapters(s,save.get().highestUnlockedLevel,save.get().completed));
  }
  document.addEventListener('pointerdown',()=>audio.unlock(),true);
  document.addEventListener('click',ev=>{
    const button=(ev.target as Element).closest('button');
    if(!button||button.disabled)return;
    const p=save.get();
    if(button.dataset.level){ reset(Number(button.dataset.level),false);return; }
    switch(button.id){
      case 'sound': save.patch({soundEnabled:!p.soundEnabled});preferences();audio.play('tap');break;
      case 'buzz': save.patch({hapticsEnabled:!p.hapticsEnabled});preferences();haptics.trigger('tap');break;
      case 'speed': save.patch({fast:!fast});preferences();break;
      case 'level': case 'all': levels();break;
      case 'zen': reset(s.zen?p.currentLevel:30,!s.zen);break;
      case 'restart': case 'again': reset();break;
      case 'skip': v.tutorial=false;coach();save.patch({tutorialCompleted:true});break;
      case 'help': open(rules());break;
      case 'lesson': reset(1,false,true);break;
      case 'resume': case 'close': if(won)win();else close();break;
      case 'next': reset(bound(s.level+1),s.level===30);break;
      case 'download': {
        const link=document.createElement('a');
        link.download='Hexa-Cascade-Level-'+s.level+'.png';
        link.href=$<HTMLCanvasElement>('#card').toDataURL('image/png');link.click();break;
      }
    }
  });
  modal.addEventListener('cancel',ev=>{ev.preventDefault();if(!won)close();else if(!modal.classList.contains('win'))win();});
  function auto(suspended:boolean){
    inactive=suspended;
    if(inactive) cancel();
    preferences();lastTime=performance.now();
  }
  document.addEventListener('visibilitychange',()=>auto(document.hidden||!document.hasFocus()));
  window.addEventListener('pagehide',()=>auto(true));
  window.addEventListener('pageshow',()=>auto(document.hidden||!document.hasFocus()));
  window.addEventListener('blur',()=>auto(true));
  window.addEventListener('focus',()=>auto(document.hidden));
  window.addEventListener('resize',()=>{cancel();renderer.resize(s.level);renderer.render(s,v,0);});

  function beginStep(){
    const step=v.track.current;
    played=0;
    if(!step){
      v.piles=copy(s.board);v.idle=0;
      if(s.status==='won') finishWait=.58;
      if(v.tutorial && s.moves>=2 && score) {
        v.tutorial=false;save.patch({tutorialCompleted:true});
      }
      coach();return;
    }
    if (step.kind==='drop') {
      v.piles[step.at]=step.stack.slice();
      audio.play('place');haptics.trigger('charge');
      renderer.burst(step.at,top(step.stack));
    }
    if(step.kind==='clear'){
      v.piles[step.at].length-=step.count;
      score+=step.count;v.chain++;
      renderer.burst(step.at,step.color,step.count,v.chain);
      audio.play('clear',v.chain);haptics.trigger(v.chain===1?'hit':'combo');
      firstHit ||= performance.now();hud();coach();
    }
    if(step.kind==='deal'){
      step.board.forEach((a,i)=>{if(a.length&&!v.piles[i].length)renderer.burst(i,top(a));});
      v.piles=copy(step.board);
    }
  }
  function impacts(step:Step,elapsed:number){
    if(step.kind!=='fly')return;
    while(played<step.count && elapsed+1e-9>=flight+played*spacing) {
      audio.play('flip',flips++);
      if(!played) {renderer.burst(step.at,step.color);haptics.trigger('hit');}
      firstReward ||= performance.now();
      played++;
    }
  }
  function drop(slot:number,at:number){
    const steps=place(s,slot,at);
    if(!steps.length) return;
    flips=0;v.chain=0;v.track=new Timeline(steps);
    beginStep();coach();
  }
  function busy(){return !!v.track.current||s.status==='won'||modal.open||inactive;}
  canvas.onpointerdown=e=>{
    if(busy()||activePointer>=0||!e.isPrimary||e.button!==0)return;
    const x=e.clientX,y=e.clientY;
    source=renderer.pick(x,y);
    if(source<0&&v.selected<0)return;
    firstInput ||= performance.now();firstMoveStarted=true;
    activePointer=e.pointerId;canvas.setPointerCapture(activePointer);
    origin={x,y};
    if(source>=0) {
      audio.play('tap');haptics.trigger('tap');
      v.selected=source;canvas.style.cursor='grabbing';
    }
  };
  canvas.onpointermove=e=>{
    const x=e.clientX,y=e.clientY;
    if(activePointer<0) {
      canvas.style.cursor=!busy()&&(renderer.pick(x,y)>=0||v.selected>=0&&renderer.near(x,y,s)>=0)?'grab':'default';return;
    }
    if(e.pointerId!==activePointer||busy())return;
    if(Math.hypot(x-origin.x,y-origin.y)>5||v.drag){
      v.drag={x,y};
      const next=renderer.near(x,y,s);
      if(next!==v.hover&&next>=0 && performance.now()-lastDragSound>130) {
        lastDragSound=performance.now();audio.play('snap');
      }
      v.hover=next;
    }
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==activePointer)return;
    const x=e.clientX,y=e.clientY,slot=v.selected;
    activePointer=-1;
    if(source>=0&&!v.drag&&renderer.pick(x,y)===source){source=-1;return;}
    const at=renderer.near(x,y,s);
    cancel();
    if(busy())return;
    if(at>=0)drop(slot,at);
    else {misdrops++;rollbacks++;haptics.trigger('fail');audio.play('fail');}
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(e.pointerId===activePointer){rollbacks++;cancel();}
  };
  const timeToInteractiveMs=performance.now();
  attachDebugBridge({
    version:'2.0',
    getState:()=>({...s,board:copy(v.piles),score,status:won?'won':'playing',busy:busy(),paused:modal.open||inactive,
      selected:v.selected,hover:v.hover,step:v.track.current?.kind,chain:v.chain,fast,tutorial:v.tutorial,
      cells:renderer.cells,slots:renderer.slots,hint:suggest(s,v.selected)}),
    getInteractiveTargets:()=>busy()?[]:renderer.targets(s,v.selected),
    getAudioLog:()=>audio.log.slice(),getHapticsLog:()=>haptics.getLog(),
    getTelemetry:()=>{
      const values=frames.slice().sort((a,b)=>a-b);
      return {timeToInteractiveMs,timeToFirstInputMs:firstInput||null,timeToFirstDopamineHitMs:firstHit||null,
        firstRewardSec:firstReward/1000||null,p50FrameMs:values[Math.floor(values.length*.5)],
        p95FrameMs:values[Math.floor(values.length*.95)],rollbacks,misdrops,muted:audio.silent,haptics:haptics.isEnabled()};
    },
    resetLevel:()=>reset(),loadLevel:n=>reset(bound(n),false),
    save:{
      get:()=>save.get(),meta:()=>save.meta(),flush:()=>save.flush(),jumpToLevel:n=>reset(bound(n),false),
      patch(changes){
        if(save.patch(changes)){
          if(changes.currentLevel!==undefined)reset(save.get().currentLevel,false);
          else preferences();
        }
      },
      reset(){save.reset();reset(1,false);}
    }
  });

  function loop(now:number) {
    const real=Math.max(0,(now-lastTime)/1000);
    const dt=Math.min(real,0.05);
    lastTime=now;
    if(!inactive&&!modal.open){
      if(real>0){frames.push(real*1000);if(frames.length>1800)frames.shift();}
      if(firstMoveStarted)s.elapsedSec+=real;
      v.idle+=dt;
      if(finishWait>0){
        finishWait-=dt;
        if(finishWait<=0)win();
      }
      if(v.track.current){
        v.track.advance(dt*(fast?2:1),step=>{
          impacts(step,Infinity);
          if(step.kind==='fly') v.piles[step.at].push(...v.piles[step.from].splice(-step.count));
          beginStep();
        });
        if(v.track.current)impacts(v.track.current,v.track.elapsed);
      }
      renderer.render(s,v,dt);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
void start();
