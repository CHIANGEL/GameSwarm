import type { Effect, Impact, Point } from '../core/types'
import { type Ctx, cream, disc, gold, label, navy, tau } from './draw'
import { type Fleck, colors, effectSprite, hitFlash, protectCounters } from './pieces'

const LIMIT = 160
const AQUA = '#85ffff'
const MINT = '#65ffb4'
const rainbow = [AQUA, '#ff82de', gold, MINT]
const messages: Partial<Record<Effect, string>> = {
  star: '2× POWER!',
  note: '+3 BALLS',
  refresh: 'REFRESH!',
  gold: 'GOLD RUSH!',
  bolt: 'ZAP!',
  boss: 'CRACK!',
}

interface Shard extends Point {
  vx: number
  vy: number
  angle: number
  spin: number
  color: string
  radius: number
  life: number
  kind: Fleck
}
interface Wave extends Point {
  color: string
  life: number
  duration: number
  radius: number
  smash: boolean
  bloom: boolean
  refresh: boolean
  accent: boolean
}
interface Toast {
  x: number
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
  private live = 0
  private peak = 0
  private waves: Wave[] = []
  private toasts: Toast[] = []
  private spray = 48
  private breaks = 0
  private lastLaunch = -1
  private shakeDelay = 0
  private comboGlow = 0

  getStats() {
    return {
      particles: this.live,
      peakParticles: this.peak,
      particleLimit: LIMIT,
      activeFlashes: this.keys.filter((v) => hitFlash(v) > 0).length,
      activeKeys: this.keys.filter((v) => v > 0).length,
      activeStars: this.stars.filter((v) => v > 0).length,
      waves: this.waves.length,
      toasts: this.toasts.length,
      shake: this.shake,
      flash: this.flash,
      kick: this.kick,
      comboGlow: this.comboGlow,
    }
  }

