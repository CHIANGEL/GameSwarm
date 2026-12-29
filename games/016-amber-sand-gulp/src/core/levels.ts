import { clamp, type Circle, type Point, point } from './types'

export const LEVELS = 50
export type Route = 'amber' | 'second' | 'medium' | 'stone' | 'egg'
export type Mill = Circle & { need: number; teal: boolean }

// Signed start x mirrors the whole coastline. Columns are start x/y,
// white pearl bank x/y, exit bend, small quota, teal quota, devices,
// stopwatch seconds. F = fork, W = wind, T = teal wind, R = rainbow,
// S = stone seal, D = deep-water trap, M = moving catcher.
const maps = [
  [98, 233, 177, 359, 258, 10, 0, '', 0],
  [-112, 216, 216, 340, 150, 14, 0, '', 0],
  [76, 226, 191, 360, 237, 22, 0, 'D', 0],
  [-115, 212, 222, 325, 150, 26, 0, 'D', 0],
  [82, 240, 155, 352, 223, 20, 0, '', 0],
  [-75, 218, 129, 342, 155, 23, 0, 'F', 0],
  [114, 230, 154, 344, 211, 22, 2, 'D', 0],
  [-95, 241, 202, 366, 154, 24, 3, 'D', 0],
  [68, 229, 149, 341, 170, 31, 4, 'FD', 0],
  [-74, 219, 150, 355, 169, 28, 3, 'F', 24],
  // Pinwheel Cape
  [91, 232, 148, 344, 222, 21, 2, 'W', 0],
  [-129, 224, 189, 365, 145, 24, 3, 'WD', 0],
  [68, 223, 117, 328, 170, 24, 3, 'FW', 0],
  [-76, 240, 123, 355, 148, 29, 4, 'FWD', 0],
  [114, 222, 174, 368, 199, 20, 2, 'W', 0],
  [-95, 245, 164, 355, 230, 25, 3, 'T', 0],
  [125, 212, 209, 340, 166, 24, 3, 'WT', 0],
  [-81, 229, 125, 343, 158, 27, 3, 'FT', 0],
  [88, 232, 163, 341, 233, 28, 5, 'WTD', 19],
  [-72, 226, 113, 360, 162, 27, 4, 'FWT', 23],
  // Prism Cove
  [115, 231, 175, 365, 217, 34, 3, 'R', 0],
  [-95, 229, 145, 331, 202, 39, 3, 'WR', 0],
  [78, 229, 112, 339, 158, 40, 3, 'FR', 0],
  [-107, 226, 194, 348, 149, 48, 5, 'RTD', 0],
  [85, 237, 175, 357, 206, 31, 2, 'R', 0],
  [-69, 223, 127, 355, 144, 40, 3, 'FRW', 0],
  [123, 224, 207, 356, 166, 44, 4, 'RWT', 0],
  [-94, 238, 142, 340, 217, 47, 4, 'RWD', 21],
  [72, 221, 113, 343, 175, 42, 4, 'FRWT', 20],
  [-82, 218, 128, 351, 152, 40, 3, 'FRW', 24],
  // Ember Cliffs
  [94, 232, 167, 342, 201, 23, 3, 'S', 0],
  [-111, 226, 185, 367, 144, 25, 4, 'SW', 0],
  [84, 242, 136, 360, 216, 42, 3, 'SR', 20],
  [-74, 223, 111, 335, 172, 28, 4, 'FSW', 19],
  [126, 229, 189, 359, 153, 32, 3, 'SR', 0],
  [-96, 232, 162, 366, 214, 44, 4, 'SRW', 17],
  [64, 223, 124, 347, 150, 26, 4, 'FS', 18],
  [-105, 240, 184, 342, 147, 45, 4, 'SRWD', 16],
  [72, 237, 118, 354, 171, 41, 5, 'FSRW', 17],
  [-78, 216, 128, 346, 153, 39, 4, 'FSRW', 19],
  // Moonrise Bay
  [-111, 222, 193, 353, 149, 25, 3, 'MW', 16],
  [78, 225, 126, 344, 169, 26, 3, 'MFT', 16],
  [-96, 242, 147, 354, 221, 43, 4, 'MRSW', 15],
  [69, 224, 111, 330, 164, 42, 4, 'MFRWT', 14],
  [-94, 218, 184, 367, 211, 32, 2, 'MR', 18],
  [112, 234, 190, 335, 148, 46, 4, 'MRST', 15],
  [-73, 219, 128, 355, 159, 28, 4, 'MFSW', 15],
  [90, 235, 150, 338, 224, 47, 4, 'MRSWD', 14],
  [-81, 223, 121, 342, 173, 42, 5, 'MFRSW', 13],
  [75, 234, 114, 350, 148, 40, 4, 'MFRSWT', 15],
] as const

