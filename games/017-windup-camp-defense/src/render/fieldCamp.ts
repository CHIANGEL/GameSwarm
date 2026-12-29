import { type Ctx, brass, key, paint, tau } from './fieldPaint'

export function camp(c: Ctx) {
  const { path, line, oval, box, shadow, grad, glow } = paint(c)
  const edge = '#282637',
    wood = '#573120'
  function log(x: number, y: number, length: number, r: number, angle: number, green = false) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    const colors = green
      ? ['#d7cd83', '#8c9d68', '#4a6047', '#899061']
      : ['#eead58', '#b46935', '#824121', '#ab663b']
    const bark = grad(0, -r, 0, r, ...colors)
    oval(0, 0, r * 0.7, r, bark, wood, r * 0.16)
    box(-1, -r, length + 2, 2 * r, 2, bark, wood, r * 0.16)
    for (const k of [-0.6, 0.2, 0.53])
      line(
        'M1 ' + k * r + 'q' + length * 0.48 + ' ' + k * r * 0.3 + ' ' + length * 0.9 + ' 0',
        wood + '66',
        r * 0.11,
      )
    oval(length, 0, r * 0.85, r, grad(length - r, 0, length + r, 2, ...colors), wood, r * 0.16)
    oval(length + 1, -0.5, r * 0.58, r * 0.72, green ? '#708060' : '#efb977', wood, r * 0.1)
    oval(length + 1, 0, r * 0.32, r * 0.43, '', wood + 'ab', r * 0.105)
    if (r > 10) {
      for (const d of [5, length - 12]) {
        const strap = 'M' + d + ' ' + -r + 'q-10 ' + r + ' 0 ' + r * 2
        line(strap, wood, r * 0.35)
        line(strap, '#ad7140', r * 0.18)
      }
    }
    c.restore()
  }
  path('M31 337L63 291L271 288L302 319L273 355L226 368L133 392Z', '#50501f5c')
  oval(179, 365, 97, 24, glow(205, 369, 78, '#f4bf76', '#e5b567', '#d7bd6422'), undefined, 0, -0.15)
  for (let j = 0; j < 20; j++)
    oval(174 + Math.cos(j * 4) * j * 5, 367 + Math.sin(j * 2.27) * 18, (j % 7) + 1, 1.8, '#b8793d57')
  log(253, 294, 32, 13, 0.09)
  log(236, 281, 35, 12, 0.35)
  log(244, 263, 36, 12, 0.33, true)
  function stake(x: number, y: number, dx: number, dy: number) {
    oval(x + 2, y + 1, 10, 3, '#5233228c')
    const loop = 'M' + x + ' ' + (y - 6) + 'L' + dx + ' ' + dy
    line(loop, wood, 3.7)
    line(loop, '#f2d790', 1.6)
    c.save()
    c.translate(x, y)
    c.rotate(dx > x ? -0.29 : 0.4)
    box(-3, -18, 6, 19, 2, grad(-3, 0, 3, 0, '#f0b560', '#8c4528'), wood, 1.6)
    oval(0, -17, 3.8, 2.3, '#dfa462', wood, 1.3)
    box(-4.5, -10, 9, 4, 1, '#e0ba79', wood, 1.2)
    c.restore()
  }
  stake(24, 339, 58, 294)
  stake(286, 336, 245, 289)
  // Inside of the fly, groundsheet and folded blue entrance flaps.
  path(
    'M51 298L242 298L245 339L149 382L124 375L112 364L100 364L91 355L83 355L69 345L50 336Z',
    grad(76, 323, 164, 367, '#344585', '#212e66', '#3955a0'),
    edge,
    2,
  )
  path('M148 381L204 240L258 339L180 370Z', grad(201, 274, 213, 360, '#171a32', '#422839', '#985c30'), edge, 2.5)
  path('M181 368L194 323Q217 321 237 345Z', grad(210, 326, 212, 361, '#734422', '#d39c55'), '#482b23', 1.3)
  path(
    'M205 242L258 306L262 340L235 351Q219 330 205 265Q200 330 180 370L148 381L139 337Z',
    grad(164, 302, 253, 320, '#244283', '#6da8ee', '#284883', '#274887', '#588ce0'),
    edge,
    2.4,
  )
  path(
    'M205 268Q187 330 167 349L181 368Q195 339 205 268M208 270Q225 313 247 327L235 349Q217 310 208 270',
    grad(212, 285, 205, 357, '#3159a8', '#84bdfa', '#4f89d2'),
    '#233859',
    1.4,
  )
  line('M169 349Q190 327 201 289M210 280Q231 319 245 328L237 340', '#b7e2ff8c', 2)
  path(
    'M103 198Q153 228 205 236Q232 284 264 306L259 310Q231 301 205 257Q167 328 140 349Q96 330 43 305Q74 271 103 198Z',
    grad(77, 245, 193, 325, '#244891', '#437ed5', '#528feb', '#2553a1'),
    edge,
    2.7,
  )
  path('M104 203Q121 295 200 238Q109 225 104 203', grad(133, 213, 130, 266, '#3672bd', '#89bdfa'))
  path(
    'M103 209Q117 302 198 241Q122 329 103 209M67 283Q88 263 100 219Q91 270 67 283M121 320Q155 314 190 263Q164 309 134 332',
    '#96c4ff46',
  )
  path(
    'M54 301Q88 299 133 340L45 305M201 244Q162 319 137 339Q181 294 201 244M207 241Q229 282 260 306Q230 291 207 241',
    '#14357356',
  )
  line('M104 201Q143 223 203 237Q174 297 139 346M205 237Q231 282 260 304', '#a4d7ffaf', 2.8)
  line('M46 304Q87 320 140 346Q175 307 205 239', '#183269', 1.8)
  c.save()
  c.setLineDash([3, 4])
  line('M57 302Q97 320 138 341Q166 309 191 256', '#c6e4f984', 1)
  c.restore()
  for (const [x, y, a] of [
    [103, 199, -0.23],
    [204, 237, 0.26],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    box(-3, -11, 6, 13, 2, grad(-3, 0, 3, 0, '#faba62', '#7a391e'), wood, 1.6)
    oval(0, -10, 3, 1.9, '#dba460', wood, 1.3)
    c.restore()
  }
  stake(122, 402, 141, 346)
  for (const [x, y] of [
    [52, 301],
    [140, 344],
  ])
    oval(x, y, 3, 3, '#ffe58a', edge, 1.6)
  for (const [x, y] of [
    [65, 336],
    [80, 330],
    [91, 340],
    [102, 349],
  ])
    oval(x, y, 1.5, 3.5, '#eb9230', wood, 0.6, 0.21)
  oval(154, 230, 17, 10, '#1b224c6c')
  box(143, 218, 25, 16, 5, grad(142, 0, 169, 0, ...brass), wood, 2)
  oval(155.5, 220, 12.5, 6.7, '#ffdf6b', wood, 2)
  oval(155.5, 220, 7.5, 4.2, '#925227', wood)
  key(c, 155, 222, 1.62, 0.09, 0.96)
  // Enamel camp mug.
  shadow(160, 403, 17, 6)
  line('M167 391Q185 404 169 400', wood, 6)
  line('M167 391Q185 404 169 400', '#d8a55b', 3)
  box(146, 383, 24, 22, 7, grad(146, 0, 170, 0, '#67321f', '#b15d29', '#e0a253', '#813f23'), wood, 2)
  oval(158, 385, 12, 5, '#edbb7c', wood, 2)
  oval(158, 385, 9, 3, '#502519')
  line('M150 393L151 400M150 384Q155 380 160 382', '#ffe9a790', 1.6)
  // Charred logs and stone hearth.
  shadow(74, 389, 32, 11)
  for (let i = 0; i < 9; i++) {
    const x = 74 + Math.cos((i * tau) / 9) * 25,
      y = 386 + Math.sin((i * tau) / 9) * 10
    oval(x, y, 6.4, 5, glow(x - 2, y - 3, 9, '#f5c685', '#9a775b', '#695049'), wood, 1.4)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      dx = Math.cos(a) * 22,
      dy = Math.sin(a) * 10
    log(75, 382, Math.hypot(dx, dy), 5.8, Math.atan2(dy, dx))
  }
  oval(75, 379, 22, 7, '#9c361e', '#602819', 2)
}

