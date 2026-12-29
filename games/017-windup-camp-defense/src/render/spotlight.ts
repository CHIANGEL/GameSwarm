import { type C, ink, at, box, path, draw, grad, oval, star, arrow } from './paint'
import type { View } from './bench'
import { cells, pointsAt } from '../core/simulation'
import type { Point } from '../core/types'
import { type Layout, unit, action, cell, diceAt, itemAt } from './layout'
import { die, toy } from './toys'

function glove(c: C, x: number, y: number, angle: number) {
  at(
    c,
    x,
    y,
    () => {
      c.beginPath()
      c.moveTo(-7, 26)
      c.lineTo(-7, 1)
      c.bezierCurveTo(-7, -9, 7, -9, 7, 0)
      c.lineTo(7, 20)
      c.quadraticCurveTo(13, 12, 19, 20)
      c.quadraticCurveTo(27, 15, 31, 25)
      c.quadraticCurveTo(43, 19, 42, 35)
      c.lineTo(39, 52)
      c.quadraticCurveTo(16, 73, 3, 58)
      c.lineTo(-20, 35)
      c.quadraticCurveTo(-23, 21, -7, 30)
      c.closePath()
      draw(c, grad(c, 10, 63, '#fffefa', '#fff3d5', '#e6a866'), ink, 4)
      box(c, 4, 54, 37, 13, 6, '#62baff', ink, 4)
      path(c, [8, 21, 8, 29], '', '#ae744e', 2)
      path(c, [20, 21, 20, 29], '', '#ae744e', 2)
    },
    1.33,
    angle,
  )
}
export function motion(v: View) {
  const elapsed = Math.max(0, v.t - v.guideStart)
  const beat = 0.5 + 0.5 * Math.sin(elapsed * 4.4 * Math.PI)
  const opacity =
    !v.help || v.drag || v.noteLife
      ? 0
      : v.sim.s.level === 1
        ? 1
        : Math.max(0, Math.min(1, (2.2 - elapsed) * 4))
  return { elapsed, beat, opacity, scale: 1 + 0.091 * beat * opacity }
}

type Window = Point & { w: number; h: number }
const frame = (p: Point, w: number, h = w): Window => ({ ...p, w, h })
function plan(v: View) {
  const help = v.help!,
    id = help.id,
    s = v.sim.s,
    u = unit(s)
  const i = s.items.find((i) => i.id === id),
    d = s.dice.find((d) => d.id === id)
  const source = i
    ? frame(itemAt(s, i), i.x < 0 ? 98 : u)
    : d
      ? frame(diceAt(s, d), d.x < 0 ? 114 : u, d.x < 0 ? 128 : u)
      : id === 'buy'
        ? frame({ x: 538, y: 296 }, 100, 115)
        : frame(action, 296, 97)
  const windows: Window[] = [source]
  let goal: Window | undefined
  if (help.to) {
    const a = help.to,
      b = i ? cells({ ...i, ...a }).at(-1)! : a
    goal = frame(cell(s, (a.x + b.x) / 2, (a.y + b.y) / 2), (1 + b.x - a.x) * u, (1 + b.y - a.y) * u)
    windows.push(goal)
  }
  const links: { from: Point; to: Point }[] = []
  const placed = s.dice.filter((o) => o.x >= 0 && o !== d)
  const dice = d && help.to ? [...placed, { ...d, ...help.to }] : id === 'fight' ? placed : []
  for (const die of dice) {
    const from = cell(s, die.x, die.y)
    if (d?.id !== die.id) windows.push(frame({ x: from.x, y: from.y + 6 }, u + 10, u + 23))
    for (const item of s.items) {
      if (item.x < 0) continue
      const tiles = cells(item)
      const t = tiles.find((q) => pointsAt(die, q))
      if (!t) continue
      links.push({ from, to: cell(s, t.x, t.y) })
      for (const q of tiles) windows.push(frame(cell(s, q.x, q.y), u))
    }
  }
  return { i, d, source, goal, windows, links }
}

