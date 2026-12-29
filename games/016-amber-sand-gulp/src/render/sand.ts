import { drawPaddedBay } from './bay'
import { type C, colors, down, fill, layer, oval, randomizer } from './art'
import type { Terrain } from '../core/terrain'

const ridge =
  'M-57 184 Q-49 152 -10 155 Q46 150 86 157 Q147 164 180 158 Q219 152 264 160 Q331 165 395 155 Q442 145 452 186 L463 281 L452 330 L464 350 L471 432 L460 472 L478 582 L474 660 L-78 660 L-62 550 L-70 483 L-57 393 L-62 317 L-52 246Z'
let grain: CanvasPattern
function dust(c: C) {
  if (!grain) {
    const g = layer(384, 384),
      rand = randomizer(16)
    const data = g.createImageData(384, 384)
    for (let i = 0; i < data.data.length; i += 4) {
      const light = rand() > 0.46
      data.data[i] = light ? 255 : 90
      data.data[i + 1] = light ? 250 : 41
      data.data[i + 2] = light ? 217 : 19
      data.data[i + 3] = rand() ** 2 * 32
    }
    g.putImageData(data, 0, 0)
    grain = c.createPattern(g.canvas, 'repeat')!
    grain.setTransform(new DOMMatrix().scale(0.6))
  }
  return grain
}

// Light/dark pairs for the wide beds, ochre, seams, highlights and beach.
// Keep the excavated wall and playable surface at the same contrast by night.
const sand = [
  undefined,
  undefined,
  {
    bed: ['#ffdc71', '#fac04e'], ochre: ['#f6b44c', '#df8941'],
    seam: ['#ce7845', '#ba613c'], light: ['#fff2ae', '#ffe487'],
    rim: ['#f5ff94', '#fff7bb', '#ffc656'], beach: ['#ffe896', '#ffdf7c', '#ffc762', '#fff2ad'],
    shade: '#78462680',
  },
  {
    bed: ['#ffcf91', '#ffae69'], ochre: ['#ff9969', '#ed735c'],
    seam: ['#dd5d67', '#c44d62'], light: ['#fff0be', '#ffdb99'],
    rim: ['#ffcea2', '#fff4ce', '#ff9a6c'], beach: ['#ffdb9c', '#ffd788', '#ffad73', '#ffe2ac'],
    shade: '#ac32688c',
  },
  {
    bed: ['#ffc457', '#ff9e3d'], ochre: ['#f8843d', '#e65b30'],
    seam: ['#ba473c', '#a63640'], light: ['#ffdf7d', '#ffbf50'],
    rim: ['#ff925c', '#fff2a4', '#ffaf32'], beach: ['#ffbf65', '#ffda80', '#fa8c47', '#ffbd62'],
    shade: '#771957a1',
  },
  {
    bed: ['#ffda94', '#ffba68'], ochre: ['#ee9967', '#d77961'],
    seam: ['#b85e68', '#985078'], light: ['#ffefc9', '#ffde97'],
    rim: ['#b8e6ff', '#fff5cf', '#ffa872'], beach: ['#ffcb90', '#ffdc9a', '#f8ad72', '#ef9f92'],
    shade: '#542593a1',
  },
]

