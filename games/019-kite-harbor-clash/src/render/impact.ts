import type { Effect, EventName } from '../core/simulation'
import { at, clamp, glow, oval, path, sparkle, sprite, text, v, type C } from './art'

// All coordinates below are in design units. Only the label collision pass
// and the camera offset use CSS pixels. No particle state survives its burst.
type Burst = Effect & {
  age: number
  life: number
  count: number
  seed: number
  waves: number
  x: number
  y: number
}
type Rect = { x: number; y: number; width: number; height: number }
type Caption = Rect & { kind: EventName; lane: number; text: string }
const budget = 320
const beat = 0.086
const palette = [
  ['#fffbb4', '#ffcb29', '#ff8221', '#bb4c10'],
  ['#ffbb94', '#ff4b44', '#c62244', '#862244'],
  ['#c2ffff', '#3de7ff', '#158cff', '#1753ae'],
  ['#fcfdff', '#83acff', '#4c61eb', '#293a98'],
  ['#ffedc2', '#db9d6c', '#a4634c', '#72392f'],
]
const pieces: HTMLCanvasElement[] = []
function piece(index: number) {
  return (pieces[index] ??= sprite(32, 32, 2, (c) => {
    c.translate(16, 16)
    if (index === 5) {
      sparkle(c, 0, 0, 16, '#ffbc2b')
      sparkle(c, 0, 0, 13)
      return
    }
    const [light, face, shade, edge] = palette[index]
    if (index === 4) {
      path(c, 'M-13 -6L2 -12L13 -7V6L-3 12L-13 7Z', shade, edge, 2)
      path(c, 'M-13 -6L-3 -1L13 -7L2 -12Z', light)
      path(c, 'M-3 -1L13 -7V6L-3 12Z', face)
      path(c, 'M-2 3L9 -1', undefined, '#ffcc8a', 2)
    } else {
      // A folded scrap of kite paper with a lit edge and a dark underside.
      path(c, 'M-10 -4L2 -14L11 2L-4 13Z', face, edge, 2)
      path(c, 'M-10 -4L2 -14L1 -3L-4 13Z', light)
      path(c, 'M-4 13L1 -3L11 2Z', shade)
      path(c, 'M-6 -4L1 -10', undefined, '#fff', 2)
    }
  }))
}

// Bake rotation and foreshortening once. A dense volley then costs one
// axis-aligned blit per shard and no per-shard canvas state stack.
const rolls: HTMLCanvasElement[] = []
function roll(index: number) {
  return (rolls[index] ??= sprite(32 * 16, 32, 2, (c) => {
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8
      at(c, 16 + i * 32, 16, 1, angle)
      c.scale(0.48 + 0.52 * Math.abs(Math.cos(angle)), 1)
      c.drawImage(piece(index), -16, -16, 32, 32)
      c.restore()
    }
  }))
}

// Reuse the exact alpha mask of each vector sprite, including transparent
// gaps. Releasing a viewport's sprite cache releases the masks with it.
const masks = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
export function flashWhite(
  c: C,
  art: HTMLCanvasElement,
  strength: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (strength <= 0) return
  let mask = masks.get(art)
  if (!mask) {
    mask = sprite(art.width, art.height, 1, (ctx) => {
      ctx.drawImage(art, 0, 0)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, art.width, art.height)
    })
    masks.set(art, mask)
  }
  const alpha = c.globalAlpha
  c.globalAlpha *= strength
  c.drawImage(mask, x, y, w, h)
  c.globalAlpha = alpha
}

const star =
  'M-62 -5L-29 -13L-49 -44L-13 -26L-4 -62L9 -29L43 -49L29 -14L65 -5L32 8L49 37L11 24L-3 59L-16 26L-51 41L-33 12Z'
const order: Partial<Record<EventName, number>> = {
  win: 8,
  whale: 7,
  break: 6,
  hit: 5,
  gate: 4,
  blocked: 3,
  snap: 2,
  pop: 1,
}
const zero = () => ({
  particles: 0,
  shards: 0,
  hitFlash: 0,
  gateFlash: 0,
  clashFlash: 0,
  rebound: 0,
  collapse: 0,
  shake: 0,
  labels: 0,
})

export class Impact {
  bursts: Burst[] = []
  private captions: Caption[] = []
  private gates: Rect[] = []
  private totals = { events: 0, particles: 0, gatePulses: 0, maxCombo: 0, droppedBursts: 0 }
  private counts: Partial<Record<EventName, number>> = {}
  private frame = zero()
  private peaks = zero()
  private shake = 0
  private dx = 0
  private dy = 0
  private reserved = 0

