export type C = CanvasRenderingContext2D
export type Paint = string | CanvasGradient
export type XY = { x: number; y: number }
export const TAU = Math.PI * 2
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (x: number, y: number, t: number) => x + (y - x) * t
export const brown = '#60301d'
export function grad(c: C, x: number, y: number, x1: number, y1: number, ...stops: string[]) {
  const g = c.createLinearGradient(x, y, x1, y1)
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col))
  return g
}
export function v(c: C, y: number, y1: number, ...stops: string[]) {
  return grad(c, 0, y, 0, y1, ...stops)
}
export function paint(c: C, d: Path2D, fill?: Paint, stroke?: Paint, width = 2) {
  if (fill) {
    c.fillStyle = fill
    c.fill(d)
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke(d)
  }
}
export function path(c: C, d: string, fill?: Paint, stroke?: Paint, width = 2) {
  paint(c, new Path2D(d), fill, stroke, width)
}
export function oval(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  fill?: Paint,
  stroke?: Paint,
  width = 2,
) {
  const d = new Path2D()
  d.ellipse(x, y, w, h, 0, 0, TAU)
  paint(c, d, fill, stroke, width)
}
export function box(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Paint,
  stroke?: Paint,
  width = 2,
) {
  const d = new Path2D()
  d.roundRect(x, y, w, h, r)
  paint(c, d, fill, stroke, width)
}
export function glow(c: C, x: number, y: number, r: number, col = '#ffed7c', alpha = 1) {
  const gr = c.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, col)
  gr.addColorStop(1, col + '00')
  c.save()
  c.globalAlpha *= alpha
  c.fillStyle = gr
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.restore()
}
export function text(
  c: C,
  str: string,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  edge = brown,
  lw = size * 0.15,
  maxWidth = 1000,
) {
  c.font = size + 'px Lilita, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = edge
  c.fillStyle = color
  c.lineWidth = lw
  c.strokeText(str, x, y + size * 0.045, maxWidth)
  c.fillText(str, x, y + size * 0.045, maxWidth)
}
export function at(c: C, x: number, y: number, s: number, a = 0) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  if (a) c.rotate(a)
}
export function sparkle(c: C, x: number, y: number, s: number, col = '#fff') {
  at(c, x, y, s)
  path(c, 'M0 -1 Q.08 -.09 .8 0 Q.12 .1 0 1 Q-.09 .1 -.8 0 Q-.1 -.08 0 -1', col)
  c.restore()
}

// Keep the board, mask and cached art on the same CPU raster path.
// With a software GPU, moving a sprite between GPU and CPU backing
// stores for every draw can stall the entire first volley.
export function surface(canvas: HTMLCanvasElement, alpha = true): C {
  return canvas.getContext('2d', { alpha, willReadFrequently: true })!
}

// Sprites are rasterised once from vector paths at the current display density.
export function sprite(w: number, h: number, ratio: number, paintSprite: (c: C) => void) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w * ratio)
  el.height = Math.ceil(h * ratio)
  const ctx = surface(el)
  ctx.scale(el.width / w, el.height / h)
  ctx.lineJoin = ctx.lineCap = 'round'
  paintSprite(ctx)
  return el
}