function strata(c: C, palette: typeof sand[number]) {
  const rand = randomizer(24)
  c.save()
  c.clip(fill(c, ridge, down(c, 156, 658, '#ffe28a', '#ffc75e', '#f4ad47', '#ea9743', '#d77e37')))
  type Bed = 'bed' | 'ochre' | 'seam' | 'light'
  const rows: [number, number, Bed, string, string][] = [
    [171, 64, 'bed', '#ffc35c', '#f4af47'],
    [228, 24, 'ochre', '#ef9950', '#de7643'],
    [246, 32, 'seam', '#dc6743', '#d55b3a'],
    [279, 54, 'bed', '#ffb751', '#fabb61'],
    [318, 16, 'light', '#ffd883', '#ffcb77'],
    [333, 54, 'bed', '#fcb853', '#ea9946'],
    [381, 36, 'ochre', '#ed9249', '#d9763c'],
    [407, 16, 'seam', '#d66442', '#c25a37'],
    [426, 37, 'ochre', '#e98149', '#ee8c4a'],
    [456, 55, 'bed', '#ffb54e', '#f6ab50'],
    [495, 14, 'light', '#ffd076', '#ffca72'],
    [510, 35, 'bed', '#f7a644', '#e69136'],
    [538, 20, 'ochre', '#ea8240', '#db7138'],
    [556, 32, 'seam', '#cf5c3a', '#d56137'],
    [587, 77, 'ochre', '#f29e3f', '#d47738'],
  ]
  let i = 0
  for (const [y, h, bed, top, bottom] of rows) {
    const p = new Path2D()
    const phase = ++i * 0.9
    for (let x = -90; x < 510; x += 4) {
      const yy =
        y +
        5 * Math.sin(x * 0.014 + phase) +
        3.5 * Math.cos(x * 0.032 - phase * 0.68) +
        1.5 * Math.cos(x * 0.07 + phase) +
        rand() * 1.1
      p.lineTo(x, yy)
    }
    p.lineTo(510, 665)
    p.lineTo(-90, 665)
    p.closePath()
    fill(c, p, down(c, y, y + h, ...(palette?.[bed] ?? [top, bottom])))
  }
  fill(
    c,
    ridge,
    colors(
      c.createLinearGradient(-75, 0, 475, 0),
      palette?.shade ?? '#80341799',
      '#ffe18d26',
      '#ffec991c',
      '#ffcf5d26',
      palette?.shade ?? '#8526046c',
    ),
  )
  // The sunlit, gently crumbling lip of the cliff.
  fill(
    c,
    'M-70 139 H480 V182 Q418 158 341 172 C271 185 239 159 176 174 S59 157 -70 178Z',
    down(c, 152, 183, ...(palette?.rim ?? ['#ffde79', '#ffefac', '#f6ad48'])),
  )
  fill(
    c,
    'M-58 190 L-23 170 Q7 165 47 169 L10 177 L-18 235 L-29 306 L-24 324 L-31 367 L-25 470 L-35 516 L-32 637 L-98 655Z',
    '#ad4d1c3d',
  )
  fill(
    c,
    'M468 167 L417 166 L430 237 L418 281 L433 304 L427 381 L440 483 L421 515 L427 650 L490 648Z',
    '#8727085c',
  )
  for (let i = 0; i < 40; i++) {
    const x = rand() * 510 - 61,
      y = 183 + rand() * 434
    c.save()
    c.translate(x, y)
    c.rotate(rand() * 0.6 - 0.35)
    const r = rand() ** 3 * 15 + 4
    c.scale(r, r)
    fill(c, 'M-1 .22 Q-.2 .21 .3 -.02 Q.55 -.18 .96 -.15 L.52 .01 Q.41 .17 .18 .19Z', '#fff0b769')
    fill(c, 'M-1 .22 Q-.22 .2 .28 -.08 Q.5 -.34 1 -.19 Q.61 -.13 .52 -.03 Q.22 .19 -1 .22Z', '#97341646')
    c.restore()
  }
  for (let i = 0; i < 660; i++) {
    const x = rand() * 540 - 70,
      y = 140 + rand() * 510,
      r = 0.35 + rand() ** 7 * 3
    oval(c, x, y + 0.45 * r, r, r * 0.64, '#fff4c366', -0.65)
    oval(c, x, y, r, r * 0.59, down(c, y - r, y + r, '#9c450c68', '#fdd2798a'), -0.65)
    if (r > 1.9) oval(c, x + 4, y - 3, 1.3, 0.9, '#a5571155', -0.7)
  }
  fill(c, ridge, dust(c))
  c.restore()
}

