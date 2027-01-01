// Force each designed loss through real mobile touches, then verify that
// tapping the result button restores the identical board and saved progress.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({args:['--no-sandbox']});
const bundle=resolve('dist/assets',readdirSync('dist/assets').find(f=>f.endsWith('.js')));
const digest=()=>createHash('sha256').update(readFileSync(bundle)).digest('hex');
const report={jsSha256:digest(),measurement:'Touch pointerdown to first animation frame after retry renders, ms',levels:[],errors:[]};
try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>report.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  const root='http://127.0.0.1/retry/';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(root));
    return route.fulfill({path:resolve('dist',url.slice(root.length)||'index.html')});
  });
  await p.goto(root);
  await p.tap('#speed');
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  const saved=()=>p.evaluate(()=>window.__GAME_DEBUG__.save.get());
  for(const {level,weak,solution} of JSON.parse(readFileSync('qa_report/solver_report.json')).levels.slice(1)){
    await p.evaluate(n=>window.__GAME_DEBUG__.loadLevel(n),level);
    const initial=await state(), progress=await saved();
    for(const [i,[slot,at]] of weak.lossPath.entries()){
      await p.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy);
      const a=initial.slots[slot],b=initial.cells[at];
      await p.touchscreen.tap(a.x,a.y);await p.touchscreen.tap(b.x,b.y);
      assert.equal((await state()).moves,i+1);
    }
    await p.waitForSelector('#retry');
    const lost=await state();
    assert(lost.busy && lost.status==='lost' && lost.spaces===0 && lost.score<lost.goal);
    const fork=weak.lossPath.findIndex(([slot,at],i)=>solution[i][0]!==slot || solution[i][1]!==at);
    assert.equal(lost.reviewMove,fork+1);
    const tip=await p.locator('.recap').innerText();
    assert(tip.includes('Move '+lost.reviewMove));
    if(level===3){
      await p.tap('#all');
      await p.tap('#close');
      assert.equal((await state()).status,'lost');
    }
    await p.locator('#retry').evaluate(el=>{
      window.retryTiming=new Promise(resolve=>{
        let t0;
        el.addEventListener('pointerdown',()=>{t0=performance.now();},{once:true});
        el.addEventListener('click',()=>requestAnimationFrame(()=>resolve(performance.now()-t0)),{once:true});
      });
    });
    await p.tap('#retry');
    const retryMs=Math.round(await p.evaluate(()=>window.retryTiming));
    const fresh=await state();
    assert(retryMs>=0 && retryMs<150);
    assert(!fresh.busy && fresh.level===level && !fresh.moves && fresh.status==='playing');
    assert.deepEqual(fresh.board,initial.board);
    assert.deepEqual(fresh.tray,initial.tray);
    assert.deepEqual(fresh.seed,initial.seed);
    assert.deepEqual(fresh.deck,initial.deck);
    assert.equal(fresh.remainingTiles,initial.goal);
    assert.deepEqual(await saved(),progress);
    report.levels.push({level,lossSteps:lost.moves,reviewMove:lost.reviewMove,
      hint:await p.locator('section p').textContent(),retryMs});
    console.log('RETRY',level,retryMs);
  }
  assert.deepEqual(report.errors,[]);
  assert.equal(report.jsSha256,digest());
  const times=report.levels.map(l=>l.retryMs).sort((a,b)=>a-b);
  report.maxMs=times.at(-1);
  report.medianMs=times[Math.floor(times.length/2)];
  writeFileSync('qa_report/retries.json',JSON.stringify(report,null,2)+'\n');
} finally {
  await browser.close();
}
