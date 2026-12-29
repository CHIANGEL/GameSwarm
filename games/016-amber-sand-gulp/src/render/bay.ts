import { coast, heavens, windmill } from './landmarks'

type Context = CanvasRenderingContext2D
type Paint = string | CanvasGradient

const horizon = 392
const weather = [
  undefined,
  undefined,
  {
    sky: ['#09b5ce', '#49e4e0', '#b0fadb', '#fcffd3'],
    mist: ['#32b5b0', '#7cdcc2', '#c2f4cd'],
    sea: ['#91f8d6', '#31dac2', '#08b8bc', '#15c8b7', '#60edbc', '#eeffc5'],
    tint: '#ccffdc38',
  },
  {
    sky: ['#9771fe', '#f89feb', '#ffbfef', '#fff4d0'],
    mist: ['#af76d5', '#eaa9de', '#ffd6df'],
    sea: ['#ffebcd', '#ffb8ce', '#ed84c6', '#cb8cec', '#8edcee', '#fff2df'],
    tint: '#ffacdf5e',
  },
  {
    sky: ['#ba57af', '#fc686f', '#ff9953', '#ffe78d'],
    mist: ['#a35282', '#db6380', '#ff9579'],
    sea: ['#ffdf92', '#ff976e', '#e46476', '#a560ab', '#7b99cb', '#f9c693'],
    tint: '#ff706ca1',
  },
  {
    sky: ['#2d288e', '#414fd8', '#808cfe', '#ffbbfc'],
    mist: ['#5442af', '#8269d6', '#c698ed'],
    sea: ['#d3bcff', '#907cfc', '#4b50c8', '#2a83de', '#40cedc', '#a1fff2'],
    tint: '#9575f7bc',
  },
]
type Weather = typeof weather[number]

function shade(gradient: CanvasGradient, ...colors: string[]): CanvasGradient {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

function vertical(ctx: Context, top: number, bottom: number, ...colors: string[]): CanvasGradient {
  return shade(ctx.createLinearGradient(0, top, 0, bottom), ...colors)
}

function shape(ctx: Context, path: string, paint: Paint): void {
  ctx.fillStyle = paint
  ctx.fill(new Path2D(path))
}

function oval(ctx: Context, x: number, y: number, rx: number, ry: number, paint: Paint): void {
  const path = new Path2D()
  path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = paint
  ctx.fill(path)
}

// The outline connects the lobes. Soft, overlapping pools of light give them
// volume without drawing hard seams between adjacent puffs.
function cloud(ctx: Context, x: number, y: number, sx: number, sy: number, alpha = 1, tint?: string): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sx, sy)
  ctx.globalAlpha *= alpha
  const bank = sy < 0.8 || sx > 1.5
  const body = new Path2D(
    bank
      ? 'M-91 -8 Q-89 -14 -73 -13 Q-69 -27 -58 -26 C-56 -45 -33 -52 -20 -39 ' +
        'C-12 -38 -8 -31 -7 -27 Q0 -33 8 -31 C19 -55 44 -43 44 -21 ' +
        'Q57 -23 61 -14 Q69 -14 73 -10 Q76 -3 47 -4 Q29 3 -6 -3 Q-91 -1 -91 -8Z'
      : 'M-94 -5 Q-93 -10 -85 -10 C-83 -19 -75 -22 -67 -20 ' +
        'C-65 -29 -57 -31 -51 -28 C-48 -42 -36 -45 -25 -40 ' +
        'C-18 -68 26 -63 27 -30 C36 -36 53 -31 52 -17 ' +
        'Q64 -20 68 -12 Q78 -11 76 -7 Q73 -2 32 -3 Q9 3 -15 -2 ' +
        'Q-31 1 -52 -3 Q-89 -1 -94 -5Z',
  )
  ctx.clip(body)
  ctx.fillStyle = vertical(ctx, -58, 2, '#fffef8', '#e4f2fb', '#b3d6eb', '#c6e3f2')
  ctx.fillRect(-96, -64, 176, 68)
  const puff = (cx: number, cy: number, r: number) => {
    const light = ctx.createRadialGradient(cx - Math.sign(sx) * r * 0.38, cy - r * 0.5, 0, cx, cy, r)
    oval(ctx, cx, cy, r, r, shade(light, '#fffef8', '#f2fafff5', '#e6f3fdbb', '#d0e9fa00'))
  }
  puff(-68, -11, 12)
  puff(-51, -17, 15)
  puff(-34, -24, 23)
  if (bank) {
    puff(24, -24, 23)
    puff(2, -16, 17)
    puff(45, -12, 15)
  } else {
    puff(0, -29, 33)
    puff(40, -17, 17)
    puff(58, -9, 11)
    puff(-21, -13, 19)
    puff(-8, -11, 15)
    puff(24, -11, 13)
  }
  ctx.fillStyle = vertical(ctx, -23, 0, '#b8daf100', '#bdddefe0')
  ctx.fillRect(-96, -23, 176, 26)
  if (tint) {
    ctx.fillStyle = vertical(ctx, -58, 0, '#fff8d800', tint, tint)
    ctx.fillRect(-96, -64, 176, 68)
  }
  ctx.restore()
}

