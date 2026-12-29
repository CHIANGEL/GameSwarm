import { ice, season } from './fieldSeason'
import { type Ctx, paint, tau } from './fieldPaint'

// Uniform distance along the switchback, including the portions behind the HUD.
// Each sample holds the road half width and the unit normal for painting the verges.
function roadSamples() {
  const points: {
    x: number
    y: number
    w: number
    nx: number
    ny: number
    d: number
    innerX?: number
    innerY?: number
  }[] = [{ x: 510, y: 0, w: 50, nx: 0, ny: 0, d: 0 }]
  function curve(ax: number, ay: number, bx: number, by: number, x: number, y: number, w: number) {
    const start = points[points.length - 1]
    for (let i = 1; i <= 100; i++) {
      const u = i / 100,
        v = 1 - u
      const cubic = (a: number, b: number, k: number, h: number) =>
        v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * k + u * u * u * h
      const px = cubic(start.x, ax, bx, x),
        py = cubic(start.y, ay, by, y)
      const last = points[points.length - 1]
      const dx = px - last.x,
        dy = py - last.y,
        len = Math.hypot(dx, dy)
      points.push({ x: px, y: py, w: start.w + (w - start.w) * u, nx: -dy / len, ny: dx / len, d: last.d + len })
    }
  }
  curve(459, 55, 332, 65, 332, 128, 53)
  curve(332, 211, 648, 201, 655, 354, 65)
  curve(665, 484, 348, 497, 323, 640, 98)
  points[0].nx = points[1].nx
  points[0].ny = points[1].ny
  // A full normal offset would fold over at the hairpin. Ease its inner
  // edge through the tangent points, leaving the travel line untouched.
  for (let i = 44; i <= 146; i++) {
    const q = points[i],
      u = (i - 44) / 102,
      v = 1 - u
    const a = points[44],
      b = points[146]
    const x = (a.x - a.w * a.nx) * v * v + 2 * 334 * u * v + (b.x - b.w * b.nx) * u * u
    const y = (a.y - a.w * a.ny) * v * v + 2 * 125 * u * v + (b.y - b.w * b.ny) * u * u
    q.innerX = x
    q.innerY = y
  }
  return points
}
const road = roadSamples()
export function trail(p: number) {
  let a = 0,
    b = road.length - 1
  const d = Math.min(1, Math.max(0, p)) * road[b].d
  while (b - a > 1) {
    const k = (a + b) >> 1
    if (road[k].d < d) a = k
    else b = k
  }
  const u = road[a],
    v = road[b],
    k = (d - u.d) / (v.d - u.d)
  return { x: u.x + (v.x - u.x) * k, y: u.y + (v.y - u.y) * k }
}

