// Post-build regression. Drive rendered paths with Chromium touch events.
// Independent certification and blind onboarding are separate from this test.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile, mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { once } from 'node:events'

const { chromium } = createRequire(import.meta.url)('playwright')
const root = new URL('../dist/', import.meta.url)
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
}
const server = createServer(async (req, res) => {
  const path = req.url === '/bay/' ? 'index.html' : req.url.slice('/bay/'.length)
  try {
    const url = new URL(path, root)
    if (!url.href.startsWith(root.href)) throw Error('Invalid path')
    const content = await readFile(url)
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' })
    res.end(content)
  } catch {
    res.writeHead(404).end()
  }
})
const feedback = process.argv.includes('--feedback')
const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    ...(feedback ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
  ],
})
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/bay/'
  if (feedback) {
    const { checkFeedback } = await import('./check_feedback.mjs')
    await checkFeedback(browser, base, false)
    await checkFeedback(browser, base, true)
  } else await replay(base)
} catch (e) {
  const page = browser.contexts()[0]?.pages()[0]
  if (page) {
    await mkdir('test-results', { recursive: true })
    await page.screenshot({ path: 'test-results/replay-failure.png' })
    console.log(await page.evaluate(() => window.__GAME_DEBUG__?.getState()))
  }
  throw e
} finally {
  await browser.close()
  server.close()
}

