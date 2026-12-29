// Optional real-time route through 16 stages. Only reads the debug bridge.
// All navigation, moves, gusts, retries and star awards use the shipped UI.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const url = 'http://127.0.0.1/kites/'
const browser = await chromium.launch({ args: ['--no-sandbox'] })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (r) => {
    const p = r.request().url()
    if (!p.startsWith(url)) throw Error(p)
    return r.fulfill({ path: resolve(process.argv[2] || 'dist', p.slice(url.length) || 'index.html') })
  })
  await page.goto(url)
  await page.waitForFunction(() => document.fonts.size === 2 && !!window.__GAME_DEBUG__)
  const read = () =>
    page.evaluate(() => {
      const debug = window.__GAME_DEBUG__
      return [debug.getState(), debug.getInteractiveTargets(), debug.save.get()]
    })
  const finger = await page.context().newCDPSession(page)
  const tap = (id) => page.locator('#' + id).tap()
  await page.context().setOffline(true)
  const score = Array(50).fill(0)
  let best = 0
  for (const n of [3, 4, 5, 9, 10, 14, 19, 24, 29, 30, 34, 39, 40, 44, 49, 50]) {
    const [s] = await read()
    if (n !== s.level) {
      await tap('map')
      await tap('atlas-ch-' + Math.ceil(n / 10))
      await tap('stage-' + n)
    }
    assert.equal((await read())[0].level, n)
    for (const greedy of [4, 49].includes(n) ? [true, false] : [false]) {
      let readings = 0
      while (++readings < 200) {
        const [g, t, data] = await read()
        if (g.status !== 'playing') {
          const result = {
            n,
            greedy,
            status: g.status,
            hp: g.hull,
            score: g.score,
            speed: g.speedBonus,
            stars: g.stars,
            moves: g.moves,
            early: g.earlyMoves,
            counters: g.counters,
            raids: g.intercepted,
            gusts: g.gusts,
            elapsed: g.elapsedSec,
          }
          console.log(JSON.stringify(result))
          score[n - 1] = Math.max(score[n - 1], g.stars)
          assert.equal(data.stars, score.join(''))
          await page.locator('#next').waitFor()
          if (g.status === 'won') {
            const damage = g.maxHp.reduce((a, b) => a + b)
            assert.equal(g.score, damage * 5 + g.hull * 4 + g.speedBonus)
            best = Math.max(best, g.score)
            const stats = await page.locator('#stats').innerText()
            assert(stats.includes(g.score + ' pts') && stats.includes('+' + g.speedBonus + ' speed'))
            const trophy = await page.locator('#trophy').getAttribute('aria-label')
            assert(trophy.includes('stage ' + n + ', ' + g.elapsedSec.toFixed(2) + ' seconds'))
            if (g.stars === 3)
              assert(
                (await page.locator('#goal').innerText()).includes(
                  g.earlyMoves + (g.earlyMoves === 1 ? ' early swap' : ' early swaps'),
                ),
              )
          }
          assert.equal(data.bestScore, best)
          if (!greedy) assert.equal(g.status, 'won')
          await tap(greedy && g.status === 'won' ? 'again' : 'next')
          break
        }
        const to = !greedy && g.forecast >= 0 ? g.forecast : g.wind
        if (g.lane !== to) {
          const start = t.find((i) => i.id === 'pin')
          const dest = t.find((i) => i.id === 'slot-' + to)
          assert(start && dest)
          for (let step = 0; step <= 5; step++) {
            const x = start.x + ((dest.x - start.x) * step) / 5
            const y = start.y + ((dest.y - start.y) * step) / 5 - 26 * Math.sin((Math.PI * step) / 5)
            await finger.send('Input.dispatchTouchEvent', {
              type: step ? 'touchMove' : 'touchStart',
              touchPoints: [{ x, y }],
            })
          }
          await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        }
        await page.waitForTimeout(275)
      }
      assert(readings < 200)
    }
  }
  const [s, t, data] = await read()
  assert.equal(s.level, 1)
  assert.equal(data.currentLevel, 1)
  assert.equal(data.highestUnlockedLevel, 50)
  assert.equal(data.bestScore, best)
  assert.equal(data.stars, score.join(''))
  assert.deepEqual(errors, [])
  console.log('COMPLETE', data)
} finally {
  await browser.close()
}
