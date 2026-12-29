import { type Ctx, brass, ink, key, paint, steel, surface, tau } from './fieldPaint'

const sky = ['#b3f5ff', '#66bafa', '#3164bb', '#19366d', '#569add']
const orange = ['#fff597', '#ffa242', '#fc6325', '#ac2a14', '#ff8640']
const frost = ['#fcfffc', '#7cfcff', '#2edbfe', '#2251a8', '#509cef']
const ruby = ['#ffcea7', '#fd786b', '#f03143', '#9a1331', '#ff4e3f']
const teal = ['#b0ffff', '#53e9fb', '#369cca', '#224e8d', '#6fcaf5']
const colors: Record<string, string[]> = {
  cannon: orange,
  coil: sky,
  fan: teal,
  shield: brass,
  frost,
  magnet: ruby,
}

function pin(c: Ctx, x: number, y: number, r: number, gold = false) {
  const { grad, oval } = paint(c)
  oval(x, y, r * 0.86, r, grad(x - r, y - r, x + r, y + r, ...(gold ? brass : steel)), ink, r * 0.31, -0.22)
  oval(x - r * 0.26, y - r * 0.42, r * 0.32, r * 0.24, '#fffcee')
}

function cog(c: Ctx, x: number, y: number, r: number, angle: number, gold = true) {
  const { path, oval, grad } = paint(c)
  c.save()
  c.translate(x, y)
  const metal = gold ? brass : steel
  const g = grad(-r * 0.23, -r, r * 0.4, r, ...metal)
  let d = ''
  for (let i = 0; i < 10; i++) {
    for (const [u, v] of [
      [-0.48, 0.79],
      [-0.27, 0.8],
      [-0.22, 1],
      [0.22, 1],
      [0.27, 0.8],
    ]) {
      const a = ((i + u) * tau) / 10 + angle
      d += (d ? 'L' : 'M') + r * v * Math.cos(a) + ' ' + r * v * Math.sin(a)
    }
  }
  d += 'Z'
  c.translate(0, 3)
  path(d, grad(-r, 0, r, 0, ...metal), ink, 1.9)
  c.translate(0, -3)
  path(d, g, '#723619', 1.7)
  oval(
    0,
    0,
    r * 0.43,
    r * 0.43,
    grad(0, -r * 0.5, 0, r * 0.5, '#763618', '#eb932c', '#ffe576'),
    '#89401f',
    1.5,
  )
  oval(-r * 0.14, -r * 0.57, r * 0.23, r * 0.07, '#fff6a0')
  c.restore()
}

function foundation(c: Ctx, kind: string, rank: number) {
  const { grad, oval, line, path, shadow } = paint(c)
  const palette = colors[kind] || sky
  shadow(0, 45, 55, 12)
  function foot(x: number, y: number, a: number) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    path('M-8 0L7 0L11 14L10 20L-10 20L-11 14Z', grad(0, 0, 0, 20, ...palette), ink, 1.9)
    path('M-8 0L7 0L10 13L-10 13Z', grad(-8, 9, 10, 3, palette[1], palette[2], palette[1]), palette[3], 1)
    line('M-7 2L-9 11L7 11', palette[0] + 'af', 1.7)
    c.restore()
  }
  foot(-34, 28, 1.04)
  foot(33, 23, -1.07)
  path(
    'M-37 23L-37 36C-37 58 37 58 37 36L37 23Z',
    grad(-37, 30, 37, 30, palette[3], palette[1], palette[2], palette[3], palette[4], palette[3]),
    ink,
    2.3,
  )
  line('M-32 43Q-8 56 29 45', palette[4] + 'ad', 1.8)
  oval(0, 24, 37, 17, grad(-21, 5, -8, 42, palette[1], palette[2], palette[1]), ink, 2)
  line('M-35 26Q-31 37 -4 39', palette[0], 1.5)
  foot(4, 41, -0.13)
  const support = kind === 'cannon' || kind === 'magnet' ? steel : brass
  path('M-30 15V24C-28 41 29 41 30 24V15Z', grad(-30, 12, 30, 12, ...support), ink, 1.9)
  oval(0, 15, 30, 14, grad(-15, -1, 7, 31, ...support), ink, 1.7)
  oval(0, 13, 26, 10, '#29172cac')
  if (rank > 1) {
    line('M-35 31Q-23 50 34 35', grad(-31, 36, 34, 36, ...brass), 2.8)
    pin(c, 3, 49, 3.5, true)
    if (rank === 3) {
      // Ruby studs and a gilded rim distinguish the fully wound base.
      line('M-36 38Q-30 53 -7 51M17 50Q33 47 36 37', '#ffdb53', 2.9)
      path('M-2 49L3 43L9 49L4 55Z', grad(5, 44, 4, 54, ...ruby), ink, 1.3)
      for (const i of [-25, -16, 20, 28]) pin(c, i, 44 - Math.abs(i) * 0.1, 2.6, true)
    }
  }
}

