// Run from the game directory. Supply V13_DIST pointing to the published v1.3.0
// dist directory, or keep its original files at node_modules/v14/previous-dist.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const previous=process.env.V13_DIST||'node_modules/v14/previous-dist';
const sha=dir=>{
  const files=readdirSync(resolve(dir,'assets')).filter(f=>f.endsWith('.js'));
  assert.equal(files.length,1);
  return createHash('sha256').update(readFileSync(resolve(dir,'assets',files[0]))).digest('hex');
};
const report={jsSha256:sha('dist'),previousSha256:sha(previous),errors:[]};
assert.equal(report.previousSha256,'6d92197702a0017bc10e454e24eb092c51c0b363833aa01b3cfd1a6977a9f6a7');
const solver=JSON.parse(readFileSync('qa_report/solver_report.json'));
assert.equal(solver.jsSha256,report.jsSha256);
const zero=Array(30).fill(0).join(',');
const migrated=old=>({...old,tutorialVersion:4,coins:0,bestStars:zero,bestCleared:zero});
const browser=await chromium.launch({args:['--no-sandbox']});
try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.on('pageerror',error=>report.errors.push(String(error)));
  p.on('console',msg=>{if(msg.type()==='error')report.errors.push(msg.text());});
  const root='http://127.0.0.1/cascade/';
  let directory='dist';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(root));
    return route.fulfill({path:resolve(directory,url.slice(root.length)||'index.html')});
  });
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  const saved=()=>p.evaluate(()=>window.__GAME_DEBUG__.save.get());
  const reload=async()=>{
    await p.evaluate(()=>window.__GAME_DEBUG__.save.flush());
    await p.reload();
    await p.waitForFunction(()=>window.__GAME_DEBUG__);
  };
  const settle=()=>p.waitForFunction(()=>{
    const g=window.__GAME_DEBUG__.getState();
    return !g.busy || g.status!=='playing';
  });
  async function move(route){
    const g=await state();
    const [slot,at]=route??[g.hint.slot,g.hint.at];
    assert(g.canPlace && g.legalCells.includes(at));
    const from=g.slots[slot],to=g.cells[at];
    await p.touchscreen.tap(from.x,from.y);
    assert.equal((await state()).selected,slot);
    await p.touchscreen.tap(to.x,to.y);
    assert.equal((await state()).moves,g.moves+1);
  }
  await p.addInitScript(()=>{
    // Tap the output node without changing its destination.
    const connect=AudioNode.prototype.connect;
    window.peak=0;
    AudioNode.prototype.connect=function(...args){
      const out=connect.apply(this,args);
      if(args[0]===this.context.destination){
        const meter=this.context.createAnalyser();
        connect.call(this,meter);
        const block=new Float32Array(meter.fftSize);
        setInterval(()=>{
          meter.getFloatTimeDomainData(block);
          for(const v of block)window.peak=Math.max(window.peak,Math.abs(v));
        },16);
      }
      return out;
    };
    // Capture the exact text sent to the exported canvas, independent of
    // CSS layout and the presence of a screen-reader heading.
    const fill=CanvasRenderingContext2D.prototype.fillText;
    window.cardText=new Set();
    window.vibration=[];
    const vibrate=navigator.vibrate?.bind(navigator);
    if(vibrate)navigator.vibrate=pattern=>{
      window.vibration.push(pattern);
      return vibrate(pattern);
    };
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      if(this.canvas.id==='card')window.cardText.add(String(args[0]));
      return fill.apply(this,args);
    };
  });
  await p.goto(root);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  const fresh=await state();
  assert(fresh.level===1 && fresh.tutorial && !fresh.upgrade && fresh.hint);
  assert(await p.isVisible('#skip'));
  const path=solver.levels[0].solution;
  assert.deepEqual([fresh.hint.slot,fresh.hint.at],[1,9]);
  await move();
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().pops.length>0);
  await p.tap('#help');
  const paused=await state();
  assert(paused.paused && paused.pops[0].count>=12);
  assert.equal(await p.locator('.rule svg').count(),4);
  report.rules=await p.locator('.rule').allTextContents();
  assert.match(report.rules[0],/glow|snap|highlight/i);
  assert.match(report.rules[1],/queue|lane|refill/i);
  assert.match(report.rules[2],/10/);
  assert.match(report.rules[3],/move/i);
  assert.match(report.rules[3],/star|★/i);
  assert.match(await p.locator('#lesson').textContent(),/replay guide/i);
  const sound=()=>p.evaluate(()=>{
    const d=window.__GAME_DEBUG__,t=d.getTelemetry();
    return {muted:t.muted,haptics:t.haptics,audio:d.getAudioLog().length,buzz:d.getHapticsLog().length};
  });
  report.rulesPause=await sound();
  assert(report.rulesPause.muted && !report.rulesPause.haptics);
  await p.waitForTimeout(380);
  assert.deepEqual(await sound(),report.rulesPause);
  assert.equal((await state()).elapsedSec,paused.elapsedSec);
  assert.deepEqual((await state()).board,paused.board);
  await p.tap('#resume');
  await settle();
  const nextHint=(await state()).hint;
  assert.deepEqual([nextHint.slot,nextHint.at],[1,0]);
  assert(!(await sound()).muted && (await sound()).haptics);
  await move();await settle();
  assert(!(await state()).tutorial);
  assert.equal((await saved()).tutorialVersion,4);
  await p.tap('#restart');
  assert.equal((await state()).moves,0);
  assert(!(await state()).tutorial);
  await p.tap('#speed');
  const stars=new Map();
  for(const action of path){
    await move(action);
    await settle();
    const events=await p.evaluate(()=>window.__GAME_DEBUG__.getHapticsLog().filter(h=>h.kind==='star'));
    for(const pulse of events)stars.set(pulse.timeMs,pulse);
  }
  await p.waitForSelector('#next');
  const win=await state();
  assert.equal(win.status,'won');
  assert.equal(win.movesLeft,0);
  assert.equal(win.score,solver.levels[0].optScore);
  assert.equal(win.score,win.pops.reduce((sum,e)=>sum+e.count,0));
  assert.equal(win.remainingTiles,win.board.flat().length);
  assert(win.maxPop>=12 && win.stars===3 && win.coins===500 && win.earnedCoins===500);
  await p.waitForTimeout(1600);
  await p.screenshot({path:'qa_report/stars.jpg',quality:92});
  const telemetry=await p.evaluate(()=>({
    peak:window.peak,card:[...window.cardText],
    mega:window.__GAME_DEBUG__.getAudioLog().filter(n=>n.sound==='mega').length,
    slide:window.__GAME_DEBUG__.getAudioLog().filter(n=>n.sound==='slide').length,
    star:window.__GAME_DEBUG__.getAudioLog().filter(n=>n.sound==='star'),
    starVibrations:window.vibration.filter(a=>String(a)==='18,24,28').length,
    overkillHaptics:window.__GAME_DEBUG__.getHapticsLog().filter(h=>h.kind==='combo' && h.pattern.length>1).length
  }));
  telemetry.starPulses=[...stars.values()];
  assert(telemetry.peak>0 && telemetry.peak<1);
  assert(telemetry.mega>0 && telemetry.slide>=win.moves && telemetry.overkillHaptics>0);
  assert.deepEqual([...new Set(telemetry.star.map(e=>e.combo))],[1,2,3]);
  assert(stars.size>0 && telemetry.starVibrations>=stars.size);
  const card=telemetry.card.join(' ');
  assert.match(card,/MAX POP/i);
  for(const n of [win.maxPop,win.score,win.earnedCoins])assert(card.includes(String(n)));
  const download=p.waitForEvent('download');
  await p.tap('#download');
  const file=await download;
  const png=readFileSync(await file.path());
  assert.equal(png.subarray(1,4).toString(),'PNG');
  const pixels=[png.readUInt32BE(16),png.readUInt32BE(20)];
  assert.deepEqual(pixels,await p.locator('#card').evaluate(c=>[c.width,c.height]));
  assert.deepEqual(pixels,[840,684]);
  report.fresh={...telemetry,pngPixels:pixels,pngBytes:png.length,download:file.suggestedFilename(),
    score:win.score,stars:win.stars,maxPop:win.maxPop,remainingTiles:win.remainingTiles,earnedCoins:win.earnedCoins,
    fast:win.fast,guideVersion:(await saved()).tutorialVersion};
  const map=async(g)=>{
    const wallet=await p.locator('#wallet').innerText(),total=await p.locator('#starTotal').innerText();
    assert.equal(Number(wallet.replace(/[^0-9]/g,'')),g.coins);
    assert.equal(total.replace(/[^0-9/]/g,''),g.totalStars+'/90');
    const lit=await p.locator('[data-level]').evaluateAll(buttons=>buttons.map(b=>b.querySelectorAll('i.lit').length));
    assert.deepEqual(lit,g.bestStars);
    return {wallet,total};
  };
  await p.tap('#all');
  assert.equal(await p.locator('[data-level]:enabled').count(),2);
  report.firstMap=await map(win);
  await p.tap('[data-level="2"]');

  // Start from a real Level 1 victory, then earn each rank in order via
  // ordinary taps. After the upgrade, repeat the same and a lower rank.
  const level=solver.levels[1];
  const initial=await state(),rewards=[0,100,250,500];
  const samples=level.samples;
  const paths=[samples.short,samples.one,samples.two,samples.three];
  assert.equal(initial.level,2);
  assert.deepEqual(paths[3],level.solution);
  assert(paths.every(actions=>actions.length===level.moveLimit));
  report.replay=[];
  let best=0,high=0;
  for(const rank of [0,1,2,3,3,1]){
    const start=await state();
    assert.equal(start.movesLeft,level.moveLimit);
    assert.equal(start.earnedCoins,0);
    assert.deepEqual(start.board,initial.board);
    assert.deepEqual(start.queues,initial.queues);
    assert.equal(start.seed,initial.seed);
    const draws=[];
    await p.evaluate(()=>window.cardText.clear());
    for(const action of paths[rank]){
      await move(action);
      const placed=await state();
      draws.push(placed.queues[action[0]][2]);
      assert.equal(placed.queuesRemaining,12);
      await settle();
    }
    const g=await state();
    console.log('REPLAY',g.level,g.score,g.stars,g.earnedCoins,g.coins);
    assert.equal(g.movesLeft,0);
    assert(!g.animating && !g.canPlace);
    assert.equal(g.score,g.pops.reduce((sum,e)=>sum+e.count,0));
    assert.equal(g.stars,rank);
    assert.equal(g.starThresholds.filter(n=>g.score>=n).length,rank);
    const previous=best;
    best=Math.max(best,rank);
    high=Math.max(high,g.clearedTiles);
    assert.equal(g.earnedCoins,rewards[best]-rewards[previous]);
    assert.equal(g.totalStars,3+best);
    assert.equal(g.coins,500+rewards[best]);
    assert.equal(g.bestStars[1],best);
    assert.equal(g.bestCleared[1],high);
    assert.equal(g.highestUnlockedLevel,rank?3:2);
    const progress=await saved();
    assert.equal(progress.coins,g.coins);
    assert.deepEqual(progress.bestStars.split(',').map(Number),g.bestStars);
    assert.deepEqual(progress.bestCleared.split(',').map(Number),g.bestCleared);
    const drawsSha256=createHash('sha256').update(JSON.stringify(draws)).digest('hex');
    if(report.replay.length)assert.equal(drawsSha256,report.replay[0].drawsSha256);
    const entry={level:g.level,moves:g.moves,stars:rank,score:g.score,status:g.status,
      bestStars:best,bestCleared:high,earnedCoins:g.earnedCoins,coins:g.coins,drawsSha256};
    report.replay.push(entry);
    if(!rank){
      assert.equal(g.status,'lost');
      assert.equal(g.lossReason,'score');
      assert.equal(await p.locator('#heading').innerText(),'NOT ENOUGH CLEARED!');
      entry.shortfall=g.star1-g.score;
      entry.message=await p.locator('section p').first().innerText();
      assert(entry.shortfall>0 && entry.message.match(/\d+/g)?.map(Number).includes(entry.shortfall));
      await p.locator('#retry').evaluate(el=>{
        window.retry=new Promise(resolve=>{
          let t0;
          el.addEventListener('pointerdown',()=>{t0=performance.now();},{once:true});
          el.addEventListener('click',()=>requestAnimationFrame(()=>resolve(performance.now()-t0)),{once:true});
        });
      });
      await p.tap('#retry');
      entry.retryMs=Math.round(await p.evaluate(()=>window.retry));
      assert(entry.retryMs>=0 && entry.retryMs<150);
    }else{
      assert.equal(g.status,'won');
      assert.equal(await p.locator('#heading').textContent(),rank===3?'PERFECT!':'LEVEL COMPLETE!');
      const label=await p.locator('#card').getAttribute('aria-label');
      assert(label.includes(rank+(rank===1?' star,':' stars,')) && label.includes(g.earnedCoins+' coins'));
      entry.rewardLabel=await p.evaluate(()=>[...window.cardText].find(t=>/coin/i.test(t)));
      assert.equal(entry.rewardLabel,!g.earnedCoins?'Coins already collected':
        '+'+g.earnedCoins+(previous?' BONUS':'')+' COINS!');
      if(best===3 && best!==previous){
        await p.tap('#all');
        report.upgradedMap=await map(g);
        await p.screenshot({path:'qa_report/map.jpg',quality:92});
        await p.tap('#close');
        assert.deepEqual(await saved(),progress);
        assert.equal((await state()).earnedCoins,g.earnedCoins);
      }
      await p.tap('#again');
    }
  }
  const retained=await saved();
  await reload();
  assert.deepEqual(await saved(),retained);
  assert.equal((await state()).totalStars,6);
  assert.equal((await state()).coins,1000);
  await p.tap('#level');
  await p.tap('#zen');
  const zen=await state();
  assert(zen.zen && zen.moveLimit===0 && zen.queues.length===4 && zen.queues.every(q=>q.length===3));
  for(let i=0;i<6;i++){
    const g=await state();
    const slot=g.hint.slot;
    await move();await settle();
    const next=await state();
    assert(next.status==='playing' && next.zen && next.moves===i+1);
    assert(next.stars===0 && next.coins===1000 && next.earnedCoins===0);
    assert.deepEqual(next.queues.map(q=>q.length),zen.queues.map(q=>q.length));
    for(let j=0;j<4;j++){
      if(j===slot)assert.deepEqual(next.queues[j].slice(0,-1),g.queues[j].slice(1));
      else assert.deepEqual(next.queues[j],g.queues[j]);
    }
  }
  report.zen={moves:(await state()).moves,supply:zen.queues.map(q=>q.length)};
  await p.tap('#level');
  await p.tap('#zen');
  assert.equal((await state()).level,2);
  await reload();
  assert.equal((await state()).level,2);
  assert((await state()).fast);

  // Generate a real save with the released v1.3 files, then change only the
  // served files. Both releases use the very same browser, path and origin.
  await p.evaluate(()=>window.__GAME_DEBUG__.save.reset());
  directory=previous;
  await reload();
  assert.equal((await state()).slots.length,4);
  await p.tap('#skip');
  await p.tap('#speed');
  await p.tap('#sound');
  await p.tap('#buzz');
  const oldLimit=(await state()).queuesRemaining;
  for(let i=0;i<oldLimit;i++){
    await move();await settle();
  }
  assert.equal((await state()).status,'won');
  await p.tap('#next');
  const before=await saved();
  assert.equal(before.currentLevel,2);
  assert(!before.soundEnabled && !before.hapticsEnabled && before.fast && before.tutorialCompleted);
  assert.equal(before.completed,1);
  assert.equal(before.tutorialVersion,3);
  directory='dist';
  await reload();
  const upgraded=await state();
  assert(upgraded.level===2 && upgraded.upgrade && upgraded.tutorial && upgraded.hint);
  assert(await p.isVisible('#skip'));
  report.upgradeGuide=await p.locator('#coach span').innerText();
  await move();
  const first=await state();
  assert(!first.upgrade && !first.tutorial && first.moves===1);
  const expected=migrated(before);
  assert.deepEqual(await saved(),expected);
  await reload();
  const after=await state();
  assert(after.level===2 && !after.upgrade && !after.tutorial);
  assert.deepEqual(await saved(),expected);
  await p.tap('#help');
  await p.tap('#lesson');
  const lesson=await state();
  assert(lesson.tutorial && lesson.level===1 && lesson.hint);
  await p.tap('#skip');
  assert.deepEqual(await saved(),expected);
  await reload();
  assert.equal((await state()).level,2);
  assert.deepEqual(await saved(),expected);
  report.migration={before,after:await saved(),upgradeStep:first.moves,replayAt:lesson.level};

  // A separate legacy fixture covers veteran progress and the skip path.
  const returning={...before,currentLevel:30,highestUnlockedLevel:30,completed:29};
  await p.evaluate(data=>localStorage.setItem('gameswarm:026-hexa-cascade:save',
    JSON.stringify({schemaVersion:1,data})),returning);
  await p.reload();
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  const resumed=await state();
  assert(resumed.level===30 && resumed.upgrade && resumed.tutorial && resumed.fast);
  await p.tap('#skip');
  assert.deepEqual(await saved(),migrated(returning));
  await reload();
  assert(!(await state()).upgrade && !(await state()).tutorial);
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:'node_modules/reef.jpg',quality:92});
  await p.tap('#level');
  assert.equal(await p.locator('[data-level]:enabled').count(),30);
  await p.tap('#close');
  await p.tap('#restart');
  assert.deepEqual(await saved(),migrated(returning));
  assert.deepEqual(report.errors,[]);
  report.skippedUpgradeLevel=resumed.level;
  assert.equal(sha('dist'),report.jsSha256);
  assert.equal(sha(previous),report.previousSha256);
  writeFileSync('qa_report/extra_checks.json',JSON.stringify(report,null,2)+'\n');
  console.log({peak:telemetry.peak,victory:win.score,flips:win.flips,chain:win.bestChain,
    download:file.suggestedFilename(),bytes:png.length,zenExit:2,returningLevel:resumed.level,errors:report.errors});
} finally {await browser.close();}
