export type C = CanvasRenderingContext2D
type Paint = string | CanvasGradient | CanvasPattern
export const TAU = Math.PI * 2

export function layer(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  return canvas.getContext('2d', { willReadFrequently: true })!
}
export function colors(g: CanvasGradient, ...values: string[]) {
  values.forEach((v, i) => g.addColorStop(i / (values.length - 1), v))
  return g
}
export const down = (c: C, y: number, y2: number, ...v: string[]) =>
  colors(c.createLinearGradient(0, y, 0, y2), ...v)
export function fill(c: C, path: string | Path2D, color: Paint, stroke?: Paint, width = 1) {
  const p = typeof path === 'string' ? new Path2D(path) : path
  c.fillStyle = color
  c.fill(p)
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(p)
  }
  return p
}
export function oval(c: C, x: number, y: number, rx: number, ry: number, color: Paint, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, TAU)
  c.fillStyle = color
  c.fill()
}
export function arc(
  c: C,
  x: number,
  y: number,
  r: number,
  width: number,
  color: Paint,
  from = 0,
  to = TAU,
) {
  c.beginPath()
  c.arc(x, y, r, from, to)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
export function glow(c: C, x: number, y: number, r: number, color: string, edge: string) {
  oval(c, x, y, r, r, colors(c.createRadialGradient(x, y, 0, x, y, r), color, edge))
}
const gleam = new Path2D('M0 -1 Q.13 -.12 .78 0 Q.11 .1 0 1 Q-.12 .12 -.78 0 Q-.13 -.12 0 -1')
export function spark(c: C, x: number, y: number, r: number, color = '#fff8af') {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  fill(c, gleam, color)
  c.restore()
}
export function label(
  c: C,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#fff7d6',
  outline = '#914321',
) {
  c.font = '1000 ' + size + 'px "Nunito", "Trebuchet MS", Arial, sans-serif'
  c.lineJoin = 'round'
  c.lineWidth = size * 0.21
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = outline
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}

export function randomizer(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// A single cached sprite per flavor. Geometry and diffuse lighting turn
// independently, keeping the sun in the upper left as stripes roll.
const sprites = new Map<string, HTMLCanvasElement>()
function sprite(id: string) {
  if (sprites.has(id)) return sprites.get(id)!
  const c = layer(160, 160)
  c.translate(80, 80)
  c.scale(2.5, 2.5)
  if (id === 'rock' || id === 'stone') {
    const stone = id === 'stone'
    const p =
      'M-27 -6 Q-24 -18 -18 -21 L-9 -25 Q-4 -27 4 -24 L21 -16 Q26 -14 27 -6 L28 3 Q28 11 19 14 L5 23 Q-3 28 -14 23 Q-23 21 -26 13 L-29 5 Q-30 1 -27 -6Z'
    fill(
      c,
      p,
      down(
        c,
        -26,
        26,
        ...(stone ? ['#d6d5e0', '#79748f', '#4b4a61'] : ['#f88366', '#e34c41', '#a23326']),
      ),
      stone ? '#44384b' : '#853424',
      2,
    )
    fill(
      c,
      'M-24 -4 Q-20 -17 -15 -18 L-5 -21 Q1 -22 4 -19 L18 -12 Q23 -10 23 -2 L19 6 L5 13 L-3 19 L-16 17 L-23 10Z',
      down(
        c,
        -22,
        17,
        ...(stone ? ['#f6f1ef', '#b4b3c0', '#858398'] : ['#ffae91', '#f56b5d', '#d54540']),
      ),
    )
    fill(
      c,
      'M-26 5 Q-24 -10 -17 -18 L-7 -22 Q-3 -24 4 -21 L20 -13 L3 -17 L-5 -17 L-17 -10 L-21 0Z',
      '#fff4e570',
    )
    fill(c, 'M6 15 L17 8 L24 3 L22 -8 L18 -11 L18 -1Z', '#6a18222b')
    oval(c, -5, 2, 2.8, 1.7, '#5e18182c', -0.6)
    oval(c, 2, -4, 1.5, 1, '#5e18182c', -0.6)
    oval(c, -12, -14, 5, 1.2, '#fff6e490', -0.5)
  } else if (id === 'egg') {
    const p = fill(
      c,
      'M0 -29 C14 -29 24 -7 24 6 C24 21 14 26 0 26 C-14 26 -24 21 -24 6 C-24 -7 -14 -29 0 -29Z',
      '#ffe6b5',
      '#b76428',
      1.1,
    )
    c.clip(p)
    for (let i = -2; i <= 2; i++) {
      c.save()
      c.translate(-2, i * 13)
      c.rotate(0.08)
      fill(
        c,
        'M-32 -5 Q-23 1 -16 -3 Q-10 -7 -5 -4 C1 1 4 0 10 -4 C16 -8 21 -4 28 -9 L32 -2 Q23 1 18 1 Q13 0 9 4 Q2 9 -5 3 Q-9 -1 -14 3 Q-23 9 -32 3Z',
        i % 2 ? '#de8b42' : '#eeaa5e',
      )
      c.restore()
    }
    oval(c, 13, 5, 3, 2.5, '#b95f2b')
    oval(c, 17, 2, 1, 1.3, '#d26a2f')
    oval(c, -9, -19, 1.5, 2, '#dd883b')
    oval(
      c,
      0,
      0,
      37,
      36,
      colors(
        c.createRadialGradient(-12, -16, 1, 0, 0, 28),
        '#fff9dfd9',
        '#fff5b948',
        '#df630510',
        '#a13e1179',
        '#5f240ac4',
      ),
    )
    oval(c, -11, -14, 4, 8, '#fffcecb5', 0.51)
    oval(c, -15, -5, 1.7, 2.2, '#fff9da')
    oval(c, 2, -25, 7, 1.7, '#fff8e379', 0.36)
  } else if (id === 'gloss' || id === 'pearl') {
    const g = c.createRadialGradient(-10, -12, 1, 0, 0, 24)
    const stops =
      id === 'pearl'
        ? ['#fff', '#fffdf2', '#f1ece0', '#d4c7c6', '#8a7881']
        : ['#fff9c6ae', '#fff4a516', '#ffb62e00', '#b83f061f', '#752910a8']
    oval(c, 0, 0, 24, 24, colors(g, ...stops))
    oval(c, -8, -13, 9, 4.8, '#ffffffe0', -0.4)
    oval(c, -16, -6, 2, 2, '#fffde6')
    arc(c, 0, 0, 21, 1.4, '#fff1b869', 0.23, 1.8)
  } else {
    oval(c, 0, 0, 24, 24, id === 'medium' ? '#00a5aa' : id === 'rose' ? '#fa5738' : '#f6860c')
    c.clip()
    for (let i = -1; i <= 1; i++) {
      c.save()
      c.translate(0, i * 17)
      fill(
        c,
        'M-30 -7 Q0 5 30 -9 L30 0 Q0 14 -30 1Z',
        id === 'medium' ? '#7bffcd' : id === 'rose' ? '#ffaf56' : '#ffd345',
      )
      c.restore()
    }
  }
  sprites.set(id, c.canvas)
  return c.canvas
}

export function gem(c: C, kind: string, x: number, y: number, r: number, angle = 0) {
  const size = (r * 32) / 24
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.drawImage(sprite(kind), -size, -size, size * 2, size * 2)
  if (kind === 'amber' || kind === 'rose' || kind === 'medium') {
    c.rotate(-angle)
    c.drawImage(sprite('gloss'), -size, -size, size * 2, size * 2)
  }
  c.restore()
}