function sky(ctx: Context, left: number, right: number): void {
  const blue = ctx.createLinearGradient(0, 0, 0, horizon)
  blue.addColorStop(0, '#168bfa')
  blue.addColorStop(0.15, '#2298fb')
  blue.addColorStop(0.42, '#74cbff')
  blue.addColorStop(0.75, '#afeaff')
  blue.addColorStop(1, '#e2fbfc')
  ctx.fillStyle = blue
  ctx.fillRect(left, 0, right - left, horizon + 1)
  const sun = ctx.createRadialGradient(-420, 4, 0, -420, 4, 500)
  ctx.fillStyle = shade(sun, '#fffcce62', '#c7faff2f', '#dcfaff00')
  ctx.fillRect(left, 0, right - left, horizon)

  cloud(ctx, 42, 140, 1, 1)
  cloud(ctx, 380, 162, -1, 1.02)
  cloud(ctx, -356, 208, 1.92, 2.18, 0.86)
  cloud(ctx, 791, 128, -1.42, 1.36, 0.82)
  cloud(ctx, 589, 198, 0.78, 0.64, 0.76)
  cloud(ctx, -108, 82, 0.55, 0.44, 0.54)
  cloud(ctx, -185, 314, -2.64, 1.35, 0.58)
  cloud(ctx, 708, 309, 3.2, 1.52, 0.61)
  cloud(ctx, 421, 344, -2.8, 0.88, 0.62)
}

function headlands(ctx: Context, air?: Weather): void {
  const haze = vertical(ctx, 273, 394, ...(air?.mist ?? ['#71c7e9', '#8bdaee', '#b6edee']))
  shape(
    ctx,
    'M-1500 393V260 Q-443 372 -318 346 C-300 347 -293 321 -265 323 ' +
      'C-237 325 -226 272 -191 278 C-158 282 -164 328 -129 332 ' +
      'C-95 336 -116 368 -69 371 Q-31 372 -2 393Z',
    haze,
  )
  shape(
    ctx,
    'M-211 392 C-150 375 -161 345 -124 345 C-107 345 -99 361 -85 359 ' +
      'C-49 352 -70 323 -20 332 Q3 335 54 393Z',
    vertical(ctx, 323, 396, ...(air?.mist ?? ['#66c4e9', '#94dfed'])),
  )
  shape(
    ctx,
    'M316 393 C375 357 407 375 442 350 C484 325 482 292 513 299 ' +
      'C545 305 527 361 565 357 C613 351 581 276 637 275 ' +
      'C684 268 675 345 748 342 Q816 337 1900 251V393Z',
    haze,
  )
  shape(
    ctx,
    'M444 393 Q488 389 511 364 C548 318 575 354 590 344 ' + 'Q635 310 670 353 Q691 374 775 392Z',
    vertical(ctx, 326, 396, ...(air?.mist ?? ['#5ec3e7', '#98e2eb'])),
  )
  const light = vertical(ctx, 289, 390, '#e6fff95c', '#c4ffff00')
  shape(
    ctx,
    'M-266 325 C-225 317 -229 272 -187 279 C-214 282 -192 344 -296 354Z ' +
      'M-108 362 C-60 365 -66 324 -20 332 Q-44 337 -46 369Z ' +
      'M445 350 C492 317 478 300 514 299 C494 300 518 352 445 365Z ' +
      'M567 360 C615 342 580 273 644 275 Q616 281 614 325Z',
    light,
  )
}