export function fish(c: C, whale = false) {
  const ink = '#0a286f'
  path(
    c,
    'M-5 -5 Q-21 -3 -19 10 L-5 5 M5 -5 Q21 -3 19 10 L5 5 M-1 12 Q-12 16 -11 24 L0 21 L11 24 Q10 16 1 12',
    v(c, -4, 23, '#6eeeff', '#236bed', '#1e3cb1'),
    ink,
    1.6,
  )
  path(
    c,
    'M0 -24 C-13 -23 -18 -4 0 19 C18 -4 13 -23 0 -24Z',
    grad(c, -11, -4, 10, 2, '#e6fcff', '#6cdbff', '#3e95ff', '#2747cd'),
    ink,
    1.9,
  )
  path(c, 'M-2 -22 Q-12 -12 -3 8 Q-7 -10 -2 -22', '#e5feff')
  path(c, 'M-9 -8 Q-2 -4 8 -7 M-1 -5 Q2 0 0 13 M-8 -3 Q-5 0 -2 -1 M4 -3 Q7 0 9 -3', undefined, '#124299', 1)
  oval(c, -4, -14, 2.7, 3, '#fff', ink, 1)
  oval(c, -3.8, -14, 1.55, 1.9, ink)
  oval(c, -4.3, -15, 0.7, 0.7, '#fff')
  if (whale) {
    path(c, 'M-9 -22 L-13 -31 L-5 -28 L0 -36 L5 -28 L13 -31 L9 -22 Z', '#ffcf2c', '#8e4614', 1.3)
    path(c, 'M-6 -24 L6 -24', undefined, '#fff69c', 1.5)
    path(c, 'M-5 -3L0 2L5 -3M-3 4L0 7L3 4', undefined, '#ffc523', 2)
  }
}
export function bird(c: C) {
  const red = '#841e36'
  path(
    c,
    'M-2 7 L-26 -12 L-20 8 L-9 12 L0 10 L15 14 L25 -13 L4 0 L8 -18 L0 -12 L-8 -18 Z',
    v(c, -18, 14, '#ff9891', '#ff3732', '#c61430'),
    red,
    1.8,
  )
  path(c, 'M-25 -10 L-6 5 L-19 7 Z M24 -10 L7 4 L14 11Z M-7 -16L0 -4L6 -16L0 -12Z', '#ff7662', red, 0.8)
  path(c, 'M-12 7 L0 -6 L12 8 L0 18 Z', grad(c, -6, -4, 7, 12, '#ffded2', '#ff4c40', '#d61535'), red, 1.4)
  path(c, 'M0 -5 L0 16 L-11 7Z', '#ff8571')
  path(c, 'M-10 7 L-3 11 M0 -5 L0 4 M-22 -8 L-16 -3', undefined, '#ffd8b5', 1.1)
}
export function tower(c: C, boss: boolean) {
  const edge = '#653833'
  oval(c, 0, -1, 81, 14, '#51253744')
  if (boss) {
    path(
      c,
      'M-122 -53 L-103 0 Q0 27 103 0 L122 -53 Q0 -22 -122 -53',
      v(c, -50, 10, '#e7a040', '#8e3e22', '#411c2b'),
      edge,
      4,
    )
    path(c, 'M-122 -51 Q0 -23 122 -51 M-116 -31 Q0 -4 116 -31', undefined, '#ffcc48', 6)
    for (const x of [-91, -67, 67, 91]) oval(c, x, -24, 9, 9, '#22203f', '#ffe58f', 3)
  }
  path(
    c,
    'M-47 -145 L47 -145 L64 -10 L19 4 L-59 -5 Z',
    grad(c, -50, -30, 56, -72, '#bd8562', '#ffc98a', '#ffe4ac', '#edbb81'),
    edge,
    3,
  )
  path(c, 'M16 -131 L19 4 L64 -10 L47 -145 Z', '#b47757', edge, 2)
  path(c, 'M-46 -124 L48 -123 L49 -108 L17 -101 L-48 -109 Z', '#64393459')
  for (const [x, y] of [
    [-29, -52],
    [-6, -105],
    [29, -48],
    [-45, -95],
    [2, -41],
    [28, -69],
    [-27, -113],
  ]) {
    box(c, x, y, 12, 7, 1, '#90483244')
    box(c, x, y + 7, 11, 1, 0, '#fff0c677')
  }
  for (const [x, y, k] of [
    [-12, -6, 1],
    [-10, -77, 0.78],
    [34, -79, 0.61],
  ]) {
    at(c, x, y, k)
    path(c, 'M-18 0 L-17 -27 C-17 -52 17 -52 17 -27 L18 0 Z', '#fff0c4', edge, 3)
    path(
      c,
      'M-13 0 L-12 -25 C-12 -44 12 -44 12 -25 L13 0 Z',
      v(c, -34, 0, '#442334', '#82452e', k === 1 ? '#ca773b' : '#5a352e'),
      edge,
      2,
    )
    if (k === 1) {
      path(c, 'M-5 -34 L-5 0 M5 -34 L5 0', undefined, '#804832', 1.5)
      oval(c, 6, -14, 3, 3, '#ffda6a', edge, 1)
    }
    c.restore()
  }
  for (const [y, w, h] of [
    [-66, 54, 8],
    [-10, 61, 14],
    [-125, 51, 10],
  ]) {
    path(
      c,
      `M${-w} ${y - h} L16 ${y - h + 6} L${w} ${y - h - 6} l2 ${h} L18 ${y + 6} L${-w - 2} ${y} Z`,
      v(c, y - h - 6, y + 6, '#e7d6c0', '#947a70', '#6f595c'),
      edge,
      2,
    )
    for (let i = -w + 13; i < w - 6; i += 20) box(c, i, y - h + (i < 18 ? 4 : 1), 2, h, 1, '#493b4866')
  }
  path(c, 'M-63 -162 L0 -174 L63 -162 L63 -136 L12 -120 L-63 -132 Z', '#a32025', edge, 3)
  for (const x of [-49, -22, 5, 32]) box(c, x, -175, 19, 19, 2, '#f95438', edge, 2)
  path(
    c,
    'M-65 -165 L-46 -162 L-46 -150 L-34 -149 L-34 -161 L-14 -158 L-14 -146 L-2 -144 L-2 -157 L16 -154 L16 -120 L-64 -132 Z',
    v(c, -166, -119, '#ff9971', '#fa4c30', '#e02a2f'),
    edge,
    2.5,
  )
  path(
    c,
    'M16 -154 L28 -158 L28 -146 L37 -149 L37 -161 L49 -164 L49 -153 L56 -155 L56 -166 L65 -169 L65 -134 L16 -120 Z',
    v(c, -165, -120, '#fb5240', '#b32335'),
    edge,
    2.5,
  )
  path(
    c,
    'M-61 -161 L-49 -159 M-30 -157 L-18 -155 M1 -153 L12 -151 M-62 -135 L12 -124 L61 -137',
    undefined,
    '#ffaf7a',
    3,
  )
  for (const x of [-59, -28, 1, 33]) path(c, `M${x} -169 l12 -4 l16 3 l-12 4 Z`, '#ff966b', edge, 1.4)
}
export function flag(c: C, t: number, captured = false) {
  box(c, -3, -246, 6, 84, 2, '#cd8042', '#6c3921', 2)
  oval(c, 0, -245, 5, 5, '#ffd062', '#764420', 2)
  c.transform(1, Math.sin(t * 4) * 0.08, 0, 1, 0, 0)
  path(
    c,
    'M2 -239 C27 -244 34 -228 64 -223 C33 -222 33 -202 2 -205 Q10 -223 2 -239',
    captured
      ? v(c, -239, -203, '#67e2ff', '#2085e6', '#1a379c')
      : v(c, -239, -203, '#ff8371', '#ff352b', '#c81930'),
    captured ? '#0f2874' : '#922237',
    2,
  )
  path(
    c,
    captured
      ? 'M11 -222 L27 -230 L37 -225 L46 -229 L46 -216 L37 -220 L26 -214Z'
      : 'M11 -233 L24 -225 L38 -231 L34 -223 L42 -222 L30 -217 L16 -211 L22 -219 Z',
    '#ffffec',
  )
}
export function peg(c: C, color: 'red' | 'blue' | 'iron' | 'wood', base = false) {
  const isMetal = color === 'iron',
    blue = color === 'blue'
  const edge = blue ? '#0a397b' : isMetal ? '#2a394c' : '#69341c'
  const body = blue
    ? ['#236ce0', '#9ce8ff', '#318cf6', '#123ab3']
    : isMetal
      ? ['#57718c', '#ccdae3', '#8aa4b7', '#3c4960']
      : ['#a85b2d', '#f3b86c', '#c77b39', '#8c4927']
  const top = blue ? '#65cfff' : isMetal ? '#bbc8d4' : '#f9bf78'
  oval(c, -16, 10, 48, 16, '#54220b55')
  oval(c, 0, 6, 36, 17, grad(c, -36, 0, 36, 0, ...body), edge, 3)
  box(c, -30, -54, 60, 60, 12, grad(c, -31, 0, 31, 0, ...body), edge, 3)
  const rope =
    color === 'red'
      ? ['#ac2028', '#ff7964', '#e63034', '#9a1a29']
      : ['#13408e', '#59ceff', '#1779e6', '#0a3799']
  if (!isMetal)
    for (let i = 0; i < 3; i++) {
      at(c, 0, -20 - i * 10, 1, i === 1 ? 0.08 : -0.06)
      path(
        c,
        'M-31 -7 Q-3 6 31 -7 Q40 -2 31 5 Q0 20 -31 5 Q-39 0 -31 -7',
        grad(c, -30, 0, 30, 0, ...rope),
        color === 'red' ? '#7e2529' : '#0f3977',
        2,
      )
      for (let j = -27; j < 34; j += 9) path(c, `M${j} ${-j * j * 0.007} l-6 9`, undefined, '#230b2a55', 2)
      c.restore()
    }
  box(c, -36, -67, 72, 17, 6, grad(c, -37, 0, 37, 0, ...body), edge, 2.5)
  oval(c, 0, -65, 36, 20, top, edge, 3)
  oval(c, 0, -65, 31, 16, undefined, '#fff3b577', 2.5)
  if (isMetal) {
    path(c, 'M-14 -66 H14 M0 -76 V-55 M-17 -63 Q0 -46 17 -63', undefined, edge, 4)
    oval(c, 0, -74, 4, 3, top, edge, 2)
  } else if (blue && !base) {
    path(c, 'M-16 -65 L-4 -75 L7 -68 L17 -74 L17 -57 L7 -62 L-4 -56 Z', '#fff')
    oval(c, -6, -66, 2, 2, edge)
  } else {
    oval(c, 0, -65, 24, 12, undefined, edge + '55', 1.6)
    oval(c, 0, -65, 13, 6, undefined, edge + '66', 1.6)
  }
}
export function hand(c: C) {
  path(
    c,
    'M1 4 Q-7 -11 5 -15 Q13 -19 20 -8 L46 21 Q46 9 61 12 Q70 4 80 12 Q94 9 101 20 C116 39 126 57 115 78 L79 98 Q61 98 44 84 Q29 73 10 69 Q-3 62 4 54 Q12 45 35 53 Z',
    v(c, -8, 91, '#fff', '#fff', '#d5eaff', '#90b7e0'),
    '#213e69',
    4,
  )
  path(c, 'M45 19L57 33M61 13L72 25M82 14L89 20', undefined, '#435b88', 3)
  at(c, 101, 88, 1, -0.55)
  box(c, -35, -14, 70, 29, 14, v(c, -14, 15, '#fff', '#d2eaff', '#7695c9'), '#304574', 4)
  oval(c, 0, 6, 25, 6, '#7798bf')
  c.restore()
}
