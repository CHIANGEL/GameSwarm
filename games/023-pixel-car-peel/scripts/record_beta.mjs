// From the repository root, after the offline build and solver report:
// source scripts/env.sh && node games/023-pixel-car-peel/scripts/record_beta.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { basename, dirname, extname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const report = join(root, 'qa_report')
const videos = join('/tmp', 'open_beta_' + basename(root))
const ffmpeg = join(process.env.PLAYWRIGHT_BROWSERS_PATH, 'ffmpeg-1010/ffmpeg-linux')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const seconds = Array.from({ length: 16 }, (_, i) => i)
const firstTapMs = 1250, intervalMs = 880, settlementMs = 1300
const openingMs = 16500, continuationMs = 5500
const waveIntervalMs = 700, recapMs = 1200

// Serve the exact same bytes to all four cold contexts, even during a rebuild.
function snapshot() {
  assert(existsSync(join(dist, 'index.html')), 'Missing dist/index.html. Build the offline game first.')
  const files = new Map()
  for (const file of readdirSync(dist, { recursive: true }).sort()) {
    const path = join(dist, file)
    if (lstatSync(path).isFile()) files.set(file, readFileSync(path))
  }
  return files
}

function serve(files) {
  const types = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  }
  return createServer((req, res) => {
    const file = decodeURIComponent(req.url.split('?')[0].slice(1)) || 'index.html'
    const data = files.get(file)
    if (!data) return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    }).end(data)
  })
}

// Playwright 1.49.1 emits at least 40 ms PER frame, stretching fast animation.
// Sample its encoder input on one cumulative 25 Hz clock. This process only,
// no edits to Playwright on disk, game clocks, animation callbacks or WebM.
const pwVersion = require('playwright/package.json').version
let videoStartMs
if (pwVersion === '1.49.1') {
  const core = dirname(require.resolve('playwright-core/package.json'))
  const { VideoRecorder } = require(join(core, 'lib/server/chromium/videoRecorder.js'))
  const original = VideoRecorder.prototype.writeFrame
  const clocks = new WeakMap()
  VideoRecorder.prototype.writeFrame = function (frame, stamp) {
    if (!frame.length) return original.call(this, frame, stamp) // recorder stop
    if (!clocks.has(this)) {
      clocks.set(this, { start: stamp, tick: -1 })
      videoStartMs = stamp * 1000
    }
    const clock = clocks.get(this)
    const tick = Math.round((stamp - clock.start) * 25)
    if (tick <= clock.tick) return
    clock.tick = tick
    return original.call(this, frame, clock.start + tick / 25)
  }
}

function observeInput() {
  const inputs = window.__betaInputs = []
  addEventListener('pointerdown', e => {
    if (e.isTrusted) inputs.push({
      ms: Math.round(performance.now()), type: e.pointerType, x: e.clientX, y: e.clientY,
      button: e.target.closest?.('#next, #retry')?.id ?? null,
    })
  }, true)
}

async function play(page, mobile, full) {
  let due = firstTapMs, wonAt, advanced, levelTwoAt
  const transitions = [], actions = []
  while (true) {
    const s = await page.evaluate(due => {
      const api = window.__GAME_DEBUG__
      const { level, status, score, combo } = api.getState()
      const ms = performance.now()
      const target = status === 'playing' && ms >= due ? api.getInteractiveTargets()[0] : null
      return { ms, level, status, score, combo, target }
    }, due)
    const { ms, level, status, score, combo, target } = s
    if (!transitions.length) assert(level === 1 && status === 'playing', 'Expected a cold Lv1 start')
    const prev = transitions.at(-1)
    if (prev?.level !== level || prev.status !== status) {
      transitions.push({ ms: Math.round(ms), level, status, score, combo })
      wonAt = status === 'won' ? ms : undefined
      if (level === 2 && status === 'playing') levelTwoAt ??= ms
    }
    const end = full ? (levelTwoAt ?? Infinity) + continuationMs : openingMs
    if (ms >= end) break
    assert(ms < 120000, 'Timed out waiting for Lv1 victory and entry to Lv2')

    if (status === 'won' && level !== advanced && ms >= wonAt + settlementMs && (!full || level === 1)) {
      await page.locator('#next')[mobile ? 'tap' : 'click']({ timeout: 2500 })
      actions.push({ level, action: 'next' })
      advanced = level
      due = ms + intervalMs
    } else if (target) {
      const { id, x, y } = target
      const { width, height } = page.viewportSize()
      assert(x >= 0 && x < width && y >= 0 && y < height, 'Front car outside viewport')
      if (mobile) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y, { delay: 45 })
      actions.push({ level, action: 'car', id })
      due = ms + intervalMs
    }
    const wake = status === 'won' ? wonAt + settlementMs : due
    await sleep(Math.min(80, end - ms, wake > ms ? wake - ms : 60))
  }
  if (full) {
    assert(advanced === 1 && actions.some(a => a.level === 2 && a.action === 'car'),
      'Expected Lv1 win, #next and active play in Lv2')
  }
  return { transitions, actions }
}

