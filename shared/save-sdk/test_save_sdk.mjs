// Run with the shared Node 22 toolchain. No browser, transpiler or npm install needed.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { SAVE_LIMIT_BYTES, SaveManager, storageKey } from './index.ts';

const gameId = '001-demo';
const key = 'gameswarm:001-demo:save';
const defaults = { currentLevel: 1, soundEnabled: true, coins: 0, name: '' };
const envelope = (data, schemaVersion = 1) => JSON.stringify({ schemaVersion, data });

function store(raw) {
  const items = new Map(raw === undefined ? [] : [[key, raw]]);
  const writes = [];
  return {
    writes, items,
    getItem: k => items.get(k) ?? null,
    setItem(k, v) { writes.push(k); items.set(k, v); },
  };
}

let local;
const active = [];
function create(options = {}) {
  const save = new SaveManager({ defaults, gameId, schemaVersion: 1, ...options });
  active.push(save);
  return save;
}

beforeEach(() => {
  local = store();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: local });
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
});

afterEach(() => {
  for (const save of active.splice(0)) save.dispose();
  delete globalThis.window;
  delete globalThis.document;
});

test('strict namespaces, schema version and scalar defaults', () => {
  assert.equal(storageKey(gameId), key);
  for (const id of ['', null, 'ab', 'a:b', 'A-b', 'a-b-', 'a--b', '/abc', 'abc\n', 'a'.repeat(50)]) {
    assert.throws(() => create({ gameId: id }));
  }
  for (const schemaVersion of [0, -1, 1.5, Infinity]) assert.throws(() => create({ schemaVersion }));
  for (const board of [[1], {}, null, NaN, Infinity]) assert.throws(() => create({ defaults: { board } }));
});

test('two same-origin managers and reset never change each other’s keys', async () => {
  const a = create();
  const b = create({ gameId: '002-test' });
  await Promise.all([a.init(), b.init()]);
  for (const [save, coins] of [[a, 1], [b, 2]]) {
    save.patch({ coins });
    save.flush();
  }
  a.reset();
  assert.deepEqual(JSON.parse(local.getItem(key)).data, defaults);
  assert.equal(JSON.parse(local.getItem(b.meta().key)).data.coins, 2);
  assert.deepEqual(local.writes, [key, 'gameswarm:002-test:save', key]);
});

test('init is single-flight, blocks all early writes and reads cloud before gameplay', async () => {
  const gate = Promise.withResolvers();
  const data = store(envelope({ currentLevel: 12 }));
  let calls = 0;
  window.CrazyGames = { SDK: { init() { calls++; return gate.promise; }, data } };
  local.items.set(key, envelope({ currentLevel: 2 }));
  const save = create();
  const pending = save.init();
  assert.equal(save.init(), pending);
  assert.equal(save.meta().hydrated, false);
  assert.throws(() => save.get());
  assert.equal(save.patch({ currentLevel: 4 }), false);
  save.reset();
  save.flush();
  window.dispatchEvent(new Event('pagehide'));
  gate.resolve();
  await pending;
  assert.equal(calls, 1);
  assert.equal(save.meta().adapter, 'crazygames');
  assert.equal(save.get().currentLevel, 12);
  save.flush();
  assert.deepEqual([data.writes, local.writes], [[], []]);
  save.patch({ coins: 9 });
  save.flush();
  assert.equal(data.getItem(key), local.getItem(key));
  assert.equal(JSON.parse(data.getItem(key)).data.currentLevel, 12);
});

test('a healthy empty platform does not hydrate a different account from a local backup', async () => {
  window.CrazyGames = { SDK: { init: async () => {}, data: store() } };
  local.items.set(key, envelope({ currentLevel: 8 }));
  const save = create();
  await save.init();
  assert.deepEqual(save.get(), defaults);
  assert.deepEqual(local.writes, []);
});

test('a late SDK completion cannot replace the selected adapter or receive writes', async () => {
  const gate = Promise.withResolvers();
  const data = store(envelope({ currentLevel: 10 }));
  window.CrazyGames = { SDK: { init: () => gate.promise, data } };
  local.items.set(key, envelope({ currentLevel: 5 }));
  const save = create({ initTimeoutMs: 5 });
  await save.init();
  gate.resolve();
  await delay(0);
  save.patch({ coins: 1 });
  save.flush();
  assert.equal(save.get().currentLevel, 5);
  assert.equal(save.meta().adapter, 'local');
  assert.deepEqual(data.writes, []);
  assert.deepEqual(local.writes, [key]);
});

