import {create,place,run,field,top,suggest,stars,Timeline,duration,tileCount,queueCount} from '../src/core/simulation.ts';
import {Cascade} from '../src/core/cascade.ts';
import {choices,spaces,plan,after,tolerance,review} from '../src/core/planner.ts';
import {levels as layouts} from '../src/core/levels.ts';
import {bands,replicate,summarize,parallel} from './weak_replication.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {parentPort,workerData} from 'node:worker_threads';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const trials=500;
let seed;
const pick=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);

function weak(s){
  const all=choices(s),matches=all.filter(m=>m.touch);
  if(!matches.length)return all[pick(all.length)];
  const slots=[...new Set(matches.map(m=>m.slot))];
  const chosen=slots[pick(slots.length)];
  const same=matches.filter(m=>m.slot===chosen);
  const high=Math.max(...same.map(m=>m.size));
  const best=same.filter(m=>m.size===high);
  return best[pick(best.length)];
}

// Both policies see the same generated deal. Neither uses star targets, the
// optimal route or an oracle for future arrivals. Run the two distributions
// before picking thresholds. Cache only action rankings at identical prefixes.
function sample(level,smart){
  seed=260331+level*7919+(smart?2000000:0);
  const startSeed=seed,cache=new Map(),distinct=new Set(),games=[];
  for(let i=0;i<trials;i++){
    const s=create(level),path=[];
    let key='';
    while(s.status==='playing'){
      assert(spaces(s)>0 && s.moves<s.moveLimit);
      let move;
      if(!smart)move=weak(s);
      else{
        if(!cache.has(key)){
          const ranked=plan(s);
          cache.set(key,ranked.filter(x=>x.value>=ranked[0].value-tolerance));
        }
        const list=cache.get(key);
        move=list[pick(list.length)];
      }
      const {slot,at}=move;
      path.push([slot,at]);
      key+=String.fromCharCode(1+slot*64+at);
      check(s,slot,at);
    }
    distinct.add(key);
    games.push({score:s.score,path,packed:s.moves<s.moveLimit});
  }
  return {startSeed,games,distinctPaths:distinct.size};
}

// Rank partial boards by real clears, how many exposed chips can be fed by
// current heads, and space to manoeuvre. At budget exhaustion ONLY score counts.
function rank(s,bias){
  if(s.moves===s.moveLimit)return s.score;
  const {around}=field(s.level);
  let open=0,reachable=0,hidden=0;
  const heads=s.tray.map(top);
  for(let i=0;i<s.board.length;i++){
    const a=s.board[i];
    if(!a.length){open++;continue;}
    const n=run(a);
    hidden+=a.length-n;
    if(heads.includes(top(a)) && around[i].some(j=>!s.board[j].length))reachable+=n;
  }
  return s.score+Math.min(open,5)*1.4+bias*reachable-.2*hidden;
}

// All nodes at one depth have consumed the same number of seeded arrivals.
// Keep all layers, including covered colours, and order within each column.
function key(s){
  let result='';
  for(const a of s.board)result+=String.fromCharCode(5,...a);
  for(const q of s.queues)for(const a of q)result+=String.fromCharCode(6,...a);
  return result;
}
function beam(level,width,bias,matchingOnly,prefix=[]){
  const first=create(level);
  for(const pair of prefix)assert(place(first,...pair).length);
  let nodes=[{state:first,path:prefix}],expanded=0;
  for(let step=prefix.length;step<first.moveLimit;step++){
    const candidates=[];
    for(const node of nodes){
      const options=choices(node.state);
      const matching=matchingOnly?options.filter(m=>m.touch):[];
      for(const m of matching.length?matching:options){
        const state=after(node.state,m);
        expanded++;
        if(state.status==='lost'&&state.moves<state.moveLimit)continue;
        candidates.push({state,parent:node,m,value:rank(state,bias)});
      }
    }
    candidates.sort((a,b)=>b.value-a.value);
    const seen=new Set();
    nodes=[];
    for(const {state,m,parent} of candidates){
      const hash=key(state);
      if(seen.has(hash))continue;
      seen.add(hash);
      nodes.push({state,path:[...parent.path,[m.slot,m.at]]});
      if(nodes.length===width)break;
    }
  }
  const best=nodes[0];
  return {width,bias,matchingOnly,fixedMoves:prefix.length,expanded,score:best?.state.score??0,path:best?.path};
}