function lagoon(ctx: Context, left: number, right: number, air?: Weather): void {
  const water = ctx.createLinearGradient(0, horizon, 0, 720)
  const sea = air?.sea ?? ['#76d7f4', '#35bdf1', '#13b6e8', '#1cd6dc', '#74efe0', '#cef8d9']
  const stops = [0, 0.07, 0.29, 0.54, 0.79, 1]
  sea.forEach((color, i) => water.addColorStop(stops[i], color))
  ctx.fillStyle = water
  ctx.fillRect(left, horizon, right - left, 720 - horizon)
  ctx.fillStyle = '#f4ffff95'
  ctx.fillRect(left, horizon, right - left, 1)
  shape(
    ctx,
    'M-800 558 C-506 508 -411 522 -360 540 S-118 551 -51 601 ' +
      'Q-171 571 -298 585 Q-424 594 -800 558Z ' +
      'M486 602 Q549 568 728 574 C857 581 828 519 1222 540 Q913 593 775 593 T486 602Z',
    vertical(ctx, 522, 625, '#5ef7e200', '#92fff234', '#b5ffe600'),
  )

  // Flatten the island reflections into broken bands, then scatter glints in
  // world space, so changing the viewport never reshuffles the water.
  const reflections = air ? [] : [
    [-408, 439, 299],
    [824, 427, 267],
  ]
  for (const [x, y, width] of reflections) {
    oval(ctx, x, y + 8, width, 23, vertical(ctx, y, y + 32, '#078eac63', '#09aeba00'))
    oval(
      ctx,
      x,
      y + 1,
      width * 0.87,
      12,
      vertical(ctx, y - 10, y + 14, '#04bfae', '#5dffe5', '#36ead97a'),
    )
    oval(ctx, x, y + 6, width * 0.76, 6, '#0ea6b358')
    oval(ctx, x, y + 18, width * 0.59, 2.5, '#3defd686')
  }
  let seed = 471
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 540; i++) {
    const distance = rand()
    const x = 200 + (rand() - 0.5) * 1840
    const y = horizon + 305 * distance * distance
    const width = (4 + rand() * 29) * (0.35 + distance)
    const height = 0.38 + distance * distance * rand() * 1.8
    const ink = rand()
    if (x + width < left || x - width > right) continue
    oval(ctx, x, y, width, height, ink < 0.18 ? '#f2ffff89' : ink < 0.65 ? '#bfffff46' : '#048cc92b')
  }
  for (const [x, y, size] of [
    [-343, 507, 1],
    [-321, 515, 0.5],
    [-180, 557, 0.7],
    [-89, 451, 0.48],
    [568, 490, 0.8],
    [728, 573, 0.88],
    [742, 566, 0.43],
    [795, 460, 0.5],
  ]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size * 0.78, size * 0.78)
    ctx.globalAlpha *= 0.9
    const gleam = shade(
      ctx.createRadialGradient(0, 0, 0, 0, 0, 23),
      '#fffed8eb',
      '#cefff836',
      '#dffcff00',
    )
    oval(ctx, 0, 0, 23, 23, gleam)
    shape(ctx, 'M0 -10 Q1 -1 13 0 Q1 1 0 10 Q-1 1 -13 0 Q-1 -1 0 -10', '#ffffed')
    ctx.restore()
  }
}

