// Use the shared Playwright installation exposed by scripts/env.sh.
import { createRequire } from 'node:module'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)('playwright')
const server = await preview({
  preview: { host: '127.0.0.1', port: 47271, open: false },
  build: { outDir: process.argv[2] || 'dist' },
  base: '/games/windup/',
})
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] })
const failures = []
async function run(width, height, mobile) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
  const p = await ctx.newPage()
  p.on('response', (r) => {
    if (r.status() >= 400 || !r.url().startsWith(url)) failures.push([r.url(), r.status()])
  })
  p.on('pageerror', (e) => failures.push(String(e)))
  p.on('console', (e) => {
    if (e.type() === 'error') failures.push(e.text())
  })
  await p.addInitScript(() => {
    window.vibrations = []
    Object.defineProperty(navigator, 'vibrate', {
      value: (pattern) => {
        window.vibrations.push(pattern)
        return true
      },
    })
  })
  await p.goto(url)
  await p.waitForFunction(() => window.__GAME_DEBUG__ && document.fonts.check('24px "Lilita One"'))
  const info = () =>
    p.evaluate(() => {
      const d = window.__GAME_DEBUG__
      return {
        s: d.getState(),
        audio: d.getAudioLog().length,
        haptics: d.getHapticsLog().length,
        physical: window.vibrations.length,
      }
    })
  const targets = () => p.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
  const xy = async (id) => {
    const a = (await targets()).find((t) => t.id === id)
    assert.ok(a, 'Missing interactive target ' + id)
    return { x: a.x, y: a.y }
  }
  const tap = async (id) => {
    const { x, y } = await xy(id)
    if (mobile) await p.touchscreen.tap(x, y)
    else await p.mouse.click(x, y)
  }
  const cdp = await ctx.newCDPSession(p)
  const drag = async (id, end) => {
    const a = await xy(id),
      b = typeof end === 'string' ? await xy(end) : end
    if (!mobile) {
      await p.mouse.move(a.x, a.y)
      await p.mouse.down()
      await p.mouse.move(b.x, b.y, { steps: 7 })
      return p.mouse.up()
    }
    const move = (type, point) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
    await move('touchStart', a)
    await move('touchMove', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
    await move('touchMove', b)
    await move('touchEnd')
  }
  const frozen = async () => {
    const a = await info()
    assert.ok(a.s.paused && a.s.muted)
    await p.waitForTimeout(270)
    assert.deepEqual(await info(), a)
    return a.s
  }
  const before = await info()
  assert.equal(before.s.tutorial.id, 'gear1-0')
  await drag('gear1-0', { x: 1, y: 1 })
  assert.deepEqual((await info()).s.items, before.s.items)
  for (const [id, goal] of [
    ['gear1-0', 'cell-2-1'],
    ['gear1-1', 'cell-0-0'],
    ['die0', 'cell-1-1'],
  ]) {
    assert.equal((await info()).s.tutorial.id, id)
    await drag(id, goal)
  }
  const packed = (await info()).s
  assert.equal(packed.links.filter((i) => i.dice.length).length, 2)
  await tap('undo')
  assert.equal((await info()).s.dice[0].x, -1)
  await tap('die0')
  await p.reload()
  await p.waitForFunction(() => window.__GAME_DEBUG__)
  assert.deepEqual((await info()).s.items, packed.items)
  assert.deepEqual((await info()).s.dice, packed.dice)
  await tap('fight')
  await p.waitForTimeout(510)
  await tap('rules')
  const suspended = await frozen()
  assert.equal(suspended.status, 'battle')
  assert.equal(await p.locator('dialog[open] article svg').count(), 4)
  await tap('replay')
  assert.ok((await info()).s.practice)
  await tap('skip')
  assert.equal((await info()).s.tutorial, null)
  await tap('rules')
  await tap('restart')
  assert.equal((await info()).s.status, 'battle')
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await frozen()
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await p.waitForTimeout(230)
  assert.ok((await info()).s.elapsedSec > suspended.elapsedSec)
  await tap('rules')
  await tap('resume')
  await tap('map')
  assert.equal((await frozen()).status, 'battle')
  assert.ok(await p.locator('#map-endless').isDisabled())
  for (let chapter = 0; chapter < 4; chapter++) {
    const stops = (await targets()).filter((t) => t.id.startsWith('map-level-'))
    assert.deepEqual(
      stops.map((t) => t.id),
      Array.from({ length: 10 }, (_, i) => 'map-level-' + (10 * chapter + i + 1)),
    )
    for (const t of stops) assert.ok(t.x > 0 && t.x < width && t.y > 0 && t.y < height)
    await tap('map-next')
  }
  await tap('map-close')
  assert.ok(!(await info()).s.paused)
  await tap('speed')
  await tap('speed')
  await p.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won')
  // The next wave must be recoverable even before clicking through the victory screen.
  assert.equal(await p.evaluate(() => window.__GAME_DEBUG__.save.get().wave), 2)
  await tap('next')
  await tap('gear2-0')
  assert.ok((await info()).s.items.some((i) => i.rank === 2))
  await tap('buy')
  assert.equal((await info()).s.buys, 1)
  await tap('undo')
  assert.equal((await info()).s.buys, 0)
  await tap('map')
  await tap('map-prev')
  await tap('map-level-39')
  await tap('map-start')
  const hard = (await info()).s
  assert.equal(hard.level, 39)
  assert.equal(hard.mission.tag, 'HARD')
  assert.equal(hard.capacity, 13)
  await tap('gear1-1')
  const challenge = (await info()).s
  await tap('fight')
  await tap('speed')
  await tap('speed')
  await p.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'lost')
  assert.ok((await info()).s.recap)
  // Measure in-page event-to-frame latency without counting Playwright transport.
  await p.evaluate(() => {
    document.addEventListener(
      'pointerup',
      () => {
        const start = performance.now()
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            window.retryMs = performance.now() - start
          }),
        )
      },
      { once: true, capture: true },
    )
  })
  await tap('retry')
  await p.waitForFunction(() => Number.isFinite(window.retryMs))
  const retryMs = await p.evaluate(() => window.retryMs)
  const retry = (await info()).s
  assert.equal(retry.status, 'prep')
  assert.equal(retry.elapsedSec, 0)
  assert.deepEqual(retry.items, challenge.items)
  assert.deepEqual(retry.dice, challenge.dice)
  assert.ok(retryMs < 300, 'Retry took ' + retryMs + ' ms')
  console.log('Level 39 retry latency (ms)', retryMs)
  const summary = await p.evaluate(() => window.__GAME_DEBUG__.getTelemetry())
  console.log(width, height, summary)
  await ctx.close()
}
try {
  await run(1280, 720, false)
  await run(390, 844, true)
  assert.deepEqual(failures, [])
  console.log(
    'PASS: subpath, input, placement, storage, modal, practice, blur, battle, shop, undo, map, HARD, retry',
  )
} finally {
  await browser.close()
  server.httpServer.close()
}
