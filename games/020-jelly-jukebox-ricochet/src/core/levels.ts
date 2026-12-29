import type { Brick, CoreState, Kind, Peg } from './types'

export const LEFT = 80,
  RIGHT = 676,
  TOP = 198,
  LINE = 728,
  FLOOR = 1260
export const GUN = { x: 378, y: 1212 },
  R = 13,
  HALF = 36,
  LIMIT = 20
export const isObjective = (s: CoreState, b: Brick) => s.goal === 'clear' || s.goal === b.kind
// Top to bottom, left to right. Dig through the keys to reach the marked records.
const charts = [
  ['3434343', '22.3.22', '3.232.3', '.2...2.', '.......'],
  ['4453544', '23.4.32', '.33233.', '2.....2', '..3.3..'],
  ['24.3.42', '.34243.', '2..3..2', '.2...2.', '...2...'],
  ['443.344', '3.353.3', '.22.22.', '.3...3.', '2.....2'],
  ['5554555', '3.4.4.3', '.34343.', '22...22', '..2.2..'],
  ['.3.C.3.', '243.342', '.A...A.', '2..4..2', '..2.2..'],
  ['.C.3.C.', '33.A.33', '..>.<..', '.3...3.', '2..3..2'],
  ['4.C.C.4', '3.3A3.3', '4>.4.<4', '.33.33.', '2..3..2'],
  ['C.4.4.C', '.33A33.', '4.<.>.4', '.44344.', '3.....3'],
  ['.C444C.', '4I.A.I4', '<.323.>', '34...43', '..3.3..'],
  ['.5.C.5.', '4.5I5.4', 'A3...3A', '.4>.<4.', '3.444.3'],
  ['5C.4.C5', '4I4A4I4', '3.>.<.3', '.3.5.3.', '4..4..4'],
  ['C3.C.3C', 'I.4A4.I', '34.4.43', '.4>.<4.', '4..5..4'],
  ['5.C.C.5', '4A5I5A4', '4.3.3.4', '.I>.<I.', '4..4..4'],
  ['.55B55.', '4.I4I.4', '43>.<34', '.4.A.4.', '4.4.4.4'],
  ['5B.4.B5', '.I5A5I.', '4>444<4', '34...43', '..4.4..'],
  ['4.B5B.4', '.4IAI4.', '5.<5>.5', '.54.45.', '43...34'],
  ['5B.5.B5', '4I4A4I4', '.4>5<4.', '45...54', '..454..'],
  ['B5.B.5B', 'I54A45I', '4.>5<.4', '45.I.54', '.4...4.'],
  ['5B5B5B5', '4IA5AI4', '5.>I<.5', '.54.45.', '4.5.5.4'],
]

const ammo = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 29, 33, 37, 41, 45]
const limits = [0, 0, 0, 0, 0, 5, 5, 6, 6, 6, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4]
const colors = [
  0, 1, 2, 3, 0, 1, 2, 2, 3, 0, 0, 1, 3, 1, 0, 1, 2, 1, 0, 3, 2, 1, 0, 2, 0, 2, 0, 1, 1, 0, 1, 3, 1, 2, 0,
]

export function makeLevel(wave: number, endless = false, score = 0): CoreState {
  const level = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1))
  const n = Math.min(level, LIMIT),
    idx = n - 1
  const bricks: Brick[] = [],
    pegs: Peg[] = []
  const goal = n <= 5 ? 'clear' : n < 15 ? 'core' : 'boss'
  let seed = (level * 1597334677) >>> 0
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const chart = endless && level > 20 ? charts[14 + Math.floor(random() * 6)] : charts[idx]
  chart.forEach((row, j) =>
    [...row].forEach((key, i) => {
      if (key === '.') return
      const kind: Kind =
        ({ C: 'core', B: 'boss', I: 'ice', A: 'anchor', '<': 'ramp', '>': 'ramp' } as Record<string, Kind>)[
          key
        ] || 'jelly'
      const id = j * 7 + i
      const weight =
        kind === 'core'
          ? 12
          : kind === 'boss'
            ? n === 15
              ? 25
              : n < 19
                ? 28
                : 24
            : kind === 'ice'
              ? 4
              : kind === 'anchor'
                ? 5
                : Number(key) || 3
      const hp = Math.ceil(
        weight *
          (n < 6 ? (n < 3 ? 1 : 1.6) : ammo[idx] / (n >= 16 ? 3.5 : 4)) *
          (endless ? 0.96 + 0.06 * random() + Math.max(0, level - 20) * 0.022 : 1),
      )
      bricks.push({
        id,
        x: 138 + i * 80,
        y: 278 + j * 80,
        hp,
        max: hp,
        kind,
        flip: key === '>',
        shield: kind === 'ice',
        color: colors[id],
      })
    }),
  )
  for (let i = 0; i < 10; i++) {
    const kind = i === 9 || (i === 0 && n >= 12) ? 'refresh' : n >= 8 && i === 2 ? 'bolt' : 'star'
    pegs.push({
      id: i,
      kind,
      x: 142 + (i % 5) * 118,
      y: i < 5 ? 794 : 914,
      active: kind !== 'star' || ![1, 3, 5, 7].includes(i),
    })
  }
  for (const x of [204, 552]) pegs.push({ id: pegs.length, x, y: 681, kind: 'note', active: true })
  return {
    level: endless ? level : n,
    maxLevels: LIMIT,
    endless,
    goal,
    shots: limits[idx],
    drop: 8 + 2 * n,
    status: 'playing',
    score,
    moves: 0,
    combo: 0,
    bestCombo: 0,
    elapsedSec: 0,
    firing: false,
    ammo: ammo[idx],
    pending: 0,
    flyingSec: 0,
    speed: 1,
    damage: 1,
    charge: 0,
    stars: 0,
    balls: [],
    bricks,
    pegs,
  }
}