function hinge(c: Ctx, palette: string[]) {
  const { grad, path, line } = paint(c)
  path('M-25 -12Q-17 -24 -6 -12L3 20L-5 25L-25 19Z', grad(-21, -5, -2, -12, ...palette), ink, 1.9)
  path(
    'M-26 18L-28 -8C-29 -21 -13 -20 -11 -7L-5 25Z',
    grad(-25, -12, -13, 23, palette[1], palette[2], palette[3]),
    ink,
    2,
  )
  line('M-25 13L-26 -8Q-25 -18 -17 -14M-23 18L-9 22', palette[0] + 'c9', 1.8)
  pin(c, -19, -6, 5.6)
}

// Barrel points right and slightly towards the player. The exposed spring
// bridges the colored bell housing and the steel rim of the muzzle.
function barrel(c: Ctx, x: number, y: number, scale: number, palette: string[], spring: boolean, angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, scale)
  const { grad, oval, line, path, box, glow } = paint(c)
  const tube = grad(0, -15, 0, 15, ...steel)
  oval(-17, 0, 13, 20, grad(-29, -5, -8, 8, ...palette), ink, 2.3)
  box(-17, -20, 35, 40, 5, grad(0, -20, 0, 20, ...palette), ink, 2.2)
  line('M-14 -16L14 -16', palette[0], 2)
  line('M-12 -10L4 -10', palette[0] + '91', 3.2)
  line('M-19 14L9 14', palette[1] + '65', 2.6)
  oval(15, 0, 11, 20, grad(0, -20, 0, 20, ...palette), ink, 2.2)
  oval(16, 0, 8.5, 16, '#512c29', ink)
  path('M16 -12L48 -12L48 12L16 12C7 11 7 -11 16 -12Z', tube, ink, 2)
  if (spring) {
    for (let i = 0; i < 4; i++) {
      const d = 'M' + (20 + i * 6.3) + ' -14c-10 -2 -8 28 1 28'
      line(d, ink, 6.8)
      line(d, grad(0, -15, 0, 15, ...steel), 4)
      line('M' + (18 + i * 6.3) + ' -12q-2 1 -2 4', '#fffced', 1.45)
    }
  }
  oval(47, 0, 9.6, 16.4, grad(0, -16, 0, 16, ...brass), ink, 2)
  oval(50, 0, 9.2, 15.7, grad(0, -16, 0, 16, ...steel), ink, 1.9)
  oval(51, 0, 6.8, 12.4, grad(0, -10, 0, 12, '#20182a', '#4d3a3b', '#8d5540'), ink, 1.4)
  if (!spring) oval(53, 0, 5.9, 11, glow(55, 1, 10, '#fffde1', palette[0], palette[1], palette[3]))
  line('M43 -11Q46 -17 50 -14', '#fffad8', 2)
  c.restore()
}

function cannon(c: Ctx, rank: number) {
  const { grad, box, oval, line } = paint(c)
  box(-27, -27, 47, 43, 11, grad(-27, -21, 21, 3, ...orange), ink, 2.1)
  oval(-5, 10, 20, 8, '#8c251a', ink, 1.9)
  if (rank === 1) barrel(c, 4, -14, 1.15, orange, true, -0.075)
  else {
    barrel(c, 13, -32, 0.92, orange, true, -0.045)
    if (rank === 3) barrel(c, 17, -1, 0.85, orange, true, 0.04)
    barrel(c, -8, -12, 0.96, orange, true, 0.025)
  }
  hinge(c, orange)
  if (rank === 3) {
    line('M-26 11L-11 16', grad(-25, 8, -10, 14, ...brass), 4)
    pin(c, -20, 3, 3, true)
  }
}

