import {create, field, place, top, run, tileCount} from '../src/core/simulation.ts';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const checksum=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const js=readdirSync('dist/assets').filter(f=>f.endsWith('.js'));
assert.equal(js.length,1);
const target='dist/assets/'+js[0], jsSha256=checksum(target);
const bands={peaked:[.1,.35],threshold:[.35,.55],breather:[.5,.65]};
const runs=2000,levels=[];
for (let level=2;level<=30;level++) {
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
  const moves=initial.deck.length+initial.tray.length;
  const [lo,hi]=bands[waveTier];
  let wins=0;
  for(let i=0;i<runs;i++){
    const game=create(level);
    while(game.status==='playing'){
      assert(game.moves<moves);
      const tray=[],open=[];
      for(let at=0;at<game.board.length;at++)if(!game.board[at].length)open.push(at);
      const viable=[];
      for(let slot=0;slot<3;slot++){
        if(!game.tray[slot].length)continue;
        tray.push(slot);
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
      assert(open.length*tray.length>0);
      if(viable.length){
        const group=viable[pick(viable.length)];
        slot=group.slot;
        at=group.best[pick(group.best.length)];
      }else{
        const index=pick(tray.length*open.length);
        slot=tray[Math.floor(index/open.length)];
        at=open[index%open.length];
      }
      const steps=place(game,slot,at);
      assert(steps.length && steps[0].kind==='drop');
      for(const step of steps)if(step.kind==='clear')assert.equal(step.count,10);
      assert.equal(game.remainingTiles,tileCount(game));
      assert.equal(game.remainingTiles+game.score,initial.goal);
    }
    if(game.status==='won'){
      assert.equal(game.remainingTiles,0);
      assert.equal(game.moves,moves);
      wins++;
    }else{
      assert.equal(game.status,'lost');
      assert(game.board.every(stack=>stack.length) && game.moves<moves);
    }
  }
  const rate=wins/runs;
  const entry={level,waveTier,seed,wins,runs,rate,inBand:rate>=lo && rate<=hi};
  console.log(level,waveTier,rate,entry.inBand);
  levels.push(entry);
}
const mean=rows=>Number((rows.reduce((sum,v)=>sum+v.wins,0)/(runs*rows.length)).toFixed(6));
const tiers=Object.fromEntries(Object.entries(bands).map(([tier,goal])=>{
  const subset=levels.filter(row=>row.waveTier===tier);
  const rates=subset.map(row=>row.rate);
  return [tier,{goal,count:subset.length,min:Math.min(...rates),max:Math.max(...rates),mean:mean(subset)}];
}));
const minimumSwing=.07, turningPoints=[];
for(let i=1;i<levels.length-1;i++){
  const left=levels[i].wins-levels[i-1].wins,right=levels[i+1].wins-levels[i].wins;
  if(left*right<0 && Math.min(Math.abs(left),Math.abs(right))>=Math.round(minimumSwing*runs))turningPoints.push(levels[i].level);
}
const data={jsSha256,description:'Additional headless campaign runs on the source rules for this build. Excluded from the standard 500 + 500 trials.',
  policy:'Uniform matching tray slot. Among its legal sockets maximize the total adjacent same-color top run length. Break ties uniformly. With no match use one uniform draw over all legal slot and cell pairs. Enumerate slot and cell indices in ascending order. Singletons consume a draw.',
  seed:'Mulberry32, one stream per level. Initial seed = (20270101 ^ Math.imul(level,2654435761)) >>> 0.',
  games:levels.length*runs,lv2_10_weak_avg:mean(levels.slice(0,9)),lv2_30_weak_avg:mean(levels),tiers,minimumSwing,waveReversals:turningPoints.length,turningPoints,allInBand:levels.every(row=>row.inBand)};
assert.equal(checksum(target),jsSha256);
console.log(data);
assert(data.allInBand && data.lv2_10_weak_avg<=.48 && data.waveReversals>=8);
writeFileSync('qa_report/weak_replication.json',JSON.stringify({...data,levels},null,2)+'\n');