function search(level,games){
  const directed=create(level),path=[];
  while(directed.status==='playing'){
    const {slot,at}=plan(directed)[0];
    path.push([slot,at]);
    assert(place(directed,slot,at).length);
  }
  const route={score:directed.score,path,packed:path.length<directed.moveLimit};
  const incumbent=[route,...games].filter(g=>!g.packed).sort((a,b)=>b.score-a.score)[0];
  const guided=level===1?[[1,9],[1,0]]:[];
  const beams=[
    beam(level,48,.46,true,guided),
    beam(level,96,.20,false,guided),
    beam(level,64,.38,false,incumbent.path.slice(0,-6)),
  ];
  if(level===1)beams.push(beam(level,96,.32,false));
  const best=[...beams,incumbent].sort((a,b)=>b.score-a.score)[0];
  return {optScore:best.score,optRoute:best.path,planScore:route.packed?0:route.score,planningRoute:route.path,
    bestBaseline:incumbent.score,beams:beams.map(({path,...stats})=>stats)};
}

const pass=(games,n)=>games.reduce((v,g)=>v+(!g.packed && g.score>=n?1:0),0)/games.length;
function calibrate(level,opt,weak,smart){
  const tier=layouts[level-1].waveTier;
  const [lo,hi]=bands[tier];
  const target=level===1?.965:(lo+hi)/2;
  function choose(min,max,penalty){
    let result,least=Infinity;
    for(let n=Math.ceil(min*opt);n<=Math.floor(max*opt);n++){
      const cost=penalty(n,pass(weak,n),pass(smart,n));
      if(cost<least){result=n;least=cost;}
    }
    return result;
  }
  const star1=choose(level===1?.54:.68,level===1?.78:.8,(n,w,p)=>
    Math.abs(w-target)+4*Math.max(0,.96-p));
  const star2=choose(Math.max(.83,star1/opt+.065),.89,(n,w,p)=>
    Math.abs(p-.55)+3*Math.max(0,w-.09));
  const star3=choose(.94,.98,(n,w)=>Math.abs(n/opt-.96)+8*Math.max(0,w-.012));
  return {star1,star2,star3,optScore:opt};
}

export function measure(level){
  const weak=sample(level,false),smart=sample(level,true);
  const result=search(level,[...weak.games,...smart.games]);
  const thresholds=calibrate(level,result.optScore,weak.games,smart.games);
  return {result,thresholds,weak,smart};
}

function totals(game){
  const counts=[0,0,0,0,0];
  for(const pile of game.board)for(const c of pile)counts[c]++;
  for(const q of game.queues)for(const pile of q)for(const c of pile)counts[c]++;
  return counts;
}

function check(game,slot,at){
  const before=totals(game),score=game.score;
  const original=game.board.map(a=>a.slice());
  const [head,second,third]=game.queues[slot];
  const steps=place(game,slot,at);
  assert(steps.length && steps[0].kind==='drop');
  assert.deepEqual(steps[0].stack,head);
  const queue=game.queues[slot];
  assert(queue[0]===second && queue[1]===third);
  assert(game.queues.length===4 && game.queues.every((q,i)=>q.length===3 && q[0]===game.tray[i] && q[2].length));
  for(const c of queue[2])before[c]++;

  // Replay the raw trace on a copy. Prove conservation per colour (including
  // the generated tail), full-run pops and zero credit for anything else.
  let cleared=0;
  for(const e of steps){
    const a=original[e.at];
    if(e.kind==='drop')a.push(...e.stack);
    if(e.kind==='fly'){
      assert.equal(e.count,run(original[e.from]));
      assert.equal(e.color,top(original[e.from]));
      assert.equal(e.color,top(a));
      a.push(...original[e.from].splice(-e.count));
    }
    if(e.kind==='clear'){
      assert(e.count>=10 && top(a)===e.color && run(a)===e.count);
      a.splice(-e.count);
      assert(top(a)!==e.color);
      cleared+=e.count;
      before[e.color]-=e.count;
    }
    if(e.kind==='deal'){
      assert(game.zen);
      for(const item of e.additions){
        original[item.at]=item.stack.slice();
        for(const c of item.stack)before[c]++;
      }
    }
  }
  assert.equal(score+cleared,game.score);
  assert.deepEqual(totals(game),before);
  assert.deepEqual(game.board,original);
  const {around}=field(game.level,game.zen);
  let mass=0;
  for(let i=0;i<original.length;i++){
    const pile=original[i];
    if(!pile.length)continue;
    mass+=pile.length;
    assert(run(pile)<10);
    for(const j of around[i])assert(top(original[j])!==top(pile));
  }
  if(!game.zen){
    assert(!game.refills && !game.shuffles);
    assert.equal(game.remainingTiles,mass);
    assert(game.moves<=game.moveLimit);
    const expected=game.moves===game.moveLimit?(game.score>=game.star1?'won':'lost'):spaces(game)?'playing':'lost';
    assert.equal(game.status,expected);
  }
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
  if(level===1){
    assert.deepEqual(solution.slice(0,2),[[1,9],[1,0]]);
    assert.equal(first.clears,4);
    assert.equal(first.maxPop,14);
  }
  return {initialSpaces:spaces(initial),moves,reusesColumn:first.slot===second.slot,
    secondCovered:!!initial.board[second.at].length,secondPlayedFirstClears:direct};
}

