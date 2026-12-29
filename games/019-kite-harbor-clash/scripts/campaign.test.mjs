// Test the published bundle via actual pointer events under a subpath.
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)('playwright')
const host = 'http://127.0.0.1/kites/'
const browser = await chromium.launch({ args: ['--no-sandbox'] })
const out = 'test-results/campaign/'
await mkdir(out, { recursive: true })
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 720],
  ]) {
    const touch = width === 390
    const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    await page.route('**/*', async (route) => {
      const url = route.request().url()
      assert(url.startsWith(host))
      const path = resolve('dist', url.slice(host.length) || 'index.html')
      assert(path.startsWith(resolve('dist') + '/'))
      await route.fulfill({ path, contentType: extname(path) === '.woff2' ? 'font/woff2' : undefined })
    })
    await page.addInitScript(() => {
      if (!localStorage.getItem('khc-stage'))
        Object.entries({
          'khc-stage': '7',
          'khc-stars1': '3',
          'khc-stars6': '2',
          'khc-stars7': 'oops',
          'khc-haptics': '0',
          'khc-muted': '1',
        }).forEach(([k, v]) => localStorage.setItem(k, v))
    })
    const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
    const loaded = () =>
      page.waitForFunction(() => window.__GAME_DEBUG__?.save.meta().hydrated && document.fonts.size === 2)
    const act = (id) => (touch ? page.locator('#' + id).tap() : page.locator('#' + id).click())
    const shot = (s) => page.screenshot({ path: out + width + '-' + s + '.png' })
    await page.goto(host)
    await loaded()
    const p = await page.evaluate(() => window.__GAME_DEBUG__.save.get())
    assert.equal(p.currentLevel, 7)
    assert(!p.soundEnabled && !p.hapticsEnabled)
    assert.equal(p.stars, '300002'.padEnd(50, '0'))
    await act('map')
    assert((await state()).mapOpen)
    assert.equal(await page.locator('#atlas section button').count(), 10)
    assert.match(await page.locator('#atlas header').innerText(), /5\/30/)
    await act('atlas-ch-5')
    await page.waitForTimeout(320)
    await shot('map')
    await act('stage-50')
    assert.equal((await state()).level, 50)
    await page.reload()
    await loaded()
    assert.equal((await state()).level, 50)
    await shot('boss')
    await act('help')
    await shot('book')
    await act('replay')
    assert.equal((await state()).returnStage, 50)
    await act('skip')
    assert.equal((await state()).level, 50)
    await page.evaluate(() => window.__GAME_DEBUG__.save.reset())
    await page.reload()
    await loaded()
    assert.equal((await state()).level, 1)
    await page.waitForTimeout(300)
    await shot('start')
    for (const n of [3, 4, 5, 14, 29, 39, 49]) {
      await page.evaluate((n) => window.__GAME_DEBUG__.loadLevel(n), n)
      await page.waitForTimeout(250)
      await shot(n)
    }
    await act('map')
    await act('atlas-ch-1')
    await act('stage-3')
    const s = await state()
    assert(s.gustReady && s.knots === 2 && s.raid.some(Boolean))
    const targets = () => page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
    assert(!(await targets()).some((t) => t.id.startsWith('gust-')))
    const pin = (await targets()).find((t) => t.id === 'pin')
    const middle = (await targets()).find((t) => t.id === 'slot-1')
    const point = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    // Tower touches, red posts and the iron anchor must neither attack nor reroute.
    await point(width / 2, height * 0.28)
    await point((pin.x + middle.x) / 2, middle.y)
    await point(middle.x + (middle.x - pin.x) / 2, middle.y)
    assert.deepEqual(await state(), s)
    const use = async (id) => {
      const p = await page.evaluate(
        (id) => window.__GAME_DEBUG__.getInteractiveTargets().find((t) => t.id === id),
        id,
      )
      assert(p, id)
      if (touch) await page.touchscreen.tap(p.x, p.y)
      else await page.mouse.click(p.x, p.y)
    }
    // Cross each live line, recover with a sweep, then retry from a clean slate.
    await use('slot-1')
    assert.equal((await state()).badDrops, 1)
    assert.match(await page.locator('#caption').textContent(), /Knot! \+6 birds/)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().ticks >= 12)
    await use('slot-0')
    assert.equal((await state()).badDrops, 2)
    assert.match(await page.locator('#caption').textContent(), /Double raid! \+16 birds/)
    await shot('knot')
    assert.equal((await state()).gusts, 0)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().ticks >= 30)
    await use('slot-' + s.wind)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().gusts === 1)
    await act('restart')
    assert.deepEqual(await state(), s)
    await use('slot-' + s.wind)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().ticks >= 25)
    assert.equal((await state()).intercepted, 1)
    await act('map')
    const frozen = await state()
    assert(frozen.paused && frozen.muted)
    await page.waitForTimeout(470)
    assert.deepEqual(frozen, await state())
    await act('stage-3')
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().forecast >= 0, null, { timeout: 10000 })
    const early = await state()
    const lessonStep = () => page.evaluate(() => window.__GAME_DEBUG__.getTelemetry().guide.step)
    assert.equal(await lessonStep(), 'next')
    assert.match(await page.locator('#caption').innerText(), /NEXT · Left slot/)
    await shot('next')
    await use('slot-' + early.forecast)
    assert.equal((await state()).earlyMoves, 1)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().wind !== 2)
    assert.deepEqual(errors, [])
    console.log('PASS', width, 'legacy, reset, reload, map, bookmark, knots, raid and early switch')
    await page.close()
  }
} finally {
  await browser.close()
}
