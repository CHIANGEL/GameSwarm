// Exercise the shipped UI with real Chromium input. No fake clock or state injection.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const bundle=resolve('dist/assets',readdirSync('dist/assets').find(f=>f.endsWith('.js')));
const hash=data=>createHash('sha256').update(data).digest('hex');
const report={jsSha256:hash(readFileSync(bundle)),views:[],errors:[]};
const browser=await chromium.launch({args:['--no-sandbox']});
const position=({board,tray,deck,score,remainingTiles,moves})=>({board,tray,deck,score,remainingTiles,moves});

// Capture the phase *before* the game's pointerup handler. A sample taken after
// Playwright returns could already be in the next transfer, especially on touch.
function observe(){
  const read=()=>window.__GAME_DEBUG__.getState();
  const initial=read();
  const total=initial.goal;
  const supply=g=>[...g.tray,...g.deck].filter(a=>a.length).length;
  const stacks=supply(initial);
  const probe={frames:0,animationFrames:0,phases:{},errors:[],last:null};
  const check=g=>{
    const colors=[0,0,0,0,0];
    for(const pile of [...g.board,...g.tray,...g.deck])for(const chip of pile)colors[chip]++;
    const count=colors.reduce((a,b)=>a+b,0);
    const badCell=g.legalCells.some(i=>g.board[i].length || g.lockedCells.includes(i));
    if(badCell || colors.some(n=>n%10) || count!==g.remainingTiles || count+g.score!==total ||
       g.moves+supply(g)!==stacks || g.status==='won' && count!==0){
      if(probe.errors.length<4)probe.errors.push({count,colors,total,badCell,stacks,g});
    }
  };
  const frame=()=>{
    const g=read();
    check(g);
    probe.frames++;
    if(g.animating){
      probe.animationFrames++;
      probe.phases[g.step]=(probe.phases[g.step]||0)+1;
    }
    requestAnimationFrame(frame);
  };
  frame();
  document.addEventListener('pointerup',e=>{
    if(e.target.id!=='game-canvas')return;
    const g=read();
    check(g);
    probe.last={timeMs:performance.now(),trusted:e.isTrusted,type:e.pointerType,step:g.step,
      animating:g.animating,moves:g.moves,selected:g.selected,hover:g.hover,
      legal:g.legalCells,locked:g.lockedCells};
  },true);
  return probe;
}

