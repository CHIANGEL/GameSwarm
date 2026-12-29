export type Ctx = CanvasRenderingContext2D
export type Paint = string | CanvasGradient
export const tau = Math.PI * 2
export const ink = '#412631'
export const brass = ['#fff7a4', '#ffdc56', '#df8927', '#ad591e', '#ffcc51']
export const steel = ['#f9f4df', '#bfbfc6', '#6e6a79', '#423944', '#aea4a0']

export function surface(w: number, h: number, scale = 2) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.scale(scale, scale)
  return ctx
}

export function paint(c: Ctx) {
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function apply(p: Path2D, fill?: Paint, stroke?: Paint, w = 1.5) {
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.lineWidth = w
      c.strokeStyle = stroke
      c.stroke(p)
    }
  }
  function path(d: string, fill?: Paint, stroke?: Paint, w?: number) {
    apply(new Path2D(d), fill, stroke, w)
  }
  function line(d: string, color: Paint, w = 1.5) {
    path(d, '', color, w)
  }
  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    fill: Paint,
    stroke?: Paint,
    w?: number,
    tilt = 0,
  ) {
    const p = new Path2D()
    p.ellipse(x, y, rx, ry, tilt, 0, tau)
    apply(p, fill, stroke, w)
  }
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: Paint,
    stroke?: Paint,
    weight?: number,
  ) {
    const p = new Path2D()
    p.roundRect(x, y, w, h, r)
    apply(p, fill, stroke, weight)
  }
  function stops(g: CanvasGradient, colors: string[]) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function grad(x: number, y: number, u: number, v: number, ...colors: string[]) {
    return stops(c.createLinearGradient(x, y, u, v), colors)
  }
  function glow(x: number, y: number, r: number, ...colors: string[]) {
    return stops(c.createRadialGradient(x, y, 0, x, y, r), colors)
  }
  function shadow(x: number, y: number, w: number, h: number) {
    oval(x + w * 0.07, y + 1, w * 1.12, h * 1.2, '#3b2a4624')
    oval(x, y, w, h, '#3923323c')
    oval(x, y, w * 0.77, h * 0.74, '#331a343e')
  }
  return { apply, path, line, oval, box, grad, glow, shadow }
}

// Twin-lobed brass clock key. The holes are cut through both faces.
export function key(c: Ctx, x: number, y: number, size: number, tilt: number, turn = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  c.scale(size, size)
  const { box, grad, line, oval } = paint(c)
  box(-3.7, -19, 7.4, 20, 3, grad(-4, 0, 4, 0, '#ab601b', '#fff082', '#cc771e'), ink, 1.6)
  c.translate(0, -20)
  c.scale(turn, 1)
  const face = new Path2D(
    'M0 -6C6 -6 6 -11 13 -11C27 -11 27 10 13 10Q7 10 3 7L-3 7Q-8 10 -13 10C-27 10 -27 -11 -13 -11C-6 -11 -6 -6 0 -6Z',
  )
  for (const i of [-1, 1]) {
    face.moveTo(i * 13 + 4, -0.5)
    face.ellipse(i * 13, -0.5, 4, 5, 0, 0, tau)
  }
  c.lineWidth = 1.65
  c.strokeStyle = '#522718'
  function layer(y: number, fill: Paint) {
    c.translate(0, y)
    c.fillStyle = fill
    c.fill(face, 'evenodd')
    c.stroke(face)
  }
  layer(2.2, grad(-24, 0, 24, 0, ...brass))
  layer(-2.2, grad(-3, -10, 2, 10, '#fff282', '#ffc940', '#e78a25', '#ffd866'))
  line('M-21 -2Q-19 -12 -10 -9L-4 -6M3 -5Q16 -15 20 -5', '#fffac1', 1.5)
  oval(-17, -7, 2, 1.1, '#fffde5')
  box(-3.5, 2, 7, 13, 2, grad(-4, 0, 4, 0, '#b36d22', '#fff078', '#e28a20'), '#894317', 1)
  c.restore()
}
