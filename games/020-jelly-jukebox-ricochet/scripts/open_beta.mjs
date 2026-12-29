// Run from the game directory after building. Video never enters the bundle.
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile, rename, readdir, stat } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import assert from 'node:assert/strict'
import { preview } from 'vite'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
// Playwright 1.49 rounds every source-frame interval independently, forcing
// even 16 ms updates to 40 ms. Quantize the original capture timestamps on
// ONE continuous 25 fps clock instead. No cuts, fake clock or game changes.
// This is in-process for this recording script only, leaving the shared SDK untouched.
const pw = dirname(require.resolve('playwright-core/package.json'))
const { VideoRecorder } = require(join(pw, 'lib/server/chromium/videoRecorder.js'))
const writeFrame = VideoRecorder.prototype.writeFrame
const clocks = new WeakMap()
VideoRecorder.prototype.writeFrame = function (frame, at) {
  if (!clocks.has(this)) clocks.set(this, { origin: at, last: -1 })
  const c = clocks.get(this),
    slot = Math.round((at - c.origin) * 25)
  if (slot <= c.last && frame.length) return
  c.last = slot
  return writeFrame.call(this, frame, c.origin + slot / 25)
}
const dir = '/tmp/open_beta_020-jelly-jukebox-ricochet'
const ffmpeg = join(process.env.PLAYWRIGHT_BROWSERS_PATH, 'ffmpeg-1010', 'ffmpeg-linux')
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const asset = (await readdir('dist/assets')).find((f) => f.endsWith('.js'))
const sha256 = digest(await readFile('dist/assets/' + asset))
await mkdir(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({ args: ['--no-sandbox'] })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// This observer never writes game state or generates a user gesture. It starts
// at navigation, before the app script, and samples the previously drawn frame.
function observe() {
  const samples = [],
    inputs = [],
    audio = []
  window.beta = { samples, inputs, audio }
  for (const type of ['pointerdown', 'pointerup'])
    addEventListener(
      type,
      (e) => {
        if (e.isTrusted)
          inputs.push({
            ms: Math.round(performance.now()),
            type,
            x: Math.round(e.clientX),
            y: Math.round(e.clientY),
            control: e.target.id || e.target.tagName,
            input: e.pointerType,
          })
      },
      true,
    )
  function track() {
    const d = window.__GAME_DEBUG__
    if (d) {
      const s = d.getState(),
        a = d.getAudioStats(),
        j = d.getEffects().juice
      if (a.played > audio.length) audio.push(...d.getAudioLog().slice(audio.length - a.played))
      samples.push({
        ms: Math.round(performance.now()),
        ready: !s.paused && s.status === 'playing',
        wave: s.level,
        move: s.moves,
        status: s.status,
        score: s.score,
        combo: s.combo,
        best: s.bestCombo,
        balls: s.balls.length,
        keys: s.bricks.filter((k) => k.hp).length,
        particles: j.particles,
        flashes: j.activeFlashes,
        shake: j.shake,
        peak: a.currentPeak,
        voices: a.activeVoices,
      })
    }
    requestAnimationFrame(track)
  }
  requestAnimationFrame(track)
}
async function record(mode) {
  const mobile = mode === 'mobile',
    full = mode === 'climax'
  const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    recordVideo: { dir, size },
  })
  await context.addInitScript(observe)
  const page = await context.newPage(),
    video = page.video()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await context.newCDPSession(page)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: type === 'End' ? [] : [{ x, y, id: 1 }],
    })
  const tap = async (x, y) => {
    if (mobile) {
      await touch('Start', x, y)
      await wait(86)
      await touch('End')
    } else {
      await page.mouse.move(x, y, { steps: 4 })
      await page.mouse.down()
      await wait(84)
      await page.mouse.up()
    }
  }
  const press = async (selector) => {
    const b = await page.locator(selector).boundingBox()
    await tap(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2))
  }
  const pull = async (x, y, dx, dy) => {
    if (mobile) await touch('Start', x, y)
    else {
      await page.mouse.move(x, y, { steps: 4 })
      await page.mouse.down()
    }
    await wait(85)
    for (let i = 1; i <= 16; i++) {
      const t = (1 - Math.cos((i * Math.PI) / 16)) / 2
      const u = x + Math.round(dx * t),
        v = y + Math.round(dy * t)
      if (mobile) await touch('Move', u, v)
      else await page.mouse.move(u, v)
      await wait(13)
    }
    await wait(96)
    if (mobile) await touch('End')
    else await page.mouse.up()
  }
  const read = () => page.evaluate(() => window.__GAME_DEBUG__.getState())
  await wait(120)
  const start = performance.now()
  await page.goto(origin, { waitUntil: 'commit' })
  console.log(mode, 'navigation commit', Math.round(performance.now() - start))
  const end = start + (full ? 60000 : 17300)
  if (full) {
    await wait(1280)
    await press('#wave')
    await wait(850)
    await press('[data-chapter="5"]')
    await wait(910)
    await press('[data-level="49"]')
  } else {
    await wait(mobile ? 1890 : 1650)
    if (mobile) await pull(169, 613, -36, 90)
    else await pull(603, 568, -40, 101)
  }
  let advances = 0
  while (performance.now() < end - 400) {
    const s = await read()
    if (s.firing) {
      // Watch the burst, then tap once for stragglers.
      if (!s.fastForward && s.flyingSec > (full ? 4.0 : 1.95) && s.balls.length > 0)
        await tap(mobile ? 274 : 744, mobile ? 608 : 547)
      await wait(70)
    } else if (s.status !== 'playing') {
      await wait(full ? 1950 : 1220)
      if (performance.now() >= end - 300) break
      await press('#advance')
      console.log('result', s.level, s.status, s.moves)
      if (s.status === 'won') advances++
      if (full && advances === 2) {
        await wait(1550)
        break
      }
    } else {
      await wait(s.moves ? (full ? 1520 : 670) : full ? 2140 : 1280)
      if (performance.now() >= end - 650) break
      const point = (p) => [
        Math.round(s.gun.x + (p.x - 378) * s.scale),
        Math.round(s.gun.y + (p.y - 1212) * s.scale),
      ]
      if (full) {
        // A rehearsed bank-shot clip. Navigate through the album, never jump
        // the simulation or synthesize a victory. Angle readings come from the HUD.
        const angle = (s.level === 49 ? [-30, -25] : [30, -37])[s.moves] ?? -12
        const a = (angle * Math.PI) / 180
        await pull(635, 473, Math.round(-179 * Math.sin(a)), Math.round(179 * Math.cos(a)))
      } else if (s.level <= 2) {
        if (!s.moves) await pull(mobile ? 180 : 617, mobile ? 585 : 537, -35, 90)
        else if (s.moves === 1) await tap(...point(s.pegs[9]))
        else await tap(...point(s.bricks.filter((k) => k.hp).sort((a, b) => b.y - a.y)[0]))
      } else if (s.level === 3) await pull(mobile ? 200 : 629, mobile ? 505 : 460, s.moves ? -8 : 14, 132)
      else await pull(mobile ? 208 : 654, mobile ? 538 : 461, 16 + s.moves * 10, 130)
    }
  }
  if (!full) await wait(Math.max(0, end - performance.now()))
  const data = await page.evaluate(() => ({
    ...window.beta,
    stats: window.__GAME_DEBUG__.getAudioStats(),
    telemetry: window.__GAME_DEBUG__.getTelemetry(),
    durationMs: Math.round(performance.now()),
  }))
  await page.close()
  await context.close()
  const name = full ? 'full_round_climax.webm' : 'first_15s_' + mode + '.webm'
  await rename(await video.path(), join(dir, name))
  await writeFile(join(dir, mode + '.json'), JSON.stringify(data))
  assert.deepEqual(errors, [])
  const { samples, audio, inputs } = data
  const breaks = audio.filter((e) => e.sound === 'break')
  const fires = audio.filter((e) => e.sound === 'fire')
  assert(fires.length, 'No launch event in recording')
  const first = samples.filter((s) => s.ms >= fires[0].timeMs && s.ms < (fires[1]?.timeMs ?? Infinity))
  const hit = first.find((f) => f.combo >= 5 && f.particles >= 35 && f.ms >= breaks[2]?.timeMs)

  assert(hit, 'No sustained opening chain')
  const sec = Array.from({ length: 16 }, (_, i) => i)
  const inBin = (t, i) => t >= i * 1000 && t < (i + 1) * 1000
  const settled = samples
    .filter((s, i) => s.status !== 'playing' && samples[i - 1]?.status === 'playing')
    .map(({ ms, wave, status, move, best, score }) => ({ ms, wave, status, move, best, score }))
  const report = {
    name,
    ...size,
    durationMs: data.durationMs,
    bytes: (await stat(join(dir, name))).size,
    sha256: digest(await readFile(join(dir, name))),
    timeToInteractiveMs: samples.find((s) => s.ready).ms,
    timeToFirstInputMs: inputs[0].ms,
    firstVolleyMs: Math.round(fires[0].timeMs),
    timeToFirstDopamineHitMs: hit.ms,
    firstChain: hit,
    maxComboFirstVolley: Math.max(...first.map((s) => s.combo)),
    maxParticlesFirstVolley: Math.max(...first.map((s) => s.particles)),
    eventsPerSecond: sec.map((i) => audio.filter((e) => inBin(e.timeMs, i)).length),
    impactsPerSecond: sec.map(
      (i) =>
        audio.filter((e) => inBin(e.timeMs, i) && ['hit', 'break', 'boss', 'armor'].includes(e.sound)).length,
    ),
    audioPeakPerSecond: sec.map(
      (i) => +Math.max(0, ...samples.filter((s) => inBin(s.ms, i)).map((s) => s.peak)).toFixed(5),
    ),
    maxVoices: data.stats.maxVoices,
    peak: data.stats.peak,
    firstActions: inputs.slice(0, 6),
    settled,
    lastWave: samples.at(-1).wave,
    shots: data.telemetry.shots,
    balls: data.telemetry.launches,
  }
  console.log(
    mode,
    report.durationMs,
    report.timeToFirstDopamineHitMs,
    report.settled,
    report.lastWave,
    report.shots,
  )
  await writeFile(join(dir, mode + '-summary.json'), JSON.stringify({ sha256, report }))
}
try {
  for (const mode of ['desktop', 'mobile', 'climax']) {
    if (process.argv.length === 2 || process.argv.includes(mode)) await record(mode)
  }
  if (process.argv.length === 2 || process.argv.includes('export')) await publish()
} finally {
  await browser.close()
  server.httpServer.close()
}

