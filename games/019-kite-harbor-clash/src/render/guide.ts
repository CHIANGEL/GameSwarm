import { at, clamp, hand, mix, oval, paint, path, sparkle, surface, TAU, type C, type XY } from './art'
import type { GameSimulation } from '../core/simulation'

const lessons = new Map([
  [1, 'Drag blue to gold. Free the whale!'],
  [2, 'Five boosts charge an automatic gust.'],
  [3, 'Drag to gold. Your gust clears raids!'],
  [4, 'HARD! Catch NEXT to block counters.'],
  [5, 'BONUS! Storms launch extra fish.'],
  [6, 'Bigger waves! Watch the wind timer.'],
  [8, 'Three blue rings summon a whale!'],
  [10, 'BOSS! Sink escorts to recharge gusts.'],
  [11, 'Watch for NEXT before the gates swap.'],
  [21, 'Storms boost every third wind!'],
  [31, 'Frost! Both red gates steal five.'],
  [41, 'Split raid! Gust covers the biggest threat.'],
])
export const hasLesson = (level: number) => lessons.has(level)
export const lesson = (g: GameSimulation) => lessons.get(g.level) ?? ''
export const pulse = (t: number) => 0.5 + 0.5 * Math.sin(t * TAU * 2.15)
type Spot = XY & { r: number; aspect?: number }
type Frame = {
  step: string
  mask: number
  light: number
  scale: number
  focus?: Spot
  socket?: XY
  hand?: XY
  dash?: number
}
export class Spotlight {
  private mask = document.createElement('canvas')
  private cutout = ''
  frame: Frame = { step: 'off', mask: 0, light: 0, scale: 1 }

  clear() {
    if (this.frame.step !== 'off') this.frame = { step: 'off', mask: 0, light: 0, scale: 1 }
  }

  // Feather the boundaries on a small layer, leaving the world and HUD at
  // native density. Two close cutouts merge without dark intersections.
  private shade(c: C, w: number, h: number, strength: number, spots: Spot[]) {
    const mask = this.mask
    const shape = w + '/' + h + '/' + JSON.stringify(spots)
    if (shape !== this.cutout) {
      this.cutout = shape
      if (mask.width !== Math.ceil(w / 3)) mask.width = Math.ceil(w / 3)
      if (mask.height !== Math.ceil(h / 3)) mask.height = Math.ceil(h / 3)
      const m = surface(mask)
      m.setTransform(mask.width / w, 0, 0, mask.height / h, 0, 0)
      m.globalCompositeOperation = 'source-over'
      m.clearRect(0, 0, w, h)
      const tint = m.createLinearGradient(0, 0, 0, h)
      tint.addColorStop(0, '#05205283')
      tint.addColorStop(0.57, '#021438d8')
      tint.addColorStop(1, '#000929')
      m.fillStyle = tint
      m.fillRect(0, 0, w, h)
      m.globalCompositeOperation = 'destination-out'
      for (const { x, y, r, aspect = 1 } of spots) {
        m.save()
        m.translate(x, y)
        m.scale(1, aspect)
        const cut = m.createRadialGradient(0, 0, r * 0.89, 0, 0, r * 1.55)
        cut.addColorStop(0, '#000')
        cut.addColorStop(1, '#0000')
        m.fillStyle = cut
        m.fillRect(-r * 2, -r * 2, r * 4, r * 4)
        m.restore()
      }
    }
    c.save()
    c.globalAlpha = strength
    c.drawImage(mask, 0, 0, w, h)
    c.restore()
  }

