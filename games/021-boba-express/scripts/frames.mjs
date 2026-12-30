// Compare ordinary desktop play to the more expensive concurrent QA probes.
import {run,desktop,hash} from './browser.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const paths=JSON.parse(readFileSync('qa_report/solver_report.json')).levels;
await run(async(browser,url)=>{
  const page=await browser.newPage({viewport:desktop}),rounds=[],errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(()=>window.__GAME_DEBUG__);
  await page.evaluate(()=>document.fonts.ready);
  for(const level of [1,6,12,18,30]){
    await page.evaluate(n=>window.__GAME_DEBUG__.loadLevel(n),level);
    for(const id of paths[level-1].solution){
      await page.waitForFunction(id=>window.__GAME_DEBUG__.getInteractiveTargets().some(t=>t.id===id),id,{timeout:5000});
      const t=await page.evaluate(id=>window.__GAME_DEBUG__.getInteractiveTargets().find(t=>t.id===id),id);
      await page.mouse.click(t.x,t.y);
      await page.waitForTimeout(430);
    }
    await page.waitForSelector('#next',{timeout:8000});
    const result=await page.evaluate(()=>{
      const d=window.__GAME_DEBUG__,s=d.getState(),t=d.getTelemetry();
      return {level:s.level,speed:s.speed,served:s.served,p50FrameMs:t.p50FrameMs,p95FrameMs:t.p95FrameMs};
    });
    assert.equal(result.level,level);
    assert.equal(result.served,paths[level-1].trays);
    rounds.push(result);console.log(result);
  }
  assert.deepEqual(errors,[]);
  writeFileSync('qa_report/frames.json', JSON.stringify({sha256:hash,viewport:desktop,
    method:'One Chromium page, sequential, 1x, 430 ms between clicks plus input overhead, telemetry from level reset through win. Shared host, no CPU reservation.',rounds,errors},null,2)+'\n');
});
