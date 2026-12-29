// Run from the game directory with the GameSwarm environment active.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, mkdir, rename, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { extname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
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
    const data = await readFile('dist/' + file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + '/games/sky/index.html'
// Keep review media intact when preparing a follow-up while an audit is open.
const staging = process.argv.includes('--stage')
const dir = '/tmp/open_beta_018-sky-tether-survivors' + (staging ? '/pending' : '')
const out = staging ? 'test-results/beta/pending' : 'qa_report'
await mkdir(out, { recursive: true })
const ffmpeg = process.env.PLAYWRIGHT_BROWSERS_PATH + '/ffmpeg-1010/ffmpeg-linux'
const digest = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex')
const script = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[\w-]+\.js/)[0]
const audit = {
  build: script,
  sha256: await digest('dist/' + script),
  coverSHA256: await digest('cover.jpg'),
  recordedAt: new Date().toISOString(),
  clock:
    'Milliseconds from performance.timeOrigin at navigation, including boot. Fresh context per clip, normal speed, no cuts. Video starts on page creation, before navigation. Playwright WebM has no audio track. Its encoder rounds each frame interval to at least one 40 ms tick. Compare PTS with elapsedWallMs, not frame count with the page clock.',
  method:
    'First interactive = first animation frame observing the rendered tutorial. Input = trusted game-canvas pointerdown. Hit = the first rendered Sun Sweep with at least five kills and eight stars earned since launch in the trailing second, plus post-launch pop and pickup cues. Time reflects rendered game state, not the instant of a button press.',
  bins: 'Index i is [i, i+1) seconds. eventsPerSecond counts emitted Web Audio cues once, including shots, hits, pops and pickups. audioPeakPerSecond is the maximum post-limiter masterPeak on those cues grouped by onset. All clips use wall time. Full-round bins include the final partial second.',
}
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
// Passive measurements only. The debug bridge never supplies inputs or changes state.
function observe() {
  const out = (window.beta = {
    timeToInteractiveMs: null,
    timeToFirstInputMs: null,
    timeToFirstDopamineHitMs: null,
    eventsPerSecond: [],
    audioPeakPerSecond: [],
    killsPerSecond: [],
    starsPerSecond: [],
    moments: [],
    peakVoices: 0,
    masterPeak: 0,
  })
  const now = () => Math.round(performance.now())
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted && e.target.id === 'game-canvas' && !out.timeToFirstInputMs)
        out.timeToFirstInputMs = now()
    },
    true,
  )
  let prev,
    history = [],
    through = -1,
    lastPoll = -1000,
    launch = Infinity,
    sweep,
    prevTime = 0
  function read(final = false) {
    const api = window.__GAME_DEBUG__
    if (!api) return
    const t = now(),
      s = api.getState(),
      i = Math.floor(t / 1000)
    if (!s.guide && !out.timeToInteractiveMs) return
    out.timeToInteractiveMs ??= t
    for (const key of ['eventsPerSecond', 'audioPeakPerSecond', 'killsPerSecond', 'starsPerSecond']) {
      while (out[key].length <= i) out[key].push(0)
    }
    const mark = (name, detail = {}) => out.moments.push({ ms: t, stage: s.level, name, ...detail })
    if (s.speed !== 1) throw Error('unexpected time scale')
    if (!prev || s.level !== prev.level) {
      prev = s
      history = []
      mark('ready', { linkTarget: s.linkTarget })
    }
    if (!prev.hooked && s.hooked) mark('hook')
    if (s.slings !== prev.slings) {
      if (s.slings === 1) launch = prevTime
      mark('launch', { chain: s.chain })
    }
    if (s.level === 1 && s.surge) sweep = { kills: s.surge.kills, stars: s.surge.stars, lastFrameMs: t }
    if (sweep && !s.surge) {
      out.sunSweep = sweep
      sweep = null
    }
    if (!prev.boss && s.boss) mark('boss')
    if (prev.status !== 'won' && s.status === 'won') mark('king-ko', { bestChain: s.bestChain })
    if (s.panel !== prev.panel)
      mark(s.panel || 'resume', { kills: s.kills, stars: s.stars, bestChain: s.bestChain })
    out.killsPerSecond[i] += Math.max(0, s.kills - prev.kills)
    out.starsPerSecond[i] += Math.max(0, s.stars - prev.stars)
    history.push({ t, k: s.kills, x: s.stars })
    while (history[0].t < t - 1000) history.shift()
    const kills = s.kills - history[0].k,
      stars = s.stars - history[0].x
    const possible =
      !out.timeToFirstDopamineHitMs &&
      s.surge?.kills >= 5 &&
      s.surge.stars >= 8 &&
      kills >= 5 &&
      stars >= 8
    if (possible || t - lastPoll >= 220 || final) {
      const log = api.getAudioLog()
      // Wait for tails to finish before committing each measured peak.
      const until = final ? t : t - 650
      for (const e of log) {
        if (e.timeMs <= through || e.timeMs > until) continue
        const k = Math.floor(e.timeMs / 1000)
        out.eventsPerSecond[k]++
        out.audioPeakPerSecond[k] = Math.max(out.audioPeakPerSecond[k], +e.masterPeak.toFixed(6))
      }
      through = until
      lastPoll = t
      const { impact, audio } = api.getTelemetry()
      out.peakVoices = audio.maxVoices
      out.masterPeak = +audio.masterPeak.toFixed(6)
      if (
        possible &&
        ['pop', 'star'].every((sound) =>
          log.some((e) => e.sound === sound && e.timeMs >= Math.max(launch, t - 1000)),
        )
      ) {
        out.timeToFirstDopamineHitMs = t
        mark('sweep', {
          kills: s.surge.kills,
          stars: s.surge.stars,
          combo: s.combo,
          particles: impact.particles,
          flashesSoFar: impact.hitFlashes,
        })
      }
    }
    if (!prev.shots && s.shots) mark('first-shot')
    if (!prev.kills && s.kills) mark('first-pop')
    prevTime = t
    prev = s
    out.elapsedWallMs = t
  }
  function tick() {
    read()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.finishBeta = () => {
    read(true)
    return out
  }
}
async function record(mobile, full = false) {
  const file = full
    ? 'full_round_climax.webm'
    : mobile
      ? 'first_15s_mobile.webm'
      : 'first_15s_desktop.webm'
  const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const ctx = await browser.newContext({
    viewport: size,
    hasTouch: mobile,
    isMobile: mobile,
    recordVideo: { dir, size },
  })
  await ctx.addInitScript(observe)
  const p = await ctx.newPage(),
    video = p.video(),
    errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  const cdp = await ctx.newCDPSession(p)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    })
  const sleep = (ms) => p.waitForTimeout(ms)
  let held = false,
    at = 0,
    seq = 0
  const base = mobile ? [178, 639] : [488, 489]
  async function press(x, y) {
    if (mobile) await touch('touchStart', x, y)
    else {
      await p.mouse.move(x, y)
      await p.mouse.down()
    }
    held = true
  }
  async function up() {
    if (!held) return
    if (mobile) await touch('touchEnd')
    else await p.mouse.up()
    held = false
  }
  async function sweep(s) {
    const { x, y } = s.nearestAnchor
    const a = seq === 0 ? -0.76 : Math.atan2(y - s.player.y, x - s.player.x) + 0.09 * Math.sin(seq * 2.3)
    const [bx, by] = base
    if (!held) await press(bx, by)
    const length = mobile ? 75 : 83
    for (let step = 1; step <= 4; step++) {
      const r = (step * length) / 4,
        px = Math.round(bx + r * Math.cos(a)),
        py = Math.round(by + r * Math.sin(a))
      if (mobile) await touch('touchMove', px, py)
      else await p.mouse.move(px, py)
      await sleep(29)
    }
    seq++
    at = performance.now()
  }
  await p.goto(url, { waitUntil: 'commit' })
  await p.waitForFunction(() => window.beta?.timeToInteractiveMs)
  await sleep(mobile ? 940 : 910)
  let end = 0
  while (true) {
    const { s, t } = await p.evaluate(() => ({
      s: window.__GAME_DEBUG__.getState(),
      t: performance.now(),
    }))
    if (!full && t >= 15800) break
    if (full && end && t >= end) break
    if (t > 170000) throw Error('Recording overrun')
    if (s.panel === 'choice') {
      await up()
      await sleep(s.rank === 2 ? 1060 : 680 + (seq % 4) * 65)
      const best = s.choices.findIndex((c) => c.id < 6 && c.tier === 4)
      const blade = s.choices.findIndex((c) => c.id === (s.level === 2 ? 1 : 0))
      const pick = best >= 0 ? best : blade >= 0 ? blade : 0
      await p.locator('.card').nth(pick)[mobile ? 'tap' : 'click']()
      await sleep(240)
    } else if (s.panel === 'result') {
      await up()
      assert.equal(s.status, 'won')
      await sleep(1880)
      await p.locator('[data-action=next]')[mobile ? 'tap' : 'click']()
      if (s.level === 2) end = t + 5400
      await sleep(740)
    } else if (s.hooked) {
      if (s.held >= 0.32 + (seq % 3) * 0.07) {
        await up()
        await sleep(450 + (seq % 4) * 50)
      }
    } else if (s.status !== 'won' && (!held || performance.now() - at > 540)) {
      await sweep(s)
    }
    await sleep(85)
  }
  const data = await p.evaluate(() => window.finishBeta())
  await ctx.close()
  const name = join(dir, file)
  await rename(await video.path(), name)
  const info = spawnSync(ffmpeg, ['-hide_banner', '-i', name], { encoding: 'utf8' }).stderr
  const [_, hh, mm, ss] = info.match(/Duration: (\d+):(\d+):([.\d]+)/)
  const duration = Math.round((Number(hh) * 3600 + Number(mm) * 60 + Number(ss)) * 1000)
  console.log('wall vs webm', data.elapsedWallMs, duration)
  assert(!errors.length, JSON.stringify(errors))
  assert(
    full
      ? data.moments.filter((e) => e.name === 'result').length === 2
      : duration >= 15000 && duration <= 20000,
  )
  assert(
    data.timeToFirstInputMs &&
      data.masterPeak > 0 &&
      data.timeToFirstDopamineHitMs > 0 &&
      data.timeToFirstDopamineHitMs <= 10000,
  )
  console.log(
    file,
    duration,
    data.timeToInteractiveMs,
    data.timeToFirstInputMs,
    data.timeToFirstDopamineHitMs,
    data.moments.slice(0, 7),
  )
  return {
    file,
    sha256: await digest(name),
    ...size,
    input: mobile ? 'single touch' : 'mouse',
    durationMs: duration,
    ...data,
  }
}
try {
  for (const [k, mobile, full] of [
    ['desktop', false, false],
    ['mobile', true, false],
    ['full', true, true],
  ]) {
    audit[k] = await record(mobile, full)
    await writeFile(join(out, 'open_beta_audit.json'), JSON.stringify(audit, null, 2) + '\n')
  }
} finally {
  await browser.close()
  server.close()
}