async function publish() {
  const report = {
    build: asset,
    sha256,
    recordedAt: new Date().toISOString(),
    coverSha256: digest(await readFile('cover.jpg')),
    method: {
      clock:
        'Wall time in ms since navigationStart. Uncut Playwright recordVideo, new context per clip. 25 fps sampled by cumulative capture timestamps. Includes blank lead-in before navigation.',
      timeToInteractiveMs:
        'First observed animation frame with the game ready for input, visible and unpaused.',
      timeToFirstInputMs: 'First trusted pointerdown, including the wave selector in the full clip.',
      timeToFirstDopamineHitMs:
        'First observed frame after three break sounds, at least five hits in this volley and 35 live particles. Inspect the actual frames separately to judge impact.',
      eventsPerSecond:
        'Played Web Audio cues in [s,s+1), seconds 0 through 15. The impacts array is a subset. Skipped cues and haptics are not added.',
      audioPeakPerSecond:
        'Largest frame sample at the post-limiter master analyser in each second. Native Playwright video is silent.',
      audience:
        'Scripted mouse and single-touch input on real-time local builds. Simulated reactions are not measured CTR or user retention.',
    },
  }
  for (const mode of ['desktop', 'mobile', 'climax']) {
    const data = JSON.parse(await readFile(join(dir, mode + '-summary.json')))
    assert.equal(data.sha256, sha256)
    const clip = (report[mode] = data.report),
      video = join(dir, clip.name)
    assert.equal(clip.sha256, digest(await readFile(video)))

    // Read the container clock via ffmpeg, independently of the page timer.
    const { spawnSync } = await import('node:child_process')
    const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', video], { encoding: 'utf8' }).stderr
    const [, hh, mm, ss] = probe.match(/Duration: (\d+):(\d+):([\d.]+)/)
    clip.videoMs = Math.round((Number(hh) * 3600 + Number(mm) * 60 + Number(ss)) * 1000)
    console.log(mode, clip.videoMs, clip.durationMs, clip.timeToFirstDopamineHitMs)
    assert(Math.abs(clip.videoMs - clip.durationMs) < 600, 'Video clock differs from page time')
    assert(
      clip.timeToInteractiveMs <= clip.timeToFirstInputMs && clip.timeToFirstInputMs <= clip.firstVolleyMs,
    )
    if (mode === 'climax') {
      assert(clip.settled.filter((x) => x.status === 'won').length >= 2 && clip.lastWave === 1)
      continue
    }
    assert(clip.videoMs >= 15000 && clip.videoMs <= 20000)
    assert(clip.timeToFirstDopamineHitMs <= 10000)
    const w = mode === 'desktop' ? 480 : 230,
      h = Math.round((w * clip.height) / clip.width)
    const frames = []
    for (let n = 0; n <= 15; n++) {
      const path = join(dir, mode + n + '.png')
      execFileSync(ffmpeg, [
        '-loglevel',
        'error',
        '-ss',
        String(n),
        '-i',
        video,
        '-frames:v',
        '1',
        '-vf',
        'scale=' + w + ':' + h,
        '-vcodec',
        'png',
        '-y',
        path,
      ])
      frames.push('data:image/png;base64,' + (await readFile(path)).toString('base64'))
    }
    const page = await browser.newPage()
    const encoded = await page.evaluate(
      async ({ w, h, frames }) => {
        const canvas = document.createElement('canvas'),
          c = canvas.getContext('2d')
        canvas.width = (w + 4) * 4 + 4
        canvas.height = (h + 35) * 4 + 4
        c.fillStyle = '#091431'
        c.fillRect(0, 0, canvas.width, canvas.height)
        for (const [i, frame] of frames.entries()) {
          const img = new Image()
          img.src = frame
          await img.decode()
          const x = 4 + (i % 4) * (w + 4),
            y = 4 + Math.floor(i / 4) * (h + 35)
          c.drawImage(img, x, y)
          c.fillStyle = '#14255a'
          c.fillRect(x, y + h, w, 31)
          c.fillStyle = '#ffdc66'
          c.font = 'bold 21px sans-serif'
          c.textAlign = 'center'
          c.fillText('t=' + String(i).padStart(2, '0') + 's', x + w / 2, y + h + 23)
        }
        for (let quality = 0.94; quality >= 0.4; quality -= 0.025) {
          const bytes = canvas.toDataURL('image/jpeg', quality).split(',')[1]
          if (bytes.length * 0.75 <= 395000) return bytes
        }
      },
      { w, h, frames },
    )
    await page.close()
    const jpg = Buffer.from(encoded, 'base64')
    clip.sheet = 'open_beta_10s_' + mode + '.jpg'
    clip.sheetBytes = jpg.length
    await writeFile('qa_report/' + clip.sheet, jpg)
  }
  await writeFile('qa_report/open_beta_audit.json', JSON.stringify(report, null, 2) + '\n')
}
