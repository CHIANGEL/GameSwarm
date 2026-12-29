// Drive the saved Lv 40 path with real pointer events, including on-board merges.
// Only the initial level/seed comes from the save bridge. No action mutates the game directly.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright')
const { levels } = JSON.parse(readFileSync(new URL('../qa_report/solver_report.json', import.meta.url)))
const { level, solution } = levels.at(-1)
const server = await preview({
  preview: { host: '127.0.0.1', port: 47184 },
  build: { outDir: 'dist' },
  base: '/games/windup/',
})
const browser = await chromium.launch()
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await p.goto(server.resolvedUrls.local[0])
  const ready = () => p.waitForFunction(() => window.__GAME_DEBUG__?.save.meta().hydrated)
  const state = () => p.evaluate(() => window.__GAME_DEBUG__.getState())
  await ready()
  await p.evaluate((l) => window.__GAME_DEBUG__.save.jumpToLevel(l), level)
  assert.equal((await state()).seed, solution.seed)
  const target = async (id) => {
    const t = await p.evaluate(
      (id) => window.__GAME_DEBUG__.getInteractiveTargets().find((a) => a.id === id),
      id,
    )
    assert.ok(t, 'Missing target ' + id)
    return { x: t.x, y: t.y }
  }
  const tap = async (id) => {
    const t = await target(id)
    await p.touchscreen.tap(t.x, t.y)
  }
  const session = await p.context().newCDPSession(p)
  const touch = (type, t) => session.send('Input.dispatchTouchEvent', { type, touchPoints: t ? [t] : [] })
  for (const wave of solution.waves) {
    if (wave.wave > 1) await tap('next')
    const before = await state()
    assert.equal(before.wave, wave.wave)
    for (const [id, x, y, action] of wave.actions) {
      if (id === 'buy') {
        await tap(id)
        continue
      }
      const from = await target(id),
        to = await target('cell-' + x + '-' + y)
      await touch('touchStart', from)
      await touch('touchMove', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })
      await touch('touchMove', to)
      await touch('touchEnd')
      const s = await state()
      const placed = [...s.items, ...s.dice].find((i) => i.id === id)
      if (action === 'merge') assert.equal(placed, undefined, 'Did not merge ' + id)
      else assert.deepEqual([placed.x, placed.y], [x, y])
    }
    const packed = await state()
    if (wave.wave === 5) {
      await p.reload()
      await ready()
      const restored = await state()
      for (const field of ['level', 'wave', 'coins', 'items', 'dice', 'counters', 'perfect', 'score', 'seed'])
        assert.deepEqual(restored[field], packed[field])
    }
    await tap('fight')
    while ((await state()).speed !== 4) await tap('speed')
    await p.waitForFunction(() => window.__GAME_DEBUG__.getState().status !== 'battle')
    const result = await state()
    assert.equal(result.status, 'won')
    for (const field of ['hearts', 'kills', 'shots', 'hits', 'score', 'coins', 'moves'])
      assert.equal(result[field], wave[field])
    console.log('Lv', result.level, 'wave', result.wave, 'score', result.score, 'hearts', result.hearts)
  }
  const winner = await state()
  const record = () => p.evaluate(() => Number(window.__GAME_DEBUG__.save.get().campRecords.slice(-5)))
  assert.equal(await record(), winner.score)
  assert.ok(winner.campCombo >= winner.peakCombo && winner.campCombo > 0)
  const count = 1 + Number(winner.perfect >= 6) + Number(winner.counters >= 6)
  assert.equal(Number(winner.stars.at(-1)), count)
  // On a second run choose the optional same-seed challenge instead of
  // letting a reload resume the next camp. Both must preserve the unlock.
  const rematch = process.argv.includes('--rematch')
  if (rematch) {
    await tap('rematch')
    const replay = await state()
    assert.equal(replay.level, level)
    assert.equal(replay.seed, winner.seed)
    assert.equal(replay.wave, 1)
    assert.equal(replay.status, 'prep')
    for (const key of ['score', 'campCombo', 'missedCounters', 'streakPrize']) assert.equal(replay[key], 0)
    assert.equal(await record(), winner.score)
  }
  await p.reload()
  await ready()
  assert.equal((await state()).level, rematch ? level : level + 1)
  assert.equal(Number((await state()).stars.at(-1)), count)
  assert.equal(await record(), winner.score)
  await tap('map')
  assert.ok(await p.locator('#map-endless').isEnabled())
  await tap('map-endless')
  await tap('map-start')
  assert.equal((await state()).mission.tag, 'NIGHT')
  assert.deepEqual(errors, [])
  console.log('PASS Lv 40, prep reload, stars, Moonwatch', rematch ? 'and replay' : 'and next checkpoint', count, 'stars')
} finally {
  await browser.close()
  server.httpServer.close()
}
