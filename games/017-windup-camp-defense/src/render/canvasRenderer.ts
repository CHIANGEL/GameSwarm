import { knockout, victory } from './trophy'
import { chapter, comboGoal, LEVELS, mission, counter, dieNames } from '../core/campaign'
import { Opening, king } from './opening'
import { atGate, GATE_POSITION, countersWave, recap, isAttack, bossStrikes } from '../core/simulation'
import { dieColors } from './toys'
import {
  type C,
  at,
  ink,
  cream,
  oval,
  box,
  grad,
  wooden,
  roundButton,
  label,
  heart,
  coin,
  path,
  star,
  gear,
  TAU,
} from './paint'
import { field, slime, trail, turret } from './field'
import { spotlight } from './spotlight'
import { Volley, road, spot } from './volley'
import { Layout } from './layout'
import { bench, type View } from './bench'
import type { CoreState, Point, GameEvent } from '../core/types'

type Particle = Point & {
  dx: number
  dy: number
  age: number
  duration: number
  size: number
  color: string
  total?: number
  text?: string
  coin?: boolean
}
function controls(c: C, v: View, ratio: number) {
  const s = v.sim.s
  wooden(c, 19, 17, 448, 66, 23)
  box(c, 29, 26, 175, 48, 14, grad(c, 27, 75, '#fff5d7', '#f4cd90'), '#87471e', 2.2)
  label(c, 'WAVE ' + s.wave + '/8', 116, 52, 34, '#613415', ink, 0, 159)
  for (let i = 0; i < 3; i++) heart(c, 236 + 44 * i, 52, i < s.hearts)
  coin(c, 379, 50, 19)
  label(c, String(s.coins), 428, 52, 32, cream, ink, 5, 52)
  const route = mission(s.level)
  wooden(c, 23, 94, 186, 53, 17, true)
  path(c, [37, 108, 48, 104, 59, 110, 70, 106, 70, 132, 59, 137, 48, 132, 37, 136], '#92cc40', ink, 3, true)
  path(c, [48, 105, 48, 132, 59, 136, 59, 110], '#ffec9f', ink, 2, true)
  label(
    c,
    s.level > LEVELS ? 'NIGHT ' + (s.level - LEVELS) : 'MAP   LV ' + s.level,
    139,
    122,
    27,
    '#703211',
    ink,
    0,
    116,
  )
  if (route.tag !== 'CAMP') {
    const shades =
      route.tag === 'HARD'
        ? ['#ffb038', '#e92d1d']
        : route.tag === 'BONUS'
          ? ['#95de2d', '#258a36']
          : ['#e583fa', '#732599']
    box(c, 217, 98, 115, 45, 14, grad(c, 98, 142, ...shades), ink, 4)
    label(c, route.tag, 274, 122, 29, '#fffaca', ink, 4, 100)
  }
  for (const x of [704, 623, 542]) roundButton(c, x, 51, 34)
  label(c, '?', 704, 53, 48, ink, ink, 0)
  path(c, [606, 46, 614, 46, 624, 37, 624, 65, 614, 57, 606, 57], ink, ink, 2, true)
  for (let k = 0; k < 2; k++) {
    c.beginPath()
    c.arc(620, 51, 12 + 6 * k, -0.83, 0.83)
    c.lineWidth = 3
    c.strokeStyle = ink
    c.stroke()
  }
  box(c, 533, 36, 18, 30, 4, '', ink, 3.5)
  path(c, [540, 61, 544, 61], '', ink, 2)
  for (const u of [-1, 1])
    path(c, [542 + u * 14, 42, 542 + u * 18, 46, 542 + u * 15, 54, 542 + u * 18, 60], '', ink, 3.3)
  for (const [x, off] of [
    [542, !v.haptics],
    [623, v.muted],
  ] as const)
    if (off) {
      path(c, [x - 15, 67, x + 15, 35], '', cream, 9)
      path(c, [x - 15, 67, x + 15, 35], '', '#e54124', 5.5)
    }
  const goal = comboGoal(s)
  if (goal && (s.status === 'prep' || s.status === 'battle')) {
    const linked = countersWave(v.sim)
    const off = !linked && (s.status === 'battle' || s.dice.some((d) => d.x >= 0))
    const color = s.streakPrize ? '#138757' : off ? '#a63633' : '#552698'
    box(c, 23, 157, 300, 115, 23, color, ink, 5)
    box(c, 29, 163, 288, 103, 19, '', s.streakPrize ? '#fff268' : '#ffffff55', 3)
    label(c, off ? 'CRIT OFF' : linked ? 'CRIT ON' : 'LINK CRIT', 115, 193, 34, cream, ink, 4, 155)
    label(c, '+' + (off ? 0 : goal * 10), 251, 193, 38, '#ffed41', ink, 5, 108)
    box(c, 44, 222, 258, 32, 14, '#361d41', ink, 3)
    const chain = s.streakPrize ? goal : Math.min(goal, s.combo)
    if (chain) box(c, 46, 224, (254 * chain) / goal, 28, 12, off ? '#aa5257' : '#3ccba3')
    label(c, s.streakPrize ? 'BONUS WON!' : 'COMBO  ' + chain + ' / ' + goal, 173, 238, 28, '#fff', ink, 4)
  }
  c.translate(0, 640 / ratio - 640)
  if (s.status === 'prep') {
    const name = {
      jelly: 'Jelly bugs',
      rush: 'Fast bugs',
      armor: 'Armored bugs',
      spit: 'Bubble spitters',
      split: 'Split bugs',
      mini: 'Minis',
      boss: s.level >= 10 ? 'Piercing king' : 'King bug',
    }[s.upcoming]
    wooden(c, 26, 564, 230, 51, 17)
    label(c, atGate(s) ? 'King ambush!' : name, 140, 591, 29, cream, ink, 4, 204)
    if (!atGate(s)) {
      const match = counter(s),
        ready = countersWave(v.sim)
      const colors = dieColors[match]
      box(c, 265, 564, 219, 51, 16, grad(c, 565, 610, colors[1], colors[2]), ink, 4)
      label(c, dieNames[match] + (ready ? ' ON!' : ' ×2 pts'), 375, 591, 29, cream, ink, 4, 197)
    }
  } else if (s.status === 'battle') {
    wooden(c, 26, 560, 228, 54, 17)
    box(c, 39, 578, 202, 20, 10, '#4c2617')
    box(
      c,
      40,
      578,
      Math.max(6, (200 * (s.spawned + s.children - s.enemies.length)) / (s.count + s.children)),
      19,
      9,
      grad(c, 578, 597, '#dafe3a', '#4cb927'),
      '#43661a',
      1.5,
    )
    label(c, s.spawned + s.children - s.enemies.length + ' / ' + (s.count + s.children), 140, 588, 26)
    if (s.combo > 1) label(c, '×' + s.combo + ' COMBO', 621, 577, 43, '#fff13d', '#6d230d', 7, 239)
  }
}
function spray(p: Particle[], at: Point, n: number, colors: string[], size = 12) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU,
      speed = 65 + Math.random() * 210
    p.push({
      ...at,
      dx: Math.sin(a) * speed,
      dy: Math.cos(a) * speed - 90,
      age: 0,
      duration: Math.random() * 0.33 + 0.29,
      size: Math.random() * size + 5,
      color: colors[i % colors.length],
    })
  }
}
function particles(c: C, ps: Particle[], dt: number) {
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]
    p.age += dt
    if (p.age >= p.duration) {
      ps.splice(i, 1)
      continue
    }
    const f = p.age / p.duration
    c.save()
    c.globalAlpha = Math.min(1, (1 - f) * 3)
    if (p.text) {
      at(
        c,
        Math.max(55, Math.min(687, p.x)),
        p.y - 36 - 88 * f,
        () => {
          label(c, p.text!, 0, 0, p.size, p.color, '#60200a', 7)
        },
        1 + Math.sin(f * Math.PI) * 0.14,
        p.dx,
      )
    } else if (p.coin) {
      const rate = f * f
      coin(c, p.x + (379 - p.x) * rate, p.y + (50 - p.y) * rate - 95 * Math.sin(f * Math.PI), 14)
    } else {
      const size = p.size * (1 - f * 0.75)
      const x = p.x + p.dx * p.age,
        y = p.y + p.dy * p.age + 260 * p.age * p.age
      at(c, x, y, () => star(c, 0, 0, size, p.color), 1, f * 6)
    }
    c.restore()
  }
}
export class CanvasRenderer {
  layout = new Layout(innerWidth, innerHeight)
  ctx: C
  guide: ReturnType<typeof spotlight> = null
  opening = new Opening()
  private volley = new Volley()
  stats() {
    return { ...this.volley.stats(), ...this.opening.stats(), pixelRatio: this.dpr }
  }
  private crown?: Point & { age: number }
  private board: Particle[] = []
  private fx: Particle[] = []

