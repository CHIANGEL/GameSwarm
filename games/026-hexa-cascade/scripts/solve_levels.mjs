import { create, place, run, field, top, suggest, Timeline, duration } from '../src/core/simulation.ts';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import { choices, spaces, plan, after } from '../src/core/planner.ts';
import { levels as layouts } from '../src/core/levels.ts';

let seed;
const pick=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
const chips=board=>board.reduce((v,a)=>v+a.length,0);
const trials=500;
function check(game,slot,at) {
  const start=chips(game.board)+game.tray[slot].length+game.score;
  const steps=place(game,slot,at);
  assert(steps.length);
  if(game.status==='playing') assert(spaces(game)>0);
  if(game.status==='lost') assert(!game.zen && game.level>1 && !spaces(game) && game.score<game.goal);
  if(game.status==='won') assert(!game.zen && game.score>=game.goal);
  if(game.level>1 && !game.zen) assert(!game.refills && !game.shuffles);
  if (steps.at(-1).kind!=='deal') assert.equal(chips(game.board)+game.score,start);
  for (const [i,a] of game.board.entries()) {
    assert(run(a)<10);
    if(a.length) for(const j of field(game.level,game.zen).around[i]) assert(top(a)!==top(game.board[j]));
  }
  assert(game.tray.every(a=>a.length>=2 && a.length<=5));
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
          assert.equal(top(piles[step.at]),step.color);
          assert.equal(run(piles[step.from]),step.count);
          assert.equal(top(piles[step.from]),step.color);
          piles[step.at].push(...piles[step.from].splice(-step.count));
          transferred+=step.count;
        } else if(step.kind==='clear'){
          assert.equal(top(piles[step.at]),step.color);
          assert.equal(run(piles[step.at]),step.count);
          assert(step.count>=10);
          piles[step.at].length-=step.count;
          popped+=step.count;
        } else {
          step.board.forEach((a,i)=>{
            if(piles[i].length) assert.deepEqual(piles[i],a);
            piles[i]=[...a];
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
  assert(s.board.concat(s.tray).flat().every(c=>c>=0&&c<5));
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
const tolerance=22;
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

const bands={intro:[0,1,0],peaked:[.10,.35,.85],threshold:[.35,.55,.95],breather:[.50,.65,.95]};
const levels=[];
assert.equal(new Set(layouts.map(l=>l.board)).size,30);
for(let level=1;level<=layouts.length;level++){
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
  levels.push({level,waveTier,goal:game.goal,seed:dealSeed,weakWinRate,smartWinRate,inBand,
    weak,smart,solution:path,bridge,score:game.score,bestChain:game.bestChain,moves:game.moves,
    estimatedSecondsAtOneSecondPerDrag:+(elapsed+game.moves).toFixed(2),hz:[30,60,120]});
}
const mean=a=>+(a.reduce((n,v)=>n+v,0)/a.length).toFixed(5);
const sequence=levels.slice(1).map(l=>l.weakWinRate);
const changes=sequence.map((x,i)=>x-sequence[i-1]);
// Only count turning points where BOTH slopes exceed 7 percentage points.
const turns=changes.flatMap((x,i)=>x*changes[i+1]<0 && Math.min(Math.abs(x),Math.abs(changes[i+1]))>=.07 ? [i+2]:[]);
const peaks=turns.filter(l=>changes[l-2]<0);
const lv2_10_weak_avg=mean(sequence.slice(0,9));
const tierCounts=Object.fromEntries(Object.keys(bands).map(t=>[t,levels.filter(l=>l.waveTier===t).length]));
assert.deepEqual(tierCounts,{intro:1,peaked:13,threshold:10,breather:6});
assert(peaks.length>=8 && lv2_10_weak_avg<=.48);
let restartMaxMs=0;
for(let i=0;i<1000;i++) {
  const t=performance.now();create(i%30+1);
  restartMaxMs=Math.max(restartMaxMs,performance.now()-t);
}
assert(restartMaxMs<300);
const zen=create(30,true);
for(let i=0;i<2000;i++) {
  const {slot,at}=suggest(zen);check(zen,slot,at);
}
assert.equal(zen.status,'playing');
const report={solved:levels.length,deterministicSolvable:levels.length,deadlocks:0,crashes:0,
  trialsPerStrategyPerLevel:trials,weakGames:levels.length*trials,smartGames:levels.length*trials,
  weakPolicy:'Uniform matching rack slot, then largest touching same-color group, random ties. Uniform fallback if no matches.',
  smartPolicy:'Two visible rack stacks, score + open spaces + chain. Random choice within '+tolerance+' points of best. No solution lookup.',
  lossPolicy:'Packed below target is a loss. Verify exact restart for every loss. No retries counted as wins.',
  solutionFormat:'[zero-based rack slot, zero-based row-major socket]. null direct clear count means socket initially occupied.',
  tierCounts,lv2_10_weak_avg,lv2_30_weak_avg:mean(sequence),lv2_30_smart_avg:mean(levels.slice(1).map(l=>l.smartWinRate)),
  waveReversals:turns.length,turningPoints:turns,minimumSwing:.07,difficultyPeaks:peaks,
  frameCheck:'identical move, trace and end state at 30/60/120 Hz, max one tick overshoot per move',
  coreRestartMaxMs:restartMaxMs,zenMoves:zen.moves,levels};
mkdirSync('qa_report',{recursive:true});
writeFileSync('qa_report/solver_report.json',JSON.stringify(report,null,2)+'\n');
console.log({lv2_10_weak_avg,waveReversals:turns.length,peaks});
assert(levels.every(row=>row.inBand),'Tier violation');
