import { GameSimulation, GATE, RING, type Effect } from '../core/simulation'
import type { InteractiveTarget } from '../core/types'
import {
  at,
  bird,
  box,
  clamp,
  fish,
  flag,
  glow,
  mix,
  oval,
  paint,
  path,
  peg,
  sparkle,
  sprite,
  surface,
  text,
  tower,
  v,
  type C,
  type XY,
} from './art'
import { gate, header, knot, rope } from './props'
import { paintHarbor } from './harbor'
import { Impact, flashWhite } from './impact'
import { crownSchool, triple } from './crown'
import { Spotlight, pulse } from './guide'

const ease = (p: number) => p * p * (3 - 2 * p)
const point = (x: number, y: number) => ({ x, y })

export class CanvasRenderer {
  private c: C
  private bg!: HTMLCanvasElement
  // Fonts can finish after the first paint. Rebuild only the text-bearing sprites then.
  invalidateLabels() {
    this.gateArt.clear()
  }
  private gateArt = new Map<number, HTMLCanvasElement>()
  private poses = new Map<number, HTMLCanvasElement>()
  private density = 1
  private sprites: HTMLCanvasElement[] = []
  private forts: HTMLCanvasElement[] = []
  private posts: HTMLCanvasElement[] = []
  private impact = new Impact()
  private s = 1
  private w = 1
  private h = 1
  private span = 1
  private board = 1
  private ps = 1
  private hs = 1
  private now = 0
  private lastWind = 0
  private swap = 1
  private xs: number[] = []
  private targets: XY[] = []
  private gateFlash: number[] = []
  private hitFlash: number[] = []
  private dropped = 0
  private homeHit = 0
  private back = 0
  private retreat?: XY
  drag?: XY
  selected = false
  tutorial = false
  readonly guide = new Spotlight()
  constructor(
    private canvas: HTMLCanvasElement,
    public game: GameSimulation,
  ) {
    this.c = surface(canvas, false)
    this.reset(game)
  }
  reset(game: GameSimulation) {
    const sameBoard =
      this.bg &&
      this.game.level === game.level &&
      this.w === innerWidth &&
      this.h === innerHeight &&
      this.density === clamp(devicePixelRatio, 1, 2)
    this.game = game
    this.drag = this.retreat = undefined
    this.selected = false
    this.impact = new Impact()
    this.now = this.homeHit = this.dropped = this.back = 0
    this.swap = 1
    this.lastWind = game.wind
    // A retry only needs to replace live state. Keep the static harbor,
    // cached flight poses and all geometry at this viewport size.
    if (sameBoard) {
      this.hitFlash.fill(0)
      this.gateFlash.fill(0)
    } else this.resize()
  }
  resize() {
    const w = (this.w = innerWidth),
      h = (this.h = innerHeight)
    const dpr = clamp(devicePixelRatio, 1, 2)
    this.gateArt.clear()
    this.poses.clear()
    this.density = dpr
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.c.lineJoin = this.c.lineCap = 'round'
    const s = (this.s = Math.min(w / 720, h / 1120))
    this.hs = Math.min(w / 820, h / 1190)
    this.ps = Math.min(w / 618, h / 1030)
    this.span = Math.min(w, h * 1.34)
    this.board = Math.min(w, h * 0.99)
    this.xs = this.game.hp.map((_, i) => w * 0.5 + this.span * (i / (this.game.hp.length - 1) - 0.5) * 0.62)
    this.targets = this.game.anchors.map((_, j) =>
      point(w * 0.5 + this.board * (j / (this.game.anchors.length - 1) - 0.5) * 0.715, h * 0.906),
    )
    this.hitFlash = this.xs.map(() => 0)
    this.gateFlash = this.xs.map(() => 0)
    this.bg = sprite(w, h, dpr, (c) => paintHarbor(c, w, h, this.xs, s, this.game.chapter))
    const r = Math.max(1, s * dpr * 1.28)
    this.sprites = [0, 1, 2].map((i) =>
      sprite(60, 98, i === 2 ? r * 1.7 : r, (c) => {
        c.translate(30, 38)
        if (i === 1) bird(c)
        else {
          path(c, 'M-3 17 Q-7 38 3 56 M3 19 Q1 31 8 42', undefined, '#e1fbff8c', 2.7)
          fish(c, i === 2)
        }
      }),
    )
    this.forts = [false, true].map((boss) =>
      sprite(260, 210, r, (c) => {
        c.translate(130, 183)
        tower(c, boss)
      }),
    )
    this.posts = (
      [
        ['blue', false],
        ['red', false],
        ['iron', false],
        ['blue', true],
      ] as const
    ).map(([col, base]) =>
      sprite(140, 122, r, (c) => {
        c.translate(70, 90)
        peg(c, col, base)
      }),
    )
  }
  slot(i: number) {
    return this.targets[this.game.slots[i]]
  }
  pin() {
    const p = this.slot(this.game.lane)
    return point(p.x, p.y - 32 * this.ps)
  }
  getInteractiveTargets(): InteractiveTarget[] {
    const g = this.game
    const radius = Math.max(36, this.ps * 66)
    const list = [{ id: 'pin', label: 'Drag the blue pin', ...this.pin(), radius }]
    g.hp.forEach((hp, i) => {
      if (i === g.lane || !hp) return
      const p = this.slot(i)
      list.push({
        id: 'slot-' + i,
        label: g.forecast === i ? 'NEXT socket' : g.route === i ? 'Gold socket ×3' : 'Socket ' + (i + 1),
        ...p,
        radius,
      })
    })
    return list
  }
  // Sockets take priority over empty deck. Keep the centres of fixed
  // posts inert, but allow the thumb to land on either side of the rim.
  pick(x: number, y: number, dropping = false) {
    if (x < 0 || x > this.w || y < 0 || y > this.h) return -1
    const g = this.game
    const spacing = (this.board * 0.715) / (g.anchors.length - 1)
    const limit = Math.max(dropping ? 58 : 46, (dropping ? 144 : 114) * this.ps)
    const pitch = Math.min(limit, spacing * (dropping ? 0.78 : 0.67))
    const dy = this.targets[0].y - y
    if (dy > limit + this.ps * 25 || dy < -limit) return -1
    for (const [lane, j] of g.slots.entries()) {
      if (Math.abs(x - this.targets[j].x) <= pitch && (lane === g.lane || g.hp[lane])) return lane
    }
    return -1
  }
  rollback() {
    if (this.drag) {
      this.retreat = this.drag
      this.back = 1
    }
    this.drag = undefined
    this.selected = false
  }
  event(e: Effect) {
    const { kind, lane, p } = e
    if (kind === 'wind') {
      this.swap = 0
    } else if (kind === 'gate') this.gateFlash[lane] = 1
    else if (kind === 'hit') {
      if (p) this.hitFlash[lane] = 1
      else this.homeHit = 1
    } else if (kind === 'snap') {
      this.back = 0
      this.dropped = 1
    }
    this.impact.add(e, kind === 'gate' && this.game.gate(lane) === 3 ? 3 : 2)
  }
  public getImpactTelemetry() {
    return this.impact.telemetry()
  }
  private laneX(i: number, p: number) {
    const f = i / (this.xs.length - 1) - 0.5
    const factor =
      p < GATE
        ? mix(0.68, 0.46, ease(p / GATE))
        : p < 0.66
          ? mix(0.46, 0.284, ease((p - GATE) / (0.66 - GATE)))
          : mix(0.284, 0.62, ease(clamp((p - 0.66) / 0.34)))
    return this.w * 0.5 + this.span * f * factor
  }
  private laneY(p: number) {
    return this.h * (0.755 - p * 0.472)
  }
  private route(i: number) {
    const c = this.c,
      s = this.s,
      g = this.game
    if (!g.hp[i]) return
    const on = i === g.wind,
      active = i === g.lane
    const isGold = on && (!g.started || active)
    const track = new Path2D()
    const width = Math.min(s * 148, this.span * 0.19) * (g.hp.length > 2 ? 0.79 : 1)
    const dest = this.slot(i)
    track.moveTo(dest.x, this.h * 0.755)
    for (let j = 0; j <= 45; j++) {
      const p = j / 50
      track.lineTo(this.laneX(i, p), this.laneY(p))
    }
    const col = isGold ? '#fff7a1' : '#b5f1ff'
    c.save()
    c.globalAlpha = isGold ? 0.88 : 0.58
    const outline = new Path2D()
    for (let n = 0; n < 2; n++)
      for (let j = 0; j <= 44; j++) {
        const p = (n === 0 ? j : 44 - j) / 50
        outline.lineTo(this.laneX(i, p) + (n === 0 ? -1 : 1) * width * (0.57 - p * 0.39), this.laneY(p))
      }
    const fill = v(c, this.laneY(0.81), this.laneY(0), col + '00', col + '33', col + '88')
    paint(c, outline, fill, v(c, this.laneY(0.82), this.laneY(0), col + '00', col + 'd9', col), s * 4)
    if (active || on) {
      const beam = active && isGold
      if (!beam) {
        c.setLineDash([s * 18, s * 17])
        c.lineDashOffset = -this.now * 48 * s
        paint(c, track, undefined, on ? '#ffb52a' : '#eefdff80', s * (on ? 11 : 4))
        if (on) paint(c, track, undefined, '#fff', s * 6)
      } else {
        for (let j = 0; j < 6; j++) {
          const k = ((j + this.now * 3) % 6) / 6
          const p = 0.02 + k * 0.79
          at(c, this.laneX(i, p), this.laneY(p), s)
          c.globalAlpha = Math.sin(k * Math.PI) * 0.84
          path(c, 'M-19 8 L0 -6 L19 8', undefined, '#ffad22', 10)
          path(c, 'M-19 8 L0 -6 L19 8', undefined, '#fffce2', 6)
          c.restore()
        }
      }
    }
    c.restore()
    if (g.rings) {
      const x = this.laneX(i, RING),
        y = this.laneY(RING)
      oval(c, x, y, width * 0.47, 12 * s, '#7afffa58', '#0788ae', 8 * s)
      oval(c, x, y, width * 0.47, 12 * s, undefined, '#a9fff9', 4 * s)
      sparkle(c, x + width * 0.46 * Math.sin(this.now * 4), y, s * 11)
    }
  }
  private drawForts(healthOnly = false) {
    const { game: g, c, h, s, now: t } = this
    this.xs.forEach((x, i) => {
      const boss = i === 1 && g.badge === 'BOSS'
      const scale = s * (boss ? 0.9 : 1)
      if (healthOnly) {
        if (!g.hp[i]) return
        at(c, x, h * 0.34 - 194 * scale, scale)
        box(c, -65, -13, 130, 26, 8, '#6c3d24', '#542822', 3)
        const left = 126 * (g.hp[i] / g.maxHp[i])
        box(c, -63, -11, left, 22, 6, v(c, -11, 11, '#ff9c82', '#ff3b3f', '#d81b2f'))
        text(c, '' + g.hp[i], 0, 0, 28, '#fff', '#5c2821', 5)
        c.restore()
        return
      }
      const hit = this.hitFlash[i]
      const art = this.forts[+boss]
      if (!g.hp[i]) {
        at(c, x, h * 0.34, scale)
        oval(c, 0, 0, 58, 15, '#3f253d55')
        for (let j = 0; j < 6; j++) {
          at(c, (j - 2.5) * 17, j % 2 ? -8 : -16, 1, j - 0.8)
          box(c, -13, -12, 29, 23, 3, '#d5a485', '#8c4b3e', 2)
          c.restore()
        }
        const sink = clamp((hit - 0.48) / 0.52)
        if (sink) {
          c.save()
          c.scale(1 + (1 - sink) * 0.38, sink)
          c.globalAlpha = Math.sqrt(sink)
          c.drawImage(art, -130, -183, 260, 210)
          flashWhite(c, art, sink, -130, -183, 260, 210)
          this.impact.reaction(sink, 0, 1 - sink)
          c.restore()
        }
        const rise = clamp(1 - hit * 1.8)
        at(c, 0, 128, 0.9)
        c.translate(0, 155)
        c.scale(1, rise)
        c.translate(0, -155)
        flag(c, t, true)
        c.restore()
        c.restore()
        return
      }
      const squash = 0.21 * Math.sin((1 - hit) * 11) * hit * hit
      const white = clamp((hit - 0.6) * 3)
      at(c, x + Math.sin(84 * t) * 8 * s * hit, h * 0.34, scale)
      c.scale(1 + squash, 1 - squash)
      c.drawImage(art, -130, -183, 260, 210)
      flashWhite(c, art, white, -130, -183, 260, 210)
      this.impact.reaction(white, squash)
      c.save()
      if (boss) c.translate(29, 0)
      flag(c, t)
      c.restore()
      c.restore()
    })
  }
  // At high unit counts, quantise facing to ~3.6 degrees and reuse pre-rotated
  // sprites. Each key is scoped to the current viewport and lane count.
  private drawPose(x: number, y: number, scale: number, a: number, kind: number) {
    const facing = Math.round(a * 16)
    const id = facing * 3 + kind
    const d = this.density
    let img = this.poses.get(id)
    if (!img) {
      const size = Math.ceil(scale * d * 64)
      img = sprite(size * 2, size * 2, 1, (ctx) => {
        at(ctx, size, size, scale * d, facing / 16)
        if (kind === 1) bird(ctx)
        else {
          path(ctx, 'M-3 17 Q-7 38 3 56 M3 19 Q1 31 8 42', undefined, '#e1fbff8c', 2.7)
          fish(ctx)
        }
        ctx.restore()
      })
      this.poses.set(id, img)
    }
    this.c.drawImage(
      img,
      (Math.round(x * d) - img.width / 2) / d,
      (Math.round(y * d) - img.height / 2) / d,
      img.width / d,
      img.height / d,
    )
  }
  private air(whalesOnly = false) {
    const { game: g, c, s, now: t } = this
    const unit = s * (g.hp.length === 3 ? 0.76 : 0.92)
    const dense = !whalesOnly && g.flights.reduce((total, f) => total + (f.whale ? 1 : f.count), 0) >= 60
    for (const f of g.flights) {
      if (!f.count || f.whale !== whalesOnly) continue
      const p = f.p
      const x = this.laneX(f.lane, p),
        y = this.laneY(p)
      if (f.whale && g.crownWindow) {
        crownSchool(c, this.w, this.h, s, t, f.lane, x, y, p, this.impact.contact(f.lane, p), 0)
        continue
      }
      const tilt = Math.atan2(this.laneX(f.lane, p + 0.006) - x, this.h * 0.006 * 0.472)
      const old = f.route !== g.wind && !f.red && g.started
      const contact = this.impact.contact(f.lane, p)
      const scale = unit * (p > GATE && !f.red ? 0.89 : 1)
      const count = f.whale ? 1 : f.count
      const cols = Math.ceil(Math.sqrt(count * 1.35))
      const rows = Math.ceil(count / cols)
      const gap = scale * (f.red ? 45 : count > 12 ? 29 : 37)
      for (let j = 0; j < count; j++) {
        const row = Math.floor(j / cols)
        const inRow = Math.min(cols, count - row * cols)
        const wave = t * 3.8 + f.id * 3.8 + j * 2
        const dx = ((j % cols) - (inRow - 1) / 2) * gap + Math.sin(wave) * 5 * s
        const dy = (row - (rows - 1) / 2) * gap * 0.82 + Math.cos(wave) * 7 * s + (j % 2) * 4 * s
        const k = f.whale ? unit * 2.65 : scale * (1 + 0.042 * Math.sin(wave))
        const X = x + dx,
          Y = y + dy
        const a = (f.red ? -1 : 1) * tilt * 0.81 + Math.sin(wave) * 0.16
        if (f.red && p > 0.54 && (!dense || j % 3 === 0)) {
          const d = new Path2D()
          d.moveTo(this.xs[f.lane], this.laneY(1))
          d.quadraticCurveTo(mix(X, this.xs[f.lane], 0.56), mix(Y, this.laneY(1), 0.53) + s * 12, X, Y)
          paint(c, d, undefined, '#911b35', s * 3.5)
          paint(c, d, undefined, '#ff6256', s * 1.4)
        }
        if (dense && !f.whale && !contact) {
          if (old) c.globalAlpha = 0.73
          this.drawPose(X, Y, scale, a, f.red ? 1 : p > GATE ? 2 : 0)
          if (old) c.globalAlpha = 1
          continue
        }
        if (f.whale) glow(c, X, Y, 90 * unit, '#ffec73')
        at(c, X, Y, k, a)
        if (old) c.globalAlpha = 0.73
        const kite = this.sprites[f.red ? 1 : f.whale ? 2 : 0]
        if (contact) {
          const squash = Math.sin(contact * 8) * contact * 0.29
          c.scale(1 + squash, 1 - squash)
        }
        c.drawImage(kite, -30, -38, 60, 98)
        if (contact) flashWhite(c, kite, clamp(contact * 1.7 - 0.62) * (f.whale ? 0.56 : 1), -30, -38, 60, 98)
        c.restore()
      }
    }
  }
  private drawGates() {
    const { c, game: g, s, now: t } = this
    for (let i = 0; i < this.xs.length; i++) {
      if (!g.hp[i]) continue
      const start = i === g.wind ? this.lastWind : i === this.lastWind ? g.wind : i
      const x = mix(this.laneX(start, GATE), this.laneX(i, GATE), ease(this.swap))
      const y =
        this.laneY(GATE) +
        s * Math.sin(t * 2.3 + i * 2) * 3 +
        (i === g.wind ? -1 : 1) * Math.sin(this.swap * Math.PI) * 51 * s
      const scale = s * (g.hp.length === 3 ? 0.78 : 1) * (g.wind === i ? 1 : 0.88)
      const value = g.gate(i)
      const key = value === 3 && g.storm ? 4 : value
      let arch = this.gateArt.get(key)
      if (!arch) {
        arch = sprite(364, 364, Math.max(0.8, this.density * scale * 1.4), (ctx) => gate(ctx, value, g.storm))
        this.gateArt.set(key, arch)
      }
      const flash = this.impact.gate(c, i, x, y, scale, value === 3, key === 4)
      const spring = this.gateFlash[i] * Math.sin((1 - this.gateFlash[i]) * 13)
      const sx = 364 * scale * (1 + spring * 0.069 + flash * 0.05)
      const sy = 364 * scale * (1 - spring * 0.12 + flash * 0.17)
      const primed = g.crownWindow && g.crossed && value === 3
      if (primed) c.globalAlpha = 0.72
      c.drawImage(arch, x - sx / 2, y - sy / 2, sx, sy)
      if (primed) c.globalAlpha = 1
      if (flash) {
        at(c, x, y, scale)
        c.globalAlpha = flash
        path(c, 'M-96 38V-41 Q0 -108 96 -41V38', undefined, '#fffed4', 10)
        for (const side of [-96, 96]) sparkle(c, side, -51, 47)
        c.restore()
      }
      if (value === 3) {
        for (let j = 0; j < 6; j++) {
          const a = j * 2.4 + t * 0.6
          sparkle(
            c,
            x + Math.cos(a) * 113 * scale,
            y + Math.sin(a) * 63 * scale,
            (5 + 4 * Math.cos(t * 4 + j)) * scale,
          )
        }
      }
      if (i === g.wind && g.moving && g.hp.filter(Boolean).length > 1) {
        at(c, x, y + 56 * scale, scale)
        box(c, -82, -9, 164, 18, 8, '#734527', '#ffedb2', 2)
        box(c, -79, -6, (158 * g.remaining) / g.period, 12, 5, g.hurry ? '#ff5438' : '#fff059')
        text(c, String(Math.ceil(g.remaining / 60)), 0, 2, 24, 'white', '#783712', 4)
        if (g.hurry)
          text(
            c,
            g.nextWind > g.wind ? '››' : '‹‹',
            g.nextWind > g.wind ? 101 : -101,
            0,
            48,
            '#fff693',
            '#993716',
            6,
          )
        c.restore()
      }
    }
  }
  // Trace the confirmed drop from the socket to the multiplier in the
  // same 23 ticks it takes the front of the school to reach the arch.
  private sparkLine() {
    const { game: g, c, s } = this
    const p = g.flights.find((f) => f.whale && f.count)?.p
    if (p === undefined || p > 0.445) return
    const u = clamp((p - 0.26) / 0.12)
    const pin = this.slot(g.wind)
    const gateX = this.laneX(g.wind, GATE)
    const curve = (t: number) => point(mix(pin.x, gateX, t), mix(pin.y - 26 * this.ps, this.laneY(GATE), t))
    const a = curve(Math.max(0, u - 0.68)),
      b = curve(u)
    const beam = new Path2D()
    beam.moveTo(a.x, a.y)
    beam.lineTo(b.x, b.y)
    c.save()
    c.globalAlpha = clamp((0.445 - p) * 17)
    paint(c, beam, undefined, '#ff970a88', 22 * s)
    paint(c, beam, undefined, '#ffef37', 13 * s)
    paint(c, beam, undefined, '#fff', 6 * s)
    glow(c, b.x, b.y, 87 * s, '#ffed2e')
    sparkle(c, b.x, b.y, 44 * s)
    c.restore()
  }
  private boardArt() {
    const { game: g, c, h, w, ps: s, now: t } = this
    const hover = this.drag ? this.pick(this.drag.x, this.drag.y, true) : -1
    const showGuide = this.tutorial && g.crossed && !this.selected && g.status === 'playing'
    const blue = this.slot(g.lane),
      gold = this.slot(g.route)
    const dest = this.drag
      ? hover >= 0 && hover !== g.lane
        ? point(mix(this.drag.x, this.slot(hover).x, 0.8), mix(this.drag.y, blue.y, 0.9) - 48 * s)
        : point(this.drag.x, this.drag.y - 23 * s)
      : this.back && this.retreat
        ? point(mix(blue.x, this.retreat.x, this.back), mix(blue.y, this.retreat.y, this.back))
        : blue
    this.targets.forEach(({ x, y }, j) => {
      const lane = g.slots.indexOf(j)
      const lit = lane === g.route && g.crossed
      const near = hover === lane && lane !== -1
      at(c, x, y, s * (near ? 1.18 : 1))
      if (lit) glow(c, 0, 0, 89, '#ffd324')
      oval(c, 0, 2, 42, 24, '#62341a', '#6f371e', 3)
      oval(c, 0, 0, 38, 21, v(c, -18, 18, '#432015', '#92542a'), lit ? '#fffce1' : '#ffcf87', 6)
      if (lit) {
        oval(c, 0, 0, 50 + Math.sin(t * 5) * 6, 31 + Math.sin(t * 5) * 4, undefined, '#fff49b', 4)
        sparkle(c, 31, -17, 9 + Math.cos(t * 6) * 5)
      }
      if (lane !== -1 && !g.hp[lane] && lane !== g.lane) path(c, 'M-13 0H13', undefined, '#cfa272', 6)
      c.restore()
    })
    const n = g.hp.length
    const origin = (idx: number) => point(w * 0.5 + this.board * (idx / (n - 1) - 0.5) * 0.3, h * 0.778)
    const source = (idx: number, kind: number) => {
      const a = origin(idx)
      c.drawImage(this.posts[kind], a.x - 62 * s, a.y - 78 * s, 124 * s, 108 * s)
      return point(a.x, a.y - 18 * s)
    }
    const top = source(g.route, 3)
    const redLinks: { a: XY; b: XY }[] = []
    let k = 0
    for (let j = 0; j < g.anchors.length; j++) {
      const color = g.anchors[j]
      if (!color) continue
      const p = this.targets[j]
      if (color === 'red') {
        const a = source(k + (k >= g.route ? 1 : 0), 1)
        k++
        redLinks.push({ a, b: point(p.x, p.y - 24 * s) })
        rope(c, a, redLinks[k - 1].b, false, s, 2)
      }
      c.drawImage(this.posts[color === 'red' ? 1 : 2], p.x - 63 * s, p.y - 81 * s, 126 * s, 110 * s)
    }
    const end = point(dest.x, dest.y - 25 * s)
    rope(c, top, end, true, s, Math.sin(t * 3) * 2 + this.dropped * 16 * Math.sin(this.dropped * 11))
    for (const { a, b } of redLinks) {
      const dx = end.x - top.x,
        dy = end.y - top.y
      const rx = b.x - a.x,
        ry = b.y - a.y
      const z = dx * ry - dy * rx
      const u = ((a.x - top.x) * ry - (a.y - top.y) * rx) / z
      const v = ((a.x - top.x) * dy - (a.y - top.y) * dx) / z
      if (u > 0 && u < 1 && v > 0 && v < 1) knot(c, top.x + u * dx, top.y + u * dy, s, t)
    }
    if (g.crossed && !showGuide && hover !== g.route) {
      const start = point(dest.x, dest.y - 36 * s)
      const bend = point((start.x + gold.x) * 0.5, h * 0.83)
      const route = new Path2D()
      route.moveTo(start.x, start.y)
      route.quadraticCurveTo(bend.x, bend.y, gold.x, gold.y)
      c.save()
      c.setLineDash([15 * s, 16 * s])
      c.lineDashOffset = -56 * s * t
      paint(c, route, undefined, '#dc821f', 9 * s)
      paint(c, route, undefined, '#fff9c4', 5 * s)
      c.restore()
      at(c, gold.x, gold.y - s * (57 + Math.sin(t * 5) * 6), s)
      path(c, 'M-21 -9 L-8 -9 L-8 -27 H8 V-9 H21 L0 14Z', '#ffca23', '#8a4512', 6)
      path(c, 'M-21 -9 L-8 -9 L-8 -27 H8 V-9 H21 L0 14Z', undefined, '#fff1a8', 3)
      c.restore()
    }
    const scale =
      s *
      (this.selected
        ? 1.14
        : showGuide
          ? 1 + pulse(t) * 0.1
          : 1 + this.dropped * 0.19 * Math.sin(this.dropped * 8))
    glow(c, dest.x, dest.y - scale * 39, 67 * scale, '#c5faff', 0.88)
    c.drawImage(this.posts[0], dest.x - 70 * scale, dest.y - 90 * scale, 140 * scale, 122 * scale)
    if (this.drag && hover === g.route && g.crossed) {
      at(c, gold.x, gold.y, s)
      oval(c, 0, 0, 50, 24, undefined, '#fffddd', 6)
      // An up arrow on the lifted pin, a tick only once it is seated.
      at(c, 0, -149, 1 + 0.1 * pulse(t))
      oval(c, 0, 0, 29, 29, '#ffaa12', '#fff', 4)
      path(c, 'M-13 1L0 -13L13 1M0 -13V14', undefined, 'white', 7)
      c.restore()
      c.restore()
    }
    if (this.dropped && !this.drag) {
      at(c, blue.x, blue.y - 101 * s, s * (1 + this.dropped * 0.18))
      c.globalAlpha = clamp(this.dropped * 2)
      oval(c, 0, 0, 24, 24, '#14ba78', '#fff', 4)
      path(c, 'M-12 0L-4 8L13 -10', undefined, '#fff', 7)
      c.restore()
    }
    if (g.forecast >= 0) {
      at(c, gold.x, gold.y + 47 * s, s)
      box(c, -52, -17, 104, 34, 14, '#087c91', '#affff6', 3)
      text(c, 'NEXT', 0, 1, 27, '#ffffe0', '#035b75', 4)
      c.restore()
    }
  }
  private powers() {
    const { c, game: g, s, h, w, now: t } = this
    if (g.level === 1) return
    const chip = (side: number, label: string, progress: number, limit: number, color: string) => {
      const scale = this.hs
      at(c, w / 2 + side * scale * 298, Math.max(h * 0.116, h * 0.056 + 59 * scale), scale)
      box(c, -93, -26, 186, 58, 20, '#10466e', '#dcfaff', 3)
      text(c, label, 0, -5, 28, color, '#122f54', 4)
      for (let i = 0; i < limit; i++) {
        const segment = 158 / limit
        box(c, -77 + i * segment, 14, segment - 4, 9, 4, i < progress ? color : '#457495')
      }
      c.restore()
    }
    chip(-1, g.gustReady ? 'AUTO GUST' : 'GUST ' + g.gustCharge + '/5', g.gustCharge, 5, '#ffe457')
    if (g.rings) chip(1, 'WHALE ' + g.whaleCharge + '/3', g.whaleCharge, 3, '#85fff1')
    const raids = g.danger()
    for (const [i, n] of raids.entries()) {
      if (!n) continue
      at(c, this.xs[i], h * 0.34 + 14 * s, s)
      glow(c, 0, 0, 72, '#f42135', 0.45 + 0.14 * Math.sin(t * 7))
      box(c, -70, -17, 140, 34, 11, v(c, -17, 17, '#ff6f42', '#d51639'), '#fff2ab', 3)
      text(c, 'RAID ' + n, 0, 2, 28, '#fff', '#941a29', 3)
      c.restore()
    }
  }