function coil(c: Ctx, rank: number) {
  const { path, grad, line, oval } = paint(c)
  if (rank > 1) barrel(c, 17, -33, 0.85, brass, false, 0.09)
  if (rank === 3) barrel(c, 13, 1, 0.77, brass, false, 0.14)
  path(
    'M-39 -36L-9 -57Q-4 -60 1 -58L32 -44Q36 -41 35 -36L31 -9L8 10L-32 1Z',
    grad(-36, -44, 8, 1, ...sky),
    ink,
    2.5,
  )
  path(
    'M-38 -37L-10 -57L-2 -58L32 -44L6 -26Z',
    grad(-12, -59, -5, -26, '#9adcff', '#589cf0', '#3874cf'),
    ink,
    1.9,
  )
  path('M-38 -37L7 -25L7 9L-34 1Z', grad(-38, -28, 4, -14, ...sky), ink, 1.9)
  path('M8 -26L34 -42L33 -9L8 9Z', grad(8, -19, 33, -20, '#4477bb', '#1e4181'), ink, 1.7)
  line('M-33 -37L6 -27L30 -42M6 -24L6 4', '#b3edffce', 1.6)
  for (const [x, y] of [
    [-32, -30],
    [0, -22],
    [1, 3],
  ])
    pin(c, x, y, 2.2, rank > 1)
  c.save()
  c.translate(24, -17)
  c.rotate(0.28)
  oval(0, 0, 12, 18, grad(0, -16, 0, 18, ...brass), ink, 2)
  path('M2 -14H26V14H2C-8 14 -8 -14 2 -14Z', grad(0, -14, 0, 14, ...steel), ink, 2)
  line('M1 -8L21 -8', '#fffed9', 2)
  oval(21, 0, 10, 17, grad(0, -16, 0, 16, ...brass), ink, 1.9)
  oval(25, 0, 10.7, 17, grad(0, -16, 0, 16, ...steel), ink, 1.8)
  oval(27, 0, 7.7, 13, grad(0, -13, 0, 13, '#593427', '#f89826', '#ffde59'), '#793814', 1.7)
  line('M18 -11Q22 -17 26 -15', '#fffaec', 2.5)
  c.restore()
  hinge(c, brass)
}

function fanHousing(c: Ctx, rank: number) {
  const { oval, box, grad, line } = paint(c)
  box(-21, -40, 60, 43, 10, grad(0, -38, 0, 5, ...teal), ink, 2)
  box(31, -27, 16, 22, 5, grad(0, -27, 0, -6, ...brass), ink, 2)
  oval(46, -16, 5, 11, grad(0, -26, 0, -5, ...steel), ink, 1.7)
  for (let j = 0; j < 3; j++) line('M24 ' + (-25 + 7 * j) + 'h5', ink, 2.6)
  oval(-3, -13, 34, 35, grad(-20, -47, 5, 20, ...teal), ink, 2.2)
  oval(-7, -13, 34, 35, grad(-21, -45, 4, 22, ...(rank > 1 ? brass : sky)), ink, 2.3)
  oval(-7, -13, 29, 30, grad(-7, -42, -7, 14, '#14324e', '#216598', '#204767'), ink, 2)
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    pin(c, -7 + 31.5 * Math.cos(a), -13 + 32.7 * Math.sin(a), 2.1, true)
  }
  line('M-38 -17Q-34 -38 -16 -43', '#d2ffffb3', 2.3)
}

