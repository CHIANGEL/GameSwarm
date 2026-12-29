/// <reference types="vite/client" />
import { GameSimulation, TAU, RING, dist } from '../core/simulation'
import type { GameEvent, Point, Anchor, Mob } from '../core/types'
import { Guidance, pulse } from './guidance'
import { paintSky } from './sky'
import { king, prepareRegalia } from './regalia'

export const FINALE_SECONDS = 1.04
type Brush = CanvasRenderingContext2D
// Reserve separate slots for silhouettes and shock waves so that a room clear
// cannot starve the next hit. Only the active prefix of each pool is iterated.
class Particle {
  x = 0
  y = 0
  t = 0
  life = 0
  size = 0
  angle = 0
  speed = 0
  kind = ''
  color = ''
}

class Pool {
  private cursor = 0
  count = 0
  readonly items: Particle[]
  constructor(readonly limit: number) {
    this.items = Array.from({ length: limit }, () => new Particle())
  }
  add(at: Point, kind: string, size: number, life: number, speed = 0, angle = 0, color = '') {
    const f = this.items[this.count < this.limit ? this.count++ : this.cursor++ % this.limit]
    f.x = at.x
    f.y = at.y
    f.kind = kind
    f.t = 0
    f.life = life
    f.size = size
    f.speed = speed
    f.angle = angle
    f.color = color
    return f
  }
  remove(i: number) {
    const f = this.items[i]
    this.items[i] = this.items[--this.count]
    this.items[this.count] = f
  }
}

function mobArt(kind: Mob['kind'] = 'pink', variant = 0) {
  if (kind === 'elite') return 'elite' + variant
  return kind === 'pink' ? 'slime' : kind === 'small' ? 'slime2' : kind
}
const chips = ['ruby', 'sun', 'ice', 'lilac', 'lime']
const flashArt = (c: Brush, id: string, x: number, y: number, size: number, h = size) =>
  sprite(c, 'white-' + id, x, y, size, h)

function prepareImpact() {
  // Bake alpha masks once. Reuse the king's live pose for every attachment.
  for (const id of Object.keys(mip)) {
    if (!/^(slime2?|bee|jelly|elite\d|fan\d|whale\d|visor|diadem)$/.test(id)) continue
    const src = mip[id][0]
    stamp('white-' + id, Math.min(src.width, id.startsWith('whale') ? 320 : 144), (c) => {
      c.drawImage(src, -50, -50, 100, 100)
      c.globalCompositeOperation = 'source-in'
      c.fillStyle = 'white'
      c.fillRect(-50, -50, 100, 100)
    })
  }
  const hues = ['#ff458d', '#ffbb18', '#12e6ff', '#aa68ff', '#85f568']
  chips.forEach((id, i) =>
    stamp(id, 48, (c) => {
      path(c, 'M-45 7L-8 -33L44 -15L23 23L-12 32Z', hues[i], '#40195066', 5)
      path(c, 'M-41 5L-8 -32L42 -15L-5 -7Z', '#fffbc9')
      path(c, 'M-5 -7L23 23L-12 32Z', '#3c148f44')
    }),
  )
  for (const cool of [false, true]) {
    const hue = cool ? '#0deaff' : '#ffb412'
    stamp(cool ? 'ion' : 'dart', 192, (c) => {
      const g = c.createLinearGradient(-50, 0, 34, 0)
      g.addColorStop(0, hue + '00')
      g.addColorStop(1, hue)
      path(c, 'M-50 0L27 -12L48 0L27 12Z', g)
      path(c, 'M-34 0L30 -4L42 0L30 4Z', '#ffffed')
      path(c, 'M15 -11Q31 -9 48 0Q31 9 15 11L26 0Z', hue, cool ? '#1763a4' : '#b45617', 1.9)
      path(c, 'M19 -8L45 0L19 8L29 0Z', '#fffee5')
    })
  }
  stamp('streak', 128, (c) => {
    const g = c.createLinearGradient(-50, 0, 48, 0)
    g.addColorStop(0, '#ffc32200')
    g.addColorStop(0.73, '#ffde53df')
    g.addColorStop(1, 'white')
    path(c, 'M-50 0Q38 -19 49 0Q38 19 -50 0Z', g)
    path(c, 'M-18 0L43 -3L50 0L43 3Z', '#ffffdf')
  })
}
const urls = import.meta.glob('./*.svg', { query: '?url', import: 'default', eager: true }) as Record<
  string,
  string
