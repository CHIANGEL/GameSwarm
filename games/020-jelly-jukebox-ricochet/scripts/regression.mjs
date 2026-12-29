// Run from the game folder after building. The shared toolchain supplies Playwright.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, readFile } from 'node:fs/promises'
import { preview } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const dir = 'test-results/regression'
await mkdir(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({ args: ['--no-sandbox'] })
const errors = []

// The full Chromium channel enforces touch autoplay. Even a read-only page.evaluate
// can grant activation, so measure the untouched frame through CDP instead.
async function firstInput() {
  const coldBrowser = await chromium.launch({ channel: 'chromium', args: ['--no-sandbox'] })
  try {
    for (const kind of ['swipe', 'tap', 'mouse']) {
      const touch = kind !== 'mouse'
      const page = await coldBrowser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: touch,
        isMobile: touch,
      })
      const cdp = await page.context().newCDPSession(page)
      const messages = []
      page.on('console', (event) => {
        if (['warning', 'error'].includes(event.type())) messages.push(event.text())
      })
      page.on('pageerror', (error) => messages.push(error.message))
      const probe = async (expression) =>
        (
          await cdp.send('Runtime.evaluate', {
            expression,
            returnByValue: true,
            userGesture: false,
          })
        ).result.value
      await page.goto(origin)
      await page.waitForTimeout(450)
      assert.equal(await probe('navigator.userActivation.hasBeenActive'), false)
      await probe("window.dispatchEvent(new Event('blur'))")
      await probe("window.dispatchEvent(new Event('focus'))")
      assert.equal(await probe('navigator.userActivation.hasBeenActive'), false)
      if (kind === 'swipe') {
        for (let i = 0; i <= 18; i++) {
          await cdp.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart',
            touchPoints: [{ x: 195 - i * 2, y: 700 + i * 5, id: 1 }],
          })
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else if (touch) await page.touchscreen.tap(257, 548)
      else await page.mouse.click(257, 548)
      await page.waitForTimeout(1400)
      const sounds = await probe('window.__GAME_DEBUG__.getAudioLog().map(e=>e.sound)')
      assert(
        sounds.includes('fire') && sounds.some((s) => s === 'hit' || s === 'break'),
        kind + ' first volley silent',
      )
      assert(await probe('window.__GAME_DEBUG__.getHapticsLog().length>0'))
      assert.deepEqual(messages, [])
      console.log('First gesture', kind, sounds.length, 'audio events')
      await page.close()
    }
  } finally {
    await coldBrowser.close()
  }
}

