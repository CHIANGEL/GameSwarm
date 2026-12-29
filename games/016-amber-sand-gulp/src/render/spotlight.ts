import type { Route } from '../core/levels'
import type { GameSimulation } from '../core/simulation'
import { clamp, point, type Point, type Ball, type Circle } from '../core/types'
import { arc, down, fill, glow, layer, oval, spark, TAU, type C } from './art'

// The fingertip is the origin. Mirror it at the right edge so the cuff
// stays clear of the map border, including on a four-egg stage.
function glove(c: C, p: Point, press: number, mirror: boolean) {
  c.save()
  c.translate(p.x, p.y)
  const scale = 1.44 - 0.18 * press
  c.scale(mirror ? -scale : scale, scale)
  c.rotate(-0.45 + 0.15 * press)
  c.lineJoin = c.lineCap = 'round'
  const path =
    'M-5 21V2C-5-6 5-6 5 2V12Q10 9 14 13Q20 10 23 16Q30 14 30 23Q31 34 22 43H2L-15 25C-20 18-14 14-9 18Z'
  c.shadowColor = '#290d466e'
  c.shadowBlur = 6
  c.shadowOffsetY = 5
  fill(c, path, '#ffda9b', '#481853', 4.8)
  c.shadowColor = 'transparent'
  fill(c, path, down(c, 0, 43, '#fff', '#fff7ed', '#ffb988'), '#783035', 1.65)
  fill(c, 'M-2 7Q-1 -2 2 0V22L-8 24L-2 19Z', '#fff')
  fill(c, 'M5 12V24Q8 21 5 12M14 12V25Q17 20 14 12M23 16V27Q26 21 23 16', '#a95149')
  fill(
    c,
    'M0 39Q13 43 22 39Q28 38 27 47Q16 53 0 48Q-6 44 0 39',
    down(c, 39, 51, '#fffc9c', '#ffad19', '#ef491a'),
    '#521d50',
    2.6,
  )
  spark(c, 18, 45, 3.7, '#fff')
  c.restore()
}

// A sampled quadratic curve drives both the dashed trail and arc-length
// motion, keeping the finger moving fluidly through unevenly spaced bends.
function trail(points: Point[]) {
  const path = new Path2D()
  const a = [{ ...points[0], length: 0 }]
  path.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    const from = a[a.length - 1],
      control = points[i],
      next = points[i + 1] ?? control
    const to = point((control.x + next.x) / 2, (control.y + next.y) / 2)
    path.quadraticCurveTo(control.x, control.y, to.x, to.y)
    for (let n = 1; n <= 12; n++) {
      const t = n / 12,
        u = 1 - t
      const x = u * u * from.x + 2 * u * t * control.x + t * t * to.x
      const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y
      const prev = a[a.length - 1]
      a.push({ x, y, length: prev.length + Math.hypot(x - prev.x, y - prev.y) })
    }
  }
  const length = a[a.length - 1].length
  return {
    path,
    length,
    at(fraction: number) {
      const d = fraction * length
      let i = 1
      while (i < a.length - 1 && a[i].length < d) i++
      const left = a[i - 1],
        right = a[i],
        t = (d - left.length) / (right.length - left.length || 1)
      return point(left.x + (right.x - left.x) * t, left.y + (right.y - left.y) * t)
    },
  }
}

function focus(c: C, p: Point, r: number, amount: number) {
  c.save()
  c.globalCompositeOperation = 'destination-out'
  c.globalAlpha = amount
  const g = c.createRadialGradient(p.x, p.y, r * 0.78, p.x, p.y, r * 1.28)
  g.addColorStop(0, '#fff')
  g.addColorStop(1, '#fff0')
  oval(c, p.x, p.y, r * 1.28, r * 1.28, g)
  c.restore()
}

// The last egg can still be perched on the original lip (y ≈ 141).
// In that case the next useful cut is right under its shell.
export function lodgedEgg(sim: GameSimulation) {
  return sim.balls.find(
    (b) =>
      b.kind === 'egg' &&
      !b.gone &&
      (b.y > 153 || sim.state.eggs > 0) &&
      !(sim.state.level === 1 && !sim.state.eggs && b.y < 314) &&
      b.y < 530 &&
      Math.hypot(b.vx, b.vy) < 26,
  )
}

