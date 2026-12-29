import { type Ctx, paint, surface } from './fieldPaint'
import { woodland } from './fieldWoodland'
import { camp, fire } from './fieldCamp'

export { slime } from './fieldSlime'
export { turret } from './fieldTurret'
export { trail } from './fieldWoodland'

let cache: { theme: number; image: HTMLCanvasElement } | undefined

function scenery(theme: number) {
  const c = surface(756, 640)
  woodland(c, theme)
  const { oval, glow, grad } = paint(c)
  // Atmospheric wash stays underneath the blue canvas and the moving toys.
  if (theme > 0) {
    c.fillStyle = ['', '#075d591c', '#fc672f32', '#0d155254'][theme]
    c.fillRect(0, 0, 756, 640)
  }
  if (theme === 2) oval(169, 63, 634, 610, glow(169, 63, 570, '#fff4955a', '#ffd75427', '#ffae2500'))
  if (theme === 3) oval(180, 332, 246, 225, glow(180, 332, 222, '#ffaa2972', '#f07e191d', '#ed710900'))
  camp(c)
  if (theme === 3) {
    c.fillStyle = grad(0, 140, 0, 417, '#1322677a', '#39247b21')
    c.fillRect(0, 0, 756, 640)
  }
  c.fillStyle = glow(374, 318, 475, '#382b2900', '#382b2900', '#17232b30')
  c.fillRect(0, 0, 756, 640)
  // A small deterministic grain tile breaks up the flat gradients.
  const tile = surface(96, 96, 1)
  const im = tile.createImageData(96, 96)
  let n = 57
  for (let k = 0; k < im.data.length; k += 4) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    im.data[k] = im.data[k + 1] = im.data[k + 2] = n > 2147483648 ? 255 : 0
    im.data[k + 3] = (n >> 16) & 9
  }
  tile.putImageData(im, 0, 0)
  c.fillStyle = c.createPattern(tile.canvas, 'repeat')!
  c.fillRect(0, 0, 756, 640)
  return c.canvas
}

export function field(c: Ctx, theme: number, t: number): void {
  c.save()
  theme = theme >= 0 && theme < 4 ? theme | 0 : 0
  if (cache?.theme !== theme) cache = { theme, image: scenery(theme) }
  c.drawImage(cache.image, 0, 0, 756, 640)
  fire(c, t, theme)
  c.restore()
}