function concurrent(level,path,expected){
  let baseline;
  const results=[];
  for(const hz of [30,60,120]){
    const s=create(level),c=new Cascade(s);
    let frames=0,accepted=0,blocked=0,midair=0,issued=tileCount(s);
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
          issued+=s.queues[slot][2].length;
          accepted++;
        }
      }
      c.advance(1/hz,e=>{if(e.kind!=='drop')trace.push(e);});
      const visible=totals({...s,board:c.piles});
      assert(c.score<=s.score);
      assert.equal(visible.reduce((a,b)=>a+b,0)+c.score,issued);
      assert(++frames<200*hz);
    }
    assert(midair>0 && blocked>0);
    assert.deepEqual(s,expected);
    assert.deepEqual(c.piles,s.board);
    assert(!c.locked.size && c.score===s.score && c.maxPop===s.maxPop);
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
    s.queues[0][0]=[2,...Array(incoming).fill(0)];
    s.tray=s.queues.map(q=>q[0]);
    s.remainingTiles=s.board[8].length;
    const c=new Cascade(s);
    assert(c.submit(0,9));
    while(c.track.current)c.advance(1/60);
    assert.deepEqual(c.piles[9],[2]);
    assert.equal(c.score,merged);
    assert.equal(c.pops.length,1);
    return {merged,cleared:c.score,sameColorLeft:0,buriedPreserved:true};
  });
}

// A stress path is useful for the browser test even if none of the 500 greedy
// runs packed. Do not count stress play in either distribution.
function fill(level){
  seed=98701+level;
  let result;
  for(let trial=0;trial<100;trial++){
    const s=create(level),path=[];
    while(s.status==='playing'){
      const options=choices(s);
      const min=Math.min(...options.map(m=>m.touch));
      const worst=options.filter(m=>m.touch===min);
      const {slot,at}=worst[pick(worst.length)];
      path.push([slot,at]);
      place(s,slot,at);
    }
    if(path.length<s.moveLimit && (!result || path.length<result.length))result=path;
    if(path.length===layouts[level-1].holes)break;
  }
  assert(result,'No packed route on '+level);
  return result;
}

function stats(initial,data){
  const {startSeed,games,distinctPaths}=data;
  const mean=games.reduce((n,g)=>n+g.score,0)/trials;
  const meanMoves=games.reduce((n,g)=>n+g.path.length,0)/trials;
  const distribution=[0,0,0,0];
  for(const g of games)distribution[g.packed?0:stars(initial,g.score)]++;
  const wins=trials-distribution[0];
  const packed=games.filter(g=>g.packed).sort((a,b)=>a.path.length-b.path.length);
  const lossPath=packed[0]?.path??null;
  return {startSeed,distinctPaths,meanMoves,wins,losses:trials-wins,packed:packed.length,
    short:trials-wins-packed.length,mean,distribution,pass1Rate:wins/trials,pass2Rate:(distribution[2]+distribution[3])/trials,
    pass3Rate:distribution[3]/trials,lossPath};
}
function witnesses(initial,weak,smart,optRoute){
  const names=['short','one','two','three'];
  const samples={};
  for(const g of [...smart.games,...weak.games])if(!g.packed)samples[names[stars(initial,g.score)]]=g.path;
  samples.three=optRoute;
  const sampleScores={};
  for(const [n,name] of names.entries()){
    const s=create(initial.level);
    for(const pair of samples[name])check(s,...pair);
    assert.equal(s.moves,s.moveLimit);
    assert.equal(stars(s),n);
    assert.equal(s.status,n?'won':'lost');
    assert.deepEqual(place(s,0,0),[]);
    sampleScores[name]=s.score;
  }
  return {samples,sampleScores};
}

