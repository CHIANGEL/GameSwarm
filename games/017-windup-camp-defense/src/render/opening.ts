import { atGate, gatePlates, GATE_POSITION, isAttack, type GameSimulation } from '../core/simulation'
import type { Kind, Point } from '../core/types'
import { slime, trail } from './field'
import { at, box, gear, grad, ink, label, oval, path, star, TAU, type C } from './paint'
import { projectile, road, spot } from './volley'

const gate = road(GATE_POSITION)
const travel = 0.185
type Salute = { kind: Kind; start: number; arrived: boolean }

function plates(c: C, n: number, t: number) {
  for (let i = 0; i < n; ++i) {
    const r = 122 + i * 16 + 3 * Math.sin(5 * t)
    const start = Math.PI * (0.65 + i * 0.1)
    const end = TAU - start
    for (const [w, paint] of [
      [16, '#15344e'],
      [11, '#18cde8'],
      [4, '#c9ffff'],
    ] as const) {
      c.beginPath()
      c.arc(gate.x, gate.y - 20, r, start, end)
      c.strokeStyle = paint
      c.lineWidth = w
      c.stroke()
    }
    for (const a of [start, end]) gear(c, gate.x + r * Math.cos(a), gate.y - 20 + r * Math.sin(a), 14, t * 4)
  }
}

export function king(c: C, p: Point, t: number, hit: number, scale: number) {
  c.save()
  c.translate(p.x, p.y)
  c.scale(scale, scale)
  c.translate(-p.x, -p.y)
  slime(c, p.x, p.y, 'boss', t, hit)
  c.restore()
}

function splinters(c: C, origin: Point, f: number) {
  if (f < 0 || f >= 1) return
  c.save()
  c.globalAlpha = Math.min(1, (1 - f) * 3)
  const r = (1 - f) ** 3
  star(c, origin.x, origin.y, 110 * r, '#ffb200')
  star(c, origin.x, origin.y, 85 * r, '#fffef5')
  for (let k = 0; k < 32; k++) {
    const angle = k * 2.4,
      d = (k % 5) * 31 + 85
    const x = origin.x + Math.cos(angle) * d * f
    const y = origin.y + (Math.sin(angle) - 0.54) * d * f + f * f * 106
    if (k % 3) star(c, x, y, ((k % 5) + 3) * 2.8 * (1 - f), k % 2 ? '#ffdb18' : '#fffdeb')
    else
      at(
        c,
        x,
        y,
        () => {
          path(
            c,
            [-9, 4, -5, -17, 11, 0, 0, 13],
            grad(c, -15, 12, '#e7fffe', '#36f5ff', '#228cd4'),
            '#145676',
            2,
            true,
          )
          path(c, [-4, -10, 6, 0], '', '#fff', 3)
        },
        1.4 - f,
        angle + f * 6,
      )
  }
  c.restore()
}

export class Opening {
  private shots: Salute[] = []
  private boostStart = -10
  private breaks = 0
  stats() {
    return { armorBreaks: this.breaks }
  }
  pack(sim: GameSimulation, kind: Kind | undefined, t: number) {
    const s = sim.s
    if (!atGate(s)) return
    if (kind) {
      this.shots = this.shots.filter((q) => q.kind !== kind)
      if (s.items.some((i) => i.kind === kind && i.x >= 0))
        this.shots.push({ kind, start: t, arrived: false })
    } else if (this.doubled(sim)) this.boostStart = t
  }
  private doubled(sim: GameSimulation) {
    return (
      sim.s.items.filter(
        (i) => i.x >= 0 && isAttack(i) && sim.links(i).some((d) => d.effect === 'speed' && d.pips === 6),
      ).length === 2
    )
  }
  tick(t: number) {
    let cracked = false
    for (const a of this.shots) {
      if (!a.arrived && t - a.start >= travel) {
        this.breaks++
        a.arrived = true
        cracked = true
      }
    }
    return cracked
  }
  draw(c: C, sim: GameSimulation, t: number) {
    const double = this.doubled(sim)
    const count = gatePlates(sim.s) + this.shots.filter((q) => !q.arrived).length
    for (let i = 4; i >= 1; --i) {
      const p = trail(0.48 - (i - 1) * 0.089 + 0.004 * Math.sin(t * 3 + i))
      slime(c, p.x, p.y, sim.incoming(i), t + i, 0)
    }
    const life = t - (this.shots.at(-1)?.start ?? -10)
    const boost = t - this.boostStart
    const flash = Math.max(
      0,
      1 - Math.abs(life - travel - 0.04) * 9,
      double && boost > travel && boost < 0.61 ? 0.38 + 0.16 * Math.sin(boost * 32) : 0,
    )
    const pulse = Math.sin(t * 6)
    const g = gate
    const glow = c.createRadialGradient(g.x, g.y - 27, 55, g.x, g.y - 27, 162)
    glow.addColorStop(0, '#ffffaa')
    glow.addColorStop(1, '#ff9d0000')
    oval(c, g.x, g.y - 27, 166, 151, glow, '')
    king(c, { x: g.x + flash * 29, y: g.y + pulse * 3 - flash * 12 }, t, flash, 2.15 + 0.04 * pulse)
    plates(c, count, t)
    for (const kind of ['cannon', 'fan'] as const) {
      const mount = spot(kind)
      const age = t - (this.shots.find((a) => a.kind === kind)?.start ?? -10)
      const from = { x: mount.x + (kind === 'cannon' ? 62 : 20), y: mount.y - 12 }
      const to = kind === 'fan' ? { x: g.x - 68, y: g.y - 85 } : { x: g.x - 108, y: g.y - 18 }
      if (double) {
        oval(c, mount.x, mount.y, 84 + pulse * 4, 78 + pulse * 4, '', '#fff139', 7)
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 + t * 3
          star(c, mount.x + 83 * Math.cos(a), mount.y + 78 * Math.sin(a), 17, '#fffff5')
        }
      }
      for (let j = 0; j < (double ? 8 : 3); ++j) {
        const f = ((double ? boost : age) - j * 0.062) / travel
        if (f < 0 || f >= 1) continue
        projectile(c, { kind, from, to, lane: j % 2 ? 1 : -1 }, f)
        if (f < 0.35) star(c, from.x, from.y, 38, '#ffec50')
      }
      splinters(c, to, (age - travel) / 0.55)
      if (double) splinters(c, to, (boost - travel) / 0.52)
    }
    if (double) {
      at(
        c,
        240,
        167,
        () => {
          label(c, '×2', 0, -6, 103, '#fff432', '#711923', 14)
          label(c, 'FIRE RATE', 0, 54, 32, '#fff', '#711923', 7)
        },
        1 + pulse * 0.06 + Math.max(0, 0.3 - (t - this.boostStart)),
        -0.13,
      )
    } else {
      box(c, g.x - 106, g.y + 74, 212, 49, 19, count ? '#194563' : '#ab3219', ink, 4)
      label(
        c,
        count ? 'ARMOR  ×' + count : 'ARMOR OFF!',
        g.x,
        g.y + 98,
        33,
        count ? '#afffff' : '#fff723',
        ink,
        5,
      )
    }
    return life < 0.38 || (double && t - this.boostStart < 0.65)
  }
}
