import { at, box, clamp, glow, grad, mix, oval, paint, path, text, v, type C, type XY } from './art'

export function gate(c: C, n: number, storm: boolean) {
  const gold = n === 3,
    bad = n < 0
  const edge = gold ? '#9e4b0c' : bad ? '#832439' : '#15448d'
  const shade = gold ? '#ff9c17' : bad ? '#ff5553' : '#2498f6'
  const light = gold ? '#fffdb3' : bad ? '#ffd2bc' : '#c6ffff'
  at(c, 182, 182, 1)
  if (gold) glow(c, 0, 0, 177, '#fff096', 0.76)
  for (const i of [-1, 1]) {
    oval(c, 96 * i, 46, 34, 11, undefined, '#d6ffff88', 3)
    oval(c, 96 * i, 46, 26, 8, '#08477645', '#fff7', 3)
  }
  const arch = new Path2D('M-96 42V-32 Q0 -107 96 -32V42Q0 34 -96 42Z')
  paint(c, arch, v(c, -61, 42, light + 'f0', shade + 'ad', light + '94'), light, 5)
  path(c, 'M-89 22 V-31 Q-29 -73 40 -54 Q-32 -45 -89 22Z', '#ffffff69')
  for (const i of [-1, 1]) {
    const x = 96 * i
    const bar = grad(c, x - 12, 0, x + 12, 0, shade, light, shade)
    box(c, x - 10, -48, 20, 91, 7, bar, edge, 2)
    for (const y of [-46, 33]) box(c, x - 15, y, 30, 13, 4, bar, edge, 2)
    oval(c, x, -55, 13, 13, v(c, -68, -42, light, shade), edge, 2)
    oval(c, x - 3, -60, 4, 3, '#fffff3')
    path(c, `M${x - 6} -29 v53`, undefined, '#fff8', 2)
  }
  text(c, bad ? '−5' : '×' + n, 0, -3, gold ? 64 : 57, gold ? '#fffde3' : '#fff', edge, 8)
  if (storm && gold) text(c, 'STORM', 0, -65, 25, '#fff578', edge, 6)
  c.restore()
}

export function rope(c: C, a: XY, b: XY, blue: boolean, s: number, t: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  at(c, a.x, a.y, s, Math.atan2(dy, dx))
  const w = len / s
  const d = new Path2D()
  d.moveTo(0, 0)
  d.quadraticCurveTo(w * 0.52, t, w, 0)
  const stroke = (col: string | CanvasGradient, l: number) => paint(c, d, undefined, col, l)
  c.save()
  c.translate(7, 9)
  stroke('#481f1350', 14)
  c.restore()
  stroke(blue ? '#072355' : '#611d24', 15)
  stroke(blue ? '#1464ce' : '#da2332', 11)
  c.save()
  c.translate(0, -2)
  stroke(blue ? '#70cbff' : '#ff7960', 4)
  c.restore()
  c.setLineDash([2, 8])
  stroke('#09122c44', 10)
  c.restore()
}

export function knot(c: C, x: number, y: number, s: number, t: number) {
  at(c, x, y, s)
  glow(c, 0, 0, 57 + 7 * Math.cos(t * 5), '#ff3c0e', 0.94)
  for (let i = 0; i < 6; i++) {
    c.rotate(1.0472)
    const phase = (t * 1.8 + i * 0.63) % 1
    box(c, -2, 15 + phase * 32, 4, 9 * (1 - phase) + 2, 2, '#fff65f')
  }
  oval(c, 0, 0, 16, 16, '#ff3920', '#fff2b1', 3)
  text(c, '!', 0, 0, 28, 'white', '#a52122', 3)
  c.restore()
}

function keepIcon(c: C, x: number, red: boolean) {
  const color = red ? '#ff313c' : '#1e85ff',
    edge = red ? '#852623' : '#174173'
  at(c, x, 0, 1)
  path(c, 'M0 -24 V-47 l18 6 l-18 6', color, edge, 3)
  path(
    c,
    'M-22 -25 H-13 V-18 H-4 V-25 H4 V-18 H13 V-25 H22 V-10 L18 -8 L23 23 H-23 L-18 -8 L-22 -10Z',
    v(c, -24, 22, red ? '#ff9981' : '#a9f2ff', color),
    edge,
    3,
  )
  path(c, 'M-7 22 V11 A7 7 0 0 1 7 11 V22', edge)
  box(c, -16, -10, 32, 4, 2, '#401d333f')
  c.restore()
}
export function header(
  c: C,
  x: number,
  y: number,
  s: number,
  level: number,
  red: number,
  blue: number,
  hp: number,
  flash: number,
  badge: string,
) {
  at(c, x, y, s)
  const panel = new Path2D(
    'M-111 -42 H111 Q129 -42 132 -27 C161 -19 161 23 132 27 Q129 42 111 42 H-111 Q-129 42 -132 27 C-161 21 -161 -21 -132 -27 Q-129 -42 -111 -42 Z',
  )
  c.save()
  c.translate(0, 6)
  paint(c, panel, '#47291e', '#27405a66', 8)
  c.restore()
  paint(c, panel, v(c, -42, 42, '#ffd28a', '#dc8849', '#9d4b24'), '#60301f', 8)
  paint(c, panel, undefined, '#ffe0a5', 4)
  c.save()
  c.scale(0.936, 0.79)
  paint(c, panel, v(c, -42, 42, '#b86631', '#e89958', '#be642e'), '#914219', 3)
  c.restore()
  for (const i of [-1, 1]) oval(c, 124 * i, 0, 6, 6, v(c, -6, 6, '#fff4ad', '#dc8638'), '#91451b', 2)
  text(c, 'STAGE ' + level, -13, 1, 48, '#fffbed', '#713416', 7, 182)
  path(c, 'M86 -5 L110 -5 L98 10 Z', '#ffefae', '#76371a', 4)
  const title = badge || 'CH ' + Math.ceil(level / 10)
  c.save()
  c.translate(0, Math.max(-44, 18 - y / s))
  const ribbon = badge === 'HARD' ? '#db2542' : badge === 'BOSS' ? '#8a32bc' : badge ? '#0f9856' : '#137cb0'
  box(c, -69, -17, 138, 34, 14, ribbon, '#ffed9b', 3)
  text(c, title, 0, 1, 27, '#fffbd6', '#392141', 3)
  c.restore()
  c.translate(0, 89)
  box(c, -159, -16, 318, 32, 10, '#ffdb88', '#704021', 4)
  box(c, -154, -12, 308, 24, 8, '#77371f')
  const split = clamp(red / Math.max(0.01, red + blue), 0, 1)
  const mid = mix(-150, 150, split)
  box(c, -150, -10, mid + 150, 20, 5, v(c, -10, 10, '#ff9284', '#ff373a', '#c01b32'))
  box(c, mid, -10, 150 - mid, 20, 5, v(c, -10, 10, '#8ef1ff', '#228afd', '#1143c7'))
  box(c, mid - 5, -15, 10, 30, 4, '#fff9b0', '#854117', 2)
  keepIcon(c, -163, true)
  keepIcon(c, 163, false)
  if (flash > 0) glow(c, 120, 0, 60, '#ff3930', flash)
  text(c, String(hp), 110, -1, 26, '#fff', '#13366a', 4)
  c.restore()
}
