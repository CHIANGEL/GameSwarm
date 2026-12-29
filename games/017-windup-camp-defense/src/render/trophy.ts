import { chapter, comboGoal, counter, dieNames, formation, LEVELS, starsEarned } from '../core/campaign'
import { packSize } from '../core/simulation'
import type { CoreState, Point } from '../core/types'
import type { View } from './bench'
import { slime } from './field'
import { crown } from './fieldRegalia'
import { at, box, coin, cream, gear, grad, ink, label, path, star, TAU, wooden, type C } from './paint'

// Spawned by a real king knockout. Only the field shakes, never the controls.
export function knockout(c: C, p: Point, age: number) {
  const f = Math.min(1, age / 0.96)
  const end = Math.min(1, (1 - f) * 5)
  c.save()
  c.globalAlpha = end
  const r = Math.min(1, f * 3)
  for (let k = 0; k < 10; ++k) {
    const a = (k * TAU) / 10 + f
    const x = p.x + Math.cos(a) * 165 * r
    const y = p.y + Math.sin(a) * 132 * r - 320 * f * (1 - f)
    if (k % 2) star(c, x, y, 27 * (1 - f), '#fffa72')
    else coin(c, x, y, 20 * (1 - f))
  }
  const x = p.x + (318 - p.x) * r
  const y = p.y + (209 - p.y) * r
  at(
    c,
    x,
    y,
    () => {
      const rays = Array.from({ length: 28 }, (_, i) => {
        const a = (i * Math.PI) / 14,
          d = i % 2 ? 0.62 : 1
        return [Math.sin(a) * 157 * d, Math.cos(a) * 76 * d]
      }).flat()
      path(c, rays, grad(c, -70, 70, '#fff669', '#ffb620', '#ff6932'), '#a74017', 5, true)
      label(c, 'KING KO!', 0, 3, 57, '#fff', '#9b1b30', 10)
    },
    Math.min(1.08, f * 7) * (1 + 0.1 * Math.sin(10 * f)),
    -0.15,
  )
  at(c, x + 59, y - 5, () => crown(c, 0), 2.05, 0.34 + TAU * (1 - r))
  c.restore()
}

function ribbon(c: C, y: number, text: string) {
  at(c, 378, y, () => {
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      path(c, [154, -13, 247, -20, 226, 12, 247, 43, 153, 34], '#cb3048', '#631b31', 5, true)
      path(c, [157, 23, 195, 24, 157, 34], '#8c2037', '#631b31', 3, true)
      c.restore()
    }
    box(c, -197, -30, 394, 58, 13, grad(c, -30, 28, '#ff8f50', '#f33747', '#ce233e'), '#631b31', 5)
    box(c, -192, -25, 384, 48, 10, '', '#ffcc65', 2)
    label(c, text, 0, -1, 34, '#ffffd9', '#7e1f27', 5, 366)
  })
}

function badge(c: C, x: number, y: number, r: number, lit: boolean) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5,
      d = i % 2 ? r * 0.54 : r
    return [x + Math.sin(a) * d, y - Math.cos(a) * d]
  }).flat()
  path(c, points, lit ? grad(c, y - r, y + r, '#fffec9', '#ffe937', '#ff8c11') : '#916652', ink, 6, true)
  if (lit) star(c, x - 8, y - 7, r * 0.32, '#fff')
}

