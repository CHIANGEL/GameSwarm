// Reproduce real losses via the UI, including in-game Retry, without changing the save.
import {run,desktop,mobile,hash} from './browser.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const levels=JSON.parse(readFileSync('qa_report/solver_report.json')).levels;
await run(async(browser,url)=>{
  const audit={sha256:hash, cases:[], errors:[]};
  for(const touch of [true,false]){
    const page=await browser.newPage({viewport:touch?mobile:desktop,hasTouch:touch,isMobile:touch});
    page.on('pageerror',e=>audit.errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error')audit.errors.push(m.text())});
    const tap=(x,y)=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    const click=sel=>touch?page.tap(sel):page.click(sel);
    const shot=name=>page.screenshot({path:'build/'+(touch?'phone-':'wide-')+name+'.jpg',quality:93});
    await page.goto(url);
    await page.waitForFunction(()=>window.__GAME_DEBUG__);
    await page.evaluate(()=>document.fonts.ready);
    await click('#help');await page.waitForTimeout(355);await shot('help');await click('#resume');
    for(const r of levels.slice(1)){
      if(process.argv.includes('--quick')&&![2,3,6,14,30].includes(r.level))continue;
      await page.evaluate(l=>window.__GAME_DEBUG__.loadLevel(l),r.level);
      await page.waitForTimeout(92);
      if([2,3,6,14,30].includes(r.level))await shot('start'+r.level);
      const before=await page.evaluate(()=>window.__GAME_DEBUG__.save.get().highestUnlockedLevel);
      for(const id of r.jamPath){
        await page.waitForFunction(id=>window.__GAME_DEBUG__.getInteractiveTargets().some(t=>t.id===id),id,{timeout:5000});
        const t=await page.evaluate(id=>window.__GAME_DEBUG__.getInteractiveTargets().find(t=>t.id===id),id);
        await tap(t.x,t.y);
        await page.waitForTimeout(55);
      }
      await page.waitForSelector('#retry',{timeout:5000});
      await page.waitForTimeout(330);
      if([2,3,6,14,30].includes(r.level))await shot('jam'+r.level);
      const info=await page.evaluate(()=>{
        const d=window.__GAME_DEBUG__,s=d.getState();
        return {status:s.status,tip:document.querySelector('#tip').textContent,unlocked:d.save.get().highestUnlockedLevel,
          jams:d.getTelemetry().events.filter(e=>e.kind==='jammed').length,orders:s.orders.length,heads:s.lanes.map(q=>q[0])};
      });
      assert.equal(info.status,'jammed');assert(info.tip.includes('column'));
      assert.equal(before,info.unlocked);assert.equal(info.jams,1);assert.equal(info.orders,5);
      const b=await page.locator('#retry').boundingBox();
      const start=performance.now();await tap(b.x+b.width/2,b.y+b.height/2);
      const reset=await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const d=window.__GAME_DEBUG__,s=d.getState();
        return {l:s.level,n:s.board.length,status:s.status,tick:s.tick,ready:d.getInteractiveTargets().length,coreMs:d.getTelemetry().lastRestartMs};
      });
      const elapsed=+(performance.now()-start).toFixed(1);
      assert.equal(reset.l,r.level);assert.equal(reset.n,r.trays);assert.equal(reset.tick,0);
      assert.equal(reset.status,'playing');assert(reset.ready>0);assert(elapsed<300);
      audit.cases.push({platform:touch?'mobile':'desktop',level:r.level,tip:info.tip,throughTwoFramesMs:elapsed});
      if(r.level===2){await click('#speed');}
    }
    await page.close();
  }
  assert.deepEqual(audit.errors,[]);
  console.log(audit.cases.length,'loss and retry cases, max through 2 frames (ms)',Math.max(...audit.cases.map(c=>c.throughTwoFramesMs)));
  if(!process.argv.includes('--quick'))writeFileSync('qa_report/retry_checks.json',JSON.stringify(audit,null,2)+'\n');
});
