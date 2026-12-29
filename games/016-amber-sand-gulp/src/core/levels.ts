import { clamp, type Circle, type Point, point } from './types'

export const LEVELS = 20
// pocket x/y, pearl x/y, lower bend x, feed target, eggs, reflected
const maps = [
  [98, 233, 177, 359, 258, 10, 3, 0],
  [112, 216, 216, 340, 150, 14, 3, 1],
  [82, 252, 142, 382, 237, 17, 3, 1],
  [145, 221, 218, 352, 169, 19, 3, 0],
  [82, 240, 152, 352, 224, 15, 3, 0],
  [100, 224, 183, 375, 146, 18, 3, 1],
  [122, 228, 146, 343, 213, 20, 3, 0],
  [98, 249, 196, 366, 155, 24, 3, 1],
  [87, 219, 151, 368, 229, 31, 3, 0],
  [129, 244, 207, 361, 167, 34, 3, 1],
  [97, 236, 142, 331, 211, 38, 4, 1],
  [110, 222, 189, 362, 147, 40, 4, 0],
  [87, 242, 184, 365, 153, 21, 3, 1],
  [117, 224, 136, 333, 226, 26, 4, 0],
  [95, 229, 192, 370, 151, 37, 4, 0],
  [113, 249, 165, 361, 213, 39, 4, 1],
  [102, 228, 194, 374, 142, 24, 4, 0],
  [102, 232, 151, 362, 217, 42, 4, 1],
  [96, 247, 181, 355, 143, 44, 4, 1],
  [104, 232, 156, 340, 207, 46, 4, 0],
] as const

export function makeLevel(index: number) {
  const level = clamp(Math.floor(index) || 1, 1, LEVELS)
  const [sx, sy, px, py, bend, quota, eggs, flip] = maps[level - 1]
  const at = (x: number, y: number) => point(flip ? 400 - x : x, y)
  const circle = (x: number, y: number, r: number): Circle => ({ ...at(x, y), r })
  const middle = level >= 5
  const gate = level >= 7 && level !== 10 && level !== 14
  const rainbow = (level >= 9 && level <= 12) || (level >= 15 && level !== 17)
  const lava = level >= 13
  const stone = level >= 15
  const moving = level >= 17
  const mediumY = stone ? 281 : 305 + (level % 3) * 21
  const mediumX = level % 2 === 0 ? 308 : 321
  const rocks = [
    circle(
      bend > 190 && level < 11 && level !== 3 ? 83 : 58,
      bend > 190 && !lava ? 392 : 330,
      level < 5 ? 30 : 26,
    ),
    circle(middle ? 372 : 305, middle ? 222 : 271, middle ? 18 : 25),
    circle(bend > 190 ? 327 : 268, middle ? 501 : 444, 25),
  ]
  if (level >= 3) rocks.push(circle(bend > 190 ? 124 : 64, 485, 20))
  if (level >= 8) rocks.push(circle(242, level % 2 ? 322 : 291, 17))

  const sources = {
    amber: at(sx, sy),
    pearl: at(px, py),
    medium: at(mediumX, mediumY),
    egg: at(350 - (eggs - 1) * 24, 141),
    stone: at(mediumX, 372),
  }
  const pits: Circle[] = []
  if (middle) pits.push(circle(bend > 190 ? 58 : 337, 511, 31))
  if (lava)
    pits.push(
      circle(
        bend > 190 ? 81 : level === 13 ? 253 : 266,
        bend > 190 ? 414 : level === 13 ? 379 : 372,
        22,
      ),
    )
  const plug = stone ? circle(mediumX, 440, 29) : null
  const ring = rainbow ? circle(px, py + 46, 33) : null
  const paths: Record<'amber' | 'medium' | 'stone' | 'egg', Point[]> = {
    amber: [
      at(sx, sy + 2),
      at(sx + (px - sx) * 0.27, sy + (py - sy) * 0.41),
      at(px, py),
      at(px, py + 39),
      at(bend, 477),
      at(200, 554),
      at(200, 592),
    ],
    stone: [sources.stone, at(mediumX, 416)],
    medium: [
      sources.medium,
      at(mediumX, stone ? 411 : mediumY + 50),
      at(218, 499),
      at(200, 560),
      at(200, 592),
    ],
    egg: [
      at(350, 149),
      at(293, 176),
      at(215, 196),
      at(193, 268),
      at(px, py),
      at(px, py + 39),
      at(bend, 477),
      at(200, 554),
      at(200, 592),
    ],
  }
  return {
    level,
    quota,
    eggs,
    flip,
    middle,
    gate,
    ring,
    stone,
    moving,
    lava,
    rocks,
    paths,
    sources,
    pits,
    plug,
    maxSize: middle ? 3 : 2,
    mediumGoal: level >= 13 ? 4 : level >= 8 ? 3 : 2,
    limit: moving ? 44 - (level - 17) * 4 : 0,
    brush: level < 5 ? 36 : level < 13 ? 32 : 30,
  }
}
export type Level = ReturnType<typeof makeLevel>
export type Route = keyof Level['paths']