function palm(ctx: Context, x: number, y: number, size: number, lean: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  const crown = lean * 21
  const bark = shade(ctx.createLinearGradient(0, 0, crown, -76), '#84695b', '#d59f60', '#96695b')
  shape(ctx, `M-6 0 Q${crown + 8} -47 ${crown - 2} -78 l5 0 Q${crown + 16} -47 6 0Z`, bark)
  shape(ctx, `M-6 0 Q${crown + 8} -47 ${crown - 2} -78 Q${crown + 13} -49 -2 0Z`, '#ffe098a6')
  ctx.translate(crown, -76)
  const frond = (angle: number, length: number, tip: string, base: string) => {
    ctx.save()
    ctx.rotate(angle)
    ctx.scale(length, Math.abs(length))
    shape(
      ctx,
      'M-3 2 C5 -21 38 -22 53 6 Q45 2 37 2 L32 -5 L33 2 ' + 'L25 1 L20 -6 L21 1 Q8 -1 -3 4Z',
      vertical(ctx, -16, 5, tip, base),
    )
    shape(ctx, 'M0 1 Q21 -17 48 1 Q25 -20 0 -1Z', '#ebfd8b88')
    ctx.restore()
  }
  frond(0.92, -0.76, '#95dc59', '#0d9277')
  frond(-0.92, 0.73, '#bde951', '#269655')
  frond(-0.24, -0.96, '#66c959', '#13826a')
  frond(0.24, 0.94, '#96d748', '#078768')
  frond(-0.91, -0.81, '#78c845', '#118a66')
  frond(0.97, 0.78, '#76d346', '#128863')
  frond(-0.21, 1.06, '#cbec53', '#4fb84b')
  frond(0.29, -1.07, '#c8ee5c', '#47b15c')
  ctx.restore()
}

function thicket(ctx: Context, x: number, y: number, size: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  const path = new Path2D(
    'M-44 0 Q-41 -14 -29 -13 C-25 -26 -16 -29 -6 -25 ' +
      'C2 -39 29 -31 28 -16 Q42 -17 45 0 Q29 4 20 2 Q6 8 -8 4 Q-26 6 -44 0Z',
  )
  oval(ctx, 3, 2, 42, 5.5, '#674b4833')
  ctx.clip(path)
  ctx.fillStyle = vertical(ctx, -32, 4, '#b6e746', '#56c75c', '#0d9777', '#147e82')
  ctx.fillRect(-45, -34, 92, 42)
  for (const [cx, cy, r] of [
    [-17, -12, 15],
    [9, -13, 19],
    [-29, -2, 12],
    [26, -1, 16],
    [0, 3, 15],
  ]) {
    const green = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.68, 0, cx, cy, r)
    oval(ctx, cx, cy, r, r, shade(green, '#bef1519e', '#63dc545b', '#0b936400'))
  }
  shape(
    ctx,
    'M-26 -16 Q-22 -26 -10 -23 Q-18 -22 -26 -16 M-5 -22 Q1 -35 17 -26 Q3 -29 -5 -22',
    '#ecff9f9c',
  )
  ctx.restore()
}

function skerry(ctx: Context, x: number, y: number, size: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  oval(ctx, 0, 2, 31, 4, '#007bae4d')
  shape(
    ctx,
    'M-24 0 Q-21 -23 -10 -24 C7 -28 19 -20 22 0 Q16 4 -24 0Z',
    shade(ctx.createRadialGradient(-13, -22, 0, -8, -16, 29), '#ffefbb', '#e8ad73', '#a0847f'),
  )
  shape(ctx, 'M-20 -9 Q-15 -25 0 -23 Q-13 -21 -20 -9Z', '#fff3bfc7')
  shape(ctx, 'M-11 1 Q-4 -5 -3 -16 Q-2 -22 7 -22 Q19 -19 22 0 Q16 4 -11 1Z', '#716d8e66')
  oval(ctx, -2, 2, 29, 1.5, '#efffffcc')
  ctx.restore()
}

