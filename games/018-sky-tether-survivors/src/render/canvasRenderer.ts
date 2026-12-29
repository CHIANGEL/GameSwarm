/// <reference types="vite/client" />
import { GameSimulation, TAU, RING, dist } from '../core/simulation'
import type { GameEvent, Point, Anchor, Mob } from '../core/types'
import { paintSky } from './sky'
import { king, prepareRegalia } from './regalia'

type Brush = CanvasRenderingContext2D
interface Particle extends Point {
  t: number
  speed: number
  a: number
  kind: string
  size: number
  color: string
  life: number
}
const urls = import.meta.glob('./*.svg', { query: '?url', import: 'default', eager: true }) as Record<
  string,
  string
>
const mip: Record<string, HTMLCanvasElement[]> = {}
let pixels = 1
const gold = '#fff7a2'
function stamp(name: string, size: number, draw: (c: Brush) => void) {
  const img = document.createElement('canvas')
  img.width = img.height = size
  const c = img.getContext('2d')!
  c.translate(size / 2, size / 2)
  c.scale(size / 100, size / 100)
  draw(c)
  // Pre-filter sprite sheets for small screens instead of aliasing tiny details.
  const levels = (mip[name] = [img])
  while (size >= 74) {
    size = Math.floor(size / 2)
    const mini = document.createElement('canvas')
    mini.width = mini.height = size
    mini.getContext('2d')!.drawImage(levels[levels.length - 1], 0, 0, size, size)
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
    path(c, 'M-46 0 Q-10 13 15 -29 Q16 10 46 11 L26 21 Q-16 0 -46 0', f)
    c.shadowColor = '#ffb81e'
    c.shadowBlur = 10
    path(
      c,
      'M-30 13 Q-3 -24 45 -9 Q24 -6 14 12 Q16 5 16 3 L1 12 4 6 Q-11 6 -30 13',
      '#ffdf5b',
      '#fffbd4',
      2,
    )
    path(c, 'M-30 13 Q-3 -24 45 -9 Q-1 -15 -30 13', '#fff')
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
  private particles: Particle[] = []
  private guards: Mob[] = []
  private trail: (Point & { time: number })[] = []
  private dpr = 1
  private shake = 0
  private flash = 0
  private hurt = 0
  private facing = 1
  private textAt = -1
  private clock = 0
  private starTick = 0
  private lastTrail = -1
  w = 0
  h = 0
  scale = 1
  cx = 0
  cy = 0
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d', { alpha: false })!
    this.resize()
  }
  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1)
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
    this.trail = []
    this.particles = []
    this.flash = this.hurt = this.shake = 0
    this.textAt = this.lastTrail = -1
    this.facing = 1
  }
  screen(s: GameSimulation, p: Point) {
    return { x: this.cx + (p.x - s.x) * this.scale, y: this.cy + (p.y - s.y) * this.scale }
  }
  nearest(s: GameSimulation) {
    return s.hook || s.anchors.reduce((a, b) => (dist(s, a) < dist(s, b) ? a : b))
  }
  event(e: GameEvent) {
    const add = (
      kind: string,
      size: number,
      speed = 0,
      color = '#ffe854',
      life = 0.5,
      a = Math.random() * TAU,
    ) => {
      if (this.particles.length < 280)
        this.particles.push({ kind, size, x: e.x, y: e.y, t: 0, a, speed, color, life })
    }
    if (e.type === 'pop') {
      const n = e.value * 3.35
      add('splat', n, 0, '', 0.32)
      for (let i = 0; i < 6; i++)
        add(
          i % 2 ? 'dot' : 'glint',
          i % 2 ? 8 : 25,
          115 + Math.random() * 158,
          i % 2 ? '#ff86b3' : '#fff',
          0.45,
        )
      if (this.clock > this.textAt) {
        const word = e.combo % 3 === 0 ? 'SPLASH!' : 'POP!'
        add(
          word,
          word === 'POP!' ? 28 : 23,
          54,
          word === 'POP!' ? '#ffdf2f' : '#83e6ff',
          0.56,
          -Math.PI / 2,
        )
        this.textAt = this.clock + 0.27
      } else if (e.combo % 3 === 1) add('+10', 24, 82, 'white', 0.51, -Math.PI / 2)
    } else if (
      e.type === 'dash' ||
      e.type === 'hook' ||
      e.type === 'pick' ||
      e.type === 'evolve' ||
      e.type === 'cache'
    ) {
      this.shake = e.type === 'dash' ? 8 : 4
      this.flash = e.type === 'evolve' ? 0.68 : 0.15
      add('wave', e.type === 'evolve' ? 530 : 188, 0, gold, 0.48)
      for (let i = 0; i < 19; i++)
        add(i % 4 ? 'glint' : 'star', 25 + Math.random() * 18, 135 + Math.random() * 335, gold, 0.58)
    } else if (e.type === 'pulse') {
      add('wave', Math.abs(e.value), 0, e.value < 0 ? '#96faff' : '#fff37b', 0.42)
    } else if (e.type === 'hit') {
      this.hurt = 0.38
      this.shake = 12
    } else if (e.type === 'star' && ++this.starTick % 3 === 0) add('glint', 29, 68, gold, 0.23)
  }
  private anchor(s: GameSimulation, a: Anchor, t: number, nearest: boolean) {
    const c = this.c,
      lit = s.hook === a
    c.save()
    c.translate(a.x, a.y)
    c.globalAlpha = nearest ? 1 : 0.66
    sprite(c, 'halo', 0, 0, lit ? 345 : 235)
    c.save()
    c.rotate(t * 0.32)
    c.strokeStyle = lit ? '#ffec64' : '#fffde3'
    c.lineWidth = 4
    c.shadowColor = '#fcb637'
    c.shadowBlur = 7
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
    c.restore()
    sprite(c, 'anchor', 0, 3 * Math.sin(t * 3), 112)
    if (a.fast) label(c, '×2', 25, 43, 24, '#ffec48')
    if (nearest)
      for (let i = 0; i < 5; i++) {
        const ang = i * 2.4 + t * 0.55
        sprite(c, 'glint', Math.cos(ang) * 75, Math.sin(ang) * 69, 18 + 8 * Math.sin(t * 4 + i))
      }
    c.restore()
  }
  private effects(dt: number) {
    const c = this.c
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const f = this.particles[i]
      f.t += dt
      const p = f.t / f.life
      if (p >= 1) {
        this.particles[i] = this.particles[this.particles.length - 1]
        this.particles.pop()
        continue
      }
      const size = f.size * Math.min(1, 0.46 + p * 6)
      c.save()
      c.translate(f.x + Math.cos(f.a) * f.speed * f.t, f.y + Math.sin(f.a) * f.speed * f.t)
      c.globalAlpha = Math.min(1, 2.3 * (1 - p))
      if (f.kind === 'wave') {
        c.strokeStyle = f.color
        c.lineWidth = 13 * (1 - p)
        circle(c, 0, 0, f.size * Math.sqrt(p))
      } else if (f.kind === 'dot') circle(c, 0, 0, f.size * (1 - p), f.color)
      else if (f.kind === 'glint' || f.kind === 'star' || f.kind === 'splat') {
        c.rotate(f.a + p * 1.5)
        sprite(c, f.kind, 0, 0, size)
      } else {
        if (f.kind !== '+10') {
          c.rotate(-0.22)
          sprite(c, 'burst', 0, 0, 144, 107)
        }
        label(c, f.kind, 0, 0, size, f.color, '#672445')
      }
      c.restore()
    }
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
        [11, '#92562a'],
        [8, '#ffd369'],
        [4, '#ffffee'],
      ] as const) {
        c.lineWidth = w
        c.strokeStyle = color
        c.stroke()
      }
      c.translate(s.x, s.y)
      c.rotate(Math.atan2(s.vy, s.vx))
      c.setLineDash([12, 11])
      c.strokeStyle = 'white'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(75, 0)
      c.lineTo(245, 0)
      c.stroke()
      path(c, 'M247 -13L271 0 247 13Z', '#fff5ac')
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
    if (s.buff > 0) sprite(c, 'halo', 0, 0, 326)
    c.save()
    const r = s.bladeRadius,
      n = s.weapons[0] === 4 ? 10 : 8
    c.rotate(s.bladeAngle + (s.status === 'ready' ? t * 1.1 : 0))
    for (let j = 0; j < n; j++) {
      c.rotate(TAU / n)
      c.beginPath()
      c.arc(0, 0, r, -2.38, -1.62)
      const g = c.createLinearGradient(-r * 0.7, 0, 0, 0)
      g.addColorStop(0, '#ffffd900')
      g.addColorStop(1, '#fff7b5bd')
      c.strokeStyle = g
      c.lineWidth = s.buff > 0 ? 12 : 6
      c.stroke()
      sprite(c, 'blade', 0, -r, n === 8 ? 82 : 119)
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
  private guide(s: GameSimulation, step: number, t: number) {
    const c = this.c,
      near = this.screen(s, this.nearest(s))
    const x = step === 1 || step === 0 ? near.x : step === 3 ? this.w / 2 : this.cx
    const y = step === 1 || step === 0 ? near.y : step === 3 ? 51 : this.cy
    const r = step === 3 ? 70 : 144 * this.scale
    const g = c.createRadialGradient(x, y, r * 0.67, x, y, r * 2.2)
    g.addColorStop(0, '#ffffd900')
    g.addColorStop(0.48, '#ffd35517')
    g.addColorStop(1, '#112e6124')
    c.fillStyle = g
    c.fillRect(0, 0, this.w, this.h)
    c.save()
    c.lineCap = 'round'
    if (step <= 1) {
      const a = Math.atan2(y - this.cy, x - this.cx)
      c.translate(this.cx, this.cy)
      c.rotate(a)
      const l = Math.min(240 * this.scale, Math.hypot(x - this.cx, y - this.cy))
      const p = (t % 1.65) / 1.65
      const u = 69 * this.scale + (l - 69 * this.scale) * (0.5 - 0.5 * Math.cos(Math.PI * p))
      c.strokeStyle = '#fffde5'
      c.lineWidth = 4
      c.setLineDash([4, 9])
      c.beginPath()
      c.moveTo(60 * this.scale, 0)
      c.lineTo(l - 17 * this.scale, 0)
      c.stroke()
      c.translate(u, 2)
      c.rotate(-a)
      c.globalAlpha = Math.min(1, 7 * (1 - p), p * 9)
      sprite(c, 'hand', 15, 21, 49)
    } else if (step === 2) {
      sprite(c, 'hand', x + 30, y + 76 - 20 * Math.sin(t * 5), 52)
    }
    c.restore()
  }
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
  render(s: GameSimulation, dt: number, guide: number, stick?: Stick) {
    const c = this.c,
      w = this.w,
      h = this.h,
      k = this.scale
    if (this.theme !== s.theme) {
      this.sky.width = Math.round(w * Math.min(1.5, this.dpr))
      this.sky.height = Math.round(h * Math.min(1.5, this.dpr))
      paintSky(this.sky.getContext('2d')!, this.sky.width, this.sky.height, s.theme)
      this.theme = s.theme
    }
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.drawImage(this.sky, 0, 0, w, h)
    this.clock += dt
    const t = this.clock
    this.shake = Math.max(0, this.shake - 45 * dt)
    this.flash = Math.max(0, this.flash - 1.8 * dt)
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
        c.globalAlpha = p * 0.89
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(b.x, b.y)
        c.strokeStyle = s.buff > 0 ? '#ffd134a3' : '#fee98877'
        c.lineWidth = p * (s.buff > 0 ? 57 : 31)
        c.stroke()
        c.strokeStyle = '#ffffe8'
        c.lineWidth = 11 * p
        c.stroke()
        if (i % 4 === 0) sprite(c, 'glint', a.x + Math.sin(i) * 22, a.y - 17, p * 40)
      }
      c.restore()
    }
    let i = 0
    for (const d of s.drops) {
      if (!visible(d, 25) || (s.status === 'ready' && this.screen(s, d).y < 116)) continue
      const size = (d.value > 1 ? 48 : 28) + 3 * Math.sin(t * 4 + i++)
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
        const size = m.radius * (m.hit > 0 ? 2.05 : 2.38)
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
        const width = size * (1 + wobble * 0.046),
          height = size * (1 - wobble * 0.046)
        if (boss) {
          c.scale(width / 240, height / 240)
          king(c, sprite, s.theme, s.phase, s.plan.crown || s.endless, t)
        } else if (elite) {
          sprite(c, 'elite' + m.variant, 0, 0, width * 1.44, height * 1.44)
        } else {
          const name = m.kind === 'pink' ? 'slime' : m.kind === 'small' ? 'slime2' : m.kind
          sprite(c, name, 0, 0, width, height)
        }
        c.restore()
        if (charging) {
          if (elite) sprite(c, 'alert', m.x, m.y - 76, 43 + 5 * Math.sin(t * 23))
          else label(c, '!', m.x, m.y - 36, 28, '#fff539', '#c22539')
        }
      }
    }
    for (const b of s.bullets) {
      if (b.type < 0 || !visible(b, 36)) continue
      c.save()
      c.translate(b.x, b.y)
      c.rotate(Math.atan2(b.vy, b.vx))
      const g = c.createLinearGradient(-79, 0, 5, 0)
      g.addColorStop(0, '#fffede00')
      g.addColorStop(1, b.type === 4 ? '#a2ffff' : '#fff5b2')
      path(c, 'M-79 -1 L0 -10 7 0 0 10Z', g)
      if (b.type === 2 || b.type === 0) {
        c.rotate(1.57 + t * (b.type === 2 ? 12 : 0))
        sprite(c, 'blade', 0, 0, b.type === 0 ? 65 : 87)
      } else sprite(c, 'star', 0, 0, 32)
      c.restore()
    }
    this.effects(dt)
    this.pilot(s, t)
    // Keep incoming shots readable through blade arcs, stars and pop effects.
    for (const b of s.bullets) {
      if (b.type >= 0 || !visible(b, 44)) continue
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
    if (this.flash > 0) {
      c.fillStyle = 'rgba(255,248,195,' + this.flash + ')'
      c.fillRect(0, 0, w, h)
    }
    if (this.hurt > 0) {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.5)
      g.addColorStop(0.34, 'transparent')
      g.addColorStop(1, 'rgba(255,27,64,' + this.hurt * 1.8 + ')')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
    if (guide >= 0 && guide < 4) this.guide(s, guide, t)
    if (stick) {
      c.save()
      const { x, y, dx, dy } = stick
      circle(c, x, y, 51, '#07377944')
      c.lineWidth = 2
      c.strokeStyle = '#ffffffba'
      circle(c, x, y, 51)
      circle(c, x + dx, y + dy, 20, '#ffdc5ac9')
      circle(c, x + dx, y + dy, 20)
      c.restore()
    }
    this.warning(s)
  }
}
