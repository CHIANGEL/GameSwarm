import type { Impact, Point } from '../core/types'
import { type Ctx, cream, disc, glint, gold, label, navy, note, path, tau } from './draw'
import { colors } from './pieces'

interface Shard extends Point {
  vx: number
  vy: number
  spin: number
  color: string
  radius: number
  life: number
  kind: number
}
interface Toast extends Point {
  text: string
  color: string
  life: number
}
export class Juice {
  stars: number[] = []
  keys: number[] = []
  kick = 0
  shake = 0
  drop = 0
  flash = 0
  private particles: Shard[] = []
  private toasts: Toast[] = []
  private lastLaunch = -1

  update(dt: number, launched: number) {
    for (const array of [this.stars, this.keys]) array.forEach((v, i) => (array[i] = Math.max(0, v - dt * 4)))
    this.kick = Math.max(0, this.kick - 100 * dt)
    if (launched !== this.lastLaunch && launched >= 0) this.kick = 9
    this.lastLaunch = launched
    this.shake = Math.max(0, this.shake - 36 * dt)
    this.drop = Math.max(0, this.drop - 5 * dt)
    this.flash = Math.max(0, this.flash - 2 * dt)
    this.particles = this.particles.filter((p) => {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 840 * dt
      return p.life > 0
    })
    this.toasts = this.toasts.filter((p) => {
      p.life -= dt
      p.y -= 92 * dt
      return p.life > 0
    })
  }

  impact(e: Impact) {
    const { type, x, y, target } = e
    if (type === 'drop') {
      this.drop = 1
      return
    }
    if (type === 'fire') {
      this.kick = 10
      return
    }
    if (type === 'fail' || type === 'win') return
    const key = ['hit', 'break', 'armor', 'boss'].includes(type)
    if (key) this.keys[target] = 1
    else if (target >= 0) this.stars[target] = 1
    if (type === 'refresh') {
      this.flash = 1
      this.stars = Array(10).fill(1)
    }
    const big = ['refresh', 'gold', 'break', 'bolt', 'boss'].includes(type)
    if (big) this.shake = type === 'break' ? 2.2 : 4
    const message = (
      {
        star: '2× POWER!',
        note: '+3 BALLS',
        refresh: 'REFRESH!',
        gold: 'GOLD RUSH!',
        bolt: 'ZAP!',
        boss: 'CRACK!',
      } as Record<string, string>
    )[type]
    if (message && !this.toasts.some((t) => t.text === message && t.life > 0.36)) {
      const tx = Math.min(575, Math.max(185, x))
      this.toasts = this.toasts.filter((t) => Math.abs(t.x - tx) > 156 || Math.abs(t.y - y + 45) > 47)
      this.toasts.push({
        text: message,
        x: tx,
        y: y - 46,
        color: type === 'note' ? '#65ffb4' : type === 'refresh' ? '#93ffff' : gold,
        life: 0.78,
      })
    }
    const count = big ? 20 : type === 'bounce' ? 2 : 5
    for (let i = 0; i < count; i++) {
      const a = Math.random() * tau,
        v = (0.3 + Math.random()) * (big ? 330 : 170)
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 110,
        life: (0.32 + Math.random() * 0.35) * (big ? 1 : 0.6),
        color: key ? colors[e.color] : gold,
        spin: Math.random() * 14 - 7,
        radius: (0.6 + Math.random()) * (big ? 10 : 5),
        kind: i % 5 === 0 ? 1 : i % 7 === 0 && big ? 2 : type === 'break' ? 3 : 0,
      })
    }
    if (this.particles.length > 245) this.particles.splice(0, this.particles.length - 245)
  }

  paint(c: Ctx) {
    c.save()
    for (const p of this.particles) {
      c.globalAlpha = Math.min(1, p.life * 4)
      const r = p.radius * c.globalAlpha
      if (p.kind === 1) glint(c, p.x, p.y, r * 1.5)
      else if (p.kind === 2) note(c, p.x, p.y, r * 3, p.color)
      else if (p.kind === 3) {
        c.save()
        c.translate(p.x, p.y)
        c.rotate(p.spin * p.life)
        c.scale(r, r)
        path(c, 'M-1 -.4L-.4 -1L.9 -.6L.5 .9L-.7 .7Z', p.color, '#fff9', 0.12)
        path(c, 'M-.7 -.34L-.4 -.7L.15 -.56', null, cream, 0.17)
        c.restore()
      } else disc(c, p.x, p.y, r * 0.6, p.color, cream, 1)
    }
    for (const p of this.toasts) {
      c.save()
      c.translate(p.x, p.y)
      c.rotate(-0.12)
      c.globalAlpha = Math.min(1, p.life * 3)
      label(c, p.text, 0, 0, 36 + 6 * Math.sin(p.life * 12), p.color, navy, 7, 194)
      c.restore()
    }
    c.restore()
  }
}
