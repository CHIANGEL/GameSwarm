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
    if (mobile) await touch('touchEnd')
    else await p.mouse.up()
    await p.waitForFunction(() => window.__GAME_DEBUG__.getState().slings === 1)
    assert.equal((await state()).tutorialStep, 3)
    await click('#help')
    await frozen()
    const t = (await state()).ticks
    await click('[data-action=resume]')
    await p.waitForFunction((t) => window.__GAME_DEBUG__.getState().ticks > t, t)
    await p.evaluate(() => window.dispatchEvent(new Event('blur')))
    await frozen()
    assert.equal((await telemetry()).audioState, 'suspended')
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
    assert.equal(await p.locator('.stage-grid button').count(), 20)
    await click('[data-action=level][data-index="0"]')
    assert.equal((await state()).level, 0)
    await p.reload({ waitUntil: 'networkidle' })
    assert.equal((await state()).haptics, mobile)
    await click('#skip')
    assert.equal((await state()).tutorialStep, -1)
    if (!mobile) {
      // Layout fixture for a returning pilot who bought all three armor tiers.
      await p.evaluate(() => {
        const save = window.__GAME_DEBUG__.getState().save
        save.talents[0] = 3
        localStorage.setItem('daystar-flights-v1', JSON.stringify(save))
      })
      await p.reload({ waitUntil: 'networkidle' })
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