function blades(c: Ctx, t: number, rank: number) {
  const { grad, path, line, oval } = paint(c)
  c.save()
  c.translate(-7, -13)
  c.rotate(t * (3 + rank))
  for (let i = 0; i < rank + 2; i++) {
    c.rotate(tau / (rank + 2))
    path(
      'M-2 -5Q-13 -12 -7 -21Q-4 -29 10 -24Q18 -21 15 -16Q6 -8 4 -4Z',
      grad(-7, -23, 10, -8, '#fffdb2', '#ffdd32', '#ff9f18', '#c96510'),
      ink,
      1.8,
    )
    line('M-7 -17Q-6 -26 5 -24', '#fffcd6', 2.7)
    path('M3 -5L11 -19L12 -16Z', '#fff28e')
  }
  oval(0, 0, 10, 10, grad(-5, -10, 5, 10, ...brass), ink, 2)
  pin(c, 0, 0, 5.9)
  c.restore()
}

function shield(c: Ctx, rank: number) {
  const { grad, glow, path, line } = paint(c)
  const d = 'M0 -55Q16 -45 38 -43L34 -15Q31 11 0 25Q-34 8 -36 -18L-38 -43Q-18 -45 0 -55Z'
  path(d, grad(-24, -48, 22, 20, ...brass), ink, 2.4)
  c.save()
  c.translate(0, -3)
  c.scale(0.79, 0.81)
  path(d, glow(-7, -24, 59, '#fffca5', '#ffbc20', '#c7580d'), '#9d4a1d', 2.7)
  c.clip(new Path2D(d))
  for (let j = -2; j <= 2; j++)
    for (let i = -1; i <= 1; i++) {
      c.save()
      c.translate(j * 16, -18 + i * 36 + (j % 2) * 18)
      const cell = 'M-10 0L-5 -9L5 -9L10 0L5 9L-5 9Z'
      path(cell, '#ff9c1a3c', '#a95215', 3)
      line(cell, '#fff297', 1.6)
      c.restore()
    }
  c.restore()
  for (const [x, y] of [
    [0, -48],
    [-32, -38],
    [32, -38],
    [0, 17],
  ])
    pin(c, x, y, 2.7, rank > 1)
  line('M-34 -34Q-33 -7 -13 9M-24 -41L-6 -47', '#fff5b9', 2.4)
  if (rank > 1) {
    if (rank === 2) pin(c, 0, -17, 8, true)
    else path('M0 -32L11 -17L0 -3L-11 -17Z', grad(0, -32, 0, -3, ...ruby), ink, 2)
  }
}

function snowflake(c: Ctx) {
  const { line } = paint(c)
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6)
    line('M0 0V-14M-4 -11L0 -7L4 -11', '#1b5793', 4.4)
    line('M0 0V-14M-4 -11L0 -7L4 -11', '#f3ffff', 2.7)
  }
}

function sprayer(c: Ctx, rank: number) {
  const { grad, oval, path, line, glow, box } = paint(c)
  if (rank > 1) barrel(c, 7, -27, 0.83, frost, false, -0.18)
  if (rank === 3) barrel(c, 5, 6, 0.81, frost, false, 0.27)
  barrel(c, 10, -9, 0.88, frost, false, 0.08)
  box(-24, -49, 27, 17, 5, grad(-24, -47, 3, -47, ...steel), ink, 2)
  oval(-10, -47, 16, 7, grad(-10, -55, -10, -41, ...(rank > 1 ? brass : sky)), ink, 1.9)
  path(
    'M-23 -38Q-9 -32 3 -38C7 -23 25 -23 17 3Q-7 26 -35 6C-43 -19 -27 -23 -23 -38Z',
    glow(-13, -27, 40, '#ffffff', '#79feff', '#17b4fc', '#2255ab'),
    ink,
    2.2,
  )
  line('M-30 -14Q-28 -19 -23 -22M-33 -6L-33 -3', '#efffff', 3.5)
  oval(-9, -8, 19, 18, '#177dd3ad', '#d6ffff', 1.8)
  c.save()
  c.translate(-9, -8)
  snowflake(c)
  c.restore()
}

