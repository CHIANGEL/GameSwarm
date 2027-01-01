// Run from games/026-hexa-cascade after sourcing scripts/env.sh in the repository root.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {create, place, top, run, match, suggest, tileCount} from '../src/core/simulation.ts';
import {Cascade} from '../src/core/cascade.ts';

const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const bundle='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.js'));
const solver='qa_report/solver_report.json';
const routes=JSON.parse(readFileSync(solver));
const jsSha256=sha(bundle);
assert.equal(jsSha256,routes.jsSha256);
const seed=0x26cadd12;
let r=seed;
function rand(n){
  r^=r<<13;r^=r>>>17;r^=r<<5;
  return Math.floor((r>>>0)*n/4294967296);
}
const counts=()=>[0,0,0,0,0];
function add(arr,pile){
  for(let i=0;i<pile.length;i++)arr[pile[i]]++;
}
function inventory(c){
  const seen=counts();
  for(const lists of [c.piles,c.state.queues.flat()])for(const pile of lists)add(seen,pile);
  return seen;
}
const counter=()=>({idle:0,drop:0,fly:0,clear:0,deal:0,finale:0});
function stats(){return {games:0,won:0,lost:0,levelsWon:0,levelsLost:0,frames:0,accepted:counter(),rejected:counter(),overlap:0,
  sameFrame:0,rejectedFlightSource:0,rejectedFlightTarget:0,transfers:0,fullPops:0,refills:0,shuffles:0};}
const campaign=stats(),zen=stats();
const passes=100,zenGames=60,zenMoves=100;
const result={jsSha256,solverSha256:sha(solver),seed,passes,zenGames,zenMoves,
  method:'xorshift32. Each level has 10 scripted solution runs, 40 uniform random runs and 50 randomized matching runs. Zen mixes both random policies and chases the largest immediate match until a refill in every fifth run. Inputs every 12–85 ms with occasional same-frame bursts. Each frame advances 7–49 ms at 1x or 2x. Check each color, whole-run pops and magnetic groups, score, rejected input immutability and ordered serial replay.',
  campaign,zen};