const palettes = [
  ['#4c973f', '#a5c951', '#c7df58', '#d1e768', '#87bf49', '#367e41', '#f9dc99', '#d39b57', '#598d2b'],
  ['#124e49', '#318373', '#64b678', '#83ca69', '#379265', '#125040', '#f7d591', '#bc8151', '#397637'],
  ['#8b2e53', '#d75237', '#f79736', '#ffb44c', '#ce5230', '#7f2940', '#ffe0a3', '#c47c55', '#bc5f32'],
  ['#356cba', '#77c9ed', '#99edfb', '#a4f3ff', '#6ec4ed', '#476dc0', '#f6feff', '#85a4d7', '#7bade5'],
  ['#112454', '#274e75', '#37768b', '#478589', '#224c73', '#202450', '#afc3e0', '#676b90', '#294768'],
]
const pineColors = [
  ['#1d472c', '#215739', '#398048', '#70aa41', '#add34c'],
  ['#153e38', '#12513e', '#1e7457', '#51a765', '#a3d777'],
  ['#5c293c', '#8d3641', '#be5534', '#ea8028', '#ffc539'],
  ['#2c4b88', '#2e6caa', '#4098b1', '#6bcdd8', '#b7f6ff'],
  ['#111b3e', '#1c2952', '#1e416a', '#267187', '#68b2bf'],
]
export function woodland(c: Ctx, theme: number) {
  const { oval, path, line, grad, glow, shadow, apply } = paint(c)
  const colors = palettes[theme],
    pine = pineColors[theme]
  let state = 912324
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const frost = theme === 3, night = theme === 4
  const sun = night || frost ? '#9aebff' : '#ffff93'
  c.fillStyle = grad(0, 0, 0, 640, ...colors.slice(0, 6))
  c.fillRect(0, 0, 756, 640)
  oval(350, 338, 540, 520, glow(365, 346, 430, sun + '56', sun + '18', pine[1] + '42'))
  for (let i = 0; i < 380; i++) {
    const x = rand() * 756,
      y = rand() * 640,
      r = 4 + rand() * 42
    oval(
      x,
      y,
      r,
      r * (0.17 + rand() * 0.36),
      rand() < 0.48 ? sun + '10' : pine[1] + '09',
      undefined,
      0,
      rand() * 0.7 - 0.5,
    )
  }
  function grass(x: number, y: number, s: number, strong = false) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    c.rotate(rand() * 0.64 - 0.32)
    if (strong) {
      path(
        'M-12 0Q-13 -6 -17 -11Q-9 -10 -6 -5Q-5 -13 -1 -18Q1 -14 1 -5Q10 -13 14 -11Q9 -6 8 -2',
        grad(0, -17, 0, 1, colors[2], colors[4]),
        pine[1] + 'a3',
        1.4,
      )
      line('M-14 -10L-7 -4M-4 -6L-2 -15', sun + 'aa', 1.3)
    } else {
      const hue = rand() < 0.47 ? pine[1] + '4a' : sun + '67'
      for (let j = -1; j < 2; j++) oval(j * 6, rand() * 5, 1.9, 3 + rand() * 4, hue, undefined, 0, j * 0.53)
    }
    c.restore()
  }
  if (frost) ice(c)
  else for (let i = 0; i < 270; i++) grass(rand() * 756, rand() * 640, 0.3 + rand() * 0.63)
  // Broken bands of warm dirt, following the same normals as the road border.
  function strip(
    left: number,
    right: number,
    fill: string,
    stroke = '',
    width = 0,
    start = 0,
    end = 300,
    wave = 0,
  ) {
    const p = new Path2D()
    function edge(i: number, side: number) {
      const r = road[i],
        offset = side * r.w + wave * Math.sin(((i - start) * Math.PI) / (end - start))
      const ext = i === 0 ? -85 : i === 300 ? 110 : 0
      if (side < 0 && r.innerX !== undefined && r.innerY !== undefined) {
        p.lineTo(r.x + ((r.x - r.innerX) * offset) / r.w, r.y + ((r.y - r.innerY) * offset) / r.w)
      } else p.lineTo(r.x + offset * r.nx + ext * r.ny, r.y + offset * r.ny - ext * r.nx)
    }
    for (let i = start; i <= end; i++) edge(i, left)
    for (let i = end; i >= start; i--) edge(i, right)
    p.closePath()
    apply(p, fill, stroke, width)
  }
  strip(-1, 1, colors[7], pine[0] + '3d', 12)
  strip(-1, 1, colors[7], night ? '#263257' : frost ? '#467dae' : '#88643d', 2)
  if (frost) {
    strip(-1, -0.92, '#d7eeff')
    strip(0.92, 1, '#d7eeff')
  }
  strip(-0.97, 0.94, colors[6] + '88')
  strip(-0.83, 0.96, colors[6] + 'a8')
  strip(-0.71, 0.68, colors[6] + '98')
  for (let j = 0; j < 70; j++) {
    const start = 1 + Math.floor(rand() * 270),
      end = start + 4 + Math.floor(rand() * 24)
    const edge = (rand() - 0.5) * 1.72
    strip(
      edge,
      edge + 0.03 + rand() * 0.09,
      rand() < 0.57 ? colors[7] + '28' : '#ffffd921',
      '',
      0,
      start,
      end,
      (rand() - 0.5) * 7,
    )
  }
  for (let i = 0; i < 310; i++) {
    const q = road[Math.floor(rand() * 300)],
      offset = (rand() - 0.5) * q.w * 1.9
    oval(
      q.x + q.nx * offset,
      q.y + q.ny * offset,
      rand() * 5 + 0.6,
      rand() * 2 + 0.5,
      rand() < 0.7 ? colors[7] + '5e' : '#fffce35e',
      undefined,
      0,
      rand() * 0.8 - 0.5,
    )
  }
  for (const [i, k] of [
    [44, -1],
    [78, 1],
    [118, 1],
    [128, -1],
    [143, 1],
    [168, -1],
    [191, -1],
    [215, 1],
    [242, -1],
    [261, -1],
    [274, 1],
  ]) {
    const q = road[i]
    grass(q.x + q.nx * k * q.w, q.y + q.ny * k * q.w + 4, 0.6 + rand() * 0.33, true)
  }
  for (const [x, y, s] of [
    [266, 216, 1],
    [516, 106, 0.8],
    [470, 407, 0.65],
    [165, 557, 1],
    [150, 474, 0.93],
    [46, 277, 0.75],
    [585, 305, 0.56],
    [456, 574, 1],
    [75, 85, 1],
  ])
    grass(x, y, s, true)

  function rock(x: number, y: number, s: number, flat = false) {
    c.save()
    c.translate(x, y)
    c.scale(s, s * (flat ? 0.55 : 1))
    shadow(1, -2, 34, 10)
    path(
      'M-32 -5L-23 -27L-11 -38Q-8 -42 -3 -41L20 -34Q24 -32 27 -25L34 -6L23 1L-14 2Z',
      grad(-22, -33, 10, 1, '#d9cca1', '#a39072', '#74665a'),
      '#574f45',
      1.9,
    )
    path('M-31 -5L-22 -26L-10 -16L-16 1Z', '#a4947b')
    path('M-21 -27L-11 -37Q-6 -42 0 -39L20 -33L25 -23L6 -16L-10 -17Z', grad(-5, -39, 1, -18, '#efe0b9', '#bcae90'))
    path('M34 -6L25 -23L18 -18L19 1Z', '#d8c4a363')
    line('M-20 -27L-10 -18L5 -16L23 -23M-8 -38L-12 -34', '#ffefc5aa', 2)
    if (frost) path(
      'M-30 -20Q-17 -51 7 -43L19 -39Q30 -36 32 -19Q27 -12 20 -16Q17 -4 4 -12Q-2 -6 -14 -15Q-33 -12 -30 -20',
      grad(0, -41, 2, -10, '#fff', '#dafaff', '#a9c8fd'), '#6398c9', 1.8,
    )
    if (!flat) {
      grass(-8, 7, 0.84, true)
      grass(24, 4, 0.6)
    }
    c.restore()
  }
  for (const [x, y, s] of [
    [101, 489, 1],
    [607, 159, 0.92],
    [646, 580, 1.08],
  ])
    rock(x, y, s)
  for (const [x, y, s] of [
    [224, 165, 0.37],
    [544, 123, 0.36],
    [564, 154, 0.23],
    [607, 173, 0.2],
    [647, 176, 0.41],
    [580, 578, 0.37],
    [199, 580, 0.32],
    [539, 606, 0.44],
    [323, 108, 0.3],
    [304, 592, 0.46],
    [321, 605, 0.23],
    [574, 493, 0.17],
  ])
    rock(x, y, s, true)
  function fir(x: number, y: number, s: number) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    oval(0, -6, 53, 16, pine[0] + '59')
    path(
      'M-10 -50Q-9 -13 -21 -3L-8 -5L-1 2L6 -6L20 -4Q10 -14 12 -49Z',
      grad(-16, 0, 16, 0, '#56382e', '#b27a49', '#69422c', '#945932'),
      '#4b3427',
      2,
    )
    line('M-6 -10L-3 -39M6 -25Q4 -12 10 -10', '#4a2d29a6', 1.7)
    const skirt =
      'M-4 -79Q0 -88 5 -79C20 -43 23 -34 45 -13Q55 0 29 -6Q26 7 9 1Q-2 16 -16 1Q-33 7 -35 -4Q-61 2 -47 -12Q-19 -40 -4 -79Z'
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate(0, -34 - 32 * j)
      const k = 1 - j * 0.19
      c.scale(k, 0.93)
      path(skirt, grad(-10, -70, 11, 5, pine[j + 2], pine[j + 1], pine[Math.max(j, 1)]), pine[0], 2.3)
      path(
        'M-46 -10Q-34 -5 -30 -16Q-23 3 -12 -11Q0 5 10 -13Q22 0 29 -13Q35 -9 42 -12Q48 -3 28 -7Q24 4 9 -1Q-1 12 -15 -1Q-31 4 -33 -7Q-49 -3 -46 -10',
        pine[0] + '68',
      )
      path('M-38 -17Q-10 -50 -3 -76Q-2 -37 -16 -23Q-21 -18 -21 -30Q-34 -11 -38 -17', sun + '32')
      oval(-8, -18, 4, 8, sun + '26', undefined, 0, 0.46)
      path(
        'M-4 -50Q-4 -40 -10 -37Q-12 -42 -4 -50M6 -31Q13 -27 11 -20Q5 -23 6 -31M18 -23Q26 -22 25 -14Q19 -15 18 -23M-30 -16Q-26 -24 -22 -22Q-25 -13 -30 -16',
        sun + '24',
      )
      line('M-43 -14Q-17 -43 -6 -70', pine[4] + '92', 2.5)
      if (frost) {
        path(
          'M-39 -24Q-14 -55 -8 -74Q0 -99 9 -74Q20 -46 40 -23Q47 -8 28 -15Q25 -2 10 -12Q-1 1 -12 -12Q-25 -6 -27 -17Q-46 -9 -39 -24Z',
          grad(0, -66, 0, -7, '#ffffff', '#e5ffff', '#a6c8fe'), '#497eb9', 2,
        )
        line('M-31 -25Q-10 -57 -5 -71M-12 -24Q-5 -30 -4 -39', '#fff', 3)
      }
      c.restore()
    }
    c.restore()
  }
  function shrub(x: number, y: number, s: number, tree = false) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    oval(3, 1, 48, 11, pine[0] + '60')
    if (frost) {
      path(
        'M-56 -8Q-58 -26 -35 -27Q-17 -54 9 -43Q29 -43 34 -28Q60 -27 55 -8Q48 8 27 6Q-5 23 -30 9Q-55 10 -56 -8Z',
        grad(0, -40, 0, 15, '#fff', '#d8faff', '#91b4f0'), '#538ace', 2,
      )
      line('M-47 -16Q-28 -26 -16 -15M-21 -30Q-10 -40 5 -38M20 -12Q29 -22 43 -16', '#fff', 3.5)
      c.restore()
      return
    }
    if (tree) {
      path('M-16 0Q-3 -23 -17 -49L-7 -42L0 -34L15 -50Q3 -20 14 0L4 -2L-2 3L-7 -3Z', '#95643c', '#503b26', 2)
      c.translate(0, -42)
    }
    path(
      'M-41 -14Q-58 -23 -45 -38Q-49 -55 -31 -55Q-24 -73 -11 -67Q1 -83 14 -69Q33 -72 35 -53Q53 -55 48 -35Q60 -19 41 -13Q34 2 19 -4Q9 5 -5 -4Q-21 3 -26 -7Q-40 0 -41 -14Z',
      grad(-8, -70, 8, -6, pine[4], pine[2], pine[1]),
      pine[0],
      2,
    )
    for (let i = 0; i < 68; i++) {
      const u = rand() * tau,
        r = Math.sqrt(rand())
      const a = Math.cos(u) * r * 44,
        b = Math.sin(u) * r * 30 - 39
      oval(a, b, rand() * 5 + 3, rand() * 6 + 3, (b + a * 0.32 < -42 ? pine[4] : pine[3]) + '66', undefined, 0, u)
    }
    for (let i = 0; i < 8; i++) oval(-31 + rand() * 55, -34 - rand() * 24, 2.5, 4, sun + '47', undefined, 0, -0.6)
    c.restore()
  }
  const tree = theme === 2 || theme === 0 ? (x: number, y: number, s: number) => shrub(x, y, s, true) : fir
  tree(169, 104, 0.82)
  tree(99, 157, 1.12)
  fir(0, 126, 1.2)
  tree(24, 221, 1.12)
  if (frost) fir(589, 94, 0.87)
  else shrub(589, 94, 0.96, true)
  tree(666, 136, 1.11)
  tree(730, 206, 1.17)
  shrub(-6, 282, 0.94)
  shrub(38, 286, 0.65)
  fir(24, 665, 1.32)
  fir(110, 681, 0.96)
  fir(748, 611, 1.15)
  shrub(737, 667, 1.42)
  shrub(671, 667, 1.03)
  shrub(609, 652, 0.79)
  if (theme === 1) {
    fir(202, 140, 0.77)
    fir(616, 105, 0.9)
    fir(718, 255, 0.78)
    fir(163, 646, 0.68)
  }
  function cap(x: number, y: number, s: number) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    if (night) oval(0, -18, 44, 44, glow(0, -18, 44, '#52f9ffe0', '#297eff00'))
    shadow(1, -1, 12, 4)
    path('M-4 -14Q-11 0 -3 0Q12 2 5 -14Z', grad(-4, -11, 2, 0, '#8a4326', '#ffefb4', '#ecc68d'), '#6b391f')
    path(
      'M-13 -15Q-5 -35 6 -26Q11 -23 14 -16C19 -7 -18 -6 -13 -15Z',
      night ? grad(0, -27, 2, -9, '#e4ffff', '#37ffff', '#5161ec') : grad(0, -27, 2, -9, '#ffbe4d', '#f07629', '#ad3924'),
      '#692e1c',
      1.8,
    )
    for (const [u, v, r] of [
      [-5, -20, 2.8],
      [5, -18, 2.1],
      [0, -24, 1.8],
    ])
      oval(u, v, r, r * 0.82, '#fff6c5')
    line('M-10 -17Q-7 -24 -3 -25', '#fff3b161', 2)
    c.restore()
  }
  season(c, theme)
  if (frost) return
  if (theme !== 2) cap(160, 143, 1)
  cap(723, 263, 1)
  cap(145, 501, 1)
  if (theme === 1 || night) {
    cap(213, 182, 0.82)
    cap(624, 201, 1.14)
    cap(638, 205, 0.58)
    cap(565, 587, 0.95)
    cap(171, 520, 0.76)
  }
  for (const [x, y, s] of [
    [48, 432, 1],
    [257, 107, 0.55],
    [230, 126, 0.85],
    [668, 201, 0.67],
    [688, 230, 0.77],
    [644, 506, 0.78],
    [588, 544, 0.53],
    [479, 133, 0.5],
    [29, 261, 0.83],
    [674, 620, 0.9],
    [736, 605, 0.95],
  ]) {
    if (theme === 2) {
      c.save()
      c.translate(x, y)
      c.rotate(x)
      c.scale(s, s)
      path('M0 6L-13 2L-9 0L-14 -7L-4 -3L0 -14L4 -4L13 -8L10 -1L14 0L0 6Z', '#fb5722', '#a14821', 1.3)
      line('M0 10V-6M-7 -2L0 3L7 -2', '#ffd454', 1.7)
      c.restore()
      continue
    }
    oval(x, y + 4, 8 * s, 3 * s, pine[0] + '48')
    for (let k = 0; k < 5; k++)
      oval(
        x + 6 * s * Math.cos((k * tau) / 5),
        y + 4 * s * Math.sin((k * tau) / 5),
        4 * s,
        3 * s,
        y > 590 || x < 30 ? '#ffb139' : '#fff9bf',
      )
    oval(x, y, 3.2 * s, 2.3 * s, '#ffae1a')
  }
}
