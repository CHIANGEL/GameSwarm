import type { Brick, CoreState, Kind, Peg } from './types'

export const CHAPTERS = ['Neon Lanes', 'Polar Flip', 'Volt City', 'Mirror Mix', 'Platinum Club']
export const LEFT = 80,
  RIGHT = 676,
  TOP = 198,
  LINE = 728,
  FLOOR = 1260
export const GUN = { x: 378, y: 1212 },
  R = 13,
  HALF = 36,
  LIMIT = 50
export const isObjective = (s: CoreState, b: Brick) => s.goal === 'clear' || s.goal === b.kind
export const badge = (n: number) =>
  n % 10 === 0 ? 'BOSS' : n % 5 === 4 ? 'HARD' : n % 5 === 0 ? 'BONUS' : ''
// Shots, target weight, two five-pin banks, keys (top row first).
// X / D have a bottom plate on a note / record. ! links the objectives to a rainbow.
// The notes and ramps create open lanes through the solid rows, not random holes.
type Chart = [number, number, string, string]
export const charts: Chart[] = [
  // Neon Lanes • learn to skim a key from the side, then route through the rainbow.
  [0, 0, '*.*.*.*.*R', '3434343/22.3.22/3.232.3/.2...2.'],
  [0, 0, '*.*.*.*.*R', '4453544/23.4.32/.33233./2.....2/..3.3..'],
  [3, 13, '*.*.*.*.*R', '23...32/3..X..3/24.5.42/..2.2../3.....3'],
  [3, 10, '*..**R.*.*', '3X...X3/34.4.43/..252../43...34/.2...2.'],
  [4, 9, '*.*.*.*.*R', '2.2.2.2/.C...C./.22222./23...32/..111..'],
  [3, 11, '*....*...R', '!4.3C3.4/32...23/..4.4../23.5.32/.2...2.'],
  [4, 12, '..*..R..*.', '!C3.4.3C/.4...4./.32.23./2..5..2/3.2.2.3'],
  [3, 14, '*..*..*..R', '!3..X..3/4.A.A.4/32...23/.4.3.4./2.323.2'],
  [3, 11, '.*..*R..*.', '!4X.3.X4/A.343.A/4..4..4/.32.23./3.2.2.3'],
  [4, 21, '**..*.*..R', '!3.4B4.3/4..3..4/.4A.A4./32.4.23/..222..'],
  // Polar Flip • diagonal scoops, ice plates and narrow central shafts.
  [4, 12, '*.**..*..R', '3C3.3C3/4.A.A.4/3.>.<.3/.33.33./2..4..2'],
  [3, 13, '*..**R.*..', '!4..X..4/3.454.3/.>...<./34.A.43/..323..'],
  [4, 17, '*...*..*.R', '!3X...C3/4I.4.I4/2..A..2/.>3.3<./34...43'],
  [4, 14, '.*.*.R...*', '!C.454.X/I4.A.4I/3.<.>.3/4.3.3.4/.34.43.'],
  [4, 9, '*.**..*.*R', '3.C.C.3/21...12/2.>3<.2/.22I22./2.....2'],
  [4, 14, '*..*.R.*.*', '!3.C.3C./4.I4.I4/.A.5.A./3.>.<.3/44...44'],
  [3, 11, '*.*.*...*R', '4..X..4/I3...3I/3>4A4<3/.C...C./2.I.I.2'],
  [4, 16, '.*..*R..*.', '!4C.5.C4/3.AIA.3/.<.4.>./44...44/..343..'],
  [4, 14, '*..*..*..R', '!X4.C.4X/..3I3../3A...A3/.4>.<4./4..5..4'],
  [5, 28, '*.*..R..*.', '!4D...B4/AI.5.IA/3.4.4.3/.>3I3<./4.333.4'],
  // Volt City • decide when to spend the single lightning strike.
  [4, 13, '*.Z.*.*..R', '!4X.4.X4/I.4A4.I/4..3..4/.>...<./4I454I4'],
  [4, 16, '*Z..*R..*.', '5.C.C.5/.I.5.I./4.<A>.4/33...33/.IA.AI.'],
  [4, 10, '*..Z..*..R', '!C.4X4.C/A4...4A/.>5.5<./4.3I3.4/.44.44.'],
  [4, 17, '*.Z.*R..*.', '!4X.I.X4/5.I5I.5/4.>.<.4/.A.4.A./34AIA43'],
  [4, 11, 'Z.*.*.*.ZR', '3C...C3/.24242./2.>.<.2/3.AIA.3/3456543'],
  [5, 16, '.Z..*.*..R', '!3C.5.C3/4A.I.A4/5.I.I.5/.4>.<4./.A555A.'],
  [4, 18, '*..Z.R.*.*', '!4.X.X.4/3..I..3/I4.A.4I/>.343.</5A5.5A5'],
  [4, 10, '*.Z.*.*..R', '!C3.X.3C/.>A.A<./4..I..4/.45.54./I4.5.4I'],
  [5, 15, '*Z.*.R..*.', '!X.5C5.X/IA.4.AI/.4>.<4./5.I.I.5/3A454A3'],
  [5, 28, '*.Z.*.*..R', '!3D.B.D3/4.IAI.4/.55.55./3.<4>.3/4I5A5I4'],
  // Mirror Mix • asymmetric gates and paired refresh routes.
  [5, 15, 'R.Z.*.*..R', '!C.4.4.X/5I.5.IA/.4>.<4./I3..A.4/5.454.5'],
  [4, 17, '*..ZRR..*.', '!4X.5.C4/.I45.I./A.>34.A/5...<45/4A3.4I4'],
  [4, 22, 'R*.Z..*..R', '!5.C.X.4/4.A.I.5/34>5<.I/.I...43/X4.4.A5'],
  [5, 18, '*Z..RR.*..', '!C.4X4.C/.AI.IA./I5.4.5I/4.>A<.4/35I.I53'],
  [4, 13, 'R.Z.*.*.ZR', '!4C...C4/3.I.I.3/.>4A4<./4.333.4/5565655'],
  [3, 24, 'R..Z*..*.R', '!4D...B4/5IA.I.5/.4..>I./A3<4.45/44.I.44'],
  [3, 23, '*Z..RR...*', '!B.54.D3/I.4AI.4/.4<..5I/54.>3.A/4IA.AI4'],
  [5, 17, 'R.Z.*.*..R', '!C4.C.4X/.I..A5./3.5<.I3/I>4.5.4/44A.4I4'],
  [5, 24, '.Z.*RR..*.', '!4X.C.X4/I.5I5.I/5.A.A.5/3.<I>.3/45I5I54'],
  [5, 32, 'R.*Z..*..R', '!D.4B4.D/A5.I.5A/4.>5<.4/.I4.4I./5A5I5A5'],
  // Platinum Club • split records behind alternating shutter and ramp banks.
  [4, 31, '*.Z..R..*.', '!5D..5B4/.A.5.I./I.5>4.A/54..I54/4.4A4.4'],
  [3, 28, 'R.*Z..*..R', '!4.B.D.4/5.I5I.5/.<A.5>./A5.4..A/4I4I454'],
  [4, 23, '*Z..RR.*..', '!B4.D.4B/I5.A.5I/.>4I4<./A.5.5.A/4AI5IA4'],
  [4, 26, '.*.Z*R....', '!4D.B.D4/.IA.AI./5..I..5/4<5.5>4/A5I5I5A'],
  [3, 19, 'R.Z.*.*.ZR', '!3B...B3/4.>.<.4/.I555I./34A.A43/5665665'],
  [4, 27, 'R..Z..*..R', '!D4.5.4B/.A.I.A./I54.4I5/5.>I..4/4A4.5I4'],
  [4, 34, '*.Z.RR..*.', '!4.B.D.4/I4..A4I/5.>5<.5/.A45.I./B5I.A54'],
  [4, 21, '*Z.*..*..R', '!B.5D5.B/4IA.AI4/5.<I>.5/I.4.4.I/4A5I5A4'],
  [4, 33, 'R.*Z.R..*.', '!4D.B.D4/IA.I.AI/5.4A4.5/.>5I5<./A4I5I4A'],
  [5, 34, 'R.Z.*.*.ZR', '!D5.B.5D/IA.5.AI/.>I.I<./5.4B4.5/A5I5I5A'],
]