function plan(sim: GameSimulation, intro: boolean, stuck?: Ball) {
  const m = sim.map,
    k = sim.route
  const full = m.paths[k]
  const points = stuck
    ? [
        point(stuck.x, stuck.y + stuck.r),
        point(stuck.x * 0.64 + 72, Math.min(535, stuck.y + 106)),
        point(200, 575),
      ]
    : intro
      ? full.slice(0, 3)
      : full
  const origin = points[0],
    end = points[points.length - 1]
  const radius =
    k === 'amber' && !m.split ? 59 : k === 'medium' ? 48 : k === 'egg' || k === 'stone' ? 29 : 37
  const device =
    k === 'stone'
      ? m.plug
      : k === 'medium'
        ? m.mills.find((w) => w.teal)
        : k === 'egg'
          ? null
          : k === 'second'
            ? m.mills[1]
            : m.level === 3
              ? m.pits[0]
              : (m.ring ?? m.mills.find((w) => !w.teal))
  return { origin, end, radius, device, curve: trail(points), stuck: stuck?.id }
}

type GuideFrame =
  | { active: false }
  | {
      active: true
      route: Route
      warning: boolean
      age: number
      dragging: boolean
      maskOpacity: number
      pulse: number
      origin: Point
      radius: number
      scale: number
      device?: Circle | null
      stuck?: number
      hand?: Point | null
      dash?: number
      ring?: number
    }

