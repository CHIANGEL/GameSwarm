import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

// A single frame may shatter armor and end the wave. Do not start a motor
// pattern only to cancel it with a second vibration before the next frame.
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/audio/haptics.ts', import.meta.url))],
  bundle: true,
  format: 'esm',
  write: false,
})
const { HapticsController } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
)
for (const [events, expected] of [
  [['armor', 'win'], 'win'],
  [['boss', 'win'], 'boss'],
  [['burst', 'armor'], 'armor'],
]) {
  const buzz = new HapticsController()
  for (const e of events) buzz.queue(e)
  buzz.flush()
  assert.deepEqual(
    buzz.getLog().map((e) => e.kind),
    [expected],
  )
  buzz.queue('boss')
  buzz.setAutoMuted(true)
  buzz.setAutoMuted(false)
  buzz.flush()
  assert.equal(buzz.getLog().length, 1)
}

const { chromium } = createRequire(import.meta.url)('playwright')
const outDir = process.argv[2] || 'dist'
const server = await preview({
  preview: { host: '127.0.0.1', port: 47282 },
  build: { outDir },
  base: '/camp/',
})
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const dir = 'test-results/v3/' + outDir
mkdirSync(dir, { recursive: true })

async function run(width, height, mobile) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await p.goto(server.resolvedUrls.local[0])
  const state = () => p.evaluate(() => window.__GAME_DEBUG__.getState())
  const stats = () => p.evaluate(() => window.__GAME_DEBUG__.getTelemetry())
  const shot = (name) => p.screenshot({ path: dir + '/' + width + '-' + name + '.png' })
  const guide = async (id) => {
    await p.waitForFunction((id) => window.__GAME_DEBUG__?.getTelemetry().guide?.id === id, id, {
      timeout: 3500,
    })
    return (await stats()).guide
  }
  const tap = async (id) => {
    const { x, y } = await p.evaluate(
      (id) => window.__GAME_DEBUG__.getInteractiveTargets().find((t) => t.id === id),
      id,
    )
    if (mobile) await p.touchscreen.tap(x, y)
    else await p.mouse.click(x, y)
  }
  const session = await p.context().newCDPSession(p)
  const touch = (type, point) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  const drag = async (id) => {
    const { source: a, target: b } = await guide(id)
    if (mobile) {
      await touch('touchStart', a)
      await touch('touchMove', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
      await touch('touchMove', b)
      await touch('touchEnd')
    } else {
      await p.mouse.move(a.x, a.y)
      await p.mouse.down()
      await p.mouse.move(b.x, b.y, { steps: 9 })
      await p.mouse.up()
    }
  }
  await guide('gear1-0')
  await p.waitForFunction(() => window.__GAME_DEBUG__.getTelemetry().guide.phase < 0.18)
  const a = (await stats()).guide
  await shot('spotlight')
  await p.waitForFunction(() => {
    const g = window.__GAME_DEBUG__.getTelemetry().guide
    return g.phase > 0.42 && g.phase < 0.65
  })
  const b = await stats()
  assert.ok(Math.abs(a.hand.x - b.guide.hand.x) > 40)
  await shot('hand')
  const range = await p.evaluate(async () => {
    const samples = []
    for (let i = 0; i < 30; i++) {
      await new Promise(requestAnimationFrame)
      samples.push(window.__GAME_DEBUG__.getTelemetry().guide.scale)
    }
    return Math.max(...samples) - Math.min(...samples)
  })
  assert.ok(range > 0.075)
  assert.equal((await state()).gatePlates, 2)
  await drag('gear1-0')
  await p.waitForFunction(() => window.__GAME_DEBUG__.getTelemetry().effects.armorBreaks === 1)
  assert.equal((await state()).gatePlates, 1)
  await drag('gear1-1')
  await p.waitForFunction(() => window.__GAME_DEBUG__.getTelemetry().effects.armorBreaks === 2)
  assert.equal((await state()).gatePlates, 0)
  assert.equal((await state()).score, 0)
  assert.equal((await guide('die0')).links, 2)
  await shot('link')
  await drag('die0')
  assert.equal((await guide('fight')).links, 2)
  await shot('fight')
  await tap('fight')
  const { events, frames } = await p.evaluate(async () => {
    const d = window.__GAME_DEBUG__
    const start = performance.now(),
      frames = []
    while (performance.now() - start < 2000) {
      await new Promise(requestAnimationFrame)
      const m = d.getTelemetry()
      frames.push({ t: performance.now() - start, peak: m.audio.currentPeak, ...m.effects })
    }
    return { events: d.getAudioLog().filter((e) => e.timeMs >= start && e.timeMs < start + 2000), frames }
  })
  const combat = await state(),
    telemetry = await stats()
  const max = (k) => Math.max(...frames.map((f) => f[k]))
  const salvos = events.filter((e) => e.sound === 'salvo')
  const pitch = new Set(salvos.map((e) => Math.round(Math.log2(e.pitch) * 12)))
  console.log({
    width,
    frames: frames.length,
    events: events.length,
    shots: combat.shots,
    hits: combat.hits,
    pitch: [...pitch],
    voices: Math.max(...events.map((e) => e.voices)),
    peak: max('peak'),
    effects: telemetry.effects,
    frameMs: telemetry.frameMs,
  })
  assert.ok(combat.kills > 0 && combat.bounty === 10 * combat.kills)
  assert.ok(combat.shots >= 20 && combat.hits >= 5 && !telemetry.guide)
  assert.ok(salvos.length >= 10 && events.length > 38 && pitch.size >= 2)
  assert.ok(
    max('peak') > 0 &&
      telemetry.audio.peak < 0.92 &&
      telemetry.audio.maxVoices === 16 &&
      telemetry.audio.peakVoices <= 16,
  )
  assert.ok(
    max('shake') > 0.5 && max('activeFlashes') > 0 && max('fragments') >= 20 && max('projectiles') >= 2,
  )
  assert.ok(
    events.some((e) => e.sound === 'ratchet') &&
      events.some((e) => e.sound === 'shatter') &&
      events.some((e) => e.voices >= 5),
  )
  for (let n = 0; n < 4; n++) await shot('fire' + n)
  await tap('rules')
  const snapshot = () =>
    p.evaluate(() => {
      const d = window.__GAME_DEBUG__
      return [d.getState(), d.getAudioLog(), d.getHapticsLog(), d.getTelemetry().effects]
    })
  const frozen = await snapshot()
  assert.ok(frozen[0].paused && frozen[0].muted)
  await p.waitForTimeout(310)
  assert.deepEqual(await snapshot(), frozen)
  await tap('resume')
  await p.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won')
  await tap('rules')
  await tap('replay')
  await guide('gear1-0')
  await tap('skip')
  assert.equal((await stats()).guide, null)
  for (const n of [2, 3, 4, 5, 6, 10, 11, 21]) {
    await p.evaluate((n) => window.__GAME_DEBUG__.loadLevel(n), n)
    await guide(n === 5 ? 'buy' : 'gear1-0')
    await tap('skip')
    assert.equal((await state()).tutorial, null)
  }
  // A horizontal CRIT with no route to the cannon used to suggest a shield.
  // Exercise both tap and drag using only the loadout rolled by the game.
  for (const withFan of [false, true]) {
    for (let n = 0; n < 45; ++n) {
      await p.evaluate(() => window.__GAME_DEBUG__.loadLevel(21))
      if ((await state()).dice[1].pattern === 'horizontal') break
    }
    assert.equal((await state()).dice[1].pattern, 'horizontal')
    await tap('gear1-0')
    if (withFan) await tap('gear1-1')
    await tap('die0')
    const hint = (await state()).tutorial
    assert.ok(hint?.to)
    await guide(hint.id)
    await shot('dual' + Number(withFan))
    if (withFan) await drag(hint.id)
    else await tap(hint.id)
    const linked = await state()
    assert.equal(linked.tutorial, null)
    assert.deepEqual(linked.links.find((i) => i.id === 'gear1-0').dice, ['die0', hint.id])
    await shot('linked' + Number(withFan))
  }
  assert.deepEqual(errors, [])
  await p.close()
}
try {
  await run(1280, 720, false)
  await run(390, 844, true)
  console.log(
    'PASS guided mouse and one-finger drags, linked dice, volleys, audio, freeze, replay, new tactics',
  )
} finally {
  await browser.close()
  server.httpServer.close()
}