export function makeLevel(index: number) {
  const level = clamp(Math.trunc(index) || 1, 1, LEVELS)
  const [start, sy, px, py, bend, quota, mediumGoal, devices, limit] = maps[level - 1]
  const has = (flag: string) => devices.includes(flag)
  const chapter = Math.ceil(level / 10),
    boss = level % 10 === 0,
    hard = level % 5 === 4,
    bonus = level % 10 === 5
  const flip = start < 0,
    sx = Math.abs(start),
    split = has('F'),
    middle = mediumGoal > 0
  const stone = has('S'),
    moving = has('M'),
    lava = chapter >= 4
  const eggs = boss || hard || (chapter >= 4 && !bonus) ? 4 : 3
  const at = (x: number, y: number) => point(flip ? 400 - x : x, y)
  const circle = (x: number, y: number, r: number): Circle => ({ ...at(x, y), r })
  const mx = split ? 200 : level % 2 === 0 ? 308 : 321
  const my = split ? 253 : stone ? 275 : 299 + (level % 3) * 18
  const rx = 400 - sx + ((level % 3) - 1) * 9,
    ry = 448 - sy
  const wx = 400 - px + ((level % 3) - 1) * 7,
    wy = 686 - py
  const tealX = split
    ? level === 18 || level === 42
      ? 238
      : 200
    : stone
      ? 250
      : level === 16
        ? 345
        : mx
  const outlet =
    has('W') && !has('R')
      ? px + (split ? (stone ? 23 : -20) : bend > px ? 45 : -33)
      : split
        ? bend
        : Math.round((px + bend) * 0.5)
  const exitY = has('R') ? Math.max(474, py + 118) : split ? 432 : Math.max(430, py + 71)
  const rightExit = has('W') ? wx + (level === 14 ? 10 : 19) : 400 - bend + ((level % 3) - 1) * 12
  const stoneX = split ? 44 : mx,
    stoneY = split ? 376 : 367
  const sources = {
    amber: at(sx, sy),
    second: at(rx, ry),
    pearl: at(px, py),
    white: at(wx, wy),
    medium: at(mx, my),
    egg: at(350 - (eggs - 1) * 24, 141),
    stone: at(stoneX, stoneY),
  }
  const plug = stone ? circle(split ? 82 : stoneX, stoneY + (split ? 85 : 70), 27) : null
  const mills: Mill[] = []
  if (has('W')) {
    mills.push({
      ...circle(has('R') ? bend : outlet, exitY, 26),
      need: hard ? 8 : boss ? 7 : 4,
      teal: false,
    })
    if (split) mills.push({ ...circle(rightExit, 430, 26), need: hard ? 7 : 4, teal: false })
  }
  if (has('T'))
    mills.push({
      ...circle(tealX, split ? (tealX === 238 ? 413 : 358) : stone ? 465 : my + 81, 22),
      need: hard ? 3 : 2,
      teal: true,
    })
  const ringDx =
    level === 23 || level === 26 || level === 30 || level === 22 || level === 33 || level === 39
      ? 42
      : 24
  const ring = has('R') ? circle(px + (bend > px ? ringDx : -ringDx), py + 58, 29) : null
  const pits: Circle[] = []
  if (has('D'))
    pits.push(
      split
        ? circle(352, 402, 22)
        : circle(
            bend > 190 ? 78 : level === 4 ? 284 : level === 8 ? 55 : 254,
            level === 4 ? 416 : level === 8 ? 425 : 370,
            22,
          ),
    )
  if (!split && level >= 6) pits.push(circle(bend > 190 ? 54 : 340, 509, 28))
  if (split && level >= 11) pits.push(circle(362, 468, 25))
  if (split && !stone && chapter > 2) pits.push(circle(47, 455, 24))
  const rocks: Circle[] = []
  const blockers: Circle[] = [
    ...mills,
    ...pits,
    circle(sx, sy, split ? 44 : 60),
    circle(px, py, split ? 39 : 47),
  ]
  if (middle) blockers.push(circle(mx, my, 51))
  if (split) blockers.push(circle(rx, ry, 44), circle(wx, wy, 39))
  if (plug) blockers.push(plug, circle(stoneX, stoneY, 24))
  if (ring) blockers.push(ring)
  const add = (x: number, y: number, r: number) => {
    const p = circle(x, y, r)
    if ([...blockers, ...rocks].every((q) => Math.hypot(q.x - p.x, q.y - p.y) > r + q.r + 5))
      rocks.push(p)
  }
  if (split) {
    if (!stone) add(43, 318, 19)
    add(357, 337, 20)
    add(80, 500, 21)
    add(315, 514, 20)
    if (!middle) add(191, 411, 17)
  } else {
    add(middle ? 372 : 305, middle ? 222 : 271, middle ? 18 : 25)
    add(bend > 190 ? 76 : 58, has('D') ? 327 : 390, level < 5 ? 30 : 24)
    add(bend > 190 ? 327 : 268, middle ? 501 : 444, 25)
    if (level >= 3) add(bend > 190 ? 112 : 65, 490, 19)
    if (level >= 8) add(243, 305, 16)
  }
  const lower = [at(200, 554), at(200, 592)]
  const left = [
    at(px, py),
    at(px + (has('R') ? (bend > px ? ringDx * 0.62 : -ringDx * 0.62) : 0), py + 39),
    at(has('R') ? bend : outlet, exitY),
    at(bend, 477),
    ...lower,
  ]
  const paths: Record<Route, Point[]> = {
    amber: [at(sx, sy + 2), at(sx + (px - sx) * 0.27, sy + (py - sy) * 0.41), ...left],
    second: [
      sources.second,
      at(rx + (wx - rx) * 0.28, ry + (wy - ry) * 0.46),
      at(wx, wy),
      at(wx, wy + 35),
      at(rightExit, 430),
      at(400 - bend, 476),
      ...lower,
    ],
    stone: [sources.stone, at(split ? 81 : stoneX, stoneY + (split ? 76 : 47))],
    medium: split
      ? [sources.medium, at(tealX, tealX === 238 ? 413 : 358), at(200, 474), ...lower]
      : [sources.medium, at(stone ? mx : tealX, stone ? 408 : my + 76), at(222, 493), ...lower],
    egg: [
      at(350, 149),
      at(293, split ? 185 : 176),
      at(215, 196),
      at(193, 268),
      ...(split ? [at(200, 370), at(200, 479), ...lower] : left),
    ],
  }
  return {
    level,
    chapter,
    boss,
    hard,
    bonus,
    quota,
    eggs,
    flip,
    middle,
    split,
    gate: mills.length > 0 || stone,
    mills,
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
    mediumGoal,
    limit,
    amplitude: moving ? (hard ? 52 : boss ? 49 : 43) : 0,
    speed: 1.5 + (level % 4) * 0.23,
    brush: level <= 2 || bonus ? 36 : hard ? 29 : level > 30 ? 30 : 32,
  }
}
export type Level = ReturnType<typeof makeLevel>
