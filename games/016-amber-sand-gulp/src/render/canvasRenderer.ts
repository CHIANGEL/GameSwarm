import type { GameSimulation } from '../core/simulation'
import { clamp, type Point, type Circle, type Pulse, type Kind } from '../core/types'
import { arc, colors, down, fill, gem, glow, label, layer, oval, spark, TAU, type C } from './art'
import { backdrop, Grooves } from './sand'
import { Spotlight, lodgedEgg } from './spotlight'
import { drawPtero } from './ptero'

interface Particle extends Point {
  vx: number
  vy: number
  size: number
  age: number
  life: number
  color: string
  kind?: Kind
  type: 'star' | 'grit' | 'confetti' | 'spill' | 'ring' | 'caption'
  text?: string
}
function pinwheel(c: C, p: Circle, teal: boolean, left: number, time: number) {
  const { x, y, r } = p
  const edge = left ? (teal ? '#066688' : '#b14516') : '#217343'
  c.save()
  c.translate(x, y)
  c.lineJoin = 'round'
  oval(c, 2, 4, r, r, '#7b3e2442')
  oval(c, 0, 0, r, r, left ? (teal ? '#037ca7' : '#ee8329') : '#3ece72')
  arc(c, 0, 0, r + 1, 2.6, '#fffbcd')
  c.save()
  c.rotate(time * (left ? 1.6 : 3.7))
  for (let i = 0; i < 5; i++) {
    c.rotate(TAU / 5)
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(-r * 0.55, -r * 0.52, 0, -r * 0.95)
    c.lineTo(r * 0.52, -r * 0.45)
    c.closePath()
    c.fillStyle = left ? (teal ? '#72ffff' : '#ffed46') : '#a4ff92'
    c.fill()
    c.strokeStyle = edge
    c.lineWidth = 1
    c.stroke()
    fill(c, 'M0 0 L0 -20 Q-9 -14 0 0', '#fff9')
  }
  c.restore()
  oval(c, 0, 0, 11, 11, '#fffbd9')
  arc(c, 0, 0, 11, 1.5, edge)
  if (left) label(c, String(left), 0, 1, 15, edge, '#fffbd9')
  else {
    c.beginPath()
    c.moveTo(-5, 0)
    c.lineTo(-1, 5)
    c.lineTo(6, -5)
    c.strokeStyle = edge
    c.lineWidth = 3.5
    c.lineCap = 'round'
    c.stroke()
  }
  c.restore()
}

function pit(c: C, p: Circle, danger: boolean, time: number) {
  const { x, y, r } = p
  arc(c, x, y, r, 5, '#ffd68b')
  arc(c, x, y, r - 1, 3, danger ? '#9f2529' : '#026580')
  oval(
    c,
    x,
    y,
    r - 2,
    r - 2,
    down(
      c,
      y - r,
      y + r,
      ...(danger ? ['#4d1826', '#ba302b', '#ff6e1a'] : ['#03346f', '#087fca', '#42f3fa']),
    ),
  )
  if (danger) {
    for (let j = -1; j <= 1; j++) {
      const bx = x + j * 10,
        by = y + 10 - Math.abs(j) * 4
      fill(
        c,
        'M' + (bx - 6) + ' ' + by + ' l6 -21 l6 21Z',
        down(c, by - 21, by, '#fff8d9', '#ff8057'),
        '#8c2128',
        1.4,
      )
    }
  } else {
    arc(c, x, y + 5, r * 0.55, 2.5, '#9dfeff', time * 2, time * 2 + 4.4)
    arc(c, x, y + 5, r * 0.31, 2.7, '#fff', time * 2 + 2, time * 2 + 6.5)
  }
}