export function fire(c: Ctx, t: number, theme: number) {
  const { glow, grad, path, oval } = paint(c)
  const pulse = Math.sin(t * 8.2) + Math.sin(t * 12.3) * 0.37
  const r = (theme === 4 ? 118 : theme === 3 ? 91 : 68) + pulse * 4
  oval(75, 368, r, r, glow(75, 368, r, '#ffdb44b3', '#ff841932', '#ff991000'))
  c.translate(75, 382)
  c.scale(1 - 0.035 * pulse, 1 + 0.061 * pulse)
  const bend = 4 * Math.sin(5.3 * t) + Math.sin(14 * t)
  path(
    `M0 1C-20 0 -23 -12 -15 -23Q-13 -27 -14 -34Q-8 -31 -9 -24C1 -33 ${bend - 8} -40 ${bend - 3} -48Q12 -36 9 -22Q14 -24 14 -30C28 -10 13 1 0 1Z`,
    grad(1, -42, 1, 0, '#ffad13', '#ff6214', '#ff9b07', '#ffdd35'),
    '#a93b15',
    1.9,
  )
  c.transform(1, 0, -bend * 0.035, 1, 0, 0)
  path(
    'M0 1Q-17 -1 -11 -20Q-8 -15 -6 -17Q2 -25 -3 -35Q8 -27 7 -14L12 -19Q15 -1 0 1',
    grad(0, -30, 0, 0, '#ff9e0c', '#ffdf30', '#fff89b'),
  )
  path('M0 0Q-10 -1 -5 -13L-3 -9Q1 -13 1 -19Q14 -2 0 0', '#fffbd0')
}