async function run(width, height, mobile) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  page.on('request', (req) => {
    if (!req.url().startsWith(origin)) errors.push(req.url())
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      },
    })
    window.vibrationRequests = []
    Object.defineProperty(navigator, 'vibrate', {
      value: (pattern) => {
        window.vibrationRequests.push(pattern)
        return true
      },
    })
  })
  const input = mobile ? page.touchscreen : page.mouse
  const tap = (x, y) => (mobile ? input.tap(x, y) : input.click(x, y))
  const press = (id) => (mobile ? page.tap('#' + id) : page.click('#' + id))
  const get = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
  const logs = () =>
    page.evaluate(() => {
      const api = window.__GAME_DEBUG__
      return {
        telemetry: api.getTelemetry(),
        audio: api.getAudioLog(),
        haptic: api.getHapticsLog(),
        requests: window.vibrationRequests.filter(Boolean),
      }
    })
  const shot = (name) => page.screenshot({ path: dir + '/' + width + '-' + name + '.png' })
  const settled = () =>
    page.waitForFunction(() => !window.__GAME_DEBUG__.getState().firing, null, { timeout: 14000 })
  await page.goto(origin)
  await page.waitForFunction(() => window.__GAME_DEBUG__ && document.fonts.status === 'loaded')
  assert(await page.evaluate(() => document.fonts.check('32px "Lilita One"')))
  const coldCalls = await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('focus'))
    return window.vibrationRequests
  })
  assert.deepEqual(coldCalls, [], 'Do not cancel vibration before the first gesture')
  const { gun, scale } = await get()
  const world = (x, y) => [gun.x + (x - 378) * scale, gun.y + (y - 1212) * scale]
  await shot('ready')
  const [x, y] = world(326, 1100)
  if (mobile) {
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      })
    await touch('touchStart', x, y)
    for (let i = 1; i <= 6; i++) await touch('touchMove', x - 4 * i, y + 10 * i)
    await touch('touchEnd')
  } else {
    await input.move(x, y)
    await input.down()
    await input.move(x - 24, y + 60, { steps: 6 })
    await input.up()
  }
  assert.equal((await get()).moves, 1)
  await page.waitForTimeout(420)
  await shot('burst')
  await press('help')
  const paused = await get(),
    before = await logs()
  assert(paused.paused && paused.firing && paused.muted)
  assert.equal(await page.evaluate(() => window.vibrationRequests.at(-1)), 0)
  await page.waitForTimeout(450)
  await shot('rules')
  assert.deepEqual(await get(), paused)
  assert.deepEqual(await logs(), before)
  await press('resume')
  await page.waitForFunction((t) => window.__GAME_DEBUG__.getState().flyingSec > t, paused.flyingSec)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const blur = await get(),
    quiet = await logs()
  assert(blur.paused && blur.muted)
  await page.waitForTimeout(350)
  assert.deepEqual(await get(), blur)
  assert.deepEqual(await logs(), quiet)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await settled()
  const result = await get()
  assert.equal(result.status, 'playing')
  assert.match(result.guide, /rainbow/i)
  await tap(...world(614, 914))
  await page.waitForTimeout(410)
  await shot('refresh')
  const events = await logs()
  assert(events.audio.length > 0 && events.audio.every((e) => !e.muted && e.gain <= 0.85))
  assert(events.haptic.length > 0 && events.haptic.every((e) => e.accepted))
  assert(events.audio.some((e) => e.sound === 'refresh'))
  await press('help')
  await press('replay')
  assert.equal((await get()).moves, 0)
  await press('skip')
  assert(!(await get()).guide)
  await press('menu')
  await press('haptics')
  await press('volume')
  await shot('waves')
  await page.locator('#waves .close').click()
  const silent = await logs()
  await tap(...world(378, 430))
  await page.waitForTimeout(500)
  assert.deepEqual((await logs()).audio, silent.audio)
  assert.deepEqual((await logs()).haptic, silent.haptic)
  await press('retry')
  await press('menu')
  await press('haptics')
  await press('volume')
  await press('endless')
  assert((await get()).endless)
  await press('menu')
  await page.locator('[data-chapter="2"]').click()
  await page.locator('[data-level="20"]').click()
  assert.equal((await get()).level, 20)
  assert(!(await get()).endless)
  if (!mobile) {
    const fireFast = async (point) => {
      await tap(...point)
      await tap(...world(345, 1080))
      await settled()
    }
    for (let i = 0; i < 5 && (await get()).status === 'playing'; i++) await fireFast(world(378, 440))
    assert.equal((await get()).status, 'lost')
    assert(await page.isVisible('#tip'))
    await shot('fail')
    const t = Date.now()
    await press('advance')
    assert.equal((await get()).moves, 0)
    console.log('Retry ms', Date.now() - t)
    assert(Date.now() - t < 300)
    await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(1))
    await fireFast(world(560, 1107))
    if ((await get()).status === 'playing') {
      for (let i = 0; i < 8 && (await get()).status === 'playing'; i++) {
        const target = (await get()).bricks.find((b) => b.hp)
        await fireFast(world(target.x, target.y))
      }
    }
    assert.equal((await get()).status, 'won')
    await page.waitForTimeout(580)
    await shot('win')
    await press('advance')
    assert.equal((await get()).level, 2)
  }
  const final = await logs()
  console.log({
    width,
    telemetry: final.telemetry,
    sounds: [...new Set(final.audio.map((e) => e.sound))],
    haptics: [...new Set(final.haptic.map((e) => e.kind))],
  })
  if (!mobile) {
    // Transparent button text must not intercept its neighbour on short screens.
    for (const [w, h] of [
      [320, 568],
      [360, 640],
      [375, 667],
      [412, 915],
      [428, 926],
      [540, 720],
      [768, 1024],
      [1024, 768],
      [1536, 864],
      [2560, 1080],
      [844, 390],
      [640, 360],
      [568, 320],
      [915, 412],
      [1024, 480],
    ]) {
      await page.setViewportSize({ width: w, height: h })
      await page.waitForFunction(() => {
        const s = window.__GAME_DEBUG__.getState()
        return s.scale === Math.min(innerWidth / 740, innerHeight / 1344)
      })
      for (const [button, dialog] of [
        ['help', 'rules'],
        ['menu', 'waves'],
      ]) {
        await press(button)
        assert.equal((await get()).modal, dialog, w + 'x' + h + ' control hit test')
        await page.evaluate(() => document.fonts.ready)
        const clipped = await page
          .locator('#' + dialog)
          .evaluate((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
        assert(!clipped, w + 'x' + h + ' clipped ' + dialog)
        await page.locator('#' + dialog + ' .close').click()
      }
    }
  }
  await page.close()
}

// Validate the real completed run behind each rendered and exported challenge.
async function challengeCard(page, won, previousBest) {
  const card = page.locator('#poster')
  assert(await card.isVisible())
  assert(await page.locator('#save-card').isVisible())
  const name = await card.getAttribute('aria-label')
  assert(name.startsWith('Beat my ' + won.bestCombo + ' hit combo! WAVE ' + won.level))
  assert(name.includes(won.moves === 1 ? 'ONE SHOT!' : won.moves + ' SHOTS'))
  assert(name.endsWith(won.score + ' points, ' + won.stars + ' stars.'))
  const best = Math.max(previousBest, won.bestCombo)
  if (won.level === 50) {
    assert.equal(await page.locator('#advance').textContent(), 'Endless  •  Beat ' + best + '×')
  }
  return best
}

async function campaign() {
  const solver = JSON.parse(await readFile('qa_report/solver_report.json', 'utf8'))
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })

  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.goto(origin)
  await page.waitForFunction(() => !!window.__GAME_DEBUG__)
  const get = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
  const shoot = async (target) => {
    // Fit a pull vector to whole CSS pixels, then only use actual pointer events.
    let best = 1,
      dx = 0,
      dy = 0
    for (let h = 30; h < 204; h++) {
      const w = Math.round(-h * Math.tan((target * Math.PI) / 180))
      const e = Math.abs((Math.atan2(-w, h) * 180) / Math.PI - target)
      if (e < best) {
        best = e
        dx = w
        dy = h
      }
    }
    const before = await get()
    await page.mouse.move(640, 504)
    await page.mouse.down()
    await page.mouse.move(640 + dx, 504 + dy, { steps: 3 })
    await page.mouse.up()
    const state = await get()
    assert.equal(state.moves, before.moves + 1)
    assert(Math.abs(state.angle - target) < (state.shots ? 0.26 : 0.08))
    await page.mouse.click(640, 340)
    await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().firing, null, { timeout: 12000 })
    return await get()
  }
  let challenge = 16
  let wins = 0,
    restarts = 0,
    volleys = 0
  for (const level of solver.levels) {
    const s = await get()
    assert.equal(s.level, level.level)
    assert.equal(s.moves, 0)
    let current = s,
      attempt = 0
    while (current.status !== 'won' && attempt < 8) {
      for (let i = 0; i < 16 && current.status === 'playing'; i++) {
        const b = current.bricks.find((k) => k.hp && (current.goal === 'clear' || current.goal === k.kind))
        // Use any spare shots on surviving targets when rounding changed a bounce.
        const a = level.witness[i] ?? (Math.atan2(b.x - 378, 1212 - b.y) * 180) / Math.PI
        current = await shoot(a + (attempt ? (((i + attempt) % 3) - 1) * 0.36 : 0))
        volleys++
      }
      if (current.status === 'lost') {
        await page.locator('#advance').click()
        restarts++
        attempt++
        current = await get()
      }
    }
    console.log({
      wave: s.level,
      status: current.status,
      shots: current.moves,
      attempt,
      combo: current.bestCombo,
    })
    assert.equal(current.status, 'won')
    challenge = await challengeCard(page, current, challenge)
    wins++
    if (s.level === 50) await page.screenshot({ path: dir + '/album.png' })
    await page.locator('#advance').click()
  }
  assert.equal((await get()).endless, true)
  assert.equal((await get()).level, 1)
  const saved = await page.evaluate(async () => {
    const { save } = window.__GAME_DEBUG__
    await save.flush()
    return JSON.parse(localStorage.getItem(save.meta().key)).data
  })
  assert.match(saved.stars, /^[1-3]{50}$/)
  assert.equal(saved.highestUnlockedLevel, 50)
  assert.deepEqual(errors, [])
  console.log({
    wins,
    restarts,
    volleys,
    saved,
    errors,
    telemetry: await page.evaluate(() => window.__GAME_DEBUG__.getTelemetry()),
  })
  await page.close()
}

