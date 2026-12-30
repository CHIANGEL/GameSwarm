import {run,mobile} from './browser.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

await run(async(browser,url)=>{
  const p=await browser.newPage({viewport:mobile,isMobile:true,hasTouch:true});
  await p.goto(url);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  const times=()=>p.evaluate(()=>window.__GAME_DEBUG__.save.get().bestTimes);
  let prior;
  for(const mode of [1,2]){
    if(mode===2){
      await p.tap('#replay');
      await p.tap('#speed');
    }
    const start=await p.evaluate(()=>performance.now());
    for(let i=0;i<250;i++){
      const {won,t}=await p.evaluate(()=>{
        const d=window.__GAME_DEBUG__;
        return {won:d.getState().status==='won',t:d.getInteractiveTargets()[0]};
      });
      if(won)break;
      if(t)await p.touchscreen.tap(t.x,t.y);
      if(i===2){
        await p.tap('#help');
        const tick=await p.evaluate(()=>window.__GAME_DEBUG__.getState().tick);
        await p.waitForTimeout(1500);
        assert.equal(tick,await p.evaluate(()=>window.__GAME_DEBUG__.getState().tick));
        await p.tap('#resume');
      }
      await p.waitForTimeout(100);
    }
    const now=await p.evaluate(()=>performance.now());
    const settlement=await p.evaluate(()=>{
      const d=window.__GAME_DEBUG__;
      return [d.getTelemetry().events.filter(e=>e.kind==='win').length,
        d.getAudioLog().filter(e=>e.sound==='win').length];
    });
    assert.deepEqual(settlement,[1,4*mode]);
    const results=(await times()).split(',').map(Number);
    assert(results[mode-1]>0 && results[mode-1]*10<now-start-1400);
    if(prior)assert.equal(prior,results[0]);
    prior=results[0];
    console.log({mode,results,wallMs:now-start});
    await p.waitForTimeout(380);
    await p.screenshot({path:'build/challenge-'+mode+'.jpg',quality:93});
    const download=p.waitForEvent('download');
    await p.tap('#download');
    const dl=await download;
    const file=readFileSync(await dl.path());
    assert.equal(file.readUInt32BE(16),840);
    assert.equal(file.readUInt32BE(20),686);
  }
  const saved=await times();
  await p.reload();
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  assert.equal(await times(),saved);
});