test('disabled environment, rejected init, missing data, read errors and bad cloud JSON use local', async () => {
  const data = store();
  local.items.set(key, envelope({ currentLevel: 7 }));
  for (const override of [
    { environment: 'disabled' }, { init: async () => { throw Error('offline'); } }, { data: undefined },
    { data: { ...data, getItem() { throw { code: 'dataModuleDisabled' }; } } },
    { data: store('{broken') },
  ]) {
    window.CrazyGames = { SDK: { data, init: async () => {}, ...override } };
    const save = create();
    await save.init();
    assert.equal(save.meta().adapter, 'local');
    assert.equal(save.get().currentLevel, 7);
    save.patch({ coins: save.get().coins + 1 });
    save.flush();
    assert.deepEqual(window.CrazyGames.SDK.data?.writes ?? [], []);
  }
});

test('cloud write failure promotes the hot backup, quota failure then retains progress in memory', async () => {
  const fail = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  window.CrazyGames = { SDK: { init: async () => {}, data: { ...store(), setItem: fail } } };
  const save = create();
  await save.init();
  save.patch({ coins: 6 });
  save.flush();
  assert.equal(save.meta().adapter, 'local');
  local.setItem = fail;
  save.patch({ coins: 7 });
  save.flush();
  assert.equal(save.meta().adapter, 'memory');
  assert.equal(save.get().coins, 7);
  assert.equal(JSON.parse(local.getItem(key)).data.coins, 6);
});

test('restricted localStorage property never prevents starting or saving', async () => {
  Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Denied', 'SecurityError'); } });
  const save = create();
  await save.init();
  assert.equal(save.meta().adapter, 'memory');
  save.patch({ coins: 3 });
  save.flush();
  assert.equal(save.get().coins, 3);
});

test('ordered upgrades retain valid fields, drop removed fields and fill new defaults', async () => {
  local.items.set(key, envelope({ stage: 6, removed: 9, soundEnabled: false }));
  const order = [];
  const save = create({
    schemaVersion: 3,
    migrations: {
      1: old => { order.push(1); return { ...old, level: old.stage + 1 }; },
      2: old => { order.push(2); return { ...old, currentLevel: old.level + 1 }; },
    },
  });
  await save.init();
  assert.deepEqual(order, [1, 2]);
  assert.deepEqual(save.get(), { ...defaults, currentLevel: 8, soundEnabled: false });
  assert.equal(save.meta().pending, true);
  save.flush();
  assert.equal(local.getItem(key), envelope(save.get(), 3));
});

test('unsupported versions, failed migrations and oversized records are never overwritten', async () => {
  for (const [raw, migrations] of [
    [envelope(defaults, 3)], [envelope(defaults)], [envelope(defaults), { 1: () => JSON.parse('!') }],
    [envelope({ name: 'x'.repeat(SAVE_LIMIT_BYTES) }, 2)],
  ]) {
    local.items.set(key, raw);
    const save = create({ schemaVersion: 2, migrations });
    await save.init();
    assert.equal(save.meta().adapter, 'memory');
    save.patch({ coins: 100 });
    save.flush();
    assert.equal(local.getItem(key), raw);
  }
});

test('legacy key import is one-time and reset does not resurrect progress', async () => {
  local.items.set('001-demo:old', '9');
  let imports = 0;
  const legacyMigrate = read => { imports++; return { currentLevel: Number(read('001-demo:old')) }; };
  const save = create({ legacyMigrate });
  await save.init();
  assert.equal(save.get().currentLevel, 9);
  save.flush();
  save.reset();
  const next = create({ legacyMigrate });
  await next.init();
  assert.deepEqual(next.get(), defaults);
  assert.equal(imports, 1);
  assert.equal(local.getItem('001-demo:old'), '9');
});

