// Compose a portal-only frame from the game's actual Canvas paint routines.
// This script and the resulting jpeg are not part of either runtime build.
import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
const { chromium } = createRequire(import.meta.url)('playwright')
const built = await build({
  stdin: {
    contents: `
  export * from './src/render/art'
  export * from './src/render/props'
  export {paintHarbor} from './src/render/harbor'
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'iife',
  globalName: 'Art',
  write: false,
})
const face = await readFile(
  'node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2',
  'base64',
)
const browser = await chromium.launch({ args: ['--no-sandbox'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.addScriptTag({ content: built.outputFiles[0].text })
  await page.evaluate(async (data) => {
    document.fonts.add(
      await new FontFace(
        'Lilita',
        Uint8Array.from(atob(data), (v) => v.charCodeAt(0)),
      ).load(),
    )
    const {
      paintHarbor,
      at,
      path,
      tower,
      flag,
      rope,
      box,
      peg,
      knot,
      gate,
      fish,
      bird,
      hand,
      oval,
      glow,
      sparkle,
      v,
      paint,
    } = Art
    document.body.style = 'margin:0;overflow:hidden'
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.width = 1280
    canvas.height = 720
    const c = canvas.getContext('2d')
    c.lineJoin = c.lineCap = 'round'
    paintHarbor(c, 1280, 720, [145, 1130], 0.83, 1)
    function draw(x, y, scale, angle, fn) {
      at(c, x, y, scale, angle)
      fn(c)
      c.restore()
    }
    draw(1130, 250, 0.96, 0, (c) => {
      tower(c, false)
      flag(c, 1)
    })
    const center = [920, 274]
    // Impact flash and fragments at the collision point.
    glow(c, ...center, 420, '#ffea75', 1)
    for (let j = 0; j < 28; j++) {
      draw(...center, 1, j * 0.2244, (c) => {
        const r = 220 + ((j * 119) % 260)
        path(c, 'M-8 -100 L0 -' + r + ' L18 -110 Z', '#ffffed70')
      })
    }
    function impact(scale, fill) {
      draw(...center, scale, 0.1, (c) => {
        const d = new Path2D()
        for (let j = 0; j < 36; j++) {
          const a = (j * Math.PI) / 18
          const r = j % 2 ? 120 : 177 + ((j * 17) % 94)
          d.lineTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        d.closePath()
        paint(c, d, fill)
      })
    }
    impact(1.1, '#ff6635')
    impact(1, '#ffdf26')
    impact(0.84, '#ffffcf')
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4,
        r = 190 + ((i * 33) % 148)
      draw(center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r, 1, a + 0.75, (c) => {
        if (!(i % 4)) sparkle(c, 0, 0, 22)
        else
          box(
            c,
            -5,
            -12,
            11,
            24,
            3,
            ['#fff', '#ff5c39', '#5affff', '#ffdf00', '#9686fe'][i % 5],
            '#25235a35',
            1.5,
          )
      })
    }
    const trail = (x, y, dx, dy) =>
      path(c, `M${x} ${y} q${dx * 0.2} ${dy * 0.48} ${dx} ${dy}`, undefined, '#fffffbc9', 7)
    for (const [x, y, a, s] of [
      [987, 96, 0.9, 1.7],
      [1060, 176, 1, 1.9],
      [1184, 281, 0.45, 2.2],
      [1177, 403, -0.3, 2.8],
      [1105, 492, -0.65, 1.65],
      [1217, 520, -0.42, 1.7],
    ]) {
      draw(x, y, s, a, bird)
    }
    // A stream from the multiplication gate fans out toward the tower.
    for (const [x, y, a, s] of [
      [548, 181, 0.57, 1.55],
      [592, 249, 0.7, 2],
      [572, 359, 0.44, 2.65],
      [660, 413, 0.73, 2.3],
      [842, 405, 1.06, 1.86],
      [895, 467, 0.8, 2.35],
      [1007, 470, 0.45, 2],
      [1005, 569, 0.1, 1.58],
      [1064, 607, 0.14, 1.65],
    ]) {
      trail(x, y, -58, 169)
      draw(x, y, s, a, (c) => fish(c))
    }
    draw(1057, 310, 4.6, 1.36, bird)
    draw(746, 265, 6.6, 0.93, (c) => fish(c, true))
    for (const [x, y, s] of [
      [646, 148, 16],
      [818, 76, 25],
      [958, 339, 30],
      [560, 428, 19],
      [1092, 398, 12],
    ])
      sparkle(c, x, y, s)
    draw(754, 516, 1.62, -0.08, (c) => {
      c.translate(-182, -182)
      gate(c, 3, false)
      oval(c, 182, 181, 81, 47, v(c, 134, 226, '#ffe047', '#ffae14', '#ff8c0a'), '#fff4ad', 4)
      c.font = '88px Lilita'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.lineWidth = 11
      c.strokeStyle = '#902e0a'
      c.strokeText('×3', 182, 181)
      c.fillStyle = '#fffceb'
      c.fillText('×3', 182, 181)
    })
    draw(730, 649, 1.84, -0.08, (c) => fish(c))
    draw(809, 616, 1.58, 0.25, (c) => fish(c))
    draw(655, 669, 1.42, -0.12, (c) => fish(c))
    // Crossed controls and the player's move.
    draw(120, 523, 1.38, 0, (c) => peg(c, 'red', true))
    draw(381, 509, 1.37, 0, (c) => peg(c, 'blue', true))
    rope(c, { x: 120, y: 481 }, { x: 365, y: 640 }, false, 1.82, 3)
    rope(c, { x: 381, y: 471 }, { x: 121, y: 623 }, true, 1.82, 1)
    draw(365, 671, 1.3, 0, (c) => peg(c, 'red', true))
    glow(c, 525, 621, 94, '#fff47d')
    oval(c, 525, 621, 58, 29, '#89411d', '#fff9bd', 11)
    oval(c, 525, 621, 74, 41, undefined, '#ffe228', 5)
    c.save()
    c.setLineDash([20, 24])
    path(c, 'M112 584 Q345 402 518 577', undefined, '#ce6110', 19)
    path(c, 'M112 584 Q345 402 518 577', undefined, '#fffc9e', 12)
    c.restore()
    path(c, 'M483 572 L529 595 L526 545 L507 558Z', '#ffcd24', '#fffbd7', 5)
    knot(c, 240, 554, 1.65, 0.12)
    draw(117, 658, 1.55, 0, (c) => peg(c, 'blue'))
    draw(125, 569, 1.17, 0, hand)
    // Leave the top left clear for the portal's rating pill. The flight
    // path leads the eye back to the title when the cover is used alone.
    path(c, 'M-10 151 Q122 182 298 80 Q374 32 436 76', undefined, '#fff9d6bb', 7)
    path(c, 'M-10 158 Q125 197 314 83', undefined, '#fff9d686', 4)
    draw(418, 67, 2.1, 1.91, bird)
    sparkle(c, 344, 76, 14)
    draw(274, 338, 0.776, -0.12, (c) => {
      function title(word, y, size, width, colors, edge) {
        c.font = size + 'px Lilita'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        const stroke = (color, w, dy) => {
          c.strokeStyle = color
          c.lineWidth = w
          c.strokeText(word, 0, y + dy, width)
        }
        stroke('#071946', 39, 12)
        stroke('#081c4d', 39, 1)
        stroke('#fffbe4', 29, 0)
        stroke(edge, 19, 0)
        stroke(edge, 16, 6)
        c.fillStyle = v(c, y - size * 0.35, y + size * 0.33, ...colors)
        c.fillText(word, 0, y, width)
      }
      title('KITE', -131, 198, 467, ['#ffffce', '#ffed30', '#ffa000'], '#98390e')
      title('HARBOR', -6, 142, 501, ['#fff', '#e7ffff', '#83edff'], '#064292')
      title('CLASH', 119, 158, 452, ['#fffee2', '#ffe839', '#ff941e'], '#9c221b')
      sparkle(c, -223, -186, 28)
      sparkle(c, 212, 68, 14)
    })
  }, face)
  for (let quality = 93; quality >= 60; quality -= 2) {
    const buf = await page.screenshot({ type: 'jpeg', quality })
    if (buf.length < 180000) {
      await writeFile('cover.jpg', buf)
      console.log(quality, buf.length)
      break
    }
  }
} finally {
  await browser.close()
}
