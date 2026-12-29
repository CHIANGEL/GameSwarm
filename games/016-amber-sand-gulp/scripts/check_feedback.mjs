// Called by replay_browser.mjs --feedback. Sample an independent analyser
// at the final Web Audio connection and drive the actual post-build canvas.
import assert from 'node:assert/strict'

function installMeter() {
  const original = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (destination, ...options) {
    if (destination === this.context.destination) {
      const meter = this.context.createAnalyser()
      meter.fftSize = 16384
      const samples = new Float32Array(meter.fftSize)
      original.call(this, meter)
      window.outputPeak = () => {
        meter.getFloatTimeDomainData(samples)
        let peak = 0
        for (const x of samples) peak = Math.max(peak, Math.abs(x))
        return peak
      }
    }
    return original.call(this, destination, ...options)
  }
}

export async function checkFeedback(browser, base, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript(installMeter)
  await page.goto(base)
  await page.waitForFunction(() => window.__GAME_DEBUG__?.getTelemetry().guide.hand)
  const session = await page.context().newCDPSession(page)
  const send = async (type, p) => {
    if (mobile)
      return session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: p ? [{ x: p.x, y: p.y }] : [],
      })
    if (p) await page.mouse.move(p.x, p.y, { steps: type === 'touchMove' ? 3 : 1 })
    if (type === 'touchStart') await page.mouse.down()
    if (type === 'touchEnd') await page.mouse.up()
  }
  const click = (id) => page.locator('#' + id)[mobile ? 'tap' : 'click']()
  const dig = async () => {
    const [start, ...path] = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
    await send('touchStart', start)
    for (const p of path) {
      await send('touchMove', p)
      await page.waitForTimeout(48)
    }
    await send('touchEnd')
  }
  const intro = await page.evaluate(async () => {
    const debug = window.__GAME_DEBUG__
    const frames = []
    do {
      await new Promise(requestAnimationFrame)
      frames.push(debug.getTelemetry().guide)
    } while (frames.length < 120 && frames.at(-1).age - frames[0].age < 1.32)
    return frames
  })
  const range = (points) => Math.max(...points) - Math.min(...points)
  assert.ok(intro.every((f) => f.active && f.maskOpacity > 0.4))
  assert.ok(range(intro.map((f) => f.scale)) > 0.055 && range(intro.map((f) => f.ring)) > 3)
  assert.ok(range(intro.map((f) => f.hand.y)) > 100 && range(intro.map((f) => f.dash)) > 55)
  await click('skip')
  await page.waitForFunction(() => !window.__GAME_DEBUG__.getTelemetry().guide.active)
  await click('help')
  await click('replay')
  await page.waitForFunction(() => window.__GAME_DEBUG__.getTelemetry().guide.active)
  await page.evaluate(() => {
    const frames = []
    const d = window.__GAME_DEBUG__
    let token
    function sample(timestamp) {
      const { controls, impact, guide } = d.getTelemetry()
      frames.push({
        timestamp,
        now: performance.now(),
        lift: controls.lift,
        staleHand: !!(guide.hand && d.getState().eggsFalling),
        peak: window.outputPeak?.() ?? 0,
        ...impact,
      })
      token = requestAnimationFrame(sample)
    }
    token = requestAnimationFrame(sample)
    window.finishSample = () => {
      cancelAnimationFrame(token)
      return {
        frames,
        events: d.getAudioLog(),
        mix: d.getMixLog(),
        haptics: d.getHapticsLog(),
        stats: d.getTelemetry(),
      }
    }
  })
  await dig()
  await page.waitForFunction(
    () =>
      window.__GAME_DEBUG__.getTelemetry().guide.route === 'egg' &&
      window.__GAME_DEBUG__.getState().combo >= 30,
    null,
    { timeout: 10000 },
  )
  const ledge = await page.evaluate(() => {
    const state = window.__GAME_DEBUG__.getState()
    return { eggs: state.eggs, heights: state.balls.filter((b) => b.kind === 'egg').map((b) => b.y) }
  })
  assert.equal(ledge.eggs, 0)
  assert.equal(ledge.heights.filter((y) => y < 150).length, 2)
  assert.ok(ledge.heights.some((y) => y > 240 && y < 315))
  await dig()
  await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won', null, {
    timeout: 8000,
  })
  await page.waitForTimeout(350)
  const { frames, events, mix, haptics, stats } = await page.evaluate(() => window.finishSample())
  const peak = (key) => Math.max(...frames.map((f) => Math.abs(f[key])))
  const gulps = events.filter((e) => e.sound === 'gulp')
  const hits = events.filter((e) => e.sound === 'clink' || e.sound === 'gulp')
  const burst = Math.max(
    ...hits.map((a) => hits.filter((b) => b.timeMs >= a.timeMs && b.timeMs < a.timeMs + 2000).length),
  )
  // The earlier desktop regression stalled consecutive presented frames
  // while JS callbacks themselves were short. Include the post-gulp tail.
  assert.equal(gulps.length, 30)
  let streak = 0,
    longestStreak = 0,
    longestFrameMs = 0
  for (let i = 1; i < frames.length; i++) {
    const previous = frames[i - 1],
      current = frames[i]
    if (current.now < gulps[0].timeMs || previous.now > gulps.at(-1).timeMs + 300) continue
    const dt = current.timestamp - previous.timestamp
    longestFrameMs = Math.max(longestFrameMs, dt)
    streak = dt > 100.2 ? streak + 1 : 0
    longestStreak = Math.max(longestStreak, streak)
  }
  const maxMix = Math.max(...mix.map((f) => f.peak))
  const result = {
    viewport,
    longestGulpFrameMs: +longestFrameMs.toFixed(1),
    consecutiveLongFrames: longestStreak,
    firstInputRewardMs: stats.firstInputRewardMs,
    peakLift: peak('lift'),
    hitsIn2s: burst,
    gulps: gulps.length,
    pitch: [gulps[0]?.pitch, gulps.at(-1)?.pitch],
    voices: stats.audio.maxActive,
    masterPeak: maxMix,
    externalPeak: peak('peak'),
    particles: peak('particles'),
    flash: peak('flash'),
    stretch: peak('stretch'),
    shake: peak('shake'),
    waves: peak('waves'),
    buzz: haptics.map((e) => e.kind),
    p50: stats.p50FrameMs,
    p95: stats.p95FrameMs,
  }
  console.log(JSON.stringify(result))
  assert.deepEqual(errors, [])
  assert.equal(stats.interrupted, 0)
  assert.ok(!frames.some(f => f.staleHand))
  assert.equal(stats.controls.strokeCount, 2)
  assert.equal(peak('lift'), mobile ? 24 : 0)
  assert.ok(peak('contacts') > 0 && peak('particles') >= 90 && peak('waves') >= 1)
  assert.ok(peak('flash') > 0.6 && peak('stretch') > 0.65 && peak('shake') > 1)
  assert.ok(result.buzz.includes('win') && result.buzz.includes('grow'))
  assert.ok(longestFrameMs > 0 && longestStreak < 2, 'Repeated long frames while swallowing')
  assert.ok(burst >= 30 && gulps.every((g, i) => !i || g.pitch > gulps[i - 1].pitch))
  assert.ok(stats.audio.maxActive >= 8 && stats.audio.maxActive <= 16)
  assert.ok(maxMix > 0 && maxMix < 0.92 && peak('peak') > 0 && peak('peak') < 0.92)
  await page.close()
}