  private teach() {
    const { c, game: g, w, h, s, ps, now: t, guide } = this
    if (!this.tutorial || g.status !== 'playing' || this.selected) return guide.clear()
    const reveal = (name: string, x: number, y: number, radius: number, aspect = 1) =>
      guide.reveal(
        c,
        w,
        h,
        t,
        name,
        { x, y, r: radius * s, aspect },
        g.crownWindow ? 0.13 : g.started ? 0.29 : 0.47,
      )
    const gate = (lane: number) =>
      reveal('gate', this.laneX(lane, GATE), this.laneY(GATE), g.moving ? 103 : 136, 0.69)
    const fleet = (i: number) => reveal('tower', this.xs[i], h * 0.34 - 88 * s, 116, 1.1)
    if (g.level === 1 && !g.crossed) {
      if (g.elapsedSec < 1.9) return gate(g.wind)
      if (g.elapsedSec < 3.9 || g.turn > 0) return fleet(g.wind)
    }
    if (g.crossed) {
      if (g.crownLeft > g.crownWindow - 20 && g.crownLeft > 0) return guide.clear()
      const local = g.forecast >= 0 ? (69 - g.remaining) / 60 : t
      return guide.drag(
        c,
        w,
        h,
        local,
        ps,
        this.pin(),
        this.slot(g.route),
        g.forecast >= 0,
        !g.started,
        !!g.crownLeft || (!g.started && !!g.crownWindow),
      )
    }
    if (g.level > 1 && g.elapsedSec < 1.75) {
      switch (g.level) {
        case 2:
          return reveal(
            'gust',
            w / 2 - 298 * this.hs,
            Math.max(h * 0.116, h * 0.056 + 59 * this.hs),
            (105 * this.hs) / s,
            0.46,
          )
        case 8:
          return reveal('whale', this.laneX(g.wind, RING), this.laneY(RING), 76, 0.7)
        case 10:
          return fleet(g.wind)
        case 3:
        case 31:
          return gate(g.nextWind)
        case 41: {
          const flank = g.danger().findIndex(Boolean)
          return fleet(flank < 0 ? g.wind : flank)
        }
        default:
          return gate(g.wind)
      }
    }
    guide.clear()
  }
  private effects() {
    const { c, s, now: t, game: g } = this
    for (const e of this.impact.bursts) {
      const { kind: k, age, lane: i, p } = e
      if (k === 'gust') {
        const progress = clamp(age / 0.62)
        c.save()
        c.globalAlpha = 1 - progress
        for (let j = 0; j < 6; j++) {
          const pp = clamp(progress * 1.2 - j * 0.04)
          const xx = this.laneX(i, pp),
            yy = this.laneY(pp)
          at(c, xx, yy, s)
          path(c, 'M-60 15 Q0 -35 60 15', undefined, j % 2 ? '#a1ffff' : '#fff9b2', 8)
          c.restore()
        }
        c.restore()
      }
      const socket = k === 'snap' || (k === 'blocked' && !p)
      const fort = k === 'break' || (k === 'hit' && !!p)
      const x = socket ? this.slot(i).x : fort ? this.xs[i] : k === 'win' ? this.w / 2 : this.laneX(i, p)
      const y = socket
        ? this.slot(i).y
        : fort
          ? this.h * 0.34 - 78 * s
          : k === 'win'
            ? this.h * 0.44
            : this.laneY(p)
      this.impact.paint(c, e, x, y, s, this.w, this.h)
    }
    if (g.crownWindow && (!g.started || (g.crownLeft && g.crownLeft <= g.crownWindow - 20))) {
      crownSchool(c, this.w, this.h, s, t, g.wind, 0, 0, 0, 0, g.crownLeft / 60)
    }
  }
  render(dt: number) {
    const { game: g, c, h, w, s } = this
    this.now += dt
    this.swap = clamp(this.swap + dt * 2.8)
    if (this.swap === 1) this.lastWind = g.wind
    this.homeHit = clamp(this.homeHit - dt * 2)
    this.dropped = clamp(this.dropped - dt * 3)
    this.back = clamp(this.back - dt * 6)
    this.gateFlash.forEach((f, i) => {
      this.gateFlash[i] = clamp(f - dt * 2.7)
      this.hitFlash[i] = clamp(this.hitFlash[i] - dt * 3.2)
    })
    c.drawImage(this.bg, 0, 0, w, h)
    c.save()
    this.impact.begin(c, dt, s, this.now)
    for (let i = 0; i < 17; i++)
      sparkle(
        c,
        ((i * 0.757) % 1) * w,
        (0.257 + ((i * 0.337) % 1) * 0.46) * h,
        (Math.sin(this.now * 2.5 + i * 19) + 1) * s * 5,
        '#e2ffff',
      )
    this.drawForts()
    for (let i = 0; i < this.xs.length; i++) this.route(i)
    this.air()
    this.boardArt()
    this.effects()
    if (g.crownWindow && g.whales) this.sparkLine()
    if (g.whales) this.air(true)
    this.drawGates()
    this.drawForts(true)
    const crown = g.crownWindow ? g.flights.find((f) => f.whale && f.count) : undefined
    this.impact.labels(c, w, h, s, this.tutorial, crown?.lane ?? -1)
    if (crown) triple(c, w, h, s, crown.lane, crown.p)
    this.powers()
    c.restore()
    const total = (values: number[]) => values.reduce((a, b) => a + b)
    header(
      c,
      w / 2,
      h * 0.056,
      this.hs,
      g.level,
      total(g.hp) / total(g.maxHp),
      g.hull / g.maxHull,
      g.hull,
      this.homeHit,
      g.badge,
    )
    this.teach()
  }
}