function validateReview(level,path){
  const view=review(create(level),path.map(([slot,at])=>({slot,at})));
  assert(view.examples.length>0 && view.examples.length<=2);
  const game=create(level);
  for(const {slot,at} of view.route)check(game,slot,at);
  assert.deepEqual(game,view.outcome);
  assert.notEqual(game.status,'lost');
}

function testLevel(level){
  const spec=layouts[level-1];
  const {waveTier,seed:dealSeed,moveLimit,star1,star2,star3,optScore}=spec;
  const initial=create(level);
  assert.equal(initial.board.length,field(level).cells.length);
  assert(initial.queues.every(q=>q.length===3) && initial.queues.length===4);
  assert(totals(initial).every(n=>n>0));
  assert(initial.board.concat(initial.queues.flat()).flat().every(c=>c>=0&&c<5));
  for(const [i,pile] of initial.board.entries())if(pile.length)
    assert(field(level).around[i].every(j=>top(initial.board[j])!==top(pile)));
  assert(level===1?moveLimit>=12 && moveLimit<=14:moveLimit>=16 && moveLimit<=24);
  const {result,thresholds,weak:rawWeak,smart:rawSmart}=measure(level);
  assert.deepEqual(thresholds,{star1,star2,star3,optScore},'Stale calibration on '+level);
  assert(result.planScore>=star1 && star1<star2 && star2<star3 && star3<=optScore);
  const {game,path,events,elapsed}=replay(level,30,result.optRoute);
  assert.equal(game.score,optScore);
  assert.equal(stars(game),3);
  for(const hz of [60,120]){
    const test=replay(level,hz,path);
    assert.deepEqual([test.game,test.path,test.events],[game,path,events]);
  }
  const bridge=opening(level,path);
  const weak=stats(initial,rawWeak),smart=stats(initial,rawSmart);
  weak.lossPathSource=weak.lossPath?'weak trial':'separate board-fill stress test';
  if(!weak.lossPath)weak.lossPath=fill(level);
  const packed=create(level);
  for(const pair of weak.lossPath)check(packed,...pair);
  assert.equal(packed.status,'lost');
  assert(!spaces(packed) && packed.moves<moveLimit);
  const {samples,sampleScores}=witnesses(initial,rawWeak,rawSmart,path);
  validateReview(level,samples.short);
  validateReview(level,weak.lossPath);
  assert.deepEqual(initial,create(level));
  const weakWinRate=weak.pass1Rate,smartWinRate=smart.pass1Rate;
  const independentWeak=replicate(level);
  const [lo,hi]=bands[waveTier];
  const inBand=weakWinRate>=lo && weakWinRate<=hi && smartWinRate>=.92 && independentWeak.inBand;
  const midCascade=concurrent(level,path,game);
  const pops=events.flat().filter(e=>e.kind==='clear').map(e=>e.count);
  assert.equal(game.maxPop,Math.max(...pops));
  assert.equal(game.score,pops.reduce((sum,n)=>sum+n,0));
  console.log(level,waveTier,weakWinRate,smartWinRate,independentWeak.rate,star1,star2,star3,optScore,inBand?'ok':'OUT');
  return {level,waveTier,seed:dealSeed,moveLimit,star1,star2,star3,...result,samples,sampleScores,
    weakMean:weak.mean,weakPass1Rate:weakWinRate,weakPass2Rate:weak.pass2Rate,weakPass3Rate:weak.pass3Rate,
    smartMean:smart.mean,smartPass1Rate:smartWinRate,smartPass2Rate:smart.pass2Rate,smartPass3Rate:smart.pass3Rate,
    boardRemaining:game.remainingTiles,queuesRemaining:queueCount(game),queueLengths:game.queues.map(q=>q.length),
    maxPop:game.maxPop,pops,remainingTiles:game.remainingTiles,colorCounts:totals(initial),midCascade,goal:game.goal,
    weakWinRate,smartWinRate,inBand,weak,smart,independentWeak,solution:path,bridge,score:game.score,
    bestChain:game.bestChain,moves:game.moves,estimatedSecondsAtOneSecondPerDrag:+(elapsed+game.moves).toFixed(2),hz:[30,60,120]};
}

