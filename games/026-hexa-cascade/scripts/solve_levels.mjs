import { create, place, run, field, top, suggest, Timeline, duration } from '../src/core/simulation.ts';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

let seed=260331;
const pick=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
const chips=board=>board.reduce((v,a)=>v+a.length,0);
const trials=500;
function check(game,slot,at) {
  const start=chips(game.board)+game.tray[slot].length+game.score;
  const steps=place(game,slot,at);
  assert(steps.length && game.board.some(a=>!a.length));
  if (steps.at(-1).kind!=='deal') assert.equal(chips(game.board)+game.score,start);
  for (const [i,a] of game.board.entries()) {
    assert(run(a)<10);
    if(a.length) for(const j of field(game.level).around[i]) assert(top(a)!==top(game.board[j]));
  }
  assert(game.tray.every(a=>a.length>=2 && a.length<=5));
  return steps;
}
function replay(level,hz) {
  const game=create(level);
  let elapsed=0, error=0;
  const path=[],events=[];
  // Reconstruct what a consumer sees using only trace events, including refills.
  const piles=game.board.map(a=>[...a]);
  let popped=0,transferred=0;
  while(game.status==='playing') {
    assert(game.moves<100);
    const {slot,at}=suggest(game);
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
  return {game,path,events,elapsed,error};
}
const levels=[];
for(let level=1;level<=30;level++) {
  const {game,path,events,elapsed}=replay(level,30);
  for (const hz of [60,120]) {
    const test=replay(level,hz);
    assert.deepEqual([test.game,test.path,test.events],[game,path,events]);
  }
  let moves=0, max=0, recoveries=0,wins=0;
  for(let i=0;i<trials;i++) {
    const s=create(level);
    while (s.status==='playing') {
      assert(s.moves<500);
      const legal=s.board.flatMap((a,j)=>a.length?[]:[j]);
      check(s,pick(3),legal[pick(legal.length)]);
    }
    assert.equal(s.status,'won');
    wins++;
    moves+=s.moves;
    recoveries+=s.shuffles;
    max=Math.max(max,s.moves);
  }
  levels.push({level,goal:game.goal,seed:create(level).seed,solution:path,score:game.score,bestChain:game.bestChain,
    moves:game.moves,estimatedSecondsAtOneSecondPerDrag:+(elapsed+game.moves).toFixed(2),
    hz:[30,60,120],randomWins:wins,randomMeanMoves:+(moves/trials).toFixed(2),randomMaxMoves:max,packedPairsRecovered:recoveries});
  console.log(level,game.moves,game.bestChain,levels.at(-1).estimatedSecondsAtOneSecondPerDrag,levels.at(-1).randomMeanMoves);
}
const comparisons=[1,9,18,30].map(l=>levels[l-1].moves<levels[l-1].randomMeanMoves);
assert(comparisons.every(Boolean));
let restartMaxMs=0;
for(let i=0;i<1000;i++) {
  const t=performance.now(); create(i%30+1);
  restartMaxMs=Math.max(restartMaxMs,performance.now()-t);
}
assert(restartMaxMs<300);
const zen=create(30,true);
for(let i=0;i<2000;i++) {
  const {slot,at}=suggest(zen);check(zen,slot,at);
}
assert.equal(zen.status,'playing');
const report={solved:levels.length,randomGames:levels.length*trials,randomSeed:260331,randomPolicy:'uniform tray and empty cell',deadlocks:0,
  crashes:0,frameCheck:'identical move, trace and end state at 30/60/120 Hz, max one tick overshoot per move',
  coreRestartMaxMs:restartMaxMs,zenMoves:zen.moves,greedyBeatsRandomAt:[1,9,18,30],levels};
mkdirSync('qa_report',{recursive:true});
writeFileSync('qa_report/solver_report.json',JSON.stringify(report,null,2)+'\n');
