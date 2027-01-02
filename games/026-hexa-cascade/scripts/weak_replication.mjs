// A second implementation of the weak player. Deliberately independent from
// planner.choices, its tie-breaking code, and the calibration LCG.
import {create, field, place, top, run, stars} from '../src/core/simulation.ts';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Worker,parentPort,workerData} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import assert from 'node:assert/strict';

export const bands={intro:[0,1],peaked:[.15,.32],threshold:[.35,.50],breather:[.52,.62]};
const runs=2000;
export function replicate(level){
  const seed=(20270101 ^ Math.imul(level,2654435761))>>>0;
  let a=seed;
  const pick=n=>{
    a=(a+0x6D2B79F5)|0;
    let t=a;
    t=Math.imul(t ^ t>>>15,t|1);
    t^=t+Math.imul(t ^ t>>>7,t|61);
    return Math.floor(((t ^ t>>>14)>>>0)*n/4294967296);
  };
  const {around}=field(level);
  const initial=create(level), waveTier=initial.waveTier;
  const [lo,hi]=bands[waveTier];
  const distribution=[0,0,0,0];
  let total=0,packed=0;
  for(let i=0;i<runs;i++){
    const game=create(level);
    while(game.status==='playing'){
      assert(game.moves<initial.moveLimit);
      const open=[];
      for(let at=0;at<game.board.length;at++)if(!game.board[at].length)open.push(at);
      const viable=[];
      for(let slot=0;slot<4;slot++){
        const color=top(game.tray[slot]);
        let high=0,best=[];
        for (const at of open){
          let touch=0;
          for(const other of around[at])if(top(game.board[other])===color)touch+=run(game.board[other]);
          if(touch>high){high=touch;best=[at];}
          else if(touch && touch===high)best.push(at);
        }
        if(high)viable.push({slot,best});
      }
      let slot,at;
      assert(open.length>0);
      if(viable.length){
        const group=viable[pick(viable.length)];
        slot=group.slot;
        at=group.best[pick(group.best.length)];
      }else{
        const index=pick(4*open.length);
        slot=Math.floor(index/open.length);
        at=open[index%open.length];
      }
      const before=game.score;
      const steps=place(game,slot,at);
      assert(steps.length && steps[0].kind==='drop');
      let cleared=0;
      for(const step of steps)if(step.kind==='clear'){
        assert(step.count>=10);
        cleared+=step.count;
      }
      assert.equal(game.score,before+cleared);
      assert(game.queues.every(q=>q.length===3));
    }
    const full=game.moves<initial.moveLimit;
    if(full){
      assert(game.board.every(stack=>stack.length));
      packed++;
    }
    const n=full?0:stars(game);
    assert.equal(game.status,n?'won':'lost');
    distribution[n]++;
    total+=game.score;
  }
  const wins=runs-distribution[0],rate=wins/runs;
  return {level,waveTier,seed,wins,runs,rate,inBand:rate>=lo && rate<=hi,mean:total/runs,
    pass2Rate:(distribution[2]+distribution[3])/runs,pass3Rate:distribution[3]/runs,packed};
}

export function summarize(levels){
  const mean=rows=>Number((rows.reduce((sum,v)=>sum+v.wins,0)/(runs*rows.length)).toFixed(6));
  const tiers=Object.fromEntries(Object.entries(bands).slice(1).map(([tier,goal])=>{
    const subset=levels.filter(row=>row.waveTier===tier);
    const rates=subset.map(row=>row.rate);
    return [tier,{goal,count:subset.length,min:Math.min(...rates),max:Math.max(...rates),mean:mean(subset)}];
  }));
  const minimumSwing=.07, turningPoints=[];
  for(let i=1;i<levels.length-1;i++){
    const left=levels[i].wins-levels[i-1].wins,right=levels[i+1].wins-levels[i].wins;
    if(left*right<0 && Math.min(Math.abs(left),Math.abs(right))>=Math.round(minimumSwing*runs))turningPoints.push(levels[i].level);
  }
  const data={description:'Additional headless campaign runs excluded from the standard 500 + 500 trials.',
    policy:'Pick a matching column uniformly, then the socket with the largest sum of matching exposed runs. Break ties uniformly. No match means a uniform draw over legal pairs. Singletons consume a draw.',
    seed:'Mulberry32, one stream per level. Initial seed = (20270101 ^ Math.imul(level,2654435761)) >>> 0.',
    games:levels.length*runs,lv2_10_weak_avg:mean(levels.slice(0,9)),lv2_30_weak_avg:mean(levels),tiers,minimumSwing,
    lv2_30_weak_pass2_avg:levels.reduce((sum,v)=>sum+v.pass2Rate,0)/levels.length,
    lv2_30_weak_pass3_avg:levels.reduce((sum,v)=>sum+v.pass3Rate,0)/levels.length,
    waveReversals:turningPoints.length,turningPoints,allInBand:levels.every(row=>row.inBand)};
  assert(data.allInBand && data.lv2_10_weak_avg<=.45 && data.waveReversals>=18);
  assert(data.lv2_30_weak_pass2_avg<.12 && data.lv2_30_weak_pass3_avg<=.02);
  return data;
}

// Distribute whole levels. No worker shares a random stream with another.
export async function parallel(url,ids){
  const count=Math.min(ids.length,availableParallelism());
  const batches=Array.from({length:count},(_,i)=>ids.filter((_,j)=>j%count===i));
  const rows=await Promise.all(batches.map(workerData=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(url),{workerData});
    worker.once('message',resolve);
    worker.once('error',reject);
  })));
  return rows.flat().sort((a,b)=>a.level-b.level);
}

const direct=process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href;
if(direct && parentPort){
  parentPort.postMessage(workerData.map(replicate));
}else if(direct){
  const checksum=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
  const js=readdirSync('dist/assets').filter(f=>f.endsWith('.js'));
  assert.equal(js.length,1);
  const target='dist/assets/'+js[0],jsSha256=checksum(target);
  const levels=await parallel(import.meta.url,Array.from({length:29},(_,i)=>i+2));
  const data=summarize(levels);
  assert.equal(checksum(target),jsSha256);
  console.log(data);
  writeFileSync((process.env.QA_OUT||'qa_report')+'/weak_replication.json',JSON.stringify({jsSha256,...data,levels},null,2)+'\n');
}
