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
  const forceSwiftShader = process.argv.includes('--swiftshader')
  const args = ['--no-sandbox']
  if (forceSwiftShader) args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader')
  browser = await chromium.launch({ args })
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
    assert.equal(
      await page.evaluate(() => window.__GAME_DEBUG__.version),
      JSON.parse(await readFile('package.json', 'utf8')).version,
    )
    const cdp = await context.newCDPSession(page)
    const demo = await page.evaluate(async () => {
      const frames = []
      // The guide caps individual frames at 50 ms. Observe a complete
      // animation cycle, with the same three-second real-time clarity limit.
      const start = await new Promise(requestAnimationFrame)
      let last = start
      let animationMs = 0
      do {
        const now = await new Promise(requestAnimationFrame)
        animationMs += Math.min(50, now - last)
        last = now
        frames.push(window.__GAME_DEBUG__.getTelemetry().guide)
      } while (animationMs < 1900 && last - start < 3000)
      return frames
    })
    assert(demo.length >= 20)
    assert(demo.every((f) => f.step === 'drag' && f.mask > 0.45 && f.socket && f.hand))
    const range = (values) => Math.max(...values) - Math.min(...values)
    assert(range(demo.map((f) => f.light)) > 0.73)
    assert(range(demo.map((f) => f.scale)) > 0.07)
    assert(range(demo.map((f) => f.dash)) > 15)
    assert(range(demo.map((f) => f.hand.x)) > Math.min(width, height) * 0.58)
    const drag = async (offset = 0) => {
      const targets = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
      const pin = targets.find((t) => t.id === 'pin'),
        hole = targets.find((t) => t.label.includes('Gold'))
      assert(pin && hole)
      for (let i = 0; i <= 8; i++) {
        const x = pin.x + ((hole.x - pin.x + offset) * i) / 8,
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
    // Release outside the old pick radius. The highlighted socket must win.
    await drag(touch ? -81 : -90)
    assert.equal((await state()).moves, 1)
    await page.waitForFunction(() => window.__GAME_DEBUG__.getTelemetry().guide.step === 'gate')
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().passed > 0)
    await press('help')
    const guide = (await metrics()).guide
    const hold = await state(),
      quiet = await feedback()
    assert(hold.paused && hold.muted && hold.helpOpen)
    assert.equal(await page.locator('#rules svg').count(), 4)
    await page.waitForTimeout(520)
    assert.deepEqual(await state(), hold)
    assert.deepEqual((await metrics()).guide, guide)
    assert.deepEqual(await feedback(), quiet)
    await press('resume')
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().crossed)
    await drag()
    await page.locator('#next').waitFor()
    const victory = await state()
    assert.equal(victory.status, 'won')
    assert.equal(victory.whales, 2)
    assert.equal(victory.moves, 2)
    const description = await page.locator('#trophy').getAttribute('aria-label')
    assert(description.includes('TWIN WHALES') && description.includes(victory.elapsedSec.toFixed(2)))
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 5000 }),
      press('save-card'),
    ])
    assert.equal(download.suggestedFilename(), 'Kite-Harbor-Clash-1-' + victory.ticks + '.png')
    const png = await readFile(await download.path())
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 540])
    assert.deepEqual(await state(), victory)
    const [sounds, pulses] = await feedback()
    assert(sounds.some((e) => e.sound === 'win') && sounds.every((e) => e.gain <= 0.85 && !e.muted))
    assert(pulses.some((e) => e.kind === 'win'))
    const { audio, impact } = await metrics()
    assert.equal(audio.voiceLimit, 16)
    assert(audio.voiceHighWater >= 3 && audio.voiceHighWater <= 16)
    assert(audio.peakHighWater > 0 && audio.peakHighWater < 0.92)
    const attacks = sounds.map((e) => e.audioTimeMs)
    const max2s = Math.max(...attacks.map((t) => attacks.filter((a) => a >= t && a < t + 2000).length))
    assert(max2s >= 20)
    assert(
      sounds.some((e) => {
        if (e.sound !== 'gate' || e.index) return false
        const burst = sounds.filter((f) => f.burstId === e.burstId)
        return burst.length >= 4 && burst.every((a, i) => !i || a.pitch > burst[i - 1].pitch)
      }),
    )
    for (const key of ['gateFlash', 'hitFlash', 'clashFlash', 'rebound', 'shake', 'shards', 'labels'])
      assert(impact.peaks[key] > 0, key)
    assert(impact.peaks.particles <= impact.particleBudget)
    console.log({
      width,
      max2s,
      voices: audio.voiceHighWater,
      peak: audio.peakHighWater,
      fx: impact.peaks,
      height,
      won: victory.level,
      frameMs: (await metrics()).frameMs,
      audio: sounds.length,
      pulses: pulses.length,
    })
    if (forceSwiftShader) {
      const { denseFrameMs } = await metrics()
      console.log({ width, denseFrameMs })
      assert(denseFrameMs.samples > 55 && denseFrameMs.p95 < 100, JSON.stringify(denseFrameMs))
    }
    await press('next')
    assert.equal((await state()).level, 2)
    await drag()
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().passed > 0)
    assert.equal((await metrics()).guide.step, 'gust')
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