test('invalid input and mutation of returned snapshots cannot corrupt live state', async () => {
  local.items.set(key, envelope({ currentLevel: '3', coins: 4, soundEnabled: 0, removed: 9 }));
  const save = create({ normalize: d => ({ ...d, coins: Math.max(0, d.coins) }) });
  await save.init();
  save.get().coins = 33;
  assert.equal(save.patch({ coins: Infinity, soundEnabled: 'no', board: [1, 2] }), false);
  assert.deepEqual(save.get(), { ...defaults, coins: 4 });
  assert.equal(save.patch({ coins: -3 }), true);
  assert.equal(save.get().coins, 0);
});

test('strict UTF-8 limit includes the envelope and rejection preserves the last good save', async () => {
  const save = create();
  await save.init();
  const size = SAVE_LIMIT_BYTES - Buffer.byteLength(envelope(defaults));
  const name = 'x'.repeat(size - 1);
  assert.equal(save.patch({ name }), true);
  save.flush();
  assert.equal(Buffer.byteLength(local.getItem(key)), SAVE_LIMIT_BYTES - 1);
  assert.equal(save.patch({ name: name + 'x' }), false);
  assert.equal(save.patch({ name: '界'.repeat(300_000) }), false);
  save.flush();
  assert.equal(save.get().name, name);
  assert.deepEqual(local.writes, [key]);
});

test('debounce coalesces changes and ignores identical or reverted payloads', async () => {
  const save = create({ debounceMs: 10 });
  await save.init();
  save.patch({ coins: 1 });
  save.patch({ coins: 2 });
  assert.deepEqual(local.writes, []);
  await delay(30);
  assert.equal(JSON.parse(local.getItem(key)).data.coins, 2);
  assert.equal(save.patch({ coins: 2 }), false);
  save.patch({ coins: 3 });
  save.patch({ coins: 2 });
  save.flush();
  assert.deepEqual(local.writes, [key]);
});

test('hidden, pagehide and beforeunload synchronously flush pending writes only', async () => {
  const save = create();
  await save.init();
  save.patch({ coins: 1 });
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(local.writes, []);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(local.writes, [key]);
  for (const event of ['pagehide', 'beforeunload']) {
    save.patch({ coins: save.get().coins + 1 });
    window.dispatchEvent(new Event(event));
    window.dispatchEvent(new Event(event));
    assert.equal(local.writes.length, save.get().coins);
    assert.equal(save.meta().pending, false);
  }
});

test('custom platform precedence, failed probe and opt-out of the local backup', async () => {
  const custom = { name: 'test-host', ...store(envelope({ currentLevel: 10 })) };
  const save = create({ localBackup: false })
    .registerAdapter(custom)
    .registerAdapter({ name: 'skipped', init: () => false });
  await save.init();
  assert.throws(() => save.registerAdapter(custom));
  assert.equal(save.meta().adapter, 'test-host');
  assert.equal(save.get().currentLevel, 10);
  save.patch({ coins: 8 });
  save.flush();
  assert.deepEqual(custom.writes, [key]);
  assert.deepEqual(local.writes, []);
});

test('corrupt local JSON waits for real gameplay before repair', async () => {
  for (const raw of ['{bad', 'null', '[]', envelope(null)]) {
    local.items.set(key, raw);
    const save = create();
    await save.init();
    assert.equal(save.meta().adapter, 'local');
    assert.deepEqual(save.get(), defaults);
    save.flush();
    assert.equal(local.getItem(key), raw);
    save.patch({ currentLevel: 4 });
    save.flush();
    assert.equal(JSON.parse(local.getItem(key)).data.currentLevel, 4);
  }
});

test('platform changes leave a newer backup intact and survive backup write failure', async () => {
  const data = store(envelope({ currentLevel: 8 }));
  window.CrazyGames = { SDK: { init: async () => {}, data } };
  const newer = envelope({ currentLevel: 9 }, 2);
  local.items.set(key, newer);
  const save = create();
  await save.init();
  save.patch({ coins: 1 });
  save.flush();
  assert.equal(local.getItem(key), newer);
  local.items.clear();
  local.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  const next = create();
  await next.init();
  next.patch({ coins: 2 });
  next.flush();
  assert.equal(next.meta().adapter, 'crazygames');
  assert.equal(JSON.parse(data.getItem(key)).data.coins, 2);
});
