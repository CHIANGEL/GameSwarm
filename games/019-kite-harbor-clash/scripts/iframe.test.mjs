// Serve the same bundle in a new browsing context. Cross-origin runs use
// a second ephemeral port, with no access to the host document from the game.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)('playwright')
const root = resolve(process.argv[2] || 'dist')
const host = '127.0.0.1'
const assets = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const serve = async () => {
  const server = createServer(async (req, res) => {
    try {
      let data,
        type = 'text/html'
      if (req.url.startsWith('/portal')) {
        const port = req.url === '/portal-cross' ? remote.address().port : server.address().port
        data = `<link rel="icon" href="data:,"><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0"><button style="width:120px;height:50px">Host</button><iframe title="Game" style="display:block;border:0;width:100%;height:calc(100vh - 50px)" src="http://${host}:${port}/"></iframe>`
      } else if (req.url === '/') data = await readFile(resolve(root, 'index.html'))
      else {
        type = assets[extname(req.url)]
        if (!type) throw Error('unknown asset')
        data = await readFile(resolve(root, 'assets', basename(req.url)))
      }
      res.writeHead(200, { 'content-type': type }).end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((r) => server.listen(0, host, r))
  return server
}
const remote = await serve(),
  local = await serve()
const browser = await chromium.launch({ args: ['--no-sandbox'] })
try {
  for (const origin of ['same', 'cross']) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 894 },
      isMobile: true,
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (!r.ok()) errors.push(r.url())
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('http://' + host + ':' + local.address().port + '/portal-' + origin)
    const frame = page.frames()[1]
    await frame.waitForFunction(() => document.fonts.size === 2 && !!window.__GAME_DEBUG__)
    const read = () =>
      frame.evaluate(() => {
        const b = window.__GAME_DEBUG__,
          s = b.getState()
        return {
          focused: document.hasFocus(),
          paused: s.paused,
          muted: s.muted,
          ticks: s.ticks,
          moves: s.moves,
          sounds: b.getAudioLog().length,
          pulses: b.getHapticsLog().length,
        }
      })
    const input = await page.context().newCDPSession(page)
    const [pin, slot] = await frame.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())
    for (let i = 0; i <= 8; i++) {
      await input.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: pin.x + ((slot.x - pin.x) * i) / 8, y: 50 + pin.y + ((slot.y - pin.y) * i) / 8 }],
      })
    }
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(550)
    const before = await read()
    console.log(origin, 'first drag', before)
    assert(before.focused && !before.paused && !before.muted && before.ticks > 0 && before.moves === 1)
    for (let i = 0; i < 2; i++) {
      await page.locator('button').tap()
      await page.waitForTimeout(100)
      const away = await read()
      console.log(origin, 'host', away)
      await page.waitForTimeout(550)
      assert.deepEqual(await read(), away)
      assert(!away.focused && away.paused && away.muted)
      await page.touchscreen.tap(200, 355)
      await page.waitForTimeout(340)
      const back = await read()
      console.log(origin, 'back', back)
      assert(back.focused && !back.paused && !back.muted && back.ticks > away.ticks)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  local.close()
  remote.close()
}
