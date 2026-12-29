// Exercise the compiled game using trusted pointer input. Never call sim.fire or start sound directly.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
import { preview } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const output = process.argv.includes('--swiftshader') ? 'test-results/v3/software' : 'test-results/v3'
await mkdir(output, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
const args = ['--no-sandbox']
if (process.argv.includes('--swiftshader'))
  args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader')
const browser = await chromium.launch({ args })

// Portals may show an unfocused iframe. Touch-generated clicks on the playfield
// are suppressed, so the initial pointer itself has to enter the game.
async function portal(crossOrigin, swipe) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const cdp = await page.context().newCDPSession(page)
  const host = (crossOrigin ? 'http://portal.invalid' : origin) + '/host'
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route(host, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<meta name="viewport" content="width=device-width, initial-scale=1,maximum-scale=1,user-scalable=no"><style>*{border:0;margin:0}button{position:absolute;top:0;left:0;width:80px;height:60px;touch-action:none}</style><iframe width=390 height=844 src="' +
        origin +
        '/"></iframe><button onpointerdown="this.focus()">Host</button>',
    }),
  )
  await page.goto(host)
  const frame = page.frames().find((f) => f.parentFrame())
  await page.waitForTimeout(520)
  // CDP can inspect the same-origin frame without granting activation.
  if (!crossOrigin) {
    const probe = await cdp.send('Runtime.evaluate', {
      expression:
        '[frames[0].document.hasFocus(),frames[0].__GAME_DEBUG__.getState().paused,frames[0].navigator.userActivation.hasBeenActive]',
      userGesture: false,
      returnByValue: true,
    })
    assert.deepEqual(probe.result.value, [false, true, false])
  }
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: type === 'End' ? [] : [{ x, y, id: 1 }],
    })
  if (swipe) {
    await touch('Start', 271, 423)
    await touch('Move', 235, 513)
    await touch('End')
  } else await page.touchscreen.tap(257, 547)
  const read = () =>
    frame.evaluate(() => {
      const d = window.__GAME_DEBUG__,
        s = d.getState(),
        a = d.getAudioStats()
      return {
        focus: document.hasFocus(),
        moves: s.moves,
        firing: s.firing,
        fast: s.fastForward,
        paused: s.paused,
        muted: s.muted,
        elapsed: s.elapsedSec,
        voices: a.activeVoices,
        audio: d.getAudioLog().map((e) => e.sound),
        vibes: d.getHapticsLog().length,
      }
    })
  await page.waitForTimeout(350)
  const first = await read()

  assert(first.focus && first.firing && !first.paused && first.moves === 1)
  assert(first.audio.includes('fire') && first.vibes > 0)
  await page.touchscreen.tap(40, 30)
  await page.waitForFunction(() => document.activeElement.tagName === 'BUTTON', null, { timeout: 1500 })
  const frozen = await read()

  assert(!frozen.focus && frozen.paused && frozen.muted && !frozen.voices)
  await page.waitForTimeout(260)
  assert.deepEqual(await read(), frozen)
  await page.touchscreen.tap(115, 450)
  const next = await read()
  assert(next.focus && !next.paused && next.fast && next.moves === 1)
  await frame.waitForFunction(() => !window.__GAME_DEBUG__.getState().firing)
  await page.touchscreen.tap(40, 30)
  await page.waitForFunction(() => document.activeElement.tagName === 'BUTTON', null, { timeout: 1500 })
  assert((await read()).paused)
  await page.touchscreen.tap(255, 547)
  assert.equal((await read()).moves, 2)
  console.log('Portal', crossOrigin ? 'cross-origin' : 'same-origin', swipe ? 'swipe' : 'tap', 'passed')
  assert.deepEqual(errors, [])
  await page.close()
}