// An acceleration touch can finish directly over a result that did not exist
// when the finger went down. It must not click the newly revealed control.
async function holdThroughResult() {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] })
  await page.goto(origin)
  await page.waitForFunction(() => window.__GAME_DEBUG__?.save.meta().hydrated)
  const downloads = []
  page.on('download', (file) => downloads.push(file))
  for (const [x, y, id] of [
    [196, 515, 'advance'],
    [275, 576, 'save-card'],
    [110, 576, 'select'],
  ]) {
    const count = downloads.length
    await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(3))
    await touch('touchStart', 196, 533)
    await touch('touchMove', 174, 683)
    await touch('touchEnd')
    await page.waitForTimeout(260)
    assert((await state()).firing)
    await touch('touchStart', x, y)
    await page.waitForSelector('#result:not([hidden])')
    await page.waitForTimeout(330)
    assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y]), id)
    await touch('touchEnd')
    await page.waitForTimeout(180)
    const held = await state()
    assert.equal(held.level, 3)
    assert.equal(held.status, 'won')
    assert.equal(held.modal, null)
    assert.equal(downloads.length, count, 'An earlier speed-up touch downloaded a card')
    const download = id === 'save-card' ? page.waitForEvent('download', { timeout: 2500 }) : null
    await page.touchscreen.tap(x, y)
    if (download) {
      const file = await download
      assert.equal(file.suggestedFilename(), 'Jelly-Jukebox-Wave-3-' + held.bestCombo + 'x.png')
      const png = await readFile(await file.path())
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [960, 540])
      const shownCard = await page.locator('#poster').evaluate((c) => c.toDataURL('image/png'))
      assert.equal(shownCard, 'data:image/png;base64,' + png.toString('base64'))
      assert.equal(downloads.length, count + 1)
    }
    const fresh = await state()
    if (id === 'advance') assert.equal(fresh.level, 4)
    else if (id === 'save-card') {
      assert.equal(fresh.status, 'won')
      assert.equal(fresh.modal, null)
    } else assert.equal(fresh.modal, 'waves')
    console.log('Hold across result and fresh tap passed', id)
  }
  await page.close()
}

