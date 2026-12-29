export type Ctx = CanvasRenderingContext2D
type Paint = string | CanvasGradient
export const cream = '#fff9df',
  brown = '#864516',
  navy = '#14225c',
  gold = '#ffcc43'
export const font = 'Lilita One'
export const tau = Math.PI * 2

function blend(g: CanvasGradient, colors: string[]) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
export function grad(c: Ctx, y: number, h: number, ...colors: string[]) {
  return blend(c.createLinearGradient(0, y, 0, y + h), colors)
}
export function across(c: Ctx, x: number, w: number, ...colors: string[]) {
  return blend(c.createLinearGradient(x, 0, x + w, 0), colors)
}
export function halo(c: Ctx, x: number, y: number, r: number, ...colors: string[]) {
  return blend(c.createRadialGradient(x, y, 0, x, y, r), colors)
}
export function shadow(c: Ctx, color = 'transparent', blur = 0, dy = 0) {
  c.shadowColor = color
  c.shadowBlur = blur
  c.shadowOffsetY = dy
}
function paint(c: Ctx, fill: Paint | null, line?: Paint, width = 1) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (line) {
    c.lineWidth = width
    c.strokeStyle = line
    c.stroke()
  }
}
export function rect(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Paint | null,
  line?: Paint,
  width?: number,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  paint(c, fill, line, width)
}
export function disc(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  fill: Paint | null,
  line?: Paint,
  width?: number,
) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  paint(c, fill, line, width)
}
export function path(c: Ctx, shape: string, fill: Paint | null, line?: Paint, width = 1) {
  const p = new Path2D(shape)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.lineWidth = width
    c.strokeStyle = line
    c.stroke(p)
  }
}
export function label(
  c: Ctx,
  text: string | number,
  x: number,
  y: number,
  size: number,
  fill: Paint = cream,
  edge: Paint = navy,
  stroke = 6,
  width = 750,
) {
  c.font = size + 'px "' + font + '", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = edge
    c.strokeText(String(text), x, y, width)
  }
  c.fillStyle = fill
  c.fillText(String(text), x, y, width)
}
// Keep the sprite cache and the destination on the same raster path. With
// SwiftShader, emulating hundreds of 2D gradients and clips via GPU commands
// can stall the first frame for seconds. Chromium uses a CPU canvas for this hint.
export function rasterContext(canvas: HTMLCanvasElement, alpha = true) {
  return canvas.getContext('2d', { alpha, willReadFrequently: true })!
}

export function sprite(w: number, h: number, scale: number, draw: (c: Ctx) => void) {
  const img = document.createElement('canvas')
  img.width = Math.ceil(w * scale)
  img.height = Math.ceil(h * scale)
  const c = rasterContext(img)
  c.scale(img.width / w, img.height / h)
  c.lineCap = c.lineJoin = 'round'
  draw(c)
  return img
}
export function metal(c: Ctx, y: number, h: number) {
  return grad(c, y, h, '#fffdea', '#ffe38b', '#e39929', '#f8c255', '#aa5c22', '#ffe696', '#b9651b')
}
export function gem(c: Ctx, x: number, y: number, r: number) {
  disc(c, x, y + 1, r + 1, '#9d4f0d', '#ffea8e', 1.5)
  disc(c, x, y, r, halo(c, x - r * 0.35, y - r * 0.45, r * 1.6, '#fffbd5', '#ffd343', '#ff8c08', '#bf4e0e'))
  disc(c, x - r * 0.34, y - r * 0.45, r * 0.25, '#fffce5')
  disc(c, x + r * 0.54, y + r * 0.47, r * 0.105, '#ffdd7d')
}
export function note(c: Ctx, x: number, y: number, size: number, color: string, pair = false) {
  c.save()
  c.translate(x, y)
  c.scale(size / 50, size / 50)
  c.rotate(-0.12)
  const g = grad(c, -25, 55, 'white', color, color, 'white')
  path(
    c,
    pair ? 'M-16 18V-18L18 -24V12M-16 -14L18 -20' : 'M0 18V-23Q3 -12 14 -10Q25 -6 14 6Q15 -2 0 -8',
    null,
    g,
    5,
  )
  for (const px of pair ? [-16, 18] : [0]) {
    c.beginPath()
    c.ellipse(px - 7, px === 18 ? 13 : 19, 10, 7, -0.32, 0, tau)
    c.fillStyle = g
    c.fill()
  }
  c.restore()
}
export function glint(c: Ctx, x: number, y: number, r: number, color = cream) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  path(c, 'M0 -1Q.08 -.08 .74 0Q.08 .08 0 1Q-.08 .08 -.74 0Q-.08 -.08 0 -1', color)
  c.restore()
}
export function record(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 100, r / 100)
  const g = c.createConicGradient(0.15, 0, 0)
  for (let i = 0; i < 2; i++)
    ['#090d34', '#545883', '#151947', '#14153e', '#292856', '#080d32'].forEach((col, j) =>
      g.addColorStop(i * 0.5 + j * 0.1, col),
    )
  disc(c, 0, 0, 100, g, metal(c, -100, 200), 5)
  for (let i = 43; i < 100; i += 4) disc(c, 0, 0, i, null, '#b1c0ff3d', 1.2)
  disc(c, 0, 0, 38, grad(c, -38, 76, '#ff997f', '#ff337e', '#b01b73'), cream, 3)
  disc(c, 0, 0, 8, navy, gold, 4)
  c.restore()
}
