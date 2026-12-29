#!/usr/bin/env node
// node qa/test_persistence.mjs --dir templates/h5-game-starter/dist
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: { dir } } = parseArgs({ options: { dir: { type: 'string' } } });
assert(dir, 'Usage: node qa/test_persistence.mjs --dir <built game directory>');
const root = fs.realpathSync(dir);
const host = 'http://127.0.0.1/';
const game = host + 'games/persistence/';
const sdk = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const loadsSDK = fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes(sdk);

// Serve the build under a subpath without a listening port or any outbound requests.
// Only the two SDK cases install a host mock. Allow module loads from the opaque iframe.
async function serve(route, errors) {
  const url = route.request().url();
  if (url === sdk) return route.fulfill({ contentType: 'text/javascript', body: '' });
  if (url === host) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' });
  if (url.startsWith(game)) {
    const file = decodeURIComponent(new URL(url).pathname.slice(new URL(game).pathname.length));
    const asset = path.resolve(root, file || 'index.html');
    if (fs.existsSync(asset) && fs.realpathSync(asset).startsWith(root + path.sep) && fs.statSync(asset).isFile()) {
      return route.fulfill({ path: asset, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
  }
  errors.push('Unexpected request: ' + url);
  await route.abort();
}

async function scenario(name, run) {
  // Playwright's serviceWorkers: 'block' shim itself throws on an opaque origin.
  const context = await browser.newContext();
  const errors = [];
  try {
    await context.route('**/*', route => serve(route, errors));
    context.on('weberror', error => errors.push(String(error.error())));
    context.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    context.setDefaultTimeout(10_000);
    await run(await context.newPage());
    assert.deepEqual(errors, []);
    console.log('PASS', name);
  } catch (error) {
    console.error('FAIL', name, errors);
    throw error;
  } finally {
    await context.close();
  }
}

async function read(frame, adapter, expected) {
  await frame.waitForFunction(() => window.__GAME_DEBUG__?.save?.meta().hydrated);
  const result = await frame.evaluate(() => {
    const { save } = window.__GAME_DEBUG__;
    const { level, maxLevels } = window.__GAME_DEBUG__.getState();
    return { meta: save.meta(), data: save.get(), level, maxLevels };
  });
  assert.equal(result.meta.adapter, adapter);
  assert.equal(result.level, result.data.currentLevel, 'The game must use the hydrated level');
  if (expected) assert.deepEqual(result.data, expected);
  return result;
}

async function advance(frame, adapter, target = progress) {
  await frame.evaluate(async ({ currentLevel, soundEnabled, hapticsEnabled }) => {
    const { save } = window.__GAME_DEBUG__;
    await save.jumpToLevel(currentLevel);
    const changes = { soundEnabled };
    if (typeof hapticsEnabled === 'boolean') changes.hapticsEnabled = hapticsEnabled;
    await save.patch(changes);
    await save.flush();
  }, target);
  const { data } = await read(frame, adapter);
  assert.equal(data.currentLevel, target.currentLevel);
  assert.equal(data.soundEnabled, target.soundEnabled);
  if (typeof target.hapticsEnabled === 'boolean') assert.equal(data.hapticsEnabled, target.hapticsEnabled);
  return data;
}

// Generate a real high-level envelope using this game's schema and defaults.
let key, defaults, progress, raw;
async function local(page) {
  await page.goto(game);
  const { meta, data, maxLevels } = await read(page, 'local');
  key = meta.key;
  defaults = data;
  assert.match(meta.gameId, /^(?=.{3,49}$)[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(key, `gameswarm:${meta.gameId}:save`);
  assert.equal(defaults.currentLevel, 1);
  assert.equal(typeof defaults.soundEnabled, 'boolean');
  const high = Math.min(9, maxLevels ?? 9);
  assert(high > 1, 'Persistence tests require at least two levels');
  progress = await advance(page, 'local', {
    currentLevel: high,
    soundEnabled: !defaults.soundEnabled,
    hapticsEnabled: typeof defaults.hapticsEnabled === 'boolean' ? !defaults.hapticsEnabled : undefined,
  });
  raw = await page.evaluate(key => localStorage.getItem(key), key);
  const envelope = JSON.parse(raw);
  assert.equal(envelope.schemaVersion, meta.schemaVersion);
  assert.deepEqual(envelope.data, progress);
  await page.reload();
  await read(page, 'local', progress);
}

async function isolation(page) {
  const other = await page.context().newPage();
  await other.goto(host);
  const foreignKey = key === 'gameswarm:game-b:save' ? 'gameswarm:game-a:save' : 'gameswarm:game-b:save';
  await other.evaluate(([key, raw]) => {
    localStorage.setItem(key, raw);
    window.touched = false;
    addEventListener('storage', event => {
      if (event.key === key || event.key === null) window.touched = true;
    });
  }, [foreignKey, raw]);
  await page.goto(game);
  await read(page, 'local', defaults);
  await advance(page, 'local');
  await page.evaluate(async () => {
    const { save } = window.__GAME_DEBUG__;
    await save.reset();
    await save.flush();
  });
  await read(page, 'local', defaults);
  await page.reload();
  await read(page, 'local', defaults);
  assert.equal(await other.evaluate(() => window.touched), false);
  assert.equal(await other.evaluate(key => localStorage.getItem(key), foreignKey), raw);
}

async function corrupt(page) {
  await page.goto(host);
  await page.evaluate(key => localStorage.setItem(key, '{"schemaVersion":'), key);
  await page.goto(game);
  await read(page, 'local', defaults);
  const saved = await advance(page, 'local');
  await page.reload();
  await read(page, 'local', saved);
}

async function restricted(page) {
  await page.goto(host);
  await page.setContent(`<iframe sandbox="allow-scripts" width="390" height="844" style="border:0" src="${game}"></iframe>`);
  const frame = page.frame({ url: game });
  assert(frame);
  assert.equal(await frame.evaluate(() => {
    try { localStorage.getItem('test'); } catch (error) { return error.name; }
  }), 'SecurityError');
  await read(frame, 'memory', defaults);
  await advance(frame, 'memory');
  const target = await frame.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets?.()[0]);
  if (target) {
    const box = await page.locator('iframe').boundingBox();
    await page.mouse.click(box.x + target.x, box.y + target.y);
    await read(frame, 'memory');
  }
}

function mockSDK({ key, raw, disabled }) {
  const log = window.sdkLog = [];
  window.CrazyGames = { SDK: {
    environment: 'crazygames',
    async init() {
      log.push('init');
      if (!disabled) await new Promise(resolve => { window.resumeSDK = resolve; });
      log.push('ready');
    },
    data: {
      getItem(name) {
        if (disabled) {
          log.push('disabled');
          throw Object.assign(new Error('dataModuleDisabled'), { code: 'dataModuleDisabled' });
        }
        if (name !== key) return null;
        log.push('read');
        return raw;
      },
      setItem(name, value) {
        log.push('write');
        window.cloudWrite = { name, value };
        raw = value;
      },
    },
  } };
}

async function installSDK(page, disabled = false) {
  const args = { key, raw, disabled };
  if (!loadsSDK) return page.addInitScript(mockSDK, args);
  // In the platform build, exercise the actual script tag and its load order.
  await page.route(sdk, route => route.fulfill({
    contentType: 'text/javascript', body: `(${mockSDK})(${JSON.stringify(args)})`,
  }));
}

async function delayed(page) {
  await installSDK(page);
  await page.goto(game, { waitUntil: 'commit' });
  await page.waitForFunction(() => !!window.resumeSDK);
  const pending = await page.evaluate(key => {
    dispatchEvent(new Event('pagehide'));
    return [!!window.__GAME_DEBUG__, localStorage.getItem(key), window.sdkLog];
  }, key);
  assert.deepEqual(pending, [false, null, ['init']], 'Game started or storage changed before SDK.init resolved');
  await page.evaluate(() => window.resumeSDK());
  await read(page, 'crazygames', progress);
  assert.deepEqual(await page.evaluate(() => window.sdkLog), ['init', 'ready', 'read']);
  const write = await page.evaluate(async soundEnabled => {
    const { save } = window.__GAME_DEBUG__;
    await save.patch({ soundEnabled });
    await save.flush();
    return window.cloudWrite;
  }, defaults.soundEnabled);
  assert.equal(write?.name, key);
  assert.deepEqual(JSON.parse(write.value).data, { ...progress, soundEnabled: defaults.soundEnabled });
}

async function disabled(page) {
  await installSDK(page, true);
  await page.goto(game);
  await read(page, 'local', defaults);
  assert.deepEqual(await page.evaluate(() => window.sdkLog), ['init', 'ready', 'disabled']);
  const saved = await advance(page, 'local');
  assert.equal(await page.evaluate(() => window.sdkLog.includes('write')), false);
  await page.reload();
  await read(page, 'local', saved);
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  await scenario('1. Local level and preferences survive reload', local);
  await scenario('2. Same-origin isolation and reset', isolation);
  await scenario('3. Malformed JSON recovery', corrupt);
  await scenario('4. Sandboxed iframe uses memory on SecurityError', restricted);
  await scenario('5. Delayed CrazyGames hydration and cloud write', delayed);
  await scenario('6. dataModuleDisabled falls back to local', disabled);
  console.log('PASS 6/6', root);
} finally {
  await browser.close();
}
