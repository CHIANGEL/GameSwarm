import './style.css';
import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { create, queueCount, suggest, flight, spacing, top, field } from './core/simulation';
import { Cascade } from './core/cascade';
import { plan, review, type Move } from './core/planner';
import type { Step, Stack } from './core/types';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer, type View } from './render/canvasRenderer';
import { $, setIcons, rules, chapters, victory, recap } from './render/panels';

const defaults={currentLevel:1,highestUnlockedLevel:1,completed:0,bestScore:0,bestChain:0,
  soundEnabled:true,hapticsEnabled:true,tutorialCompleted:false,tutorialVersion:0,fast:false};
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
  let firstPopCount=0,firstDrop=0,firstFourClears=0,fourthFlip=0,firstInput=0,firstHit=0,firstReward=0,rollbacks=0,misdrops=0;
  let inactive=document.hidden||!document.hasFocus();
  let s=create(save.get().currentLevel);
  let v:View;
  let history:Move[]=[], suggestion:Move|undefined;
  let failed:ReturnType<typeof review>|undefined;
  let retry:typeof failed;
  function debugHint(){
    if(s.status!=='playing' || v.track.current)return;
    if(s.zen || s.level===1 || v.selected>=0)return suggest(s,v.selected);
    if(!suggestion){
      const {slot,at}=plan(s)[0];
      suggestion={slot,at};
    }
    return suggestion;
  }
  let upgrade=false, replayFrom=0;
  let finaleStart=0,finaleMs=0;
  let activePointer=-1,origin={x:0,y:0}, source=-1;
  let flips=0,played=0,finishWait=0,won=false,fast=false;
  let lastTime=performance.now();
  let lastDragSound=-Infinity;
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
    const left=queueCount(s);
    $('#score').textContent=s.zen?'Zen ∞':left+(left===1?' stack left':' stacks left');
    $('#stock').textContent=v.score+' popped';
    $('#bar').style.width=(s.zen?v.score%100:100*s.moves/s.initialStacks)+'%';
    $('#levelText').textContent=s.zen?'Zen ∞':'Level '+s.level;
  }
  function finishGuide(){
    upgrade=v.tutorial=false;
    v.guideMove=undefined;
    save.patch({tutorialVersion:3,tutorialCompleted:true});
  }
  function coach(){
    const wave=!s.zen && s.level>1, gaps=v.available().length;
    const box=$('#coach'),label=$('#coach span');
    const done=!s.zen && s.status==='won';
    box.hidden=!done && !v.tutorial && (!wave || s.status!=='playing' || !gaps);
    $('#skip').hidden=!v.tutorial || done;
    box.className=done || !v.tutorial ? 'space':'';
    if(done){
      label.textContent=v.score===s.goal?'BOARD CLEARED!':v.track.current?.kind==='finale'?'Rainbow bonus  +'+(v.bonus+25):'Last stack!';
    }else if(upgrade){
      label.textContent='4 lanes · Align stack center';
    }else if(v.tutorial){
      label.textContent=v.track.current?'10+ matching tiles pop together!':v.score?'Drag the next stack':'Drag stack onto the ring';
    }else if(wave){
      box.classList.toggle('last',gaps===1);
      label.textContent=gaps===1?'Last gap · Make room!':v.track.current?'Keep placing!':gaps+' gaps · Bridge matching tops';
    }
  }
  function cancel(){
    v.selected=-1;v.hover=-1;v.drag=undefined;
    activePointer=-1;source=-1;
    canvas.style.cursor='default';
  }
  function close(){
    modal.close();preferences();lastTime=performance.now();
  }
  function reset(level=s.level,zen=s.zen,tutorial=false,advice?:typeof failed){
    haptics.cancelPending();
    const resize=!v || s.level!==level || s.zen!==zen;
    const progress=save.get();
    if(tutorial)replayFrom=progress.currentLevel;
    else if(level!==1 || zen)replayFrom=0;
    if (!zen && !replayFrom && progress.currentLevel!==level) save.patch({currentLevel:level});
    upgrade=!zen && !tutorial && progress.tutorialVersion<3 &&
      (progress.tutorialCompleted || progress.completed>0 || progress.highestUnlockedLevel>1);
    finaleStart=finaleMs=0;
    s=create(level,zen);
    v=Object.assign(new Cascade(s),{selected:-1,hover:-1,idle:0,dragTime:0,touch:matchMedia('(pointer: coarse)').matches,
      tutorial:upgrade||tutorial||level===1&&!zen&&!progress.tutorialCompleted});
    if(upgrade){
      const {slot,at}=plan(s)[0];
      v.guideMove={slot,at};
    }
    failed=suggestion=undefined;
    retry=advice;
    history=[];
    if(retry?.fork===0)v.reminder=retry.route[0];
    flips=finishWait=played=0;won=false;firstMoveStarted=false;
    cancel();close();hud();coach();renderer.reset();if(resize)renderer.resize(level,zen);renderer.render(s,v,0);
  }
  reset();
  function open(content:string,result=false){
    cancel();
    modal.classList.toggle('win',result);
    $('#close').hidden=result;
    panel.innerHTML=content;
    modal.showModal();
    modal.scrollTop=0;
    if(!result) preferences();
  }
  function win(){
    const replaying=won;
    won=true;
    s.bestChain=Math.max(s.bestChain,v.bestChain);
    save.patch({highestUnlockedLevel:Math.max(save.get().highestUnlockedLevel,bound(s.level+1)),
      completed:Math.max(s.level,save.get().completed),bestScore:Math.max(save.get().bestScore,s.score),
      bestChain:Math.max(save.get().bestChain,s.bestChain),tutorialCompleted:true,tutorialVersion:3});
    if(!replaying) {audio.play('win',s.bestChain);haptics.trigger('win');}
    open('<h1 id="heading" class="sr-only">BOARD CLEARED!</h1><canvas id="card" width="840" height="684" aria-label="BOARD CLEARED! Victory card"></canvas><button id="next" class="action">'+
      (replayFrom>1?'Back to Level '+replayFrom:s.level===30?'Play Zen mode':'Next level')+'</button><div><button id="again" class="secondary">Replay</button>'+
      '<button id="download" class="secondary">Save PNG</button><button id="all" class="secondary">Levels</button></div>',true);
    victory(s);
  }
  function resume(){
    if(won)win();
    else if(failed)open(recap(failed),true);
    else close();
  }
  function levels(){
    open(chapters(s,save.get().highestUnlockedLevel,save.get().completed));
  }
  // In an iframe pointerdown can precede focus. Touch drags may never send
  // the compatibility click that would normally focus the frame.
  document.addEventListener('pointerdown',e=>{
    if(!e.isTrusted || !e.isPrimary || document.hidden)return;
    if(inactive){
      const button=(e.target as Element).closest('button');
      const target=button??(modal.open?modal:canvas);
      target.focus({preventScroll:true});
      if(inactive && document.hasFocus())auto(false);
    }
    if(!inactive)audio.unlock();
  },true);
  // Chromium may suppress the compatibility click immediately after a drag.
  // Handle a single stationary thumb release and cancel its synthetic click.
  for(const button of document.querySelectorAll<HTMLButtonElement>('header button')){
    let press:Touch|undefined;
    button.addEventListener('touchstart',e=>{
      press=e.touches.length===1?e.touches[0]:undefined;
    },{passive:true});
    button.addEventListener('touchcancel',()=>{press=undefined;});
    button.addEventListener('touchend',e=>{
      if(!e.cancelable)return;
      e.preventDefault();
      const a=press,b=e.changedTouches[0];
      press=undefined;
      if(!a || !b || a.identifier!==b.identifier || e.touches.length)return;
      const inside=document.elementFromPoint(b.clientX,b.clientY);
      if(button.contains(inside) && Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)<14)button.click();
    },{passive:false});
  }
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
      case 'retry': reset(s.level,false,false,failed);break;
      case 'restart': case 'again': reset();break;
      case 'skip': finishGuide();coach();break;
      case 'help': open(rules());break;
      case 'lesson': reset(1,false,true);break;
      case 'resume': case 'close': resume();break;
      case 'next': reset(replayFrom>1?replayFrom:bound(s.level+1),s.level===30);break;
      case 'download': {
        const link=document.createElement('a');
        link.download='Hexa-Cascade-Level-'+s.level+'.png';
        link.href=$<HTMLCanvasElement>('#card').toDataURL('image/png');link.click();break;
      }
    }
  });
  modal.addEventListener('cancel',ev=>{ev.preventDefault();if(!modal.classList.contains('win'))resume();});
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
  window.addEventListener('resize',()=>{cancel();renderer.resize(s.level,s.zen);renderer.render(s,v,0);});

  function settled(){
    v.idle=0;
    if(v.drag)align(v.drag.x,v.drag.y,false);
    if(s.status==='won'){
      finishWait=.82;
      renderer.celebrate();
    }
    if(s.status==='lost'){
      failed=review(create(s.level),history);
      audio.play('fail');haptics.trigger('fail');
      open(recap(failed),true);
    }
    if(v.tutorial && s.moves>=2 && v.score) {
      finishGuide();
    }
    coach();
  }
  function beginStep(step:Step){
    played=0;
    if(step.kind==='clear'){
      renderer.burst(step.at,step.color,step.count,v.chain);
      audio.play('clear',v.chain);
      if(step.count>10){
        audio.play('mega',step.count);
        haptics.trigger('combo',[26,24,Math.min(45,step.count*2)]);
      }else haptics.trigger(v.chain===1?'hit':'combo');
      if(v.chain===4)firstFourClears ||= performance.now();
      firstHit ||= performance.now();
      firstPopCount ||= step.count;
      hud();
    }
    if(step.kind==='finale' && step.index===0)finaleStart=performance.now();
    if(step.kind==='deal'){
      for(const item of step.additions)renderer.burst(item.at,top(item.stack));
    }
    if(v.drag)align(v.drag.x,v.drag.y,false);
    coach();
  }
  function impacts(step:Step,elapsed:number){
    if(step.kind!=='fly')return;
    while(played<step.count && elapsed+1e-9>=flight+played*spacing) {
      audio.play('flip',flips++);
      if(!played) {
        renderer.burst(step.at,step.color);
        // A single flying chip lands on the same tick as its clear or loss.
        if(step.count>1 || (v.track.current?.kind!=='clear' && (v.track.current || s.status!=='lost')))
          haptics.trigger('hit');
      }
      firstReward ||= performance.now();
      if(flips===4)fourthFlip ||= performance.now();
      played++;
    }
  }
  function drop(slot:number,at:number){
    const active=!!v.track.current;
    if(!v.submit(slot,at))return;
    if(upgrade)finishGuide();
    renderer.advanceQueue(slot);
    if(s.tray[slot].length)audio.play('slide');
    if(!active)flips=played=0;
    audio.play('place');haptics.trigger('charge');
    renderer.burst(at,top(v.piles[at]));
    firstDrop ||= performance.now();
    suggestion=undefined;
    if(!s.zen){
      history.push({slot,at});
      const expected=retry?.route[s.moves-1];
      if(expected?.at!==at || expected.slot!==slot)retry=undefined;
      v.reminder=retry && s.moves>=retry.fork ? retry.route[s.moves] : undefined;
    }
    hud();coach();
  }
  function disabled(){return s.status!=='playing'||modal.open||inactive;}
  function busy(){return !!v.track.current||disabled();}
  function matches(){
    if(v.hover<0 || v.selected<0)return [];
    const c=top(s.tray[v.selected]);
    return field(s.level,s.zen).around[v.hover].filter(i=>top(s.board[i])===c);
  }
  // Pointer travel and release use the very same base center as drawing.
  // Only the second tap of a tap-to-place pair uses the unshifted position.
  function align(x:number,y:number,sound:boolean){
    const anchor=renderer.dragAnchor(x,y,v.touch);
    const next=renderer.near(anchor.x,anchor.y,v);
    if(sound && next!==v.hover && next>=0 && performance.now()-lastDragSound>=55){
      lastDragSound=performance.now();
      audio.play('tick');haptics.trigger('tick');
    }
    v.hover=next;
    return next;
  }
  canvas.onpointerdown=e=>{
    if(disabled()||activePointer>=0||!e.isPrimary||e.button!==0)return;
    const x=e.clientX,y=e.clientY;
    source=renderer.pick(x,y);
    if(source>=0&&!s.tray[source].length)return;
    v.touch=e.pointerType==='touch';v.dragTime=0;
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
      canvas.style.cursor=!disabled()&&(!!s.tray[renderer.pick(x,y)]?.length||v.selected>=0&&renderer.near(x,y,v)>=0)?'grab':'default';return;
    }
    if(e.pointerId!==activePointer||disabled())return;
    if(Math.hypot(x-origin.x,y-origin.y)>5||v.drag){
      v.drag={x,y};
      align(x,y,true);
    }
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==activePointer)return;
    const x=e.clientX,y=e.clientY,slot=v.selected;
    activePointer=-1;
    if(source>=0&&!v.drag&&renderer.pick(x,y)===source){source=-1;return;}
    const dragged=!!v.drag || source>=0;
    const at=dragged?align(x,y,true):renderer.near(x,y,v);
    cancel();
    if(disabled())return;
    if(at>=0)drop(slot,at);
    else {misdrops++;rollbacks++;haptics.trigger('fail');audio.play('fail');}
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(e.pointerId===activePointer){rollbacks++;cancel();}
  };
  const timeToInteractiveMs=performance.now();
  attachDebugBridge({
    version:'2.3',
    getState:()=>({...s,board:copy(v.piles),tray:copy(s.tray),deck:copy(s.queues.flatMap(q=>q.slice(1))),queues:s.queues.map(copy),
      queuesRemaining:queueCount(s),boardRemaining:v.piles.reduce((n,a)=>n+a.length,0),
      pops:v.pops.map(p=>({...p})),bonus:v.bonus,maxPop:v.maxPop,upgrade,finaleMs,
      dragOffset:{mouse:renderer.dragOffset(false),touch:renderer.dragOffset(true)},
      dragAnchor:v.drag?renderer.dragAnchor(v.drag.x,v.drag.y,v.touch):null,
      score:v.score,remainingTiles:s.zen?0:s.goal-v.score,bestChain:v.bestChain,
      animating:!!v.track.current,canPlace:!disabled()&&v.available().length>0,
      legalCells:disabled()?[]:v.available(),lockedCells:[...v.locked],matchCells:matches(),overlaps:v.overlapping,
      status:won?'won':failed?'lost':'playing',busy:busy(),paused:modal.open||inactive,
      selected:v.selected,hover:v.hover,step:v.track.current?.kind,chain:v.chain,fast,tutorial:v.tutorial,
      cells:renderer.cells,slots:renderer.slots,hint:v.guideMove??debugHint(),spaces:v.available().length,reviewMove:failed?failed.fork+1:undefined}),
    getInteractiveTargets:()=>disabled()?[]:renderer.targets(s,v),
    getAudioLog:()=>audio.log.slice(),getHapticsLog:()=>haptics.getLog(),
    getTelemetry:()=>{
      const values=frames.slice().sort((a,b)=>a-b);
      return {timeToInteractiveMs,firstPopCount,timeToFourthFlipMs:fourthFlip||null,
        firstDropMs:firstDrop||null,firstFourClearsMs:firstFourClears||null,timeToFirstInputMs:firstInput||null,timeToFirstDopamineHitMs:firstHit||null,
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
      if(firstMoveStarted && !finishWait)s.elapsedSec+=real;
      v.idle+=dt;
      if(finishWait>0){
        finishWait-=dt;
        if(finishWait<=0)win();
      }
      if(v.track.current){
        // The sweep is timed in active real seconds even at 2× or under load.
        // Blur, help and background tabs reset the frame clock on resume.
        const advance=v.track.current.kind==='finale'?Math.min(real,.25):dt*(fast?2:1);
        v.advance(advance,step=>{
          impacts(step,Infinity);
          if(step.kind==='finale'){
            renderer.finaleBurst(step.at,step.color,step.count,step.index);
            audio.play('finale',step.index);haptics.trigger('combo');
            if(step.index===step.total-1)finaleMs=Math.round(performance.now()-finaleStart);
            hud();
          }
        },beginStep);
        if(v.track.current)impacts(v.track.current,v.track.elapsed);
        else settled();
      }
      renderer.render(s,v,dt);
    }else if(inactive && !document.hidden && !modal.open && !s.moves && v.tutorial){
      // A visible embed can demonstrate the first move while its host owns
      // focus. No simulation, game timer, audio or vibration runs here.
      renderer.render(s,v,dt);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
void start();
