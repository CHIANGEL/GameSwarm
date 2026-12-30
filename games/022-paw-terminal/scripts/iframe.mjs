// Regression for a cold portal embed. Use separate Playwright origins and
// route all files locally, including the official SDK script placeholder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test, desktop, mobile, hash, js } from './browser.mjs';
const results = [];
async function scenario(browser, dir, touch, kind) {
  const viewport = touch ? mobile : desktop;
  const root = path.resolve(dir);
  const host = 'https://portal.test/';
  const game = (kind === 'same-origin' ? host : 'https://paw.test/') + 'games/022/';
  const context = await browser.newContext({
    viewport: { ...viewport, height: viewport.height + 64 },
    isMobile: touch,
    hasTouch: touch,
  });
  const errors = [];
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    if (url === host)
      return route.fulfill({
        contentType: 'text/html',
        body:
          '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{border:none;display:block}button{width:180px;height:60px}</style>' +
          '<iframe ' +
          (kind === 'opaque' ? 'sandbox="allow-scripts"' : '') +
          ' src="' +
          game +
          '" width="' +
          viewport.width +
          '" height="' +
          viewport.height +
          '"></iframe><button>Other game</button>',
      });
    if (url === 'https://sdk.crazygames.com/crazygames-sdk-v3.js')
      return route.fulfill({ contentType: 'text/javascript', body: '' });
    const file = path.resolve(root, url.slice(game.length) || 'index.html');
    if (url.startsWith(game) && file.startsWith(root + path.sep) && fs.existsSync(file)) {
      return route.fulfill({ path: file, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    errors.push(url);
    await route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(host);
  const frame = page.frames()[1];
  await frame.waitForFunction(() => window.__GAME_DEBUG__);
  const snap = () =>
    frame.evaluate(() => {
      const d = window.__GAME_DEBUG__,
        s = d.getState();
      return {
        focus: document.hasFocus(),
        time: s.time,
        muted: d.getTelemetry().muted,
        paused: s.paused,
        help: s.help,
        sent: s.history.length,
        haptics: d.getHapticsLog().length,
        boarded: s.boarded,
      };
    });
  const tap = ({ x, y }) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const first = await snap();
  assert(!first.focus && first.paused && first.muted);
  const firstTarget = await frame.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets()[0]);
  await tap(firstTarget);
  await page.waitForTimeout(175);
  const opened = await snap();
  assert(
    opened.focus && !opened.paused && !opened.muted && opened.sent === 1,
    JSON.stringify({ kind, touch, opened }),
  );
  const outside = async () => {
    await tap({ x: 60, y: viewport.height + 25 });
    await page.waitForTimeout(110);
    const stop = await snap();
    assert(!stop.focus && stop.paused && stop.muted);
    await page.waitForTimeout(240);
    assert.deepEqual(await snap(), stop);
    return stop;
  };
  const paused = await outside();
  const help = () =>
    frame.evaluate(() => window.__GAME_DEBUG__.getState().buttons.find((b) => b.id === 'help'));
  await tap(await help());
  const rules = await snap();
  assert(rules.focus && rules.help && rules.paused);
  await tap(await help());
  await page.waitForTimeout(150);
  assert(!(await snap()).paused);
  await outside();
  await tap(await frame.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets()[0]));
  await page.waitForTimeout(230);
  const back = await snap();
  assert(back.focus && !back.muted && back.sent === 2 && back.time > paused.time);
  assert.deepEqual(errors, []);
  results.push({ dir, kind, touch, first, opened, paused, rules, back, errors });
  console.log(dir, kind, touch ? 'touch' : 'mouse', 'PASS');
  await context.close();
}
await test(async (browser) => {
  for (const dir of ['dist', 'dist-crazygames']) {
    assert.equal(hash(dir + '/assets/' + path.basename(js)), hash(js));
    for (const kind of ['same-origin', 'cross-origin', 'opaque'])
      for (const touch of [false, true]) {
        await scenario(browser, dir, touch, kind);
      }
  }
});
fs.writeFileSync(
  'qa_report/iframe.json',
  JSON.stringify({ jsSHA256: hash(js), sdk: 'local script stub', results }, null, 2) + '\n',
);