async function exercise(width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  const cdp = await page.context().newCDPSession(page)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
  const level = (n) => page.evaluate((n) => window.__GAME_DEBUG__.loadLevel(n), n)
  const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  const press = (id) => (touch ? page.tap('#' + id) : page.click('#' + id))
  async function pointer(type, x, y) {
    if (touch)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: type === 'End' ? [] : [{ x, y, id: 1 }],
      })
    else if (type === 'End') await page.mouse.up()
    else {
      await page.mouse.move(x, y)
      if (type === 'Start') await page.mouse.down()
    }
  }

  await page.goto(origin)
  await page.waitForFunction(() => window.__GAME_DEBUG__?.version === '3.1')
  for (const wave of [1, 2, 3, 4, 5, 6, 8, 10, 11, 13, 21, 31, 41]) {
    await level(wave)
    const frames = await page.evaluate(async () => {
      const list = []
      do {
        await new Promise(requestAnimationFrame)
        list.push(window.__GAME_DEBUG__.getEffects().guide)
      } while (list.at(-1).seconds - list[0].seconds < 0.62)
      return list
    })
    const range = (values) => Math.max(...values) - Math.min(...values)
    assert(frames[0].maskAlpha > 0.5)
    assert(range(frames.map((f) => f.radius)) > 7)
    assert(range(frames.map((f) => f.scale)) > 0.1)
    assert(range(frames.map((f) => f.hand.y)) > 15)
    assert(range(frames.map((f) => f.trailOffset)) > 40)
    assert((await state()).guide.split(/\s+/).length <= 10)
  }
  await level(1)
  await press('skip')
  assert.equal(await page.evaluate(() => window.__GAME_DEBUG__.getEffects().guide), null)
  await press('help')
  await press('replay')
  assert((await state()).guide)
  await level(6)
  const angles = []
  // Pull from the far right, the middle and the far left. Return to origin twice to cancel.
  for (const x of [width - 26, Math.round(width / 2), 56]) {
    await pointer('Start', x, 240)
    await pointer('Move', x - 25, 320)
    const aimed = await state()
    assert(aimed.dragging)
    angles.push(aimed.angle)
    if (x !== 56) await pointer('Move', x, 240)
    await pointer('End')
    assert.equal((await state()).moves, Number(x === 56))
  }
  assert.deepEqual(angles, [17.5, 17.5, 17.5])
  await tap(80, 420)
  assert((await state()).fastForward)
  await press('help')
  const freeze = () =>
    page.evaluate(() => {
      const d = window.__GAME_DEBUG__
      return [d.getState(), d.getEffects(), d.getAudioLog(), d.getHapticsLog()]
    })
  const frozen = await freeze()
  assert(frozen[0].paused && frozen[0].muted && frozen[0].firing)
  await page.waitForTimeout(300)
  assert.deepEqual(await freeze(), frozen)
  await press('resume')
  await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().firing)
  assert(!(await state()).fastForward)
  assert.equal((await state()).moves, 1)

  // Use a new audio context for a two-second unaccelerated, 45-ball burst.
  await page.reload()
  await page.waitForFunction(() => window.__GAME_DEBUG__?.version === '3.1')
  await level(50)
  const s = await state()
  await pointer('Start', 150, 300)
  await pointer('Move', 98, 390)
  assert.equal((await state()).angle, 30)
  await pointer('End')
  const { log, frames, audio, haptics, telemetry } = await page.evaluate(async () => {
    const d = window.__GAME_DEBUG__
    const frames = []
    const start = d.getAudioLog().find((e) => e.sound === 'fire')?.timeMs ?? performance.now()
    do {
      await new Promise(requestAnimationFrame)
      const { juice, burst } = d.getEffects()
      const { currentPeak, activeVoices } = d.getAudioStats()
      frames.push({ t: performance.now() - start, currentPeak, activeVoices, ...juice, burst })
    } while (performance.now() - start < 2000)
    const log = d.getAudioLog().filter((e) => e.timeMs >= start && e.timeMs - start < 2000)
    return { log, frames, audio: d.getAudioStats(), haptics: d.getHapticsLog(), telemetry: d.getTelemetry() }
  })
  const max = (key) => Math.max(...frames.map((f) => f[key]))
  const hits = log.filter((e) => ['hit', 'break'].includes(e.sound))
  const summary = {
    width,
    shots: telemetry.shots,
    balls: telemetry.launches,
    sounds: log.length,
    hits: hits.length,
    voices: audio.maxVoices,
    peak: audio.peak,
    particles: max('particles'),
    shake: max('shake'),
    flashes: max('activeFlashes'),
    vibrations: haptics.length,
    frameMs: telemetry.frameMs,
  }
  console.log(summary)
  await writeFile(
    output + '/burst-' + width + '.json',
    JSON.stringify({ summary, log, frames, audio, haptics, telemetry }),
  )
  assert.equal(telemetry.launches, s.ammo)
  assert.equal(telemetry.shots, 1)
  assert(
    log.length >= 45 &&
      hits.length >= 5 &&
      log.every((e) => e.layers >= 2 && e.voices <= 16 && e.gain <= 0.85),
  )
  for (const h of hits) {
    const step = h.combo <= 24 ? h.combo : 13 + ((h.combo - 25) % 12)
    const cents = 1200 * Math.log2(h.pitch / (440 * 2 ** ((step - 9) / 12)))
    assert(Math.abs(cents) <= 6.01)
  }
  assert(new Set(hits.map((e) => e.combo)).size >= 5)
  assert(audio.maxVoices >= 8 && audio.maxVoices <= 16 && audio.voiceLimit === 16)
  assert(max('currentPeak') > 0.1 && audio.peak < 0.92)
  assert(max('particles') >= 50 && max('particles') <= max('particleLimit'))
  assert(
    max('activeFlashes') && max('activeKeys') && max('shake') > 0 && max('shake') <= 4 && max('burst') > 0,
  )
  assert(haptics.length && haptics.length < 20)
  if (process.argv.includes('--soak')) {
    // Repeat the same initial board so new levels cannot grow the sprite cache.
    await page.reload()
    await page.waitForFunction(() => window.__GAME_DEBUG__?.version === '3.1')
    const samples = []
    for (let i = 1; i <= 36; i++) {
      await level(50)
      await tap(s.gun.x + 100, s.gun.y - 173)
      await tap(195, 440)
      await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().firing)
      if (i % 6) continue
      await page.waitForTimeout(950)
      await cdp.send('HeapProfiler.collectGarbage')
      const { usedSize } = await cdp.send('Runtime.getHeapUsage')
      const { documents, nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters')
      const metrics = await page.evaluate(() => {
        const d = window.__GAME_DEBUG__
        const audio = d.getAudioStats(),
          t = d.getTelemetry()
        return {
          voices: audio.activeVoices,
          peak: audio.peak,
          particles: d.getEffects().juice.particles,
          audioLog: d.getAudioLog().length,
          hapticsLog: d.getHapticsLog().length,
          shots: t.shots,
          balls: t.launches,
          frameMs: t.frameMs,
        }
      })
      assert.equal(metrics.shots, i)
      assert.equal(metrics.balls, s.ammo * i)
      assert.equal(metrics.voices, 0)
      assert.equal(metrics.particles, 0)
      assert(metrics.audioLog <= 512 && metrics.hapticsLog <= 256 && metrics.peak < 0.92)
      samples.push({ usedSize, documents, nodes, jsEventListeners, ...metrics })
    }
    await writeFile(output + '/soak-' + width + '.json', JSON.stringify(samples))
    assert.equal(samples.at(-1).nodes, samples.at(-2).nodes)
    assert.equal(samples.at(-1).jsEventListeners, samples[0].jsEventListeners)
    console.log(
      'Post-GC heap samples',
      width,
      samples.map((s) => s.usedSize),
    )
  }
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  for (const crossOrigin of [false, true]) for (const swipe of [true, false]) await portal(crossOrigin, swipe)
  if (!process.argv.includes('--portal-only')) {
    await exercise(1280, 720, false)
    await exercise(390, 844, true)
  }
  console.log('v3 checks passed')
} finally {
  await browser.close()
  server.httpServer.close()
}