function wavePlan(bytes) {
  const { levels } = JSON.parse(bytes.toString('utf8'))
  assert(Array.isArray(levels), 'Missing solver_report.json levels')
  return [2, 3, 4, 5].flatMap(level => {
    const row = levels.find((entry, i) => (entry?.level ?? i + 1) === level)
    const paths = level === 3 ? ['failurePath', 'solution'] : ['solution']
    return paths.map(path => {
      const lanes = row?.[path]
      const valid = Array.isArray(lanes) && lanes.length > 0 &&
        lanes.every(id => Number.isInteger(id) && id >= 0 && id <= 3)
      assert(valid, `Expected Lv${level} ${path} as a non-empty array of lane IDs (0–3) in solver_report.json`)
      return { level, path, lanes }
    })
  })
}

async function playWave(page, plan) {
  const transitions = [], actions = []
  const { width, height } = page.viewportSize()
  // Only the initial jump uses the bridge. All cars and card buttons get real touches.
  await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(2))
  for (const { level, path, lanes } of plan) {
    const failure = path === 'failurePath'
    const label = `Lv${level} ${path}`
    await page.waitForFunction(level => {
      const s = window.__GAME_DEBUG__.getState()
      return s.level === level && s.status === 'playing'
    }, level, { timeout: 3000 })
    let step = 0, due
    while (true) {
      const { target, ...state } = await page.evaluate(({ lane, due }) => {
        const api = window.__GAME_DEBUG__
        const { level, status, score, combo, moves } = api.getState()
        const ms = Math.round(performance.now())
        const target = status === 'playing' && due != null && ms >= due && lane != null
          ? api.getInteractiveTargets().find(t => Number(t.id) === lane) : null
        return { ms, level, status, score, combo, moves, target }
      }, { lane: lanes[step], due })
      const { ms, status } = state
      assert.equal(state.level, level, label)
      assert.equal(state.moves, step, `${label}: unexpected move count after ${step} taps`)
      if (due == null) {
        assert.equal(status, 'playing', `${label}: expected a fresh board`)
        transitions.push(state)
        due = ms + waveIntervalMs
      }
      if (status !== 'playing') {
        assert.equal(status, failure ? 'lost' : 'won', label)
        assert.equal(step, lanes.length, `${label}: finished before the path ended`)
        transitions.push(state)
        break
      }
      if (target) {
        const { id, x, y } = target
        assert(x >= 0 && x < width && y >= 0 && y < height, `${label}: car outside viewport`)
        await page.touchscreen.tap(x, y)
        actions.push({ level, action: 'car', id, path })
        step++
        due = ms + waveIntervalMs
      }
      // A temporarily unavailable lane must not consume a move or change its order.
      assert(ms < due + 15000, `${label}: timed out waiting for ${lanes[step] ?? 'settlement'}`)
      await sleep(due > ms ? Math.min(60, due - ms) : 60)
    }
    const button = page.locator(failure ? '#retry' : '#next')
    await button.waitFor({ state: 'visible', timeout: 5000 })
    transitions.at(-1).cardVisibleMs = await page.evaluate(() => Math.round(performance.now()))
    await sleep(failure ? recapMs : settlementMs)
    if (level === 5) break // Keep the victory card on screen.
    await button.tap({ timeout: 2500 })
    actions.push({ level, action: failure ? 'retry' : 'next' })
  }
  return { transitions, actions }
}

async function collect(page, mobile, { transitions, actions }) {
  const { telemetry, inputs, elapsedMs, origin, finalState, build } = await page.evaluate(() => {
    const api = window.__GAME_DEBUG__
    const { level, status, score, combo } = api.getState()
    const entry = document.querySelector('script[type="module"][src],script[src$=".js"]')
    return {
      telemetry: api.getTelemetry(), inputs: window.__betaInputs,
      elapsedMs: Math.round(performance.now()), origin: performance.timeOrigin,
      finalState: { level, status, score, combo }, build: new URL(entry.src).pathname.slice(1),
    }
  })
  assert(actions.length && inputs.length === actions.length, 'Missing trusted pointerdown')
  const { timeToInteractiveMs, timeToFirstInputMs, timeToFirstDopamineHitMs } = telemetry
  assert(Number.isFinite(timeToInteractiveMs) && Number.isFinite(timeToFirstInputMs),
    'Missing interactive or first input telemetry')
  assert(timeToFirstDopamineHitMs === null || Number.isFinite(timeToFirstDopamineHitMs),
    'Missing first hit telemetry')
  const bins = key => seconds.map(i => telemetry[key][i] ?? null)
  return {
    build, elapsedMs, navigationInVideoMs: videoStartMs == null ? null : Math.round(origin - videoStartMs),
    timeToInteractiveMs, timeToFirstInputMs, timeToFirstDopamineHitMs,
    eventsPerSecond: bins('eventsPerSecond'), audioPeakPerSecond: bins('audioPeakPerSecond'),
    transitions, finalState,
    inputs: inputs.map(({ button, ...point }, i) => {
      assert.equal(point.type, mobile ? 'touch' : 'mouse')
      assert.equal(button, actions[i].action === 'car' ? null : actions[i].action, 'Unexpected card button')
      return { ...point, ...actions[i] }
    }),
  }
}