const legend: Record<string, Kind> = {
  C: 'core',
  X: 'core',
  D: 'boss',
  B: 'boss',
  I: 'ice',
  A: 'anchor',
  '<': 'ramp',
  '>': 'ramp',
}
export function makeLevel(wave: number, endless = false, score = 0): CoreState {
  const level = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1))
  // Endless cycles through authored challenges, keeping the proven shot budget.
  const n = endless && level > LIMIT ? 21 + ((level - LIMIT - 1) % 30) : Math.min(level, LIMIT)
  const chapter = Math.floor((n - 1) / 10)
  const [shots, weight, pins, pattern] = charts[n - 1]
  const locked = pattern.startsWith('!')
  const goal = n <= 2 ? 'clear' : pattern.includes('B') || pattern.includes('D') ? 'boss' : 'core'
  const ammo = Math.min(45, 9 + n + (n % 10 === 5 ? 5 : 0))
  const bricks: Brick[] = [],
    pegs: Peg[] = []
  pattern
    .replace('!', '')
    .split('/')
    .forEach((row, j) =>
      [...row].forEach((key, i) => {
        if (key === '.') return
        const kind = legend[key] || 'jelly'
        const id = j * 7 + i
        const strength = kind === goal ? weight : key === 'A' ? 6 : key === 'I' ? 4 : Number(key) || 3
        const hp = Math.ceil(strength * (n <= 2 ? 1 : ammo / 5))
        bricks.push({
          id,
          x: 138 + i * 80,
          y: 278 + j * 80,
          hp,
          max: hp,
          kind,
          flip: key === '>',
          shield: kind === 'ice',
          plate: key === 'X' || key === 'D',
          color: ((i * 3 + j + chapter) % 7) % 4,
        })
      }),
    )
  for (const [id, code] of [...pins].entries()) {
    const kind = code === 'R' ? 'refresh' : code === 'Z' ? 'bolt' : 'star'
    pegs.push({ id, kind, x: 142 + (id % 5) * 118, y: id < 5 ? 794 : 914, active: code !== '.' })
  }
  for (const x of [204, 552]) pegs.push({ id: pegs.length, x, y: 681, kind: 'note', active: true })
  return {
    level: endless ? level : n,
    maxLevels: LIMIT,
    chapter,
    badge: badge(n),
    endless,
    goal,
    shots,
    locked,
    blocked: 0,
    refreshes: 0,
    bankHits: 0,
    bolts: 0,
    drop: 8 + 2 * n,
    status: 'playing',
    score,
    moves: 0,
    combo: 0,
    bestCombo: 0,
    elapsedSec: 0,
    firing: false,
    ammo,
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
