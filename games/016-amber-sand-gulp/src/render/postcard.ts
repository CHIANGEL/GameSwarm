import type { CoreState } from '../core/types'
import { arc, down, gem, glow, label, spark, TAU } from './art'
import { drawPtero } from './ptero'

// The visible keepsake and its local PNG are the same pixels. No user data,
// external requests or screenshot permissions are needed.
export function paintCard(canvas: HTMLCanvasElement, s: CoreState, seconds: string) {
  const c = canvas.getContext('2d', { alpha: false })!
  c.save()
  c.setTransform(3, 0, 0, 3, 0, 0)
  c.fillStyle = down(c, 0, 185, '#1690fb', '#30d5ff', '#20bdcf', '#1654bb')
  c.fillRect(0, 0, 360, 196)
  c.save()
  c.translate(114, 130)
  c.fillStyle = '#ddffff5e'
  for (let i = 0; i < 18; i++) {
    c.rotate(TAU / 18)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(310, 0)
    c.lineTo(310, 42)
    c.fill()
  }
  c.restore()
  glow(c, 110, 120, 165, '#fffdb5', '#fffdaa00')
  c.save()
  c.translate(105, 136)
  c.scale(1.32, 1.32)
  drawPtero(c, 0, 0, 1, 0, false)
  c.restore()
  arc(c, 105, 135, 21, 6, '#ffbd13')
  arc(c, 105, 135, 21, 3, '#ffffce')
  gem(c, 'egg', 133, 100, 25, 0.3)
  gem(c, 'amber', 155, 65, 13, 0.7)
  gem(c, 'rose', 122, 48, 11, -0.7)
  gem(c, 'amber', 106, 135, 13, 0.8)
  for (const [x, y, r] of [
    [12, 65, 7],
    [92, 116, 9],
    [152, 89, 7],
    [171, 40, 6],
    [166, 140, 11],
    [342, 58, 10],
    [210, 77, 8],
  ])
    spark(c, x, y, r, '#fff')
  const ink = '#3b2268'
  label(c, 'AMBER SAND GULP', 90, 19, 15, '#fff9b9', ink)
  label(c, 'LEVEL ' + s.level, 262, 20, 16, '#fff', ink)
  const span = (s.elapsedSec - s.firstEggSec).toFixed(2) + 's'
  const four = s.eggs === 4
  label(c, four ? '4 EGGS' : '×' + s.bestCombo, 262, 63, four ? 39 : 62, '#fff59c', ink)
  label(c, four ? 'IN ' + span : 'GULP STREAK', 262, 102, four ? 23 : 20, '#fff', ink)
  c.fillStyle = '#452377'
  c.beginPath()
  c.arc(196, 137, 18, Math.PI / 2, Math.PI * 1.5)
  c.arc(330, 137, 18, -Math.PI / 2, Math.PI / 2)
  c.fill()
  label(c, 'Beat ' + seconds + 's!', 263, 138, seconds.length > 6 ? 16 : 20, '#fff384', ink)
  c.fillStyle = '#262059ee'
  c.fillRect(0, 165, 360, 31)
  const stat = four ? '×' + s.bestCombo + ' STREAK' : s.eggs + ' EGGS IN ' + span
  const line =
    stat + '   •   ' + s.moves + (s.moves === 1 ? ' DIG' : ' DIGS') + '   •   ' + s.score + ' PTS'
  label(c, line, 180, 181, line.length > 41 ? 13 : 15, '#fff', '#292053')
  c.restore()
}

export function downloadCard(canvas: HTMLCanvasElement, level: number) {
  const link = document.createElement('a')
  link.download = 'amber-sand-gulp-lv-' + level + '.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}
