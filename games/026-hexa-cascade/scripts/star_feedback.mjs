// Regression for the last star and win sharing a frame at 2×.
// Only the initial unlocked-level fixture is seeded. Every move is a trusted
// Playwright touch pair, with the shipping timer, renderer and haptic queue.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const files=readdirSync('dist/assets').filter(name=>name.endsWith('.js'));
assert.equal(files.length,1);
const bundle=resolve('dist/assets',files[0]);
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const solverPath='qa_report/solver_report.json';
const solver=JSON.parse(readFileSync(solverPath));
const report={jsSha256:digest(bundle),solverSha256:digest(solverPath),errors:[],runs:[],
  viewport:{width:390,height:844},speed:2,
  method:'Chromium mobile, unlocked Level 4 fixture, real touch taps and Replay at 2x. Native vibrate forwarded unchanged. Times in ms from navigation.'};
const base='http://127.0.0.1/stars/';
const fixture={currentLevel:4,highestUnlockedLevel:4,completed:3,tutorialVersion:4,tutorialCompleted:true};
const browser=await chromium.launch({args:['--no-sandbox']});

try {
  assert.equal(solver.jsSha256,report.jsSha256);
  const p=await browser.newPage({viewport:report.viewport,isMobile:true,hasTouch:true,
    storageState:{cookies:[],origins:[{origin:new URL(base).origin,localStorage:[
      {name:'gameswarm:026-hexa-cascade:save',value:JSON.stringify({schemaVersion:1,data:fixture})}
    ]}]}});
  p.on('pageerror',err=>report.errors.push(String(err)));
  p.on('console',event=>{if(event.type()==='error')report.errors.push(event.text());});
  await p.route('**/*',r=>{
    const url=r.request().url();
    assert(url.startsWith(base));
    return r.fulfill({path:resolve('dist',url.slice(base.length)||'index.html')});
  });
  await p.addInitScript(()=>{
    const vibrate=navigator.vibrate.bind(navigator);
    window.pulses=[];
    navigator.vibrate=pattern=>{
      const timeMs=performance.now();
      const accepted=vibrate(pattern);
      window.pulses.push({timeMs,pattern:[].concat(pattern),accepted});
      return accepted;
    };
    window.touches=0;
    document.addEventListener('pointerup',e=>{
      if(e.isTrusted && e.pointerType==='touch' && e.target.id==='game-canvas')window.touches++;
    },true);
  });
  await p.goto(base);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await p.tap('#speed');
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());

  async function play(row,path,run){
    const start=await state();
    assert(start.fast && !start.moves && !start.tutorial && start.level===row.level);
    assert.equal(row.moveLimit,path.length);
    const since=await p.evaluate(()=>{
      window.pulses=[];window.touches=0;
      return Math.ceil(performance.now());
    });
    const milestones=new Map();
    run.crossings=[];
    for(const [i,[slot,at]] of path.entries()){
      const g=await state();
      assert(g.canPlace && g.legalCells.includes(at));
      if(g.movesLeft===1){
        const hud=await p.locator('#moves').evaluate(el=>({
          text:el.querySelector('b').innerText+' '+el.querySelector('span').innerText.replace(/\s+/g,' '),
          low:el.classList.contains('low')
        }));
        run.beforeLast={...hud,score:g.score,stars:g.stars};
        assert.equal(hud.text,'1 Move Left');
        assert(hud.low);
      }
      const a=g.slots[slot],b=g.cells[at];
      await p.touchscreen.tap(a.x,a.y);
      await p.touchscreen.tap(b.x,b.y);
      const finalMove=i===row.moveLimit-1;
      await p.waitForFunction(final=>{
        const s=window.__GAME_DEBUG__.getState();
        return final?s.status!=='playing':!s.busy;
      },finalMove,{timeout:10000});
      if(finalMove)await p.waitForTimeout(550); // Include deferred star and outcome.
      const end=await state();
      assert.equal(end.moves,i+1);
      assert.equal(end.movesLeft,row.moveLimit-i-1);
      assert.equal(end.score,end.pops.reduce((n,e)=>n+e.count,0));
      assert.equal(await p.locator('#meter .mark.lit').count(),end.stars);
      if(end.stars>g.stars)run.crossings.push({move:i+1,score:end.score,stars:end.stars});
      const log=await p.evaluate(t=>window.__GAME_DEBUG__.getHapticsLog()
        .filter(e=>e.timeMs>=t && ['star','win','fail'].includes(e.kind)),since);
      for(const e of log)milestones.set(e.timeMs,e);
      if(!finalMove)continue;
      run.lastPops=end.pops.slice(g.pops.length).map(e=>e.count);
      run.result={status:end.status,score:end.score,stars:end.stars,movesLeft:end.movesLeft,
        earnedCoins:end.earnedCoins,heading:await p.locator('#heading').textContent()};
      assert(!end.animating && !end.canPlace && end.movesLeft===0);
    }
    const {touches,calls,notes}=await p.evaluate(t=>({
      touches:window.touches,calls:window.pulses,
      notes:window.__GAME_DEBUG__.getAudioLog().filter(e=>e.timeMs>=t && e.sound==='star').map(e=>e.combo)
    }),since);
    run.touches=touches;
    run.audioRanks=[...new Set(notes)];
    run.haptics=[...milestones.values()];
    run.native=calls.flatMap((call,i)=>{
      const kind={'18,24,28':'star','25,45,55':'win','40,30,40':'fail'}[call.pattern.join(',')];
      if(!kind)return [];
      const next=calls[i+1];
      return [{kind,...call,nextCallGapMs:next?+(next.timeMs-call.timeMs).toFixed(2):null}];
    });
    assert.equal(touches,2*path.length);
    const order=row.level===4?['star','star','star','win']:['fail'];
    assert.deepEqual(run.haptics.map(e=>e.kind),order);
    assert.deepEqual(run.native.map(e=>e.kind),order);
    assert.deepEqual(run.audioRanks,row.level===4?[1,2,3]:[]);
    for(const [i,e] of run.native.entries()){
      const h=run.haptics[i];
      assert(h.supported && e.accepted);
      assert.deepEqual(e.pattern,h.pattern);
      assert(Math.abs(e.timeMs-h.timeMs)<10);
      // No subsequent call, including cancellation, may clip the 70 ms star.
      if(e.kind==='star')assert(e.nextCallGapMs>=e.pattern.reduce((n,ms)=>n+ms,0));
    }
  }

  const four=solver.levels[3];
  for(let n=1;n<=3;n++){
    if(n>1)await p.tap('#again');
    const run={level:4,attempt:n};
    report.runs.push(run);
    await play(four,four.optRoute,run);
    assert.equal(run.beforeLast.stars,2);
    assert.deepEqual(run.crossings.map(c=>c.stars),[1,2,3]);
    assert.equal(run.crossings.at(-1).move,four.moveLimit);
    assert.deepEqual(run.result,{status:'won',score:four.optScore,stars:3,movesLeft:0,
      earnedCoins:n===1?500:0,heading:'PERFECT!'});
    console.log('PASS Level 4',n,run.native.map(e=>e.kind),run.beforeLast.text);
  }
  report.starPulses=report.runs.flatMap(r=>r.haptics).filter(e=>e.kind==='star').length;
  report.nativeStars=report.runs.flatMap(r=>r.native).filter(e=>e.kind==='star').length;
  assert.equal(report.starPulses,9);
  assert.equal(report.nativeStars,9);

  await p.tap('#all');
  await p.tap('[data-level="2"]');
  const two=solver.levels[1];
  // The standard short route scores 133. Changing move 16 yields exactly 134.
  const nearMiss=two.samples.short.slice();
  nearMiss[15]=[0,4];
  report.nearMiss={level:2,path:nearMiss};
  await play(two,nearMiss,report.nearMiss);
  assert.deepEqual(report.nearMiss.result,{status:'lost',score:two.star1-1,stars:0,movesLeft:0,
    earnedCoins:0,heading:'NOT ENOUGH CLEARED!'});
  report.nearMiss.copy=await p.locator('section p').first().innerText();
  assert.match(report.nearMiss.copy,/\b1 more tile for 1 star!/);
  assert.equal((await state()).lossReason,'score');
  assert.equal(digest(bundle),report.jsSha256);
  assert.equal(digest(solverPath),report.solverSha256);
  assert.deepEqual(report.errors,[]);
  console.log('PASS Level 2',report.nearMiss.copy);
} catch(err) {
  report.errors.push(String(err.stack||err));
  throw err;
} finally {
  writeFileSync('qa_report/star_feedback.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
