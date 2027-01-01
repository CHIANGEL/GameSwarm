import { create, place, run, field, top, suggest, Timeline, duration, tileCount, queueCount } from '../src/core/simulation.ts';
import { Cascade } from '../src/core/cascade.ts';
import { createHash } from 'node:crypto';
import { readFileSync,readdirSync } from 'node:fs';
import {Worker,parentPort,workerData} from 'node:worker_threads';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import { choices, spaces, plan, after, tolerance } from '../src/core/planner.ts';
import { levels as layouts } from '../src/core/levels.ts';

let seed;
const pick=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
function totals(game){
  const counts=[0,0,0,0,0];
  for(const pile of [...game.board,...game.queues.flat()])for(const c of pile)counts[c]++;
  return counts;
}
const trials=500;
function check(game,slot,at) {
  const before=totals(game);
  const original=game.board.map(a=>a.slice());
  const lengths=game.queues.map(q=>q.length);
  const steps=place(game,slot,at);
  assert(steps.length);
  if(game.status==='playing') assert(spaces(game)>0);
  if(game.status==='lost') assert(!game.zen && queueCount(game)>0 && !spaces(game) && game.score<game.goal);
  if(game.status==='won') assert(!game.zen && !queueCount(game) && game.score===game.goal && !tileCount(game) && !game.remainingTiles);
  if(game.level>1 && !game.zen) assert(!game.refills && !game.shuffles);
  if(!game.zen){
    assert.equal(tileCount(game),game.remainingTiles);
    assert.equal(game.score+game.remainingTiles,game.goal);
    for(const step of steps)if(step.kind==='clear'||step.kind==='finale'){
      before[step.color]-=step.count;
    }
    assert.equal(queueCount(game)+game.moves,game.initialStacks);
    assert(game.queues.every((q,i)=>q.length===lengths[i]-Number(slot===i)));
    assert.deepEqual(totals(game),before);
  }
  for (const [i,a] of game.board.entries()) {
    assert(run(a)<10);
    if(a.length) for(const j of field(game.level,game.zen).around[i]) assert(top(a)!==top(game.board[j]));
  }
  // Reconstruct every move independently. Compare the entire exposed run
  // before the event, including overflows on arbitrary Monte Carlo routes.
  for(const e of steps){
    const a=e.kind==='deal'?undefined:original[e.at];
    if(e.kind==='drop')a.push(...e.stack);
    if(e.kind==='fly')a.push(...original[e.from].splice(-e.count));
    if(e.kind==='clear'){
      assert(e.count>=10 && top(a)===e.color && run(a)===e.count);
      a.splice(-e.count);
      assert(top(a)!==e.color);
    }
    if(e.kind==='deal')for(const item of e.additions)original[item.at]=item.stack.slice();
    if(e.kind==='finale'){
      assert(!queueCount(game) && !game.zen && e.count>0);
      let n=0;
      for(let i=0;i<original.length;i++){
        const count=original[i].length;
        original[i]=original[i].filter(c=>c!==e.color);
        n+=count-original[i].length;
      }
      assert.equal(n,e.count);
    }
  }
  assert.deepEqual(original,game.board);
  assert(game.tray.length===4 && game.queues.length===4);
  assert(game.tray.every((head,i)=>head.length?head===game.queues[i][0]:!game.queues[i].length));
  return steps;
}
function replay(level,hz,witness) {
  const game=create(level);
  let elapsed=0, error=0;
  const path=[],events=[];
  // Reconstruct what a consumer sees using only trace events, including refills.
  const piles=game.board.map(a=>[...a]);
  let popped=0,transferred=0;
  while(game.status==='playing') {
    assert(game.moves<100);
    const [slot,at]=witness[game.moves];
    path.push([slot,at]);
    const steps=check(game,slot,at);
    const track=new Timeline(steps);
    const seconds=steps.reduce((sum,step)=>sum+duration(step),0);
    let frames=0;
    const view=[];
    while (track.current) {
      track.advance(1/hz,step=>{
        view.push(step);
        if(step.kind==='drop'){
          assert.equal(piles[step.at].length,0);
          piles[step.at]=[...step.stack];
        } else if(step.kind==='fly'){
          if(piles[step.at].length)assert.equal(top(piles[step.at]),step.color);
          assert.equal(run(piles[step.from]),step.count);
          assert.equal(top(piles[step.from]),step.color);
          piles[step.at].push(...piles[step.from].splice(-step.count));
          transferred+=step.count;
        } else if(step.kind==='clear'){
          assert.equal(top(piles[step.at]),step.color);
          assert(run(piles[step.at])>=10);
          assert.equal(step.count,run(piles[step.at]));
          piles[step.at].length-=step.count;
          popped+=step.count;
        } else if(step.kind==='finale'){
          for(let i=0;i<piles.length;i++)piles[i]=piles[i].filter(c=>c!==step.color);
          popped+=step.count;
        } else {
          step.additions.forEach(({at,stack})=>{
            assert(!piles[at].length);
            piles[at]=[...stack];
          });
        }
      });
      assert(++frames < hz*60);
    }
    assert.deepEqual(view,steps);
    assert.deepEqual(piles,game.board);
    assert.equal(popped,game.score);
    assert.equal(transferred,game.flips);
    error=Math.max(error,Math.abs(frames/hz-seconds));
    assert(error<=1/hz+1e-8);
    elapsed+=seconds;
    events.push(view);
  }
  assert.equal(game.status,"won");
  assert.deepEqual(path,witness);
  return {game,path,events,elapsed,error};
}
function solve(level) {
  const s=create(level),path=[];
  assert.equal(s.board.length,field(level).cells.length);
  assert.equal(s.tray.length,4);
  assert(s.queues.every(q=>q.length>=3));
  assert(totals(s).every(n=>n>0));
  assert(s.board.concat(s.queues.flat()).flat().every(c=>c>=0&&c<5));
  for(const [i,pile] of s.board.entries()) if(pile.length)
    assert(field(level).around[i].every(j=>top(s.board[j])!==top(pile)));
  while(s.status==='playing'){
    assert(s.moves<100);
    const {slot,at}=level===1?suggest(s):plan(s)[0];
    path.push([slot,at]);
    check(s,slot,at);
  }
  assert.equal(s.status,'won');
  return path;
}

