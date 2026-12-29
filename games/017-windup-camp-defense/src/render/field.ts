import { type Ctx, paint, surface } from './fieldPaint'
import { drift, mote } from './fieldSeason'
import { woodland } from './fieldWoodland'
import { camp, fire } from './fieldCamp'

export { slime } from './fieldSlime'
export { turret } from './fieldTurret'
export { trail } from './fieldWoodland'

let cache: { theme: number; image: HTMLCanvasElement; sprite: HTMLCanvasElement } | undefined
let ground: HTMLCanvasElement | undefined

function scenery(theme: number) {
  const c = surface(756, 640)
  woodland(c, theme)
  const { oval, glow, grad } = paint(c)
  // Atmospheric wash stays underneath the blue canvas and the moving toys.
  if (theme > 0) {
    c.fillStyle = ['', '#075d591c', '#fc672f24', '#8ae8ff0c', '#13144e22'][theme]
    c.fillRect(0, 0, 756, 640)
  }
  if (theme === 2) oval(169, 63, 634, 610, glow(169, 63, 570, '#fff4955a', '#ffd75427', '#ffae2500'))
  if (theme === 4) oval(180, 332, 246, 225, glow(180, 332, 222, '#ffaa2972', '#f07e191d', '#ed710900'))
  camp(c)
  if (theme === 3) {
    const { path } = paint(c)
    const snow = grad(0, 208, 0, 258, '#ffffff', '#b4e6ff')
    path(
      'M101 198Q120 207 139 215L144 226Q158 235 168 225L206 235L216 256Q202 248 193 251Q189 262 181 249L165 246Q144 255 131 233Q115 228 111 219Q102 227 92 224Z',
      snow,
      '#396db0',
      1.9,
    )
  }
  if (theme === 4) {
    c.fillStyle = grad(0, 140, 0, 417, '#13226748', '#39247b14')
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
  theme = theme >= 0 && theme < 5 ? theme | 0 : 0
  // Resize the high-resolution landscape once, then copy it at 1:1.
  // Align only the background to device pixels. Actors keep sub-pixel motion.
  const m = c.getTransform(),
    w = Math.ceil(756 * m.a),
    h = Math.ceil(640 * m.d)
  const changed = cache?.theme !== theme
  if (!cache || changed) cache = { theme, image: scenery(theme), sprite: mote(theme) }
  if (!ground || changed || ground.width !== w || ground.height !== h) {
    ground ??= document.createElement('canvas')
    ground.width = w
    ground.height = h
    ground.getContext('2d', { willReadFrequently: true })!.drawImage(cache.image, 0, 0, w, h)
  }
  c.save()
  c.resetTransform()
  c.drawImage(ground, Math.round(m.e), Math.round(m.f))
  c.restore()
  drift(c, cache.sprite, theme, t)
  fire(c, t, theme)
  c.restore()
}