  private ring(c: C, spot: Spot, t: number, cyan: boolean) {
    const { x, y, r, aspect = 1 } = spot
    const phase = pulse(t)
    const inner = cyan ? '#32ffff' : '#ffcd22'
    const outer = cyan ? '#ffdc31' : '#42fff5'
    at(c, x, y, r / 60)
    c.scale(1, aspect)
    const wave = (t * 2.15) % 1
    const radius = 55 + phase * 6
    c.globalAlpha = 0.8 * (1 - wave)
    oval(c, 0, 0, 58 + 25 * wave, 58 + 25 * wave, undefined, outer, 6 - wave * 4)
    c.globalAlpha = 0.54 + phase * 0.46
    oval(c, 0, 0, radius, radius, undefined, inner + '55', 14)
    oval(c, 0, 0, radius, radius, undefined, inner, 7)
    oval(c, 0, 0, radius - 2, radius - 2, undefined, '#fff', 2.8)
    c.rotate(t * 1.9)
    c.setLineDash([(TAU * 67) / 6, (TAU * 67) / 12])
    oval(c, 0, 0, 67, 67, undefined, outer, 4)
    c.setLineDash([])
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      sparkle(c, radius + 2, 0, 7 + phase * 7, '#fff')
    }
    c.restore()
  }

  reveal(c: C, w: number, h: number, t: number, step: string, focus: Spot, mask: number) {
    this.shade(c, w, h, mask, [focus])
    this.ring(c, focus, t, step === 'whale' || step === 'gust')
    this.frame = { step, mask, focus, light: pulse(t), scale: 1 + pulse(t) * 0.1 }
  }

  drag(
    c: C,
    w: number,
    h: number,
    t: number,
    s: number,
    pin: XY,
    gold: XY,
    next: boolean,
    intro: boolean,
    crown: boolean,
  ) {
    const focus = { ...pin, r: 60 * s }
    const socket = { ...gold, r: 62 * s, aspect: 0.64 }
    const light = pulse(t)
    const mask = intro ? 0.59 : next ? 0.27 : 0.4
    const spots: Spot[] = [focus, socket]
    if (crown) spots.push({ x: w / 2, y: h * 0.439, r: Math.min(w * 0.33, h * 0.2), aspect: 0.82 })
    this.shade(c, w, h, mask, spots)
    const dx = gold.x - pin.x
    const arc = 4 * s * Math.min(79, Math.abs(dx) / (4 * s))
    const a = new Path2D()
    a.moveTo(pin.x, pin.y)
    a.quadraticCurveTo(pin.x + dx / 2, (gold.y + pin.y - arc) / 2, gold.x, gold.y)
    const dash = -t * s * 125
    c.save()
    paint(c, a, undefined, '#0527588c', 13 * s)
    c.setLineDash([18 * s, 13 * s])
    c.lineDashOffset = dash
    paint(c, a, undefined, '#ffac19', 9 * s)
    paint(c, a, undefined, '#ffffec', 5 * s)
    c.restore()
    this.ring(c, focus, t, true)
    this.ring(c, socket, t, false)
    // Hold both endpoints for part of the loop. The glove turns inward at
    // the edge, so its fingertip always lands exactly on the gold socket.
    const phase = (t / (next ? 0.86 : 1.62)) % 1
    const u = (1 - Math.cos(Math.PI * clamp((phase - 0.19) / 0.56))) / 2
    const tip = { x: mix(pin.x, gold.x, u), y: mix(pin.y, gold.y, u) - arc * u * (1 - u) }
    const size = s * (0.98 - 0.09 * Math.cos(phase * TAU * 2))
    const sign = gold.x > pin.x ? 1 : -1
    at(c, gold.x, gold.y - s * (65 + 8 * light), s)
    path(c, 'M-20 -10H-8V-30H8V-10H20L0 12Z', '#ffce24', '#914412', 8)
    path(c, 'M-20 -10H-8V-30H8V-10H20L0 12Z', undefined, '#fff9bf', 4)
    c.restore()
    const room = sign > 0 ? tip.x : w - tip.x
    const edge = clamp((145 * size - room) / (62 * size))
    const floor = clamp((tip.y + 120 * size - h + 8) / (70 * size))
    const turn = mix(-0.75 * floor, 0.65, edge)
    const k = Math.min(size, (h - tip.y - 5) / (119 + turn * 64))
    at(c, tip.x, tip.y, k)
    c.globalAlpha = clamp((1 - phase) * 9)
    c.scale(-sign, 1)
    c.rotate(turn)
    hand(c)
    c.restore()
    this.frame = {
      step: next ? 'next' : 'drag',
      focus,
      socket,
      light,
      scale: 1 + 0.1 * light,
      mask,
      hand: tip,
      dash,
    }
  }
}
