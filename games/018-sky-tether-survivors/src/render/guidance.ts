import { RING, TAU, type GameSimulation } from '../core/simulation'
import type { Point } from '../core/types'
import type { CanvasRenderer } from './canvasRenderer'

type Brush = CanvasRenderingContext2D
type Sprite = (c: Brush, id: string, x: number, y: number, size: number) => void

function circle(c: Brush, center: Point, r: number, width: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.arc(center.x, center.y, r, 0, TAU)
  c.stroke()
}

// Keep the entire route visible. Only the rings breathe, never the dimmer.
function spotlight(c: Brush, a: Point, b: Point, k: number, dark: number, span: number) {
  c.save()
  c.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x))
  c.scale(1 + Math.hypot(b.x - a.x, b.y - a.y) / (220 * k), 1)
  const g = c.createRadialGradient(0, 0, 116 * k, 0, 0, 200 * k)
  g.addColorStop(0, '#03204200')
  g.addColorStop(0.45, '#07265c94')
  g.addColorStop(1, '#071c49')
  c.globalAlpha = dark
  c.fillStyle = g
  c.fillRect(-span, -span, 2 * span, 2 * span)
  c.restore()
}

export function pulse(t: number) {
  return (1 - Math.cos(TAU * t * 2)) / 2
}

export class Guidance {
  threatId = -1
  private frame?: {
    step: number
    target: Point
    dim: number
    ringAlpha: number
    ringRadius: number
    hand: Point
    trailOffset: number
    phase: number
    scale: number
  }
  metrics() {
    return this.frame ? structuredClone(this.frame) : null
  }
  paint(c: Brush, s: GameSimulation, step: number, t: number, view: CanvasRenderer, sprite: Sprite) {
    if (step < 0) {
      this.frame = undefined
      return
    }
    const { cx, cy, w, h, scale: k } = view
    const pilot = { x: cx, y: cy }
    const anchor = view.screen(s, view.nearest(s))
    const drag = step <= 1,
      lift = step === 2
    const bar = step === 3 || step === 4
    const dim = step === 0 ? 0.5 : step < 3 ? 0.35 : bar ? 0.13 : 0.32
    let target = pilot
    if (drag) target = anchor
    else if (bar) target = { x: w / 2, y: step === 3 ? (w <= 730 ? 64 : 46) : w <= 730 ? 96 : 91 }
    else if (step === 5 && s.boss) target = view.screen(s, s.boss)
    else if (step === 6 && s.storm) target = view.screen(s, s.storm)
    else if (step >= 7) {
      const mob = s.mobs.find((m) => m.id === this.threatId)
      if (mob) target = view.screen(s, mob)
    }
    const phase = (t * 2) % 1
    const glow = pulse(t),
      scale = 1 + 0.09 * glow
    const ringRadius = (drag ? RING : lift ? 90 : bar ? 74 : step >= 7 ? 86 : 125) * k * scale
    const ringAlpha = 0.56 + 0.44 * glow
    const u = Math.max(0.74, Math.min(1.3, k))
    c.save()
    spotlight(c, lift ? anchor : pilot, target, drag || lift ? k * 1.34 : k, dim, Math.hypot(w, h) * 1.3)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    // A travelling outer wave and two opposing pin lights make the grab range explicit.
    c.globalAlpha = 0.86 * (1 - phase)
    circle(c, target, ringRadius + (7 + phase * 38) * u, 4 * u, '#a2ffff')
    c.globalAlpha = ringAlpha
    circle(c, target, ringRadius, 11 * u, '#094e8d99')
    circle(c, target, ringRadius, 7 * u, step >= 5 ? '#ff5864' : '#ffb900')
    circle(c, target, ringRadius - 2 * u, 4 * u, '#fff89b')
    circle(c, target, ringRadius + 7 * u, 3 * u, step >= 5 ? '#ffa1c5' : '#54fffe')
    c.globalAlpha = 1
    for (let i = 0; i < 2; i++) {
      const a = t * 2.7 + i * Math.PI
      sprite(
        c,
        'glint',
        target.x + Math.cos(a) * ringRadius,
        target.y + Math.sin(a) * ringRadius,
        (36 + glow * 22) * u,
      )
    }

    const angle = lift
      ? Math.atan2(s.vy, s.vx)
      : step === 6
        ? Math.atan2(cy - target.y, cx - target.x)
        : step >= 5
          ? Math.atan2(target.y - cy, target.x - cx) + Math.PI / 2
          : Math.atan2(target.y - cy, target.x - cx)
    const length = lift || step >= 5 ? 238 * k : Math.hypot(target.x - cx, target.y - cy)
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const begin = bar ? length * 0.64 : Math.min(length * 0.39, 82 * k),
      end = Math.max(begin, length - (lift || step >= 5 ? 0 : 44 * k))
    const point = (p: number) => ({ x: cx + dx * p, y: cy + dy * p })
    const start = point(begin),
      tip = point(end)
    const trailOffset = -((t * 90) % 27) * u
    // The tether already paints the real tangent while the pilot is swinging.
    if (!lift && !bar && end > begin + 20 * k) {
      c.save()
      c.setLineDash([14 * u, 13 * u])
      c.lineDashOffset = trailOffset
      c.beginPath()
      c.moveTo(start.x, start.y)
      c.lineTo(tip.x, tip.y)
      c.strokeStyle = '#063e7299'
      c.lineWidth = 10 * u
      c.stroke()
      c.lineWidth = 6 * u
      c.strokeStyle = '#fffcd9'
      c.stroke()
      c.setLineDash([])
      c.translate(tip.x, tip.y)
      c.rotate(angle)
      c.scale(u, u)
      c.beginPath()
      c.moveTo(-12, -13)
      c.lineTo(3, 0)
      c.lineTo(-12, 13)
      c.lineWidth = 12
      c.strokeStyle = '#0d427a'
      c.stroke()
      c.lineWidth = 7
      c.strokeStyle = '#fff551'
      c.stroke()
      c.restore()
    }
    const beat = (t / (lift ? 0.83 : 1.42)) % 1
    const slide = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, beat * 1.32))
    const hand = lift
      ? { x: cx + 76 * k, y: cy + 72 * k - 74 * u * slide }
      : point(begin + (end - begin) * slide)
    if (!lift) {
      hand.x += (bar ? 32 : 17) * u
      hand.y += 12 * u
    }
    const press = lift ? 1 - slide : slide
    if (!bar) {
      circle(c, hand, (10 + 9 * press) * u, 3 * u, '#fff')
      sprite(c, 'hand', hand.x + 6 * u, hand.y + 32 * u, (105 - 16 * press) * u)
    }
    if (step === 3)
      for (let i = 0; i < 3; i++) {
        const star = point(begin + (end - begin) * ((t * 1.4 + i / 3) % 1))
        sprite(c, 'star', star.x, star.y, 31 * u)
      }
    c.restore()
    this.frame = { step, target, dim, ringAlpha, ringRadius, hand, trailOffset, phase, scale }
  }
}