function magnet(c: Ctx, rank: number) {
  const { grad, line, box, oval } = paint(c)
  c.save()
  c.translate(0, -15)
  c.rotate(-0.1)
  const d = 'M32 -22H-9C-45 -22 -45 22 -9 22H32'
  line(d, ink, 26)
  line(d, grad(-28, -23, -17, 24, ...ruby), 21)
  line('M20 -28H-10Q-30 -28 -32 -10M-9 16H19', '#ffc29a', 2.6)
  for (const j of [-22, 22]) {
    box(21, j - 12, 20, 24, 3, grad(0, j - 12, 0, j + 12, ...(rank === 3 ? brass : steel)), ink, 2)
    oval(40, j, 5, 12, grad(39, j - 12, 40, j + 12, ...teal), ink, 1.9)
    line('M24 ' + (j - 8) + 'h11', '#fff', 2)
    if (rank > 1) box(11, j - 12, 7, 24, 2, grad(0, j - 12, 0, j + 12, ...brass), ink, 1.3)
  }
  c.restore()
  cog(c, -26, -11, 13, 0)
}

function machine(kind: string, rank: number) {
  const base = surface(160, 150)
  base.translate(76, 81)
  foundation(base, kind, rank)
  const head = surface(160, 150)
  head.translate(76, 81)
  switch (kind) {
    case 'coil':
      coil(head, rank)
      break
    case 'fan':
      fanHousing(head, rank)
      break
    case 'shield':
      shield(head, rank)
      break
    case 'frost':
      sprayer(head, rank)
      break
    case 'magnet':
      magnet(head, rank)
      break
    default:
      cannon(head, rank)
  }
  return { base: base.canvas, head: head.canvas }
}
const machines = new Map<string, ReturnType<typeof machine>>()

export function turret(
  c: Ctx,
  x: number,
  y: number,
  kind: string,
  rank: number,
  t: number,
  recoil: number,
  firing = false,
): void {
  const id = kind + rank
  if (!machines.has(id)) machines.set(id, machine(kind, rank))
  const sprite = machines.get(id)!
  c.save()
  c.translate(x, y)
  const { glow, oval, grad, box } = paint(c)
  const middle = kind === 'frost' || (Math.abs(y - 418) < 18 && Math.abs(x - 356) < 18)
  const k = (middle ? 0.81 : kind === 'cannon' ? 0.98 : 1) + (rank - 1) * 0.025
  c.scale(k, k)
  c.drawImage(sprite.base, -76, -81, 160, 150)
  const oscillate = Math.sin(t * 3.9 + x * 0.04)
  c.translate(-recoil * 7.8, oscillate * 1.15 - recoil * 1.5)
  c.rotate(-recoil * 0.066)
  c.save()
  // The small central emplacement has a tucked-in key, clear of both
  // the upper tower's feet and the left cannon's extended muzzle.
  if (middle) {
    c.translate(-10, -12)
    c.scale(0.67, 0.67)
  }
  box(-40, -23, 22, 13, 4, grad(0, -23, 0, -10, ...brass), ink, 2)
  key(c, -32, -16, 1.26, -1.16 + (firing ? t * 12 : 0.055 * oscillate), 0.91 + 0.09 * Math.cos(t * 5 + x))
  c.restore()
  c.drawImage(sprite.head, -76, -81, 160, 150)
  if (kind === 'coil') {
    c.save()
    c.translate(-1, -43)
    c.scale(1, 0.69)
    cog(c, 0, 0, 20, t * (firing ? 10 : 1.45), rank !== 2)
    c.restore()
    const radius = 17 + oscillate * 3 + recoil * 9
    oval(50, -10, radius, radius, glow(50, -10, radius, '#fffedc', '#ffe95b88', '#ffe31b00'))
    oval(50, -10, 4.4 + oscillate, 9 + oscillate, '#fffcd1', undefined, 0, 0.25)
  } else if (kind === 'fan') blades(c, t * (firing ? 2 : 1) + recoil * 0.12, rank)
  else if (kind === 'magnet') {
    for (const j of [-1, 1]) {
      const a = 40 + j * 2,
        b = -19 + j * 22
      oval(a, b, 16, 16, glow(a, b, 16, '#bffeffdd', '#5ddfff60', '#4b91ff00'))
    }
  } else if (kind === 'shield') {
    const k = 19 + oscillate * 4 + recoil * 20
    oval(-7, -22, k, k, glow(-7, -22, k, '#ffff9e8c', '#fff05600'))
  }
  c.restore()
}
