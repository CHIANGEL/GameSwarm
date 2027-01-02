// Reproduce Chromium suppressing compatibility clicks after a rapid touch drag.
// Count actual button activations to catch both missed taps and double retries.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
const bundle=resolve('dist/assets',readdirSync('dist/assets').find(f=>f.endsWith('.js')));
const digest=()=>createHash('sha256').update(readFileSync(bundle)).digest('hex');
const report={jsSha256:digest(),rounds:25,restarts:0,errors:[]};
const {chromium}=createRequire(import.meta.url)('playwright');
process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const browser=await chromium.launch({args:['--no-sandbox']});
try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>report.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  const base='http://127.0.0.1/drag/';
  await p.route('**/*',r=>{
    assert(r.request().url().startsWith(base));
    return r.fulfill({path:resolve('dist',r.request().url().slice(base.length)||'index.html')});
  });
  await p.goto(base);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await p.tap('#skip');
  const c=await p.context().newCDPSession(p);
  const touch=(type,point)=>c.send('Input.dispatchTouchEvent',{
    type,touchPoints:point?[{...point,id:1,radiusX:8,radiusY:8}]:[]
  });
  const read=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  await p.evaluate(()=>{
    window.taps=0;
    document.querySelector('#restart').addEventListener('click',()=>window.taps++);
  });
  const initial=await read();
  for(let i=0;i<report.rounds;i++){
    const a=initial.slots[i%4],t=initial.cells[initial.legalCells[i%initial.legalCells.length]];
    await touch('touchStart',a);
    await touch('touchMove',{x:a.x,y:a.y-30});
    await touch('touchMove',{x:t.x,y:t.y+initial.dragOffset.touch});
    await touch('touchEnd');
    const placed=await read();
    assert.equal(placed.moves,1);
    assert.equal(placed.movesLeft,initial.moveLimit-1);
    assert.equal(placed.queuesRemaining,12);
    assert.deepEqual(placed.queues[i%4].slice(0,2),initial.queues[i%4].slice(1));
    await p.tap('#restart');
    await p.waitForTimeout(100);
    const g=await read();
    assert.equal(await p.evaluate(()=>window.taps),i+1);
    assert.equal(g.moves,0);
    assert.equal(g.movesLeft,initial.moveLimit);
    assert.equal(g.stars,0);
    assert.equal(g.clearedTiles,0);
    assert(!g.busy && !g.animating);
    assert.equal(g.seed,initial.seed);
    report.restarts++;
    assert.deepEqual(g.board,initial.board);
    assert.deepEqual(g.queues,initial.queues);
  }
  assert.deepEqual(report.errors,[]);
  assert.equal(digest(),report.jsSha256);
  writeFileSync('qa_report/rapid_restart.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS 25 consecutive touch drag and immediate corner tap resets. Single click each.');
}finally{
  await browser.close();
}
