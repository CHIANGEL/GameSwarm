// Play the solver paths through the built UI in one browser session.
import { createRequire } from 'node:module';
import { readFileSync,writeFileSync,readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({args:['--no-sandbox']});
const path='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.js'));
const hash=()=>createHash('sha256').update(readFileSync(path)).digest('hex');
const result={jsSha256:hash(),speed:2,levels:[],errors:[]};
try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>result.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});
  const base='http://127.0.0.1/levels/';
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(base));
    return route.fulfill({path:resolve('dist',url.slice(base.length)||'index.html')});
  });
  await p.goto(base);
  await p.tap('#speed');
  const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  for(const {level,solution,score,bestChain} of JSON.parse(readFileSync('qa_report/solver_report.json')).levels) {
    const g=await state();
    assert.equal(g.level,level);
    assert(g.fast && !g.zen);
    for(const [slot,cell] of solution) {
      await p.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy);
      const a=g.slots[slot],b=g.cells[cell];
      await p.touchscreen.tap(a.x,a.y);
      await p.touchscreen.tap(b.x,b.y);
    }
    await p.waitForSelector('#next');
    const end=await state();
    assert.equal(end.status,'won');
    assert.equal(end.moves,solution.length);
    assert.equal(end.remainingTiles,0);
    assert.equal(end.score,end.goal);
    assert(end.board.concat(end.tray,end.deck).every(pile=>!pile.length));
    assert.equal(await p.locator('#heading').textContent(),'BOARD CLEARED!');
    assert.equal(end.score,score);
    assert.equal(end.bestChain,bestChain);
    result.levels.push({level,moves:end.moves,score,remainingTiles:end.remainingTiles,flips:end.flips,bestChain,seconds:+end.elapsedSec.toFixed(2)});
    console.log('PASS',level,end.moves,score,end.flips,bestChain);
    await p.tap('#next');
  }
  assert((await state()).zen);
  assert.deepEqual(result.errors,[]);
  assert.equal(hash(),result.jsSha256);
  result.finalZen=true;
  writeFileSync('qa_report/campaign.json',JSON.stringify(result,null,2)+'\n');
} finally {
  await browser.close();
}