// Cache only the current cutouts. Overlapping holes remain transparent,
// including the two sides of a double link.
const mask = document.createElement('canvas')
mask.width = 600
mask.height = 760
let signature = ''
function paintMask(c: C, l: Layout, windows: Window[]) {
  const key = JSON.stringify(windows)
  if (key !== signature) {
    signature = key
    const g = mask.getContext('2d', { willReadFrequently: true })!
    g.clearRect(0, 0, 600, 760)
    g.fillStyle = '#170e27'
    g.fillRect(0, 66, 600, 694)
    g.globalCompositeOperation = 'destination-out'
    for (const p of windows) box(g, p.x - p.w / 2 - 1, p.y - p.h / 2 - 1, p.w + 2, p.h + 2, 12, '#000', '')
    g.globalCompositeOperation = 'source-over'
  }
  c.save()
  c.globalAlpha *= 0.62
  c.fillStyle = '#170e27'
  const x = (l.bx - l.ox) / l.scale,
    y = (l.by - l.oy) / l.scale
  c.fillRect(x, y, 600 - 2 * x, -y)
  c.fillRect(x, 760, 600 - 2 * x, -y)
  c.fillRect(x, 0, -x, 760)
  c.fillRect(600, 0, -x, 760)
  c.drawImage(mask, 0, 0)
  c.restore()
}
function pulse(c: C, p: Window, b: number, main = false) {
  const stroke = (inset: number, w: number, color: string) =>
    box(
      c,
      p.x - p.w / 2 + inset,
      p.y - p.h / 2 + inset,
      p.w - inset * 2,
      p.h - inset * 2,
      Math.max(6, Math.min(p.w, p.h) * 0.18 - inset),
      '',
      color,
      w,
    )
  c.save()
  c.globalAlpha *= 0.48 + 0.52 * b
  stroke(-3, 15 + 12 * b, '#25faff38')
  stroke(-3 - 6 * b, 4 + b * 2, '#36fff9')
  c.restore()
  stroke(2, 9, '#63300e')
  stroke(2, main ? 6 : 5, '#ffcf19')
  stroke(3, 2.7, '#fffeca')
  star(c, p.x + p.w * 0.43, p.y - p.h * 0.46, 7 + b * 9, '#fffddd')
  star(c, p.x - p.w * 0.44, p.y + p.h * 0.42, 15 - b * 9, '#fffddd')
}
export function spotlight(c: C, l: Layout, v: View) {
  const { opacity, scale, beat, elapsed } = motion(v)
  if (!opacity) return null
  const { i, d, source, goal, windows, links } = plan(v)
  const phase = (elapsed % 1.6) / 1.6
  const t = 0.5 - 0.5 * Math.cos(Math.min(1, Math.max(0, (phase - 0.17) / 0.58)) * Math.PI)
  const a = source,
    b = goal ?? a
  const mid = { x: (a.x + b.x) / 2 + (d ? -38 : 0), y: (a.y + b.y) / 2 - (d ? 0 : 75) }
  const hand = goal
    ? {
        x: a.x * (1 - t) ** 2 + 2 * mid.x * t * (1 - t) + b.x * t * t,
        y: a.y * (1 - t) ** 2 + 2 * mid.y * t * (1 - t) + b.y * t * t,
      }
    : { x: a.x + (v.help?.id === 'buy' ? -15 : d ? 0 : 76), y: a.y - 7 + beat * 14 }
  c.save()
  // Keep the rules entry, guidance ribbon and Skip legible.
  // The opening king reacts to each drop. Keep the pack masked and the
  // king, both muzzles and the flight path in daylight.
  c.globalAlpha = opacity * (v.sim.s.level === 1 && v.sim.s.wave === 1 ? 0 : 0.26)
  c.fillStyle = '#170e27'
  c.fillRect(0, 0, l.fw, l.fh)
  c.globalAlpha = opacity
  c.translate(l.ox, l.oy)
  c.scale(l.scale, l.scale)
  paintMask(c, l, windows)
  for (const { from: p, to: q } of links) {
    const x = (p.x + q.x) / 2,
      y = (p.y + q.y) / 2
    const angle = Math.atan2(q.y - p.y, q.x - p.x)
    at(
      c,
      x,
      y,
      () => {
        path(c, [-27, 0, 25, 0], '', '#a7580d', 15)
        path(c, [-27, 0, 25, 0], '', '#24fff0', 9 + 4 * beat)
        path(c, [-24, 0, 21, 0], '', '#fffeda', 3)
        arrow(c, 9 + beat * 6, 0, 19, 0, '#fff641', '#a5540d')
      },
      1,
      angle,
    )
    star(c, x - 12 * Math.cos(angle), y - 12 * Math.sin(angle), 6 + beat * 6, '#fff8ae')
  }
  if (goal) {
    box(c, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13, '#0bffe044', '')
    pulse(c, b, 1 - beat)
    c.save()
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.quadraticCurveTo(mid.x, mid.y, b.x, b.y)
    c.setLineDash([6, 15])
    c.lineDashOffset = -elapsed * 118
    c.lineWidth = 10
    c.strokeStyle = '#623207'
    c.stroke()
    c.lineWidth = 6
    c.strokeStyle = '#fff78c'
    c.stroke()
    c.restore()
    arrow(c, b.x, b.y, 27, Math.atan2(b.y - mid.y, b.x - mid.x), '#ffea46', '#7a3306')
  }
  pulse(c, a, beat, true)
  c.globalAlpha *= Math.min(1, (1 - phase) * 7 + 0.25)
  if (goal && t > 0.06) {
    c.save()
    c.globalAlpha *= Math.min(0.84, t * 6)
    if (i) toy(c, i, hand.x, hand.y, 69, v.t * 4, true, true)
    if (d) die(c, d, hand.x, hand.y, 68, v.t, true)
    c.restore()
  }
  oval(c, hand.x + 5, hand.y + 6, 12 + beat * 9, 12 + beat * 9, '#fff35272', '#fff9cc', 3)
  glove(c, hand.x + 6, hand.y + 7, goal ? -0.43 + t * 0.31 : v.help?.id === 'buy' ? 0.47 : -0.8)
  c.restore()
  return {
    id: v.help!.id,
    opacity,
    beat,
    scale,
    phase,
    hand: l.screen(hand),
    source: l.screen(source),
    target: goal ? l.screen(goal) : null,
    links: links.length,
  }
}