function opening(level,solution){
  const s=create(level);
  const moves=solution.slice(0,2).map(([slot,at])=>{
    const {touch}=choices(s).find(m=>m.slot===slot && m.at===at);
    const color='RBYPG'[top(s.tray[slot])];
    check(s,slot,at);
    return {slot,at,color,touch,maxPop:s.maxPop,clears:s.combo,spaces:spaces(s)};
  });
  const [first,second]=moves;
  const initial=create(level);
  const direct=first.slot===second.slot || initial.board[second.at].length ? null : after(initial,second).combo;
  if(level>1){
    assert(Math.max(first.touch,second.touch)>=2);
    assert(second.clears>=3 && second.maxPop>=12);
  } else assert(first.clears>=4 && first.maxPop>=12);
  return {initialSpaces:spaces(initial),moves,reusesColumn:first.slot===second.slot,
    secondCovered:!!initial.board[second.at].length,secondPlayedFirstClears:direct};
}

// Greedy player picks a playable colour, then grabs the biggest immediate
// match for that stack. No simulation of newly uncovered chips.
function weak(s){
  const all=choices(s);
  const matches=all.filter(m=>m.touch);
  if(!matches.length)return all[pick(all.length)];
  const slots=[...new Set(matches.map(m=>m.slot))];
  const chosen=slots[pick(slots.length)];
  const same=matches.filter(m=>m.slot===chosen);
  const high=Math.max(...same.map(m=>m.size));
  const best=same.filter(m=>m.size===high);
  return best[pick(best.length)];
}

function sample(level,smart){
  seed=260331+level*7919+(smart?2000000:0);
  const startSeed=seed, initial=create(level);
  let wins=0, total=0, lossPath;
  const paths=new Set(),cache=new Map();
  for(let i=0;i<trials;i++){
    const s=create(level),path=[];
    let key='';
    while(s.status==='playing'){
      assert(s.moves<500 && spaces(s)>0);
      let move;
      if(!smart)move=weak(s);
      else {
        // Cache only the action rankings for identical prefixes of this deal.
        // The choice, state transitions and outcome are evaluated every run.
        if(!cache.has(key)){
          const ranked=plan(s);
          cache.set(key,ranked.filter(x=>x.value>=ranked[0].value-tolerance));
        }
        const candidates=cache.get(key);
        move=candidates[pick(candidates.length)];
      }
      const {slot,at}=move;
      path.push([slot,at]);
      key+=String.fromCharCode(1+slot*64+at);
      check(s,slot,at);
    }
    paths.add(key);
    total+=s.moves;
    if(s.status==='won') wins++;
    else {
      assert.equal(s.status,'lost');
      assert(!choices(s).length);
      assert.deepEqual(create(level),initial);
      if(!lossPath || path.length<lossPath.length) lossPath=path;
    }
  }
  return {startSeed,wins,losses:trials-wins,distinctPaths:paths.size,meanMoves:total/trials,lossPath};
}