async function run(mobile){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:720};
  const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
  const result={viewport,input:mobile?'touch':'mouse',attempts:[]};
  p.on('pageerror',e=>report.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  const base='http://127.0.0.1/concurrent/';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(base));
    return route.fulfill({path:resolve('dist',url.slice(base.length)||'index.html')});
  });
  await p.goto(base);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  const button=id=>mobile?p.tap(id):p.click(id);
  if(await p.isVisible('#skip'))await button('#skip');
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:point?[{...point,id:1,radiusX:8,radiusY:8}]:[]
  });
  const move=point=>mobile?touch('touchMove',point):p.mouse.move(point.x,point.y);
  const down=async point=>{
    if(mobile)await touch('touchStart',point);
    else {await move(point);await p.mouse.down();}
  };
  const up=()=>mobile?touch('touchEnd'):p.mouse.up();
  const tap=async point=>{await down(point);await up();};
  const read=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  const start=await read();
  const {slots,cells}=start;
  assert.equal(start.level,1);
  assert(start.legalCells.includes(9) && start.canPlace);
  const probe=await p.evaluateHandle(observe);
  const release=async()=>{
    const e=await probe.evaluate(o=>o.last);
    assert(e.trusted && e.type===result.input);
    return e;
  };
  const settle=async()=>{
    await p.waitForFunction(()=>{
      const g=window.__GAME_DEBUG__.getState();
      return !g.busy || g.status!=='playing';
    });
    return read();
  };
  const restart=async()=>{
    await button('#restart');
    await p.waitForTimeout(220);
    const g=await read();
    assert(!g.busy && !g.animating && g.selected<0 && g.hover<0,JSON.stringify(g));
    assert.deepEqual(position(g),position(start));
  };
  const enter=async(slot,at)=>{
    await down(slots[slot]);
    await move(cells[at]);
  };
  const ticks=()=>p.evaluate(()=>{
    const d=window.__GAME_DEBUG__;
    return {sound:d.getAudioLog().filter(a=>a.sound==='tick'),buzz:d.getHapticsLog().filter(h=>h.kind==='tick')};
  });

  // A stationary pointer and a small movement within one socket must stay quiet.
  await down(slots[1]);
  await p.waitForTimeout(145);
  await move(cells[9]);
  await p.waitForTimeout(145);
  const snap=await read();
  assert.equal(snap.hover,9);
  assert(snap.matchCells.length>=2);
  for(const i of snap.matchCells)assert.equal(start.board[i].at(-1),start.tray[1].at(-1));
  await move({x:cells[9].x+3,y:cells[9].y});
  const first=await ticks();
  assert.equal(first.sound.length,1);
  assert.equal(first.buzz.length,1);
  const other=start.legalCells.includes(13)?13:start.legalCells.find(i=>i!==9);
  await move(cells[other]);
  assert.equal((await read()).hover,other);
  const second=await ticks();
  assert.equal(second.sound.length,2);
  assert.equal(second.buzz.length,2);
  // Oscillate across the boundary between two neighbouring sockets.
  const between=t=>({x:cells[9].x*t+cells[other].x*(1-t),y:cells[9].y*t+cells[other].y*(1-t)});
  for(let i=0;i<8;i++)await move(between(i%2?.27:.73));
  const rapid=await ticks();
  for(const log of [rapid.sound,rapid.buzz]){
    for(let i=1;i<log.length;i++)assert(log[i].timeMs-log[i-1].timeMs>=50);
  }
  assert(rapid.sound.every(a=>a.gain>0 && a.gain<=.85));
  assert(rapid.buzz.every(h=>h.pattern.length===1 && h.pattern[0]>=8 && h.pattern[0]<=12));
  await move({x:2,y:viewport.height-3});
  assert.equal((await read()).hover,-1);
  await up();
  assert.deepEqual(await ticks(),rapid);
  assert.deepEqual(position(await read()),position(start));
  result.preview={matches:snap.matchCells,sound:rapid.sound,buzz:rapid.buzz,cancelled:true};

  const open=async()=>{
    await enter(1,9);await up();
    assert.equal((await read()).moves,1);
  };
  // Reject the busy destination without consuming a stack. Interrupt this exact
  // chain with the HUD restart button and check that its old events cannot leak.
  await open();
  await enter(0,9);
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().step==='fly');
  await up();
  const blocked=await release();
  assert(blocked.animating && blocked.locked.includes(9) && !blocked.legal.includes(9));
  const afterBlock=await read();
  assert.equal(afterBlock.moves,1);
  assert.deepEqual(afterBlock.tray[0],start.tray[0]);
  result.blocked=blocked;

  // Log every haptic kind while rapidly scrubbing across empty cells in a
  // live chain. A chip impact inside the global guard can suppress a tick.
  const since=await p.evaluate(()=>performance.now());
  await down(slots[0]);
  for(let i=0;i<18;i++){
    await move(cells[i%2?0:2]);
    await p.waitForTimeout(62);
  }
  await move({x:1,y:viewport.height-2});
  await up();
  const {sounds,pulses}=await p.evaluate(start=>{
    const d=window.__GAME_DEBUG__;
    return {sounds:d.getAudioLog().filter(a=>a.sound==='tick'&&a.timeMs>=start).map(a=>a.timeMs),
      pulses:d.getHapticsLog().map(({kind,timeMs})=>({kind,timeMs}))};
  },since);
  const gaps=pulses.slice(1).map((a,i)=>a.timeMs-pulses[i].timeMs);
  assert(Math.min(...gaps)>=50);
  const limited=[];
  for(const time of sounds){
    if(pulses.some(h=>h.kind==='tick' && Math.abs(h.timeMs-time)<=5))continue;
    const prior=pulses.findLast(h=>h.timeMs<=time);
    assert(prior && time-prior.timeMs<=52);
    limited.push({time,precededBy:prior.kind,gapMs:time-prior.timeMs});
  }
  assert(sounds.length>=10 && limited.length<sounds.length);
  assert.equal((await read()).moves,1);
  result.hoverDuringCascade={sounds,limited,minimumGapMs:Math.min(...gaps),pulses};
  await restart();

  // Only use sockets that were already empty before the first move. A newly
  // exposed socket might still be reserved by a later step in the same chain.
  const dropDuring=async(slot,phase,drag)=>{
    const before=await read();
    // 13 and 14 bridge to the two bottom corner stacks in this opening.
    const preferred=slot===0?13:14;
    const available=before.legalCells.filter(i=>i!==9 && start.legalCells.includes(i));
    const at=available.includes(preferred)?preferred:available[0];
    assert(before.animating && before.canPlace && at!==undefined);
    if(drag)await enter(slot,at);
    else {
      await tap(slots[slot]);
      assert.equal((await read()).selected,slot);
      await down(cells[at]);
    }
    await p.waitForFunction(name=>window.__GAME_DEBUG__.getState().step===name,phase,{timeout:5000});
    await up();
    const event=await release();
    assert(event.animating && event.legal.includes(at) && !event.locked.includes(at));
    assert.equal(event.selected,slot);
    const g=await read();
    assert.equal(g.moves,before.moves+1);
    return {slot,at,drag,event};
  };
  // A busy CI host can deliver pointerup a frame late. Retain every timing
  // miss and demand at least one observed release in each requested phase.
  let sequence;
  for(let round=0;round<3;round++){
    if(round)await restart();
    await open();
    const flying=await dropDuring(0,'fly',true);
    const popping=await dropDuring(2,'clear',false);
    result.attempts.push({flying,popping});
    if(flying.event.step==='fly' && popping.event.step==='clear'){
      sequence=[[1,9],[0,flying.at],[2,popping.at]];
      break;
    }
  }
  assert(sequence,'No genuine mid-flight and mid-clear placements in one opening');
  const concurrent=await settle();
  assert.equal(concurrent.status,'playing');
  assert.equal(concurrent.moves,3);
  await restart();
  await button('#speed');
  for(const [slot,at] of sequence){
    await tap(slots[slot]);await tap(cells[at]);await settle();
  }
  const serial=await read();
  assert.deepEqual(position(serial),position(concurrent));
  result.serialReplay={sequence,positionSha256:hash(JSON.stringify(position(serial))),score:serial.score};

  // Drain the finite queue through the UI and require visible board, rack and
  // deck to be empty before the victory panel can be reached.
  const limit=start.deck.length+start.tray.filter(a=>a.length).length;
  let end=serial;
  while(end.status==='playing'){
    assert(end.moves<limit && end.hint);
    await enter(end.hint.slot,end.hint.at);await up();
    const next=await settle();
    assert.equal(next.moves,end.moves+1);
    end=next;
  }
  assert.equal(end.status,'won');
  assert.equal(end.moves,limit);
  assert.equal(end.remainingTiles,0);
  assert.equal(end.score,start.goal);
  assert([...end.board,...end.tray,...end.deck].every(pile=>!pile.length));
  await p.waitForSelector('#next');
  result.victory={moves:end.moves,score:end.score,remainingTiles:end.remainingTiles};
  result.probe=await probe.evaluate(({frames,animationFrames,phases,errors})=>({frames,animationFrames,phases,errors}));
  assert.deepEqual(result.probe.errors,[]);
  assert(result.probe.phases.fly>0 && result.probe.phases.clear>0);
  report.views.push(result);
  console.log('PASS',result.input,result.serialReplay,result.victory,result.probe);
  await p.close();
}

try {
  await run(false);
  await run(true);
  assert.deepEqual(report.errors,[]);
  assert.equal(hash(readFileSync(bundle)),report.jsSha256);
  writeFileSync('qa_report/concurrent_checks.json',JSON.stringify(report,null,2)+'\n');
} finally {
  await browser.close();
}