function westIsland(ctx: Context): void {
  ctx.save()
  ctx.translate(-484, 300)
  // A sunlit saddle slopes down into a sandy point.
  shape(
    ctx,
    'M-1250 130 V12 Q-60 15 2 -14 C33 -30 94 -46 131 7 Q146 31 165 34 ' +
      'C200 37 186 86 227 113 L244 129Z',
    vertical(ctx, -26, 130, '#95df60', '#33b67a', '#198e94'),
  )
  shape(
    ctx,
    'M-1250 131 V18 Q13 25 51 7 C67 1 88 -2 105 26 Q117 44 146 50 ' + 'C170 58 165 90 198 121 L189 133Z',
    vertical(ctx, 7, 130, '#ffe5a2', '#e4a870', '#9b7d7a'),
  )
  shape(
    ctx,
    'M-50 116 L-24 50 Q33 27 56 34 C83 41 51 58 78 86 Q88 91 101 123Z',
    vertical(ctx, 31, 121, '#fff0bc', '#efb87b'),
  )
  shape(
    ctx,
    'M96 30 Q110 56 132 56 Q164 63 158 97 L169 118 L108 115 Q119 80 96 30Z',
    vertical(ctx, 40, 119, '#a57667', '#ae8781', '#7b8484'),
  )
  shape(
    ctx,
    'M-1250 66 Q-184 23 -106 58 Q-43 77 42 30 Q80 7 110 37 Q117 49 141 48 L123 26 ' +
      'Q98 -20 63 -15 Q31 -4 -74 12 Q-144 -42 -239 -18 L-1250 10Z',
    vertical(ctx, -15, 60, '#aeeb57', '#61d045', '#108676'),
  )
  thicket(ctx, -107, 56, 1.37)
  thicket(ctx, -62, 55, 0.69)
  thicket(ctx, 48, 35, 0.93)
  thicket(ctx, 120, 52, 0.77)
  thicket(ctx, 172, 88, 1.14)
  oval(ctx, 90, 135, 205, 8, '#f4ffed')
  shape(
    ctx,
    'M-1250 136 V103 C67 119 117 98 173 103 Q226 107 235 122 ' + 'Q269 125 286 135 Q181 142 -1250 136Z',
    vertical(ctx, 105, 139, '#f5b068', '#ffdf91', '#fff1b1'),
  )
  palm(ctx, -144, 104, 1.35, 1.36)
  thicket(ctx, -177, 104, 1.75)
  thicket(ctx, -103, 110, 1.07)
  thicket(ctx, -60, 113, 1.32)
  palm(ctx, 151, 114, 1.24, 1.29)
  palm(ctx, 191, 117, 0.71, 1.44)
  palm(ctx, 119, 118, 0.81, -1.16)
  thicket(ctx, 20, 116, 1.47)
  thicket(ctx, 71, 116, 0.96)
  thicket(ctx, 128, 119, 0.83)
  thicket(ctx, 172, 117, 0.52)
  thicket(ctx, 202, 120, 0.4)
  skerry(ctx, 72, 133, 0.92)
  skerry(ctx, 94, 136, 0.44)
  skerry(ctx, 269, 140, 0.51)
  skerry(ctx, 326, 132, 0.83)
  skerry(ctx, 349, 136, 0.32)
  ctx.restore()
}

