// Node 22.18+. Both policies use the production fixed-step core and legal taps.
import {GameSimulation, HZ, isOpen, MAX_LEVEL} from '../src/core/simulation.ts';
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';

const frequencies=[30,60,120];
const bands={intro:[0,1],peaked:[.10,.35],threshold:[.35,.55],breather:[.50,.65]};
const smartFloor={intro:1,peaked:.85,threshold:.95,breather:.95};
const levels=[], strategies=[];
let maxReset=0;
function rng(seed){
  return n=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.floor(seed/4294967296*n);
  };
}

// Read only the two visible heads and first three rows. Prefer a direct
// match. If both heads are buried, expose the closest one in 1–2 taps.
// Random ties, no solution table, no future colors or lookahead into hidden rows.
function plan(s,open){
  if(s.level===1)return open;
  for(let depth=0;depth<=2;depth++){
    const matches=s.board.filter(t=>t.row<=depth && s.lanes.some(q=>q[0]===t.color));
    const good=open.filter(t=>matches.some(m=>depth===0 ? m.id===t.id : t.row===0 && t.col===m.col));
    if(good.length)return good;
  }
  return open;
}
function validateStock(s){
  for(const c of [0,1,2,3,4]){
    const demand=s.board.reduce((n,t)=>n+(t.color===c?t.cap:0),0);
    assert.equal(s.lanes.flat().filter(x=>x===c).length,demand);
  }
  assert(s.board.every(t=>[4,6,8].includes(t.cap) && t.color>=0 && t.color<5));
  assert(s.lanes.flat().every(c=>c>=0 && c<5));
}
function run(level,hz,seed,mode,steps=null){
  const sim=new GameSimulation(level);
  const s=sim.state, random=rng(seed), count=s.lanes[0].length+s.lanes[1].length;
  const path=[], seals=[];
  let due=0, wins=0, jams=0, peakSlots=0, blocks=0;
  sim.onEvent=e=>{
    if(e.kind==='win')wins++;
    if(e.kind==='jammed')jams++;
    if(e.kind==='snap'){
      assert.equal(e.order.cap,e.order.filled);
      if(steps)seals.push([e.order.id,s.elapsed,s.tick,s.combo,s.rush]);
    }
  };
  while(s.status==='playing'){
    if(s.board.length && s.elapsed>=due && (!steps || s.elapsed%4===0) && s.orders.length<5){
      const feeding=mode==='smart' && s.level>1 &&
        s.orders.some(o=>o.sent<o.cap && s.lanes.some(q=>q[0]===o.color));
      if(feeding)due=s.elapsed+8;
      else{
        const open=s.board.filter(t=>isOpen(s,t));
        assert(open.length,'closed board');
        let pick;
        if(steps)pick=open.find(t=>t.id===steps[path.length]);
        else{
          if(random(5)===0){
            const wrong=s.board.find(t=>t.row<s.rows && !isOpen(s,t));
            if(wrong){assert(!sim.applyAction(wrong.id));blocks++;}
          }
          if(random(9)===0)s.speed=3-s.speed;
          const choices=mode==='smart'?plan(s,open):open;
          pick=choices[random(choices.length)];
        }
        assert(pick && sim.applyAction(pick.id),'invalid tap at '+level+'/'+path.length);
        path.push(pick.id);
        peakSlots=Math.max(peakSlots,s.orders.length);
        due=s.elapsed+(steps?HZ:12+4*random(31));
      }
    }
    sim.tick(1/hz);
    assert(s.elapsed<HZ*100,'timeout in '+level);
    assert(s.orders.length<=5);
  }
  const won=s.status==='won';
  assert.equal(wins+jams,1,'single terminal event');
  assert.equal(wins,+won);
  assert.equal(s.served+s.orders.length+s.board.length,s.total);
  assert.equal(s.pearls+s.lanes[0].length+s.lanes[1].length,count);
  assert.equal(s.flights.length,0);
  if(won){
    assert.equal(s.served,s.total);
    assert.equal(s.pearls,count);
  }else{
    assert.equal(s.status,'jammed');
    assert.equal(s.orders.length,5);
    assert(s.orders.every(o=>o.sealed<0 && !s.lanes.some(q=>q[0]===o.color)));
    const before=performance.now();
    const retry=new GameSimulation(level).state;
    maxReset=Math.max(maxReset,performance.now()-before);
    assert.equal(retry.status,'playing');
    assert(retry.board.some(t=>isOpen(retry,t)));
  }
  return {won,path,seals,peakSlots,blocks,elapsed:s.elapsed,score:s.score,peak:s.peak,rushes:s.rushes};
}
const bad=[];
for(let level=1;level<=MAX_LEVEL;level++){
  const s=new GameSimulation(level).state;
  validateStock(s);
  const waveTier=s.waveTier;
  let weakWins=0,smartWins=0,solution,alternate,jamPath,blocked=0;
  for(let i=0;i<500;i++){
    const seed=level*10000+i;
    const weak=run(level,frequencies[i%3],seed,'weak');
    const smart=run(level,frequencies[i%3],seed+1000000,'smart');
    blocked+=weak.blocks+smart.blocks;
    weakWins+=Number(weak.won);
    smartWins+=Number(smart.won);
    if(!weak.won && (!jamPath||weak.path.length<jamPath.length))jamPath=weak.path;
    if(smart.won){
      if(!solution)solution=smart.path;
      else if(!alternate && smart.path[0]!==solution[0])alternate=smart.path;
    }
  }
  assert(solution && (level===1 || jamPath));
  const steady=run(level,30,0,'replay',solution);
  assert(steady.won);
  for(const hz of frequencies.slice(1))assert.deepEqual(run(level,hz,0,'replay',solution),steady);
  if(jamPath)for(const hz of frequencies)assert(!run(level,hz,0,'replay',jamPath).won);
  const seconds=steady.elapsed/HZ;
  assert(seconds>=15 && seconds<=45);
  const weakWinRate=weakWins/500,smartWinRate=smartWins/500;
  const [lo,hi]=bands[waveTier];
  const pass=weakWinRate>=lo && weakWinRate<=hi && smartWinRate>=smartFloor[waveTier];
  if(!pass)bad.push(level);
  if([1,11,21,30].includes(level)){
    assert(alternate);
    const other=run(level,60,0,'replay',alternate);
    assert(other.won);
    assert.notDeepEqual(other.seals,steady.seals);
    strategies.push({level,firstPicks:[solution[0],alternate[0]],distinctOrder:true});
  }
  console.log(pass?'PASS':'FAIL',level,waveTier,weakWinRate,smartWinRate,seconds.toFixed(2));
  levels.push({level,waveTier,trays:s.total,pearls:s.lanes.flat().length,flavors:new Set(s.lanes.flat()).size,
    weakTrials:500,weakWins,weakWinRate,smartTrials:500,smartWins,smartWinRate,
    explicitFailures:1000-weakWins-smartWins,deadlocks:0,blockedInputs:blocked,solvable:true,
    solution,jamPath:jamPath??[],steadySec:+seconds.toFixed(2),peak:steady.peak,rushes:steady.rushes,
    maxConcurrent:steady.peakSlots,hzIdentical:true,singleSettlement:true});
}
const rates=levels.slice(1).map(l=>l.weakWinRate);
const lv2_10_weak_avg=rates.slice(0,9).reduce((n,x)=>n+x,0)/9;
const turns=[],peaks=[];
for(let i=1;i<rates.length-1;i++){
  const a=rates[i]-rates[i-1],b=rates[i+1]-rates[i];
  if(a*b<0 && Math.min(Math.abs(a),Math.abs(b))>=.05){
    turns.push(i+2);
    if(a<0)peaks.push(i+2);
  }
}
const waveReversals=turns.length;
console.log({bad,lv2_10_weak_avg,waveReversals,turns,peaks,maxReset});
assert.deepEqual(bad,[]);
assert(lv2_10_weak_avg<=.48 && waveReversals>=8 && peaks.length>=8 && maxReset<300);
const report={
  levels, strategies, frequencies, deterministicWins:levels.length, deadlocks:0,crashes:0,
  weakTrials:15000,smartTrials:15000,weakWins:levels.reduce((n,l)=>n+l.weakWins,0),
  smartWins:levels.reduce((n,l)=>n+l.smartWins,0),bands,smartFloor,
  waveReversals,turns,peaks,lv2_10_weak_avg,maxCoreRetryMs:+maxReset.toFixed(4),
  definition:'Turn = sign change with adjacent differences >= 5 percentage points. Peaks count only local weak-rate minima. A full stalled dock ends in a retryable loss, never an indefinite wait.',
  policy:'Weak chooses uniformly among visible open trays. Smart waits for committed pours, then matches a head or uncovers it from up to two rows behind. Ties random. Both vary cadence, speed and blocked taps.',
  seed:'level * 10000 + trial (0..499), smart adds 1000000',
  replay:'Tap tray ids in solution order at 1x, first at t=0, then after 120 elapsed ticks or when a slot opens (polling every 4 ticks to align input timestamps across refresh rates). jamPath replays a five-slot loss under the same conditions.'
};
mkdirSync('qa_report',{recursive:true});
writeFileSync('qa_report/solver_report.json',JSON.stringify(report,null,2)+'\n');
console.log('PASS',levels.length,'solutions, 30,000 runs');