  add(e: Effect, multiplier: number) {
    const k = e.kind
    if (k === 'wind' || k === 'fail') return
    const waves = k === 'gate' ? multiplier : 1
    const big = k === 'break' || k === 'win'
    const life = big ? 1.04 : k === 'whale' ? 0.86 : k === 'pop' ? 0.48 : k === 'hit' ? 0.55 : 0.68
    const count =
      k === 'win'
        ? 112
        : k === 'break'
          ? 76
          : k === 'whale'
            ? 42
            : k === 'gate'
              ? 12 * waves
              : k === 'hit'
                ? 32
                : k === 'pop'
                  ? 20 + Math.min(12, e.n * 2)
                  : 18
    const kick =
      k === 'win'
        ? 1
        : k === 'break'
          ? 0.88
          : k === 'hit'
            ? 0.53
            : k === 'whale'
              ? 0.49
              : k === 'pop'
                ? 0.31
                : k === 'gate'
                  ? 0.23
                  : 0.36
    this.shake = Math.max(this.shake, kick)
    // Keep independent simultaneous contacts. In an extreme volley retire
    // old minor effects before sacrificing a breach or the whale callout.
    while (this.reserved + count > budget) {
      const index = this.bursts.findIndex((b) => (order[b.kind] ?? 0) < 6)
      const [old] = this.bursts.splice(Math.max(0, index), 1)
      this.reserved -= old.count
      this.totals.droppedBursts++
    }
    this.reserved += count
    this.counts[k] = (this.counts[k] ?? 0) + 1
    this.totals.particles += count
    this.totals.maxCombo = Math.max(e.combo, this.totals.maxCombo)
    this.bursts.push({ ...e, age: 0, life, count, waves, seed: ++this.totals.events * 1.83, x: 0, y: 0 })
  }

  begin(c: C, dt: number, s: number, t: number) {
    this.frame = zero()
    this.captions.length = this.gates.length = 0
    let live = 0
    for (const b of this.bursts) {
      if (b.kind === 'gate') {
        for (let j = 0; j < b.waves; j++)
          if (b.age <= j * beat && b.age + dt > j * beat) this.totals.gatePulses++
      }
      b.age += dt
      if (b.age < b.life) this.bursts[live++] = b
      else this.reserved -= b.count
    }
    this.bursts.length = live
    this.shake = Math.max(0, this.shake - dt * 2.9)
    this.dx = Math.sin(t * 109) * s * 10 * this.shake
    this.dy = Math.cos(t * 83) * s * 7 * this.shake
    this.frame.shake = Math.hypot(this.dx, this.dy)
    c.translate(this.dx, this.dy)
  }

  reaction(white: number, squash: number, collapse = 0) {
    this.frame.hitFlash = Math.max(this.frame.hitFlash, white)
    this.frame.rebound = Math.max(this.frame.rebound, Math.abs(squash))
    this.frame.collapse = Math.max(this.frame.collapse, collapse)
  }

  contact(lane: number, p: number) {
    let strength = 0
    for (const b of this.bursts) {
      if (b.kind !== 'pop' || b.lane !== lane || b.age > 0.18 || Math.abs(b.p - p) > 0.067) continue
      strength = Math.max(strength, 1 - b.age / 0.18)
    }
    return strength
  }

  gate(c: C, lane: number, x: number, y: number, s: number, gold: boolean, storm: boolean) {
    if (this.bursts.length)
      this.gates.push({ x, y: y - 10 * s, width: 224 * s, height: (storm ? 156 : 132) * s })
    let flash = 0
    for (const b of this.bursts) {
      if (b.lane !== lane || b.kind !== 'gate') continue
      for (let i = 0; i < b.waves; i++) {
        const age = b.age - beat * i
        if (age < 0 || age >= 0.18) continue
        const a = clamp(1 - age / 0.084)
        flash = Math.max(flash, a)
        at(c, x, y, s)
        c.globalAlpha = 1 - age / 0.18
        const r = age / 0.18
        oval(c, 0, 35 - r * 110, 86 + 55 * r, 14 + 29 * r, undefined, gold ? '#ffec53' : '#88ffff', 10)
        oval(c, 0, 35 - r * 110, 86 + 55 * r, 14 + 29 * r, undefined, '#fff', 5)
        c.restore()
      }
    }
    this.frame.gateFlash = Math.max(this.frame.gateFlash, flash)
    return flash
  }

