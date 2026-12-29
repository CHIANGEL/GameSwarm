// Renderer benchmark only. The campaign solver and Playwright audit run unmodified gameplay.
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const { chromium } = createRequire(import.meta.url)('playwright')
const built = await build({
  stdin: {
    contents: `
      export {CanvasRenderer} from './src/render/canvasRenderer'
      export {GameSimulation} from './src/core/simulation'
    `,
    resolveDir: process.cwd(),
  },
  write: false,
  format: 'iife',
  globalName: 'Harbor',
  bundle: true,
})
const font = await readFile(
  'node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2',
  'base64',
)
const browser = await chromium.launch({ args: ['--no-sandbox'] })
try {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.addScriptTag({ content: built.outputFiles[0].text })
    const result = await page.evaluate(async (data) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
      document.fonts.add(await new FontFace('Lilita', bytes).load())
      document.body.style = 'margin:0;overflow:hidden'
      const game = new Harbor.GameSimulation(18)
      game.move(game.wind)
      game.flights = Array.from({ length: 30 }, (_, i) => ({
        p: 0.05 + Math.floor(i / 3) * 0.09,
        id: i,
        lane: i % 3,
        red: i >= 24,
        count: 10,
        whale: false,
        route: i % 3,
      }))
      const view = new Harbor.CanvasRenderer(
        document.body.appendChild(document.createElement('canvas')),
        game,
      )
      const times = []
      let prev
      for (let i = 0; i < 150; i++) {
        const now = await new Promise((r) => requestAnimationFrame(r))
        const ms = now - (prev ?? now)
        prev = now
        const dt = Math.min(0.05, ms / 1000)
        for (const f of game.flights) f.p = 0.03 + ((f.p - 0.03 + dt * 0.14) % 0.94)
        view.render(dt)
        if (i >= 30) times.push(ms)
      }
      times.sort((a, b) => a - b)
      return {
        kites: game.flights.reduce((n, f) => n + f.count, 0),
        samples: times.length,
        p50Ms: +times[60].toFixed(2),
        p95Ms: +times[114].toFixed(2),
        meanFps: +((1000 * times.length) / times.reduce((a, b) => a + b)).toFixed(2),
      }
    }, font)
    console.log({ width, height, ...result })
    await page.close()
  }
} finally {
  await browser.close()
}
