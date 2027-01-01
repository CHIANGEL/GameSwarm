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
const solver=JSON.parse(readFileSync('qa_report/solver_report.json'));
assert.equal(solver.jsSha256,report.jsSha256);
const browser=await chromium.launch({args:['--no-sandbox']});
const route=solver.levels[0].solution;
const position=({board,queues,score,remainingTiles,moves,maxPop})=>({board,queues,score,remainingTiles,moves,maxPop});

// Capture the phase *before* the game's pointerup handler. A sample taken after
// Playwright returns could already be in the next transfer, especially on touch.
function observe(){
  const read=()=>window.__GAME_DEBUG__.getState();
  const initial=read();
  const probe={frames:0,animationFrames:0,phases:{},errors:[],last:null,popIndex:0,finaleStart:0,finaleMs:0};
  const check=g=>{
    const count=g.board.flat().length;
    const supply=g.queues.flat();
    const locked=g.legalCells.some(i=>g.board[i].length || g.lockedCells.includes(i));
    const total=count+supply.flat().length;
    if(locked || count!==g.boardRemaining || total!==g.remainingTiles || total+g.score!==initial.goal ||
       g.moves+supply.length!==initial.queuesRemaining || supply.length!==g.queuesRemaining ||
       g.status==='won' && total!==0 || g.step==='finale' && (supply.length || g.canPlace)){
      if(probe.errors.length<4)probe.errors.push({count,total,locked,moves:g.moves,score:g.score,step:g.step});
    }
    for(const {at,color,count} of g.pops.slice(probe.popIndex)){
      if(count<10 || g.board[at].at(-1)===color)probe.errors.push({at,color,count,after:g.board[at]});
    }
    probe.popIndex=g.pops.length;
    if(g.step==='finale' && !probe.finaleStart)probe.finaleStart=performance.now();
    if(probe.finaleStart && !probe.finaleMs && g.step!=='finale'){
      probe.finaleMs=performance.now()-probe.finaleStart;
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
      legal:g.legalCells,locked:g.lockedCells,anchor:g.dragAnchor,pointer:{x:e.clientX,y:e.clientY}};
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
  const [firstSlot,bridge]=route[0];
  assert(start.legalCells.includes(bridge) && start.canPlace);
  assert.equal(start.slots.length,4);
  assert(start.queues.length===4 && start.queues.every(q=>q.length>=2));
  assert.equal(start.queuesRemaining,route.length);
  const offset=start.dragOffset[result.input];
  assert(offset>0 && start.dragOffset.touch>start.dragOffset.mouse);
  const pointer=({x,y})=>({x,y:y+offset});
  const aligned=(a,b)=>assert(a && Math.hypot(a.x-b.x,a.y-b.y)<2,JSON.stringify({a,b}));
  const advanced=(before,after,slot)=>{
    const q=before.queues.map((column,i)=>i===slot?column.slice(1):column);
    assert.deepEqual(after.queues,q);
    assert.deepEqual(after.tray,q.map(column=>column[0]??[]));
    assert.equal(after.queuesRemaining,before.queuesRemaining-1);
  };
  assert(slots.every((a,i)=>a.y>cells.at(-1).y && a.y<viewport.height && (!i || a.x-slots[i-1].x>44)));
  result.anchor={offset,slots,cells:[]};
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
    // Allow a thumb to travel back from the board to the corner control.
    if(mobile)await p.waitForTimeout(220);
    await p.evaluate(()=>{
      window.restartEvents=[];
      for(const name of ['pointerdown','pointerup','click']){
        document.addEventListener(name,e=>window.restartEvents.push([name,e.target.closest("button")?.id,e.target.nodeName,performance.now()]),{once:true,capture:true});
      }
    });
    if(mobile){
      const r=await p.locator('#restart').boundingBox();
      await down({x:r.x+r.width/2,y:r.y+r.height/2});
      await p.waitForTimeout(78);
      await up();
    }else await button('#restart');
    await p.waitForTimeout(220);
    const g=await read();
    assert(!g.busy && !g.animating && g.selected<0 && g.hover<0,JSON.stringify(g));
    const events=await p.evaluate(()=>window.restartEvents);
    (result.restartInputs??=[]).push(events);
    assert.deepEqual(position(g),position(start),JSON.stringify(events));
  };
  const enter=async(slot,at)=>{
    await down(slots[slot]);
    const raw=pointer(cells[at]);
    // Make the drag unambiguous even when the lifted bottom row projects
    // back into the tray's hit area.
    await move({x:slots[slot].x,y:slots[slot].y-30});
    await move(raw);
    const g=await read();
    aligned(g.dragAnchor,cells[at]);
    if(g.legalCells.includes(at))assert.equal(g.hover,at);
  };
  const ticks=()=>p.evaluate(()=>{
    const d=window.__GAME_DEBUG__;
    return {sound:d.getAudioLog().filter(a=>a.sound==='tick'),buzz:d.getHapticsLog().filter(h=>h.kind==='tick')};
  });

  // A stationary pointer and a small movement within one socket must stay quiet.
  await down(slots[firstSlot]);
  await p.waitForTimeout(145);
  await move(pointer(cells[bridge]));
  await p.waitForTimeout(145);
  const snap=await read();
  assert.equal(snap.hover,bridge);
  aligned(snap.dragAnchor,cells[bridge]);
  assert(snap.matchCells.length>=2);
  for(const i of snap.matchCells)assert.equal(start.board[i].at(-1),start.tray[firstSlot].at(-1));
  await move(pointer({x:cells[bridge].x+3,y:cells[bridge].y}));
  const first=await ticks();
  assert.equal(first.sound.length,1);
  assert.equal(first.buzz.length,1);
  const distance=i=>Math.hypot(cells[bridge].x-cells[i].x,cells[bridge].y-cells[i].y);
  const other=start.legalCells.filter(i=>i!==bridge).sort((a,b)=>distance(a)-distance(b))[0];
  await move(pointer(cells[other]));
  assert.equal((await read()).hover,other);
  const second=await ticks();
  assert.equal(second.sound.length,2);
  assert.equal(second.buzz.length,2);
  // Oscillate across the boundary between two neighbouring sockets.
  const between=t=>pointer({x:cells[bridge].x*t+cells[other].x*(1-t),y:cells[bridge].y*t+cells[other].y*(1-t)});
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

  // Visit every empty starting cell, including the extreme rows. A raw
  // pointer is lower by exactly the lift. Releasing must hit the preview.
  for(const [index,at] of start.legalCells.entries()){
    const slot=index%4;
    await enter(slot,at);
    await up();
    const e=await release(),landed=await read();
    assert.equal(e.hover,at);
    aligned(e.anchor,cells[at]);
    aligned(e.pointer,pointer(cells[at]));
    advanced(start,landed,slot);
    assert.equal(landed.moves,1);
    assert.deepEqual(landed.board[at],start.tray[slot]);
    result.anchor.cells.push({slot,at,hover:e.hover,pointer:e.pointer,anchor:e.anchor});
    await restart();
  }
  const open=async()=>{
    await enter(firstSlot,bridge);await up();
    const g=await read();
    assert.equal(g.moves,1);
    advanced(start,g,firstSlot);
  };
  // Reject the busy destination without consuming a stack. Interrupt this exact
  // chain with the HUD restart button and check that its old events cannot leak.
  await open();
  const side=(firstSlot+3)%4;
  await enter(side,bridge);
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().step==='fly');
  await up();
  const blocked=await release();
  assert(blocked.animating && blocked.locked.includes(bridge) && !blocked.legal.includes(bridge));
  assert.equal(blocked.hover,-1);
  const afterBlock=await read();
  assert.equal(afterBlock.moves,1);
  advanced(start,afterBlock,firstSlot);
  result.blocked=blocked;

  // Log every haptic kind while rapidly scrubbing across empty cells in a
  // live chain. A chip impact inside the global guard can suppress a tick.
  const since=await p.evaluate(()=>performance.now());
  const choices=afterBlock.legalCells;
  assert(choices.length>=2);
  await down(slots[side]);
  for(let i=0;i<18;i++){
    await move(pointer(cells[choices[i%2]]));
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
    const at=before.legalCells.find(i=>start.legalCells.includes(i));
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
    advanced(before,g,slot);
    if(drag)aligned(event.anchor,cells[at]);
    else aligned(event.pointer,cells[at]);
    return {slot,at,drag,event};
  };
  // A busy CI host can deliver pointerup a frame late. Retain every timing
  // miss and demand at least one observed release in each requested phase.
  let sequence;
  for(let round=0;round<3;round++){
    if(round)await restart();
    await open();
    const flying=await dropDuring(side,'fly',true);
    const popping=await dropDuring((firstSlot+1)%4,'clear',false);
    result.attempts.push({flying,popping});
    if(flying.event.step==='fly' && popping.event.step==='clear'){
      sequence=[[firstSlot,bridge],[flying.slot,flying.at],[popping.slot,popping.at]];
      break;
    }
  }
  assert(sequence,'No genuine mid-flight and mid-clear placements in one opening');
  const concurrent=await settle();
  assert.equal(concurrent.status,'playing');
  assert.equal(concurrent.moves,3);
  assert.equal(concurrent.overlaps,2);
  await restart();
  await button('#speed');
  for(const [slot,at] of sequence){
    await tap(slots[slot]);await tap(cells[at]);await settle();
  }
  const serial=await read();
  assert.deepEqual(position(serial),position(concurrent));
  result.serialReplay={sequence,positionSha256:hash(JSON.stringify(position(serial))),score:serial.score};

  // Start afresh so both devices follow the certified route in real time.
  await restart();
  await button('#speed');
  assert.equal((await read()).fast,false);
  let end=await read();
  for(const [i,[slot,at]] of route.entries()){
    assert(end.legalCells.includes(at));
    await enter(slot,at);await up();
    const e=await release();
    aligned(e.anchor,cells[at]);
    assert.equal(e.hover,at);
    const next=await settle();
    assert.equal(next.moves,i+1);
    advanced(end,next,slot);
    end=next;
    if(!i){
      const pop=end.pops[0];
      assert(pop && pop.count>=12 && pop.count<=18);
      assert.equal(pop.at,bridge);
      const inventory=g=>[...g.board,...g.queues.flat()].flat().filter(c=>c===pop.color).length;
      const before=inventory(start),after=inventory(end);
      assert.equal(before-after,end.pops.filter(p=>p.color===pop.color).reduce((sum,p)=>sum+p.count,0));
      result.firstPop={...pop,before,after};
    }
  }
  assert.equal(end.status,'won');
  assert.equal(end.moves,route.length);
  assert.equal(end.remainingTiles,0);
  assert.equal(end.queuesRemaining,0);
  assert.equal(end.boardRemaining,0);
  assert.equal(end.score,start.goal);
  assert(end.board.every(pile=>!pile.length) && end.queues.every(q=>!q.length));
  assert(end.bonus>0);
  assert.equal(end.maxPop,Math.max(...end.pops.map(pop=>pop.count)));
  await p.waitForSelector('#next');
  result.victory={moves:end.moves,score:end.score,maxPop:end.maxPop,bonus:end.bonus,
    remainingTiles:end.remainingTiles,queuesRemaining:end.queuesRemaining,boardRemaining:end.boardRemaining};
  result.probe=await probe.evaluate(({frames,animationFrames,phases,errors,finaleMs})=>({frames,animationFrames,phases,errors,finaleMs}));
  assert.deepEqual(result.probe.errors,[]);
  assert(result.probe.phases.fly>0 && result.probe.phases.clear>0 && result.probe.phases.finale>0);
  assert(result.probe.finaleMs>=1200 && result.probe.finaleMs<=1800,'Unexpected finale duration '+result.probe.finaleMs);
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