function eastIsland(ctx: Context): void {
  ctx.save()
  ctx.translate(575, 307)
  // The darker inner lip of the sea arch catches the blue light off the water.
  shape(
    ctx,
    'M85 117 L87 44 Q177 -24 223 54 L228 117 H167 ' + 'C163 92 162 75 148 74 Q118 72 118 117Z',
    vertical(ctx, 52, 117, '#975f59', '#896f76', '#608f97'),
  )
  shape(
    ctx,
    'M62 118 C68 94 62 87 77 66 Q83 58 84 44 Q88 13 131 7 ' +
      'Q193 -24 232 0 C287 28 271 18 345 6 L1250 110 L185 117 ' +
      'C186 77 172 57 143 59 C109 58 105 91 106 118Z',
    vertical(ctx, 0, 120, '#d7915d', '#ffe19b', '#e4a675', '#a88176'),
  )
  shape(
    ctx,
    'M66 114 Q69 93 82 73 Q92 50 91 36 Q117 33 137 20 ' +
      'Q177 6 204 27 C178 28 182 44 147 48 Q107 51 99 81 Q95 110 66 114Z',
    vertical(ctx, 24, 116, '#ffedb6', '#ffd98f', '#ffc47d'),
  )
  shape(
    ctx,
    'M85 50 Q81 41 97 29 C122 17 136 33 158 26 Q181 21 195 44 ' +
      'Q222 86 225 111 L1250 110 L1250 40 L283 27 L185 -2Z',
    vertical(ctx, 15, 110, '#bd8359', '#c99272', '#a3837d'),
  )
  shape(
    ctx,
    'M77 76 Q87 59 91 44 Q124 42 135 40 C103 52 93 48 77 76Z ' +
      'M123 57 Q138 49 160 58 Q140 52 123 57Z',
    '#fff3bbad',
  )
  oval(ctx, 99, 64, 2.8, 1.8, '#cb8f6875')
  oval(ctx, 94, 69, 1.5, 1.1, '#cb8f6875')
  shape(ctx, 'M190 19 Q203 28 202 40 Q195 65 235 82 L253 34Z', '#ffdc8c99')
  shape(
    ctx,
    'M77 47 C83 14 104 22 124 7 Q182 -35 226 -15 C261 -12 279 25 337 3 ' +
      'Q381 -22 405 -8 Q465 13 530 3 L1250 8 V76 Q252 47 225 59 Q201 58 185 36 C152 11 137 56 98 41 Q85 39 77 47Z',
    vertical(ctx, -25, 65, '#c7ee5a', '#7bcd47', '#2ab36b', '#168b84'),
  )
  thicket(ctx, 114, 35, 0.57)
  thicket(ctx, 172, 24, 0.72)
  palm(ctx, 198, 10, 0.89, -1.32)
  palm(ctx, 222, 14, 0.64, 1.12)
  thicket(ctx, 244, 31, 1.23)
  thicket(ctx, 203, 12, 0.54)
  thicket(ctx, 284, 87, 1.65)
  thicket(ctx, 236, 94, 0.97)
  thicket(ctx, 350, 74, 1.4)
  thicket(ctx, 416, 80, 1.84)
  shape(
    ctx,
    'M181 117 Q200 110 224 109 Q234 99 250 99 Q268 79 541 63 L1250 77 ' + 'L1250 120 Q248 127 181 117Z',
    vertical(ctx, 92, 122, '#e49d5c', '#ffdf8f', '#fff6b8'),
  )
  skerry(ctx, 362, 113, 0.9)
  skerry(ctx, 399, 121, 1.4)
  oval(ctx, 89, 118, 40, 2.5, '#eeffff')
  oval(ctx, 262, 121, 96, 2.2, '#f2ffff')
  skerry(ctx, 67, 116, 0.61)
  skerry(ctx, 96, 118, 0.37)
  skerry(ctx, 191, 120, 0.7)
  skerry(ctx, 210, 122, 0.42)
  skerry(ctx, 22, 115, 0.48)
  skerry(ctx, -4, 113, 0.29)
  ctx.restore()
}

