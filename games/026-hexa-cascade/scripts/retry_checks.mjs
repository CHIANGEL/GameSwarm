// Force each designed loss through browser touch or mouse events, then verify that
// tapping the result button restores the identical board and saved progress.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {create,place as simulate} from '../src/core/simulation.ts';
import {plan} from '../src/core/planner.ts';
process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const bundle=resolve('dist/assets',readdirSync('dist/assets').find(f=>f.endsWith('.js')));
const digest=()=>createHash('sha256').update(readFileSync(bundle)).digest('hex');
const desktop=process.argv.includes('--desktop');
const report={jsSha256:digest(),measurement:(desktop?'Mouse':'Touch')+' pointerdown to first animation frame after retry renders, ms',levels:[],errors:[]};
const solver=JSON.parse(readFileSync('qa_report/solver_report.json'));
assert.equal(solver.jsSha256,report.jsSha256);
const browser=await chromium.launch({args:['--no-sandbox']});
assert.equal(solver.levels.length,30);
try {
  const p=await browser.newPage(desktop?{viewport:{width:1280,height:720}}:
    {viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const press=selector=>desktop?p.click(selector):p.tap(selector);
  const place=({x,y})=>desktop?p.mouse.click(x,y):p.touchscreen.tap(x,y);
  p.on('pageerror',e=>report.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  const root='http://127.0.0.1/retry/';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(root));
    return route.fulfill({path:resolve('dist',url.slice(root.length)||'index.html')});
  });
  await p.goto(root);
  await press('#skip');
  await press('#speed');
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  const saved=()=>p.evaluate(()=>window.__GAME_DEBUG__.save.get());
  for(const {level,weak} of solver.levels.slice(1)){
    await p.evaluate(n=>window.__GAME_DEBUG__.loadLevel(n),level);
    const initial=await state(), progress=await saved();
    assert.equal(initial.queues.length,4);
    assert.equal(initial.queuesRemaining,12);
    assert(weak.lossPath.length>0 && weak.lossPath.length<initial.moveLimit);
    const predicted=create(level);
    let fork;
    for(const [i,[slot,at]] of weak.lossPath.entries()){
      await p.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy);
      if(fork===undefined){
        const choice=plan(predicted)[0];
        if(slot!==choice.slot || at!==choice.at)fork=i;
      }
      assert(simulate(predicted,slot,at).length);
      const a=initial.slots[slot],b=initial.cells[at];
      await place(a);await place(b);
      assert.equal((await state()).moves,i+1);
    }
    await p.waitForSelector('#retry');
    const lost=await state();
    assert(lost.busy && lost.status==='lost' && lost.spaces===0 && lost.movesLeft>0);
    assert.equal(lost.lossReason,'full');
    assert.equal(lost.stars,0);
    assert.equal(lost.earnedCoins,0);
    assert(!lost.animating && !lost.canPlace);
    assert(lost.board.every(a=>a.length>0));
    assert.equal(lost.queuesRemaining,12);
    assert.equal(lost.movesLeft,initial.moveLimit-lost.moves);
    assert.equal(lost.clearedTiles,lost.pops.reduce((sum,e)=>sum+e.count,0));
    assert.equal(lost.score,predicted.score);
    assert.deepEqual(lost.board,predicted.board);
    assert.deepEqual(lost.queues,predicted.queues);
    assert(fork!==undefined);
    assert.equal(lost.reviewMove,fork+1);
    assert.match(await p.locator('#heading').textContent(),/board full!/i);
    const progressAfterLoss=await saved();
    for(const key of ['completed','highestUnlockedLevel','coins','bestStars'])assert.equal(progressAfterLoss[key],progress[key]);
    assert.equal(progressAfterLoss.bestCleared.split(',').map(Number)[level-1],lost.score);
    const tip=await p.locator('.recap').innerText();
    const hint=await p.locator('section p').last().textContent();
    assert(tip.includes('Move '+lost.reviewMove));
    if(level===3){
      await press('#all');
      await press('#close');
      assert.equal((await state()).status,'lost');
    }
    await p.locator('#retry').evaluate(el=>{
      window.retryTiming=new Promise(resolve=>{
        let t0;
        el.addEventListener('pointerdown',()=>{t0=performance.now();},{once:true});
        el.addEventListener('click',()=>requestAnimationFrame(()=>resolve(performance.now()-t0)),{once:true});
      });
    });
    const driverStart=Date.now();
    await press('#retry');
    const driverMs=Date.now()-driverStart;
    const retryMs=Math.round(await p.evaluate(()=>window.retryTiming));
    const fresh=await state();
    assert(retryMs>=0 && retryMs<150);
    assert(!fresh.busy && fresh.level===level && !fresh.moves && fresh.status==='playing');
    assert.deepEqual(fresh.board,initial.board);
    assert.deepEqual(fresh.tray,initial.tray);
    assert.deepEqual(fresh.seed,initial.seed);
    assert.deepEqual(fresh.queues,initial.queues);
    assert.equal(fresh.queuesRemaining,initial.queuesRemaining);
    assert.equal(fresh.boardRemaining,initial.boardRemaining);
    assert.equal(fresh.score,0);
    assert.equal(fresh.pops.length,0);
    assert.equal(fresh.remainingTiles,initial.boardRemaining);
    assert.equal(fresh.movesLeft,initial.moveLimit);
    assert.equal(fresh.stars,0);
    assert.deepEqual(await saved(),progressAfterLoss);
    report.levels.push({level,lossSteps:lost.moves,lossReason:lost.lossReason,lossPathSource:weak.lossPathSource,score:lost.score,
      movesLeft:lost.movesLeft,visibleStacks:lost.queuesRemaining,reviewMove:lost.reviewMove,
      hint,retryMs,driverMs});
    console.log('RETRY',level,retryMs);
  }
  assert.deepEqual(report.errors,[]);
  assert.equal(report.jsSha256,digest());
  const times=report.levels.map(l=>l.retryMs).sort((a,b)=>a-b);
  report.maxMs=times.at(-1);
  report.medianMs=times[Math.floor(times.length/2)];
  writeFileSync(desktop?'qa_report/retries_desktop.json':'qa_report/retries.json',JSON.stringify(report,null,2)+'\n');
} finally {
  await browser.close();
}