function concurrent(level,path,expected){
  let baseline;
  const results=[];
  for(const hz of [30,60,120]){
    const s=create(level),c=new Cascade(s);
    let frames=0,accepted=0,blocked=0,midair=0;
    const trace=[];
    // Offer the next solution move every 100 ms, including during flights.
    while(accepted<path.length || c.track.current){
      if(accepted<path.length && frames%(hz/10)===0){
        const [slot,at]=path[accepted];
        const moving=c.track.current?.kind;
        if(c.locked.size){
          const locked=c.locked.values().next().value;
          assert(!c.submit(slot,locked));
          blocked++;
        }
        if(c.submit(slot,at)){
          if(moving==='fly'||moving==='clear')midair++;
          accepted++;
        }
      }
      c.advance(1/hz,e=>{if(e.kind!=='drop')trace.push(e);});
      const visible=totals({...s,board:c.piles});
      assert(c.score<=s.score);
      assert.equal(visible.reduce((a,b)=>a+b,0)+c.score,s.goal);
      assert(++frames<200*hz);
    }
    assert(midair>0 && blocked>0);
    assert.deepEqual(s,expected);
    assert.deepEqual(c.piles,s.board);
    assert(!c.locked.size && c.score===s.goal && c.bonus===s.bonus && c.maxPop===s.maxPop);
    if(baseline)assert.deepEqual(trace,baseline);
    baseline=trace;
    results.push({hz,accepted,midair,rejectedConflicts:blocked,remainingTiles:s.remainingTiles});
  }
  return results;
}

// Leave a contrasting buried chip under the run. It must survive the pop.
function overflow(){
  return [10,12,16,18,22].map(merged=>{
    const s=create();
    s.board=s.board.map(()=>[]);
    s.board[8]=Array(merged>18?0:Math.floor(merged/2)).fill(0);
    const incoming=merged-s.board[8].length;
    s.queues=[[[2,...Array(incoming).fill(0)]],[[1]],[[3]],[[4]]];
    s.tray=s.queues.map(q=>q[0]);
    s.goal=s.remainingTiles=tileCount(s);
    const c=new Cascade(s);
    assert(c.submit(0,9));
    while(c.track.current)c.advance(1/60);
    assert.deepEqual(c.piles[9],[2]);
    assert.equal(c.score,merged);
    assert.equal(c.pops.length,1);
    return {merged,cleared:c.score,sameColorLeft:0,buriedPreserved:true};
  });
}