function scorecard(c: C, s: CoreState, t: number, best: number) {
  const theme = chapter(s.level)
  const name = s.level > LEVELS ? 'NIGHT ' + (s.level - LEVELS) : 'LV ' + s.level
  const rank = s.hearts === 1 ? 'LAST HEART!' : s.perfect === 8 ? 'FLAWLESS!' : 'CAMP SAVED!'
  const missed = Array.from({ length: 8 }, (_, i) => i + 1).find((n) => s.missedCounters & (1 << (n - 1)))
  const text =
    missed && s.level <= LEVELS
      ? 'Aim for 8/8 • W' + missed + ' needs ' + dieNames[counter({ level: s.level, upcoming: formation(s.level, missed) })]
      : s.level === LEVELS
      ? 'Endless watch unlocked!'
      : s.level > LEVELS
        ? 'Another night awaits!'
        : best && best >= s.score
          ? 'Personal best  ' + best
          : 'Can you beat my score?'
  wooden(c, 78, 185, 600, 363, 34)
  box(c, 93, 203, 570, 285, 27, grad(c, 203, 485, '#27497e', '#18406b', '#122650'), '#582711', 4)
  box(c, 101, 211, 554, 269, 21, '', '#80ebff', 2)
  for (let i = 0; i < 3; i++)
    badge(c, 378 + (i - 1) * 105, i === 1 ? 151 : 165, i === 1 ? 54 : 42, i < starsEarned(s))
  ribbon(c, 223, 'WINDUP CAMP   •   ' + name)
  const earned = best < s.score && s.level <= LEVELS
  label(c, rank, 378, 294, 43, '#fff7df', '#0f2351', 5, 312)
  at(
    c,
    378,
    358,
    () => label(c, s.score + ' PTS', 0, 0, 78, '#ffea37', '#651f23', 10, 366),
    1 + 0.024 * Math.sin(t * 7),
  )
  label(
    c,
    s.missedCounters
      ? '×' +
          s.campCombo +
          ' BEST COMBO  •  Missed W' +
          Array.from({ length: 8 }, (_, i) => i + 1)
            .filter((n) => s.missedCounters & (1 << (n - 1)))
            .join(',')
      : 'BEST COMBO ×' + s.campCombo + '   •   ' + s.counters + '/8 COUNTERS',
    378,
    437,
    33,
    '#aafaff',
    '#142547',
    5,
    481,
  )
  label(c, text, 378, 513, 32, cream, ink, 5, 529)
  at(c, 157, 361, () => slime(c, 0, 0, 'boss', t, 0, theme), 1.14)
  if (earned)
    at(
      c,
      595,
      321,
      () => {
        gear(c, 0, 0, 53, t * 0.8)
        label(c, 'BEST!', 0, 0, 31, '#fff', '#ad321e', 6)
      },
      1,
      0.19,
    )
  else gear(c, 600, 339, 37, t)
}

export function victory(c: C, v: View) {
  const s = v.sim.s,
    t = v.t
  if (s.wave === 8) return scorecard(c, s, t, v.previousBest)
  const slots = packSize(s.level, s.wave + 1).capacity - s.capacity
  const detail =
    '+15 coins' + (slots ? '   •   +' + slots + (slots === 1 ? ' slot' : ' slots') : '   •   Full pack')
  const next = formation(s.level, s.wave + 1)
  const linked = !(s.missedCounters & (1 << (s.wave - 1)))
  const die = dieNames[counter(s)]
  const goal = comboGoal(s)
  const title = linked ? die + '   +' + s.bounty + ' BONUS PTS' : 'W' + s.wave + '   •   Missed ' + die
  if (goal) {
    const won = s.streakPrize > 0
    wooden(c, 101, 169, 554, 247, 34)
    box(c, 116, 190, 524, 164, 18, won ? '#44247b' : '#70252e', ink, 4)
    ribbon(c, 172, 'WAVE ' + s.wave + ' CLEAR!')
    const heading = won ? 'CRIT  +' + s.streakPrize + ' PTS' : linked ? 'NEED ×' + goal : 'MISSED CRIT'
    label(c, heading, 378, 248, 61, won ? '#ffeb28' : '#ffdfac', ink, 7, 464)
    const tally = won ? '+' + s.bounty + ' kill bonus' : '+0 / ' + goal * 10 + ' pts'
    label(c, '×' + s.peakCombo + ' combo   •   ' + tally, 378, 312, 35, '#fff', ink, 5, 467)
    label(c, won ? detail : 'Replay W' + s.wave + ' • CRIT + ×' + goal + ' combo', 378, 380, 30, cream, ink, 4, 472)
  } else {
    wooden(c, 123, 215, 510, 196, 34)
    ribbon(c, 211, 'WAVE CLEAR!')
    label(c, '×' + s.peakCombo + ' COMBO', 378, 282, 62, '#fff53e', '#68251e', 8, 440)
    label(c, title, 378, 333, 34, linked ? '#9dffed' : '#ffd19f', '#214349', 5, 404)
    label(c, detail, 378, 379, 28, cream, ink, 4, 456)
  }
  box(c, 205, 442, 346, 72, 23, '#482745', ink, 4)
  slime(c, 252, 482, next, t, 0, chapter(s.level))
  const tip = dieNames[counter({ level: s.level, upcoming: next })]
  const target = comboGoal({ level: s.level, wave: s.wave + 1 })
  label(c, target ? 'Next • CRIT +' + target * 10 : 'Next • ' + tip + ' ×2 pts', 421, 479, 29, '#fff8cc', '#34192e', 4, 236)
}
