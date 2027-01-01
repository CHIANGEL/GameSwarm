// Default run plays all levels in sequence. --slow-finale retests the three
// first-round timing outliers with fewer callbacks and unmodified timestamps.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const path='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.js'));
const hash=()=>createHash('sha256').update(readFileSync(path)).digest('hex');
const result={jsSha256:hash(),speed:2,levels:[],errors:[]};
const slow=process.argv.includes('--slow-finale');
const solver=JSON.parse(readFileSync('qa_report/solver_report.json'));
assert.equal(solver.jsSha256,result.jsSha256);
assert.equal(solver.levels.length,30);
const browser=await chromium.launch({args:['--no-sandbox']});

function check(g,queues){
  assert.equal(g.queuesRemaining,queues.flat().length);
  assert.deepEqual(g.queues,queues);
  assert.deepEqual(g.tray,queues.map(q=>q[0]??[]));
  assert.equal(g.boardRemaining,g.board.flat().length);
  assert.equal(g.remainingTiles,g.boardRemaining+queues.flat(2).length);
  assert.equal(g.remainingTiles+g.score,g.goal);
}

try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>result.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});
  const base='http://127.0.0.1/levels/';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(base));
    return route.fulfill({path:resolve('dist',url.slice(base.length)||'index.html')});
  });
  if(slow){
    result.throttle='One callback per four browser refreshes, native frame timestamps';
    await p.addInitScript(()=>{
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>raf(()=>raf(()=>raf(()=>raf(fn))));
    });
  }
  await p.goto(base);
  await p.tap('#speed');
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  for(const {level,solution} of solver.levels){
    if(slow){
      if(![14,23,24].includes(level))continue;
      await p.evaluate(n=>window.__GAME_DEBUG__.loadLevel(n),level);
    }
    const g=await state();
    assert.equal(g.level,level);
    assert(g.fast && !g.zen);
    assert.equal(g.queues.length,4);
    assert(g.queues.every(q=>q.length>=2));
    assert.equal(g.queuesRemaining,solution.length);
    const queues=g.queues;
    check(g,queues);
    const monitor=await p.evaluateHandle(()=>{
      const probe={frames:0,pops:0,finaleFrames:0,error:null};
      const sample=()=>{
        const s=window.__GAME_DEBUG__.getState();
        probe.frames++;
        if(s.step==='finale'){
          probe.finaleFrames++;
          if(s.queuesRemaining || s.canPlace)probe.error='early finale';
        }
        for(const {at,color,count} of s.pops.slice(probe.pops)){
          if(count<10 || s.board[at].at(-1)===color)probe.error={at,color,count,after:s.board[at]};
        }
        probe.pops=s.pops.length;
        if(s.status==='playing')requestAnimationFrame(sample);
      };
      sample();
      return probe;
    });
    for(const [i,[slot,cell]] of solution.entries()){
      await p.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy);
      const a=g.slots[slot],b=g.cells[cell];
      assert(queues[slot].length>0);
      await p.touchscreen.tap(a.x,a.y);
      await p.touchscreen.tap(b.x,b.y);
      const placed=await state();
      assert.equal(placed.moves,i+1);
      queues[slot].shift();
      check(placed,queues);
    }
    await p.waitForSelector('#next');
    const end=await state();
    check(end,queues);
    assert.equal(end.status,'won');
    assert.equal(end.moves,solution.length);
    assert.equal(end.remainingTiles,0);
    assert.equal(end.score,end.goal);
    assert.equal(end.maxPop,Math.max(0,...end.pops.map(a=>a.count)));
    const probe=await monitor.jsonValue();
    await monitor.dispose();
    assert.equal(probe.error,null);
    assert.equal(probe.pops,end.pops.length);
    const normal=end.pops.reduce((n,pop)=>n+pop.count,0);
    const finale=end.score-normal;
    assert(finale>=0 && (finale>0)===(probe.finaleFrames>0));
    if(slow){
      probe.finaleMs=end.finaleMs;
      probe.fps=+(1000*probe.finaleFrames/end.finaleMs).toFixed(1);
      assert(probe.fps<20 && end.finaleMs>=1200 && end.finaleMs<=1800,JSON.stringify(probe));
    }
    assert.equal(await p.locator('#heading').textContent(),'BOARD CLEARED!');
    assert(await p.isVisible('#card'));
    result.levels.push({level,moves:end.moves,score:end.score,remainingTiles:end.remainingTiles,
      boardRemaining:end.boardRemaining,queuesRemaining:end.queuesRemaining,flips:end.flips,
      bestChain:end.bestChain,maxPop:end.maxPop,normal,finale,bonus:end.bonus,probe,
      seconds:+end.elapsedSec.toFixed(2)});
    console.log('PASS',level,end.moves,end.score,end.maxPop,finale);
    if(!slow)await p.tap('#next');
  }
  if(slow)assert.equal(result.levels.length,3);
  else {
    const zen=await state();
    assert(zen.zen && zen.queues.length===4 && zen.queues.every(q=>q.length>1));
    result.finalZen=true;
  }
  assert.deepEqual(result.errors,[]);
  assert.equal(hash(),result.jsSha256);
  writeFileSync(slow?'qa_report/slow_finale.json':'qa_report/campaign.json',JSON.stringify(result,null,2)+'\n');
} finally {
  await browser.close();
}