  update(dt: number, launched: number) {
    this.stars.forEach((v, i) => (this.stars[i] = Math.max(0, v - dt / 0.38)))
    this.keys.forEach((v, i) => (this.keys[i] = Math.max(0, v - dt / 0.3)))
    this.kick = Math.max(0, this.kick - 120 * dt)
    // The newest ball can leave first. A decreasing id is never a launch.
    if (launched > this.lastLaunch) this.kick = Math.max(this.kick, 9)
    this.lastLaunch = launched
    this.shake = Math.max(0, this.shake - 21 * dt)
    this.shakeDelay = Math.max(0, this.shakeDelay - dt)
    this.drop = Math.max(0, this.drop - 5 * dt)
    this.flash = Math.max(0, this.flash - 2 * dt)
    this.comboGlow = Math.max(0, this.comboGlow - 4 * dt)
    this.spray = Math.min(48, this.spray + 240 * dt)

    // A packed live prefix doubles as the free list. Reuse expired slots even
    // during accelerated volleys, without shifting or rebuilding the array.
    for (let i = this.live - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) {
        this.particles[i] = this.particles[--this.live]
        this.particles[this.live] = p
        continue
      }
      p.x += p.vx * dt
      p.y += (p.vy + 420 * dt) * dt
      p.vy += 840 * dt
      p.angle += p.spin * dt
    }
    for (let i = this.waves.length - 1; i >= 0; i--)
      if ((this.waves[i].life -= dt) <= 0) this.waves.splice(i, 1)
    for (let i = this.toasts.length - 1; i >= 0; i--)
      if ((this.toasts[i].life -= dt) <= 0) this.toasts.splice(i, 1)
  }

  impact(e: Impact) {
    const { type, x, y, target, combo } = e
    if (type === 'drop') {
      this.drop = 1
      return
    }
    if (type === 'fire' || type === 'launch') {
      if (type === 'fire') this.breaks = 0
      this.kick = type === 'fire' ? 10 : 9
      return
    }
    if (type === 'fail' || type === 'win') return

    const key = type === 'hit' || type === 'break' || type === 'armor' || type === 'boss'
    const refresh = type === 'refresh'
    const burst = refresh || type === 'break' || type === 'boss' || type === 'gold' || type === 'bolt'
    // Highlight the first actual breaks in each volley. Later impacts keep
    // the smaller particle budget so the remaining HP is still readable.
    const smash = type === 'break' && ++this.breaks <= 5
    const bounce = type === 'bounce'
    const accent = key && type !== 'armor' && combo >= 5 && combo % 5 === 0
    if (key) {
      // A cluster of contacts should still allow the key to rebound and dim.
      if (!burst && this.keys[target] > 0.58) return
      this.keys[target] = 1
      if (accent) this.comboGlow = 1
    } else if (!bounce && type !== 'gold' && target >= 0) this.stars[target] = 1
    if (refresh) {
      this.flash = 1
      for (let i = 0; i < 10; i++) this.stars[i] = 1
    }

    // Bound displacement, and leave quiet frames between ordinary hits.
    if (!bounce && (burst || this.shakeDelay <= 0)) {
      const strength = refresh ? 4 : type === 'break' ? 2.5 : burst ? 3.3 : accent ? 2 : 1.35
      this.shake = Math.max(this.shake, strength)
      this.shakeDelay = 0.095
    }
    const tint = refresh || type === 'bolt' ? AQUA : type === 'note' ? MINT : gold
    const color = key ? (type === 'boss' ? colors[5] : colors[e.color]) : tint
    const message = messages[type]
    if (message) this.pop(x, message, tint)

    if (!bounce && this.waves.length < (refresh ? 16 : burst ? 14 : 10)) {
      const duration = smash ? 0.46 : refresh ? 0.46 : burst ? 0.29 : 0.19
      this.waves.push({
        x,
        y,
        duration,
        life: duration,
        refresh,
        accent,
        smash,
        bloom: !key || type === 'break',
        color: accent ? gold : color,
        radius: smash ? 134 : refresh ? 139 : burst ? 93 : accent ? 81 : 64,
      })
    }

    // Reserve the last slots for breakage and rainbow refills. Wall sparks
    // share a real-time budget with ordinary hits, independent of game speed.
    const ceiling = refresh ? LIMIT : burst ? LIMIT - 24 : LIMIT - 56
    const wanted = refresh ? 28 : burst ? 18 : bounce ? 2 : accent ? 10 : 6
    const count = Math.min(ceiling - this.live, wanted, burst ? LIMIT : Math.floor(this.spray))
    if (count <= 0) return
    if (!burst) this.spray -= count
    const start = Math.random() * tau
    for (let i = 0; i < count; i++) {
      const a = start + ((i + 0.5 * Math.random()) * tau) / count
      const dx = Math.cos(a),
        dy = Math.sin(a)
      const speed = (0.38 + Math.random() * 0.92) * (smash ? 395 : burst ? 318 : 184)
      const offset = key && type !== 'break' ? 35 : burst ? 6 + Math.random() * 16 : 5
      const kind =
        bounce || i % 4 === 0
          ? 'spark'
          : (accent || !key) && i % 5 === 1
            ? 'note'
            : key && i % 2
              ? 'chip'
              : 'drop'
      const p = (this.particles[this.live] ??= {} as Shard)
      this.live++
      p.x = x + dx * offset
      p.y = y + dy * offset
      p.vx = dx * speed
      p.vy = dy * speed - (burst ? 118 : 72)
      p.angle = kind === 'note' || kind === 'spark' ? 0 : a
      p.spin = (Math.random() - 0.5) * (kind === 'chip' ? 19 : 4)
      p.life = (0.68 + 0.32 * Math.random()) * (burst ? 0.55 : bounce ? 0.16 : 0.29)
      p.color = refresh
        ? rainbow[i % rainbow.length]
        : accent || (combo >= 12 && kind === 'spark')
          ? gold
          : color
      p.radius =
        (0.68 + Math.random() * 0.6) * (smash ? (kind === 'chip' ? 25 : 17) : burst ? 14 : bounce ? 5 : 7)
      p.kind = kind
    }
    this.peak = Math.max(this.peak, this.live)
  }

  private pop(x: number, text: string, color: string) {
    // Two fixed lanes between the peg banks keep words off HP and the combo HUD.
    const lane = x < 378 ? 233 : 523
    if (this.toasts.some((t) => t.text === text && t.life > 0.28)) return
    const slot = this.toasts.find((t) => t.x === lane)
    if (slot) {
      if (slot.text === messages.refresh && slot.life > 0.22) return
      slot.text = text
      slot.color = color
      slot.life = 0.72
    } else this.toasts.push({ x: lane, text, color, life: 0.72 })
  }

  paint(c: Ctx) {
    const active = this.live > 0 || this.waves.length > 0
    if (!active && !this.toasts.length) {
      protectCounters(c, this.drop, false)
      return
    }
    c.save()
    protectCounters(c, this.drop, active)
    const alpha = c.globalAlpha
    for (const w of this.waves) {
      const k = w.life / w.duration
      const r = 35 + (w.radius - 35) * (1 - k * k)
      if (w.bloom && k > 0.46) {
        const size = r * (w.smash ? 3.2 : 2.45)
        c.globalAlpha = alpha * (k - 0.46) * 1.8
        c.drawImage(effectSprite('bloom', w.color), w.x - size / 2, w.y - size / 2, size, size)
      }
      c.globalAlpha = alpha * k
      disc(c, w.x, w.y, r, null, w.color, 2 + k * (w.refresh ? 10 : 5))
      disc(c, w.x, w.y, r - 2, null, cream, 1 + k * 2)
      if (w.smash) {
        disc(c, w.x, w.y, r + 7, null, gold, 3 + k * 6)
        disc(c, w.x, w.y, r * 0.69, null, cream, 1 + k * 6)
      }
      if (w.refresh || w.accent || w.smash) {
        disc(c, w.x, w.y, r * 0.78, null, w.refresh ? '#ff9bfc' : gold, 1 + k * 4)
        const spark = effectSprite('spark', w.color)
        for (let i = 0; i < 6; i++) {
          const a = (i * tau) / 6 + k
          const size = w.smash ? 25 + 42 * k : 13 + 22 * k
          c.drawImage(spark, w.x + r * Math.cos(a) - size / 2, w.y + r * Math.sin(a) - size / 2, size, size)
        }
      }
    }
    for (let i = 0; i < this.live; i++) {
      const p = this.particles[i]
      const fade = Math.min(1, p.life * 6)
      const r = p.radius * fade
      if (r < 0.7) continue
      c.globalAlpha = alpha * fade
      const img = effectSprite(p.kind, p.color)
      if (p.kind === 'spark') c.drawImage(img, p.x - r, p.y - r, 2 * r, 2 * r)
      else {
        c.save()
        c.translate(p.x, p.y)
        c.rotate(p.angle)
        c.drawImage(img, -r, -r, 2 * r, 2 * r)
        c.restore()
      }
    }
    for (const p of this.toasts) {
      const age = 0.72 - p.life
      const scale = 1 + 0.25 * Math.sin(Math.min(1, age * 5) * Math.PI)
      c.save()
      c.translate(p.x, 863 - 19 * (1 - Math.exp(-age * 5)))
      c.rotate(-0.06)
      c.scale(scale, scale)
      c.globalAlpha = alpha * Math.min(1, p.life * 4)
      label(c, p.text, 0, 0, 32, p.color, navy, 7, 155)
      c.restore()
    }
    c.restore()
  }
}
