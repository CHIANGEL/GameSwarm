// Reproduce the first-open freeze after a normal win. Each cold GPU process
// has its own shader cache. Keep screenshots and debug reads out of the timed frames.
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import assert from 'node:assert/strict'

const { chromium } = createRequire(import.meta.url)('playwright')
const root = resolve('dist')
const base = 'http://127.0.0.1/kites/'
const software = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const args = ['--no-sandbox', ...(process.argv.includes('--default') ? [] : software)]
for (const touch of [true, false]) {
  const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const browser = await chromium.launch({ args })
  try {
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch })
    await page.route('**/*', (route) => {
      const url = route.request().url()
      const path = resolve(root, url.slice(base.length) || 'index.html')
      assert(url.startsWith(base) && path.startsWith(root + sep))
      return route.fulfill({ path })
    })
    const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    const hit = async (id) => {
      const rect = await page.locator('#' + id).boundingBox()
      assert(rect, id)
      await press(rect.x + rect.width / 2, rect.y + rect.height / 2)
    }
    await page.goto(base)
    await page.waitForFunction(() => window.__GAME_DEBUG__ && document.fonts.size === 2)
    for (let i = 0; i < 2; i++) {
      await page.waitForFunction(() => window.__GAME_DEBUG__.getState().crossed)
      await page.waitForTimeout(i === 0 ? 1200 : 550)
      const slot = await page.evaluate(() =>
        window.__GAME_DEBUG__.getInteractiveTargets().find((t) => t.label.startsWith('Gold')),
      )
      await press(slot.x, slot.y)
    }
    await page.locator('#next').waitFor()
    await page.waitForTimeout(700)
    await hit('next')
    await page.waitForTimeout(650)
    assert.equal(await page.evaluate(() => window.__GAME_DEBUG__.getState().level), 2)
    await page.evaluate(() => {
      const trace = (window.mapTrace = { inputs: [], frames: [] })
      let last
      function frame(time) {
        if (last !== undefined) trace.frames.push(Math.round(time - last))
        last = time
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
      addEventListener(
        'pointerdown',
        (e) => {
          trace.inputs.push([e.target.closest('button')?.id, Math.round(performance.now() - e.timeStamp)])
        },
        true,
      )
    })
    const actions = [
      ['map', 450],
      ['atlas-ch-5', 450],
      ['atlas-close', 600],
      ['help', 500],
      ['resume', 500],
    ]
    for (let i = 0; i < 2; i++) {
      for (const [id, delay] of actions) {
        await hit(id)
        await page.waitForTimeout(delay)
        if (id === 'atlas-ch-5') assert(await page.locator('#stage-50').isVisible())
      }
    }
    const { inputs, frames } = await page.evaluate(() => window.mapTrace)
    const maxFrameMs = Math.max(...frames),
      maxQueueMs = Math.max(...inputs.map(([, t]) => t))
    console.log(
      JSON.stringify({ width: viewport.width, frames: frames.length, maxFrameMs, maxQueueMs, inputs }),
    )
    assert.deepEqual(
      inputs.map(([id]) => id),
      [...actions, ...actions].map(([id]) => id),
    )
    assert(frames.length > 0 && maxFrameMs < 500 && maxQueueMs < 300)
    const state = await page.evaluate(() => window.__GAME_DEBUG__.getState())
    assert(!state.paused && !state.started && state.level === 2)
  } finally {
    await browser.close()
  }
}