export function backdrop(c: C, left: number, right: number, pad: number, chapter = 1) {
  const palette = sand[chapter]
  drawPaddedBay(c, left, right, pad, chapter)
  c.save()
  c.shadowColor = '#4e451850'
  c.shadowOffsetY = 8
  c.shadowBlur = 12
  fill(c, ridge, '#b06a34', '#ffeb9b', 2)
  c.restore()
  strata(c, palette)
  const ground = new Path2D()
  for (let x = left - 10; x < right + 30; x += 8)
    ground.lineTo(
      x,
      638 + 6 * Math.sin(x * 0.029) + 3 * Math.cos(x * 0.061) - Math.min(18, Math.abs(200 - x) * 0.022),
    )
  ground.lineTo(right + 40, 760 + pad)
  ground.lineTo(left - 30, 760 + pad)
  c.save()
  const beach = palette?.beach ?? ['#ffd47b', '#ffda83', '#ffbf59', '#ffe598']
  c.clip(fill(c, ground, down(c, 624, 738 + pad, ...beach)))
  const rand = randomizer(156)
  for (let i = 0; i < 22; i++) {
    const x = rand() * (right - left) + left
    oval(c, x, 640 + rand() * (90 + pad), rand() * 123, rand() * 10, '#fff1b142', rand() * 0.18 - 0.09)
  }
  for (let i = 0; i < 750; i++) {
    const x = rand() * (right - left) + left,
      y = 638 + rand() * (92 + pad),
      r = rand() ** 6 * 2.3 + 0.4
    oval(c, x + r, y, r * 1.45, r * 0.42, '#8e400f52')
    oval(c, x, y - r * 0.35, r, r * 0.68, down(c, y - r, y, '#fff2ad', '#e59246'))
  }
  fill(c, ground, dust(c))
  c.restore()
}

// Accumulate capsule strokes on a local alpha mask. Offset coats give
// the illuminated lower rim and recessed, dark upper wall of each cut.
const scale = 1.6
export class Grooves {
  private mask = layer(480 * scale, 500 * scale)
  private groove = layer(480 * scale, 500 * scale)
  private at = 1
  private last: unknown
  private terrain?: Terrain
  draw(c: C, t: Terrain) {
    const a = t.stamps
    if (t !== this.terrain || this.at > a.length || a[this.at - 1] !== this.last) {
      this.terrain = t
      this.at = 1
      this.mask.clearRect(0, 0, this.mask.canvas.width, this.mask.canvas.height)
      this.groove.clearRect(0, 0, this.groove.canvas.width, this.groove.canvas.height)
    }
    if (this.at < a.length) {
      const m = this.mask,
        g = this.groove,
        w = m.canvas.width,
        h = m.canvas.height
      m.save()
      m.scale(scale, scale)
      m.translate(40, -142)
      m.lineCap = 'round'
      m.strokeStyle = '#ffd078'
      // Repaint just the new cut plus the down/right shadow offsets.
      let left = w,
        top = h,
        right = 0,
        bottom = 0
      for (; this.at < a.length; this.at++) {
        const { a: from, b: to, r } = a[this.at]
        left = Math.min(left, Math.floor(scale * (40 + Math.min(from.x, to.x) - r)) - 2)
        top = Math.min(top, Math.floor(scale * (Math.min(from.y, to.y) - 142 - r)) - 2)
        right = Math.max(right, Math.ceil(scale * (40 + Math.max(from.x, to.x) + r)) + 16)
        bottom = Math.max(bottom, Math.ceil(scale * (Math.max(from.y, to.y) - 142 + r)) + 28)
        m.lineWidth = r * 2
        m.beginPath()
        m.moveTo(from.x, from.y)
        m.lineTo(to.x + 0.01, to.y + 0.01)
        m.stroke()
      }
      m.restore()
      this.last = a[this.at - 1]
      g.save()
      g.beginPath()
      g.rect(left, top, right - left, bottom - top)
      g.clip()
      g.clearRect(0, 0, w, h)
      g.drawImage(m.canvas, 0, 0)
      g.globalCompositeOperation = 'source-in'
      g.fillStyle = down(g, 0, h, '#81400e', '#813810', '#642308')
      g.fillRect(0, 0, w, h)
      g.globalCompositeOperation = 'source-atop'
      g.globalAlpha = 0.27
      for (let j = 1; j <= 5; j++) g.drawImage(m.canvas, j * 2.5, j * 5)
      g.globalAlpha = 1
      g.fillStyle = dust(g)
      g.fillRect(0, 0, w, h)
      g.globalCompositeOperation = 'destination-over'
      g.drawImage(m.canvas, 3, 5)
      g.restore()
    }
    c.save()
    c.clip(new Path2D(ridge))
    c.drawImage(this.groove.canvas, -40, 142, 480, 500)
    c.restore()
  }
}
