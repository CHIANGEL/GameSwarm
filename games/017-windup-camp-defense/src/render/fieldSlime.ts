import { type Ctx, brass, ink, key, paint, steel, surface } from './fieldPaint'

const palettes: Record<string, string[]> = {
  jelly: ['#ffe0ff', '#e495f4', '#b565d5', '#803d9f', '#552769', '#d68fe5'],
  rush: ['#ffe5df', '#ff939e', '#ec465f', '#ae284f', '#681f46', '#ffab88'],
  armor: ['#e2edff', '#b797f9', '#8464db', '#503994', '#382357', '#af95fa'],
  spit: ['#ecffba', '#a5f384', '#37cca2', '#168981', '#144557', '#a2ffd3'],
  boss: ['#f7c9ff', '#d968eb', '#8c38b2', '#572281', '#38134c', '#ff78cb'],
}

function makeSlime(kind: string) {
  const c = surface(104, 88)
  c.translate(52, 54)
  const { path, oval, grad, glow, line } = paint(c)
  const [gleam, light, base, shade, rim, bounce] = palettes[kind] || palettes.jelly
  const armor = kind === 'armor',
    boss = kind === 'boss',
    fast = kind === 'rush'
  if (fast) {
    path('M-23 0Q-41 -3 -47 -21Q-30 -13 -16 -19L-11 -6L-36 4L-43 -5Z', grad(-31, -20, -30, 1, ...brass), ink, 2)
    line('M-41 -16L-27 -11', '#fffca1', 2)
  }
  if (boss) {
    for (const j of [-1, 1]) {
      c.save()
      c.scale(j, 1)
      path('M20 0Q39 -3 42 -23Q29 -11 15 -15L9 -9Z', grad(29, -20, 36, -2, ...brass), ink, 2)
      c.restore()
    }
  }
  // Thin translucent rim and reflected grass light at the foot of the gel.
  path(
    'M-29 1C-27 -17 -15 -26 -1 -26C16 -27 29 -16 30 0Q40 9 30 16C24 20 16 17 9 21Q-3 27 -14 20C-20 16 -33 20 -37 11Q-40 5 -29 1Z',
    glow(4, -19, 48, gleam, light, base, shade, rim),
    rim,
    2.5,
  )
  path(
    'M-30 3Q-32 11 -19 11C-9 10 -6 20 5 17Q21 10 30 12Q36 11 34 7Q36 16 24 16C14 15 4 27 -11 19Q-16 16 -29 15Q-38 13 -35 6Z',
    grad(1, 6, 1, 23, shade, shade, bounce),
  )
  line('M-35 9Q-34 14 -25 14C-12 14 -9 23 3 20M15 16Q20 14 28 14', gleam + '57', 1.3)
  for (const [x, y, r] of [
    [-17, -9, 4.4],
    [-24, 1, 3.4],
    [-12, 2, 5.2],
    [-22, 8, 1.9],
    [-8, -16, 2.5],
    [23, -9, 2.3],
  ]) {
    oval(x, y + 0.9, r * 0.85, r, gleam + '6b')
    oval(x, y, r * 0.87, r, grad(x, y - r, x, y + r, shade + 'd9', base + 'a0'))
  }
  path('M-20 -16Q-8 -28 9 -22Q-6 -22 -11 -15Q-16 -11 -20 -16', gleam + 'bf')
  line('M-24 -9Q-19 -23 -4 -23M14 -19Q22 -16 25 -9', gleam + 'd4', 1.5)
  oval(5, -18, 5, 2.4, '#fffaffc9', undefined, 0, 0.15)
  oval(12, -15, 1.7, 1.3, '#fffbed')
  oval(-29, 5, 2, 1.2, gleam + 'aa')
  if (armor || boss) {
    const metal = boss ? ['#fce1f6', '#99639c', '#573861', '#34203b', '#754363'] : steel
    path(
      'M-33 4Q-36 -28 -8 -31Q15 -34 28 -14Q2 -21 -11 -7L-16 8Q-28 12 -33 4',
      grad(-29, -25, -9, 8, ...metal),
      ink,
      2,
    )
    path('M-34 4L-31 -10Q-21 -6 -16 -9L-19 7Q-25 11 -34 4', grad(-31, -9, -23, 7, ...metal), ink, 1.6)
    line('M-14 4Q-9 -22 27 -14', ink, 5)
    line('M-14 4Q-9 -22 27 -14', grad(-10, -12, 14, -10, ...brass), 2.7)
    line('M-30 -14Q-25 -28 -7 -28', '#fff9ee9c', 2)
    for (const [x, y] of [
      [-25, 0],
      [-18, -17],
      [-9, -23],
    ])
      oval(x, y, 2.4, 2.4, grad(x, y - 2, x, y + 2, ...brass), ink, 1.2)
    if (boss) {
      path(
        'M-10 -17L-18 -39L-4 -31L2 -45L10 -31L23 -38L18 -17Q4 -21 -10 -17Z',
        grad(-10, -38, 7, -18, ...brass),
        ink,
        2,
      )
      path('M-2 -27L3 -34L8 -27L3 -21Z', grad(0, -31, 7, -24, '#ffabb4', '#ff175c', '#970e56'), ink, 1.3)
      line('M-7 -21Q4 -24 16 -21', '#fffeaa', 2.4)
    } else {
      path(
        'M-8 -18Q-15 -35 -24 -38Q-10 -44 5 -20Z',
        grad(-13, -33, -5, -22, '#fffdd0', '#ebb057', '#ae532e'),
        ink,
        1.8,
      )
    }
  }
  if (fast) {
    path('M-27 -10Q-10 -16 28 -9L30 -2Q-8 -8 -30 -1Z', grad(-10, -12, -8, -1, ...brass), ink, 1.4)
    line('M-23 -9L-10 -11', '#fff9b6', 2)
  }
  for (const side of [1, -1]) {
    const x = 15 + side * 10,
      y = side === 1 ? -4 : -2
    const w = side === 1 ? 6.8 : 7.7
    if (fast) oval(x, y, w + 2, 10, grad(x, y - 9, x, y + 8, ...brass), ink, 1.5)
    oval(x, y + 1.2, w + 1, 8.6, shade + 'a6')
    oval(x, y, w, 8, grad(x - 2, y - 6, x + 1, y + 9, '#fff', '#fffcee', '#f2d7b9'), ink, 1.7, -0.23)
    oval(x + 2, y + 1, 3.5, 4.2, '#25172e')
    oval(x + 3, y + 3.2, 1.5, 1.4, '#674369')
    oval(x + 0.8, y - 0.8, 1.6, 1.65, '#fff')
    if (boss || fast) {
      const d = 'M' + (x + side * 6) + ' ' + (y - 9) + 'l' + -side * 12 + ' 5'
      line(d, ink, 3.6)
    }
  }
  oval(-3, 6, 4.5, 2.1, '#ff999c8f', undefined, 0, 0.24)
  if (kind === 'spit') {
    oval(23, 9, 11, 9, glow(26, 5, 15, gleam, base, shade), rim, 1.5)
    oval(26, 8, 6.2, 5.5, grad(26, 1, 27, 14, ink, '#328074'), ink, 1.6)
    line('M15 6L18 4', '#e8ffa8', 2.8)
  } else if (boss) {
    path('M2 7Q15 11 28 4C28 19 8 19 2 7', '#371328', ink)
    path('M5 8L11 9L9 14ZM19 8L25 6L23 12Z', '#fff8dc')
  } else {
    path(
      'M11 13Q9 7 16 5Q24 2 25 10Q24 13 19 12Q15 11 11 13Z',
      grad(16, 5, 17, 13, '#281532', '#612349'),
      ink,
      1.55,
    )
    path('M14 11Q18 8 22 11L17 11Z', '#ff91a0')
    line('M12 14Q18 12 23 13', gleam + '9c', 1.25)
  }
  const white = surface(104, 88)
  white.drawImage(c.canvas, 0, 0, 104, 88)
  white.globalCompositeOperation = 'source-in'
  white.fillStyle = '#fffce2'
  white.fillRect(0, 0, 104, 88)
  return { body: c.canvas, flash: white.canvas }
}

