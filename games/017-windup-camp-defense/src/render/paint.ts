export type C = CanvasRenderingContext2D
export type Fill = string | CanvasGradient
export const ink = '#512a1b',
  cream = '#fff5d6'
export const TAU = Math.PI * 2
export function at(c: C, x: number, y: number, f: () => void, scale = 1, r = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(r)
  c.scale(scale, scale)
  f()
  c.restore()
}
export function grad(c: C, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
export function draw(c: C, fill: Fill, stroke = ink, line = 2) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (line && stroke) {
    c.lineWidth = line
    c.strokeStyle = stroke
    c.stroke()
  }
}
export function box(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Fill,
  stroke = ink,
  line = 2,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  draw(c, fill, stroke, line)
}
export function oval(c: C, x: number, y: number, rx: number, ry: number, fill: Fill, stroke = ink, line = 2) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  draw(c, fill, stroke, line)
}
export function path(c: C, points: number[], fill: Fill = '', stroke = ink, line = 2, close = false) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  if (close) c.closePath()
  draw(c, fill, stroke, line)
}
export function label(
  c: C,
  str: string,
  x: number,
  y: number,
  size: number,
  color = cream,
  outline = ink,
  border = 4,
  maxWidth = 1000,
  detail = false,
) {
  c.font = detail ? '900 ' + size + 'px Nunito,sans-serif' : size + 'px "Lilita One",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (border) {
    c.strokeStyle = outline
    c.lineWidth = border
    c.strokeText(str, x, y + 1, maxWidth)
  }
  c.fillStyle = color
  c.fillText(str, x, y, maxWidth)
}
export function stud(c: C, x: number, y: number, r = 5) {
  oval(c, x, y + 1, r, r, '#773913', '#653716', 1)
  oval(c, x, y, r, r, grad(c, y - r, y + r, '#fff1a6', '#df9436', '#995326'), '#80461d', 1.4)
  oval(c, x - r * 0.28, y - r * 0.34, r * 0.25, r * 0.23, '#fffad2', '')
}
let cog: HTMLCanvasElement | undefined
export function gear(c: C, x: number, y: number, r: number, angle = 0) {
  if (!cog) {
    cog = document.createElement('canvas')
    cog.width = cog.height = 144
    const g = cog.getContext('2d', { willReadFrequently: true })!
    g.translate(72, 72)
    g.scale(2.25, 2.25)
    g.lineJoin = 'round'
    const pts: number[] = []
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40,
        rr = i % 4 < 2 ? 30 : 23.4
      pts.push(rr * Math.cos(a), rr * Math.sin(a))
    }
    path(g, pts, grad(g, -25, 30, '#fffaa0', '#ffde36', '#f49615'), '#844219', 2.7, true)
    oval(g, 0, 0, 15, 15, '#efa72f', '#fff490', 3)
    oval(g, 0, 0, 10, 10, '#fff88d', '#8f4417', 2)
  }
  const d = (r * 32) / 30
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.drawImage(cog, -d, -d, d * 2, d * 2)
  c.restore()
}
export function coin(c: C, x: number, y: number, r: number) {
  at(
    c,
    x,
    y,
    () => {
      oval(c, 0, 2, 19, 19, '#c97219', '#693511', 2.5)
      oval(c, -1, -1, 18, 18, grad(c, -21, 17, '#fff59d', '#ffec47', '#ed9412'), '#783b14', 1.4)
      oval(c, -1, -1, 13, 13, grad(c, -14, 14, '#ffc42f', '#ffea47', '#ffb512'), '#b16916', 1.5)
      path(c, [-12, -10, -6, -15, 0, -16], '', '#fffcae', 3.3)
      path(c, [-7, 5, 4, -7], '', '#fffda4', 3)
    },
    r / 20,
  )
}
export function wooden(c: C, x: number, y: number, w: number, h: number, r: number, light = false) {
  box(c, x, y + 5, w, h, r, '#69341c', '#42200f', 3)
  box(c, x, y + 1, w, h, r, grad(c, y, y + h, '#ffdb86', '#b7733d', '#8d4424'), ink, 2.6)
  box(
    c,
    x + 5,
    y + 5,
    w - 10,
    h - 10,
    r - 4,
    grad(c, y + 5, y + h, ...(light ? ['#fff7d4', '#f6d292', '#ecb86d'] : ['#e8b470', '#b8743c', '#995329'])),
    '#8a4d25',
    2,
  )
  box(c, x + 7, y + 7, w - 14, h - 14, r - 6, '', '#fff3b975', 2)
}
export function roundButton(c: C, x: number, y: number, r: number) {
  at(
    c,
    x,
    y,
    () => {
      oval(c, 0, 4, 32, 32, '#713619', ink, 3)
      oval(c, 0, 0, 32, 32, grad(c, -32, 32, '#f9c174', '#bf6b32', '#864322'), ink, 2.5)
      oval(c, 0, 0, 26, 26, grad(c, -26, 26, '#fff9d7', '#ffdda0', '#e29a59'), '#884625', 2.5)
      oval(c, 0, 0, 23, 23, '', '#fff4bf99', 2)
    },
    r / 32,
  )
}
export function arrow(c: C, x: number, y: number, r: number, a: number, col = cream, stroke = ink) {
  at(
    c,
    x,
    y,
    () => path(c, [-14, -5, 1, -5, 1, -12, 15, 0, 1, 12, 1, 5, -14, 5], col, stroke, 2.5, true),
    r / 15,
    a,
  )
}
export function star(c: C, x: number, y: number, r: number, color: string) {
  at(
    c,
    x,
    y,
    () =>
      path(
        c,
        [0, -1, 0.24, -0.23, 0.86, 0, 0.24, 0.23, 0, 1, -0.24, 0.23, -0.86, 0, -0.24, -0.23],
        color,
        '',
      ),
    r,
  )
}
export function heart(c: C, x: number, y: number, full: boolean) {
  at(
    c,
    x,
    y,
    () => {
      c.beginPath()
      c.moveTo(0, 16)
      c.bezierCurveTo(-36, -2, -13, -27, 0, -12)
      c.bezierCurveTo(13, -27, 36, -2, 0, 16)
      draw(c, full ? grad(c, -16, 15, '#ff9b88', '#ff464f', '#bf102f') : '#875237', '#6d1b18', 2.6)
      if (full) {
        path(c, [-13, -5, -11, -9, -8, -10], '', '#fff3d6', 3.3)
        path(c, [2, 11, 10, 4], '', '#ff8580', 1.8)
      }
    },
    1.02,
  )
}