  private dpr = 1
  private native = 1
  private slowFrames = 0
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.resize()
  }
  resize() {
    this.layout = new Layout(innerWidth, innerHeight)
    this.native = Math.min(devicePixelRatio || 1, 2)
    this.slowFrames = 0
    this.rasterize(this.native)
  }
  private rasterize(scale: number) {
    this.dpr = scale
    this.canvas.width = Math.round(this.layout.w * this.dpr)
    this.canvas.height = Math.round(this.layout.h * this.dpr)
  }
  clear() {
    this.crown = undefined
    this.board = []
    this.opening = new Opening()
    this.volley = new Volley()
    this.guide = null
    this.fx = []
  }
  burst(p: Point, merge = false, counter = false) {
    if (this.board.length > 115) this.board.splice(0, this.board.length - 115)
    spray(
      this.board,
      p,
      merge ? 42 : counter ? 25 : 16,
      counter ? ['#72fff6', '#fffadb', '#ffe635'] : ['#fff75e', '#fffadb', '#ffb011'],
      merge ? 22 : 12,
    )
  }
  event(e: GameEvent, s: CoreState) {
    const p = road(e.p)
    this.volley.event(e, s, p)
    if (e.type === 'hit') {
      // Keep the king's face and breaking crown clear of damage numbers.
      const textY = e.bug === 'boss' ? Math.min(575, p.y + 114) : p.y
      // Close impacts share a total until the preceding number rises clear.
      const prev = this.fx.find(
        (a) => a.total && Math.abs(p.x - a.x) < 132 && Math.abs(textY - a.y) < 82 && a.age < 0.21,
      )
      if (prev) {
        prev.total! += e.damage
        if (e.crit) {
          prev.color = '#ffdf27'
          prev.size = 39
        }
        prev.text = String(prev.total) + (prev.size > 35 ? '!' : '')
      } else {
        this.fx.push({
          ...p,
          y: textY,
          dx: -0.12,
          dy: 0,
          duration: 0.33,
          age: 0,
          total: e.damage,
          text: e.damage + (e.crit ? '!' : ''),
          size: e.crit ? 39 : 30,
          color: e.crit ? '#ffdf27' : '#fff9c9',
        })
      }
    }
    if (e.type === 'kill') {
      if (e.bug === 'boss') this.crown = { ...p, age: 0 }
      this.fx.push({ ...p, dx: 0, dy: 0, duration: 0.55, age: 0, coin: true, color: '', size: 0 })
    }
    if (e.type === 'hurt' || e.type === 'block') {
      this.fx.push({
        x: 355,
        y: 557,
        dx: 0,
        dy: 0,
        duration: 0.8,
        age: 0,
        text: e.type === 'block' ? 'BLOCK!' : '-' + e.damage,
        size: 44,
        color: '#ffc03a',
      })
    }
    if (e.type === 'win')
      for (let k = 0; k < 5; k++)
        spray(this.fx, { x: 200 + k * 100, y: 210 }, 20, ['#ffde26', '#8cff46', '#fffadc', '#ff9673'], 20)
  }
  private stage(c: C, v: View, dt: number) {
    const { t } = v,
      s = v.sim.s

    c.save()
    const aspect = this.layout.fw / this.layout.fh
    const stretch = Math.max(1, Math.min(1.1, 1.18 / aspect))
    c.translate(378, 0)
    c.scale(stretch, 1)
    c.translate(-378, 0)
    c.save()
    this.volley.begin(c, t, dt)
    const theme = chapter(s.level)
    field(c, theme, t)
    const ambush = s.status === 'prep' && atGate(s)
    const testing = ambush && this.opening.draw(c, v.sim, t)
    if (s.status === 'prep' && !ambush) {
      for (let k = 0; k < 7; k++) {
        const p = trail(0.299 + 0.088 * k + 0.006 * Math.sin(t * 2 + k))
        slime(
          c,
          p.x,
          p.y,
          comboGoal(s)
            ? v.sim.incoming(k)
            : k === 3 ? s.upcoming : k % 2 === 0 || s.upcoming === 'boss' ? 'jelly' : s.upcoming,
          t + 0.51 * k,
          0,
          theme,
        )
      }
    }
    const guns = s.items.filter((i) => isAttack(i) && (i.x >= 0 || (s.status === 'prep' && s.wave === 1)))
    const kinds = [...new Set(guns.map((i) => i.kind))]
    for (const kind of ['frost', 'fan', 'coil', 'cannon'] as const) {
      if (!kind || !kinds.includes(kind)) continue
      const p = spot(kind)
      const r = this.volley.kickback(kind, dt)
      const rank = Math.max(...guns.filter((i) => i.kind === kind).map((i) => i.rank))
      turret(c, p.x, p.y, kind, rank, t, r, testing || s.status === 'battle')

      if (r > 0.35) star(c, p.x + (kind === 'fan' ? 28 : 54), p.y - 10, 25 * r, '#fff5ae')
    }
    if (s.status === 'battle') {
      for (let n = s.spawned; n < Math.min(s.spawned + 5, s.count); n++) {
        // FIGHT can render before the first fixed tick spawns the ambush.
        if (n === 0 && atGate(s)) {
          king(c, road(GATE_POSITION), t, 0, 2.12)
          continue
        }
        const progress = 0.427 - (n - s.elapsedSec / v.sim.interval()) * 0.089
        if (progress < 0.07) continue
        const p = trail(progress)
        slime(c, p.x, p.y, v.sim.incoming(n), t + n * 0.44, 0, theme)
      }
    }
    for (const e of s.enemies) {
      const p = road(e.p)
      if (e.kind === 'boss' && s.level >= 10) {
        const target = bossStrikes.find((n) => n > e.p)
        if (target) {
          const progress = 1 - (target - e.p) / 0.23
          c.beginPath()
          c.arc(p.x, p.y - 5, 56, -Math.PI / 2, -Math.PI / 2 + progress * TAU)
          c.lineWidth = 10
          c.strokeStyle = ink
          c.stroke()
          c.lineWidth = 6
          c.strokeStyle = progress > 0.65 ? '#ff5c34' : '#ffe426'
          c.stroke()
        }
      }
      const firstKing = atGate(s) && e.kind === 'boss'
      if (firstKing) king(c, p, t, this.volley.flash(e.id), 2.12)
      else slime(c, p.x, p.y, e.kind, t + e.id * 0.44, this.volley.flash(e.id), theme)
      if (e.hp < e.maxHp || e.kind === 'boss') {
        if (firstKing) {
          box(c, p.x - 97, p.y - 171, 194, 23, 11, '#531534', ink, 4)
          box(c, p.x - 93, p.y - 167, Math.max(5, (186 * e.hp) / e.maxHp), 15, 8, '#ff5245', '', 0)
          continue
        }
        const y = p.y - (e.kind === 'boss' ? 90 : 58)
        box(c, p.x - 28, y, 56, 8, 4, '#611e23', ink, 2)
        box(c, p.x - 27, y + 1, (54 * e.hp) / e.maxHp, 6, 3, e.slow ? '#74effc' : '#acfa42', '')
      }
    }
    this.volley.paint(c, s, theme, t, dt, v.speed)
    c.restore()
    particles(c, this.fx, dt)
    if (this.crown) {
      knockout(c, this.crown, this.crown.age)
      this.crown.age += dt
      if (this.crown.age > 0.96) this.crown = undefined
    }
    c.restore()
    c.save()
    const ratio = Math.min(1.12, Math.max(0.78, aspect / 1.18))
    c.scale(1, ratio)
    controls(c, v, ratio)
    c.restore()
    if (s.status === 'won') victory(c, v)
    if (s.status === 'lost') {
      wooden(c, 130, 236, 496, 149, 32)
      label(c, 'CAMP OVERRUN!', 378, 291, 55, '#ff9264', ink, 8, 445)
      label(c, recap(v.sim), 378, 347, 29, cream, ink, 4, 432)
    }
  }
  render(v: View, dt: number) {
    const c = this.ctx,
      l = this.layout
    // Limit fill cost on sustained slow frames. Change resolution at most
    // once per battle, never during targeting, and restore it for the result.
    if (dt) this.slowFrames = Math.max(0, Math.min(12, this.slowFrames + (dt > 0.042 ? 1 : -1)))
    const fighting = v.sim.s.status === 'battle'
    if (fighting && this.dpr === this.native && this.slowFrames >= 7) {
      const budget = Math.max(0.78, Math.sqrt(540000 / (l.w * l.h)))
      if (budget < this.native * 0.93) this.rasterize(budget)
    } else if (!fighting && this.dpr !== this.native) this.rasterize(this.native)
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.lineJoin = c.lineCap = 'round'
    // Both panels paint their own opaque background. Only the margins
    // outside the board art and the camera shake gutter need a base.
    c.fillStyle = '#816335'
    c.fillRect(0, 0, l.fw, 8)
    c.fillRect(0, l.fh - 8, l.fw, 8)
    c.fillRect(0, 0, 8, l.fh)
    c.fillRect(l.fw - 8, 0, 8, l.fh)
    c.save()
    c.beginPath()
    c.rect(l.bx, l.by, l.bw, l.bh)
    c.clip()
    if (l.ox - 139 * l.scale > l.bx || l.oy - 14 * l.scale > l.by) {
      c.fillStyle = grad(c, 0, l.h, '#b76937', '#ce8d4a', '#9b5224')
      c.fillRect(l.bx, l.by, l.bw, l.bh)
    }
    c.translate(l.ox, l.oy)
    c.scale(l.scale, l.scale)
    bench(c, v)
    particles(c, this.board, dt)
    c.restore()
    c.save()
    c.beginPath()
    c.rect(0, 0, l.fw, l.fh)
    c.clip()
    c.scale(l.fw / 756, l.fh / 640)
    this.stage(c, v, dt)
    c.restore()
    if (l.land) {
      c.fillStyle = ink
      c.fillRect(l.fw - 3, 0, 5, l.h)
      c.fillStyle = '#ffcf83'
      c.fillRect(l.fw + 2, 0, 2, l.h)
    }
    this.guide = spotlight(c, l, v)
  }
}