async function record(browser, url, dir, mode, plan) {
  const wave = mode === 'wave', full = mode === 'climax'
  const mobile = mode === 'mobile' || wave
  const name = wave ? 'wave_levels.webm' : full ? 'full_round_climax.webm' : `first_15s_${mode}.webm`
  const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile,
    recordVideo: { dir, size },
  })
  let recording, data
  const errors = []
  try {
    videoStartMs = undefined
    await context.addInitScript(observeInput)
    const page = await context.newPage()
    // Local Playwright resolves video.path() on the first captured frame.
    // Cold Chromium can take seconds to start its screencast. Do not lose
    // the start of navigation or the first input while the encoder warms up.
    const timeout = setTimeout(() => page.close().catch(() => {}), 15000)
    try {
      recording = await page.video().path()
    } finally {
      clearTimeout(timeout)
    }
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(url, { waitUntil: 'commit' })
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getInteractiveTargets, null, { timeout: 12000 })
    const trace = wave ? await playWave(page, plan) : await play(page, mobile, full)
    data = await collect(page, mobile, trace)
    if (wave) {
      assert.equal(data.finalState.level, 5)
      assert.equal(data.finalState.status, 'won')
    }
  } finally {
    await context.close()
  }
  assert.deepEqual(errors, [], `${name}: ${errors.join('\n')}`)
  const path = join(dir, name)
  renameSync(recording, path)
  const bytes = readFileSync(path)
  // The bundled FFmpeg prints stream metadata on stderr with no output selected.
  const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', path], { encoding: 'utf8' })
  if (probe.error) throw probe.error
  const duration = probe.stderr.match(/Duration: (\d+):(\d+):([\d.]+)/)
  assert(duration && probe.stderr.includes(`${size.width}x${size.height}`), probe.stderr)
  const videoMs = Math.round((duration[1] * 3600 + duration[2] * 60 + Number(duration[3])) * 1000)
  console.log(name, { videoMs, elapsedMs: data.elapsedMs, navigationInVideoMs: data.navigationInVideoMs })
  assert(Math.abs(data.navigationInVideoMs ?? 0) < 500, 'Video did not start near navigation')
  assert(full || wave || (15000 <= videoMs && videoMs <= 20000), 'Opening outside 15–20 seconds')
  assert(Math.abs(videoMs - (data.navigationInVideoMs ?? 0) - data.elapsedMs) < 600, 'Video clock drift')
  return { name, ...size, videoMs, bytes: bytes.length, sha256: sha256(bytes), ...data }
}

// ffmpeg-1010 supports accurate VP8 seeking, scaling and PNG output, but
// lacks tile, drawtext and a JPEG encoder. Decode from the actual WebM only.
function frameAt(path, second, width) {
  const frame = spawnSync(ffmpeg, [
    '-nostdin', '-loglevel', 'error', '-xerror', '-abort_on', 'empty_output',
    ...(second ? ['-ss', String(second), '-accurate_seek'] : []), '-i', path,
    '-frames:v', '1', '-fps_mode', 'passthrough', '-vf', `scale=${width}:-1:flags=lanczos`,
    '-threads', '1', '-c:v', 'png', '-f', 'image2', '-update', '1', 'pipe:1',
  ])
  if (frame.error) throw frame.error
  assert(frame.status === 0 && frame.stdout.length, `${path} t=${second}s: ${frame.stderr}`)
  return frame.stdout.toString('base64')
}

