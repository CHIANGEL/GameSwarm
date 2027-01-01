import { create, place, run, field, top, suggest, Timeline, duration, tileCount } from '../src/core/simulation.ts';
import { Cascade } from '../src/core/cascade.ts';
import { createHash } from 'node:crypto';
import { readFileSync,readdirSync } from 'node:fs';
import {Worker,parentPort,workerData} from 'node:worker_threads';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import { choices, spaces, plan, after } from '../src/core/planner.ts';
import { levels as layouts } from '../src/core/levels.ts';

let seed;
const pick=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
function totals(game){
  const counts=[0,0,0,0,0];
  for(const pile of [...game.board,...game.tray,...game.deck])for(const c of pile)counts[c]++;
  return counts;
}
const trials=500;
function check(game,slot,at) {
  const before=totals(game);
  const steps=place(game,slot,at);
  assert(steps.length);
  if(game.status==='playing') assert(spaces(game)>0);
  if(game.status==='lost') assert(!game.zen && !spaces(game) && game.score<game.goal);
  if(game.status==='won') assert(!game.zen && game.score===game.goal && !tileCount(game) && !game.remainingTiles);
  if(game.level>1 && !game.zen) assert(!game.refills && !game.shuffles);
  if(!game.zen){
    assert.equal(tileCount(game),game.remainingTiles);
    assert.equal(game.score+game.remainingTiles,game.goal);
    for(const step of steps)if(step.kind==='clear'){
      assert.equal(step.count,10);
      before[step.color]-=10;
    }
    assert.deepEqual(totals(game),before);
  }
  for (const [i,a] of game.board.entries()) {
    assert(run(a)<10);
    if(a.length) for(const j of field(game.level,game.zen).around[i]) assert(top(a)!==top(game.board[j]));
  }
  assert(game.tray.length===3);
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
          assert.equal(step.count,10);
          piles[step.at].length-=step.count;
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
  assert.equal(s.tray.length,3);
  assert(totals(s).every(n=>n>0 && n%10===0));
  assert(s.board.concat(s.tray,s.deck).flat().every(c=>c>=0&&c<5));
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
    return {slot,at,color,touch,clears:s.combo,spaces:spaces(s)};
  });
  const [first,second]=moves;
  const initial=create(level);
  const direct=initial.board[second.at].length ? null : after(initial,second).combo;
  if(level>1){
    assert(first.slot!==second.slot && Math.max(first.touch,second.touch)>=2);
    assert(second.clears>=3 && second.clears<=5 && second.spaces>=3);
    assert(direct===null || direct+2<=second.clears);
  } else assert(first.clears>=4);
  return {initialSpaces:spaces(initial),moves,secondPlayedFirstClears:direct};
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
const tolerance=9;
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
      assert(visible.every(n=>n%10===0));
      assert.equal(visible.reduce((a,b)=>a+b,0)+c.score,s.goal);
      assert(++frames<200*hz);
    }
    assert(midair>0 && blocked>0);
    assert.deepEqual(s,expected);
    assert.deepEqual(c.piles,s.board);
    assert(!c.locked.size && c.score===s.goal);
    if(baseline)assert.deepEqual(trace,baseline);
    baseline=trace;
    results.push({hz,accepted,midair,rejectedConflicts:blocked,remainingTiles:s.remainingTiles});
  }
  return results;
}

// A 12-run must leave two on its landing cell, available for the next ten.
function overflow(){
  const s=create();
  s.board=s.board.map(()=>[]);
  s.board[8]=Array(7).fill(0);
  s.tray=[Array(5).fill(0),Array(4).fill(0),Array(4).fill(0)];
  s.deck=[];
  s.goal=s.remainingTiles=20;
  const c=new Cascade(s);
  assert(c.submit(0,9));
  while(c.track.current)c.advance(1/60);
  assert.deepEqual(c.piles[9],[0,0]);
  assert.equal(c.score,10);
  assert(c.submit(1,8) && c.submit(2,10));
  while(c.track.current)c.advance(1/60);
  assert.equal(c.score,20);
  assert(!tileCount(s) && s.status==='won');
  return {merged:12,cleared:10,retained:2,finalRemaining:tileCount(s)};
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
  return {level,waveTier,remainingTiles:game.remainingTiles,colorCounts:totals(create(level)),midCascade,goal:game.goal,seed:dealSeed,weakWinRate,smartWinRate,inBand,
    weak,smart,solution:path,bridge,score:game.score,bestChain:game.bestChain,moves:game.moves,
    estimatedSecondsAtOneSecondPerDrag:+(elapsed+game.moves).toFixed(2),hz:[30,60,120]};
}
if(parentPort){
  parentPort.postMessage(workerData.map(testLevel));
}else{
assert.equal(new Set(layouts.map(l=>l.board)).size,30);
const batches=Array.from({length:6},(_,i)=>layouts.flatMap((_,j)=>j%6===i?[j+1]:[]));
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
assert(turns.length>=20 && peaks.length>=8 && lv2_10_weak_avg<=.48);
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
const report={jsSha256,exact10:overflow(),fullClears:levels.filter(l=>!l.remainingTiles).length,solved:levels.length,deterministicSolvable:levels.length,deadlocks:0,crashes:0,
  trialsPerStrategyPerLevel:trials,weakGames:levels.length*trials,smartGames:levels.length*trials,
  weakPolicy:'Uniform matching rack slot, then largest touching same-color group, random ties. Uniform fallback if no matches.',
  smartPolicy:'Two visible rack stacks, score + open spaces + chain. Random choice within '+tolerance+' points of best. No solution lookup.',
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
