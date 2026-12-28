// Run on the built game with no screenshot, analyser, profiler or simulated clock.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const { chromium } = createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright');
const html = readFileSync('dist/index.html', 'utf8');
const entry = html.match(/src="\.(\/assets\/[^"]+\.js)"/)[1];
const js = readFileSync('dist' + entry);
const server = createServer(({url}, res) => {
  if (url !== '/' && url !== entry) return res.writeHead(404).end();
  res.setHeader('Content-Type', url === '/' ? 'text/html' : 'text/javascript');
  res.end(url === '/' ? html : js);
});
const args = ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({headless:true, args});
const viewport = {width:1280, height:720};
const route = '4570ba936182c';
const runs = [], errors = [];
try {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const page = await browser.newPage({viewport});
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.evaluate(() => {
    window.__GAME_DEBUG__.loadLevel(18);
    window.framesMs = [];
    let last;
    requestAnimationFrame(function sample(t) {
      if (last) framesMs.push(t - last);
      last = t;
      requestAnimationFrame(sample);
    });
  });
  await page.waitForTimeout(2500);
  for (let run = 0; run < 3; run++) {
    await page.evaluate(() => { window.__GAME_DEBUG__.loadLevel(18); framesMs.length = 0; });
    for (const id of route) {
      // Match Round 1's move cadence. Wait when other critters occupy all four cradles.
      await page.waitForFunction(() => window.__GAME_DEBUG__.getState().cannons.includes(null), null, {timeout:4000, polling:50});
      const p = await page.evaluate(id => window.__GAME_DEBUG__.getInteractiveTargets().find(b => b.id === 'tap_block:' + id), id);
      assert(p, 'Missing target ' + id);
      await page.mouse.click(p.x,p.y);
      if (id !== route.at(-1)) await page.waitForTimeout(440);
    }
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status !== 'playing', null, {timeout:6000});
    const {frames, status, moves, maxCombo} = await page.evaluate(() => {
      const {status, moves, maxCombo} = window.__GAME_DEBUG__.getState();
      return {frames:framesMs, status, moves, maxCombo};
    });
    assert.equal(status,'won');
    assert.equal(moves,route.length);
    const sorted = frames.toSorted((a,b)=>a-b);
    const round = x => +x.toFixed(3);
    function quantile(p) {
      const i = (sorted.length-1)*p, lo = Math.floor(i);
      return round(sorted[lo] + (sorted[Math.ceil(i)]-sorted[lo])*(i-lo));
    }
    const stats = {status, moves, maxCombo, count:frames.length, fps:round(1000*frames.length/frames.reduce((a,b)=>a+b,0)),
      p50:quantile(0.5), p95:quantile(0.95), max:round(sorted.at(-1))};
    console.log(stats);
    runs.push({...stats,framesMs:frames.map(round)});
    await page.waitForTimeout(1050);
  }
  const result = {browser:browser.version(), args, viewport, route, sha256:createHash('sha256').update(js).digest('hex'), runs, errors};
  if (!process.argv.includes('--baseline')) {
    mkdirSync('qa_report/fix_r2',{recursive:true});
    writeFileSync('qa_report/fix_r2/perf.json',JSON.stringify(result,null,2)+'\n');
    assert(runs.every(r=>r.p95<=33.4), 'Lv18 p95 > 33.4 ms');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  server.close();
}
