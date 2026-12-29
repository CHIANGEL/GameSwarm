import type { CoreState } from '../core/types'
import { logo } from './cabinet'
import {
  cream,
  glint,
  gold,
  grad,
  halo,
  label,
  navy,
  note,
  path,
  rasterContext,
  record,
  rect,
  tau,
} from './draw'
import { colors, effectSprite, star } from './pieces'

// This is both the result artwork and the local PNG. Only use the completed run.
export function scoreCard(canvas: HTMLCanvasElement, s: CoreState) {
  const c = rasterContext(canvas, false)
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.fillStyle = halo(c, 245, 236, 790, '#f560ed', '#6a37dc', '#16399f', '#090f46')
  c.fillRect(0, 0, 960, 540)
  c.save()
  c.translate(238, 237)
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24)
    path(c, 'M0 0L1100 -63V69Z', '#98ddff26')
  }
  c.restore()
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4,
      r = 220 + 49 * (i % 5)
    const x = 236 + Math.cos(a) * r,
      y = 218 + Math.sin(a) * r
    if (i % 3 === 0) glint(c, x, y, 12 + (i % 20), cream)
    else c.drawImage(effectSprite('chip', colors[i % 5]), x - 14, y - 14, 28, 28)
  }
  record(c, 239, 225, 193)
  logo(c, 231, 209, 0.9)
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(134 + 105 * i, i === 1 ? 328 : 352)
    c.scale(i === 1 ? 1.62 : 1.29, i === 1 ? 1.62 : 1.29)
    star(c, i < s.stars)
    c.restore()
  }
  c.save()
  c.translate(685, 225)
  c.rotate(-0.055)
  label(c, 'BEAT MY COMBO', 0, -135, 59, cream, navy, 12, 425)
  const hits = s.bestCombo + '×'
  label(c, hits, 0, 14, 207, '#ae3b12', navy, 28, 442)
  label(c, hits, 0, 1, 207, grad(c, -78, 160, '#fff9bd', '#ffda31', '#ff8113'), cream, 9, 442)
  label(c, s.score.toLocaleString('en-US') + ' PTS', 0, 130, 60, cream, navy, 12, 420)
  c.restore()
  rect(c, 13, 13, 934, 514, 34, null, cream, 7)
  rect(c, 33, 425, 894, 85, 26, grad(c, 425, 85, '#221569', '#10143e'), gold, 5)
  note(c, 81, 466, 40, '#6bfffb')
  note(c, 882, 466, 40, '#ff78e1', true)
  const track = (s.endless ? 'ENDLESS ' : 'WAVE ') + s.level + (s.badge ? ' ' + s.badge : '')
  const shots = s.moves === 1 ? 'ONE SHOT!' : s.moves + ' SHOTS'
  label(c, track + '   •   ' + shots, 480, 468, 51, '#fff6aa', navy, 4, 723)
  glint(c, 49, 45, 28)
  glint(c, 921, 405, 28)
  c.restore()
  canvas.setAttribute(
    'aria-label',
    'Beat my ' +
      s.bestCombo +
      ' hit combo! ' +
      track +
      ', ' +
      shots +
      ', ' +
      s.score +
      ' points, ' +
      s.stars +
      ' stars.',
  )
}

export function saveCard(canvas: HTMLCanvasElement, s: CoreState) {
  const link = document.createElement('a')
  link.download = 'Jelly-Jukebox-Wave-' + s.level + '-' + s.bestCombo + 'x.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}