  // The three beats of a gold gate eject sparks alternately from the two
  // posts and the lintel. Each volley has its own local clock and arc.
  paint(c: C, b: Burst, x: number, y: number, s: number, w: number, h: number) {
    b.x = x
    b.y = y
    const { kind: k, age, life, seed } = b
    const boom = k === 'break',
      win = k === 'win',
      gate = k === 'gate',
      whale = k === 'whale'
    const hot = k === 'blocked' || (k === 'hit' && !b.p)
    const r = age / life
    at(c, x, y, s)
    if (win) {
      const radius = 102 + Math.sqrt(r) * 195
      c.globalAlpha = clamp(1 - r)
      glow(c, 0, 0, radius, '#fff685')
      oval(c, 0, 0, radius, radius * 0.48, undefined, '#fff8ae', 5)
      for (let j = 0; j < 14; j++) {
        const angle = (j * Math.PI) / 7 + r * 0.55
        sparkle(c, radius * Math.cos(angle), radius * 0.48 * Math.sin(angle), j % 2 ? 22 : 13)
      }
    }
    if (!win && !gate) {
      const rad = (boom ? 218 : whale ? 160 : k === 'snap' ? 136 : 103) * Math.sqrt(r)
      c.globalAlpha = 1 - r
      const rim = hot ? '#ff694b' : whale ? '#75ffff' : '#fff476'
      oval(c, 0, 0, rad, rad * 0.74, undefined, rim, 7)
      oval(c, 0, 0, rad + 6, rad * 0.74 + 4, undefined, '#fffff6', 3)
      if (r < 0.45) {
        const flash = 1 - r / 0.45
        if (k === 'pop') this.frame.clashFlash = Math.max(this.frame.clashFlash, flash)
        const size = (boom ? 2.25 : k === 'hit' || whale ? 1.28 : 0.92) * (0.45 + 0.55 * flash)
        at(c, 0, 0, size, seed + r)
        c.globalAlpha = clamp(flash * 2.8)
        glow(c, 0, 0, 105, rim)
        path(c, star, rim, hot ? '#b8283c' : whale ? '#157abd' : '#ff8b21', 3)
        c.scale(0.71, 0.71)
        path(c, star, '#fffffc')
        c.restore()
      }
    }
    for (let j = 0; j < b.count; j++) {
      const wave = j % b.waves
      const delay = gate ? wave * beat : boom && j % 3 === 2 ? 0.105 : win ? (j % 7) * 0.012 : 0
      if (age < delay) continue
      const u = (age - delay) / (life - delay)
      const a = seed + j * 2.4
      const speed = ((j * 31) % 53) / 53
      const distance =
        (boom ? 260 : whale ? 162 : gate ? 108 : 127) * (0.42 + speed * 0.74) * (0.1 + 1.6 * u - 0.7 * u * u)
      let px = Math.sin(a) * distance
      let py = Math.cos(a) * distance * 0.78 + (boom ? 394 : 148) * u * (u - 0.46)
      if (gate) {
        px += wave === 2 ? 0 : wave === 1 ? 78 : -78
        py -= 48 + u * 53
      } else if (win) {
        const side = j % 2 ? -1 : 1
        px = side * (w / s) * (0.51 - u * (0.18 + speed * 1.05))
        py = (h / s) * (0.12 - (0.84 + Math.sin(j * 18.37) * 0.52) * u + 1.08 * u * u)
      }
      const brick = boom && j % 3 === 0
      const index = brick
        ? 4
        : j % 5 === 0
          ? 5
          : hot
            ? 1
            : gate
              ? j % 4
                ? 0
                : 2
              : whale
                ? [2, 0, 3][j % 3]
                : j % 4
      const size = (brick ? 46 : boom || win ? 34 : 26) * (0.65 + speed * 0.63) * (1 - u * 0.32)
      const pose = Math.round(((a + (j % 2 ? 1 : -1) * u * 9) * 8) / Math.PI) & 15
      c.globalAlpha = clamp((1 - u) * 2.8)
      c.drawImage(roll(index), pose * 64, 0, 64, 64, px - size / 2, py - size / 2, size, size)
      this.frame.particles++
      if (index !== 5) this.frame.shards++
    }
    c.restore()
  }

