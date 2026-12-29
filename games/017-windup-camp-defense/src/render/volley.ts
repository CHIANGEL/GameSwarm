import { FLIGHT } from '../core/simulation'
import type { Bug, CoreState, GameEvent, Kind, Point } from '../core/types'
import { type C, at, gear, grad, ink, oval, path, star, TAU } from './paint'
import { slime, trail } from './field'

export const road = (p: number) => trail(0.37 + 0.63 * p)
const mounts: Record<string, Point> = {
  cannon: { x: 239, y: 461 },
  fan: { x: 385, y: 318 },
  coil: { x: 356, y: 418 },
  frost: { x: 270, y: 335 },
}
export const spot = (kind: Kind) => mounts[kind]
const palette: Record<string, string[]> = {
  cannon: ['#ff7521', '#ffdc2e', '#fffad2'],
  fan: ['#68e739', '#fff441', '#ffffff'],
  coil: ['#c568fc', '#ffb0fe', '#ffffcb'],
  frost: ['#009eff', '#4ff6ff', '#ffffff'],
}
type Shot = { from: Point; to: Point; kind: Kind; id: number; time: number; age: number; lane: number }
type Flash = { at: Point; age: number; kind: Bug; dead: boolean; crit: boolean }
type Chip = Point & {
  vx: number
  vy: number
  age: number
  life: number
  size: number
  tint: string
  spark: boolean
}

export function projectile(c: C, sh: Pick<Shot, 'from' | 'to' | 'kind' | 'lane'>, f: number) {
  const { kind, from, to } = sh
  const dx = to.x - from.x,
    dy = to.y - from.y
  const [edge, core, highlight] = palette[kind]
  const a = Math.atan2(dy, dx)
  // Alternate barrels separate consecutive rounds, rejoining at the live target.
  const arc = sh.lane * 13 * Math.sin(f * Math.PI)
  c.save()
  c.translate(from.x + dx * f - Math.sin(a) * arc, from.y + dy * f + Math.cos(a) * arc)
  c.rotate(a)
  const len = Math.min(75, Math.hypot(dx, dy) * 0.34)
  path(c, [-len, 0, -18, -5, -32, -12, 5, -5, 5, 5, -40, 11, -23, 4], edge, '')
  path(c, [-len * 0.75, 0, -8, -4, 0, 0, -8, 5], highlight, '')
  if (kind === 'cannon') {
    oval(c, 0, 0, 18, 9, grad(c, -9, 9, '#fffedf', '#eea466', '#b65222'), ink, 2)
    path(c, [7, -9, 20, 0, 7, 9], '#ff4815', ink, 1.5, true)
    path(c, [-8, -7, -8, 7], '', '#fffeea', 4)
  } else if (kind === 'fan') gear(c, 0, 0, 15, f * 5)
  else {
    path(c, [-18, 0, 0, -11, 18, 0, 0, 11], core, ink, 2, true)
    path(c, [-10, 0, 3, -7, 7, -1], highlight, '')
    star(c, 1, 0, 10, highlight)
  }
  c.restore()
}

// The core resolves every hit in four ticks. Interpolate the visible trails
// in real time, so a 4x burst cannot skip from the muzzle to the target in one frame.
export class Volley {
  private rounds: Shot[] = []
  private flashes = new Map<number, Flash>()
  private chips: Chip[] = []
  private peakChips = 0
  private peakRounds = 0
  private impacts = 0
  private shake = 0
  private peakShake = 0

