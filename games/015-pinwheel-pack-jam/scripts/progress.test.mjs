import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { maxLevels } from '../src/core/levels.ts';

const key = 'gameswarm:015-pinwheel-pack-jam:save';
const active = [];
let instance = 0;
let local;
function storage() {
  const items = new Map();
  return {
    getItem: (name) => items.get(name) ?? null,
    setItem: (name, data) => items.set(name, data),
  };
}

beforeEach(() => {
  local = storage();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: local });
});
afterEach(() => {
  for (const save of active.splice(0)) save.dispose();
  delete globalThis.window;
});
async function load() {
  const api = await import(`../src/progress.ts?instance=${instance++}`);
  active.push(api.save);
  await api.save.init();
  return api;
}

test('fresh install or malformed legacy data does not write a save', async () => {
  local.setItem('gameswarm_best', '900');
  local.setItem('ppj.mute', '3');
  local.setItem('ppj.haptics', '-1');
  local.setItem('ppj.unlocked', 'Infinity');
  local.setItem('ppj.best1', '99999999999999999');
  local.setItem('ppj.best2', '0x23');
  local.setItem('ppj.best51', '200');
  const { save, starsAt } = await load();
  assert.equal(save.meta().key, key);
  assert.equal(save.meta().adapter, 'local');
  assert.equal(maxLevels, 50);
  const d = save.get();
  assert.equal(Object.keys(d).length, 6 + 2 * maxLevels);
  assert.deepEqual([d.currentLevel, d.highestUnlockedLevel, d.bestScore], [1, 1, 0]);
  assert.deepEqual([d.tutorialCompleted, d.soundEnabled, d.hapticsEnabled], [false, true, true]);
  assert.equal(starsAt(1), 0);
  save.flush();
  assert.equal(local.getItem(key), null);
});

test('legacy import, old final win, reset, reload and an empty platform account', async () => {
  local.setItem('ppj.mute', '1');
  local.setItem('ppj.haptics', '0');
  local.setItem('ppj.unlocked', '20');
  local.setItem('ppj.best1', '300');
  local.setItem('ppj.best20', '2300');
  const { save, starsAt } = await load();
  const d = save.get();
  assert.deepEqual([d.currentLevel, d.highestUnlockedLevel, d.bestScore], [21, 21, 2300]);
  assert.deepEqual([d.tutorialCompleted, d.soundEnabled, d.hapticsEnabled], [true, false, false]);
  assert.deepEqual([d.best1, d.best20, starsAt(1), starsAt(2), starsAt(20)], [300, 2300, 2, 0, 2]);
  save.flush();
  assert.deepEqual(JSON.parse(local.getItem(key)), { schemaVersion: 1, data: d });
  save.reset();
  assert.equal(local.getItem('ppj.best20'), '2300');
  assert.deepEqual((await load()).save.get(), save.get());
  const data = storage();
  window.CrazyGames = { SDK: { init: async () => {}, data } };
  const cloud = (await load()).save;
  assert.equal(cloud.meta().adapter, 'crazygames');
  assert.deepEqual(cloud.get(), save.get());
  cloud.flush();
  assert.equal(data.getItem(key), null);
});

test('independent bests and stars across all 50 levels, replays and reload', async () => {
  const { save, recordWin, starsAt } = await load();
  for (let level = 1; level <= maxLevels; level++) {
    recordWin(level, 2, level * 100);
    recordWin(level, 3, level * 90);
    recordWin(level, 1, level * 110);
    const d = save.get();
    assert.equal(d.tutorialCompleted, true);
    assert.equal(d.currentLevel, Math.min(maxLevels, level + 1));
    assert.equal(d.highestUnlockedLevel, d.currentLevel);
    assert.equal(d.bestScore, level * 110);
    assert.equal(d[`best${level}`], level * 110);
    assert.equal(starsAt(level), 3);
  }
  recordWin(2, 1, 20);
  assert.equal(save.get().highestUnlockedLevel, maxLevels);
  assert.equal(save.get().bestScore, maxLevels * 110);
  assert.equal(save.get().currentLevel, 3);
  const snapshot = save.get();
  for (const level of [0, -1, 51, 1.1, NaN, Infinity]) {
    recordWin(level, 3, 999999);
    assert.equal(starsAt(level), 0);
  }
  assert.deepEqual(save.get(), snapshot);
  window.dispatchEvent(new Event('pagehide'));
  assert.deepEqual((await load()).save.get(), snapshot);
});

test('normalize malformed envelope values and enforce field types on patch', async () => {
  local.setItem(
    key,
    JSON.stringify({
      schemaVersion: 1,
      data: {
        currentLevel: 8.9,
        highestUnlockedLevel: -30,
        bestScore: -100,
        soundEnabled: 0,
        stars1: 9,
        stars2: -1,
        stars3: 2.9,
        best1: 82.3,
        best2: -10,
        best3: 1e30,
        board: {},
        stars51: 3,
      },
    }),
  );
  const { save } = await load();
  const d = save.get();
  assert.deepEqual([d.currentLevel, d.highestUnlockedLevel, d.bestScore, d.soundEnabled], [8, 8, 82, true]);
  assert.deepEqual([d.stars1, d.stars2, d.stars3, d.best1, d.best2, d.best3], [3, 0, 2, 82, 0, 0]);
  assert.ok(!('board' in d || 'stars51' in d));
  assert.equal(save.patch({ currentLevel: Infinity, stars1: NaN, hapticsEnabled: 'no', best1: [] }), false);
  assert.deepEqual(save.get(), d);
});

test('debug only restarts on explicit jumps, real level changes and reset', async () => {
  const { saveDebug } = await load();
  const calls = [];
  const debug = saveDebug((restart) =>
    calls.push([restart, debug.get().currentLevel, debug.get().soundEnabled]),
  );
  debug.patch({ soundEnabled: false, hapticsEnabled: false });
  debug.patch({ soundEnabled: false });
  debug.jumpToLevel(NaN);
  debug.jumpToLevel(9);
  debug.patch({ currentLevel: 9.1, tutorialCompleted: true });
  debug.patch({ currentLevel: 200 });
  debug.patch({ highestUnlockedLevel: 2 });
  assert.equal(debug.get().highestUnlockedLevel, 50);
  debug.flush();
  assert.equal(debug.meta().pending, false);
  debug.reset();
  assert.deepEqual(calls, [
    [false, 1, false],
    [true, 9, false],
    [false, 9, false],
    [true, 50, false],
    [true, 1, true],
  ]);
  assert.deepEqual(JSON.parse(local.getItem(key)).data, debug.get());
});

test('storage blocked, progress and bridge still work in memory', async () => {
  Object.defineProperty(window, 'localStorage', {
    get() {
      throw new DOMException('Denied', 'SecurityError');
    },
  });
  const { save, recordWin, starsAt } = await load();
  assert.equal(save.meta().adapter, 'memory');
  recordWin(1, 2, 300);
  save.flush();
  assert.equal(starsAt(1), 2);
  assert.equal(save.get().currentLevel, 2);
});