const bands={intro:[0,1,0],peaked:[.10,.35,.95],threshold:[.35,.55,.95],breather:[.50,.65,.95]};
function testLevel(level){
  const {waveTier,seed:dealSeed}=layouts[level-1];
  const solution=solve(level);
  const {game,path,events,elapsed}=replay(level,30,solution);
  for(const hz of [60,120]){
    const test=replay(level,hz,solution);
    assert.deepEqual([test.game,test.path,test.events],[game,path,events]);
  }
  const bridge=opening(level,solution);
  const weak=sample(level,false), smart=sample(level,true);
  const weakWinRate=weak.wins/trials,smartWinRate=smart.wins/trials;
  const [lo,hi,floor]=bands[waveTier];
  const inBand=weakWinRate>=lo && weakWinRate<=hi && smartWinRate>=floor;
  console.log(level,waveTier,weakWinRate,smartWinRate,smart.distinctPaths,game.moves,inBand?'ok':'OUT');
  const midCascade=concurrent(level,path,game);
  const finale=events.flat().filter(e=>e.kind==='finale');
  const pops=events.flat().filter(e=>e.kind==='clear').map(e=>e.count);
  const finaleSeconds=+finale.reduce((n,e)=>n+e.seconds,0).toFixed(4);
  assert.equal(finaleSeconds,1.6);
  assert.equal(game.maxPop,Math.max(...pops));
  assert.equal(game.bonus,25*finale.length);
  return {level,waveTier,boardRemaining:game.board.flat().length,queuesRemaining:queueCount(game),
    queueLengths:create(level).queues.map(q=>q.length),maxPop:game.maxPop,pops,
    finale:finale.map(({color,count})=>({color,count})),bonus:game.bonus,finaleSeconds,remainingTiles:game.remainingTiles,colorCounts:totals(create(level)),midCascade,goal:game.goal,seed:dealSeed,weakWinRate,smartWinRate,inBand,
    weak,smart,solution:path,bridge,score:game.score,bestChain:game.bestChain,moves:game.moves,
    estimatedSecondsAtOneSecondPerDrag:+(elapsed+game.moves).toFixed(2),hz:[30,60,120]};
}
if(parentPort){
  parentPort.postMessage(workerData.map(testLevel));
}else{
assert.equal(new Set(layouts.map(l=>l.board)).size,30);
const batches=Array.from({length:10},(_,i)=>layouts.flatMap((_,j)=>j%10===i?[j+1]:[]));
const levels=(await Promise.all(batches.map(ids=>new Promise((resolve,reject)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:ids});
  worker.once('message',resolve);
  worker.once('error',reject);
})))).flat().sort((a,b)=>a.level-b.level);
const mean=a=>+(a.reduce((n,v)=>n+v,0)/a.length).toFixed(5);
const sequence=levels.slice(1).map(l=>l.weakWinRate);
const changes=sequence.map((x,i)=>x-sequence[i-1]);
// Only count turning points where BOTH slopes exceed 7 percentage points.
const turns=changes.flatMap((x,i)=>x*changes[i+1]<0 && Math.min(Math.abs(x),Math.abs(changes[i+1]))>=.07 ? [i+2]:[]);
const peaks=turns.filter(l=>changes[l-2]<0);
const lv2_10_weak_avg=mean(sequence.slice(0,9));
const tierCounts=Object.fromEntries(Object.keys(bands).map(t=>[t,levels.filter(l=>l.waveTier===t).length]));
assert.deepEqual(tierCounts,{intro:1,peaked:13,threshold:10,breather:6});
assert(turns.length>=18 && peaks.length>=8 && lv2_10_weak_avg<=.48);
let restartMaxMs=0;
for(let i=0;i<1000;i++) {
  const t=performance.now();create(i%30+1);
  restartMaxMs=Math.max(restartMaxMs,performance.now()-t);
}
assert(restartMaxMs<150);
const zen=create(30,true);
for(let i=0;i<2000;i++) {
  const {slot,at}=suggest(zen);check(zen,slot,at);
}
assert.equal(zen.status,'playing');
const file='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.js'));
const jsSha256=createHash('sha256').update(readFileSync(file)).digest('hex');
const report={jsSha256,fullRun:overflow(),fullClears:levels.filter(l=>!l.remainingTiles).length,solved:levels.length,deterministicSolvable:levels.length,deadlocks:0,crashes:0,
  trialsPerStrategyPerLevel:trials,weakGames:levels.length*trials,smartGames:levels.length*trials,
  weakPolicy:'Uniform matching rack slot, then largest touching same-color group, random ties. Uniform fallback if no matches.',
  smartPolicy:'Two moves including the visible successor of the same lane, score + open spaces + chain. Random choice within '+tolerance+' points of best. No solution lookup.',
  lossPolicy:'Packed with stacks left is a loss. Verify exact restart for every loss. No retries counted as wins.',
  solutionFormat:'[zero-based rack slot, zero-based row-major socket]. null direct clear count means socket initially occupied.',
  tierCounts,lv2_10_weak_avg,lv2_30_weak_avg:mean(sequence),lv2_30_smart_avg:mean(levels.slice(1).map(l=>l.smartWinRate)),
  waveReversals:turns.length,turningPoints:turns,minimumSwing:.07,difficultyPeaks:peaks,
  frameCheck:'identical move, trace and end state at 30/60/120 Hz, max one tick overshoot per move',
  coreRestartMaxMs:restartMaxMs,zenMoves:zen.moves,levels};
mkdirSync('qa_report',{recursive:true});
writeFileSync('qa_report/solver_report.json',JSON.stringify(report,null,2)+'\n');
console.log({lv2_10_weak_avg,waveReversals:turns.length,peaks});
assert(levels.every(row=>row.inBand),'Tier violation');
}