  private recoil: Record<string, number> = {}
  stats() {
    return {
      projectiles: this.rounds.length,
      peakProjectiles: this.peakRounds,
      fragments: this.chips.length,
      peakFragments: this.peakChips,
      flashes: this.impacts,
      activeFlashes: this.flashes.size,
      shake: this.shake,
      peakShake: this.peakShake,
    }
  }
  private kick(strength: number) {
    this.shake = Math.max(this.shake, strength)
    this.peakShake = Math.max(this.shake, this.peakShake)
  }
  private burst(p: Point, count: number, colors: string[], power: number) {
    // A hard budget covers 4x speed, boss splits and simultaneous area damage.
    const n = Math.min(count, 220 - this.chips.length)
    for (let i = 0; i < n; i++) {
      const a = (TAU * (i + Math.random())) / n,
        speed = (105 + Math.random() * 235) * power
      this.chips.push({
        x: p.x,
        y: p.y,
        vx: speed * Math.cos(a),
        vy: speed * Math.sin(a) - 56,
        age: 0,
        life: 0.17 + Math.random() * 0.22,
        size: (4 + Math.random() * 7) * power,
        tint: colors[i % colors.length],
        spark: i % 3 === 2,
      })
    }
    this.peakChips = Math.max(this.peakChips, this.chips.length)
  }
  event(e: GameEvent, s: CoreState, p: Point) {
    if (e.type === 'hurt' || e.type === 'block') this.kick(5)
    if (!e.id || !e.bug) return
    const kind = s.items.find((i) => i.id === e.id)!.kind
    if (e.type === 'shoot') {
      const pos = spot(kind)
      const lane = s.shots % 2 ? 1 : -1
      this.recoil[kind] = 1
      this.kick(0.65)
      this.rounds.push({
        kind,
        from: { x: pos.x + (kind === 'fan' ? 24 : 45), y: pos.y - 12 + lane * 6 },
        to: p,
        id: e.enemyId,
        time: s.elapsedSec,
        age: -1,
        lane,
      })
      this.peakRounds = Math.max(this.peakRounds, this.rounds.length)
      return
    }
    const dead = e.type === 'kill',
      boss = e.bug === 'boss'
    const previous = this.flashes.get(e.enemyId)
    if (dead || !previous || previous.age > 0.128) {
      this.impacts++
      this.flashes.set(e.enemyId, { at: p, age: 0, kind: e.bug, dead, crit: e.crit })
      this.kick(dead ? (boss ? 5 : 3.2) : e.crit ? 2.35 : 1.35)
      const tints = dead
        ? e.bug === 'armor'
          ? ['#738aca', '#ffffff', '#ffc42b']
          : ['#c865ff', '#ffdd31', '#fffaa8', '#fa8a17']
        : palette[kind]
      this.burst(p, dead ? (boss ? 60 : 25) : e.crit ? 14 : 8, tints, dead ? (boss ? 1.8 : 1.3) : 1)
    } else if (!previous.dead && this.chips.length < 145) this.burst(p, 3, palette[kind], 0.8)
  }
  begin(c: C, t: number, dt: number) {
    this.shake *= Math.exp(-dt * 13)
    if (this.shake < 0.02) this.shake = 0
    c.translate(Math.sin(109 * t) * this.shake, Math.cos(89 * t) * this.shake * 0.8)
  }
  kickback(k: Kind, dt: number) {
    const r = this.recoil[k] ?? 0
    this.recoil[k] = Math.max(0, r - dt * 14)
    return r
  }
  flash(id: number) {
    const hit = this.flashes.get(id)
    return hit ? Math.max(0, 1 - hit.age * 12) : 0
  }
  paint(c: C, s: CoreState, theme: number, t: number, dt: number, speed: number) {
    let next = 0
    const duration = Math.max(0.067, FLIGHT / speed)
    for (const sh of this.rounds) {
      sh.age = sh.age < 0 ? (s.elapsedSec - sh.time) / speed : sh.age + dt
      const f = sh.age / duration
      if (f >= 1 - 1e-8) continue
      const target = s.enemies.find((e) => e.id === sh.id)
      if (target) sh.to = road(target.p)
      projectile(c, sh, Math.min(1, f + 0.045))
      this.rounds[next++] = sh
    }
    this.rounds.length = next
    for (const [id, h] of this.flashes) {
      const live = s.enemies.find((e) => e.id === id)
      const p = live ? road(live.p) : h.at
      const f = h.age / (h.dead ? 0.24 : 0.15)
      const r = (h.kind === 'boss' ? 56 : 31) * (0.74 + f * 0.91)
      if (f < 1) {
        c.save()
        if (h.dead && f < 0.45) {
          c.globalAlpha = 1 - f * 2.2
          at(c, p.x, p.y, () => slime(c, 0, 0, h.kind, t, 1 - f * 1.6, theme), 1 + f * 0.5)
        }
        c.globalAlpha = (1 - f) * (h.dead || h.crit ? 0.94 : 0.64)
        if (h.crit || h.dead) {
          oval(c, p.x, p.y, r, r, '', h.dead ? '#fffdd4' : '#ffdd36', 6 * (1 - f))
        }
        at(
          c,
          p.x,
          p.y,
          () => {
            star(c, 0, 0, r * 1.44, '#ffbc25')
            star(c, 0, 0, r * 1.21, '#ffffeb')
          },
          1 - f,
          0.4 + f,
        )
        c.restore()
      }
      h.age += dt
      if (h.age > 0.25) this.flashes.delete(id)
    }
    next = 0
    c.save()
    for (const a of this.chips) {
      a.age += dt
      if (a.age > a.life) continue
      this.chips[next++] = a
      const t = a.age,
        f = t / a.life,
        x = a.x + t * a.vx,
        y = a.y + t * a.vy + 260 * t * t,
        size = a.size * (1 - 0.66 * f)
      c.globalAlpha = Math.min(1, (1 - f) * 4)
      if (a.spark) star(c, x, y, size * 1.35, a.tint)
      else {
        c.save()
        c.translate(x, y)
        c.rotate(f * 6 + a.vx)
        c.fillStyle = '#68320d'
        c.fillRect(-size * 0.57, -size * 0.5, size * 1.3, size * 1.45)
        c.fillStyle = a.tint
        c.fillRect(-size * 0.5, -size * 0.45, size * 1.05, size * 1.08)
        c.fillStyle = '#fff9'
        c.fillRect(-size * 0.45, -size * 0.44, size * 0.9, size * 0.32)
        c.restore()
      }
    }
    c.restore()
    this.chips.length = next
  }
}