async function replay(base) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (!r.ok() || !r.url().startsWith(base)) errors.push(r.url())
  })
  const session = await page.context().newCDPSession(page)
  const touch = (type, point) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  const tap = (id) => page.locator('#' + id).tap({ timeout: 5000 })
  const state = () =>
    page.evaluate(() => {
      const { level, route, status, eggs, moves, reason, elapsedSec } = window.__GAME_DEBUG__.getState()
      return { level, route, status, eggs, moves, reason, elapsedSec }
    })
  const freeze = () =>
    page.evaluate(() => {
      const d = window.__GAME_DEBUG__
      return [d.getState(), d.getAudioLog(), d.getHapticsLog()]
    })
  async function drag() {
    const [start, ...path] = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
    await touch('touchStart', { x: start.x, y: start.y })
    for (const { x, y } of path) {
      await touch('touchMove', { x, y })
      await page.waitForTimeout(48)
    }
    await touch('touchEnd')
  }

  await page.goto(base)
  await page.waitForFunction(() => !!window.__GAME_DEBUG__)
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => document.fonts.check('1000 18px Nunito')))
  if (!process.argv.includes('--layout-only')) {
    let firstBest
    for (let level = 1; level <= 50; level++) {
      assert.equal((await state()).level, level)
      if (level === 2) {
        assert.equal(
          await page.locator('#timer').textContent(),
          'Beat ' + (firstBest / 100).toFixed(2) + 's',
        )
      }
      for (let move = 0; move < 5; move++) {
        const { route } = await state()
        await drag()
        if (move === 0 && (level === 1 || level === 41)) {
          await tap('help')
          const before = await freeze()
          assert.ok(before[0].paused)
          await page.waitForTimeout(450)
          assert.deepEqual(await freeze(), before)
          await tap('resume')
        }
        await page.waitForFunction(
          (route) => {
            const s = window.__GAME_DEBUG__.getState()
            return s.status !== 'playing' || s.route !== route || s.elapsedSec >= 30
          },
          route,
          { timeout: 6500 },
        )
        const after = await state()
        assert.notEqual(after.status, 'lost', JSON.stringify(after))
        if (after.status === 'won') break
        await page.waitForTimeout(370)
      }
      const result = await state()
      assert.equal(result.status, 'won', JSON.stringify(result))
      console.log(level, result.moves, 'digs', result.eggs, 'eggs', result.elapsedSec.toFixed(2) + 's')
      await page.locator('#result[open] #card').waitFor({ timeout: 5000 })
      const card = await page.evaluate(() => {
        const debug = window.__GAME_DEBUG__
        const { level, stars, bestCombo, firstEggSec } = debug.getState()
        return {
          stars,
          bestCombo,
          firstEggSec,
          best: Number(debug.save.get().bestTimes.split(',')[level - 1]),
          label: document.getElementById('card').getAttribute('aria-label'),
        }
      })
      assert.ok(card.firstEggSec > 0 && card.firstEggSec <= result.elapsedSec)
      assert.ok(card.label.includes(card.bestCombo + ' gulp streak'))
      assert.ok(card.label.includes((result.elapsedSec - card.firstEggSec).toFixed(2) + ' seconds'))
      if (card.stars === 3) assert.equal(card.best, Math.round(result.elapsedSec * 100))
      if (level === 1) {
        firstBest = card.best
        assert.ok(firstBest && card.bestCombo >= 30)
      }
      if (level === 1 || level === 10) {
        const [download] = await Promise.all([page.waitForEvent('download'), tap('download')])
        assert.equal(download.suggestedFilename(), 'amber-sand-gulp-lv-' + level + '.png')
        const png = await readFile(await download.path())
        assert.deepEqual(
          [png.toString('ascii', 1, 4), png.readUInt32BE(16), png.readUInt32BE(20)],
          ['PNG', 1080, 588],
        )
        await download.delete()
      }
      if (level < 50) await tap('next')
    }
    await tap('next')
    for (let chapter = 5; chapter >= 1; chapter--) {
      assert.equal(await page.locator('#map button:enabled').count(), 10)
      assert.equal(await page.locator('#chapter-index').textContent(), 'Chapter ' + chapter + ' / 5')
      if (chapter > 1) await tap('prev-page')
    }
    console.log(await page.evaluate(() => window.__GAME_DEBUG__.getTelemetry()))
  }

  // Hydrate a finished 20-level save, open the actual map, then prove a
  // reset beats the legacy keys even after another full page load.
  await page.evaluate(() => {
    localStorage.removeItem(window.__GAME_DEBUG__.save.meta().key)
    const key = 'amber-bay-'
    localStorage.setItem(key + 'level', '20')
    localStorage.setItem(key + 'mute', '1')
    localStorage.setItem(key + 'haptic', '0')
    for (let i = 0; i < 20; i++) localStorage.setItem(key + 'stars-' + i, String((i % 3) + 1))
  })
  await page.reload()
  await page.waitForFunction(() => !!window.__GAME_DEBUG__)
  const readProgress = () => page.evaluate(() => window.__GAME_DEBUG__.save.get())
  const legacy = await readProgress()
  assert.equal((await state()).level, 20)
  assert.equal(legacy.currentLevel, 20)
  assert.equal(legacy.bestTimes, '')
  assert.equal(legacy.highestUnlockedLevel, 21)
  assert.equal(legacy.soundEnabled, false)
  assert.equal(legacy.hapticsEnabled, false)
  assert.equal(legacy.stars, '123'.repeat(6) + '12' + '0'.repeat(30))
  await tap('levels')
  assert.equal(await page.locator('#chapter-stars').textContent(), '20 / 30')
  await tap('next-page')
  assert.equal(await page.locator('#map button:enabled').count(), 1)
  await page.locator('#map [data-level="21"]').tap()
  assert.equal((await state()).level, 21)
  await tap('sound')
  await tap('buzz')
  await page.reload()
  await page.waitForFunction(() => !!window.__GAME_DEBUG__)
  assert.deepEqual(await readProgress(), {
    ...legacy,
    currentLevel: 21,
    soundEnabled: true,
    hapticsEnabled: true,
  })
  await page.evaluate(() => window.__GAME_DEBUG__.save.reset())
  await page.reload()
  await page.waitForFunction(() => !!window.__GAME_DEBUG__)
  assert.equal((await state()).level, 1)
  assert.equal((await readProgress()).stars, '0'.repeat(50))
  assert.equal((await readProgress()).highestUnlockedLevel, 1)
  assert.equal(await page.evaluate(() => localStorage.getItem('amber-bay-level')), '20')
  console.log('Legacy level, stars and settings migrated. Level 21 playable, reset survived reload.')

  // Check constrained screens with no web storage. Level 41 shows both
  // the full onboarding prompt and a live countdown alongside the HUD.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage disabled', 'SecurityError')
      },
    })
  })
  await page.reload()
  await page.waitForFunction(() => !!window.__GAME_DEBUG__)
  await page.evaluate(() => document.fonts.ready)
  const sizes = [
    [390, 844],
    [1280, 720],
    [320, 568],
    [360, 640],
    [375, 812],
    [412, 915],
    [768, 1024],
    [844, 390],
    [667, 375],
    [2560, 1080],
  ]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(41))
    await page.waitForFunction(() => innerWidth === document.documentElement.clientWidth)
    const conflicts = await page.evaluate(() => {
      const items = [
        ...document.querySelectorAll('header button,nav button,#tip,#skip,#timer,#size,.progress'),
      ]
      const issues = []
      for (const [i, item] of items.entries()) {
        const a = item.getBoundingClientRect()
        if (!a.width || a.x < 0 || a.y < 0 || a.right > innerWidth || a.bottom > innerHeight) {
          issues.push([item.id, 'offscreen'])
        }
        for (const other of items.slice(i + 1)) {
          if (item.contains(other) || other.contains(item)) continue
          const b = other.getBoundingClientRect()
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
            issues.push([item.id, other.id])
        }
      }
      return issues
    })
    assert.deepEqual(conflicts, [], width + 'x' + height + ' HUD')
    await tap('help')
    assert.ok(
      await page.locator('#rules .panel').evaluate((panel) => {
        const rect = panel.getBoundingClientRect()
        return rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight
      }),
    )
    await tap('resume')
  }
  console.log('HUD and rules fit', sizes.length, 'viewports with storage blocked')
  assert.deepEqual(errors, [])
}