export class CanvasRenderer {
  readonly spotlight = new Spotlight()
  private flash = 0
  private bloom = 0
  private hits = new Map<number, number>()
  private sandCount = 0
  private peakParticles = 0
  private lastTempo = 0
  private tremor = 0
  private chapter = 1
  private c: C
  // The two flanks of a wide bay never move during a dig. Only the
  // sand cliff and its immediate splash margin need a live surface.
  private coast = layer(1, 1)
  private field = layer(1, 1)
  private cut?: object
  private support: Point | null = null
  private inset = 0
  private grooves = new Grooves()
  private dpr = 1
  private scale = 1
  private x0 = 0
  private y0 = 0
  private time = 0
  private gulp = 0
  private shake = 0
  private effects: Particle[] = []
  private lastDouble = 0
  private birth = 0
  private lastStage = ''
  private lastScore = 0
  private drawing = false
  private lastGulp = -10
  private lastGrowth = -10
  private lastEgg = -10
  private wide = false
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.coast.canvas.id = 'coast'
    this.coast.canvas.setAttribute('aria-hidden', 'true')
    canvas.after(this.coast.canvas)
    this.resize()
  }

  get telemetry() {
    return {
      support: this.support,
      particles: this.effects.length,
      peakParticles: this.peakParticles,
      grains: this.sandCount,
      flash: this.flash,
      stretch: this.bloom,
      shake: this.tremor,
      contacts: this.hits.size,
      waves: this.effects.filter((p) => p.type === 'ring').length,
    }
  }
  resize() {
    this.spotlight.reset()
    const w = innerWidth,
      h = innerHeight
    const d = (this.dpr = Math.min(devicePixelRatio || 1, 2, 2200 / Math.max(w, h)))
    const s = (this.scale = Math.min(w / 400, h / 720))
    this.x0 = (w - 400 * s) / 2
    this.wide = this.x0 >= 75 * s
    this.y0 = (h - 720 * s) / 2
    const bg = this.coast
    bg.canvas.width = Math.ceil(w * d)
    bg.canvas.height = Math.ceil(h * d)
    const margin = Math.max(0, Math.floor((w - 548 * s) / 2))
    this.inset = Math.round(margin * d)
    bg.canvas.hidden = margin === 0
    this.canvas.style.marginLeft = margin + 'px'
    this.canvas.style.width = w - 2 * margin + 'px'
    this.canvas.width = this.field.canvas.width = bg.canvas.width - 2 * this.inset
    this.canvas.height = this.field.canvas.height = bg.canvas.height
    this.cut = undefined
    bg.setTransform(d * s, 0, 0, d * s, this.x0 * d, this.y0 * d)
    backdrop(bg, -this.x0 / s, 400 + this.x0 / s, this.y0 / s, this.chapter)
    const style = document.documentElement.style
    style.setProperty('--scene', s.toString())
    style.setProperty('--pad', this.y0 + 'px')
    style.setProperty('--left', this.x0 + 'px')
  }

  screen(p: Point) {
    return { x: p.x * this.scale + this.x0, y: p.y * this.scale + this.y0 }
  }
  world(x: number, y: number) {
    return { x: (x - this.x0) / this.scale, y: (y - this.y0) / this.scale }
  }
  reset() {
    this.spotlight.reset()
    this.hits.clear()
    this.flash = this.bloom = this.sandCount = this.peakParticles = this.tremor = 0
    this.effects = []
    this.shake = this.gulp = this.lastDouble = this.lastScore = 0
    this.lastGulp = this.lastGrowth = this.lastEgg = -10
    this.lastStage = ''
  }

  private burst(p: Point, type: Particle['type'], n: number, r: number) {
    const sand = type === 'grit',
      win = type === 'confetti'
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = Math.random() * (win ? 290 : sand ? 135 : 195) + 58
      const h = win
        ? ['#ff7083', '#ffe44d', '#83ffff', '#cfa2ff', '#fff']
        : sand
          ? ['#ffde8c', '#ffae30', '#cb6b14', '#fff3bc']
          : ['#fff48b', '#fff', '#ffe347', '#72fffa', '#ff9709']
      this.effects.push({
        x: p.x + Math.cos(a) * r,
        y: p.y + Math.sin(a) * r,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (win ? 470 : sand ? 32 : 60),
        size: Math.random() * (sand ? 3.2 : 6) + (sand ? 1.1 : 3),
        age: 0,
        life: (win ? 1.5 : sand ? 0.24 : 0.32) + Math.random() * 0.14,
        color: h[i % h.length],
        type,
      })
    }
    if (this.effects.length > 320) this.effects.splice(0, this.effects.length - 320)
  }
  gravel(p: Point, r: number, previous = p) {
    const dx = p.x - previous.x,
      dy = p.y - previous.y
    const length = Math.hypot(dx, dy)
    const steps = Math.max(1, Math.ceil(length / 9))
    const n = length < 1 ? 10 : Math.min(6, Math.max(1, Math.ceil((length * 0.55) / steps)))
    for (let i = 1; i <= steps; i++) {
      const f = i / steps
      this.burst({ x: previous.x + dx * f, y: previous.y + dy * f }, 'grit', n, r * 0.97)
    }
    this.sandCount += n * steps
  }
  private caption(p: Point, text: string) {
    this.effects.push({
      x: clamp(p.x, 68, 332),
      y: p.y - 28,
      vx: 0,
      vy: -65,
      size: 20,
      age: 0,
      life: 0.85,
      color: '#fff6ad',
      type: 'caption',
      text,
    })
  }
  react(e: Pulse) {
    switch (e.type) {
      case 'clink':
        if (e.ballId !== undefined) this.hits.set(e.ballId, 0.12)
        this.burst(e, 'star', e.strength! > 0.56 ? 3 : 1, 7)
        break
      case 'win':
        this.shake = 4.5
        this.flash = 1
        this.burst(e, 'confetti', 82, 45)
        break
      case 'gulp':
        const egg = e.kind === 'egg'
        if (egg) this.lastEgg = this.time
        this.gulp = 1
        this.flash = Math.max(this.flash, egg ? 1 : 0.68)
        this.bloom = Math.max(this.bloom, egg ? 1 : 0.5)
        this.shake = Math.max(this.shake, egg ? 3.3 : 0.8)
        if (e.combo % 5 === 0) this.lastTempo = this.time
        this.lastGulp = this.time
        this.burst(e, 'star', egg ? 24 : 8, egg ? 36 : 17)
        if (egg || e.combo % 6 === 0)
          this.effects.push({
            ...e,
            vx: 0,
            vy: 0,
            size: egg ? 36 : 24,
            age: 0,
            life: 0.28,
            color: '#afffff',
            type: 'ring',
          })
        break
      case 'grow':
        this.shake = 5.2
        this.flash = this.bloom = 1.22
        this.lastGrowth = this.time
        this.burst(e, 'star', 52, 39)
        this.effects.push({
          ...e,
          vx: 0,
          vy: 0,
          size: 65,
          age: 0,
          life: 0.6,
          color: '#ffff8f',
          type: 'ring',
        })
        break
      case 'light':
        this.burst(e, 'star', 5, 7)
        break
      case 'double':
        if (this.time - this.lastDouble > 0.43) {
          this.lastDouble = this.time
          this.caption(e, '×2!')
        }
        this.burst(e, 'star', 3, 15)
        break
      case 'open':
        this.burst(e, 'star', 25, 44)
        this.caption(e, 'OPEN!')
        break
      case 'plug':
        this.caption(e, 'SAFE!')
        this.burst(e, 'grit', 20, 15)
        break
      case 'bounce':
        this.gravel(e, 10)
        break
      case 'spill':
        this.effects.push({
          ...e,
          vx: 290,
          vy: -320,
          size: e.kind === 'egg' ? 22 : 10,
          age: 0,
          life: 0.51,
          color: '#ff6b49',
          type: 'spill',
        })
        break
      case 'reject':
        this.caption(e, 'Too big!')
        this.shake = 4
    }
  }

  private fx(dt: number) {
    const c = this.c
    this.peakParticles = Math.max(this.peakParticles, this.effects.length)
    for (const p of this.effects) {
      p.age += dt
      const life = 1 - p.age / p.life
      if (life <= 0) continue
      p.x += dt * p.vx
      p.y += dt * p.vy
      c.globalAlpha = Math.min(1, life * 3)
      switch (p.type) {
        case 'star':
          spark(c, p.x, p.y, p.size * life, p.color)
          break
        case 'grit':
          p.vy += dt * 680
          c.fillStyle = p.color
          const d = p.size * (0.6 + 0.5 * life)
          c.fillRect(p.x - d, p.y - d, d * 1.85, d * 1.38)
          break
        case 'confetti':
          p.vy += dt * 740
          oval(c, p.x, p.y, p.size * 0.48, p.size * 0.87, p.color, p.age * 8 + p.x)
          break
        case 'spill':
          p.vy += dt * 1200
          gem(c, p.kind!, p.x, p.y, p.size, p.age * 11)
          break
        case 'caption':
          label(c, p.text!, p.x, p.y, p.size * (1 + 0.2 * Math.sin(Math.min(1, p.age * 5) * Math.PI)))
          break
        case 'ring':
          const radius = p.size * (0.6 + 1.52 * (1 - life * life))
          c.globalAlpha = life
          arc(c, p.x, p.y, radius, life * 9, p.color)
          arc(c, p.x, p.y, radius * 0.86, life * 4, '#6affff')
          for (let i = 0; i < 12; i++) {
            const a = (i * TAU) / 12 + p.age
            spark(c, p.x + Math.sin(a) * radius, p.y + Math.cos(a) * radius, life * 10)
          }
          break
      }
    }
    c.globalAlpha = 1
    this.effects = this.effects.filter((p) => p.age < p.life)
  }

  render(sim: GameSimulation, dt: number, showGuide: boolean | 'intro', pointer: Point | null) {
    if (this.chapter !== sim.map.chapter) {
      this.chapter = sim.map.chapter
      this.resize()
    }
    const c = this.c,
      d = this.dpr,
      k = d * this.scale,
      s = sim.state,
      m = sim.map
    const time = (this.time += dt),
      { x, y, r } = s.mouth
    const latest = sim.terrain.stamps.at(-1)
    const left = d * this.x0 - this.inset
    if (!this.cut || this.cut !== latest) {
      const scene = this.field
      scene.resetTransform()
      scene.drawImage(this.coast.canvas, -this.inset, 0)
      scene.setTransform(k, 0, 0, k, left, d * this.y0)
      this.grooves.draw(scene, sim.terrain)
      this.cut = latest
    }
    c.resetTransform()
    c.drawImage(this.field.canvas, 0, 0)
    const shake = (this.tremor = this.shake * Math.sin(time * 85))
    this.shake = Math.max(0, this.shake - dt * 24)
    c.setTransform(
      k,
      0,
      0,
      k,
      left + Math.cos(time * 99) * this.shake * k * 0.55,
      d * this.y0 + shake * k,
    )
    if (this.lastStage !== sim.route || this.lastScore !== s.score || this.drawing !== !!pointer) {
      this.lastStage = sim.route
      this.lastScore = s.score
      this.drawing = !!pointer
      this.birth = time
      this.spotlight.reset()
    }
    const earlyEgg = s.level <= 2 && sim.route === 'egg'
    if (!pointer && sim.route === 'egg' && sim.eggsFalling) this.birth = time
    this.spotlight.update(
      c,
      sim,
      dt,
      !!showGuide && (!!pointer || time - this.birth > (earlyEgg ? 0.14 : s.moves ? 0.74 : 0)),
      !!pointer,
      showGuide === 'intro',
    )
    for (const [id, t] of this.hits)
      if (t <= dt) this.hits.delete(id)
      else this.hits.set(id, t - dt)
    this.flash = Math.max(0, this.flash - 6.8 * dt)
    this.bloom = Math.max(0, this.bloom - 4.85 * dt)

    // Keep the intake fixed. In the open starting bays the dragon can
    // lean into the stream without hiding a hazard or moving the brush.
    this.gulp = Math.max(0, this.gulp - dt * 8)
    const flex = this.bloom * Math.sin(6.1 * this.bloom)
    const surge = time - this.lastGrowth
    const openBay = s.level <= 2
    const grown = s.size === 1 ? 0 : 1 - Math.exp(-12 * surge)
    const zoom = openBay ? (this.wide ? 1.52 + 0.29 * grown : 1.17 + 0.15 * grown) : 1
    if (surge < 1.05 || time - this.lastEgg < 0.48) {
      const age = Math.min(surge, (time - this.lastEgg) * 2)
      c.save()
      c.translate(x, y)
      c.rotate(age * 0.17)
      c.globalAlpha = 0.72 * Math.max(0, 1 - age / 1.05)
      glow(c, 0, 0, 200, '#ffffb8', '#ffdf3600')
      c.fillStyle = '#fffcdc99'
      for (let i = 0; i < 18; i++) {
        c.rotate(TAU / 18)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(137 + (i % 3) * 23, -11)
        c.lineTo(137 + (i % 3) * 23, 11)
        c.fill()
      }
      c.restore()
    }
    c.save()
    c.translate(x, y)
    if (openBay) c.rotate((zoom - 1) * 0.43)
    c.scale(zoom * (1 - flex * 0.086), zoom * (1 + flex * 0.071))
    drawPtero(c, 0, 0, time, this.gulp, s.status === 'won')
    c.restore()
    for (const p of m.pits) pit(c, p, m.lava, time)
    if (m.plug) {
      if (sim.plugged) {
        gem(c, 'stone', m.plug.x, m.plug.y, 24)
        label(c, 'OK', m.plug.x, m.plug.y, 15, '#d8ff7a', '#28562d')
      } else {
        const { x, y, r } = m.plug
        pit(c, m.plug, true, time)
        c.save()
        c.setLineDash([6, 4])
        c.lineDashOffset = -time * 20
        arc(c, x, y, r + 3, 3.2, '#fff')
        c.restore()
        const stone = sim.balls.find((b) => b.kind === 'stone' && !b.gone)
        if (stone && !stone.awake) {
          c.save()
          c.translate((stone.x + x) / 2, (stone.y + y) / 2 + Math.sin(time * 4) * 2)
          c.rotate(-Math.atan2(x - stone.x, y - stone.y))
          fill(c, 'M-10 -6 L0 0 L10 -6 L10 1 L0 9 L-10 1Z', '#fffbdc', '#8a3c1c', 1.7)
          c.restore()
        }
      }
    }
    for (const [i, p] of m.rocks.entries()) {
      oval(c, p.x + 5, p.y + 9, p.r, p.r * 0.92, '#7d2b1765', i % 2 ? 0.13 : -0.6)
      gem(c, 'rock', p.x, p.y, p.r * 0.91, i % 2 ? 0.18 : -0.62)
    }
    if (m.ring) {
      const { x, y, r } = m.ring
      for (let j = 0; j < 6; j++)
        arc(
          c,
          x,
          y,
          r - j * 1.45,
          2,
          ['#e14b64', '#ff8f2f', '#ffea42', '#50ef93', '#49d5ff', '#9e5eff'][j],
        )
      spark(c, x + Math.sin(time * 2) * r, y + Math.cos(time * 2) * r, 9)
      label(c, '×2', x, y, 18)
    }
    for (const [i, p] of m.mills.entries()) pinwheel(c, p, p.teal, sim.charge[i], time)
    if (m.gate && !sim.gateOpen) {
      const p = m.sources.egg
      const w = m.eggs * 24
      fill(
        c,
        'M' + (p.x - w) + ' 158 h' + 2 * w + ' v13 h-' + 2 * w + 'Z',
        down(c, 158, 171, '#fff4ad', '#e37f22', '#873713'),
        '#964921',
        1.7,
      )
      c.save()
      c.translate(p.x, 167)
      fill(c, 'M-6 0 v-5 a6 6 0 0 1 12 0 v5 h-3 v-5 a3 3 0 0 0 -6 0 v5 Z', '#fffce1', '#913d12', 2)
      fill(c, 'M-10 -3 h20 v14 h-20Z', '#ff5b3e', '#993819', 1.6)
      oval(c, 0, 3, 2.8, 3, '#fffacc')
      c.restore()
    }
    for (const b of sim.balls) {
      if (b.gone) continue
      const kind =
        b.kind === 'medium'
          ? 'medium'
          : b.kind === 'egg'
            ? 'egg'
            : b.kind === 'stone'
              ? 'stone'
              : !b.lit
                ? 'pearl'
                : b.id % 2
                  ? 'amber'
                  : 'rose'
      const stationary = b.kind === 'egg' && b.y < 147
      if (stationary) {
        oval(c, b.x + 8, b.y + 23, b.r * 1.25, 5, '#91331254', -0.04)
        if (sim.route === 'egg') {
          glow(c, b.x, b.y, 36, '#fffcef', '#ffed5e00')
          spark(c, b.x - 15, b.y - 16, 6 + 3 * Math.sin(time * 6 + b.id))
        }
      } else oval(c, b.x + b.r * 0.25, b.y + b.r * 0.4, b.r, b.r * 0.91, '#79280364')
      if (earlyEgg && b.kind === 'egg' && b.y < 316 && time - this.lastGrowth < 1.18) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 15)
        glow(c, b.x, b.y, 46, '#fff198', '#ffe24800')
        arc(c, b.x, b.y, 27 + 5 * pulse, 3, '#fff8af')
        spark(c, b.x + 18, b.y + 13, 8 + 6 * pulse)
      }
      const hit = (this.hits.get(b.id) ?? 0) / 0.12
      const falling = b.awake && b.lit && b.vy > 115 && b.kind !== 'stone'
      const speed = falling ? Math.min(1, (b.vy - 115) / 400) : 0
      if (speed) {
        c.beginPath()
        c.moveTo(b.x, b.y)
        c.lineTo(b.x - b.vx * 0.054, b.y - b.vy * 0.054)
        c.lineCap = 'round'
        c.strokeStyle = b.kind === 'medium' ? '#b6fff68c' : '#ffdc6980'
        c.lineWidth = b.r * 1.62
        c.stroke()
        c.strokeStyle = '#ffffdcb5'
        c.lineWidth = b.r * 0.56
        c.stroke()
        if (b.id % 4 === 0 || b.kind === 'egg') spark(c, b.x - b.r, b.y - b.r * 1.2, 10 * speed)
      }
      const size = b.r * this.spotlight.scaleFor(b) * (1 + speed * (openBay ? 0.23 : 0.1))
      if (hit) {
        c.save()
        c.translate(b.x, b.y)
        c.scale(1 + hit * 0.22, 1 - hit * 0.18)
        gem(c, kind, 0, 0, size, b.angle)
        c.globalAlpha = hit * 0.85
        oval(c, 0, 0, size, size, '#fff')
        c.restore()
      } else gem(c, kind, b.x, b.y, size, b.angle + ((b.id % 3) - 1) * 0.36)
    }

    c.save()
    c.translate(x, y)
    if (this.flash > 0) {
      c.save()
      c.globalAlpha = Math.min(0.8, this.flash)
      glow(c, 0, 0, r + 44, '#fff', '#ffef4d00')
      spark(c, 0, 0, r + 15 * this.flash, '#fff')
      c.restore()
    }
    const halo = colors(
      c.createRadialGradient(0, 0, r * 0.36, 0, 0, r + 18),
      '#fff75f00',
      '#ffff9569',
      '#ffe94300',
    )
    oval(c, 0, 0, r + 18, r + 18, halo)
    arc(c, 0, 0, r, 10, '#fff23a52')
    arc(c, 0, 0, r, 5, '#ffe84e')
    arc(c, 0, 0, r, 2.8, '#ffffdd')
    const spin = time * 2.9
    for (let i = 0; i < 3; i++)
      arc(c, 0, 0, r + 6, 1.8, '#82ffff', spin + (TAU / 3) * i, spin + (TAU / 3) * i + 1.54)
    spark(c, Math.cos(spin) * r, Math.sin(spin) * r, 8)
    c.restore()
    this.fx(dt)
    if (earlyEgg && surge < 0.78 && !pointer) {
      // A short comet takes the eye back to the second dig. It follows
      // the edge of the field, leaving the real cascade unobstructed.
      const to = m.paths.egg[0]
      for (let i = 0; i < 9; i++) {
        const f = (surge - i * 0.021) / 0.59
        if (f < 0 || f > 1) continue
        const u = Math.sin(f * Math.PI * 0.5)
        const px = x + (to.x - x) * u + (m.flip ? -1 : 1) * 58 * Math.sin(f * Math.PI)
        const py = y + (to.y - y) * f * f
        spark(c, px, py, 15 - i * 1.45, i % 2 ? '#ffea38' : '#fff')
      }
    }
    // Keep the size and combo readable over the widest growing ripple.
    c.save()
    c.translate(x, y)
    label(c, 'SIZE', r + 36, -7, 12)
    label(c, 'Lv.' + s.size, r + 36, 8, 15)
    const side = x > 246 ? -1 : 1
    if (time - this.lastGulp < 1.15 && s.combo >= 4) {
      const punch = Math.max(0, 1 - (time - this.lastTempo) * 5)
      const countX = side * (openBay ? 121 : 96)
      label(c, '×' + s.combo, countX, -54, (openBay ? 40 : 28) + 6 * punch, '#fffa91', '#552065')
      if (openBay) label(c, 'GULP!', countX, -23, 15, '#fff', '#552065')
    }
    c.restore()
    if (surge < 1.02 || (openBay && time - this.lastEgg < 0.57)) {
      const grew = surge < 1.02
      const age = grew ? surge : time - this.lastEgg
      const caption = grew ? 'SIZE UP!' : s.eggs + '/' + s.eggGoal + ' EGGS!'
      const width = openBay ? (grew ? 32 : 25) : 22
      const scale = 1 + 0.17 * Math.sin(Math.min(1, age * 4.5) * Math.PI)
      c.save()
      c.translate(openBay ? 305 : clamp(x + side * 98, 78, 322), 479 - 11 * age)
      c.rotate(-0.11)
      c.scale(scale, scale)
      c.globalAlpha = clamp(((grew ? 1.02 : 0.57) - age) * 5, 0, 1)
      label(c, caption, 0, 3, width, '#ff883f', '#532158')
      label(c, caption, 0, 0, width, '#fff689', '#532158')
      c.restore()
    }
    this.spotlight.draw(c, s.mouth)
    this.support = null
    if (
      !pointer &&
      !showGuide &&
      s.status === 'playing' &&
      s.eggs > 0 &&
      s.eggGoal - s.eggs === 1 &&
      time - this.lastGulp > 1.1
    ) {
      const egg = lodgedEgg(sim)
      if (egg) {
        const offset = egg.y + egg.r + 10,
          pulse = 0.5 + 0.5 * Math.sin(time * 8)
        this.support = { x: egg.x, y: offset }
        c.save()
        c.translate(egg.x, offset)
        glow(c, 0, 0, 25, '#fff991', '#ffdf5200')
        arc(c, 0, 0, 12 + 6 * pulse, 3, '#00c7dc')
        arc(c, 0, 0, 10 + 6 * pulse, 2, '#fffeec')
        c.translate(0, 4 * pulse - 4)
        fill(c, 'M-8 -5L0 1L8 -5V1L0 8L-8 1Z', '#fffb83', '#8e3920', 2)
        c.restore()
      }
    }
    if (this.inset) {
      const opacity = (1 - this.spotlight.dim).toFixed(3)
      if (+this.coast.canvas.style.opacity !== +opacity) this.coast.canvas.style.opacity = opacity
    }
    if (pointer && s.status === 'playing') {
      const r = sim.brushRadius
      arc(c, pointer.x, pointer.y, r, 2.6, '#fff7d9c4')
      arc(c, pointer.x, pointer.y, r - 4, 2.5, '#82fff4', -2.77, -0.37)
      spark(c, pointer.x, pointer.y - r, 8, '#fff')
    }
  }
}
