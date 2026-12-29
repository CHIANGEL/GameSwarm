#!/usr/bin/env node
// node qa/test_portal.mjs --site-dir /tmp/arcade --out /tmp/arcade-qa
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: { 'site-dir': dir, out } } = parseArgs({
  options: { 'site-dir': { type: 'string' }, out: { type: 'string' } },
});
assert(dir && out, 'Supply --site-dir <staged arcade> --out <screenshot directory>');
const root = fs.realpathSync(dir);
fs.mkdirSync(out, { recursive: true });
const base = 'http://127.0.0.1/games/';
const slugs = fs.readdirSync(root).filter(name =>
  /^[a-z0-9][a-z0-9-]*$/.test(name) && fs.existsSync(path.join(root, name, 'index.html')));
assert(slugs.length >= 3, 'Stage at least three games to exercise the desktop grid');

// Some headless GameSwarm hosts have fonts but no system fontconfig configuration.
const fonts = [process.env.QA_FONTS_DIR, process.env.GAMESWARM_TOOLCHAIN &&
  path.join(process.env.GAMESWARM_TOOLCHAIN, 'sysroot/usr/share/fonts')].filter(p => p && fs.existsSync(p));
if (fonts.length && !process.env.FONTCONFIG_FILE && !fs.existsSync('/etc/fonts/fonts.conf')) {
  const config = path.resolve(out, 'fonts.conf');
  const dirs = fonts.map(p => `<dir>${path.resolve(p).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</dir>`);
  fs.writeFileSync(config, `<fontconfig>${dirs.join('')}<cachedir prefix="xdg">fontconfig</cachedir></fontconfig>`);
  process.env.FONTCONFIG_FILE = config;
}

async function check(browser, label, width, height, columns) {
  const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: 'block' });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  // Simulate the real subpath, serving only files from the fixture without starting a server.
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith(base)) {
      const relative = decodeURIComponent(new URL(url).pathname.slice('/games/'.length));
      const file = path.resolve(root, relative || 'index.html');
      if (fs.existsSync(file) && fs.realpathSync(file).startsWith(root + path.sep) && fs.statSync(file).isFile()) {
        return route.fulfill({ path: file });
      }
    }
    errors.push('Unexpected or missing asset ' + url);
    return route.abort();
  });

  await page.goto(base);
  const cards = page.locator('a.card');
  const links = await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
  assert.deepEqual([...links].sort(), slugs.map(slug => './' + slug + '/').sort());
  const layout = await cards.evaluateAll(nodes => ({
    overflow: document.documentElement.scrollWidth > innerWidth,
    columns: new Set(nodes.map(node => Math.round(node.getBoundingClientRect().left))).size,
  }));
  assert.deepEqual(layout, { overflow: false, columns });

  let covers = 0;
  for (const [i, href] of links.entries()) {
    const card = cards.nth(i);
    await card.scrollIntoViewIfNeeded();
    const cover = card.locator('.cover');
    const box = await cover.boundingBox();
    assert(box && box.width > 0 && Math.abs(box.height - box.width * 9 / 16) < 1, href + ' needs a 16:9 cover');
    const image = cover.locator('img:not(.backdrop)');
    const files = fs.readdirSync(path.join(root, href)).filter(name => /^cover\.(jpe?g|png|webp)$/i.test(name));
    if (files.length) {
      await image.scrollIntoViewIfNeeded();
      const info = await image.evaluate(async img => {
        await img.decode();
        const { objectFit, objectPosition } = getComputedStyle(img);
        return {
          src: img.getAttribute('src'), loading: img.loading, objectFit, objectPosition,
          ratio: img.naturalWidth / img.naturalHeight, width: img.clientWidth, height: img.clientHeight,
        };
      });
      assert(files.some(name => info.src === href + name), href + ' must use its relative cover URL');
      assert.equal(info.loading, 'lazy');
      assert.equal(info.objectPosition, '50% 50%');
      assert(Math.abs(info.width - box.width) < 2 && Math.abs(info.height - box.height) < 2, href + ' image size');
      assert.equal(info.objectFit, Math.abs(info.ratio - 16 / 9) < 0.01 ? 'cover' : 'contain', href + ' image fit');
      covers++;
    } else {
      assert.equal(await image.count(), 0, href + ' should render the fallback');
    }
    for (const selector of ['h2', '.cn-title', '.tagline', '.genre', '.play']) {
      const el = card.locator(selector);
      assert(await el.isVisible() && (await el.innerText()).trim(), href + ' missing ' + selector);
    }
    // The href resolves to a staged index.html above. Check hit testing without starting a game.
    await card.locator('.play').click({ trial: true });
  }
  assert(covers > 0, 'Include at least one real cover image');
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(out, label + '.png'), fullPage: true, animations: 'disabled' });

  const chips = page.locator('.chip');
  const categories = await cards.locator('.genre').allTextContents();
  for (let i = 1; i < await chips.count(); i++) {
    const chip = chips.nth(i);
    const genre = (await chip.innerText()).trim();
    await chip.click();
    const visible = await page.locator('.card:visible .genre').allTextContents();
    assert.deepEqual(visible, categories.filter(entry => entry === genre));
  }
  await chips.first().click();
  assert.equal(await page.locator('.card:visible').count(), links.length);
  await page.locator('.sort').click();
  const scores = await cards.evaluateAll(nodes => nodes.map(node => {
    const { x, y } = node.getBoundingClientRect();
    return { x, y, score: Number(node.querySelector('.rating')?.textContent ?? 0) };
  }).sort((a, b) => a.y - b.y || a.x - b.x).map(node => node.score));
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a), 'Top rated sort');
  await page.locator('.sort').click();
  assert.deepEqual(errors, []);
  await page.close();
  console.log(`PASS ${width}x${height}, ${columns} columns, ${links.length} cards, ${covers} decoded covers, 0 errors`);
}

const browser = await chromium.launch();
try {
  await check(browser, 'desktop', 1280, 720, 3);
  await check(browser, 'tablet', 768, 1024, 2);
  await check(browser, 'mobile', 390, 844, 1);
} finally {
  await browser.close();
}
