// Follow all 30 search witnesses in the shipping UI with touch taps. Only
// the result button advances levels. Assert real-time HUD and supply changes.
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
const solver=JSON.parse(readFileSync('qa_report/solver_report.json'));
assert.equal(solver.jsSha256,result.jsSha256);
assert.equal(solver.levels.length,30);
const browser=await chromium.launch({args:['--no-sandbox']});

function supplies(g){
  assert.equal(g.queuesRemaining,12);
  assert.equal(g.queues.length,4);
  assert(g.queues.every(q=>q.length===3 && q.every(pile=>pile.length)));
  assert.deepEqual(g.tray,g.queues.map(q=>q[0]));
}
function colors(piles){
  const counts=[0,0,0,0,0];
  for(const pile of piles)for(const tile of pile)counts[tile]++;
  return counts;
}
function check(g,balance){
  supplies(g);
  const cleared=g.pops.reduce((sum,e)=>sum+e.count,0);
  assert.equal(g.score,cleared);
  assert.equal(g.clearedTiles,cleared);
  assert.equal(g.movesLeft,g.moveLimit-g.moves);
  assert.equal(g.stars,g.starThresholds.filter(n=>n<=cleared).length);
  assert.equal(g.boardRemaining,g.board.flat().length);
  assert.equal(g.remainingTiles,g.boardRemaining);
  const seen=colors(g.board);
  for(const pop of g.pops){
    assert(pop.count>=10);
    seen[pop.color]+=pop.count;
  }
  assert.deepEqual(seen,balance);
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
  await p.goto(base);
  await p.tap('#speed');
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  for(const row of solver.levels){
    const {level,moveLimit,star1,star2,star3,optScore,solution}=row;
    const g=await state();
    assert.equal(g.level,level);
    assert(g.fast && !g.zen && !g.moves);
    assert.equal(g.moveLimit,moveLimit);
    assert(level===1?moveLimit>=12 && moveLimit<=14:moveLimit>=16 && moveLimit<=24);
    assert.equal(solution.length,moveLimit);
    assert.equal(g.optScore,optScore);
    assert.deepEqual(g.starThresholds,[star1,star2,star3]);
    assert(star1>0 && star1<star2 && star2<star3 && star3<=optScore);
    const balance=colors(g.board);
    check(g,balance);
    const monitor=await p.evaluateHandle(()=>{
      const probe={frames:0,pops:0,error:null};
      const sample=()=>{
        const s=window.__GAME_DEBUG__.getState();
        probe.frames++;
        for(const {at,color,count} of s.pops.slice(probe.pops)){
          if(count<10 || s.board[at].at(-1)===color)probe.error={at,color,count,after:s.board[at]};
        }
        probe.pops=s.pops.length;
        if(s.status==='playing')requestAnimationFrame(sample);
      };
      sample();
      return probe;
    });
    let end=g;
    const draws=[],milestones=[];
    for(const [i,[slot,cell]] of solution.entries()){
      const a=g.slots[slot],b=g.cells[cell];
      assert(end.canPlace && end.legalCells.includes(cell));
      const before=end;
      for(const tile of before.tray[slot])balance[tile]++;
      await p.touchscreen.tap(a.x,a.y);
      await p.touchscreen.tap(b.x,b.y);
      const placed=await state();
      assert.equal(placed.moves,i+1);
      check(placed,balance);
      for(let j=0;j<4;j++){
        if(j===slot)assert.deepEqual(placed.queues[j].slice(0,2),before.queues[j].slice(1));
        else assert.deepEqual(placed.queues[j],before.queues[j]);
      }
      draws.push(placed.queues[slot][2]);
      await p.waitForFunction(()=>{
        const s=window.__GAME_DEBUG__.getState();
        return !s.busy || s.status!=='playing';
      },null,{timeout:10000});
      end=await state();
      check(end,balance);
      assert.deepEqual(end.queues,placed.queues);
      assert.equal(end.status,i+1===moveLimit?'won':'playing');
      const hud=await p.evaluate(()=>({
        lit:document.querySelectorAll('#meter .mark.lit').length,
        thresholds:[...document.querySelectorAll('#meter .mark small')].map(n=>Number(n.textContent)),
        low:document.querySelector('#moves').classList.contains('low'),
        moves:Number(document.querySelector('#moves b').textContent),
        score:Number(document.querySelector('#score').textContent)
      }));
      assert.equal(hud.lit,end.stars);
      assert.deepEqual(hud.thresholds,end.starThresholds);
      assert.equal(hud.low,end.movesLeft<=3);
      assert.equal(hud.moves,end.movesLeft);
      assert.equal(hud.score,end.score);
      for(let star=before.stars+1;star<=end.stars;star++)milestones.push({star,move:end.moves,score:end.score});
    }
    assert.equal(end.moves,moveLimit);
    assert.equal(end.movesLeft,0);
    assert(!end.animating && !end.canPlace);
    assert.equal(end.score,optScore);
    assert.equal(end.stars,3);
    assert.equal(end.earnedCoins,500);
    assert.equal(end.coins,level*500);
    assert.equal(end.totalStars,level*3);
    assert.equal(end.bestStars[level-1],3);
    assert.equal(end.bestCleared[level-1],optScore);
    assert.equal(end.highestUnlockedLevel,Math.min(level+1,30));
    assert.equal(end.maxPop,Math.max(...end.pops.map(a=>a.count)));
    const probe=await monitor.jsonValue();
    await monitor.dispose();
    assert.equal(probe.error,null);
    assert.equal(probe.pops,end.pops.length);
    assert.equal(await p.locator('#heading').textContent(),'PERFECT!');
    assert(await p.isVisible('#card'));
    result.levels.push({level,moves:end.moves,movesLeft:end.movesLeft,score:end.score,optScore,stars:end.stars,
      earnedCoins:end.earnedCoins,coins:end.coins,totalStars:end.totalStars,milestones,
      remainingTiles:end.remainingTiles,boardRemaining:end.boardRemaining,queuesRemaining:end.queuesRemaining,
      draws:draws.length,drawsSha256:createHash('sha256').update(JSON.stringify(draws)).digest('hex'),
      flips:end.flips,bestChain:end.bestChain,maxPop:end.maxPop,probe,seconds:+end.elapsedSec.toFixed(2)});
    console.log('PASS',level,end.moves,end.score,end.maxPop,end.totalStars);
    await p.tap('#next');
  }
  const zen=await state();
  assert(zen.zen && !zen.moveLimit);
  supplies(zen);
  result.finalZen=true;
  const saved=await p.evaluate(()=>window.__GAME_DEBUG__.save.get());
  assert.equal(saved.completed,30);
  assert.equal(saved.coins,15000);
  assert.deepEqual(saved.bestStars.split(',').map(Number),Array(30).fill(3));
  assert.deepEqual(saved.bestCleared.split(',').map(Number),solver.levels.map(row=>row.optScore));
  assert.deepEqual(result.errors,[]);
  assert.equal(hash(),result.jsSha256);
  writeFileSync('qa_report/campaign.json',JSON.stringify(result,null,2)+'\n');
} finally {
  await browser.close();
}
