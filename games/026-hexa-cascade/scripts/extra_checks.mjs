// Regression checks for the victory PNG, progression, Zen, and interrupting a live chain.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const {chromium}=createRequire(import.meta.url)('playwright');
process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const browser=await chromium.launch({args:['--no-sandbox']});
try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',error=>errors.push(String(error)));
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  // Use a subpath and deny all external requests.
  const root='http://127.0.0.1/cascade/';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(root));
    return route.fulfill({path:resolve('dist',url.slice(root.length)||'index.html')});
  });
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  async function move(){
    const g=await state(),from=g.slots[g.hint.slot],to=g.cells[g.hint.at];
    await p.touchscreen.tap(from.x,from.y);
    await p.touchscreen.tap(to.x,to.y);
    assert.equal((await state()).moves,g.moves+1);
  }
  // Tap the master output without replacing the audio destination.
  await p.addInitScript(()=>{
    const connect=AudioNode.prototype.connect;
    window.peak=0;
    AudioNode.prototype.connect=function(...args){
      const out=connect.apply(this,args);
      if(args[0]===this.context.destination) {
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
  });
  await p.goto(root);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await p.tap('#skip');
  await move();
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().chain===1);
  await p.tap('#help');
  const paused=await state();
  assert(paused.paused);
  await p.waitForTimeout(480);
  assert.equal((await state()).elapsedSec,paused.elapsedSec);
  await p.tap('#resume');
  await p.tap('#restart');
  assert.equal((await state()).moves,0);
  await p.tap('#speed');
  for(let i=0;i<12;i++){
    await p.waitForFunction(()=>{const g=window.__GAME_DEBUG__.getState();return !g.busy || g.status==='won';});
    if((await state()).status==='won')break;
    await move();
    const g=await state();
    if(!g.tray.some(a=>a.length) && !g.deck.length){
      await p.waitForFunction(()=>{
        const s=window.__GAME_DEBUG__.getState();
        return s.remainingTiles===0 && !s.animating && s.status==='playing';
      });
      const empty=await state();
      assert(empty.board.every(a=>!a.length));
      assert.equal(await p.locator('#next').count(),0);
      await p.waitForTimeout(175);
      await p.screenshot({path:'qa_report/empty.jpg',quality:92});
    }
  }
  const win=await state();
  assert.equal(win.status,'won');
  assert.equal(win.remainingTiles,0);
  assert.equal(win.score,win.goal);
  const peak=await p.evaluate(()=>window.peak);
  assert(peak>0 && peak<1);
  const download=p.waitForEvent('download');
  await p.tap('#download');
  const file=await download;
  const png=readFileSync(await file.path());
  assert.equal(png.subarray(1,4).toString(),'PNG');
  assert.equal(png.readUInt32BE(16),840);
  assert.equal(png.readUInt32BE(20),684);
  await p.tap('#all');
  assert.equal(await p.locator('[data-level]:enabled').count(),2);
  await p.tap('[data-level="2"]');
  await p.tap('#level');
  await p.tap('#zen');
  assert((await state()).zen);
  await move();
  await p.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy);
  await p.tap('#level');
  await p.tap('#zen');
  assert.equal((await state()).level,2);
  await p.reload();
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  assert.equal((await state()).level,2);
  assert((await state()).fast);
  // The shipped 1.1 schema stores campaign progress, not a mid-level board.
  const returning={currentLevel:30,highestUnlockedLevel:30,completed:29,bestScore:142,bestChain:5,
    soundEnabled:false,hapticsEnabled:false,tutorialCompleted:true,fast:true};
  await p.evaluate(data=>localStorage.setItem('gameswarm:026-hexa-cascade:save',
    JSON.stringify({schemaVersion:1,data})),returning);
  await p.reload();
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  const resumed=await state();
  assert.equal(resumed.level,30);
  assert.equal(resumed.waveTier,'peaked');
  assert(!resumed.moves && !resumed.tutorial && resumed.fast);
  assert.deepEqual(await p.evaluate(()=>window.__GAME_DEBUG__.save.get()),returning);
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:'qa_report/reef.jpg',quality:92});
  await p.tap('#level');
  assert.equal(await p.locator('[data-level]:enabled').count(),30);
  await p.tap('#close');
  await p.tap('#restart');
  assert.deepEqual(await p.evaluate(()=>window.__GAME_DEBUG__.save.get()),returning);
  assert.deepEqual(errors,[]);
  console.log({peak,victory:win.score,flips:win.flips,chain:win.bestChain,download:file.suggestedFilename(),bytes:png.length,zenExit:2,returningLevel:resumed.level,errors});
} finally {await browser.close();}
