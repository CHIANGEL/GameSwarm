// Run after build. Record one cold browser context per film, sequentially.
// No changes to storage, game state, audio, clock or animation callbacks.
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve, basename } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
// The studio's Playwright 1.49 encoder rounds every incoming frame gap
// independently and emits at least one frame per gap. At 60 Hz this stretches
// movement in a 25 fps WebM. Quantize the cumulative *capture* time instead,
// at the recorder input only. The game and browser clocks are never touched.
const { VideoRecorder } = require(
  resolve(require.resolve('playwright-core'), '../lib/server/chromium/videoRecorder.js'),
)
const writeFrame = VideoRecorder.prototype.writeFrame
const clocks = new WeakMap()
VideoRecorder.prototype.writeFrame = function (frame, stamp) {
  if (!frame.length) return writeFrame.call(this, frame, stamp)
  if (!clocks.has(this)) clocks.set(this, { origin: stamp, last: -1 })
  const clock = clocks.get(this)
  const tick = Math.round((stamp - clock.origin) * 25)
  if (tick <= clock.last) return
  clock.last = tick
  return writeFrame.call(this, frame, clock.origin + tick / 25)
}
const root = '/tmp/open_beta_019-kite-harbor-clash'
const ffmpeg =
  '/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux'
const base = 'http://127.0.0.1/harbor/'
const version = JSON.parse(readFileSync('package.json')).version
const raw = 'test-results/beta/' + version
const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const script = 'dist/assets/' + readdirSync('dist/assets').find((n) => n.endsWith('.js'))
// Validate the archived evidence against the local build, even after the
// temporary films have been removed. The visual judgment stays independent.
function verify(audit) {
  assert.equal(audit.version, version)
  assert.equal(audit.script, basename(script))
  assert.equal(audit.sha256, sha(script))
  assert.equal(audit.coverSha256, sha('cover.jpg'))
  for (const key of ['desktop', 'mobile', 'climax']) {
    const film = audit[key]
    const {
      timeToInteractiveMs: ready,
      timeToFirstInputMs: press,
      firstValidDropMs: drop,
      timeToFirstDopamineHitMs: hit,
    } = film
    assert(ready > 0 && ready <= press && press <= drop && drop <= hit && hit <= 10000, key)
    assert(film.hit.particles >= 20 && film.hit.gateFlash > 0.25 && film.hit.peak > 0.05)
    assert(Math.abs(film.sampledUntilMs - film.videoMs) < 350)
    assert(
      film.eventsPerSecond.length >= 16 && film.eventsPerSecond.every((n) => Number.isInteger(n) && n >= 0),
    )
    assert.equal(film.eventsPerSecond.length, film.audioPeakPerSecond.length)
    assert(film.audioPeakPerSecond.every((n) => n >= 0 && n <= 1))
    if (key === 'climax') {
      assert.deepEqual(
        film.results.map((r) => r.stage),
        [1, 2],
      )
      const next = film.inputs.filter((i) => i.target === 'next')
      assert.equal(next.length, 2)
      for (const [i, r] of film.results.entries()) {
        assert(r.card && r.stars > 0 && next[i].ms > r.ms)
        assert(
          film.milestones.some((m) => m.stage === r.stage + 1 && m.event === 'loaded' && m.ms >= next[i].ms),
        )
      }
    } else {
      assert(film.videoMs >= 15000 && film.videoMs <= 20000)
      const path = 'qa_report/open_beta_10s_' + key + '.jpg'
      assert.equal(film.grid.sha256, sha(path))
      assert(readFileSync(path).length <= 400000)
    }
  }
}
if (process.argv.includes('--verify')) {
  verify(JSON.parse(readFileSync('qa_report/open_beta_audit.json')))
  console.log('PASS: build, cover, grids, clocks, first hits, two results and continuations')
  process.exit(0)
}
for (const dir of [root, raw, 'qa_report']) mkdirSync(dir, { recursive: true })
function observe() {
  const log = (window.film = {
    eventsPerSecond: [],
    audioPeakPerSecond: [],
    inputs: [],
    milestones: [],
    results: [],
  })
  let prev = 0,
    stage = 0,
    seq = 0
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted)
        log.inputs.push({
          ms: Math.round(performance.now()),
          type: e.pointerType,
          target: e.target.id,
          x: Math.round(e.clientX),
          y: Math.round(e.clientY),
        })
    },
    true,
  )
  const trace = () => {
    const d = window.__GAME_DEBUG__
    if (d) {
      const state = d.getState()
      const { audio, impact, dragging } = d.getTelemetry()
      const at = performance.now(),
        t = Math.round(at),
        sec = Math.floor(at / 1000)
      if (!log.timeToInteractiveMs && d.getInteractiveTargets().some((x) => x.id === 'pin'))
        log.timeToInteractiveMs = t
      if (stage !== state.level) {
        prev = 0
        stage = state.level
        seq = 0
        log.milestones.push({ ms: t, stage, event: 'loaded' })
      }
      if (!state.started && dragging) log.firstDragMs ??= t
      if (state.started) {
        log.timeToFirstInputMs ??= log.inputs.find((x) => x.target === 'game').ms
        log.firstValidDropMs ??= t
      }
      while (log.eventsPerSecond.length <= sec) {
        log.eventsPerSecond.push(0)
        log.audioPeakPerSecond.push(0)
      }
      const total = impact.totals.events
      log.eventsPerSecond[sec] += total - prev
      log.audioPeakPerSecond[sec] = Math.max(log.audioPeakPerSecond[sec], Number(audio.peak.toFixed(5)))
      if (total > prev) {
        for (const burst of impact.bursts.slice(prev - total)) {
          if (
            ['snap', 'break', 'win', 'fail', 'whale'].includes(burst.kind) ||
            (burst.kind === 'gate' && seq++ === 0)
          )
            log.milestones.push({ ms: t, stage, event: burst.kind, lane: burst.lane, count: burst.n })
        }
        prev = total
      }
      if (
        !log.timeToFirstDopamineHitMs &&
        state.started &&
        impact.gateFlash > 0.25 &&
        impact.particles >= 20 &&
        impact.bursts.some(
          (b) => b.kind === 'gate' && b.lane === state.lane && state.gates[b.lane] === 3 && b.age < 0.2,
        ) &&
        audio.peak > 0.05
      ) {
        log.timeToFirstDopamineHitMs = t
        log.hit = {
          gateFlash: +impact.gateFlash.toFixed(3),
          particles: impact.particles,
          peak: +audio.peak.toFixed(4),
          combatMs: Math.round(state.elapsedSec * 1000),
        }
      }
      if (document.querySelector('#finish')?.open && !log.results.some((r) => r.stage === stage))
        log.results.push({
          stage,
          ms: t,
          stars: state.stars,
          bestCombo: state.bestCombo,
          kills: state.kills,
          score: state.score,
          summary: document.querySelector('#finish').innerText,
          card: document.querySelector('#trophy')?.getAttribute('aria-label'),
          swapTicks: state.swapTicks,
          whales: state.whales,
          rescued: state.rescued,
        })
    }
    requestAnimationFrame(trace)
  }
  requestAnimationFrame(trace)
}
async function record(name, big, full) {
  const size = big ? { width: 1280, height: 720 } : { width: 390, height: 844 }
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  try {
    const ctx = await browser.newContext({
      viewport: size,
      deviceScaleFactor: 1,
      isMobile: !big,
      hasTouch: !big,
      recordVideo: { dir: root, size },
    })
    const errors = []
    await ctx.route('**/*', (r) => {
      const url = r.request().url()
      if (!url.startsWith(base)) {
        errors.push(url)
        return r.abort()
      }
      return r.fulfill({ path: resolve('dist', url.slice(base.length) || 'index.html') })
    })
    await ctx.addInitScript(observe)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    const video = page.video()
    const start = performance.now()
    await page.goto(base)
    const cdp = await ctx.newCDPSession(page)
    const touch = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] })
    const end = full ? 57000 : 18400
    while (performance.now() - start < end - 700) {
      const signal = await page.evaluate(() => {
        const d = window.__GAME_DEBUG__
        if (!d) return
        const g = d.getState()
        if (document.querySelector('#finish').open) return { next: true, stage: g.level }
        if (g.status !== 'playing' || !g.crossed) return
        const t = d.getInteractiveTargets()
        return {
          from: t.find((p) => p.id === 'pin'),
          to: t.find((p) => p.label.startsWith('Gold') || p.label.startsWith('NEXT')),
          first: !g.started,
          stage: g.level,
        }
      })
      if (signal?.next) {
        if (!full && performance.now() - start > end - 1550) break
        await sleep(full ? 2250 : 1370)
        if (big) await page.locator('#next').click()
        else await page.locator('#next').tap()
        if (full && signal.stage === 2) {
          await sleep(1360)
          break
        }
      } else if (signal?.from && signal.to) {
        if (!full && performance.now() - start > end - 2050) break
        const { from, to } = signal
        // Let a desktop newcomer study the first reversal. The phone
        // commutes and two-round run follow the hand as soon as it returns.
        await sleep(
          signal.first
            ? signal.stage === 1
              ? big
                ? 1500
                : 1580
              : 910
            : big && signal.stage === 1
              ? 1780
              : 475,
        )
        for (let i = 0; i <= 13; i++) {
          const p = i / 13,
            u = p * p * (3 - 2 * p),
            x = from.x + (to.x - from.x) * u + 4,
            y = from.y + (to.y - from.y) * u - 36 * Math.sin(Math.PI * u) - 5
          if (big) {
            await page.mouse.move(x, y)
            if (i === 0) await page.mouse.down()
          } else await touch(i ? 'touchMove' : 'touchStart', x, y)
          await sleep(i ? 11 : 64)
        }
        if (big) await page.mouse.up()
        else await touch('touchEnd')
      }
      await sleep(80)
    }
    if (!full) await sleep(Math.max(0, start + end - performance.now()))
    const report = await page.evaluate(() => ({
      ...window.film,
      sampledUntilMs: Math.round(performance.now()),
    }))
    const file = name + '.webm'
    await ctx.close()
    await video.saveAs(root + '/' + file)
    await video.delete()
    const len = await browser.newPage()
    await len.route(base + file, (r) => r.fulfill({ path: root + '/' + file, contentType: 'video/webm' }))
    const videoMs = await len.evaluate(
      (src) =>
        new Promise((res, rej) => {
          const video = document.createElement('video')
          video.onloadedmetadata = () => res(Math.round(video.duration * 1000))
          video.onerror = () => rej(new Error('video metadata'))
          video.src = src
        }),
      base + file,
    )
    const data = { file, ...size, sha256: sha(root + '/' + file), videoMs, ...report }
    console.log('video', videoMs, 'navigation', report.sampledUntilMs)
    assert(Math.abs(videoMs - report.sampledUntilMs) < 350)
    assert(full || (videoMs >= 15000 && videoMs <= 20000))
    writeFileSync(raw + '/' + name + '.json', JSON.stringify(data, null, 2))
    console.log(
      file,
      data.timeToInteractiveMs,
      data.timeToFirstInputMs,
      data.firstValidDropMs,
      data.timeToFirstDopamineHitMs,
      data.hit,
      data.results,
    )
    assert.deepEqual(errors, [])
    assert(data.timeToFirstDopamineHitMs && data.eventsPerSecond.length >= 16)
    if (full) assert.equal(data.results.length, 2)
    return data
  } finally {
    await browser.close()
  }
}
async function grid(page, film, key) {
  const mobile = key === 'mobile'
  const frames = []
  for (let s = 0; s <= 15; s++) {
    const image = raw + '/' + key + s + '.png'
    execFileSync(ffmpeg, [
      '-y',
      '-loglevel',
      'error',
      '-i',
      root + '/' + film.file,
      '-ss',
      String(s),
      '-frames:v',
      '1',
      '-vf',
      'scale=' + (mobile ? '195:422' : '432:243'),
      image,
    ])
    frames.push('data:image/png;base64,' + readFileSync(image).toString('base64'))
  }
  const data = await page.evaluate(
    async ({ frames, mobile }) => {
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d')
      const cols = mobile ? 8 : 4,
        w = mobile ? 195 : 432,
        h = mobile ? 422 : 243
      c.width = cols * (w + 4) + 4
      c.height = ((h + 32) * 16) / cols + 4
      ctx.fillStyle = '#082b48'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.fillStyle = '#ffe083'
      ctx.font = '22px Stamp'
      assertStamp()
      function assertStamp() {
        if (ctx.measureText('t=00s').width < 30) throw Error('Missing stamp font')
      }
      for (const [i, src] of frames.entries()) {
        const img = new Image()
        img.src = src
        await img.decode()
        const x = (i % cols) * (w + 4) + 4,
          y = Math.floor(i / cols) * (h + 32)
        ctx.fillText('t=' + String(i).padStart(2, '0') + 's', x + 4, y + 23)
        ctx.drawImage(img, x, y + 30)
      }
      for (let q = 0.93; q > 0.3; q -= 0.025) {
        const b = c.toDataURL('image/jpeg', q).split(',')[1]
        if (b.length * 0.75 < 399900) return b
      }
    },
    { frames, mobile },
  )
  const path = 'qa_report/open_beta_10s_' + key + '.jpg'
  writeFileSync(path, Buffer.from(data, 'base64'))
  return { file: basename(path), sha256: sha(path) }
}
const audit = {
  version,
  script: basename(script),
  sha256: sha(script),
  coverSha256: sha('cover.jpg'),
  capture:
    'Uncut Playwright recordVideo. Browser capture timestamps sampled on a cumulative 25 FPS grid to avoid per-frame rounding drift. Compare videoMs with sampledUntilMs.',
  timing:
    'NavigationStart (ms), no pre-roll removed. First interactive = first observed frame with an exposed pin. Input = trusted press of the first successful drag. Drop = first observed move. Hit = visible x3 lane burst under 200 ms old, flash > 0.25, >=20 particles on screen, audio peak > 0.05. Subjective impact reviewed separately.',
  buckets:
    'Index i covers [i,i+1) seconds. eventsPerSecond counts newly rendered impact events, not audio layers. audioPeakPerSecond is the highest analyser peak sampled by rAF. Last bucket may be partial. Playwright WebM is silent.',
}
for (const [key, name] of Object.entries({
  desktop: 'first_15s_desktop',
  mobile: 'first_15s_mobile',
  climax: 'full_round_climax',
})) {
  audit[key] = process.argv.includes('--grids-only')
    ? JSON.parse(readFileSync(raw + '/' + name + '.json'))
    : await record(name, key === 'desktop', key === 'climax')
  assert.equal(audit[key].sha256, sha(root + '/' + audit[key].file))
}
const browser = await chromium.launch({ args: ['--no-sandbox'] })
try {
  const page = await browser.newPage()
  await page.evaluate(
    async (data) => {
      document.fonts.add(
        await new FontFace(
          'Stamp',
          Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
        ).load(),
      )
    },
    readFileSync('node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff2', 'base64'),
  )
  for (const key of ['desktop', 'mobile']) audit[key].grid = await grid(page, audit[key], key)
} finally {
  await browser.close()
}
verify(audit)
writeFileSync('qa_report/open_beta_audit.json', JSON.stringify(audit, null, 2) + '\n')
