import type { CoreState, Point } from '../core/types'
import { aimAt, launch, snap, sweep } from '../core/physics'
import { drawBall } from './pieces'
import { remaining } from '../core/simulation'
import {
  type Ctx,
  brown,
  cream,
  disc,
  gold,
  grad,
  glint,
  halo,
  tau,
  label,
  navy,
  path,
  rect,
  shadow,
} from './draw'

export interface Guide {
  text: string
  target: Point
  pull?: boolean
  recap?: number
  lane?: { degrees: number; length: number }
}

export function lesson(s: CoreState): Guide | undefined {
  if (s.status !== 'playing' || s.firing) return
  const match = (kind: string) => s.bricks.find((b) => b.kind === kind && b.hp)
  const core = remaining(s)[0]
  if (s.level === 1) {
    if (!s.moves) return { text: 'Pull down. Release to fire!', target: s.pegs[8], pull: true }
    if (s.moves === 1)
      return { text: 'Tap the rainbow to refill stars!', target: s.pegs[9], recap: s.bestCombo }
    const note = s.pegs.find((p) => p.kind === 'note' && p.active)
    if (s.moves === 2 && note) return { text: 'Tap a note for three more balls!', target: note }
    if (s.moves < 5) return { text: 'Clear the jellies before the line!', target: core }
  }
  const rainbow = s.pegs.find((p) => p.kind === 'refresh')!
  if (s.moves > 0) {
    if (s.moves === 1) {
      if (s.level === 3) return { text: 'Drag until the purple note glows green!', target: core }
      if (s.level === 6)
        return s.locked
          ? { text: 'Hit the rainbow before the purple key!', target: rainbow }
          : { text: 'Now break the unlocked purple note!', target: core }
      if (s.level === 10) return { text: 'Chain 16 hits to double damage!', target: { x: 378, y: 725 } }
      if (s.level === 21) return { text: 'Rainbows restore spent lightning too!', target: rainbow }
    }
    return
  }
  switch (s.level) {
    case 2:
      return { text: 'Gold star = 2× damage this shot!', target: s.pegs[8] }
    case 3: {
      const target = { x: 298, y: 438 }
      const degrees = snap(s, aimAt(target))
      const ray = launch(degrees)
      const length = Math.hypot(ray.x - 378, ray.y - 1212) + sweep(s, ray).d
      return { text: 'Aim through the gap. Watch for green!', target, pull: true, lane: { degrees, length } }
    }
    case 4:
      return { text: 'HARD! Bank past both plates.', target: core }
    case 5:
      return { text: 'Bonus balls! Break both purple notes.', target: core }
    case 6:
      return { text: 'Hit the rainbow to unlock notes!', target: rainbow }
    case 8:
      return { text: 'Power up with stars to break rivets!', target: match('anchor')! }
    case 10:
      return { text: 'Unlock the record. Smash all three layers!', target: rainbow }
    case 11:
      return { text: 'Bounce off the triangle!', target: match('ramp')! }
    case 13:
      return { text: 'Star power cracks blue ice!', target: match('ice')! }
    case 21:
      return {
        text: 'Lightning clears the lowest blocker row!',
        target: s.pegs.find((p) => p.kind === 'bolt')!,
      }
    case 31:
      return { text: 'Two rainbows. Recharge twice per shot!', target: rainbow }
    case 41:
      return { text: 'Bank above silver to pierce record armor!', target: core }
  }
}

const aqua = '#42fff5'

// These values drive the actual artwork as well as the read-only QA bridge.
// Only the narrow rings pulse. The rest of the board has a steady dimmer.
export function guideMotion(g: Guide, seconds: number, firstWave: boolean) {
  const pulse = (1 - Math.cos(seconds * tau * 2.2)) * 0.5
  const phase = (seconds / 1.48) % 1
  const progress = Math.min(1, Math.max(0, (phase - 0.08) / 0.66))
  const ease = progress * progress * (3 - 2 * progress)
  const { x, y } = g.target
  const angle = ((g.lane?.degrees ?? aimAt(g.target)) * Math.PI) / 180
  const sign = x > 378 ? -1 : 1
  const rise = y >= 770 ? -1 : 1
  const from = g.pull ? { x: 309, y: 1075 } : { x: x + sign * 94, y: y + rise * 94 }
  const to = g.pull
    ? { x: from.x - 150 * Math.sin(angle), y: from.y + 150 * Math.cos(angle) }
    : { x: x + sign * 19, y: y + rise * 22 }
  const p = g.pull ? ease : Math.min(1, ease * 1.5)
  const fade = 1 - (firstWave ? 0.24 : 0.72) * Math.min(1, Math.max(0, (seconds - 1.65) / 0.75))
  return {
    seconds,
    phase,
    pulse,
    angle,
    from,
    to,
    hand: { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p },
    maskAlpha: 0.56 * fade,
    scale: 1 + pulse * 0.13 * fade,
    radius: 52 + 9 * pulse,
    intensity: (0.68 + 0.32 * pulse) * (0.55 + 0.45 * fade),
    trailOffset: -seconds * 100,
  }
}
type Motion = ReturnType<typeof guideMotion>

