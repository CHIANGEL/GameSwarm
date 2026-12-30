import {run, desktop, mobile} from './browser.mjs';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

mkdirSync('build/gallery',{recursive:true});
await run(async(browser,url)=>{
  for(const viewport of [desktop,mobile]){
    const touch=viewport===mobile;
    const page=await browser.newPage({viewport,hasTouch:touch});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const shot=name=>page.screenshot({path:'build/gallery/'+(touch?'mobile':'desktop')+'-'+name+'.jpg',quality:95});
    await page.goto(url);
    await page.waitForFunction(()=>window.__GAME_DEBUG__);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(420);
    await shot('start');
    await page.click('#help');
    await page.waitForTimeout(380);
    await shot('rules');
    await page.click('#resume');
    const tap=async index=>{
      const targets=await page.evaluate(()=>window.__GAME_DEBUG__.getInteractiveTargets());
      if(!targets.length)return false;
      const t=targets[index%targets.length];
      if(touch)await page.touchscreen.tap(t.x,t.y);
      else await page.mouse.click(t.x,t.y);
      return true;
    };
    for(const i of [1,0,0,0,0]){
      await tap(i);
      await page.waitForTimeout(164);
    }
    for(let j=0;j<10;j++){
      await shot('pop'+j);
      if(j%2===1)await tap(j);
      await page.waitForTimeout(38);
    }
    await page.click('#speed');
    for(let i=0;i<100;i++){
      const won=await page.evaluate(()=>window.__GAME_DEBUG__.getState().status==='won');
      if(won)break;
      await tap(i);
      await page.waitForTimeout(145);
    }
    await page.waitForSelector('#next',{timeout:3000});
    await page.waitForTimeout(420);
    await shot('card');
    const dl=page.waitForEvent('download');
    await page.click('#download');
    const data=await dl;
    assert.equal(await data.failure(),null);
    console.log(data.suggestedFilename());
    await page.click('#next');
    await page.waitForTimeout(350);await shot('side');
    await page.evaluate(()=>window.__GAME_DEBUG__.loadLevel(30));
    await page.waitForTimeout(350);await shot('finale');
    assert.deepEqual(errors,[]);
    await page.close();
  }
});