async function compose({ frames, columns }) {
  const images = await Promise.all(frames.map(async src => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    return img
  }))
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  // 5×7 bitmap digits keep t=00s…t=15s readable even with no system fonts.
  const glyph = {
    t: [4, 4, 31, 4, 4, 5, 2], '=': [0, 0, 31, 0, 31, 0, 0], s: [0, 0, 15, 16, 14, 1, 30],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14],
    2: [14, 17, 1, 2, 4, 8, 31], 3: [30, 1, 1, 14, 1, 1, 30],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 16, 30, 1, 1, 30],
    6: [14, 16, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 1, 14],
  }
  const gap = 5, bar = 33
  for (const scale of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
    const w = Math.round(images[0].width * scale), h = Math.round(images[0].height * scale)
    canvas.width = columns * (w + gap) + gap
    canvas.height = images.length / columns * (h + bar + gap) + gap
    ctx.fillStyle = '#10162d'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    images.forEach((img, i) => {
      const x = gap + (i % columns) * (w + gap)
      const y = gap + Math.floor(i / columns) * (h + bar + gap)
      ctx.drawImage(img, x, y + bar, w, h)
      ctx.fillStyle = '#28365a'
      ctx.fillRect(x, y, w, bar)
      ctx.fillStyle = '#ffffff'
      const label = 't=' + String(i).padStart(2, '0') + 's'
      Array.from(label).forEach((ch, j) => glyph[ch].forEach((bits, row) => {
        for (let k = 0; k < 5; k++) {
          if (bits & (16 >> k)) ctx.fillRect(x + 10 + j * 19 + k * 3, y + 6 + row * 3, 3, 3)
        }
      }))
    })
    for (const quality of [94, 90, 86, 82, 78, 74, 70]) {
      const jpeg = canvas.toDataURL('image/jpeg', quality / 100).split(',')[1]
      if (atob(jpeg).length <= 400000) return { jpeg, width: canvas.width, height: canvas.height, quality }
    }
  }
  throw Error('Could not fit the 16-frame sheet in 400 KB')
}

async function main() {
  const files = snapshot()
  const solver = readFileSync(join(report, 'solver_report.json'))
  const plan = wavePlan(solver)
  const cover = join(root, 'cover.jpg')
  const audit = {
    recordedAt: new Date().toISOString(), playwright: pwVersion,
    coverSha256: existsSync(cover) ? sha256(readFileSync(cover)) : null,
    jsSha256: Object.fromEntries([...files].filter(([name]) => /\.m?js$/.test(name))
      .map(([name, bytes]) => [name, sha256(bytes)])),
    videoDir: videos,
    clock: 'Fresh context per WebM. Uncut Playwright recordVideo from page creation. Input times since navigation. navigationInVideoMs is navigation start relative to the first video frame.',
    encoder: pwVersion === '1.49.1' ? '25 fps by cumulative Chromium frame timestamps' : 'Playwright default',
    telemetry: 'getTelemetry() in ms and bins [s,s+1) for s=0..15. Missing bins are null. Audio peaks come from the game. The WebMs have no audio track.',
    sheets: 'FFmpeg 1010 accurate seek from each WebM, Chromium Canvas labels and JPEG encoding.',
    seconds,
  }
  mkdirSync(videos, { recursive: true })
  const dir = mkdtempSync(join(videos, '.take-'))
  const server = serve(files)
  let browser
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${server.address().port}/`
    browser = await chromium.launch({ args: ['--no-sandbox'] })
    const modes = ['desktop', 'mobile', 'climax', 'wave']
    for (const mode of modes) {
      const clip = audit[mode] = await record(browser, url, dir, mode, plan)
      audit.build ??= clip.build
      assert.equal(clip.build, audit.build)
      audit.sha256 = audit.jsSha256[clip.build]
      assert(audit.sha256, 'Entry script missing from dist snapshot')
    }
    audit.wave.solverReportSha256 = sha256(solver)
    const page = await browser.newPage()
    const sheets = new Map()
    for (const mode of ['desktop', 'mobile']) {
      const clip = audit[mode], columns = mode === 'mobile' ? 8 : 4
      const frames = seconds.map(s => frameAt(join(dir, clip.name), s, 1920 / columns))
      const { jpeg, ...meta } = await page.evaluate(compose, { frames, columns })
      const name = `open_beta_10s_${mode}.jpg`, bytes = Buffer.from(jpeg, 'base64')
      assert(bytes.length <= 400000)
      clip.sheet = { name, ...meta, bytes: bytes.length, sha256: sha256(bytes) }
      sheets.set(name, bytes)
      console.log(name, bytes.length, 'bytes')
    }
    // Publish only after every clip and sheet is ready and dist still matches.
    const current = snapshot()
    assert(current.size === files.size && [...files].every(([key, buf]) => current.get(key)?.equals(buf)),
      'dist changed during recording. Run again against the final build.')
    mkdirSync(report, { recursive: true })
    for (const mode of modes) renameSync(join(dir, audit[mode].name), join(videos, audit[mode].name))
    for (const [name, data] of sheets) writeFileSync(join(report, name), data)
    writeFileSync(join(report, 'open_beta_audit.json'), JSON.stringify(audit, null, 2) + '\n')
    console.log(audit.build, audit.sha256, videos, report)
  } finally {
    await browser?.close()
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

await main()