const sprites = new Map<string, ReturnType<typeof makeSlime>>()
export function slime(c: Ctx, x: number, y: number, kind: string, t: number, hit: number): void {
  if (!sprites.has(kind)) sprites.set(kind, makeSlime(kind))
  const img = sprites.get(kind)!
  c.save()
  c.translate(x, y)
  const { line, shadow, oval } = paint(c)
  const boss = kind === 'boss',
    rush = kind === 'rush'
  const phase = t * (rush ? 11 : boss ? 4.8 : 7) + x * 0.019 + y * 0.021
  const hop = Math.sin(phase),
    sway = Math.cos(phase)
  const scale = boss ? 1.32 : rush ? 0.83 : kind === 'armor' ? 1.09 : 1
  const orient = y < 122 || y > 353 ? -1 : 1
  c.scale(orient * scale, scale)
  shadow(0, 18, 35 + hop * 1.7, 9)
  c.translate(0, 17 - hop * (rush ? 3 : 1.45))
  c.scale(1 - hop * 0.039 + hit * 0.09, 1 + hop * 0.049 - hit * 0.14)
  c.translate(0, -18)
  c.rotate(sway * 0.035)
  c.drawImage(img.body, -52, -54, 104, 88)
  if (!boss && kind !== 'armor') {
    const a = 'M12 -16Q12 -29 ' + (22 + sway * 4) + ' ' + (-34 - hop * 2)
    line(a, ink, 5.7)
    line(a, palettes[kind]?.[2] || '#b45bde', 3.1)
    oval(22 + sway * 4, -34 - hop * 2, 2.8, 2.5, palettes[kind]?.[1] || '#eb97fa', ink, 1.4)
  }
  key(
    c,
    boss ? -19 : -6,
    boss ? -29 : -20,
    boss ? 0.82 : 0.75,
    -0.25 + 0.22 * sway,
    0.91 + 0.09 * Math.sin(phase * 0.77),
  )
  if (hit > 0) {
    c.globalAlpha *= Math.min(1, hit) * 0.86
    c.drawImage(img.flash, -52, -54, 104, 88)
  }
  c.restore()
}