// Pull the skyline up on narrow screens. The same headlands peek above
// the ridge on phones, with the two landmarks clear of the central HUD.
function panorama(ctx: Context, left: number, right: number, pad: number, chapter: number, air: NonNullable<Weather>) {
  const zoom = Math.max(0.46, Math.min(1, (right - left - 320) / 840))
  // The HUD descends into the scene by 65% of the vertical letterbox.
  // Follow it partway, leaving the rainbow and stars high in the sky.
  const offset = pad * 0.54
  const top = -offset / zoom
  const bottom = (720 + pad - offset) / zoom
  ctx.translate(200, offset)
  ctx.scale(zoom, zoom)
  ctx.translate(-200, 0)
  left = 200 + (left - 200) / zoom
  right = 200 + (right - 200) / zoom
  const span = Math.min(512, (right - left) * 0.397)
  const west = 200 - span, east = 200 + span
  ctx.fillStyle = vertical(ctx, top, horizon, ...air.sky)
  ctx.fillRect(left, top, right - left, horizon - top + 1)
  heavens(ctx, chapter, west, east, left, right, top)
  const opacity = chapter === 5 ? 0.44 : 0.9
  cloud(ctx, west - 121, 121, 1.32, 1.25, opacity, air.tint)
  cloud(ctx, west + 193, 155, -0.8, 0.81, opacity * 0.83, air.tint)
  cloud(ctx, east - 173, 102, 1.28, 0.64, opacity * 0.74, air.tint)
  cloud(ctx, east + 173, 172, -1.59, 1.46, opacity, air.tint)
  cloud(ctx, west + 72, 315, 2.9, 1.38, opacity * 0.8, air.tint)
  cloud(ctx, east - 104, 331, -3.8, 1.1, opacity * 0.8, air.tint)
  headlands(ctx, air)
  ctx.save()
  ctx.translate(0, horizon)
  ctx.scale(1, (bottom - horizon) / (720 - horizon))
  ctx.translate(0, -horizon)
  lagoon(ctx, left, right, air)
  ctx.restore()
  if (chapter === 2) {
    ctx.save()
    ctx.translate(west + 436, 0)
    oval(ctx, -394, 440, 288, 14, '#008b9573')
    oval(ctx, -394, 440, 239, 7, '#8cffee90')
    westIsland(ctx)
    ctx.restore()
    ctx.save()
    ctx.translate(east - 718, 0)
    oval(ctx, 814, 430, 260, 12, '#008b9552')
    oval(ctx, 814, 430, 228, 7, '#66ffdb8f')
    eastIsland(ctx)
    ctx.restore()
    windmill(ctx, west, 284, 1 - Math.min(0.21, pad * 0.0025), 0.65)
    windmill(ctx, east, 313, 0.69, 0.43)
    thicket(ctx, west - 26, 286, 0.66)
    thicket(ctx, west + 28, 286, 0.43)
    thicket(ctx, east - 10, 316, 0.53)
  } else {
    coast(ctx, chapter, west, east)
  }
  ctx.fillStyle = vertical(ctx, 220, 460, '#fff9ce00', air.mist[2] + '25', '#ffffff00')
  ctx.fillRect(left, 220, right - left, 240)
}

/** Paint a static background in the caller's 720-high world coordinates. */
export function drawBay(ctx: Context, left: number, right: number, chapter = 1): void {
  drawPaddedBay(ctx, left, right, 0, chapter)
}

export function drawPaddedBay(ctx: Context, left: number, right: number, pad: number, chapter: number): void {
  ctx.save()
  const air = weather[chapter]
  ctx.translate(0, -pad)
  if (!air) ctx.scale(1, 1 + pad / 720)
  const frame = new Path2D()
  frame.rect(left, 0, right - left, air ? 720 + pad : 720)
  ctx.clip(frame)
  if (air) {
    panorama(ctx, left, right, pad, chapter, air)
    ctx.restore()
    return
  }
  sky(ctx, left, right)
  headlands(ctx)
  lagoon(ctx, left, right)
  if (left < -115) westIsland(ctx)
  if (right > 560) eastIsland(ctx)
  // A thin veil of sea mist ties the shore to the distant blue ridges.
  ctx.fillStyle = vertical(ctx, 210, 490, '#ccffff00', '#b1eeff1a', '#a4ecff00')
  ctx.fillRect(left, 210, right - left, 280)
  ctx.restore()
}