if(parentPort){
  parentPort.postMessage(workerData.map(testLevel));
}else if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const dir=process.env.QA_OUT||'qa_report';
  const js=readdirSync('dist/assets').filter(f=>f.endsWith('.js'));
  assert.equal(js.length,1);
  const checksum=()=>createHash('sha256').update(readFileSync('dist/assets/'+js[0])).digest('hex');
  const jsSha256=checksum();
  assert.equal(new Set(layouts.map(l=>l.seed)).size,30);
  const levels=await parallel(import.meta.url,layouts.map((_,i)=>i+1));
  const campaign=levels.slice(1);
  const mean=a=>+(a.reduce((n,v)=>n+v,0)/a.length).toFixed(5);
  const sequence=campaign.map(l=>l.weakWinRate);
  const changes=campaign.map((row,i)=>row.weak.wins-campaign[i-1]?.weak.wins);
  const turns=changes.flatMap((x,i)=>x*changes[i+1]<0 && Math.min(Math.abs(x),Math.abs(changes[i+1]))>=.07*trials?[i+2]:[]);
  const peaks=turns.filter(l=>changes[l-2]<0);
  const lv2_10_weak_avg=mean(sequence.slice(0,9));
  const tierCounts=Object.fromEntries(Object.keys(bands).map(t=>[t,levels.filter(l=>l.waveTier===t).length]));
  assert.deepEqual(tierCounts,{intro:1,peaked:13,threshold:10,breather:6});
  assert(turns.length>=18 && peaks.length>=8 && lv2_10_weak_avg<=.45);
  assert(levels.every(row=>row.inBand),'Tier violation');
  const independentWeak=summarize(campaign.map(l=>l.independentWeak));
  let restartMaxMs=0;
  for(let i=0;i<1000;i++){
    const t=performance.now();create(i%30+1);
    restartMaxMs=Math.max(restartMaxMs,performance.now()-t);
  }
  assert(restartMaxMs<150);
  const zen=create(30,true);
  for(let i=0;i<2000;i++){
    const {slot,at}=suggest(zen);check(zen,slot,at);
  }
  assert.equal(zen.status,'playing');
  const report={jsSha256,fullRun:overflow(),solved:levels.length,deterministicSolvable:levels.length,deadlocks:0,crashes:0,
    trialsPerStrategyPerLevel:trials,weakGames:levels.length*trials,smartGames:levels.length*trials,
    weakPolicy:'Uniform matching column, then largest touching same-color group, random ties. Uniform fallback if no matches.',
    smartPolicy:'Two moves including the visible successor of the same lane, score + open spaces + chain. Random choice within '+tolerance+' points of best. No solution lookup.',
    search:'Best score found, not an exhaustive upper bound. Full budget beams of width 48 (matching moves) and 96 (all moves), width 64 last-six refinement of best sampled or planned route. Also run unrestricted and guided openings on level one.',
    calibration:'Minimize distance to the midpoint of each weak band while protecting 96% smart wins. Two stars target 55% smart and penalize weak rates above 9%. Three stars target 96% of the best score. Search integer thresholds within the specified percentage bands.',
    lossPolicy:'Board full before move budget expires, or insufficient real clears after the last move. No retries counted as wins.',
    solutionFormat:'[zero-based column, zero-based row-major socket]. solution aliases optRoute. samples.short finishes below one star. weak.lossPath is the board-full witness with source specified separately.',
    tierCounts,lv2_10_weak_avg,lv2_30_weak_avg:mean(sequence),lv2_30_smart_avg:mean(campaign.map(l=>l.smartWinRate)),
    lv2_30_weak_pass2_avg:mean(campaign.map(l=>l.weakPass2Rate)),lv2_30_weak_pass3_avg:mean(campaign.map(l=>l.weakPass3Rate)),
    lv2_30_smart_pass2_avg:mean(campaign.map(l=>l.smartPass2Rate)),lv2_30_smart_pass3_avg:mean(campaign.map(l=>l.smartPass3Rate)),
    waveReversals:turns.length,turningPoints:turns,minimumSwing:.07,difficultyPeaks:peaks,independentWeak,
    frameCheck:'identical moves, trace and end state at 30/60/120 Hz, max one tick overshoot per move',
    coreRestartMaxMs:restartMaxMs,zenMoves:zen.moves,levels};
  assert(report.lv2_30_weak_pass2_avg<.12 && report.lv2_30_weak_pass3_avg<=.02);
  assert.equal(checksum(),jsSha256);
  mkdirSync(dir,{recursive:true});
  writeFileSync(dir+'/solver_report.json',JSON.stringify(report,null,2)+'\n');
  console.log({lv2_10_weak_avg,waveReversals:turns.length,peaks});
}