  // Keep text above the last gate. Reserve the moving arches, raid strips,
  // deck and tips. Older score popups may yield to a new callout.
  labels(c: C, w: number, h: number, s: number, tutorial: boolean, crownLane: number) {
    if (!this.bursts.length) return
    const sorted = this.bursts
      .slice()
      .reverse()
      .sort((a, b) => (order[b.kind] ?? 0) - (order[a.kind] ?? 0))
    const won = sorted[0].kind === 'win'
    const newestGate = sorted.find((a) => a.kind === 'gate')
    for (const b of sorted) {
      const { kind: k, p, lane, n, combo } = b
      if (won && k !== 'win') continue
      // Reserve the centre and opposite flank for the airborne school and its equation.
      if (
        crownLane >= 0 &&
        (k === 'whale' || k === 'pop' || (k === 'gate' && (n === 66 || lane !== crownLane)))
      )
        continue
      if (k === 'pop' && sorted.some((a) => a.kind === 'whale' && a.lane === lane)) continue
      if (this.captions.some((l) => l.kind === k && l.lane === lane)) continue
      if (
        k !== 'break' &&
        k !== 'win' &&
        k !== 'whale' &&
        sorted.some((a) => a.kind === 'break' && a.lane === lane)
      )
        continue
      const gate = k === 'gate',
        whale = k === 'whale',
        big = k === 'break' || k === 'win'
      const label =
        k === 'win'
          ? 'CLEAR!'
          : whale
            ? 'WHALE!'
            : big
              ? 'BOOM!'
              : gate
                ? '+' + n
                : k === 'snap'
                  ? 'ZIP!'
                  : k === 'hit'
                    ? '−' + n
                    : k === 'blocked' && p
                      ? '−5'
                      : k === 'pop' && n >= 2 && p < 0.86
                        ? 'POP!'
                        : ''
      if (!label) continue
      const r = b.age / b.life
      const hot = k === 'blocked' || (k === 'hit' && !p)
      const chain = b === newestGate && combo > 1
      const size = k === 'win' ? 78 : big ? 53 : whale ? 46 : k === 'pop' ? 34 : 40
      const width = big || whale ? size * 3.02 : k === 'pop' ? 84 : 76
      const scale = s * (1 + 0.14 * Math.sin(Math.min(1, r * 3) * Math.PI))
      const rw = (width + (chain ? 116 : 0) + 14) * scale,
        rh = (size + 15) * scale
      const x = b.x + (whale ? (b.x > w / 2 ? -1 : 1) * 140 * s : 0)
      const y =
        b.y -
        s *
          (gate
            ? (tutorial ? 143 : 116) + r * 20
            : k === 'hit'
              ? 24 + r * 22
              : r * 42 + (k === 'snap' ? 113 : whale ? 60 : big ? 37 : 42))
      const field = whale || gate || k === 'pop' || k === 'blocked'
      const top = field ? h * 0.34 + s * 39 + rh / 2 : h * 0.157 + rh / 2
      const bottom = field ? h * 0.56 - rh / 2 : h * 0.92
      const cy = k === 'win' ? h * 0.44 : hot && !p ? h * 0.752 : clamp(y, top, bottom)
      const margin = rw / 2 + s * 11
      for (const slot of gate ? [0, -1, 1] : [0, -1, 1, -2, 2, -3, 3]) {
        const cx = clamp(x + (Math.abs(slot) >= 2 ? Math.sign(slot) * (rw + 12 * s) : 0), margin, w - margin)
        const py = clamp(cy + (Math.abs(slot) % 2 ? Math.sign(slot) * rh : 0), top, bottom)
        const overlaps = (a: Rect) =>
          Math.abs(a.x - cx) * 2 < a.width + rw && Math.abs(a.y - py) * 2 < a.height + rh
        if (this.gates.some(overlaps) || this.captions.some(overlaps)) continue
        this.captions.push({
          kind: k,
          lane,
          text: chain ? label + '  ' + combo + ' COMBO' : label,
          x: cx,
          y: py,
          width: rw,
          height: rh,
        })
        at(c, cx, py, scale, k === 'pop' ? 0.08 : -0.055)
        c.globalAlpha = clamp((1 - r) * 3.6)
        const edge = whale ? '#093b75' : hot ? '#93233c' : '#5b2332'
        const color = hot ? '#ff8775' : whale ? '#46fff2' : '#ffce28'
        if (big || whale || chain) glow(c, 0, 0, size * 1.84, color, 0.72)
        if (chain) {
          c.translate(-58, 0)
          path(c, 'M37 -15H153L144 15H28Z', v(c, -16, 16, '#ff8841', '#e92b33'), '#762543', 4)
          text(c, combo + ' COMBO', 92, 0, 24, '#fff9ca', '#97202b', 3, 98)
        }
        if (big || whale) {
          text(c, label, 0, 0, size, '#fff', '#fffbe2', 12, width)
          sparkle(c, width * 0.49, -size * 0.41, 14)
        }
        text(c, label, 0, 0, size, '#fff', edge, 7, width)
        c.fillStyle = v(c, -size * 0.25, size * 0.4, '#fff', color)
        c.fillText(label, 0, size * 0.045, width)
        c.restore()
        break
      }
    }
    this.frame.labels = this.captions.length
    for (const key of Object.keys(this.frame) as (keyof typeof this.frame)[])
      this.peaks[key] = Math.max(this.peaks[key], this.frame[key])
  }

  telemetry() {
    return {
      ...this.frame,
      offsetX: this.dx,
      offsetY: this.dy,
      activeBursts: this.bursts.length,
      particleBudget: budget,
      captions: this.captions.map((a) => ({ ...a, x: a.x + this.dx, y: a.y + this.dy })),
      bursts: this.bursts.map(({ kind, lane, age, n, combo }) => ({ kind, lane, age, n, combo })),
      totals: { ...this.totals, byKind: { ...this.counts } },
      peaks: { ...this.peaks },
    }
  }
}
