// node scripts/check_save.mjs [dist | dist-crazygames]
import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { parseArgs } from 'node:util'

const { chromium } = createRequire(import.meta.url)('playwright')
const { values, positionals } = parseArgs({ options: { dir: { type: 'string' } }, allowPositionals: true })
const root = realpathSync(values.dir ?? positionals[0] ?? 'dist')
const gameId = '017-windup-camp-defense'
const host = 'http://127.0.0.1/'
const url = host + 'games/' + gameId + '/'
const key = 'gameswarm:' + gameId + ':save'
const oldKey = 'windup-camp-v1'

// Frozen v1 solver replay, level 5 wave 3, after buying and merging.
const state = {
  level: 5, wave: 3, maxLevels: 20, status: 'prep', hearts: 3, coins: 16, score: 530,
  combo: 0, moves: 12, elapsedSec: 0, rows: 5, cols: 4, capacity: 20, slots: 1,
  items: [
    { kind: 'shield', id: 'shield', rank: 1, x: 0, y: 2 },
    { kind: 'cannon', id: 'gear1-0', rank: 3, x: 2, y: 1 },
    { kind: 'fan', id: 'gear1-1', rank: 2, x: 0, y: 0 },
    { kind: 'coil', id: 'gear3-0', rank: 1, x: 3, y: 2 },
    { kind: 'cannon', id: 'extra3-0', rank: 1, x: 1, y: 2 },
  ],
  dice: [
    { id: 'die0', pips: 6, pattern: 'cross', effect: 'speed', x: 1, y: 1 },
    { id: 'die1', pips: 5, pattern: 'horizontal', effect: 'crit', x: -1, y: -1 },
    { id: 'die2', pips: 3, pattern: 'cross', effect: 'pulse', x: -1, y: -1 },
  ],
  enemies: [], kills: 0, count: 16, spawned: 0, upcoming: 'rush', guards: 0, seed: 1, buys: 1,
}
const legacy = JSON.stringify({
  game: JSON.stringify({ state, rng: 110423207, order: ['die0'] }),
  muted: true, haptics: false, skipped: true,
})

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.setDefaultTimeout(10_000)
  // Load either build in a subdirectory, without a real platform account or network.
  await page.route('**/*', route => {
    const request = route.request().url()
    if (request === host) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    if (request === 'https://sdk.crazygames.com/crazygames-sdk-v3.js')
      return route.fulfill({ contentType: 'text/javascript', body: '' })
    if (request.startsWith(url)) {
      const file = decodeURIComponent(request.slice(url.length).split('?')[0]) || 'index.html'
      const asset = realpathSync(path.resolve(root, file))
      if (asset.startsWith(root + path.sep)) return route.fulfill({ path: asset })
    }
    errors.push(request)
    return route.abort()
  })
  await page.goto(host)
  await page.evaluate(([name, raw]) => localStorage.setItem(name, raw), [oldKey, legacy])
  await page.goto(url)

  async function read() {
    await page.waitForFunction(() => window.__GAME_DEBUG__?.save?.meta().hydrated)
    const result = await page.evaluate(([key, oldKey]) => {
      const debug = window.__GAME_DEBUG__
      debug.save.flush()
      return {
        data: debug.save.get(), meta: debug.save.meta(), live: debug.getState(),
        envelope: JSON.parse(localStorage.getItem(key)), old: localStorage.getItem(oldKey),
      }
    }, [key, oldKey])
    assert.equal(result.old, legacy, 'Legacy backup changed')
    assert.equal(result.meta.key, key)
    assert.equal(result.meta.adapter, 'local')
    assert.deepEqual(result.envelope, { schemaVersion: 1, data: result.data })
    assert.ok(Object.values(result.data).every(v => ['number', 'string', 'boolean'].includes(typeof v)))
    assert.equal(result.live.level, result.data.currentLevel)
    assert.equal(result.live.maxLevels, 40)
    assert.equal(result.live.status, 'prep')
    assert.equal(result.live.coins, result.data.coins)
    return result
  }

  const { data, live } = await read()
  for (const k of ['level', 'wave', 'score', 'coins', 'seed', 'buys', 'moves', 'items', 'dice'])
    assert.deepEqual(live[k], state[k], 'Failed to migrate ' + k)
  assert.equal(data.highestUnlockedLevel, state.level)
  assert.equal(data.bestScore, state.score)
  assert.equal(data.tutorialCompleted, true)
  assert.equal(data.soundEnabled, false)
  assert.equal(data.hapticsEnabled, false)
  assert.equal(live.muted, true)
  assert.equal(live.haptics, false)
  assert.equal(live.perfect, 0)
  assert.equal(live.counters, 0)
  assert.equal(live.campCombo, 0)
  assert.equal(live.missedCounters, 0)
  assert.equal(data.campRecords, '0'.repeat(200))
  await page.reload()
  assert.deepEqual((await read()).data, data)

  await page.evaluate(() => window.__GAME_DEBUG__.save.patch({ soundEnabled: true, hapticsEnabled: true }))
  const unmuted = await read()
  assert.equal(unmuted.live.muted, false)
  assert.equal(unmuted.live.haptics, true)
  assert.equal(unmuted.live.wave, state.wave)
  await page.evaluate(() => window.__GAME_DEBUG__.save.patch({
    campCombo: 12, missedCounters: 2, campRecords: '02810'.padEnd(200, '0'),
    coins: 81, perfect: 2, counters: 1, stars: '32'.padEnd(40, '0'),
  }))
  const updated = await read()
  assert.equal(updated.live.coins, 81)
  assert.equal(updated.live.perfect, 2)
  assert.equal(updated.live.counters, 1)
  await page.reload()
  const resumed = await read()
  assert.deepEqual(resumed.data, updated.data)
  assert.deepEqual(resumed.live.items, state.items)
  assert.deepEqual(resumed.live.dice, state.dice)
  assert.equal(resumed.live.wave, state.wave)
  assert.equal(resumed.live.campCombo, 12)
  assert.equal(resumed.live.missedCounters, 2)
  assert.equal(resumed.data.campRecords.slice(0, 5), '02810')

  await page.evaluate(() => window.__GAME_DEBUG__.save.jumpToLevel(47))
  const endless = await read()
  assert.equal(endless.live.level, 47)
  assert.equal(endless.live.campCombo, 0)
  assert.equal(endless.live.missedCounters, 0)
  assert.equal(endless.data.campRecords, resumed.data.campRecords)
  assert.equal(endless.live.wave, 1)
  assert.equal(endless.data.highestUnlockedLevel, 47)
  assert.equal(endless.data.stars, '32'.padEnd(40, '0'))
  await page.reload()
  assert.deepEqual((await read()).data, endless.data)
  await page.evaluate(() => window.__GAME_DEBUG__.save.reset())
  const reset = await read()
  assert.equal(reset.live.level, 1)
  assert.equal(reset.data.highestUnlockedLevel, 1)
  assert.equal(reset.data.stars, '0'.repeat(40))
  assert.equal(reset.data.tutorialCompleted, false)
  assert.equal(reset.data.campRecords, '0'.repeat(200))
  await page.reload()
  assert.deepEqual((await read()).data, reset.data, 'Reset resurrected a legacy save')
  assert.deepEqual(errors, [])
  console.log('PASS v1 migration, prep restore, preferences, medals, endless and reset', root)
} finally {
  await browser.close()
}