>
// Keep sprite readback, mip levels and the canvas on the same raster path.
// This also avoids hundreds of software GPU transfers on SwiftShader.
const mip: Record<string, HTMLCanvasElement[]> = {}
let pixels = 1
const gold = '#fff7a2'
function stamp(name: string, size: number, draw: (c: Brush) => void) {
  const img = document.createElement('canvas')
  img.width = img.height = size
  const c = img.getContext('2d', { willReadFrequently: true })!
  c.translate(size / 2, size / 2)
  c.scale(size / 100, size / 100)
  draw(c)
  // Pre-filter sprite sheets for small screens instead of aliasing tiny details.
  const levels = (mip[name] = [img])
  while (size >= 74) {
    size = Math.floor(size / 2)
    const mini = document.createElement('canvas')
    mini.width = mini.height = size
    mini
      .getContext('2d', { willReadFrequently: true })!
      .drawImage(levels[levels.length - 1], 0, 0, size, size)
    levels.push(mini)
  }
}
function circle(c: Brush, x: number, y: number, r: number, fill?: string | CanvasGradient) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  } else c.stroke()
}
function path(c: Brush, d: string, color: string | CanvasGradient, stroke?: string, width = 1) {
  const p = new Path2D(d)
  c.fillStyle = color
  c.fill(p)
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(p)
  }
}
function shine(c: Brush, r: number, color: string) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  circle(c, 0, 0, r, g)
}
export async function prepare() {
  await Promise.all(
    Object.entries(urls).map(async ([key, url]) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = url
      await img.decode()
      const name = key.slice(2, -4)
      stamp(name, name === 'lion' || name === 'king' ? 480 : 208, (c) =>
        c.drawImage(img, -50, -50, 100, 100),
      )
    }),
  )
  prepareRegalia(stamp, mip, path, circle)
  // The rotating ring once needed nine separate shadow blurs per anchor per frame.
  for (const lit of [true, false])
    stamp(lit ? 'bound-ring' : 'free-ring', 556, (c) => {
      c.scale(100 / 278, 100 / 278)
      c.strokeStyle = lit ? '#ffec64' : '#fffde3'
      c.lineWidth = 4
      c.shadowColor = '#fcb637'
      c.shadowBlur = 12
      for (let i = 0; i < 4; i++) {
        c.rotate(TAU / 4)
        c.beginPath()
        c.arc(0, 0, RING, 0.19, Math.PI / 2 - 0.19)
        c.stroke()
        path(c, 'M91 0 L119 -17 L119 17Z', lit ? '#ffeb53' : '#fffde6')
      }
      c.setLineDash([11, 8])
      c.lineWidth = 2.8
      circle(c, 0, 0, RING - 13)
    })
  prepareImpact()
  stamp('halo', 180, (c) => shine(c, 50, '#fff3a8db'))
  stamp('glint', 64, (c) => {
    shine(c, 48, '#ffe673')
    path(c, 'M0 -48 Q4 -4 38 0 Q4 4 0 48 Q-4 4 -38 0 Q-4 -4 0 -48', '#fffddd')
  })
  stamp('star', 100, (c) => {
    shine(c, 50, '#ffbf00')
    const g = c.createLinearGradient(0, -32, 0, 32)
    g.addColorStop(0, '#fffbd0')
    g.addColorStop(0.52, '#ffcf26')
    g.addColorStop(1, '#ff952b')
    path(
      c,
      'M-6 -32 Q0 -42 6 -32 L15 -17 32 -14 Q42 -12 35 -4 L23 9 25 27 Q26 36 17 32 L0 24 -17 32 Q-26 36 -25 27 L-23 9 -35 -4 Q-42 -12 -32 -14 L-15 -17 Z',
      g,
      '#945023',
      4,
    )
    path(c, 'M0 -29 L9 -10 28 -7 7 -2 -12 18 -11 3 -28 -6 -10 -10 Z', '#fff9a3')
    circle(c, -9, -6, 4, 'white')
  })
  stamp('blade', 160, (c) => {
    const f = c.createLinearGradient(-35, 0, 48, 0)
    f.addColorStop(0, '#fffac400')
    f.addColorStop(1, '#ffe45cbb')
    path(c, 'M-49 32 Q-33 -2 18 -10 L16 4 Q-16 3 -49 32 M-45 36 Q-32 15 -6 12Z', f)
    c.shadowColor = '#ffb81e'
    c.shadowBlur = 10
    path(
      c,
      'M-30 13 Q-3 -24 45 -9 Q24 -6 14 12 Q16 5 16 3 L1 12 4 6 Q-11 6 -30 13',
      '#ffce22',
      '#b76017',
      2.6,
    )
    path(c, 'M-30 13 Q-3 -24 45 -9 Q-1 -9 -30 13', '#fff')
    path(c, 'M-12 4L6 -3L15 0L3 4Z', '#fff599')
  })
  stamp('splat', 180, (c) => {
    c.beginPath()
    for (let j = 0; j < 12; j++) {
      c.rotate(TAU / 12)
      if (!j) c.moveTo(19, -5)
      c.quadraticCurveTo(18, 0, 22, 2)
      const r = 34 + Math.sin(j * 13) * 9
      c.bezierCurveTo(r, 4, r, 13, 18, 6)
    }
    c.closePath()
    c.fillStyle = '#ff669f'
    c.fill()
    c.strokeStyle = '#ae375e'
    c.lineWidth = 1.5
    c.stroke()
    circle(c, 0, 0, 16, '#ffabc6')
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6)
      circle(c, 38, 0, 2, '#ffb4db')
    }
  })
  stamp('burst', 180, (c) => {
    c.beginPath()
    for (let j = 0; j < 26; j++) {
      c.rotate(TAU / 26)
      c.lineTo(j % 2 === 0 ? 21 : 44 - 6 * Math.sin(j), 0)
    }
    c.closePath()
    c.fillStyle = '#fffaae'
    c.fill()
    c.strokeStyle = '#ef8822'
    c.lineWidth = 2
    c.stroke()
    circle(c, 0, 0, 15, 'white')
  })
  stamp('hand', 132, (c) => {
    path(
      c,
      'M-12 31 L-32 9 Q-38 -2 -26 -5 L-13 5 -13 -32 Q-8 -44 1 -34 L2 -9 Q7 -18 15 -10 Q22 -12 26 -5 Q37 -5 37 4 L31 26 22 37 -6 37Z',
      'white',
      '#193452',
      4,
    )
    path(c, 'M-20 8 Q0 26 32 8 L27 26 20 34 -5 34Z', '#d1ebff')
  })
}
function sprite(c: Brush, id: string, x: number, y: number, size: number, h = size) {
  const levels = mip[id]
  if (!levels) return
  let level = 0
  while (levels[level + 1] && levels[level + 1].width >= size * pixels * 0.84) level++
  c.drawImage(levels[level], x - size / 2, y - h / 2, size, h)
}
function label(
  c: Brush,
  s: string,
  x: number,
  y: number,
  size: number,
  color = 'white',
  ink = '#193657',
) {
  c.font = size + 'px "Lilita One",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = size * 0.17
  c.strokeStyle = ink
  c.strokeText(s, x, y)
  c.fillStyle = color
  c.fillText(s, x, y)
}
export interface Stick {
  x: number
  y: number
  dx: number
  dy: number
}
export class CanvasRenderer {
  private sky = document.createElement('canvas')
  private theme = -1
  private c: Brush
  private debris = new Pool(248)
  private ghosts = new Pool(72)
  private accents = new Pool(32)
  private layers = [this.debris, this.ghosts, this.accents]
  private stats = this.counters()
  private danger = false
  private bossPulse = -1
  private guards: Mob[] = []
  private trail: (Point & { time: number })[] = []
  private dpr = 1
  private shake = 0
  private hurt = 0
  private facing = 1
  private textAt = -1
  private clock = 0
  private starTick = 0
  private readonly catches: { id: number; start: number }[] = []
  private credited = 0
  private lastTrail = -1
  w = 0
  h = 0
  scale = 1
  cx = 0
  cy = 0
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.resize()
  }
  resize() {
    // Bound the backing store on high-DPI phones and very large desktops.
    this.dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(1800000 / (innerWidth * innerHeight)))
    const w = (this.w = innerWidth),
      h = (this.h = innerHeight)
    this.canvas.width = w * this.dpr
    this.canvas.height = h * this.dpr
    this.scale = Math.min(w / 610, h / 760)
    pixels = this.scale * this.dpr
    this.cx = w * (w < h ? 0.436 : 0.475)
    this.cy = h * 0.548
    this.theme = -1
  }
  reset() {
    this.trail.length = 0
    this.catches.length = 0
    this.credited = 0
    for (const pool of this.layers) pool.count = 0
    this.stats = this.counters()
    this.danger = false
    this.starTick = this.hurt = this.shake = 0
    this.bossPulse = -1
    this.textAt = this.lastTrail = -1
    this.facing = 1
    this.lastKing = undefined
  }
  screen(s: GameSimulation, p: Point) {
    return { x: this.cx + (p.x - s.x) * this.scale, y: this.cy + (p.y - s.y) * this.scale }
  }
  nearest(s: GameSimulation) {
    return s.hook || s.anchors.reduce((a, b) => (dist(s, a) < dist(s, b) ? a : b))
  }
  private counters() {
    return {
      peakParticles: 0,
      peakShake: 0,
      shots: 0,
      impacts: 0,
      kills: 0,
      shatters: 0,
      bossHits: 0,
      hitFlashes: 0,
      ghostFlashes: 0,
      activeFlashes: 0,
      comboTexts: 0,
      starTrails: 0,
      friendlyShots: 0,
      enemyShots: 0,
    }
  }
  private get particles() {
    return this.debris.count + this.ghosts.count + this.accents.count
  }
  impactMetrics() {
    return {
      ...this.stats,
      particles: this.particles,
      particleLimit: this.ghosts.limit + this.debris.limit + this.accents.limit,
      shake: this.shake,
      nearDanger: this.danger,
    }
  }
  private kick(strength: number) {
    // Simultaneous kills share a single bounded camera impulse.
    this.shake = Math.max(strength, this.shake)
    this.stats.peakShake = Math.max(this.stats.peakShake, this.shake)
  }
  private spray(e: GameEvent, count: number, power: number, radius: number) {
    const phase = Math.random() * TAU
    for (let i = 0; i < count; i++) {
      const angle = phase + ((i + Math.random() * 0.62) * TAU) / count
      const ray = i % 4 === 0
      const id = ray ? 'streak' : i % 4 === 1 ? 'glint' : chips[(i + e.combo) % chips.length]
      const size = (ray ? 54 : id === 'glint' ? 30 : 20) * (0.72 + Math.random() * 0.52)
      const f = this.debris.add(
        e,
        id,
        size,
        ray ? 0.19 : 0.29 + Math.random() * 0.24,
        (135 + Math.random() * 220) * power,
        angle,
      )
      f.x += Math.cos(angle) * radius
      f.y += Math.sin(angle) * radius
    }
  }
  private shock(e: GameEvent, radius: number, color: string, delay = 0) {
    this.accents.add(e, 'wave', radius, radius > 150 ? 0.43 : 0.21, 0, 0, color).t = -delay
  }
  private word(e: GameEvent, title: string, size: number, offset: number) {
    // Supersede nearby scores when a formation or the king breaks.
    const major = title === 'BREAK!' || title === 'KO!'
    for (let i = this.accents.count - 1; i >= 0; i--) {
      const other = this.accents.items[i]
      if (other.kind !== 'word') continue
      if (major || dist(e, other) < 144 ** 2) this.accents.remove(i)
    }
    const f = this.accents.add(e, 'word', size, 0.51, 92, -Math.PI / 2, title)
    f.y -= offset
    this.textAt = this.clock + (major ? 0.42 : 0.16)
    this.stats.comboTexts++
  }
  event(e: GameEvent) {
    const boss = e.kind === 'king'
    if (e.type === 'shot') {
      this.stats.shots++
      this.accents.add(e, 'muzzle', 50, 0.098, 0, e.value)
    } else if (e.type === 'impact' || e.type === 'pop') {
      const kill = e.type === 'pop'
      const guard = e.kind === 'elite' && e.variant === 4
      const heavy = e.kind === 'elite' && !guard
      if (boss) this.stats.bossHits++
      if (kill) {
        if (!guard) this.stats.kills++
        this.stats.ghostFlashes++
        this.stats.hitFlashes++
        const art = mobArt(e.kind, e.variant)
        this.ghosts.add(e, art, e.value * (heavy ? 3.43 : 2.38), boss ? 0.24 : 0.145)
        if (!guard) {
          this.debris.add(e, 'splat', e.value * 3.4, 0.28, 0, Math.random() * TAU)
          if (boss || heavy || this.clock >= this.textAt) {
            const word = boss ? 'KO!' : heavy ? 'CRUSH!' : e.combo > 1 ? e.combo + '×' : 'POP!'
            this.word(e, word, boss ? 42 : heavy ? 26 : 30, e.value + 14)
          }
        }
        this.spray(
          e,
          boss ? 48 : heavy ? 26 : guard ? 9 : 15,
          boss ? 2.4 : heavy ? 1.65 : 1,
          e.value * 0.65,
        )
        this.kick(boss ? 7.5 : heavy ? 4.4 : e.combo >= 5 ? 2.9 : 2.1)
        if (boss || heavy) {
          this.shock(e, boss ? 340 : 155, gold)
          this.shock(e, boss ? 245 : 119, '#76fcff', 0.08)
        }
      } else {
        this.stats.impacts++
        // Continuous contact during a dash must not leave the king solid white.
        if (!boss || this.clock - this.bossPulse > 0.19) {
          if (boss) {
            this.bossPulse = this.clock
            this.shock(e, 114, '#affaff')
          }
          this.stats.hitFlashes++
        }
        this.spray(e, boss ? 8 : 5, boss ? 1.14 : 0.78, e.value * 0.84)
        this.kick(boss ? 1.9 : 1.15)
      }
    } else if (e.type === 'shatter') {
      this.stats.shatters++
      this.kick(6.6)
      this.shock(e, 304, '#65ffff')
      this.shock(e, 233, '#fffb9a', 0.085)
      this.spray(e, 24, 2.4, 72)
      this.word(e, 'BREAK!', 32, 155)
    } else if (
      e.type === 'dash' ||
      e.type === 'hook' ||
      e.type === 'pick' ||
      e.type === 'evolve' ||
      e.type === 'cache'
    ) {
      const evo = e.type === 'evolve'
      this.kick(evo || e.type === 'dash' ? 4.6 : 2.2)
      this.shock(e, evo ? 530 : 188, gold)
      this.spray(e, evo ? 36 : 16, 1.5, 42)
    } else if (e.type === 'pulse') {
      this.shock(e, Math.abs(e.value), e.value < 0 ? '#96faff' : '#fff37b')
      if (boss) {
        this.shock(e, 248, gold, 0.065)
        this.spray(e, 28, 1.8, 65)
        this.kick(5.3)
      }
    } else if (e.type === 'hit') {
      this.hurt = 0.38
      this.kick(7)
    } else if (e.type === 'star') {
      const a = ++this.starTick * 2.4
      const f = this.debris.add(e, 'glint', e.value > 1 ? 46 : 26, 0.24, 100, a)
      f.x += 49 * Math.cos(a)
      f.y += 49 * Math.sin(a)
    }
    this.stats.peakParticles = Math.max(this.stats.peakParticles, this.particles)
  }
  private anchor(s: GameSimulation, a: Anchor, t: number, nearest: boolean) {
    const c = this.c,
      lit = s.hook === a,
      close = nearest && dist(s, a) < 240 * 240,
      power = close ? pulse(t) : 0
    c.save()
    c.translate(a.x, a.y)
    c.globalAlpha = nearest ? 1 : 0.66
    sprite(c, 'halo', 0, 0, lit ? 370 : close ? 310 + 83 * power : 235)
    if (close) {
      c.save()
      c.globalAlpha = 0.44 + power * 0.52
      c.strokeStyle = lit ? '#fff669' : '#76fff9'
      c.lineWidth = 3 + 4 * power
      circle(c, 0, 0, RING + 4 + power * 11)
      c.restore()
    }
    c.save()
    c.rotate(t * 0.32)
    sprite(c, lit ? 'bound-ring' : 'free-ring', 0, 0, 278)
    c.restore()
    sprite(c, 'anchor', 0, 3 * Math.sin(t * 3), 112 * (1 + 0.09 * power))
    if (a.fast) label(c, '×2', 25, 43, 24, '#ffec48')
    if (nearest)
      for (let i = 0; i < 5; i++) {
        const ang = i * 2.4 + t * 0.55
        sprite(c, 'glint', Math.cos(ang) * 75, Math.sin(ang) * 69, 18 + 8 * Math.sin(t * 4 + i))
      }
    c.restore()
  }
  private effects(s: GameSimulation, dt: number) {
    const c = this.c
    for (const pool of this.layers) {
      for (let i = pool.count - 1; i >= 0; i--) {
        const f = pool.items[i]
        f.t += dt
        const p = f.t / f.life
        if (p >= 1) {
          pool.remove(i)
          continue
        }
        if (p < 0) continue
        const id = f.kind
        const travel = id === 'muzzle' ? 72 + 20 * p : f.speed * f.t * (1 - 0.38 * p)
        const x = f.x + travel * Math.cos(f.angle)
        let y = f.y + travel * Math.sin(f.angle)
        if (
          id === 'word' &&
          Math.abs(x - s.x) < s.bladeRadius + 65 &&
          Math.abs(y - s.y) < s.bladeRadius + 56
        )
          y = s.y - s.bladeRadius - 56 - p * 30
        const dx = x - s.x,
          dy = y - s.y
        if (
          Math.abs(dx * this.scale + this.cx - this.w / 2) > this.w / 2 + f.size * this.scale ||
          Math.abs(dy * this.scale + this.cy - this.h / 2) > this.h / 2 + f.size * this.scale
        )
          continue
        const near = dx * dx + dy * dy < 190 ** 2
        const alpha = near && this.danger ? 0.33 : 1
        const fade = Math.min(1, (1 - p) * 2.3)
        const size = f.size * Math.min(1, 0.52 + p * 6)
        if (pool === this.debris && (id === 'glint' || id === 'splat')) {
          c.globalAlpha = fade * alpha * (id === 'splat' ? 0.76 : 1)
          sprite(c, id, x, y, size)
          continue
        }
        c.save()
        c.translate(x, y)
        c.globalAlpha = fade * alpha
        if (pool === this.ghosts) {
          this.stats.activeFlashes++
          const stretch = 0.26 * Math.cos(p * 5.4)
          const scale = 1 + p * 0.26
          c.scale((dx < 0 ? -1 : 1) * (scale + stretch), scale - stretch)
          c.globalAlpha = Math.min(1, (1 - p) * 1.7) * (near && this.danger ? 0.68 : 1)
          if (id === 'king') {
            c.scale(f.size / 240, f.size / 240)
            king(c, flashArt, s.theme, s.phase, s.plan.crown || s.endless, this.clock)
          } else flashArt(c, id, 0, 0, f.size)
        } else if (id === 'wave') {
          c.strokeStyle = f.color
          c.lineWidth = (f.size > 150 ? 10 : 5) * (1 - p)
          circle(c, 0, 0, f.size * Math.sqrt(p))
        } else if (id === 'word') {
          c.rotate(-0.14)
          const big = f.color.endsWith('!')
          const k = 1 + Math.sin(Math.min(1, p * 2.8) * Math.PI) * 0.18
          c.scale(k, k)
          if (big) sprite(c, 'burst', 0, 0, size * (f.color.length > 4 ? 5.5 : 3.9), size * 2.6)
          label(c, f.color, 0, 1, size, big ? '#ff7042' : '#fff46d', big ? '#6d2341' : '#531973')
        } else if (id === 'muzzle') {
          c.rotate(f.angle)
          sprite(c, 'streak', 7, 0, 56, 83)
          sprite(c, 'glint', 0, 0, size * 1.44, size * 0.82)
        } else {
          const ray = id === 'streak'
          if (!ray) c.translate(0, p * p * 37)
          c.rotate(f.angle + (ray ? 0 : p * 6))
          sprite(c, id, 0, 0, size, ray ? size * 0.55 : size * (1 - p * 0.54))
        }
        c.restore()
      }
    }
    c.globalAlpha = 1
  }
  private pilot(s: GameSimulation, t: number) {
    const c = this.c
    const hooked = s.hook
    if (hooked) this.facing = hooked.x > s.x ? 1 : -1
    else if (Math.abs(s.vx) > 36) this.facing = s.vx < 0 ? -1 : 1
    const bob = 4 * Math.sin(t * 3.5)
    if (hooked) {
      const x = s.x + this.facing * 66,
        y = s.y - 54 + bob
      c.save()
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(hooked.x - 19, hooked.y + 17)
      for (const [w, color] of [
        [21, '#ffed6252'],
        [11, '#92562a'],
        [8, '#ffd369'],
        [4, '#ffffee'],
      ] as const) {
        c.lineWidth = w
        c.strokeStyle = color
        c.stroke()
      }
      sprite(c, 'glint', x, y, 49 + 12 * Math.sin(t * 19))
      const vx = Math.cos(s.angle + (s.spin * Math.PI) / 2)
      const vy = Math.sin(s.angle + (s.spin * Math.PI) / 2)
      const reach = Math.min(
        262,
        (vx > 0 ? this.w - this.cx - 20 : this.cx - 20) / (this.scale * Math.abs(vx)),
        (vy > 0 ? this.h - this.cy - 20 : this.cy - 20) / (this.scale * Math.abs(vy)),
      )
      c.translate(s.x, s.y)
      c.rotate(Math.atan2(vy, vx))
      if (this.danger) c.globalAlpha = 0.62
      sprite(c, 'streak', (reach + 62) / 2, 0, reach - 62, 138)
      c.beginPath()
      c.moveTo(82, 0)
      c.lineTo(reach - 13, 0)
      c.setLineDash([13, 11])
      c.lineDashOffset = -t * 125
      c.strokeStyle = '#116491'
      c.lineWidth = 8
      c.stroke()
      c.strokeStyle = '#f3ffff'
      c.lineWidth = 4.5
      c.stroke()
      c.setLineDash([])
      c.translate(reach, 0)
      sprite(c, 'halo', 0, 0, 95 + 15 * Math.sin(t * 15))
      path(c, 'M-22 -16L12 0L-22 16L-14 0Z', '#ffda29', '#80401c', 3)
      path(c, 'M-15 -10L7 0L-15 10L-8 0Z', '#fffce3')
      c.restore()
    }
    if (s.invincible > 0 && s.dash <= 0) {
      c.save()
      c.lineWidth = 4
      c.strokeStyle = '#dbffff'
      circle(c, s.x, s.y, 83, '#c1ffff40')
      circle(c, s.x, s.y, 83)
      c.restore()
    }
    c.save()
    c.translate(s.x, s.y)
    c.save()
    if (this.danger) c.globalAlpha = 0.42
    if (s.buff > 0) sprite(c, 'halo', 0, 0, 292)
    const r = s.bladeRadius,
      n = s.weapons[0] === 4 ? 10 : 8
    c.rotate(s.bladeAngle + (s.status === 'ready' ? t * 1.1 : 0))
    c.lineCap = 'round'
    const g = c.createLinearGradient(-r * 0.7, 0, 0, 0)
    g.addColorStop(0, '#ffffd900')
    g.addColorStop(1, '#fff7b5eb')
    for (let j = 0; j < n; j++) {
      c.rotate(TAU / n)
      c.beginPath()
      c.arc(0, 0, r, -Math.PI / 2 - TAU / n, -1.62)
      c.strokeStyle = g
      c.lineWidth = s.buff > 0 ? 14 : 8
      c.stroke()
      c.beginPath()
      c.arc(0, 0, r + 15, -2.12, -1.56)
      c.strokeStyle = s.buff > 0 ? '#96ffff' : '#fffbcbbb'
      c.lineWidth = s.buff > 0 ? 4 : 2
      c.stroke()
      sprite(c, 'blade', 0, -r, n === 8 ? 93 : 105)
      if ((j & 3) === 0) sprite(c, 'glint', 31, -r - 9, 31 + 10 * Math.sin(t * 14))
    }
    c.restore()
    // Keep the closing formation above blade trails, below the pilot's face.
    if (this.guards.length) {
      const chord = 2 * Math.sin(Math.PI / Math.max(2, this.guards.length))
      for (const m of this.guards) {
        const gap = chord * Math.sqrt(dist(m, s))
        sprite(c, 'elite4', m.x - s.x, m.y - s.y, Math.min(m.radius * 2.38, gap))
      }
    }
    c.translate(0, bob)
    c.scale(this.facing, 1)
    c.rotate(hooked ? 0 : Math.max(-0.27, Math.min(0.29, s.vy / 800)))
    const tail = 37 + 9 * Math.sin(t * 33) + (s.dash > 0 ? 49 : 0)
    for (const x of [-40, 28]) {
      c.save()
      c.translate(x, 18)
      c.rotate(0.24)
      const g = c.createLinearGradient(0, 0, 0, tail)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.55, '#ffe96e')
      g.addColorStop(1, '#ff771900')
      path(c, 'M-9 0 Q-13 20 0 ' + tail + ' Q12 13 8 0Z', g)
      c.restore()
    }
    sprite(c, 'lion', 0, 0, 147)
    c.restore()
  }
  readonly guidance = new Guidance()
  private lastKing?: Point
  // Paint the active danger boundary after particles, shield, flashes and stick.
  // The callout tracks the pilot, leaving the anchor and the cub's face clear.
  private warning(s: GameSimulation) {
    if (!s.storm || dist(s.storm, s) >= 112 * 112) return
    const c = this.c,
      k = this.scale
    const at = this.screen(s, s.storm)
    const t = this.clock
    const x = at.x + Math.sin(t * 115) * this.shake * k
    const y = at.y + Math.cos(t * 93) * this.shake * k
    c.save()
    c.lineWidth = 3 + Math.min(2, k)
    c.strokeStyle = '#d8124e'
    circle(c, x, y, 112 * k)
    c.strokeStyle = '#fff6ca'
    c.setLineDash([9, 7])
    c.lineDashOffset = -32 * t
    c.lineWidth = 2
    circle(c, x, y, 112 * k)
    c.setLineDash([])
    c.translate(this.cx, this.cy - 135 * k - 14)
    const size = Math.min(1.25, Math.max(0.8, k))
    c.scale(size, size)
    path(c, 'M-60 -19 H60 L50 0 60 19 H9 L0 28 -9 19 H-60 L-50 0Z', '#d7154c', '#fff9de', 3)
    label(c, 'MOVE!', 0, 1, 26, 'white', '#851035')
    c.restore()
  }
  // The comet tips ride the actual cutting radius. The tails cross the
  // outer ring first and wind back into the pilot with the captured stars.
  private sunSweep(s: GameSimulation) {
    const t = s.surgeAge
    if (t >= 1.12) return
    const c = this.c
    const r = s.surgeRadius
    c.save()
    c.translate(s.x, s.y)
    const rays = c.createRadialGradient(0, 0, 80, 0, 0, r)
    rays.addColorStop(0, '#fff56900')
    rays.addColorStop(0.84, '#ffae1536')
    rays.addColorStop(1, '#fff971ab')
    c.globalAlpha = Math.min(1, (1.12 - t) / 0.5)
    circle(c, 0, 0, r, rays)
    c.rotate(t * 3.8)
    for (let i = 0; i < 9; i++) {
      c.rotate(TAU / 9)
      c.save()
      c.translate(0, -r)
      c.scale(r / 310, r / 310)
      path(c, 'M-203 75 Q-125 -9 3 -14 L20 4 Q-103 -2 -203 75Z', '#ff9215')
      path(c, 'M-179 59 Q-101 -6 8 -9 L3 0 Q-96 0 -179 59Z', '#ffffcf')
      path(c, 'M-206 59 Q-142 0 -36 -14 Q-137 4 -206 59Z', '#95ffff')
      c.restore()
      sprite(c, 'blade', 0, -r, 120)
      sprite(c, 'glint', 32, -r + 7, 72)
    }
    c.restore()
  }
  // Each ticket is issued by a real pickup, then flies from the blades to
  // the XP bar in screen space, even while the camera follows a second launch.
  private bankStars(s: GameSimulation) {
    const t = s.surgeAge
    if (t >= 2.15) return
    const c = this.c
    const k = Math.max(0.7, Math.min(1.2, this.scale))
    if (t < 1.3) {
      while (this.credited < s.surgeStars) {
        const i = this.credited++
        if (i % 2 === 0 && this.catches.length < 26) this.catches.push({ id: i, start: t })
      }
    }
    for (let j = this.catches.length - 1; j >= 0; j--) {
      const { id, start } = this.catches[j]
      const p = (t - start) / 0.8
      if (p >= 1) {
        this.catches.splice(j, 1)
        continue
      }
      const sign = id % 4 ? 1 : -1
      const arc = Math.sin(Math.PI * p) * (1.35 + Math.sin(id * 11) * 0.24)
      const x =
        this.cx +
        (this.w / 2 - this.cx) * p +
        sign * (70 * k * (1 - p) + arc * Math.min(194, this.w * 0.216))
      const y = this.cy - (this.cy - (this.w <= 730 ? 64 : 44)) * p
      c.save()
      c.translate(x, y)
      c.rotate(Math.atan2(-this.cy, sign * Math.cos(Math.PI * p) * Math.min(780, this.w * 0.86)))
      sprite(c, 'streak', -30 * k, 0, 74 * k, 54 * k)
      c.rotate(p * TAU)
      sprite(c, 'star', 0, 0, (42 + 14 * Math.sin(id * 8)) * k)
      c.restore()
    }
  }
  private catchBadge(s: GameSimulation) {
    const t = s.surgeAge
    if (s.slings > 1 || t >= 2.15 || s.hook || !s.surgePops || this.h < 430) return
    const c = this.c
    const p = Math.min(1, t * 6, (2.15 - t) * 4)
    const k = Math.min(this.w / 420, this.h / 700, 1.2) * (1 + Math.sin(p * Math.PI) * 0.16)
    c.save()
    c.translate(
      this.w / 2,
      Math.max(this.h * (this.h > this.w ? 0.246 : 0.222), this.w <= 730 ? 208 : 133),
    )
    c.globalAlpha = p
    c.scale(k, k)
    c.rotate(-0.065)
    for (let i = 0; i < 2; i++) {
      c.scale(-1, 1)
      path(
        c,
        'M80 -15 L177 -39 Q171 -14 145 -11 L158 -8 Q143 11 117 10 L134 16 L107 25 L80 20Z',
        '#ffb517',
        '#522147',
        6,
      )
      path(c, 'M97 -14 L171 -34 Q159 -12 97 -6Z M106 0 L151 -5 Q133 7 108 7Z', '#fffbbb')
      sprite(c, 'glint', 163, -29, 34 + Math.sin(t * 15) * 9)
    }
    path(
      c,
      'M-119 -22L-77 -24L-84 -34L51 -29L65 -33L122 -26L111 -8L129 12L70 20L58 29L-122 26L-111 1Z',
      '#ef315d',
      '#401d48',
      7,
    )
    path(c, 'M-119 -22L-77 -24L-84 -34L51 -29L65 -33L122 -26L115 -15L-109 -12Z', '#ff755b')
    label(c, s.surgePops + ' POPS!', 0, -2, 47, '#fff29d', '#591738')
    if (s.surgeStars) {
      sprite(c, 'star', -39, 45, 44)
      label(c, '+' + s.surgeStars, 16, 45, 37, 'white', '#07306c')
    }
    c.restore()
  }
  private whaleMarker(s: GameSimulation) {
    if (!s.boss) return
    const { x, y } = this.screen(s, s.boss)
    if (x > 0 && x < this.w && y > 0 && y < this.h) return
    const c = this.c
    const dx = x - this.cx,
      dy = y - this.cy
    const reach = Math.min(
      (dx > 0 ? this.w - this.cx - 38 : this.cx - 38) / Math.abs(dx),
      (dy > 0 ? this.h - this.cy - 38 : this.cy - Math.min(this.h * 0.32, 192)) / Math.abs(dy),
    )
    c.save()
    c.translate(this.cx + dx * reach, this.cy + dy * reach)
    c.lineWidth = 3
    c.strokeStyle = '#fff293'
    circle(c, 0, 0, 24, '#123063')
    circle(c, 0, 0, 24)
    sprite(c, 'whale' + s.theme, 0, 1, 53)
    c.rotate(Math.atan2(dy, dx))
    path(c, 'M23 -10L36 0L23 10Z', '#ffda39', '#733045', 2)
    c.restore()
  }
  // Projectiles can finish a fleeing king outside the phone viewport.
  // Reprise the actual whale and final phase in a short post-fight knockout.
  private finale(s: GameSimulation, remaining: number) {
    const t = FINALE_SECONDS - remaining
    const c = this.c
    c.save()
    c.globalAlpha = Math.min(1, t * 6, remaining * 5)
    c.fillStyle = '#1810516b'
    c.fillRect(0, 0, this.w, this.h)
    const travel = Math.max(0, 1 - t * 4) ** 2
    const x = this.w / 2,
      y = this.h / 2
    const origin = this.lastKing ?? { x, y }
    c.translate(x + (origin.x - x) * travel, y + (origin.y - y) * travel)
    const k = Math.min(this.w / 460, this.h / 560, 1.36)
    c.scale(k, k)
    sprite(c, 'halo', 0, 0, 720)
    c.save()
    c.rotate(t * 0.37)
    for (let i = 0; i < 18; i++) {
      c.rotate(TAU / 18)
      path(c, 'M0 0L-60 -660L65 -660Z', i % 2 ? '#fff27536' : '#ffffff32')
    }
    c.restore()
    const burst = Math.max(0, t - 0.25)
    c.save()
    c.translate(-28 * Math.sin(t * 6), -25 - 115 * burst + 160 * burst * burst)
    c.rotate(-0.22 + t * 0.53)
    const zoom = Math.min(1, 0.64 + t * 2.3) + 0.15 * Math.sin(t * 7)
    c.scale(zoom, zoom)
    c.globalAlpha *= Math.max(0, 1 - burst * 3.5)
    king(c, sprite, s.theme, s.phase, s.plan.crown, t)
    if (t < 0.19) {
      c.globalAlpha *= Math.sin(t * 16) * 0.65
      king(c, flashArt, s.theme, s.phase, s.plan.crown, t)
    }
    c.restore()
    if (burst > 0) {
      // Break the crown into two spinning halves and return the star arc to the pilot.
      const back = Math.min(1, burst * 1.42) ** 2
      for (const side of [-1, 1]) {
        c.save()
        c.translate(side * (32 + burst * 300), -98 - 305 * burst + 525 * burst * burst)
        c.rotate(side * burst * 6)
        c.globalAlpha *= 1 - back
        c.beginPath()
        c.rect(side < 0 ? -100 : 0, -90, 100, 180)
        c.clip()
        sprite(c, 'diadem', 0, 0, 170)
        c.restore()
      }
      for (let i = 0; i < 18; i++) {
        const a = (i * TAU) / 18 + burst
        const radius = (98 + 330 * burst) * (1 - back)
        const px = Math.cos(a) * radius + ((this.cx - x) * back) / k
        const py = Math.sin(a) * radius + ((this.cy - y) * back) / k
        sprite(c, 'star', px, py, 42 * (1 - back))
      }
    }
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4 + t * 0.57,
        r = 85 + (i % 5) * 23 + burst * (210 + 17 * (i % 9))
      sprite(c, i % 3 ? 'glint' : 'star', Math.cos(a) * r, Math.sin(a) * r, 26 + (i % 5) * 9)
    }
    c.rotate(-0.12)
    const scale = Math.min(1, Math.max(0, (t - 0.13) * 7))
    if (scale > 0) {
      c.scale(scale, scale)
      path(
        c,
        'M-165 25L-97 38L-76 16L-26 39L91 17L84 36L181 20L140 66L178 94L83 101L96 122L-69 105L-125 121L-113 101L-183 106L-136 62Z',
        '#fe3258',
        '#4c1648',
        7,
      )
      label(c, 'KING KO!', 0, 69, 70, '#ffeb5f', '#481337')
    }
    c.restore()
    c.restore()
  }
  render(s: GameSimulation, dt: number, guide: number, stick?: Stick, celebration = 0) {
    if (!celebration) this.frameFlight(s)
    if (s.boss) this.lastKing = this.screen(s, s.boss)
    pixels = this.scale * this.dpr
    this.paint(s, dt, guide, stick, celebration)
  }
  private frameFlight(s: GameSimulation) {
    const intro = s.plan.warmup
      ? Math.max(0, Math.min(1, (3.2 - s.time) / 1.8, s.slings ? 1 - s.surgeAge * 1.75 : 1))
      : 0
    this.scale =
      Math.min(this.w / 610, this.h / 760) * (1 + intro * intro * (this.w < this.h ? 0.155 : 0.35))
    this.cx = this.w * (this.w < this.h ? 0.436 : 0.475)
    this.cy = this.h * 0.548
    if (s.boss && s.plan.warmup) {
      // Ease into a two-subject shot. A long dash can put the king more than
      // one screen away. Leave room for both silhouettes below the boss HUD.
      const dx = s.boss.x - s.x,
        dy = s.boss.y - s.y
      const top = Math.min(this.h * 0.32, this.w <= 730 ? 174 : 148)
      const k = Math.min(
        this.scale,
        this.w / (Math.abs(dx) + 290),
        (this.h - top) / (Math.abs(dy) + 290),
      )
      const p = 1 - Math.max(0, 1 - s.bossAge * 2) ** 2
      this.scale += (k - this.scale) * p
      this.cx += ((this.w - dx * k) / 2 - this.cx) * p
      this.cy += ((this.h + top - dy * k) / 2 - this.cy) * p
    }
  }
  private paint(
    s: GameSimulation,
    dt: number,
    guide: number,
    stick: Stick | undefined,
    celebration: number,
  ) {
    const c = this.c,
      w = this.w,
      h = this.h,
      k = this.scale
    if (this.theme !== s.theme) {
      this.sky.width = Math.round(w * Math.min(1.5, this.dpr))
      this.sky.height = Math.round(h * Math.min(1.5, this.dpr))
      paintSky(
        this.sky.getContext('2d', { willReadFrequently: true })!,
        this.sky.width,
        this.sky.height,
        s.theme,
      )
      this.theme = s.theme
    }
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.drawImage(this.sky, 0, 0, w, h)
    this.clock += dt
    const t = this.clock
    this.shake *= Math.exp(-16 * dt)
    if (this.shake < 0.06) this.shake = 0
    this.stats.activeFlashes =
      this.stats.friendlyShots =
      this.stats.enemyShots =
      this.stats.starTrails =
        0
    this.danger = false
    for (const b of s.bullets) {
      if (b.type < 0 && dist(b, s) < 192 ** 2) {
        this.danger = true
        break
      }
    }
    this.hurt = Math.max(0, this.hurt - dt)
    c.save()
    c.translate(
      this.cx + Math.sin(t * 115) * this.shake * k,
      this.cy + Math.cos(t * 93) * this.shake * k,
    )
    c.scale(k, k)
    c.translate(-s.x, -s.y)
    const visible = (p: Point, r: number) =>
      p.x >= s.x - this.cx / k - r &&
      p.x <= s.x + (w - this.cx) / k + r &&
      p.y >= s.y - this.cy / k - r &&
      p.y <= s.y + (h - this.cy) / k + r
    for (let j = 0; j < 40; j++) {
      const dx = w / k,
        dy = h / k
      const x = (((j * 147.61 - s.x * 0.45 + t * 12) % dx) + dx) % dx
      const y = (((j * 81.73 - s.y * 0.45 - t * 15) % dy) + dy) % dy
      c.globalAlpha = 0.24 + 0.19 * Math.cos(j + t * 3)
      sprite(c, 'glint', s.x + x - this.cx / k, s.y + y - this.cy / k, 11 + (j % 3) * 5)
    }
    c.globalAlpha = 1
    if (s.storm) {
      const a = s.storm,
        p = Math.max(0, s.strikeAt - s.time)
      circle(c, a.x, a.y, 112, '#fc306643')
      c.lineWidth = 4
      c.strokeStyle = '#ff325e'
      circle(c, a.x, a.y, 112)
      c.strokeStyle = '#fffaed'
      circle(c, a.x, a.y, Math.max(1, p * 75))
    }
    const nearest = this.nearest(s)
    for (const a of s.anchors)
      if (visible(a, 116) && (s.status !== 'ready' || a === nearest || this.screen(s, a).y > 123))
        this.anchor(s, a, t, a === nearest)
    if (dt > 0 && t > this.lastTrail + 0.006) {
      this.trail.push({ x: s.x, y: s.y, time: t })
      while (t - this.trail[0].time > 0.45) this.trail.shift()
      this.lastTrail = t
    }
    if (s.status === 'ready') {
      c.save()
      c.translate(150, -148)
      c.rotate(-0.13)
      const g = c.createLinearGradient(0, -165, 0, 130)
      g.addColorStop(0, '#ffefb01a')
      g.addColorStop(0.4, '#ffdb52b0')
      g.addColorStop(1, '#fffbdc14')
      c.shadowColor = '#ffdc54'
      c.shadowBlur = 15
      c.lineCap = 'round'
      c.lineWidth = 26
      c.strokeStyle = g
      c.beginPath()
      c.arc(0, 0, 141, -1.8, 2.12)
      c.stroke()
      c.lineWidth = 6
      c.strokeStyle = '#fffadad1'
      c.stroke()
      c.restore()
    }
    if (this.trail.length > 1) {
      c.save()
      c.lineCap = 'round'
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1],
          b = this.trail[i],
          p = i / this.trail.length
        c.globalAlpha = p * (this.danger ? 0.38 : 0.89)
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(b.x, b.y)
        c.strokeStyle = s.hook ? '#58fff4bf' : s.buff > 0 ? '#ffd134a3' : '#fee98877'
        c.lineWidth = p * (s.hook || s.buff > 0 ? 57 : 31)
        c.stroke()
        c.strokeStyle = '#ffffe8'
        c.lineWidth = 11 * p
        c.stroke()
        if (i % 4 === 0) sprite(c, 'glint', a.x + Math.sin(i) * 22, a.y - 17, p * 40)
      }
      c.restore()
    }
    this.sunSweep(s)
    let i = 0
    for (const d of s.drops) {
      if (!visible(d, 25) || (s.status === 'ready' && this.screen(s, d).y < 116)) continue
      const size = (d.value > 1 ? 48 : s.surgeAge < 1.65 ? 44 : 28) + 3 * Math.sin(t * 4 + i++)
      if (d.pull && this.stats.starTrails < 56) {
        this.stats.starTrails++
        c.save()
        c.translate(d.x, d.y)
        c.rotate(Math.atan2(s.y - d.y, s.x - d.x))
        c.globalAlpha = this.danger ? 0.36 : 0.85
        const len = s.surgeAge < 1.65 ? 138 : s.dash > 0 ? 94 : 63
        sprite(c, 'streak', -len / 2, 0, len, size * 1.4)
        sprite(c, 'glint', -len * 0.64, 0, size * 0.44)
        c.restore()
      }
      sprite(c, 'star', d.x, d.y + Math.sin(t * 3 + i) * 3, size)
    }
    this.guards.length = 0
    // Draw the whale and escorts over the swarm.
    for (let layer = 0; layer <= 1; layer++) {
      for (const m of s.mobs) {
        const elite = m.kind === 'elite',
          boss = m.kind === 'king'
        if (m.hp <= 0 || (elite || boss) !== (layer === 1)) continue
        if (!visible(m, m.radius * (layer ? 2.2 : 1.33))) continue
        if (s.status === 'ready' && this.screen(s, m).y < 121) continue
        const size = m.radius * 2.38
        if (elite && m.variant === 4) {
          this.guards.push(m)
          continue
        }
        c.save()
        c.translate(m.x, m.y)
        const charging = (m.kind === 'bee' || (elite && m.variant === 1)) && m.cd < 0.58
        if (elite) sprite(c, 'halo', 0, 0, size * 1.43)
        if (charging && elite) {
          c.strokeStyle = '#b50940'
          c.lineWidth = 7
          circle(c, 0, 0, 55, '#ff214c48')
          circle(c, 0, 0, 55)
          c.strokeStyle = '#fff48c'
          c.lineWidth = 3
          circle(c, 0, 0, 55)
        }
        const wobble = Math.sin(t * 4 + m.id)
        if (s.freeze > 0 && !boss) c.globalAlpha = 0.73
        c.scale(m.x < s.x ? -1 : 1, 1)
        c.rotate(wobble * 0.078)
        c.translate(0, 3 * wobble)
        const hit = boss ? 1 - (t - this.bossPulse) / 0.105 : m.hit / 0.105
        const white = Math.min(1, Math.max(0, (hit - 0.24) * 1.98))
        if (hit > 0) {
          const squash = (boss ? 0.09 : 0.24) * Math.cos((1 - hit) * 5.4) * Math.sqrt(hit)
          c.scale(1 + squash, 1 - squash)
          if (white > 0) this.stats.activeFlashes++
        }
        const width = size * (1 + wobble * 0.046),
          height = size * (1 - wobble * 0.046)
        if (boss) {
          c.scale(width / 240, height / 240)
          king(c, sprite, s.theme, s.phase, s.plan.crown || s.endless, t)
          if (white > 0) {
            c.globalAlpha = white * 0.91
            king(c, flashArt, s.theme, s.phase, s.plan.crown || s.endless, t)
          }
        } else {
          const name = mobArt(m.kind, m.variant)
          const k = elite ? 1.44 : 1
          sprite(c, name, 0, 0, width * k, height * k)
          if (white > 0) {
            c.globalAlpha = white
            flashArt(c, name, 0, 0, width * k, height * k)
          }
        }
        c.restore()
        if (charging) {
          if (elite) sprite(c, 'alert', m.x, m.y - 76, 43 + 5 * Math.sin(t * 23))
          else label(c, '!', m.x, m.y - 36, 28, '#fff539', '#c22539')
        }
      }
    }
    for (const b of s.bullets) {
      if (b.type < 0 || !visible(b, 100)) continue
      this.stats.friendlyShots++
      c.save()
      c.translate(b.x, b.y)
      c.rotate(Math.atan2(b.vy, b.vx))
      if (this.danger && dist(s, b) < 195 ** 2) c.globalAlpha = 0.48
      if (b.type === 2 || b.type === 1) {
        sprite(c, 'streak', -39, 0, 86, 85)
        if (b.type === 2) {
          c.rotate(t * 12)
          sprite(c, 'blade', 0, 0, 87)
        } else sprite(c, 'star', 0, 0, 32)
      } else {
        const length = b.type === 4 || s.buff > 0 ? 111 : 91
        sprite(c, b.type === 4 ? 'ion' : 'dart', 12 - length / 2, 0, length, length)
      }
      c.restore()
    }
    this.effects(s, dt)
    this.pilot(s, t)
    // Keep incoming shots readable through blade arcs, stars and pop effects.
    for (const b of s.bullets) {
      if (b.type >= 0 || !visible(b, 44)) continue
      this.stats.enemyShots++
      c.save()
      c.translate(b.x, b.y)
      if (b.type === -4) sprite(c, 'thunder', 0, 0, 41)
      else if (b.type === -3) {
        c.rotate(t * (b.turn < 0 ? -5 : 5))
        sprite(c, 'frost', 0, 0, 36)
      } else {
        c.rotate(Math.atan2(b.vy, b.vx))
        if (b.type === -2) sprite(c, 'flame', -13, 0, 59)
        else {
          circle(c, 0, 0, 13, '#8e1758')
          circle(c, 0, 0, 10, '#ff4859')
          circle(c, -2, -2, 6, 'white')
        }
      }
      c.restore()
    }
    c.restore()
    if (this.hurt > 0) {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.5)
      g.addColorStop(0.34, 'transparent')
      g.addColorStop(1, 'rgba(255,27,64,' + this.hurt * 1.8 + ')')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
    this.guidance.paint(c, s, guide, t, this, sprite)
    this.bankStars(s)
    this.catchBadge(s)
    if (stick) {
      c.save()
      const { x, y, dx, dy } = stick
      if (Math.hypot(x - this.cx, y - this.cy) < 95 * k || guide >= 0) c.globalAlpha = 0.42
      circle(c, x, y, 51, '#07377944')
      c.lineWidth = 2
      c.strokeStyle = '#ffffffba'
      circle(c, x, y, 51)
      circle(c, x + dx, y + dy, 20, '#ffdc5ac9')
      circle(c, x + dx, y + dy, 20)
      c.restore()
    }
    this.whaleMarker(s)
    this.warning(s)
    if (celebration > 0) this.finale(s, celebration)
  }
}
