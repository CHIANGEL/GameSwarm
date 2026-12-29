// Run from the game directory with the GameSwarm environment active.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { extname } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
}
const server = createServer(async (req, res) => {
  try {
    const file = req.url.match(/^\/games\/sky\/(index\.html|assets\/[\w.-]+)$/)?.[1]
    if (!file) throw Error('wrong base')
    const data = await readFile((process.env.GAME_DIST || 'dist') + '/' + file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + '/games/sky/index.html'
const browser = await chromium.launch({
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
    const p = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
    const errors = []
    p.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('response', (response) => {
      if (!response.ok() || !response.url().startsWith(url.split('index')[0]))
        errors.push(response.url())
    })
    await p.addInitScript((privateMode) => {
      if (privateMode)
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('denied', 'SecurityError')
          },
        })
      window.vibrations = []
      Object.defineProperty(navigator, 'vibrate', {
        value: (pattern) => {
          window.vibrations.push(pattern)
          return true
        },
      })
    }, mobile)
    await p.goto(url, { waitUntil: 'networkidle' })
    const state = () => p.evaluate(() => window.__GAME_DEBUG__.getState())
    const telemetry = () => p.evaluate(() => window.__GAME_DEBUG__.getTelemetry())
    const logs = () =>
      p.evaluate(() => [
        window.__GAME_DEBUG__.getAudioLog(),
        window.__GAME_DEBUG__.getHapticsLog(),
        window.vibrations,
      ])
    const click = (selector) => p.locator(selector).first()[mobile ? 'tap' : 'click']({ timeout: 5000 })
    const frozen = async () => {
      await p.waitForTimeout(90)
      const before = await state(),
        events = await logs()
      assert(before.paused && before.muted)
      await p.waitForTimeout(520)
      assert.deepEqual(await state(), before)
      assert.deepEqual(await logs(), events)
    }
    assert.equal((await state()).tutorialStep, 0)
    assert.equal((await telemetry()).storage, !mobile)
    const guide = (await state()).guide
    assert(guide && guide.dim >= 0.5 && guide.step === 0)
    await p.waitForFunction((g) => {
      const next = window.__GAME_DEBUG__.getState().guide
      return (
        Math.abs(next.ringAlpha - g.ringAlpha) > 0.15 &&
        Math.abs(next.ringRadius - g.ringRadius) > 1 &&
        Math.hypot(next.hand.x - g.hand.x, next.hand.y - g.hand.y) > 10 &&
        Math.abs(next.trailOffset - g.trailOffset) > 1
      )
    }, guide)
    const top = await p.locator('#skip').boundingBox()
    assert(top && top.x > viewport.width / 2 && top.y < viewport.height / 5)
    assert(
      await p.evaluate(
        () =>
          [...document.fonts].every((f) => f.status === 'loaded') &&
          document.querySelector('#rank').offsetWidth > 10,
      ),
    )
    await click('#help')
    assert.equal(await p.locator('article svg').count(), 4)
    await frozen()
    await click('[data-action=replay]')
    assert.equal((await state()).tutorialStep, 0)
    const cdp = await p.context().newCDPSession(p)
    const touch = (type, x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      })
    if (mobile) {
      await touch('touchStart', 118, 640)
      await touch('touchMove', 192, 565)
    } else {
      await p.mouse.move(376, 493)
      await p.mouse.down()
      await p.mouse.move(450, 418)
    }
    await p
      .waitForFunction(() => window.__GAME_DEBUG__.getState().hooked, null, { timeout: 8500 })
      .catch(async (e) => {
        console.error(await state(), await telemetry(), errors)
        throw e
      })
    assert.equal((await state()).tutorialStep, 2)
    assert.equal((await state()).guide.step, 2)
    if (mobile) await touch('touchEnd')
    else await p.mouse.up()
    await p.waitForFunction(() => window.__GAME_DEBUG__.getState().slings === 1)
    assert.equal((await state()).tutorialStep, 3)
    await p.waitForFunction(() => window.__GAME_DEBUG__.getState().ticks >= 120)
    // Sample both shot counters in the same frame, even under a busy CDP transport.
    const [volley, juice, fx] = await p.evaluate(() => {
      const game = window.__GAME_DEBUG__
      return [game.getState(), game.getTelemetry(), game.getAudioLog()]
    })
    assert(volley.surge && volley.surge.stars >= 8 && volley.surge.kills >= 5)
    assert(volley.surge.stars <= volley.stars && volley.surge.kills <= volley.kills)
    assert(volley.shots >= 20 && volley.shots === juice.impact.shots)
    assert(juice.impact.hitFlashes > 0 && juice.impact.ghostFlashes > 0 && juice.impact.peakShake > 0)
    assert(juice.impact.peakParticles >= 12 && juice.impact.peakParticles <= juice.impact.particleLimit)
    assert(juice.audio.poolSize === 16 && juice.audio.maxVoices > 1 && juice.audio.maxVoices <= 16)
    assert(
      juice.audio.masterPeak > 0 && juice.audio.masterPeak < 0.92 && juice.audio.measuredSamples > 0,
    )
    assert(fx.every((e) => e.masterPeak < 0.92 && e.pitch > 0 && e.concurrent <= 16))
    const stars = fx.filter((e) => e.sound === 'star')
    assert(
      stars.some((e, i) => i && e.freqHz > stars[i - 1].freqHz && e.pitchStep > stars[i - 1].pitchStep),
    )
    const burst = Math.max(
      ...fx.map((e) => fx.filter((x) => x.timeMs >= e.timeMs && x.timeMs < e.timeMs + 2000).length),
    )
    console.log(JSON.stringify({ viewport, burst, shots: volley.shots, stars: stars.length, ...juice }))
    await click('#help')
    await frozen()
    const t = (await state()).ticks
    await click('[data-action=resume]')
    await p.waitForFunction((t) => window.__GAME_DEBUG__.getState().ticks > t, t)
    await p.evaluate(() => window.dispatchEvent(new Event('blur')))
    await frozen()
    assert.equal((await telemetry()).audioState, 'suspended')
    // Chromium may resolve a previous resume after an immediate suspend.
    // Exercise both orderings and check the settled clock as well as silence.
    for (const delay of [0, 1, 5, 10]) {
      await p.evaluate(async (ms) => {
        window.dispatchEvent(new Event('focus'))
        await new Promise((resolve) => setTimeout(resolve, ms))
        window.dispatchEvent(new Event('blur'))
      }, delay)
      const before = await logs()
      await p.waitForTimeout(240)
      const { audio: bus } = await telemetry()
      assert.equal(bus.activeVoices, 0)
      assert.equal(bus.state, 'suspended')
      assert.equal(bus.meterActive, false)
      assert.deepEqual(await logs(), before)
    }
    await p.evaluate(() => window.dispatchEvent(new Event('focus')))
    await click('#audio')
    const tones = (await logs())[0]
    await p.waitForTimeout(260)
    assert.deepEqual((await logs())[0], tones)
    await click('#audio')
    await click('#pause')
    await click('[data-action=haptic]')
    await click('[data-action=resume]')
    const pulses = (await logs())[1]
    await p.evaluate(() => window.__GAME_DEBUG__.setTimeScale(16))
    await p.waitForSelector('.choice', { timeout: 16000 })
    const [audio, haptics] = await logs()
    assert.deepEqual(haptics, pulses)
    assert(audio.length && audio.every((a) => a.gain <= 0.85 && a.freqHz > 0 && !a.muted))
    assert(audio.find((a) => a.sound === 'dash'))
    assert(haptics.find((h) => h.kind === 'charge'))
    assert.equal(await p.locator('.card').count(), 3)
    const choices = (await state()).choices
    await click('#help')
    await frozen()
    await click('[data-action=resume]')
    assert.deepEqual((await state()).choices, choices)
    await click('.card')
    await p.evaluate(() => window.__GAME_DEBUG__.setTimeScale(1))
    await click('#pause')
    const fits = () =>
      p.evaluate(() =>
        Array.from(document.querySelectorAll('#overlay button')).every((b) => {
          const r = b.getBoundingClientRect()
          return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        }),
      )
    for (const action of ['shop', 'stages']) {
      await click('[data-action=' + action + ']')
      assert(await fits(), action + ' clips a button')
      await p.keyboard.press('?')
      assert.equal((await state()).panel, 'help')
      await p.keyboard.press('Escape')
      assert.equal((await state()).panel, action)
      await p.keyboard.press('Escape')
      assert.equal((await state()).panel, 'pause')
    }
    await click('[data-action=stages]')
    for (let i = 0; i < 4; i++) {
      await click('[data-action=chapter][data-index="' + i + '"]')
      assert.equal(await p.locator('.stage-grid button').count(), 10)
      assert.equal(await p.locator('.stage-grid .HARD').count(), 2)
      assert.equal(await p.locator('.stage-grid .BOSS').count(), 1)
      assert(await fits(), 'Chapter ' + i + ' clips a button')
      assert.deepEqual(
        await p
          .locator('.stage-grid button')
          .evaluateAll((btns) => btns.map((b) => Number(b.dataset.index))),
        Array.from({ length: 10 }, (_, j) => 10 * i + 1 + j),
      )
    }
    await click('[data-action=level][data-index="39"]')
    assert.equal((await state()).level, 39)
    assert.match(await p.locator('#flight').textContent(), /HARD/)
    await click('#pause')
    await click('[data-action=stages]')
    await click('[data-action=level][data-index="0"]')
    assert.equal((await state()).level, 0)
    await p.reload({ waitUntil: 'networkidle' })
    assert.equal((await state()).haptics, mobile)
    assert.equal((await state()).level, mobile ? 1 : 0)
    if (!mobile) await p.evaluate(() => window.__GAME_DEBUG__.save.jumpToLevel(1))
    await click('#skip')
    assert.equal((await state()).tutorialStep, -1)
    assert.equal((await state()).guide, null)
    for (const stage of [2, 3, 4, 6, 11, 21, 26, 31, 40]) {
      await p.evaluate((stage) => window.__GAME_DEBUG__.loadLevel(stage, 18), stage)
      assert.equal((await state()).guide.step, 1)
      assert(await p.locator('#skip').isVisible())
    }
    if (!mobile) {
      const clean = await p.evaluate(() => {
        const save = window.__GAME_DEBUG__.save
        save.reset()
        return save.get()
      })
      await p.reload({ waitUntil: 'networkidle' })
      assert.deepEqual(await p.evaluate(() => window.__GAME_DEBUG__.save.get()), clean)
      // Load a genuine pre-SDK profile and check every field, then reset.
      const legacy = {
        medals: Array.from({ length: 20 }, (_, i) => i + 1),
        talents: [3, 2, 1, 0, 1, 2],
        gold: 235,
        muted: true,
        haptics: false,
        tutorial: true,
        high: [926, 818, 501],
      }
      await p.evaluate((legacy) => {
        const api = window.__GAME_DEBUG__.save
        api.flush()
        localStorage.removeItem(api.meta().key)
        localStorage.setItem('daystar-flights-v1', JSON.stringify(legacy))
      }, legacy)
      await p.reload({ waitUntil: 'networkidle' })
      const migrated = await state()
      assert.equal(migrated.level, 21)
      assert.deepEqual(migrated.save, {
        ...legacy,
        ratings: [0, ...Array(20).fill(1), ...Array(20).fill(0)],
      })
      await p.reload({ waitUntil: 'networkidle' })
      assert.deepEqual((await state()).save, migrated.save)
      await p.evaluate(() => window.__GAME_DEBUG__.save.reset())
      await p.reload({ waitUntil: 'networkidle' })
      assert.equal((await state()).level, 1)
      assert.equal((await state()).save.gold, 0)
      assert.equal((await state()).tutorialStep, 0)
      // Let the actual result screen pay the reward, buy armor, then navigate.
      // A pagehide flush must carry all three events across an immediate reload.
      await p.evaluate(() => {
        const debug = window.__GAME_DEBUG__
        const original = Storage.prototype.setItem
        window.profileWrites = 0
        Storage.prototype.setItem = function (key, value) {
          if (key === debug.save.meta().key) window.profileWrites++
          return original.call(this, key, value)
        }
        debug.loadLevel(1, 18)
        debug.setTimeScale(8)
      })
      await click('#skip')
      await p.waitForTimeout(500)
      for (let i = 0; i < 30; i++) {
        await p.waitForSelector('.choice, .result')
        if ((await state()).panel === 'result') break
        await p.keyboard.press('1')
      }
      const victory = await state()
      assert.equal(victory.status, 'won')
      assert.equal(
        await p
          .locator('.trophy strong')
          .innerText()
          .then((v) => parseInt(v)),
        victory.bestChain,
      )
      assert.match(await p.locator('.trophy .stamp').textContent(), /Sky Tether Survivors · Stage 1/)
      for (const [width, height] of [
        [390, 844],
        [320, 568],
        [844, 390],
        [1280, 720],
      ]) {
        await p.setViewportSize({ width, height })
        const next = await p.locator('[data-action=next]').boundingBox()
        assert(next.y + next.height <= height && next.x + next.width <= width)
        assert(
          await p
            .locator('.result')
            .evaluate((p) =>
              [p, ...p.querySelectorAll('.menu, .trophy, .medal, .rival, .stamp')].every(
                (el) => el.scrollWidth <= el.clientWidth + 1,
              ),
            ),
        )
      }
      assert(victory.rating >= 1 && victory.save.gold >= 40)
      await click('[data-action=shop]')
      await click('[data-action=buy][data-index="0"]')
      await click('button.full')
      await click('[data-action=next]')
      assert.equal((await state()).level, 2)
      assert((await p.evaluate(() => window.profileWrites)) <= 4)
      await p.reload({ waitUntil: 'networkidle' })
      const after = await state()
      assert.equal(after.level, 2)
      assert.equal(after.linkTarget, Math.max(2, victory.bestChain + 1))
      assert.equal(after.maxHp, 7)
      assert.equal(after.save.gold, victory.save.gold - 40)
      assert.equal(after.save.ratings[1], victory.rating)
      assert.equal(
        await p.evaluate(() => Number(window.__GAME_DEBUG__.save.get().chains.split(',')[1])),
        victory.bestChain,
      )
      await click('#pause')
      await click('[data-action=stages]')
      assert.match(
        await p.locator('.chapters button').first().getAttribute('aria-label'),
        new RegExp(victory.rating + ' of 30 stars'),
      )
      await p.evaluate(() => window.__GAME_DEBUG__.save.reset())
      await p.evaluate(() => window.__GAME_DEBUG__.save.patch({ talents: '300000' }))
      assert.equal(await p.locator('#hearts svg').count(), 9)
      for (const [width, height] of [
        [1280, 720],
        [1024, 768],
        [900, 650],
        [844, 390],
        [731, 470],
        [390, 844],
        [375, 720],
        [320, 640],
      ]) {
        await p.setViewportSize({ width, height })
        assert(
          await p.evaluate(() => {
            const rect = (sel) => document.querySelector(sel).getBoundingClientRect()
            const hearts = rect('#hearts svg:last-child'),
              xp = rect('#progress'),
              buttons = rect('nav')
            return (
              (hearts.right < xp.left - 6 && xp.right < buttons.left - 4) ||
              (hearts.bottom < xp.top - 4 &&
                buttons.bottom < xp.top - 4 &&
                hearts.right < buttons.left - 4)
            )
          }),
          'Full armor overlaps XP or controls at ' + width + 'x' + height,
        )
      }
    }
    assert.deepEqual(errors, [])
    console.log(
      JSON.stringify({
        viewport,
        passed: true,
        firstGesture: haptics.map((h) => h.kind),
        sounds: [...new Set(audio.map((e) => e.sound))],
        errors,
      }),
    )
    await p.close()
  }
} finally {
  await browser.close()
  server.close()
}