function hand(c: Ctx, m: Motion, mirror: boolean, above: boolean) {
  const { x, y } = m.hand
  const press = Math.pow(Math.max(0, Math.sin((m.phase - 0.62) * Math.PI * 4)), 2)
  c.save()
  c.translate(x, y)
  c.rotate((mirror ? 1 : -1) * (above ? 2.22 : 0.32))
  const scale = 1.46 - 0.16 * press
  c.scale(mirror ? -scale : scale, scale)
  disc(c, 0, 0, 12 + 18 * press, '#fff4', cream, 3.5)
  shadow(c, '#08113dbe', 6, 5)
  const shape =
    'M-10 58L-32 35Q-37 23 -26 24L-10 34V4C-10 -11 9 -11 9 4V19Q17 13 24 22Q33 17 39 28Q52 26 52 43Q52 56 43 72L40 79H-1Z'
  path(c, shape, cream, navy, 9)
  shadow(c)
  path(c, shape, grad(c, 3, 69, '#fff', '#fffee8', '#ffcf8d'), brown, 3)
  path(c, 'M-6 8V31 M10 20V29 M24 22V31 M38 29V36', null, '#e9ab6f', 3)
  path(c, 'M-5 5V26 M-24 30L-14 39', null, '#fff', 4)
  rect(c, -5, 67, 50, 17, 6, grad(c, 67, 17, '#69fff8', '#1ba6fe'), navy, 4)
  disc(c, 34, 76, 4, gold, cream, 1)
  c.restore()
}

function route(c: Ctx, g: Guide, m: Motion) {
  const { from, to } = m
  c.save()
  c.translate(from.x, from.y)
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  c.rotate(Math.atan2(from.x - to.x, to.y - from.y))
  const track = 'M0 0V' + length
  path(c, track, null, navy, 19)
  path(c, track, null, '#0765ab', 13)
  c.setLineDash([13, 12])
  c.lineDashOffset = m.trailOffset
  path(c, track, null, aqua, 8)
  c.setLineDash([])
  disc(c, 0, 0, 12, navy, cream, 4)
  disc(c, 0, 0, 6, gold)
  if (g.pull) {
    c.translate(0, length)
    for (const y of [-18, 0]) {
      c.translate(0, y)
      path(c, 'M-22 -13L0 6 22 -13', null, navy, 18)
      path(c, 'M-22 -13L0 6 22 -13', null, gold, 10)
      c.translate(0, -y)
    }
  }
  c.restore()
}

export function spotlight(c: Ctx, guide: Guide, m: Motion) {
  const { x, y } = guide.target
  const r = m.radius
  c.save()
  rect(c, 64, 178, 628, 1100, 58, null)
  c.clip()
  c.save()
  c.globalAlpha = m.maskAlpha
  const dim = c.createRadialGradient(x, y, 47, x, y, 130)
  dim.addColorStop(0, '#050c3500')
  dim.addColorStop(0.45, '#050c35ba')
  dim.addColorStop(1, '#030927')
  // Keep the jelly bank in full colour when the lesson is about the pins.
  // Feather the edge of the lower spotlight below the playable brick rows.
  if (y >= 770) {
    c.fillStyle = grad(c, 551, 112, '#03092700', '#030927')
    c.fillRect(64, 551, 628, 112)
    c.fillStyle = dim
    c.fillRect(64, 663, 628, 408)
    c.fillStyle = grad(c, 1071, 110, '#030927', '#03092700')
    c.fillRect(64, 1071, 628, 110)
  } else {
    c.fillStyle = dim
    c.fillRect(64, 240, 628, 1038)
  }
  c.restore()
  if (guide.pull) {
    // Stop at the first blocker on the lane into the gap.
    const d = guide.lane?.length ?? Math.hypot(x - 378, 1212 - y) - r - 7
    c.save()
    c.translate(378, 1212)
    c.rotate(m.angle)
    c.setLineDash([5, 18])
    c.lineDashOffset = m.trailOffset
    path(c, 'M0 -135V' + -d, null, cream, 7)
    if (!guide.lane) {
      // The preview only travels down the unobstructed path to the pin.
      c.setLineDash([])
      for (let i = 0; i < 4; i++) {
        const u = (m.seconds * 1.35 + i / 4) % 1
        c.globalAlpha = 0.95 * Math.sin(u * Math.PI)
        drawBall(c, 0, -132 - u * (d - 132), true)
      }
    }
    c.restore()
  }
  c.save()
  if (y < 320) {
    c.beginPath()
    c.rect(64, 239, 628, 1082)
    c.clip()
  }
  c.translate(x, y)
  c.globalAlpha = m.intensity
  disc(c, 0, 0, 110, halo(c, 0, 0, 110, '#fff0', '#ffea5340', '#52fff921', '#00dbff00'))
  shadow(c, '#00eeff', 10)
  disc(c, 0, 0, r + 9, null, aqua, 5)
  shadow(c, '#ffbf00', 8)
  disc(c, 0, 0, r, null, '#ffcd31', 8)
  shadow(c)
  disc(c, 0, 0, r - 2, null, cream, 2)
  c.rotate(-m.seconds * 1.8)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    glint(c, r + 6, 0, 12 + 6 * m.pulse, cream)
  }
  c.restore()
  route(c, guide, m)
  c.restore()
  hand(c, m, !guide.pull && x > 378, !guide.pull && y >= 770)
  c.save()
  if (guide.recap) {
    label(c, guide.recap + '× COMBO!', 378, 1032, 55, gold, navy, 9, 314)
    glint(c, 203, 1014, 13)
    glint(c, 550, 1044, 10)
  }
  const y0 = (guide.pull && !guide.lane) || guide.recap ? 609 : 1026
  shadow(c, navy, 5, 4)
  rect(c, 110, y0 - 34, 536, 68, 33, grad(c, y0 - 34, 68, '#2b408c', '#09194b'), gold, 4)
  shadow(c)
  label(c, guide.text, 378, y0 + 1, 35, cream, navy, 3, 496)
  c.restore()
}
