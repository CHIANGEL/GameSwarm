import assert from 'node:assert/strict';
import {run,mobile,hash} from './browser.mjs';
import {writeFileSync,readFileSync} from 'node:fs';

// Exercise chapter transitions, page reloads, and loop-back using normal touch input.
await run(async(browser,url)=>{
  const page=await browser.newPage({viewport:mobile,hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const checkpoints=[];
  await page.goto(url);
  await page.waitForFunction(()=>window.__GAME_DEBUG__);
  await page.tap('#speed');
  for(const level of [10,20,30]){
    await page.evaluate(l=>window.__GAME_DEBUG__.loadLevel(l),level);
    const path=JSON.parse(readFileSync('qa_report/solver_report.json')).levels[level-1].solution;
    let step=0;
    for(let i=0;i<600;i++){
      const {won,t}=await page.evaluate(id=>{
        const d=window.__GAME_DEBUG__;
        return {won:d.getState().status==='won',t:d.getInteractiveTargets().find(t=>t.id===id)};
      },path[step]);
      if(won)break;
      if(t){await page.touchscreen.tap(t.x,t.y);step++;}
      await page.waitForTimeout(82);
    }
    const s=await page.evaluate(()=>window.__GAME_DEBUG__.getState());
    assert.equal(s.status,'won');
    assert.equal(s.served,s.total);
    assert.equal(s.board.length+s.orders.length+s.flights.length+s.lanes.flat().length,0);
    await page.tap('#next');
    await page.reload();
    await page.waitForFunction(()=>window.__GAME_DEBUG__);
    const progress=await page.evaluate(()=>window.__GAME_DEBUG__.save.get());
    assert.equal(progress.currentLevel,level%30+1);
    assert.equal(progress.highestUnlockedLevel,Math.min(30,level+1));
    assert(progress.doubleSpeed);
    checkpoints.push({level,served:s.served,pearls:s.pearls,afterReload:progress.currentLevel,unlocked:progress.highestUnlockedLevel});
  }
  assert.deepEqual(errors,[]);
  console.table(checkpoints);
  writeFileSync('build/progression.json',JSON.stringify({hash,checkpoints,errors},null,2));
});
