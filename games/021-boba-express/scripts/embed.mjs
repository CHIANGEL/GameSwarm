import assert from 'node:assert/strict';
import {run,desktop,mobile} from './browser.mjs';
await run(async(browser,url)=>{
  for(const viewport of [desktop,mobile]){
    const touch=viewport===mobile;
    const page=await browser.newPage({viewport,hasTouch:touch});
    await page.route(url+'host',r=>r.fulfill({contentType:'text/html',body:
      '<body style="margin:0"><iframe src="/" style="width:100%;height:100%;border:0"></iframe><button style="position:absolute;bottom:0;left:0">host</button></body>'}));
    await page.goto(url+'host');
    const frame=page.frames()[1];
    await frame.waitForFunction(()=>window.__GAME_DEBUG__);
    const state=()=>frame.evaluate(()=>window.__GAME_DEBUG__.getState());
    const tap=()=>touch?page.touchscreen.tap(151,539):page.mouse.click(550,469);
    const start=await state();
    await tap();
    await page.waitForTimeout(170);
    assert.equal((await state()).board.length,start.total-1);
    await page.click('button');
    const pause=await state();
    await page.waitForTimeout(330);
    assert(pause.paused && pause.muted && pause.tick===(await state()).tick);
    await tap();
    await page.waitForTimeout(150);
    assert.equal((await state()).board.length,start.total-2);
    console.log('PASS iframe first tap, focus loss and first tap back',viewport.width);
    await page.close();
  }
});
