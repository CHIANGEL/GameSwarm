import { HZ, type GameSimulation } from '../core/simulation'
import { at, bird, box, fish, glow, oval, path, sparkle, surface, text, v } from './art'

// A single local render serves as both the result preview and the full-size
// keepsake. No portal identity, URL, network service or share permission.
export function drawTrophy(canvas: HTMLCanvasElement, g: GameSimulation) {
  const c = surface(canvas, false)
  c.setTransform(1.5, 0, 0, 1.5, 0, 0)
  c.lineCap = c.lineJoin = 'round'
  const ink = '#062264'
  const clean = g.hull === g.maxHull
  const title =
    g.crownWindow && g.whales === 2
      ? g.rescued
        ? 'TRIPLE GUST'
        : 'TWIN WHALES'
      : g.badge === 'BOSS'
        ? 'BOSS BREAKER'
        : clean
          ? 'UNTOUCHED'
          : g.bestCombo >= 30
            ? 'COMBO KING'
            : g.whales
              ? 'WHALE RIDER'
              : 'KITE CAPTAIN'
  c.fillStyle = v(c, 0, 360, '#0c54ca', '#12c3ff', '#0368c9')
  c.fillRect(0, 0, 720, 360)
  at(c, 169, 181, 1, 0.23)
  for (let i = 0; i < 18; i++) {
    path(c, 'M0 0 L-32 -440 L34 -440Z', '#cdfefe40')
    c.rotate(Math.PI / 9)
  }
  c.restore()
  glow(c, 148, 169, 177, '#ecffff')
  path(c, 'M0 278 Q59 227 108 260T237 256T379 261T547 263T720 254 V360 H0Z', '#50efff', '#d6ffff', 8)
  path(c, 'M0 299 Q77 246 151 286T302 290T468 284T650 275L720 254V360H0Z', '#016cd6')
  at(c, 171, 160, 1, -0.18)
  path(
    c,
    'M-134 7L-76 -23L-117 -86L-42 -48L-37 -117L22 -62L92 -96L74 -24L134 -12L93 25L136 83L42 60L18 116L-28 69L-110 91L-87 41Z',
    '#ffdc32',
    '#e8550a',
    7,
  )
  c.scale(0.77, 0.77)
  oval(c, 0, 0, 108, 96, '#fffde3')
  c.restore()
  at(c, 153, 169, 4.04, 0.9)
  fish(c, true)
  c.restore()
  for (const [x, y, angle] of [
    [45, 77, -0.4],
    [293, 190, 0.46],
    [251, 251, -0.2],
  ]) {
    at(c, x, y, 1.28, angle)
    bird(c)
    c.restore()
  }
  for (const [x, y] of [
    [249, 37],
    [62, 220],
    [681, 66],
    [312, 75],
    [650, 215],
    [102, 109],
  ])
    sparkle(c, x, y, 18)
  box(c, 16, 12, 197, 44, 21, ink, '#ffec81', 4)
  text(c, 'STAGE ' + g.level, 114, 34, 33, '#fff', '#06256e', 4)
  text(c, 'KITE HARBOR CLASH', 498, 38, 33, '#ffeb63', ink, 8)
  text(c, title, 498, 101, 54, '#fff', ink, 12, 378)
  text(c, g.elapsedSec.toFixed(2) + 's', 498, 184, 97, '#ffec36', '#a5350a', 13, 348)
  const swap = g.swapTicks < 0 ? '' : (g.swapTicks / HZ).toFixed(2) + 's SWAP'
  const detail = [swap, g.moves + ' MOVES', g.bestCombo + ' COMBO'].filter(Boolean).join('  •  ')
  text(c, detail, 498, 252, 32, '#fff', ink, 7, 399)
  box(c, 16, 292, 688, 54, 25, ink, '#98f5ff', 4)
  text(c, 'Beat my time!', 177, 318, 37, '#ffe13a', ink, 3)
  text(c, g.score + ' PTS   •   ' + g.hull + '/' + g.maxHull + ' HP', 502, 318, 30, '#fff', ink, 4, 369)
  canvas.setAttribute(
    'aria-label',
    title +
      ', stage ' +
      g.level +
      ', ' +
      g.elapsedSec.toFixed(2) +
      ' seconds, ' +
      g.moves +
      ' moves, ' +
      g.bestCombo +
      ' combo' +
      (swap ? ', ' + swap : ''),
  )
}
