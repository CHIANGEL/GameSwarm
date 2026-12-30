// A continuous mobile campaign. Only public UI actions, starting with a fresh save.
// The reported solution ids are mapped to the buttons currently visible on screen.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {run,mobile,hash} from './browser.mjs';

const routes=JSON.parse(readFileSync('qa_report/solver_report.json')).levels;
const rounds=[],errors=[];
await run(async(browser,url)=>{
  const p=await browser.newPage({viewport:mobile,hasTouch:true,isMobile:true});
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.url()));
  await p.goto(url);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await p.tap('#speed');
  for(const {solution,level,trays,pearls} of routes){
    const start=performance.now();
    for(const id of solution){
      await p.waitForFunction(id=>window.__GAME_DEBUG__.getInteractiveTargets().some(t=>t.id===id),id,{timeout:5000});
      const t=await p.evaluate(id=>window.__GAME_DEBUG__.getInteractiveTargets().find(t=>t.id===id),id);
      await p.touchscreen.tap(t.x,t.y);
      await p.waitForTimeout(95);
    }
    await p.waitForSelector('#next',{timeout:8000});
    const result=await p.evaluate(()=>{
      const d=window.__GAME_DEBUG__,s=d.getState(),save=d.save.get();
      return {level:s.level,served:s.served,pearls:s.pearls,unlocked:save.highestUnlockedLevel,
        wins:d.getTelemetry().events.filter(e=>e.kind==='win').length};
    });
    assert.deepEqual(result,{level,served:trays,pearls,unlocked:Math.min(30,level+1),wins:1});
    rounds.push(result);
    console.log('Clear',level,'in',Math.round(performance.now()-start),'ms');
    await p.tap('#next');
    if(level%10===0){
      await p.reload();
      await p.waitForFunction(()=>window.__GAME_DEBUG__);
      const [current,highest,speed]=await p.evaluate(()=>{
        const d=window.__GAME_DEBUG__;
        return [d.getState().level,d.save.get().highestUnlockedLevel,d.getState().speed];
      });
      assert.deepEqual([current,highest,speed],[level%30+1,Math.min(30,level+1),2]);
    }
  }
});
assert.deepEqual(errors,[]);
writeFileSync('qa_report/campaign.json',JSON.stringify({sha256:hash,viewport:mobile,
  mode:'2x touch, solver ids, no level jumps, reload after 10 / 20 / 30',rounds,errors},null,2)+'\n');