export class Spotlight {
  private mask = layer(1, 1)
  private active?: ReturnType<typeof plan>
  private snapshot: GuideFrame = { active: false }
  private age = 0
  private amount = 0
  get dim() {
    return this.amount
  }
  get telemetry() {
    return this.snapshot
  }
  reset() {
    if (!this.active) return
    this.active = undefined
    this.age = this.amount = 0
    this.snapshot = { active: false }
  }
  private shade(c: C, sim: GameSimulation, guide: ReturnType<typeof plan>) {
    const m = this.mask
    const { a: s, e: x, f: y } = c.getTransform()
    // Cache the soft-edged cutouts for this stage in screen space.
    const scale = Math.min(1, 1050 / c.canvas.width, 960 / c.canvas.height)
    m.canvas.width = Math.ceil(c.canvas.width * scale)
    m.canvas.height = Math.ceil(c.canvas.height * scale)
    m.fillStyle = '#121242'
    m.fillRect(0, 0, m.canvas.width, m.canvas.height)
    m.setTransform(s * scale, 0, 0, s * scale, x * scale, y * scale)
    const { origin, end, radius, curve, device } = guide
    const { map, route } = sim
    m.save()
    m.globalCompositeOperation = 'destination-out'
    m.lineJoin = m.lineCap = 'round'
    m.strokeStyle = '#fff'
    m.globalAlpha = 0.085
    for (let i = 1; i <= 7; i++) {
      m.lineWidth = i * 12
      m.stroke(curve.path)
    }
    m.restore()
    focus(m, origin, radius + 8, 1)
    if (route === 'egg' && guide.stuck == null) {
      for (const b of sim.balls) if (b.kind === 'egg' && !b.gone) focus(m, b, 39, 1)
    }
    if (route === 'amber' || route === 'second')
      focus(m, route === 'amber' ? map.sources.pearl : map.sources.white, 54, 0.84)
    if (device) focus(m, device, device.r + 12, 0.98)
    focus(m, end, route === 'stone' ? 50 : 70, 0.87)
    focus(m, point(128, 570), sim.state.level <= 2 ? 148 : 111, 0.91)
  }
  update(c: C, sim: GameSimulation, dt: number, enabled: boolean, dragging: boolean, intro: boolean) {
    if (!enabled || sim.state.status !== 'playing' || sim.state.reason) {
      this.reset()
      return
    }
    this.age += dt
    const stuck =
      sim.route === 'egg' &&
      (sim.state.eggs > 0 || this.age > 2.5 || this.active?.stuck != null) &&
      !dragging
        ? lodgedEgg(sim)
        : undefined
    if (!this.active || stuck?.id !== this.active.stuck) {
      this.active = plan(sim, intro, stuck)
      if (!dragging) this.shade(c, sim, this.active)
      this.age = 0
    }
    const strong = 1 - clamp((this.age - 1.85) / 0.6, 0, 1)
    const egg = sim.route === 'egg' && sim.state.level <= 2
    const ramp = egg ? clamp((this.age - 0.24) / 0.48, 0, 1) : 1
    const opacity = dragging
      ? 0
      : ramp * (sim.state.level <= 2 ? 0.36 + 0.1 * strong : 0.18 + 0.35 * strong)
    this.amount = !this.age ? opacity : this.amount + (opacity - this.amount) * (1 - Math.exp(-20 * dt))
    const pulse = 0.5 + 0.5 * Math.cos(TAU * this.age * 2.4)
    this.snapshot = {
      active: true,
      route: sim.route,
      warning: sim.state.level === 3,
      age: this.age,
      dragging,
      maskOpacity: this.amount,
      pulse,
      origin: { ...this.active.origin },
      radius: this.active.radius,
      scale: 1 + 0.072 * pulse,
      device: this.active.device && { ...this.active.device },
      stuck: this.active.stuck,
    }
  }
  scaleFor(b: Ball) {
    if (!this.active || !this.snapshot.active || b.awake || this.amount < 0.18) return 1
    const { x, y } = this.active.origin
    return Math.hypot(b.x - x, b.y - y) < this.active.radius ? this.snapshot.scale : 1
  }
  draw(c: C, mouth: Circle) {
    if (!this.active || !this.snapshot.active) return
    const { curve, origin, radius, device, end } = this.active
    const { dragging, pulse, route } = this.snapshot
    const t = this.age
    if (this.amount > 0.01) {
      c.save()
      c.resetTransform()
      c.globalAlpha = this.amount
      c.drawImage(this.mask.canvas, 0, 0, c.canvas.width, c.canvas.height)
      c.restore()
    }
    c.save()
    c.lineCap = c.lineJoin = 'round'
    const alpha = dragging ? 0.3 : 1
    const phase = (t * 2.4) % 1
    const dash = -t * 59
    c.globalAlpha = alpha
    c.save()
    // Leave the multiplier and remaining pinwheel count readable.
    if (device && route !== 'stone') {
      c.beginPath()
      c.rect(-100, -100, 600, 1000)
      c.moveTo(device.x + 14, device.y)
      c.arc(device.x, device.y, 14, 0, TAU)
      c.clip('evenodd')
    }
    // A warm track with a bright moving core reads over either sand or sky.
    c.strokeStyle = '#ffb32863'
    c.lineWidth = 14 + 5 * pulse
    c.stroke(curve.path)
    c.setLineDash([7, 12])
    c.lineDashOffset = dash
    c.strokeStyle = '#542d55b5'
    c.lineWidth = 8.5
    c.stroke(curve.path)
    c.strokeStyle = pulse > 0.48 ? '#ffffd6' : '#ffe65c'
    c.lineWidth = 4.25 + 1.6 * pulse
    c.stroke(curve.path)
    c.setLineDash([])
    for (const f of curve.length > 170 ? [0.26, 0.69] : [0.58]) {
      const p = curve.at(f),
        q = curve.at(f + 0.015)
      c.save()
      c.translate(p.x, p.y)
      c.rotate(Math.atan2(q.y - p.y, q.x - p.x))
      fill(c, 'M-8 -10 L7 0 L-8 10 L-4 0Z', '#ffffb3', '#a45118', 2)
      c.restore()
    }
    c.restore()
    const cycle = (t / (curve.length < 150 ? 1.55 : 2.18)) % 1
    const travel = clamp((cycle - 0.15) / 0.74, 0, 1)
    const hand = curve.at(travel * travel * (3 - 2 * travel))
    const ring = radius + 4 * pulse
    this.snapshot = { ...this.snapshot, hand: dragging ? null : hand, dash, ring }
    if (!dragging) {
      c.globalAlpha = 0.9 * (1 - phase)
      arc(c, origin.x, origin.y, ring + 7 + phase * 16, 3.5, '#8fffff')
      c.globalAlpha = 0.67 + 0.33 * pulse
      arc(c, origin.x, origin.y, ring, 10, '#ffac3266')
      arc(c, origin.x, origin.y, ring, 5, '#ffe325')
      arc(c, origin.x, origin.y, ring - 1, 2, '#ffffee')
      arc(c, origin.x, origin.y, ring + 7, 3, '#3bfaff')
      for (let i = 0; i < 4; i++) {
        const theta = (i * TAU) / 4 + t * 0.94
        spark(
          c,
          origin.x + Math.cos(theta) * ring,
          origin.y + Math.sin(theta) * ring,
          6 + pulse * 8,
          '#fffbe9',
        )
      }
      if (device && t < 2.4)
        deviceHalo(c, device, pulse, route === 'amber' && this.snapshot.warning === true)
      if (end.y > 530) arc(c, mouth.x, mouth.y, mouth.r + 10 + pulse * 5, 2, '#b3ffff')
      c.globalAlpha = 1
      const downstroke = cycle < 0.15 ? Math.sin((cycle / 0.15) * Math.PI) : 0
      glow(c, hand.x, hand.y, 34, '#fffb7f', '#ffda2800')
      arc(c, hand.x, hand.y, 13 + 3 * pulse, 3, '#fff')
      glove(c, hand, downstroke, origin.x > 312)
    }
    c.restore()
  }
}
function deviceHalo(c: C, p: Circle, pulse: number, warning: boolean) {
  arc(c, p.x, p.y, p.r + 5 + pulse * 6, 3.5, warning ? '#ff715b' : '#7affff')
  arc(c, p.x, p.y, p.r + 5 + pulse * 6, 1.5, '#fff')
}
