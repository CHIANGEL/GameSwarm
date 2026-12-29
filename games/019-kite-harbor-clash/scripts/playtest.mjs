// Local regression check for the packaged game. External QA uses its own blind session.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)('playwright')
const root = resolve(process.argv[2] || 'dist')
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' }
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    const asset = resolve(root, url.pathname.replace(/^\/play\/kites\//, '') || 'index.html')
    if (!asset.startsWith(root + sep) || !types[extname(asset)]) throw Error('asset')
    const data = await readFile(asset)
    res.writeHead(200, { 'Content-Type': types[extname(asset)] })
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
let browser
try {
  browser = await chromium.launch({ args: ['--no-sandbox'] })
  const base = 'http://127.0.0.1:' + server.address().port + '/play/kites/'
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const touch = width < 500
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    })
    const page = await context.newPage()
    const errors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (!r.ok()) errors.push(r.url())
    })
    await context.route('**/*', (route) => {
      if (route.request().url().startsWith(base)) return route.continue()
      errors.push(route.request().url())
      return route.abort()
    })
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError')
        },
      }),
    )
    await page.goto(base)
    await page.waitForFunction(
      () => document.fonts.size >= 2 && window.__GAME_DEBUG__?.getState().level === 1,
    )
    await context.setOffline(true)
    const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
    const feedback = () =>
      page.evaluate(() => [window.__GAME_DEBUG__.getAudioLog(), window.__GAME_DEBUG__.getHapticsLog()])
    const metrics = () => page.evaluate(() => window.__GAME_DEBUG__.getTelemetry())
    const press = (id) => (touch ? page.locator('#' + id).tap() : page.locator('#' + id).click())
    const cdp = await context.newCDPSession(page)
    const drag = async () => {
      const targets = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
      const pin = targets.find((t) => t.id === 'pin'),
        hole = targets.find((t) => t.label.includes('Gold'))
      assert(pin && hole)
      for (let i = 0; i <= 8; i++) {
        const x = pin.x + ((hole.x - pin.x) * i) / 8,
          y = pin.y + ((hole.y - pin.y) * i) / 8 - 40 * Math.sin((i / 8) * Math.PI)
        if (touch)
          await cdp.send('Input.dispatchTouchEvent', {
            type: i === 0 ? 'touchStart' : 'touchMove',
            touchPoints: [{ x, y }],
          })
        else {
          await page.mouse.move(x, y)
          if (!i) await page.mouse.down()
        }
      }
      if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await page.mouse.up()
    }
    await drag()
    assert.equal((await state()).moves, 1)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().passed > 0)
    await press('help')
    const hold = await state(),
      quiet = await feedback()
    assert(hold.paused && hold.muted && hold.helpOpen)
    assert.equal(await page.locator('#rules svg').count(), 4)
    await page.waitForTimeout(520)
    assert.deepEqual(await state(), hold)
    assert.deepEqual(await feedback(), quiet)
    await press('resume')
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().crossed)
    await drag()
    await page.locator('#next').waitFor()
    const victory = await state()
    assert.equal(victory.status, 'won')
    const [sounds, pulses] = await feedback()
    assert(sounds.some((e) => e.sound === 'win') && sounds.every((e) => e.gain <= 0.85 && !e.muted))
    assert(pulses.some((e) => e.kind === 'win'))
    console.log({
      width,
      height,
      won: victory.level,
      frameMs: (await metrics()).frameMs,
      audio: sounds.length,
      pulses: pulses.length,
    })
    await press('next')
    assert.equal((await state()).level, 2)
    await drag()
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().passed > 0)
    await press('help')
    const checkpoint = await state()
    await press('replay')
    assert.equal((await state()).level, 1)
    assert((await state()).tutorial)
    await press('skip')
    const resumed = await state()
    assert(resumed.tutorial === checkpoint.tutorial && resumed.level === 2)
    assert.equal(resumed.moves, checkpoint.moves)
    assert(resumed.ticks >= checkpoint.ticks && resumed.ticks - checkpoint.ticks < 30)
    await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(20))
    await drag()
    await page.locator('#next').waitFor({ timeout: 45000 })
    assert.equal((await state()).status, 'lost')
    const start = Date.now()
    await press('next')
    const after = await state()
    const restartMs = Date.now() - start
    assert(after.status === 'playing' && !after.started && after.level === 20)
    assert(restartMs < 300)
    assert.deepEqual(errors, [])
    console.log({ width, restartMs, errors })
    await context.close()
  }
} finally {
  await browser?.close()
  server.close()
}