const wins=new Set(),losses=new Set();
let where,history;
function game(level,round,infinite){
  const t=infinite?zen:campaign;
  const initial=create(level,infinite), c=new Cascade(initial), serial=create(level,infinite);
  const balance=inventory(c), events=[];
  const guided=!infinite && round%10===0;
  const preferMatch=round%10>=6 || round%10===1;
  const route=routes.levels[level-1].solution;
  let cleared=0,processed=0,frame=0,next=0,ms=0,overlap=0;
  history=[];
  where={level,round,zen:infinite,gameSeed:r>>>0,frame};
  function audit(){
    const seen=inventory(c);
    for(let i=0;i<5;i++)assert.equal(seen[i],balance[i]);
    assert.equal(c.score,cleared);
    if(!infinite)assert.equal(seen[0]+seen[1]+seen[2]+seen[3]+seen[4]+cleared,serial.goal);
    assert.equal(c.overlapping,overlap);
    if(!c.track.current){
      assert.equal(c.locked.size,0);
      assert.deepEqual(c.piles,serial.board);
      assert.equal(c.score,serial.score);
      assert.equal(processed,events.length);
    }
  }
  function reject(slot,at){
    const before=JSON.stringify([c,[...c.locked]]);
    assert.equal(c.submit(slot,at),false);
    assert.equal(JSON.stringify([c,[...c.locked]]),before);
    t.rejected[c.track.current?.kind||'idle']++;
  }
  function attempt(){
    const now=c.track.current;
    const live=serial.status==='playing';
    const slots=serial.tray.flatMap((pile,i)=>pile.length?[i]:[]);
    const slot=slots[rand(slots.length)]??0;
    if(now && live){
      if(now.kind==='fly'){
        assert(c.locked.has(now.from)&&c.locked.has(now.at));
        reject(slot,now.from); t.rejectedFlightSource++;
        reject(slot,now.at); t.rejectedFlightTarget++;
      }else reject(slot,now.kind==='deal'?now.additions[0].at:now.at);
    }
    if(!live || infinite && serial.moves>=zenMoves)return;
    const available=c.available();
    const taken=serial.board.findIndex(p=>p.length);
    if(taken>=0 && !now)reject(slot,taken);
    if(!available.length){assert(now);return;}
    let s=slot,a=available[rand(available.length)];
    if(guided){
      [s,a]=route[serial.moves];
      if(!available.includes(a))return;
    }else if(infinite && round%5===0 && !serial.refills){
      ({slot:s,at:a}=suggest(serial));
      if(!available.includes(a))return;
    }else if(preferMatch){
      const matching=[];
      for(const i of slots)for(const cell of available)if(match(serial,i,cell))matching.push([i,cell]);
      if(matching.length)[s,a]=matching[rand(matching.length)];
    }
    if(!rand(8))reject(4,a);
    assert(!c.locked.has(a) && !c.piles[a].length && !serial.board[a].length);
    history.push([frame,s,a]);
    const trace=place(serial,s,a);
    assert(trace.length && trace[0].kind==='drop');
    events.push(...trace.slice(1));
    assert(c.submit(s,a));
    if(now){t.overlap++;overlap++;}
    t.accepted[now?.kind||'idle']++;
    if(infinite)add(balance,serial.queues[s].at(-1));
    assert.deepEqual(c.state,serial);
    assert.deepEqual(c.piles[a],trace[0].stack);
    audit();
  }
  while((infinite?serial.moves<zenMoves:serial.status==='playing')||c.track.current){
    assert(++frame<=30000);
    where.frame=frame;
    if(ms>=next){
      attempt();
      if(rand(12)===0){
        const count=serial.moves;
        attempt();
        if(count<serial.moves)t.sameFrame++;
      }
      next=ms+12+rand(74);
    }
    const dt=7+rand(43);
    ms+=dt;
    const current=c.track.current;
    if(current){
      if(current.kind==='fly'){
        assert.equal(top(c.piles[current.from]),current.color);
        assert.equal(run(c.piles[current.from]),current.count);
      }
      c.advance(dt*(rand(4)===0?2:1)/1000,e=>{
        if(e.kind!=='drop')assert.deepEqual(e,events[processed++]);
        if(e.kind==='finale'){
          assert(!infinite && !c.state.tray.some(a=>a.length));
          assert(!c.piles.some(a=>a.includes(e.color)));
          balance[e.color]-=e.count;
          cleared+=e.count;
        }
        if(e.kind==='fly'){
          assert.equal(top(c.piles[e.at]),e.color);
          t.transfers++;
        }
      },e=>{
        if(e.kind==='clear'){
          assert(e.count>=10 && top(c.piles[e.at])!==e.color);
          balance[e.color]-=e.count;
          assert(balance[e.color]>=0);
          cleared+=e.count;
          t.fullPops++;
        }
        if(e.kind==='deal')for(const a of e.additions)add(balance,a.stack);
      });
    }
    audit();
  }
  assert.deepEqual(c.state,serial);
  assert.equal(c.score,serial.score);
  assert.equal(c.locked.size,0);
  assert.deepEqual(c.piles,serial.board);
  assert.equal(processed,events.length);
  t.frames+=frame;t.games++;t.refills+=serial.refills;t.shuffles+=serial.shuffles;
  if(infinite){
    assert.equal(serial.moves,zenMoves);assert.equal(serial.status,'playing');
  }else{
    if(guided)assert.equal(serial.status,'won');
    assert.equal(serial.remainingTiles,tileCount(serial));
    if(serial.status==='won'){
      assert.equal(serial.remainingTiles,0);assert.equal(serial.score,serial.goal);t.won++;wins.add(level);
    }else{
      assert.equal(serial.status,'lost');assert(serial.board.every(p=>p.length));t.lost++;losses.add(level);
    }
  }
}
try{
  for(let l=1;l<=30;l++)for(let n=0;n<passes;n++)game(l,n,false);
  for(let n=0;n<zenGames;n++)game(30,n,true);
  campaign.levelsWon=wins.size;campaign.levelsLost=losses.size;
  assert.equal(wins.size,30);assert(losses.size>=29);
  for(const t of [campaign,zen]){
    for(const k of ['fly','clear'])assert(t.accepted[k]>0 && t.rejected[k]>0);
    assert(t.sameFrame>0);
  }
  assert(zen.shuffles>0 && zen.refills>0 && zen.rejected.deal>0 && zen.accepted.deal>0);
  assert.equal(jsSha256,sha(bundle));
  result.passed=true;
  console.log(result);
  writeFileSync('qa_report/random_concurrency.json',JSON.stringify(result,null,2)+'\n');
}catch(err){
  console.error(where,history,err,result);
  process.exitCode=1;
}
