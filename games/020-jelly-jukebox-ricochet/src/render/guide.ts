import type { CoreState, Point } from '../core/types'
import { aimAt } from '../core/physics'
import { remaining } from '../core/simulation'
import { type Ctx, brown, cream, disc, gold, grad, halo, label, navy, path, rect, shadow } from './draw'

export interface Guide {
  text: string
  target: Point
  pull?: boolean
}

export function lesson(s: CoreState): Guide | undefined {
  if (s.status !== 'playing' || s.firing) return
  const match = (kind: string) => s.bricks.find((b) => b.kind === kind && b.hp)
  const core = remaining(s)[0]
  if (s.level === 1) {
    if (!s.moves) return { text: 'Drag down to aim. Release to fire!', target: s.pegs[8], pull: true }
    if (s.moves === 1) return { text: 'Tap the rainbow to restore power stars!', target: s.pegs[9] }
    const note = s.pegs.find((p) => p.kind === 'note' && p.active)
    if (s.moves === 2 && note) return { text: 'Hit a note for three extra balls!', target: note }
    if (s.moves < 5) return { text: 'Clear every jelly before the line!', target: core }
  }
  if (s.moves > 0) {
    if (s.moves === 1 && s.level === 6 && match('anchor'))
      return { text: 'Bolted keys stay put. Bank around them!', target: match('anchor')! }
    if (s.moves === 1 && s.level === 15)
      return { text: 'Chain 16 hits for double damage!', target: { x: 378, y: 725 } }
    return
  }
  switch (s.level) {
    case 2:
      return { text: 'Gold stars double damage for this shot!', target: s.pegs[8] }
    case 3:
      return { text: 'Bounce off walls to reach the back!', target: { x: 80, y: 495 } }
    case 6:
      return { text: 'Break purple music keys before shots run out!', target: core }
    case 7:
      return { text: 'Triangles deflect shots along the slope!', target: match('ramp')! }
    case 8:
      return { text: 'Hit lightning to erase the lowest row!', target: s.pegs[2] }
    case 10:
      return { text: 'Power up with stars to crack ice!', target: match('ice')! }
    case 12:
      return { text: 'Two rainbows. Recharge twice in one shot!', target: s.pegs[0] }
    case 15:
      return { text: 'Smash all three layers of each record!', target: core }
  }
}

function hand(c: Ctx, x: number, y: number, t: number) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.3)
  disc(c, 0, 0, 12 + 15 * t, null, '#fff9', 3)
  shadow(c, '#0b174e99', 6, 4)
  path(
    c,
    'M-10 59L-31 34Q-36 25 -27 24L-9 35V4C-9 -10 8 -10 8 4V21Q15 14 23 23Q32 18 38 29Q51 27 51 43Q51 55 43 72L40 79H-1Z',
    grad(c, 0, 80, '#fff', '#fffbe4', '#eed3aa'),
    brown,
    4,
  )
  shadow(c)
  rect(c, -3, 69, 46, 15, 6, gold, brown, 4)
  c.restore()
}

export function spotlight(c: Ctx, guide: Guide, t: number) {
  const { x, y } = guide.target
  c.save()
  const r = 53 + 5 * Math.sin(t * 5)
  c.fillStyle = halo(c, x, y, r * 3, '#ffdf3b18', '#070f4100', '#0916490e')
  c.fillRect(83, 202, 590, 880)
  disc(c, x, y, r + 8, null, '#ffdf6259', 6)
  disc(c, x, y, r, null, cream, 3)
  c.setLineDash([8, 12])
  c.lineDashOffset = -t * 34
  disc(c, x, y, r - 7, null, gold, 4)
  c.setLineDash([])
  const phase = (t / 1.65) % 1
  if (guide.pull) {
    const a = (aimAt(guide.target) * Math.PI) / 180
    const u = -Math.sin(a) * 121,
      v = Math.cos(a) * 121
    c.translate(326, 1100)
    path(c, 'M0 0L' + u + ' ' + v, null, navy, 15)
    path(c, 'M0 0L' + u + ' ' + v, null, gold, 8)
    c.save()
    c.translate(u, v)
    c.rotate(a)
    path(c, 'M-19 -19L0 5 19 -19', null, navy, 15)
    path(c, 'M-19 -19L0 5 19 -19', null, gold, 8)
    c.restore()
    const f = Math.min(1, phase * 1.45)
    hand(c, u * f, v * f, phase)
  } else {
    hand(c, x + 17, y + 15 + 10 * Math.sin(phase * 6.28), phase)
  }
  c.restore()
  c.save()
  rect(c, 90, 1003, 457, 70, 30, grad(c, 1003, 70, '#2c418c', '#132665'), gold, 4)
  label(c, guide.text, 319, 1039, 30, cream, navy, 3, 430)
  rect(c, 559, 1003, 106, 70, 30, grad(c, 1003, 70, '#fffbd3', '#ffd256'), brown, 4)
  label(c, 'Skip', 612, 1039, 31, brown, cream, 2)
  c.restore()
}
