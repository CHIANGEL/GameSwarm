import { chapter, LEVELS, mission, counter, dieNames, starsEarned } from '../core/campaign'
import { packSize, countersWave, recap } from '../core/simulation'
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
import { Layout } from './layout'
import { bench, type View } from './bench'
import type { CoreState, Point, GameEvent, Kind } from '../core/types'
import { isAttack, bossStrikes } from '../core/simulation'

type Particle = Point & {
  dx: number
  dy: number
  age: number
  duration: number
  size: number
  color: string
  text?: string
  coin?: boolean
}
type Shot = { from: Point; to: Point; age: number; kind: Kind }
const spot = (k: Kind) =>
  k === 'cannon' ? { x: 239, y: 461 } : k === 'fan' ? { x: 385, y: 318 } : { x: 356, y: 418 }
const road = (p: number) => trail(0.37 + 0.63 * p)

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
    label(c, name, 140, 591, 29, cream, ink, 4, 204)
    if (s.level >= 3) {
      const match = counter(s),
        ready = countersWave(v.sim)
      const colors = dieColors[match]
      box(c, 265, 564, 219, 51, 16, grad(c, 565, 610, colors[1], colors[2]), ink, 4)
      label(c, dieNames[match] + (ready ? ' ON!' : ' bonus'), 375, 591, 29, cream, ink, 4, 197)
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
    if (s.combo > 1) label(c, '×' + s.combo + ' COMBO', 625, 577, 40, '#fff13d', '#6d230d', 7)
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
        p.y - 38 - 70 * f,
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
function projectile(c: C, sh: Shot) {
  const f = sh.age / 0.16,
    dx = sh.to.x - sh.from.x,
    dy = sh.to.y - sh.from.y
  at(
    c,
    sh.from.x + f * dx,
    sh.from.y + f * dy,
    () => {
      const cannon = sh.kind === 'cannon'
      path(c, [-59, 0, -18, -5, -32, -13, 3, -5, 3, 5, -40, 10, -24, 4], cannon ? '#ff9a14' : '#fff074', '')
      path(c, [-39, 0, -4, -3, -4, 4], '#fffce1', '')
      if (cannon) {
        oval(c, 0, 0, 22, 10, grad(c, -10, 10, '#fffedf', '#eea466', '#b65222'), ink, 2)
        path(c, [8, -9, 23, 0, 8, 9], '#ff4815', ink, 1.4, true)
        path(c, [-9, -8, -9, 8], '', '#fffaf4', 5)
      } else gear(c, 0, 0, 19, f * 8)
    },
    1,
    Math.atan2(dy, dx),
  )
}

export class CanvasRenderer {
  layout = new Layout(innerWidth, innerHeight)
  ctx: C
  private shots: Shot[] = []
  private board: Particle[] = []
  private fx: Particle[] = []
  private shake = 0
  private recoil: Record<string, number> = {}
  private dpr = 1
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.resize()
  }
  resize() {
    this.layout = new Layout(innerWidth, innerHeight)
    this.dpr = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(this.layout.w * this.dpr)
    this.canvas.height = Math.round(this.layout.h * this.dpr)
  }
  clear() {
    this.board = []
    this.shots = []
    this.fx = []
    this.shake = 0
    this.recoil = {}
  }
  burst(p: Point, merge = false, counter = false) {
    spray(this.board, p, merge ? 42 : 16, ['#fff75e', '#fffadb', '#ffb011'], merge ? 22 : 12)
    if (merge || counter)
      this.board.push({
        ...p,
        dx: -0.09,
        dy: 0,
        duration: 1,
        age: 0,
        text: counter ? 'COUNTER!' : 'UPGRADE!',
        size: 32,
        color: '#fff544',
      })
  }
  event(e: GameEvent, s: CoreState) {
    const p = road(e.p)
    if (e.type === 'shoot') {
      const kind = s.items.find((i) => i.id === e.id)!.kind
      this.recoil[kind] = 1
      this.shots.push({ kind, from: spot(kind), to: p, age: 0 })
    }
    if (e.type === 'hit') {
      const crit = e.crit
      spray(this.fx, p, crit ? 16 : 5, ['#fff9a3', '#ffde35', '#fff8dc'])
      // Keep adjacent damage bursts readable during a full-pack volley.
      const previous = this.fx.find((a) => a.text && Math.abs(a.x - p.x) < 130 && Math.abs(a.y - p.y) < 74)
      if (!previous || (crit && previous.size < 40)) {
        if (previous) previous.duration = previous.age

        this.fx.push({
          ...p,
          dx: -0.16,
          dy: 0,
          duration: crit ? 0.43 : 0.28,
          age: 0,
          text: e.damage + (crit ? '! ×2' : ''),
          size: crit ? 45 : 32,
          color: crit ? '#ffde26' : '#fff9c9',
        })
      }
      if (crit) this.shake = 0.25
    }
    if (e.type === 'kill') {
      spray(this.fx, p, 12, ['#da85ff', '#fff887', '#ffbb35'])
      this.fx.push({ ...p, dx: 0, dy: 0, duration: 0.55, age: 0, coin: true, color: '', size: 0 })
    }
    if (e.type === 'hurt' || e.type === 'block') {
      this.shake = 1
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
    this.shake = Math.max(0, this.shake - 4 * dt)
    c.save()
    const aspect = this.layout.fw / this.layout.fh
    const stretch = Math.max(1, Math.min(1.1, 1.18 / aspect))
    c.translate(378, 0)
    c.scale(stretch, 1)
    c.translate(-378, 0)
    c.save()
    c.translate(Math.sin(75 * t) * this.shake * 6, Math.cos(t * 69) * this.shake * 5)
    const theme = chapter(s.level)
    field(c, theme, t)
    if (s.status === 'prep') {
      for (let k = 0; k < 7; k++) {
        const p = trail(0.299 + 0.088 * k + 0.006 * Math.sin(t * 2 + k))
        slime(
          c,
          p.x,
          p.y,
          k === 3 ? s.upcoming : k % 2 === 0 || s.upcoming === 'boss' ? 'jelly' : s.upcoming,
          t + 0.51 * k,
          0,
          theme,
        )
      }
    }
    const guns = s.items.filter((i) => isAttack(i) && (i.x >= 0 || (s.status === 'prep' && s.wave === 1)))
    const kinds = [...new Set(guns.map((i) => i.kind))]
    const side = kinds.find((k) => k !== 'cannon' && k !== 'fan')
    for (const kind of ['fan', side, 'cannon'] as const) {
      if (!kind || !kinds.includes(kind)) continue
      const p = spot(kind)
      const r = this.recoil[kind] || 0
      this.recoil[kind] = Math.max(0, r - 5 * dt)
      const rank = Math.max(...guns.filter((i) => i.kind === kind).map((i) => i.rank))
      turret(c, p.x, p.y, kind, rank, t, r)
      if (r > 0.35) star(c, p.x + 61, p.y - 10, 25 * r, '#fff5ae')
    }
    if (s.status === 'battle') {
      for (let n = s.spawned; n < Math.min(s.spawned + 5, s.count); n++) {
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
      slime(c, p.x, p.y, e.kind, t + e.id * 0.44, e.hit, theme)
      if (e.hp < e.maxHp || e.kind === 'boss') {
        const y = p.y - (e.kind === 'boss' ? 90 : 58)
        box(c, p.x - 28, y, 56, 8, 4, '#611e23', ink, 2)
        box(c, p.x - 27, y + 1, (54 * e.hp) / e.maxHp, 6, 3, e.slow ? '#74effc' : '#acfa42', '')
      }
    }
    for (let k = this.shots.length - 1; k >= 0; k--) {
      const sh = this.shots[k]
      sh.age += dt * Math.min(v.speed, 1.65)
      if (sh.age > 0.16) this.shots.splice(k, 1)
      else projectile(c, sh)
    }
    c.restore()
    particles(c, this.fx, dt)
    c.restore()
    c.save()
    const ratio = Math.min(1.12, Math.max(0.78, aspect / 1.18))
    c.scale(1, ratio)
    controls(c, v, ratio)
    c.restore()
    if (s.status === 'won' || s.status === 'lost') {
      const won = s.status === 'won'
      const title = won ? (s.wave === 8 ? 'CAMP SAVED!' : 'WAVE CLEAR!') : 'CAMP OVERRUN!'
      const slots = packSize(s.level, s.wave + 1).capacity - s.capacity
      const detail = won
        ? s.wave === 8
          ? s.level === LEVELS
            ? 'Endless watch unlocked'
            : s.level > LEVELS
              ? 'Watch the next moon'
              : 'Next camp unlocked'
          : '+15 coins' +
            (slots ? '   •   +' + slots + (slots === 1 ? ' pack slot' : ' pack slots') : '   •   Full pack')
        : recap(v.sim)
      if (won && s.wave === 8) {
        for (let k=0; k<3; k++) {
          const r = k===1 ? 48 : 39
          const points = Array.from({length:10},(_,i) => {
            const a=i*Math.PI/5, length= i%2 ? r*0.52 : r
            return [378 + (k-1)*88 + Math.sin(a)*length, (k===1 ? 172 : 192)- Math.cos(a)*length]
          }).flat()
          path(c, points, k<starsEarned(s) ? grad(c,145,215,'#fff9a8','#ffcd24','#f4810b') : '#92705b',ink,6,true)
        }
      }
      wooden(c, 130, 236, 496, 149, 32)
      label(c, title, 378, 291, 55, won ? '#ffec48' : '#ff9264', ink, 8, 445)
      label(c, detail, 378, 347, 29, cream, ink, 4, 432)
      if (won) {
        gear(c, 135, 252, 40, t)
        gear(c, 621, 252, 40, -t)
      }
    }
  }
  render(v: View, dt: number) {
    const c = this.ctx,
      l = this.layout
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.lineJoin = c.lineCap = 'round'
    c.fillStyle = '#a55c30'
    c.fillRect(0, 0, l.w, l.h)
    c.save()
    c.beginPath()
    c.rect(l.bx, l.by, l.bw, l.bh)
    c.clip()
    c.fillStyle = grad(c, 0, l.h, '#b76937', '#ce8d4a', '#9b5224')
    c.fillRect(l.bx, l.by, l.bw, l.bh)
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
  }
}