// Prove the late campaign can be played at phone scale, with only touch gestures.
// This is a witness replay. The independent audit runs without solution data.
async function touchCampaign() {
  const { levels } = JSON.parse(await readFile('qa_report/solver_report.json', 'utf8'))
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    })
  await page.goto(origin)
  await page.tap('#menu')
  await page.tap('[data-chapter="3"]')
  await page.tap('[data-level="30"]')
  let challenge = 16
  let volleys = 0
  for (const level of levels.slice(29)) {
    const start = await state()
    assert.equal(start.level, level.level)
    for (const angle of level.witness) {
      const x = start.gun.x,
        y = start.gun.y - 86
      const rad = (angle * Math.PI) / 180
      const dx = -124 * Math.sin(rad),
        dy = 124 * Math.cos(rad)
      await touch('touchStart', x, y)
      for (let i = 1; i <= 4; i++) await touch('touchMove', x + (dx * i) / 4, y + (dy * i) / 4)
      const aimed = await state()
      assert(aimed.dragging)
      assert.equal(aimed.angle, angle)
      await touch('touchEnd')
      assert((await state()).firing)
      volleys++
      await page.touchscreen.tap(x, y)
      await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().firing, null, { timeout: 12000 })
    }
    const won = await state()
    assert.equal(won.status, 'won')
    assert.equal(won.score, level.score)
    assert.equal(won.stars, 3)
    challenge = await challengeCard(page, won, challenge)
    console.log('Touch wave', won.level, won.score, won.moves)
    if (level.level < 50) await page.tap('#advance')
  }
  // Hide/reload while still at the results panel. No explicit flush here.
  await page.reload()
  await page.waitForFunction(() => window.__GAME_DEBUG__?.save.meta().hydrated)
  assert.equal((await state()).level, 50)
  await page.tap('#menu')
  assert.equal(await page.locator('#chapter-stars').innerText(), '30 / 30')
  assert.equal(await page.locator('#grid .done').count(), 10)
  assert.deepEqual(errors, [])
  console.log('Touch replay and final chapter reload passed', volleys, 'volleys')
  await page.close()
}

async function migration() {
  const page = await browser.newPage()
  await page.addInitScript(() =>
    localStorage.setItem(
      'jelly-jukebox-v1',
      JSON.stringify({ completed: 0x80005, mute: true, vibrate: false, scores: [205, 901, 71] }),
    ),
  )
  const loaded = async () => {
    await page.waitForFunction(() => window.__GAME_DEBUG__?.save?.meta().hydrated)
    return page.evaluate(() => window.__GAME_DEBUG__.save.get())
  }
  await page.goto(origin)
  const legacy = await loaded()
  assert.equal(legacy.currentLevel, 21)
  assert.equal(legacy.stars, '101' + '0'.repeat(16) + '1' + '0'.repeat(30))
  assert.equal(legacy.topRuns, '901,205,71')
  assert.equal(legacy.soundEnabled, false)
  assert.equal(legacy.hapticsEnabled, false)
  assert(legacy.tutorialCompleted)
  await page.click('#menu')
  await page.click('[data-level="24"]')
  await page.evaluate(() => window.__GAME_DEBUG__.save.flush())
  await page.reload()
  assert.equal((await loaded()).currentLevel, 24)
  await page.close()
  console.log('Legacy migration and SDK precedence passed')
}

try {
  await holdThroughResult()
  if (process.argv.includes('--touch-campaign')) await touchCampaign()
  else {
    await migration()
    await firstInput()
    await run(1280, 720, false)
    await run(390, 844, true)
  }
  if (process.argv.includes('--campaign')) await campaign()
  assert.deepEqual(errors, [])
  console.log('Regression checks passed')
} finally {
  await browser.close()
  server.httpServer.close()
}
