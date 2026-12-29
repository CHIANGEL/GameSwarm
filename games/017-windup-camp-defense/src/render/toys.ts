import { at, box, oval, grad, path, ink, cream, label, gear, stud, arrow, TAU, draw, type C } from './paint'
import { cells } from '../core/simulation'
import type { Kind, Die, Item } from '../core/types'

const palettes: Record<Kind, string[]> = {
  fan: ['#bcfafc', '#53b4ed', '#2c71a8', '#153b66'],
  cannon: ['#ffe299', '#ff943a', '#e44a16', '#792a12'],
  shield: ['#fff7b3', '#ffce43', '#e29318', '#894314'],
  frost: ['#e5ffff', '#64efeb', '#2998d2', '#134561'],
  coil: ['#fcdfff', '#b788fe', '#7548c8', '#452161'],
  magnet: ['#fffed8', '#fc8781', '#e2424a', '#7a1f2e'],
}
export const dieColors = {
  speed: ['#fff18e', '#ffb21a', '#fa6b0a', '#9a420f'],
  crit: ['#fecfff', '#ca86ff', '#7743db', '#4d1885'],
  pulse: ['#b5fff2', '#4cded1', '#128ba9', '#0d5262'],
}
export const dieNames = { speed: 'SPEED', crit: 'CRIT', pulse: 'PULSE' }
function key(c: C, x: number, y: number, a: number, t: number) {
  at(
    c,
    x,
    y,
    () => {
      const brass = grad(c, -16, 15, '#fff5a1', '#f5be40', '#bf6718')
      box(c, -7, -6, 20, 12, 4, brass, ink, 2.6)
      box(c, -5, -5, 8, 10, 2, '#b8711a', ink, 1.2)
      const width = 0.5 + 0.5 * Math.abs(Math.cos(t))
      c.scale(1, width)
      box(c, 7, -19, 14, 38, 7, brass, ink, 2.2)
      for (const dy of [-12, 12]) {
        oval(c, 14, dy, 8.5, 9, brass, ink, 1.8)
        oval(c, 14, dy, 3.5, 4, '#976134', '#6c3916', 1.3)
        oval(c, 11, dy - 6, 3, 1.2, '#fff9b4', '')
      }
      box(c, 6, -6, 13, 12, 5, brass, '', 0)
    },
    1,
    a,
  )
}
function fan(c: C, t: number) {
  box(c, 5, -8, 36, 16, 5, grad(c, -8, 10, '#ddfbff', '#58a7d5', '#23456a'), '#102c4f', 2)
  key(c, 35, 0, 0, t)
  oval(c, -17, 1, 33, 33, grad(c, -32, 30, '#f7fff9', '#9be6fe', '#226291'), '#142e51', 2.8)
  rotor(c, t)
}
export function rotor(c: C, t: number) {
  oval(c, -17, 0, 28, 28, '#18558b', '#09254a', 2)
  for (let i = 0; i < 5; i++)
    at(
      c,
      -17,
      0,
      () => {
        c.beginPath()
        c.moveTo(0, 3)
        c.bezierCurveTo(-16, -1, -18, -27, -6, -26)
        c.bezierCurveTo(14, -23, 8, -12, 0, 3)
        draw(c, grad(c, -24, 0, '#c7fcff', '#66c8f7', '#2d8bc5'), '#153b66', 1.8)
        path(c, [-10, -20, -10, -14, -6, -8], '', '#e1fcff', 1.6)
      },
      1,
      (i * TAU) / 5 + t * 2,
    )
  oval(c, -17, 0, 9, 9, '#246298', '#142e51')
  oval(c, -17, -1, 6, 6, grad(c, -7, 5, 'white', '#60c3fc', '#2975b3'), '#164879', 1)
}
function cannon(c: C, rank: number, t: number) {
  key(c, 34, 0, 0, t)
  const metal = grad(c, -17, 16, '#ffedc2', '#aaa19c', '#594644', '#ebc484')
  box(c, -16, -17, 49, 34, 6, metal, ink, 2.6)
  for (const a of [-1, 1]) {
    box(c, -7, a * 9 - 6, 39, 12, 6, '#674636', ink, 1.6)
    for (let i = 0; i < 5; i++)
      at(
        c,
        i * 7 - 4,
        a * 9,
        () => {
          oval(c, 0, 0, 4, 9, grad(c, -9, 8, '#fffbdc', '#d2b595', '#574641', '#ad9883'), ink, 1.6)
        },
        1,
        -0.14,
      )
  }
  box(c, -39, -21, 31, 42, 7, grad(c, -21, 21, '#ffc65d', '#ff6412', '#9e3310', '#ff882b'), ink, 2.3)
  for (let j = 0; j < (rank > 1 ? 2 : 1); j++)
    at(
      c,
      -43,
      rank > 1 ? j * 26 - 13 : 0,
      () => {
        box(c, -8, -18, 33, 36, 6, metal, ink, 2.4)
        box(c, -8, -20, 10, 40, 4, grad(c, -20, 18, '#fff4a1', '#ffbe4f', '#914113', '#f1a83f'), ink, 2)
        oval(c, -8, 0, 10, 20, '#ffbd51', '#713516', 2)
        oval(c, -9, 0, 6, 15, '#37202a', '#713516', 1.5)
        path(c, [2, -11, 18, -11], '', '#fff8d3', 3)
      },
      rank > 1 ? 0.65 : 1,
    )
}
function shield(c: C) {
  const p = [-30, -20, 0, -32, 30, -20, 28, 6, 22, 19, 0, 34, -22, 19, -28, 6]
  path(c, p, grad(c, -30, 35, '#fff8ac', '#ffef52', '#e8890b', '#ffcf3f'), '#85410a', 2.8, true)
  at(
    c,
    0,
    0,
    () => {
      path(c, p, grad(c, -28, 31, '#ed9016', '#ffa914', '#ffde49'), '#a04f0f', 2, true)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const a = i * 15,
            b = j * 17 + (i === 0 ? 0 : 8)
          if (b > 18) continue
          path(
            c,
            [a, b - 9, a + 7.5, b - 4.5, a + 7.5, b + 4.5, a, b + 9, a - 7.5, b + 4.5, a - 7.5, b - 4.5],
            grad(c, b - 8, b + 8, '#fff083', '#ffbf23'),
            '#d77814',
            1.7,
            true,
          )
        }
    },
    0.76,
  )
  path(c, [-26, -16, 0, -27, 22, -18], '', '#fffee3', 2.3)
}
function special(c: C, k: Kind, t: number) {
  if (k === 'coil') {
    gear(c, 0, 0, 30, t)
    path(c, [2, -27, -17, 4, -3, 2, -7, 25, 17, -5, 5, -5, 13, -27], '#fff8cd', '#7d3e16', 2.5, true)
  } else if (k === 'frost') {
    for (let j = 0; j < 6; j++)
      at(
        c,
        0,
        0,
        () => {
          path(c, [0, 0, 0, -27], '', cream, 5)
          path(c, [-8, -21, 0, -15, 8, -21], '', cream, 4)
        },
        1,
        t / 3 + (j * TAU) / 6,
      )
  } else {
    c.beginPath()
    c.arc(0, 4, 18, 0, Math.PI)
    for (const [line, color] of [
      [19, ink],
      [14, '#fc574d'],
      [4, '#ff998c'],
    ] as const) {
      c.lineWidth = line
      c.strokeStyle = color
      c.stroke()
    }
    for (const x of [-18, 18]) {
      box(c, x - 8, -20, 16, 25, 2, '#e6434c', ink, 2)
      box(c, x - 8, -22, 16, 12, 2, '#e6fbff', ink, 2)
    }
  }
}
export function toy(
  c: C,
  i: Item,
  x: number,
  y: number,
  unit: number,
  t: number,
  glow = false,
  compact = false,
) {
  const [lit, mid, dark, edge] = palettes[i.kind]
  const slots = cells({ ...i, x: 0, y: 0 })
  const cols = compact ? 1 : 1 + Math.max(...slots.map((v) => v.x)),
    rows = compact ? 1 : 1 + Math.max(...slots.map((v) => v.y))
  const w = 80 * cols - 7,
    h = 80 * rows - 7
  at(
    c,
    x,
    y,
    () => {
      function plate(px: number, py: number, pw: number, ph: number) {
        if (glow) box(c, px - 3, py - 3, pw + 6, ph + 6, 13, '#ffed71', '#fff8b9', 2.5)
        box(c, px, py + 2, pw, ph, 10, edge, ink, 2)
        box(c, px, py, pw, ph, 10, grad(c, py, py + ph, lit, mid, dark), edge, 2.6)
        box(c, px + 3, py + 3, pw - 6, ph - 6, 8, '', '#fffab47c', 2.2)
        for (const ox of [px + 8, px + pw - 8]) for (const oy of [py + 8, py + ph - 8]) stud(c, ox, oy, 3.6)
      }
      if (i.kind === 'shield' && !compact) {
        plate(-36, -36, 73, 153)
        plate(-36, 44, 153, 73)
        key(c, -10, 80, Math.PI, t)
        gear(c, 71, 80, 24, t)
        shield(c)
      } else {
        plate(-w / 2, -h / 2, w, h)
        at(
          c,
          0,
          0,
          () => {
            if (i.kind === 'fan') fan(c, t)
            else if (i.kind === 'cannon') cannon(c, i.rank, t)
            else if (i.kind === 'shield') shield(c)
            else special(c, i.kind, t)
          },
          compact && (i.kind === 'fan' || i.kind === 'cannon') ? 0.56 : 1,
        )
      }
      if (i.rank > 1) {
        const xx = i.kind === 'shield' ? 26 : w / 2 - 11
        oval(
          c,
          xx,
          -h / 2 + (i.kind === 'shield' ? 50 : 9),
          14,
          14,
          i.rank === 3 ? '#f85620' : '#ffe334',
          '#773711',
          2,
        )
        label(c, '' + i.rank, xx, -h / 2 + (i.kind === 'shield' ? 50 : 9), 21, cream, ink, 3)
      }
    },
    unit / 80,
  )
}
export const directions = {
  cross: [0, 2, 4, 6],
  vertical: [2, 6],
  horizontal: [0, 4],
  row: [0, 4],
  diagonal: [1, 3, 5, 7],
}
export function die(c: C, d: Die, x: number, y: number, unit: number, t: number, active = false) {
  at(
    c,
    x,
    y,
    () => {
      const [a, b, f, z] = dieColors[d.effect]
      if (active) {
        const g = c.createRadialGradient(0, 0, 10, 0, 0, 66)
        g.addColorStop(0, '#ffff86')
        g.addColorStop(1, '#ffba0e00')
        oval(c, 0, 0, 66, 66, g, '')
      }
      box(c, -35, -30, 70, 68, 13, z, ink, 2.4)
      box(c, -35, -36, 70, 67, 13, grad(c, -36, 31, a, b, f), active ? '#fff9b9' : z, 2.8)
      box(c, -31, -32, 62, 59, 10, '', a, 2.2)
      const pip = (u: number, v: number) => {
        oval(c, u, v - 3, 7.6, 7.6, z, '', 0)
        oval(c, u, v - 1, 6.3, 6.3, '#fff9d2', '', 0)
      }
      if (d.pips % 2) pip(0, 0)
      if (d.pips >= 2) {
        pip(-15, -17)
        pip(15, 17)
      }
      if (d.pips >= 4) {
        pip(15, -17)
        pip(-15, 17)
      }
      if (d.pips >= 6) {
        pip(15, 0)
        pip(-15, 0)
      }
      for (const k of directions[d.pattern]) {
        const a = (k * Math.PI) / 4
        const r = active ? 40 + Math.sin(t * 6) * 2 : 38
        arrow(c, r * Math.cos(a), r * Math.sin(a), active ? 13 : 11, a, '#fff488', z)
        if (d.pattern === 'row') arrow(c, (r + 10) * Math.cos(a), 0, 8, a, '#fff488', z)
      }
    },
    unit / 80,
  )
}
