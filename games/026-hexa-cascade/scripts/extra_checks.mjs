// Run from the game directory. Supply V12_DIST pointing to the published v1.2.0
// dist directory, or keep its original files at node_modules/v13/previous-dist.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const previous=process.env.V12_DIST||'node_modules/v13/previous-dist';
const sha=dir=>{
  const files=readdirSync(resolve(dir,'assets')).filter(f=>f.endsWith('.js'));
  assert.equal(files.length,1);
  return createHash('sha256').update(readFileSync(resolve(dir,'assets',files[0]))).digest('hex');
};
const report={jsSha256:sha('dist'),previousSha256:sha(previous),errors:[]};
assert.equal(report.previousSha256,'f98a819dff08b141e8f5b2e7ebbffd4599641d8b63f441812fe96aaea4955e2d');
const solver=JSON.parse(readFileSync('qa_report/solver_report.json'));
assert.equal(solver.jsSha256,report.jsSha256);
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
    window.cardText=[];
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      if(this.canvas.id==='card')window.cardText.push(String(args[0]));
      return fill.apply(this,args);
    };
  });
  await p.goto(root);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  const fresh=await state();
  assert(fresh.level===1 && fresh.tutorial && !fresh.upgrade && fresh.hint);
  assert(await p.isVisible('#skip'));
  const path=solver.levels[0].solution;
  assert.deepEqual([fresh.hint.slot,fresh.hint.at],path[0]);
  await move(path[0]);
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().pops.length>0);
  await p.tap('#help');
  const paused=await state();
  assert(paused.paused && paused.pops[0].count>=12);
  assert.equal(await p.locator('.rule svg').count(),4);
  report.rules=await p.locator('.rule').allTextContents();
  assert(!report.rules.join(' ').includes('Extras stay'));
  assert.match(await p.locator('#lesson').textContent(),/replay guide/i);
  await p.waitForTimeout(380);
  assert.equal((await state()).elapsedSec,paused.elapsedSec);
  assert.deepEqual((await state()).board,paused.board);
  await p.tap('#resume');
  await settle();
  await move(path[1]);await settle();
  assert(!(await state()).tutorial);
  assert.equal((await saved()).tutorialVersion,3);
  await p.tap('#restart');
  assert.equal((await state()).moves,0);
  assert(!(await state()).tutorial);
  await p.tap('#speed');
  for(const action of path){
    await settle();
    await move(action);
  }
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().step==='finale');
  const finale=await state();
  assert(finale.boardRemaining>0 && !finale.queuesRemaining && !finale.canPlace);
  assert.equal(await p.locator('#next').count(),0);
  await p.waitForTimeout(520);
  await p.screenshot({path:'qa_report/finale.jpg',quality:92});
  await p.waitForFunction(()=>{
    const s=window.__GAME_DEBUG__.getState();
    return s.remainingTiles===0 && !s.animating && s.status==='playing';
  });
  const empty=await state();
  assert(empty.board.every(a=>!a.length) && !empty.queuesRemaining);
  assert.equal(await p.locator('#next').count(),0);
  await p.waitForTimeout(175);
  await p.screenshot({path:'qa_report/empty.jpg',quality:92});
  await p.waitForSelector('#next');
  const win=await state();
  assert.equal(win.status,'won');
  assert.equal(win.remainingTiles,0);
  assert.equal(win.score,win.goal);
  assert(win.bonus>0 && win.maxPop>=12);
  const telemetry=await p.evaluate(()=>({
    peak:window.peak,card:window.cardText,
    mega:window.__GAME_DEBUG__.getAudioLog().filter(n=>n.sound==='mega').length,
    slide:window.__GAME_DEBUG__.getAudioLog().filter(n=>n.sound==='slide').length,
    finale:window.__GAME_DEBUG__.getAudioLog().filter(n=>n.sound==='finale').length,
    overkillHaptics:window.__GAME_DEBUG__.getHapticsLog().filter(h=>h.kind==='combo' && h.pattern.length>1).length
  }));
  assert(telemetry.peak>0 && telemetry.peak<1);
  assert(telemetry.mega>0 && telemetry.slide>0 && telemetry.finale>0 && telemetry.overkillHaptics>0);
  assert.match(telemetry.card.join(' '),/MAX POP/i);
  assert(telemetry.card.join(' ').includes(String(win.maxPop)));
  const download=p.waitForEvent('download');
  await p.tap('#download');
  const file=await download;
  const png=readFileSync(await file.path());
  assert.equal(png.subarray(1,4).toString(),'PNG');
  const pixels=[png.readUInt32BE(16),png.readUInt32BE(20)];
  assert.deepEqual(pixels,await p.locator('#card').evaluate(c=>[c.width,c.height]));
  report.fresh={...telemetry,pngPixels:pixels,pngBytes:png.length,download:file.suggestedFilename(),
    score:win.score,bonus:win.bonus,maxPop:win.maxPop,remainingBeforeFinale:finale.boardRemaining,
    finaleMs:win.finaleMs,fast:win.fast,guideVersion:(await saved()).tutorialVersion};
  assert(win.finaleMs>=1200 && win.finaleMs<=1800);
  await p.tap('#all');
  assert.equal(await p.locator('[data-level]:enabled').count(),2);
  await p.tap('[data-level="2"]');
  await p.tap('#level');
  await p.tap('#zen');
  const zen=await state();
  assert(zen.zen && zen.queues.length===4 && zen.queues.every(q=>q.length>=2));
  for(let i=0;i<6;i++){
    const g=await state();
    const slot=g.hint.slot;
    await move();await settle();
    const next=await state();
    assert(next.status==='playing' && next.zen && next.moves===i+1);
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

  // Generate a real save with the released v1.2 files, then change only the
  // served files. Both releases use the very same browser, path and origin.
  await p.evaluate(()=>window.__GAME_DEBUG__.save.reset());
  directory=previous;
  await reload();
  assert.equal((await state()).slots.length,3);
  await p.tap('#skip');
  await p.tap('#speed');
  await p.tap('#sound');
  await p.tap('#buzz');
  const oldLimit=(await state()).deck.length+3;
  for(let i=0;i<oldLimit;i++){
    await move();await settle();
  }
  assert.equal((await state()).status,'won');
  await p.tap('#next');
  const before=await saved();
  assert.equal(before.currentLevel,2);
  assert(!before.soundEnabled && !before.hapticsEnabled && before.fast && before.tutorialCompleted);
  assert.equal(before.completed,1);
  assert(!('tutorialVersion' in before));
  directory='dist';
  await reload();
  const upgraded=await state();
  assert(upgraded.level===2 && upgraded.upgrade && upgraded.tutorial && upgraded.hint);
  assert(await p.isVisible('#skip'));
  report.upgradeGuide=await p.locator('#coach span').innerText();
  await move();
  const first=await state();
  assert(!first.upgrade && !first.tutorial && first.moves===1);
  const expected={...before,tutorialVersion:3};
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
  assert.deepEqual(await saved(),{...returning,tutorialVersion:3});
  await reload();
  assert(!(await state()).upgrade && !(await state()).tutorial);
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:'qa_report/reef.jpg',quality:92});
  await p.tap('#level');
  assert.equal(await p.locator('[data-level]:enabled').count(),30);
  await p.tap('#close');
  await p.tap('#restart');
  assert.deepEqual(await saved(),{...returning,tutorialVersion:3});
  assert.deepEqual(report.errors,[]);
  report.skippedUpgradeLevel=resumed.level;
  assert.equal(sha('dist'),report.jsSha256);
  writeFileSync('qa_report/extra_checks.json',JSON.stringify(report,null,2)+'\n');
  console.log({peak:telemetry.peak,victory:win.score,flips:win.flips,chain:win.bestChain,
    download:file.suggestedFilename(),bytes:png.length,zenExit:2,returningLevel:resumed.level,errors:report.errors});
} finally {await browser.close();}
