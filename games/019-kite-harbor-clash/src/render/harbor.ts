type Ink = string | CanvasGradient
type Point = [number, number]

const tau = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** One static, opaque background. The caller owns the CSS pixel transform and cache. */
export function paintHarbor(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  xs: number[],
  s: number,
  chapter = 1,
): void {
  if (s <= 0 || w <= 0 || h <= 0) return
  c.save()
  c.scale(s, s)
  c.lineJoin = c.lineCap = 'round'
  const W = w / s,
    H = h / s
  const horizon = 0.239 * H,
    quay = 0.34 * H,
    deck = 0.747 * H
  const towers = xs.map((x) => x / s).sort((a, b) => a - b)
  const wide = Math.min(1, (W - 720) / 1000)
  // Keep Sunfish Bay's original palette, geometry and random sequence intact.
  const coral = chapter === 2, // Coral Keys
    jade = chapter === 3, // Jade Isles
    frost = chapter === 4, // Frost Fjord
    ember = chapter === 5 // Ember Strait
  const bay = !(coral || jade || frost || ember)
  const sunX = W * (bay ? 0.5 : frost ? 0.35 : 0.655)
  const skyColors = coral ? ['#309bf8', '#87d9ff', '#ffc1d6', '#fff0c1']
    : jade ? ['#149de0', '#53def4', '#cbffee', '#fffaca']
    : frost ? ['#446ad8', '#3aa4ee', '#9cdeff', '#ffe2fa']
    : ember ? ['#3979dd', '#927ad2', '#ff8893', '#ffba68', '#ffe890']
    : ['#28a6f7', '#3cb4fa', '#65cbff', '#aff0ff']
  const waterColors = coral ? ['#ffa6c2', '#fa94b5', '#7ddae7', '#51e4db', '#22c6d2', '#159ccc', '#306ebe', '#3950a3', '#293e8d']
    : jade ? ['#c3ffcd', '#6fdbb2', '#25cdab', '#19c7a4', '#0ab39a', '#028f8f', '#046380', '#104a6b', '#133f60']
    : frost ? ['#c3faff', '#85c5fc', '#70c9fd', '#52c6f3', '#369ce2', '#387acf', '#3457b5', '#1d418b', '#253575']
    : ember ? ['#ffed86', '#ffac60', '#f9817a', '#be6292', '#975aab', '#6949a4', '#433a89', '#293377', '#33245e']
    : ['#67d5fa', '#2faee8', '#26bcea', '#3fcedd', '#2cbad8', '#1d99cf', '#1578b8', '#105898', '#0f5285']
  let seed = 19
  function rand(a = 0, b = 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return mix(a, b, seed / 4294967296)
  }
  function stops(g: CanvasGradient, colors: string[]) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  const vert = (y: number, end: number, ...colors: string[]) =>
    stops(c.createLinearGradient(0, y, 0, end), colors)
  const horiz = (x: number, end: number, ...colors: string[]) =>
    stops(c.createLinearGradient(x, 0, end, 0), colors)

  function draw(p: Path2D, fill: Ink | null, stroke?: Ink, width = 1) {
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke(p)
    }
  }
  function shape(d: string, fill: Ink | null, stroke?: Ink, width?: number) {
    draw(new Path2D(d), fill, stroke, width)
  }
  function poly(pts: Point[], fill: Ink | null, stroke?: Ink, width = 1) {
    const p = new Path2D()
    for (const [x, y] of pts) p.lineTo(x, y)
    if (fill) p.closePath()
    draw(p, fill, stroke, width)
    return p
  }
  function oval(x: number, y: number, a: number, b: number, fill: Ink | null, stroke?: Ink, width = 1) {
    const p = new Path2D()
    p.ellipse(x, y, a, b, 0, 0, tau)
    draw(p, fill, stroke, width)
  }
  function rect(x: number, y: number, a: number, b: number, fill: Ink) {
    c.fillStyle = fill
    c.fillRect(x, y, a, b)
  }
  function glow(x: number, y: number, a: number, b: number, color: string) {
    c.save()
    c.translate(x, y)
    c.scale(a, b)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    rect(-1, -1, 2, 2, g)
    c.restore()
  }
  function place(x: number, y: number, a = 1, b = a) {
    c.save()
    c.translate(x, y)
    c.scale(a, b)
  }

  // Smooth cloud banks have a shared shadow, then individual sunlit lobes.
  function cloud(x: number, y: number, size: number, flip: number, opacity: number) {
    place(x, y, size * flip, size)
    c.globalAlpha = opacity
    const bank = new Path2D(
      'M-207 0 Q-211 -14 -182 -18 C-182 -42 -151 -56 -127 -47 C-118 -83 -90 -106 -54 -94 C-27 -175 78 -144 75 -71 C100 -88 132 -68 128 -45 Q157 -48 161 -25 C200 -27 224 5 182 6 Q143 6 99 13 Q67 18 20 12 C-37 19 -104 9 -134 8 Q-206 14 -207 0Z',
    )
    draw(bank, ember ? vert(-138, 14, '#fff598', '#ffa788', '#d972a1')
      : coral ? vert(-138, 14, '#fff', '#ffe3d6', '#f49ec4')
      : vert(-138, 14, '#fff', '#e5f7ff', '#bce7fc'))
    c.clip(bank)
    if (ember) c.globalAlpha *= 0.34
    for (const [cx, cy, r] of [
      [-78, -44, 54],
      [8, -76, 66],
      [103, -42, 36],
      [139, -21, 25],
      [-145, -18, 34],
      [-27, -31, 40],
      [63, -23, 32],
      [-93, -3, 32],
      [168, -7, 19],
      [114, 0, 21],
    ]) {
      const g = c.createRadialGradient(cx + r * 0.29, cy - r * 0.54, r * 0.14, cx, cy, r * 1.04)
      oval(cx, cy, r, r, stops(g, ['#ffffffed', '#f4fcffbb', '#def5ff00']))
      const ridge = vert(cy - r, cy + r * 0.21, '#ffffff8a', '#f8feff6a', '#f0fbff00')
      oval(cx, cy, r * 0.98, r, ridge)
    }
    draw(
      new Path2D(
        'M-223 2 Q-180 -36 -147 -22 Q-115 -66 -63 -21 Q-54 -35 -28 -23 Q8 -66 42 -30 Q78 -35 93 -17 Q161 -26 214 4 L215 21 H-223Z',
      ),
      vert(-43, 12, '#ffffffbf', '#daf4ff3d', '#93d4f08c'),
    )
    c.restore()
  }

  function island(x: number, width: number, height: number) {
    place(x, horizon, width / 300, height / 60)
    const land: Point[] = [
      [-150, 2],
      [-138, -6],
      [-126, -7],
      [-110, -18],
      [-91, -18],
      [-72, -32],
      [-57, -33],
      [-42, -47],
      [-25, -52],
      [-9, -44],
      [10, -45],
      [39, -24],
      [60, -21],
      [77, -29],
      [95, -24],
      [102, -15],
      [120, -12],
      [131, -5],
      [146, -4],
      [150, 2],
    ]
    poly(land, vert(-55, 4, '#64acc9', '#8acfe1'))
    for (let i = 1; i < land.length - 2; i++) {
      const [a, b] = land[i],
        [u, v] = land[i + 1]
      poly(
        [
          [a, b],
          [u, v],
          [a + rand(-24, 12), 1],
          [a - 21, 1],
        ],
        i % 3 ? '#d6ffff25' : '#257cb233',
      )
    }
    for (let i = 0; i < 52; i++) {
      const p = rand(-130, 130),
        t = 1 - Math.abs(p) / 146
      const r = rand(4, 13) * t
      oval(p, 1 - t * (10 + 6 * Math.sin(p * 0.055)), r * 1.55, r, '#59afae')
    }
    poly(
      [
        [-150, 2],
        [-109, -6],
        [-26, -19],
        [0, -13],
        [83, -11],
        [151, 2],
      ],
      '#5cb6b6',
    )
    for (let i = 0; i < 7; i++) {
      const p = rand(-90, 110),
        t = rand(2, 6)
      rect(p, -t - 3, t * 1.6, t, '#fff2cd')
      poly(
        [
          [p - 1, -t - 3],
          [p + t * 0.4, -t - 6],
          [p + t * 2, -t - 6],
          [p + t * 1.7, -t - 3],
        ],
        '#dc9477',
      )
    }
    rect(-152, -24, 304, 26, vert(-24, 2, '#8ceaff00', '#b1f5fbb5'))
    oval(0, 1, 151, 1.8, '#b5f3ff')
    c.restore()
  }

  function sky() {
    rect(0, 0, W, H, vert(0, horizon, ...skyColors))
    glow(W * 0.51, horizon, W * 0.49, horizon * 0.8, ember ? '#ffbf5975' : '#e6ffff6b')
    const z = horizon / 325
    if (frost) {
      // Delicate folds of aurora, high above the mountains.
      place(0, 0, W / 1000, horizon / 300)
      for (const y of [0, 42]) {
        c.translate(0, y)
        shape('M-4 -70H1010V16Q835 157 627 95T251 111Q101 197 -4 91Z',
          vert(0, 138, '#87ffd300', '#6effcf38', '#89ffdbcc'))
      }
      c.restore()
      for (let i = 0; i < W / 16; i++) {
        const x = rand(0, W), y = rand(0, horizon * 0.75)
        oval(x, y, 1.35, 1.35, '#ffffffc7')
        if (i % 7 === 0) {
          oval(x, y, 5, 0.75, '#fff')
          oval(x, y, 0.75, 7, '#fff')
        }
      }
    }
    const n = Math.ceil(W / (350 * z))
    for (let i = 0; i < n; i++) {
      const x = (W * (i + 0.5)) / n
      cloud(x, horizon - rand(3, 10), z * rand(0.32, 0.54), i % 2 ? 1 : -1, 0.85)
    }
    cloud(168 * z, horizon * 0.974, 0.42 * z, 1, 0.9)
    cloud(W - 168 * z, horizon * 0.977, 0.49 * z, -1, 0.94)
    cloud(31 * z, horizon * 0.96, (bay ? 0.87 : 0.55) * z, 1, 0.96)
    cloud(W - 15 * z, horizon * 0.95, (bay ? 1.13 : 0.69) * z, -1, 0.96)
    cloud(50 * z, horizon * 0.407, 0.595 * z, 1, 0.97)
    if (W > 1030) {
      cloud(W * 0.81, horizon * 0.55, 0.49 * z, -1, 0.92)
      cloud(W * 0.23, horizon * 0.76, 0.32 * z, 1, 0.79)
      for (let i = 1; i < W / 980; i++) {
        cloud((W * i) / Math.ceil(W / 980) + 105, horizon * 0.91, rand(0.38, 0.61) * z, 1, 0.9)
      }
    }
    // Leave a gap for the reflected sun and keep the far shore low.
    if (bay) {
      island(26, 277, 40)
      island(W - 11, 230, 33)
      if (W > 1060) {
        island(W * 0.28, W * 0.16, 34)
        island(W * 0.76, W * 0.195, 52)
      }
    } else {
      const r = Math.min(W * 0.053, horizon * (ember ? 0.18 : 0.115))
      const y = horizon * (ember ? 0.82 : 0.735)
      glow(sunX, y, 3.4 * r, 3.4 * r, ember ? '#ffd851' : '#ffffc4ed')
      oval(sunX, y, r, r, vert(y - r, y + r, '#fffff7', ember ? '#ffec69' : '#fffbcd'))
      for (const i of [-1, 1, 2]) ripple(sunX + i * r, y + 0.38 * i * r, r * 1.22, 3, '#fff9deb3')
    }
    for (const side of [1, -1]) {
      const x = side > 0 ? 0.118 * W : 0.9 * W
      for (let i = 0; i < (side > 0 ? 3 : 2); i++) {
        const a = (i ? 0.72 : 1) * z
        place(x + i * 20 * side * z, horizon * (side > 0 ? 0.56 : 0.35) + (i === 1 ? -9 : i * 5) * z, a, a)
        c.rotate(rand(-0.4, 0.4))
        draw(new Path2D('M-12 -4 Q-4 -5 0 .1 Q4 -6 12 -5 Q4 -3 0 3 Q-5 -3 -12 -4'), '#fff')
        c.restore()
      }
    }
  }

  // Taper the ends and break up the edges of a reflected band of color.
  function ripple(x: number, y: number, a: number, b: number, fill: Ink) {
    const p = new Path2D()
    p.moveTo(x - a, y)
    p.bezierCurveTo(x - a * 0.49, y + b * 0.4, x - a * 0.36, y - b, x, y - b * 0.67)
    p.quadraticCurveTo(x + a * 0.46, y - b * 1.07, x + a, y - b * 0.24)
    p.bezierCurveTo(x + a * 0.52, y - b * 0.35, x + a * 0.42, y + b * 0.82, x + a * 0.13, y + b * 0.61)
    p.bezierCurveTo(x - a * 0.29, y + b * 1.13, x - a * 0.4, y + b * 0.12, x - a, y)
    draw(p, fill)
  }

  function sea() {
    const water = c.createLinearGradient(0, horizon, 0, H)
    const levels = [0.239, 0.293, 0.346, 0.411, 0.485, 0.57, 0.69, 0.79, 1]
    levels.forEach((level, i) => water.addColorStop((level - 0.239) / 0.761, waterColors[i]))
    rect(0, horizon, W, H - horizon, water)
    if (bay) {
      glow(W * 0.49, horizon, W * 0.35, 145, '#d0ffff8d')
      glow(W * 0.5, quay + 58, W * 0.28, 155, '#159fce87')
      glow(0, quay + 100, W * 0.25, 165, '#88f6ca8c')
      glow(W, quay + 100, W * 0.25, 165, '#88f6ca8c')
      glow(W * 0.5, H * 0.51, Math.min(W * 0.57, 630), H * 0.24, '#63e4ef59')
      glow(W * 0.51, H * 0.34, Math.min(W * 0.19, 390), H * 0.119, '#7fe4ff66')
    } else {
      glow(sunX, horizon, W * 0.117, H * 0.196, ember ? '#ffeb48' : '#fffbd398')
      for (const x of [0, W])
        glow(x, H * 0.45, W * 0.28, H * 0.28, ember ? '#ff855c9c' : frost ? '#a0ffffc4' : '#a5ffbfaa')
    }
    rect(0, horizon, W, 2, vert(horizon, horizon + 2, '#d3faffaf', '#d3faff00'))
    // Perspective compresses both the wave spacing and the facets near the horizon.
    const colors = ['#0a568613', '#d5ffff14', '#d5fff819', '#79e9ed1c', '#05568511', '#dbffff14']
    for (let i = 0; i < (W * H) / 840; i++) {
      const t = rand() ** 1.57
      const y = horizon + t * (deck - horizon + 32)
      const size = 0.27 + Math.sqrt(t)
      const a = rand(8, 54) * size,
        b = rand(1.2, 6.8) * size * size
      const x = rand(0, W),
        color = colors[i % colors.length]
      ripple(x, y, a, b, color)
      if (i % 4 === 0) ripple(x + a * 0.4, y + b * 1.6, a * 0.35, b * 0.51, color)
    }
    for (let i = 0; i < W * 0.041; i++) {
      const t = rand()
      place(rand(0, W), mix(horizon + 20, deck - 12, t), rand(0.44, 1.3), 0.26 + t * 0.71)
      draw(
        new Path2D('M-36 2 Q-17 2 -6 -3 C6 0 9 4 20 1 L35 -1 Q17 4 11 4 Q6 6 -6 0 Q-21 5 -36 2'),
        i % 3 ? '#c3ffff4a' : '#d6ffff72',
      )
      c.restore()
    }
    // Pale, broken crests just inside the sheltered bay.
    for (let i = 0; i < W / 45; i++) {
      const x = rand(0, W),
        y = rand(quay + 94, deck - 25)
      place(x, y, rand(0.42, 1.25) * (i % 2 ? 1 : -1), rand(0.49, 1.14))
      draw(
        new Path2D(
          'M-53 3 Q-42 1 -33 2 C-21 4 -7 -7 0 -5 Q16 -2 23 1 T46 3 Q43 5 21 4 Q3 -4 -6 -2 Q-28 6 -34 4Z',
        ),
        '#aaf4ff43',
      )
      ripple(18, 8, 17, 1.44, '#c7f7ff45')
      c.restore()
    }
    // Broken path of sunlight, restricted to the upper bay.
    for (let i = 0; i < 265; i++) {
      const t = rand() ** 2
      const y = horizon + 3 + t * (quay - horizon) * 0.67
      const x = sunX + (rand() + rand() - 1) * (bay ? W * 0.28 + 98 : W * 0.16) * (1 - 0.62 * t)
      const a = rand(1, 10) * (0.88 + t)
      ripple(x, y, a, rand(0.38, 1.75), i % 4 ? (ember ? '#ffed7da6' : '#dcffff83') : '#ffffffde')
      if (i % 37 === 4) {
        glow(x, y, 20, 7, '#fefffdbf')
        oval(x, y, 0.75, 2.1, '#fff')
        oval(x, y, 4, 0.93, '#fff')
      }
    }
    for (let i = 0; i < W / 22; i++) {
      ripple(rand(0, W), rand(H * 0.968, H), rand(9, 42), rand(1.8, 5.5), i % 2 ? '#73cced27' : '#022d581c')
    }
  }

  // The distant headlands are drawn in local coordinates at the waterline.
  // Reverse the smaller headland to frame the bay without mirroring the whole scene.
  function palm(x: number, y: number, z: number) {
    place(x, y, z)
    shape('M-6 1Q8 -31 -1 -61Q16 -34 3 1Z', '#b96756', '#99425b', 1.6)
    shape('M-3 -1Q9 -28 1 -56', null, '#ffd288', 2.7)
    for (const angle of [-1.96, 1.72, -1.05, 0.87, -0.24]) {
      place(0, -57)
      c.rotate(angle)
      shape('M0 3Q-12 -23 10 -43L9 -26L6 -23L9 -23Q12 -10 0 3',
        horiz(-6, 10, '#167e83', '#42bf87', '#95dc68'), '#278b7c', 1)
      shape('M0 0Q-2 -18 8 -38', null, '#ceee7c', 1.3)
      c.restore()
    }
    for (const u of [-4, 3]) oval(u, -53, 4, 5, '#b95347')
    c.restore()
  }

  function canopy(x: number, y: number, z: number) {
    place(x, y, z)
    shape('M-43 4Q-47 -8 -30 -11Q-26 -25 -10 -21Q5 -38 23 -18Q40 -21 40 -6Q56 1 39 5Q14 13 -43 4',
      vert(-28, 9, '#edfb80', '#77d742', '#149867', '#107978'))
    shape('M-39 -5Q-37 -12 -27 -10Q-25 -24 -10 -20Q7 -37 22 -17Q8 -23 1 -14Q-7 -16 -15 -9Q-26 -13 -39 -5', '#e2ff8a')
    for (let i = 0; i < 8; i++) oval(rand(-29, 31), rand(-12, 1), rand(2, 6), 2.8, '#bcf35877')
    c.restore()
  }

  function headland() {
    if (coral) {
      // A naturally eroded arch with a scalloped pink limestone roof.
      shape('M-164 1L-141 -11L-116 -13L-110 -44L-88 -56L-79 -84Q-36 -108 1 -90L26 -92L56 -75L61 -55L86 -40L95 -14L129 -10L155 2H33L27 -10C44 -56 -29 -78 -40 -31L-35 -14L-41 2Z',
        vert(-91, 1, '#ffddae', '#ff8d89', '#d96085', '#b86892'), '#db6d87', 2)
      shape('M-140 -9L-97 -15L-92 -51L-66 -66L-71 -46L-60 -32L-74 -21L-64 -2Z M34 -4Q62 -46 23 -59L57 -51L68 -25L55 0Z', '#983d7766')
      shape('M-110 -40L-89 -57L-81 -84Q-40 -111 1 -91L24 -93L57 -75L35 -76L20 -68L-9 -78L-49 -70L-65 -52Z', '#ffcd9b')
      shape('M-104 -38L-84 -49L-88 -25M-25 -69L-4 -70L10 -62M69 -39L81 -34L87 -15', null, '#ffc799', 3)
      for (const x of [-68, -36, -8, 14]) canopy(x, -86 - 8 * Math.cos(x * 0.052), 0.45)
      palm(8, -90, 0.67)
      palm(-101, -16, 0.56)
      shape('M-181 2Q-143 -14 -106 -9Q-84 -19 -60 -9L-23 2M22 2Q54 -12 89 -7Q134 -16 164 2', '#ffdd9e')
    } else if (jade) {
      shape('M-174 2L-144 -11L-124 -59L-94 -69L-85 -120L-58 -137L-16 -146L16 -126L29 -75L56 -83L80 -60L89 -25L128 -14L150 2Z',
        horiz(-135, 94, '#239490', '#15756c', '#34ae78', '#5fce75'), '#229481', 2)
      shape('M-101 -20L-83 -97L-61 -127L-73 -71L-66 -43L-49 -132L-32 -126L-47 -2Z M1 -132L21 -90L16 -49L34 -69L51 -46L48 -2H-7Z', '#10647194')
      shape('M-30 -130L-20 -132L-30 -30L-40 -5ZM64 -64L75 -54L85 -20L63 -41Z', '#bdff827d')
      for (const [x, y, z] of [[-114,-56,0.54],[-76,-118,0.59],[-39,-133,0.9],[-6,-126,0.72],[50,-72,0.78],[-62,-61,0.56],[28,-49,0.62]]) canopy(x,y,z)
      shape('M-26 -125Q-8 -113 -15 -63L-23 1H15Q10 -47 6 -72Q2 -123 -12 -126Z M45 -69L41 -3H58L54 -69Z',
        vert(-126, 0, '#ffffff', '#5be6e7', '#e1ffff'))
      shape('M-21 -123Q-5 -110 -18 -7M-9 -122Q-1 -111 -1 -59M50 -65L47 -24', null, '#fff', 3)
      for (let i = 0; i < 15; i++) oval(rand(-28, 53), rand(-9, 0), rand(7, 18), rand(4, 10), '#ceffffb3')
      for (const x of [-119,-81,-58,84,117]) canopy(x, -4, 0.8)
    } else if (frost) {
      shape('M-182 1L-132 -39L-113 -57L-98 -54L-66 -96L-58 -93L-12 -151L9 -129L17 -109L33 -117L67 -70L81 -75L106 -40L126 -32L159 1Z',
        vert(-148, 0, '#adceff', '#639be8', '#437cd0', '#75ceea'))
      shape('M-122 -16L-65 -94L-69 -67L-19 -127L-55 -32L-79 -24L-75 -41ZM-28 -6L0 -106L35 -57L20 -52L74 -5Z M64 -66L84 -63L107 -18Z', '#3749a26e')
      shape('M-130 -39L-113 -57L-98 -55L-66 -96L-58 -93L-12 -151L9 -129L17 -109L33 -117L68 -70L81 -75L113 -30L74 -58L68 -42L32 -92L39 -60L0 -108L-7 -84L-15 -93L-50 -53L-36 -90L-76 -58L-71 -75Z',
        vert(-152, -44, '#fffdfc', '#f8ffff', '#b4faff'))
      shape('M-12 -151L-47 -86L-29 -95L-59 -53L-21 -80L-26 -62L0 -108L-12 -123Z M32 -117L17 -109L39 -60L32 -92L62 -49Z', '#96c0f6')
      shape('M-170 1L-81 -20L-49 -11L-3 -31L23 -16L42 -17L71 -7L103 -19L169 2Z', '#b8f0ff')
      for (let i = 0; i < 17; i++) pine(rand(-132, 141), 0, rand(0.14, 0.37))
    } else {
      // The rim, lava channels and reflected light all follow the cone.
      glow(0, -106, 128, 99, '#ffab28')
      for (let i = 0; i < 8; i++) {
        const r = 12 + i * 2
        oval(-i * i * 1.76, -109 - i * 8, r * 1.5, r, vert(-112-i*8-r,-107-i*8+r,'#a45b9688','#ffab8bc9'))
      }
      shape('M-202 2L-118 -27L-77 -55L-54 -76L-33 -108L27 -108L61 -71L72 -68L89 -46L128 -22L196 2Z',
        vert(-106, 0, '#893555', '#883670', '#5c4280'))
      shape('M-176 0L-97 -33L-132 -6L-46 -63L-64 -22L-21 -52L-12 -101L19 -50L37 -13L27 -46L104 -10L56 -57L123 -18L172 0', '#41285d7d')
      shape('M29 -105L57 -73L70 -67L85 -47L143 -14L90 -33L60 -58L53 -54Z', '#ff9574bb')
      const streams = 'M-33 -106L-53 -73L-61 -68L-66 -49L-99 -27L-107 -12L-145 2M-15 -104L-23 -71L-11 -63L-30 -43L-26 -29L-65 1M13 -103L38 -61L58 -50L67 -23L108 1'
      for (const [width, color] of [[17,'#ff480d5e'],[9,'#ff7131'],[3.5,'#ffe17b']] as const)
        shape(streams,null,color,width)
      oval(-2, -106, 34, 7, '#fff583', '#ff7320', 4)
      glow(-2, -106, 73, 40, '#ffef65')
      for (let i = 0; i < 23; i++) {
        const x = rand(-46, 51)
        oval(x, -115 - rand(3, 54) + Math.abs(x) * 0.23, rand(1, 3), rand(2, 5), i%2 ? '#ffe673' : '#ff873a')
      }
    }
    oval(-4, 2, 172, 3, ember ? '#ffe383' : '#cdffff')
  }

  function pine(x: number, y: number, z: number) {
    place(x, y, z)
    rect(-5, -21, 10, 22, '#535585')
    for (let i = 0; i < 3; i++) {
      place(0, -16 - i * 21, 1 - i * 0.16)
      shape('M-33 0Q-15 -15 0 -50Q16 -17 33 0Q20 12 -33 0', '#257499', '#2e5e8d', 1.7)
      shape('M-28 -6Q-12 -26 -2 -51Q1 -55 5 -43L26 -9L15 -12L17 -6L1 -11L-14 -4L-13 -10Z',
        horiz(-24, 22, '#a5d9ff', '#e2fcff', '#fff'))
      c.restore()
    }
    c.restore()
  }

  function skyline() {
    // Hazy silhouettes behind the two nearer islands. Keep a gap for the sun.
    const mist = coral ? '#cb70a5' : jade ? '#299d8c' : frost ? '#6a89d7' : '#a45280'
    const n = Math.ceil(W / 115)
    for (let i = 0; i <= n; i++) {
      const x = i * W / n
      if (Math.abs(x - sunX) < 0.09 * W) continue
      const ht = rand(28, 91) * (coral ? 0.53 : 1)
      place(x, horizon, rand(0.7, 1.4), ht / 100)
      shape(jade ? 'M-91 0L-40 -26L-30 -84Q-21 -109 13 -92L32 -81L42 -24L99 1'
        : 'M-131 0L-64 -39L-53 -34L-6 -100L37 -57L52 -65L95 -24L151 1',
        vert(-96, 0, mist + '99', mist + '35'))
      c.restore()
    }
    const edge = towers[0] ?? W * 0.19
    const open = edge > 340
    // On phones a tall silhouette reads best in the space between two flags.
    const gap = (edge + W * 0.5) / 2
    const hero = open ? edge * 0.45 : gap
    const size = Math.min(horizon / (ember ? 426 : 366), W / 818, 1.12)
    for (const side of [-1, 1]) {
      const a = side === 1 ? size : size * (open ? 0.7 : 0.59)
      const u = side === 1 ? hero : W - (open ? edge * 0.35 : 14)
      const x = frost ? W - u : u
      const y = horizon + a * 11
      for (let i = 0; i < 52; i++) {
        const v = rand(-127, 132)
        ripple(x + v * a, y + a * rand(3, 43), rand(7, 36) * a, rand(0.9, 4.7),
          ember && i % 4 === 1 ? '#ffdf78aa' : mist + '47')
      }
      place(x, y, a * side, a)
      headland()
      c.restore()
    }
  }

  function sailboat(x: number, y: number, size: number) {
    place(x, y, size)
    for (let i = 0; i < 9; i++)
      ripple(rand(-4, 4), i * 1.9, rand(4, 16), 1.6, i < 3 ? '#2c77a2a6' : '#ffffff60')
    oval(0, 0.1, 26, 0.87, '#c5f3ff')
    draw(new Path2D('M-18 -7 Q3 -4 18 -7 L12 0 L-12 0Z'), '#a3755a', '#86695f', 0.8)
    poly(
      [
        [-16, -5],
        [13, -3],
        [17, -6],
      ],
      '#eab57d',
    )
    poly(
      [
        [1, -39],
        [1, -6],
      ],
      null,
      '#785e51',
      1.4,
    )
    draw(new Path2D('M-1 -36 Q-15 -21 -16 -10 L-1 -8Z'), horiz(-16, -1, '#c7e6f4', '#fffdf4', '#fff9ed'))
    draw(new Path2D('M3 -34 Q9 -18 15 -9 L3 -10Z'), horiz(3, 15, '#c1e5f3', '#f1ffff'))
    poly(
      [
        [1, -39],
        [10, -37],
        [1, -35],
      ],
      '#ec7250',
    )
    c.restore()
  }

  // A cut-stone face follows the projected edge of the quay or island.
  function masonry(a: Point, b: Point, depth: number, block: number, warm = false) {
    const [x, y] = a,
      dx = b[0] - x,
      dy = b[1] - y
    const count = Math.max(1, Math.round(Math.hypot(dx, dy * 1.7) / block))
    const dark = warm ? '#955c3d' : '#605551'
    const runs = warm
      ? ['#d5a470', '#e3b57f', '#edc38d', '#d7ab79']
      : ['#b8a893', '#c0b4a0', '#d0bea5', '#bdad9b']
    const rows = Math.max(1, Math.round(depth / 17)),
      size = depth / rows
    place(x, y)
    c.transform(1, dy / dx, 0, 1, 0, 0)
    rect(0, 0, dx, depth, dark)
    const span = dx / count
    for (let row = 0; row < rows; row++) {
      const v = row * size
      const offset = row % 2 ? 0.49 : 0
      for (let i = 0; i < count + offset; i++) {
        const l = Math.max(0, (i - offset) * span),
          r = Math.min(dx, (i + 1 - offset) * span)
        const p = new Path2D()
        p.roundRect(l + 0.51, v + 0.46, r - l - 1.02, size - 0.92, Math.min(2.8, span * 0.11))
        draw(p, runs[Math.floor(rand(0, 4))])
        poly(
          [
            [l + 1, v + size - 2],
            [r - 2, v + size - 3],
            [r - 0.7, v + size - 1],
            [l + 2, v + size - 1],
          ],
          '#5e413b38',
        )
        poly(
          [
            [l + 1.3, v + size * 0.68],
            [l + 1.3, v + 2],
            [r - 2, v + 1.3],
            [l + 2.3, v + 3.1],
          ],
          '#fff8d98f',
        )
        if (r - l > 12 && rand() > 0.49) {
          const u = rand(l + 5, r - 4)
          oval(u, v + size * 0.62, 1.9, 1, '#684c393b')
          oval(u + 2.7, v + size * 0.48, 0.78, 0.7, '#684c393b')
        }
      }
    }
    if (!warm) rect(0, 0, dx, depth, vert(0, depth, '#28334500', '#35343d24', '#30384681'))
    if (dy < -3) rect(0, 0, dx, depth, '#42384735')
    c.restore()
    poly([a, b], null, '#fff1c7', 1.65)
    poly(
      [
        [x, y + depth],
        [b[0], b[1] + depth],
      ],
      null,
      dark,
      1.4,
    )
  }

  function crate(x: number, y: number, d: number) {
    place(x, y, d / 30)
    const line = '#704025'
    oval(-5, 0, 24, 5, '#67382151')
    poly(
      [
        [-17, -27],
        [-6, -33],
        [17, -30],
        [7, -24],
      ],
      '#f4bc70',
      line,
      1.2,
    )
    poly(
      [
        [7, -24],
        [17, -30],
        [17, -6],
        [7, 0],
      ],
      '#94502e',
      line,
      1.2,
    )
    poly(
      [
        [-17, -27],
        [7, -24],
        [7, 0],
        [-17, -3],
      ],
      '#b77038',
      line,
      1.4,
    )
    c.transform(1, 0.125, 0, 1, -17, -27)
    for (let i = 4; i < 22; i += 5) rect(i, 1, 1, 22, '#6c392788')
    poly(
      [
        [2, 2],
        [22, 22],
      ],
      null,
      '#743d21',
      5,
    )
    poly(
      [
        [2, 2],
        [22, 22],
      ],
      null,
      '#d9964b',
      3.4,
    )
    const trim: Point[] = [
      [2, 22],
      [2, 2],
      [22, 2],
      [22, 22],
      [2, 22],
      [22, 2],
    ]
    poly(trim, null, '#834927', 4.6)
    poly(trim, null, '#e2a25d', 3)
    rect(1, 0, 22, 1, '#ffdc93')
    for (const i of [2, 22]) for (const j of [2, 22]) oval(i, j, 0.8, 0.8, line)
    c.restore()
  }

  function barrel(x: number, y: number, z: number) {
    place(x, y, z)
    oval(-6, 0, 18, 4, '#5c321f5e')
    draw(
      new Path2D('M-12 -26 Q-16 -13 -12 -3 C-9 2 9 2 12 -3 Q16 -13 12 -26Z'),
      horiz(-14, 14, '#73472d', '#b26738', '#d89451', '#95562c'),
      '#6b432b',
      1.2,
    )
    for (const x of [-8, -3, 3, 8]) {
      const p = new Path2D()
      p.moveTo(x, -24)
      p.quadraticCurveTo(x * 1.23, -14, x, -2)
      draw(p, null, '#653622aa', 0.87)
    }
    for (const y of [-22, -9]) {
      const p = new Path2D()
      p.moveTo(-13, y)
      p.bezierCurveTo(-8, y + 5, 8, y + 5, 13, y)
      draw(p, null, '#493736', 4)
      draw(p, null, horiz(-13, 13, '#66615a', '#b5afa1', '#635653'), 2.4)
    }
    oval(0, -26, 12, 3.8, '#e9ad65', '#6a3f2a', 1)
    oval(0, -26, 9, 2.4, '#ac6a3a', '#fff0ac', 0.85)
    c.restore()
  }

  function rock(x: number, y: number, z: number) {
    place(x, y, z)
    oval(-1, 1, 12, 2.4, '#995a3538')
    draw(
      new Path2D('M-9 -1 Q-9 -5 -3 -8 Q5 -10 9 -3 L8 0 Q3 3 -9 -1'),
      vert(-7, 1, '#ebc899', '#ab8461'),
      '#98684b',
      0.9,
    )
    poly(
      [
        [-7, -3],
        [-2, -7],
        [3, -7],
        [0, -5],
      ],
      '#fff2cd',
    )
    c.restore()
  }

  function beach(length: number, right: boolean) {
    const drop = Math.min(1.26, H / 1240)
    const path = new Path2D()
    path.moveTo(-5, -4)
    path.lineTo(length - 31, -3)
    path.bezierCurveTo(length - 32, 27, length - 16, 41, length * 0.82, 49)
    path.bezierCurveTo(length * 0.53, 57, length * 0.68, 76, length * 0.37, 81)
    path.quadraticCurveTo(length * 0.17, 82, -5, 98)
    path.closePath()
    place(0, 0, 1, drop)
    glow(16, 57, length + 87, 97, '#a7fcccaf')
    for (const [v, ink] of [
      [19, '#b0ffed57'],
      [10, '#cefff579'],
      [6, '#fffde2'],
      [2, '#e7bf89'],
    ] as const) {
      place(0, v)
      draw(path, ink)
      c.restore()
    }
    draw(path, vert(33, 94, '#d89656', '#ffd993', '#fff0bc'))
    for (let i = 0; i < length * 0.36; i++) {
      const x = rand(0, length * 0.84),
        y = rand(43, 81 - 36 * (x / length) ** 2)
      oval(x, y, rand(0.5, 2.4), rand(0.4, 1), i % 3 ? '#ac683832' : '#ffffdd94')
    }
    for (let i = 0; i < length * 0.09; i++) {
      const x = rand(0, length * 0.8)
      const y = 98 - (56 * x) / length + rand(6, 14)
      ripple(x, y, rand(2, 10), rand(0.6, 1.6), '#efffffbc')
    }
    c.restore()
    rock(length * 0.45, 55 * drop, 0.46)
    rock(length * 0.52, 53 * drop, 0.27)
    if (right) rock(length * 0.21, 62 * drop, 0.82)
    else {
      place(Math.min(61, length * 0.23), 65 * drop, 1.14, 0.84)
      c.rotate(-0.32)
      const star: Point[] = []
      for (let i = 0; i < 10; i++) {
        const d = i % 2 ? 6 : 13,
          a = (i * tau) / 10
        star.push([d * Math.cos(a), d * Math.sin(a)])
      }
      poly(star, '#ee8850', '#af5932', 1.7)
      for (let i = 0; i < 10; i += 2)
        poly(
          [
            [0, 0],
            [star[i][0] * 0.69, star[i][1] * 0.69],
          ],
          null,
          '#ffbc71',
          1.9,
        )
      c.restore()
    }
    if (length > 220) {
      rock(length * 0.6, 46, 0.83)
      rock(length * 0.65, 48, 0.5)
    }
  }

  // A low shelf at the water's edge. Stretch the rock, never the props on it.
  function shelf(x: number, y: number, radius: number, z: number) {
    const rim = coral ? '#b24e78' : jade ? '#176d62' : frost ? '#448ecd' : '#502950'
    const cap = coral ? ['#ffab96', '#ffd1af', '#fff2cb']
      : jade ? ['#3aab58', '#80cd45', '#b7ed70']
      : frost ? ['#bee8ff', '#ffffff', '#daffff'] : ['#9c4763', '#6f3b58', '#55344e']
    const face = coral ? ['#e38489', '#fa988d', '#ffbe9b']
      : jade ? ['#244f59', '#478775', '#84ae7b']
      : frost ? ['#4f88d9', '#62eaff', '#a4faff'] : ['#382549', '#43305c', '#8e385b']
    place(x, y, radius / 100, z)
    glow(0, 6, 155, 43, ember ? '#fd6531c4' : coral ? '#7bffdec4' : '#56f2e880')
    oval(0, 3, 103, 15, '#05275945')
    oval(0, 2, 104, 13, null, '#edffffbc', 2)
    for (let i = 0; i < 21; i++) {
      ripple(rand(-106, 106), rand(12, 32), rand(4, 23), rand(1, 4), i % 3 ? rim + '66' : '#ffffff80')
    }
    const side = 'M-98 -25L99 -26L96 -12L81 -4L55 -1L41 8L-9 11L-24 7L-43 9L-80 4L-97 -6Z'
    shape(side, vert(-26, 11, ...face), rim, 1.5)
    shape('M-96 -22L-77 -18L-80 3L-96 -6ZM-35 -12L-23 7L-43 8ZM52 -24L81 -19L81 -5L55 -1L41 7Z', rim + '87')
    shape('M-66 -21L-49 -16L-57 1ZM-16 -15L6 -10L-1 9ZM21 -17L37 -22L18 6Z', '#ffffff3d')
    shape('M-98 -25L-75 -38L-27 -41L7 -49L68 -44L99 -26L87 -19L55 -16L43 -10L-7 -8L-23 -12L-40 -9L-77 -14Z',
      vert(-46, -9, ...cap), frost ? '#fdffff' : rim, 1.5)
    if (coral) {
      shape('M-104 -18Q-82 -8 -42 -8Q-33 -12 -17 -8Q32 -3 52 -12Q97 -19 98 -26Q106 -10 87 -4Q61 -2 41 8Q8 16 -38 10Q-109 10 -104 -18',
        vert(-20, 10, '#ffac90', '#ffa1a5', '#ffd5c6'), '#fff7eb', 3.5)
    } else if (ember) {
      const cracks = 'M-100 -21L-82 -13L-41 -7L-26 -12L-6 -7L41 -10L54 -16L86 -19L98 -25M-27 -11L-22 7M41 -9L39 8'
      shape(cracks, null, '#ff622e', 5)
      shape(cracks, null, '#ffdb5c', 2)
    } else shape('M-76 -16L-41 -11L-23 -14L-7 -10L42 -12L54 -18L83 -20', null, frost ? '#fff' : '#e3ff83', 3)
    for (let i = 0; i < 23; i++) {
      oval(rand(-77, 76), rand(-34, -18), rand(0.8, 3), rand(0.7, 1.6), i % 2 ? rim + '35' : '#fffdd052')
    }
    c.restore()
  }

  function seaFan(x: number, y: number, z: number) {
    place(x, y, z)
    const branches = 'M0 0Q5 -18 -4 -32T-4 -80M-6 -25Q-36 -28 -33 -61M-30 -37Q-52 -36 -53 -57M-12 -52Q-21 -64 -19 -75M1 -13Q27 -20 23 -43Q18 -57 30 -70M24 -33Q48 -33 44 -56M24 -44Q10 -50 12 -67'
    shape(branches, null, '#ab3968', 12)
    shape(branches, null, vert(-78, 0, '#ffa88f', '#ff636b', '#df3f75'), 8.7)
    for (const [u, v] of [[-4,-80],[-33,-61],[-53,-57],[-19,-75],[30,-70],[44,-56],[12,-67]]) {
      oval(u, v, 4.6, 5.1, '#ffb895')
      oval(u, v - 2, 2.9, 1.7, '#fff2be')
    }
    for (const u of [-17, 10, 29]) {
      const v = u === 10 ? -35 : -20
      place(u, -2)
      c.rotate(u / 66)
      shape(`M-9 2L-11 ${v}H11L9 2Q0 9 -9 2`, horiz(-10,10,'#e37232','#ffc74c','#ffec80'), '#c05646', 2)
      oval(0, v, 10, 5, '#c45943', '#ffe996', 3)
      c.restore()
    }
    c.restore()
  }

  function pearl(x: number, y: number, z: number) {
    place(x, y, z)
    oval(0, 0, 47, 6, '#943c6869')
    for (let i = -3; i <= 3; i++) {
      place(0, -5)
      c.rotate(i * 0.31)
      shape('M-6 0L-13 -42Q-12 -66 3 -62Q15 -62 13 -43L7 0Z',
        vert(-64, 0, '#ffe798', '#ff91ac', '#de5e96', '#993779'), '#ad4f88', 2)
      shape('M-10 -44Q-9 -65 7 -57', null, '#fff6c7', 3)
      c.restore()
    }
    oval(0, -10, 43, 12, '#9f4185', '#ef749c', 3)
    const lustre = c.createRadialGradient(-6, -33, 1, 0, -25, 22)
    oval(0, -25, 20, 20, stops(lustre, ['#fff', '#fffbe6', '#aedaff', '#c495dc']), '#fff0e3', 1.7)
    oval(6, -34, 3, 3, '#fff')
    shape('M-45 -13Q-7 1 45 -13Q36 7 0 6Q-36 6 -45 -13',
      vert(-11, 7, '#fffcbd', '#ffa580', '#e96088'), '#c75473', 2)
    c.restore()
  }

  function lotus(x: number, y: number, z: number, flower: boolean) {
    place(x, y, z)
    oval(0, 4, 52, 16, '#064f6080')
    oval(0, 2, 53, 16, null, '#bcfff18a', 2)
    shape('M0 0L-47 4C-75 -21 46 -25 49 -4Q50 14 3 14Q-18 16 -34 10Z',
      vert(-13, 15, '#2cb258', '#6ed54e', '#b0e865'), '#176e56', 2)
    shape('M-27 10Q32 21 45 2M-4 0L20 -9M3 2L27 7', null, '#deff94', 1.5)
    oval(-22, -4, 4, 2, '#e6fff5')
    if (flower) {
      for (const i of [0, -1, 1, -2, 2]) {
        place(0, 0, 1, i === 0 ? 1 : 0.88)
        c.rotate(i * 0.57)
        shape('M0 0Q-21 -17 0 -43Q21 -17 0 0',
          vert(-42, 0, '#ff4687', '#ff9eae', '#fff8cc'), '#d54d80', 1.7)
        shape('M-6 -17Q-7 -25 -1 -35', null, '#ffedde', 2)
        c.restore()
      }
      oval(0, -4, 10, 5, '#ffdd5d', '#fff3a9', 2)
    }
    c.restore()
  }

  function pavilion(x: number, y: number, z: number) {
    place(x, y, z)
    oval(0, 0, 54, 9, '#144c4a66')
    rect(-42, -7, 84, 7, '#fdc46e')
    for (let i = 0; i < 2; i++) {
      place(0, -6 - i * 43, 1 - i * 0.25)
      rect(-33, -41, 66, 40, '#723947')
      rect(-27, -32, 54, 29, '#ffaf54')
      for (const u of [-35, -14, 9, 29]) {
        rect(u, -38, 6, 37, '#b8462b')
        rect(u, -38, 2, 37, '#ff8261')
        rect(u - 1, -6, 8, 4, '#ffdd66')
      }
      shape('M-62 -47Q-38 -38 -8 -70H8Q38 -38 62 -47L47 -34L0 -30L-47 -34Z',
        vert(-70,-33,'#133753','#1f7978','#46b996'), '#154f56', 2.4)
      shape('M-61 -46Q-45 -30 0 -32Q45 -30 61 -46', null, '#ffcf53', 3)
      for (const u of [-43, 43]) oval(u, -28, 4, 6, '#ff6447', '#fec641', 1.6)
      c.restore()
    }
    shape('M-6 -101L0 -124L6 -101Z', '#ffcf54', '#ad5b25', 1.5)
    oval(0, -105, 5.7, 6, '#ffec70')
    c.restore()
  }

  function penguin(x: number, y: number, z: number, flip: number) {
    place(x, y, flip * z, z)
    oval(0, 0, 28, 6, '#4e8fda80')
    for (const u of [-11, 11]) oval(u, 0, 10, 4, '#ffa332', '#bb6738', 1.5)
    shape('M-22 -32C-21 -76 18 -76 20 -39Q34 -18 31 -14Q28 -11 22 -16Q18 3 -3 -1Q-22 -1 -22 -19Q-32 -10 -32 -18Z',
      horiz(-23, 20, '#1b3573', '#33579c', '#172e63'), '#172e63', 2)
    shape('M-11 -33C-14 -57 5 -54 6 -45C12 -54 21 -49 17 -32Q28 -3 4 -3Q-24 -3 -11 -33', '#f9ffff')
    for (const u of [0, 14]) oval(u, -39, 2.3, 3.5, '#132555')
    shape('M1 -32Q8 -39 16 -32L8 -27Z', '#ffab2a', '#b76737', 1.3)
    oval(-7, -32, 4.4, 2.4, '#ffadac')
    c.restore()
  }

  function spire(x: number, y: number, z: number) {
    place(x, y, z)
    const line = frost ? '#538bd1' : '#48254a'
    const edge = frost ? '#d6feff' : '#ff8c55'
    shape('M-25 -3L-22 -80L-6 -100L19 -94L27 -16L20 -6L1 2Z',
      vert(-96, 0, ...(frost ? ['#e3ffff','#6bdffa','#4783de'] : ['#9a4162','#452754','#793255'])), line, 2)
    shape('M-25 -3L-22 -80L1 -72L1 2Z', frost ? '#5699e4' : '#311d46')
    shape('M-22 -80L-6 -100L19 -94L1 -72Z', frost ? '#f7ffff' : '#be5a58', edge, 2)
    if (frost) {
      shape('M-21 -76L2 -68L15 -83L-1 -29ZM6 -28L17 -67L18 -54Z', '#a8eeff')
      shape('M-7 -99L9 -40L17 -92M-23 -75L-15 -20L-24 -2Z', '#ffffffb0')
    } else {
      shape('M-22 -80L2 -71L6 -54L2 -34L7 -20', null, '#f96337', 3.5)
      shape('M-20 -81L2 -73L5 -53', null, '#ffcd57', 1.8)
    }
    c.restore()
  }

  function basalt(x: number, y: number, z: number) {
    place(x, y, z)
    for (const [u, v, a] of [[-30, -9, 0.79], [0, -7, 1.07], [25, -4, 0.63], [-19, 1, 0.42]]) spire(u, v, a)
    shape('M-7 -40L8 -55L22 -35L23 -14L42 -1L82 11L69 17L24 16L10 4Z',
      vert(-54, 14, '#ff5026', '#ffe051', '#ff6c34'), '#ff7430', 2)
    shape('M7 -49L14 -30L13 -12L28 5L57 12', null, '#fff59e', 4)
    glow(38, 9, 77, 36, '#ff882796')
    for (let i = 0; i < 16; i++) {
      const v = rand(-41, 4)
      oval(47 - v * 0.4 + rand(-14, 9), v, rand(5, 14), rand(5, 12), '#ffdfc338')
    }
    for (let i = 0; i < 15; i++) oval(rand(-43, 48), rand(-147, -52), 1.6, rand(1, 4), '#ffcf56')
    c.restore()
  }

  function chapterShore(len: number, near: number, right: boolean) {
    const room = Math.max(52, Math.min(near - 85, len - 16))
    const z = Math.min(1.25, room / 78)
    const x = Math.min(room * 0.46, 115)
    const y = 40 - z * 20
    shelf(len * 0.31, 54, len * 0.68, z * 1.45)
    if (coral) {
      palm(x * 0.65, y - 14, z * 1.41)
      if (room > 110) {
        palm(x * 1.21, y - 8, z * 0.84)
        seaFan(x + 98, 27, 0.67)
      }
      if (right) pearl(x, y + 14, z * 0.65)
      else seaFan(x, y + 15, z * 0.78)
    } else if (jade) {
      for (let u = 0; u < room; u += 46) canopy(u, -rand(19, 49), 1.38)
      if (!right || room < 182) pavilion(x, y, z)
      else {
        canopy(x + 94, y - 65, 1.2)
        for (let i = 0; i < 4; i++) canopy(x + i * 35, y - 22, rand(1.1, 1.8))
      }
      for (let u = -9; u < room - 27; u += 49) canopy(u, y + rand(6, 19), z * rand(0.49, 0.86))
    } else if (frost) {
      for (let u = 0; u < room - 10; u += 33) pine(u, y - rand(4, 21), rand(0.71, 1.29))
      if (right) {
        spire(x + 13, y + 8, z * 0.64)
        spire(x - 11, y + 15, z * 0.46)
      } else penguin(x, y + 11, z * 0.7, 1)
    } else {
      if (room > 180) {
        for (let i = 0; i < 7; i++) spire(i * 45, y - 10, rand(0.51, 1.08))
      }
      basalt(x * (right ? 1.4 : 0.8), y + 20, z * (right ? 0.7 : 1))
    }
    if (room > 343) {
      crate(room - 88, 13, 32)
      barrel(room - 59, 17, 0.89)
      pier(room * 0.63, 24, 38, 76, 55)
    }
  }

  // Keep all solid foreground decoration outside the three flight lanes.
  // At phone widths the two closest clusters deliberately run off the edges.
  function shallows(right: boolean) {
    place(right ? W : 0, 0, right ? -1 : 1, 1)
    const extra = Math.max(0, W - 720)
    const x = 37 + extra * 0.048
    const y = (right ? 0.519 : 0.626) * H
    const z = 0.74 + 0.55 * wide
    if (coral) {
      shelf(x - 23, y, 92 * z, z)
      seaFan(x - 36, y - z * 24, z * 1.22)
      if (right) seaFan(x, y - z * 18, z * 0.6)
      else pearl(x + 9, y - z * 18, z)
    } else if (jade) {
      for (const [u,v,a] of [[-23,26,0.9],[28,21,0.54],[-49,-22,0.84],[32,-54,0.55]])
        lotus(x + u * z, y + v * z, a * z, v < -50)
      lotus(x, y, z * 1.14, true)
    } else if (frost) {
      shelf(x - 28, y, z * 87, z)
      if (right) {
        spire(x - 22, y - z * 23, 0.95 * z)
        spire(x + 8, y - z * 17, 0.57 * z)
      } else {
        penguin(x - 20, y - z * 25, 1.13 * z, 1)
        penguin(x + 20, y - z * 19, 0.75 * z, -1)
      }
    } else {
      shelf(x - 43, y, z * 102, z)
      basalt(x - 29, y - z * 17, z)
    }
    const inner = x * 1.72
    const v = H * (right ? 0.626 : 0.491)
    if (wide > 0.49) {
      if (frost) {
        shelf(inner + 126, v - 28, 62, 0.58)
        spire(inner + 118, v - 39, 0.41)
      } else if (jade) {
        lotus(inner + 126, v - 12, 0.87, right)
        lotus(inner + 76, v - 3, 0.45, false)
      } else if (coral) {
        shelf(inner + 130, v - 7, 57, 0.76)
        seaFan(inner + 134, v - 24, 0.71)
      } else {
        shelf(inner + 130, v - 20, 56, 0.72)
        spire(inner + 129, v - 29, 0.53)
      }
    }
    skiff(inner - 19, v, 0.65 + 0.18 * wide, -0.29, 1)
    c.restore()
  }

  function shore(right: boolean) {
    place(right ? W : 0, quay, right ? -1 : 1, 1)
    const near = right ? W - towers[towers.length - 1] : towers[0]
    // Join an island to the shore if its outside edge nearly touches the quay.
    const coast = 127 + (W - 720) * 0.232
    const len = near > coast && near < coast + 175 ? near + 2 : coast
    if (!bay) {
      chapterShore(len, near, right)
      c.restore()
      return
    }
    beach(len, right)
    const end = -23,
      top = -41,
      wall = len - 20
    glow(len - 18, 19, 75, 28, '#13658683')
    for (let i = 0; i < 22; i++) {
      ripple(len + rand(-16, 19), rand(14, 42), rand(5, 20), rand(1.2, 3.6), '#166b8c35')
    }
    poly(
      [
        [len - 28, 37],
        [len - 19, 37],
        [len + 2, 14],
      ],
      null,
      '#c8ffefb0',
      3.7,
    )
    // Quay slopes away from the viewer. Each cap has its own lit bevel.
    const edge: Point[] = [
      [-7, 28],
      [wall * 0.56, 14],
      [wall * 0.8, 21],
      [wall, 9],
      [len, -14],
    ]
    poly(
      [[-7, -7], [wall, end], ...edge.slice().reverse()],
      vert(-23, 29, '#bf8a60', '#ffe1ae', '#f5d7aa'),
      '#80593d',
      1.45,
    )
    for (let i = 0; i < edge.length - 1; i++) masonry(edge[i], edge[i + 1], 27, 32)
    for (let i = 0; i < len / 28; i++) {
      const x = i * 28,
        y = 5 - (14 * x) / len
      poly(
        [
          [x, y],
          [x + 9, y + 2],
          [x + 18, y],
          [x + 7, y - 3],
        ],
        '#c291652e',
      )
    }
    masonry([-7, top], [wall, top - 18], 38, 42, true)
    poly(
      [
        [wall, top - 18],
        [wall + 10, top - 15],
        [wall + 10, -18],
        [wall, -21],
      ],
      '#a66946',
      '#845337',
      1.2,
    )
    poly(
      [
        [wall, top - 18],
        [wall + 4, top - 24],
        [wall + 14, top - 21],
        [wall + 10, top - 15],
      ],
      '#ffdfa4',
      '#8b583a',
      1.1,
    )
    for (const y of [-45, -33])
      poly(
        [
          [wall, y],
          [wall + 10, y + 3],
        ],
        null,
        '#744631',
        0.95,
      )
    const blocks = Math.ceil(wall / 31),
      step = (wall + 7) / blocks
    for (let i = 0; i < blocks; i++) {
      const x = -7 + i * step,
        y = top - (i * 18) / blocks,
        v = step * 0.64
      place(x, y)
      c.transform(1, -18 / (wall + 7), 0, 1, 0, 0)
      poly(
        [
          [0, 0],
          [step, 0],
          [step + 5, -6],
          [4, -6],
        ],
        '#ffe5ac',
        '#9c6946',
        1,
      )
      poly(
        [
          [0, 0],
          [step, 0],
          [step, 5],
          [0, 5],
        ],
        '#edbc7f',
        '#a8714c',
        0.86,
      )
      poly(
        [
          [0, -12],
          [5, -16],
          [v + 5, -16],
          [v, -12],
          [v, 0],
          [0, 0],
        ],
        vert(-13, 0, '#ffdf9f', '#e7b676'),
        '#986348',
        1.15,
      )
      poly(
        [
          [v, -12],
          [v + 5, -16],
          [v + 5, -5],
          [v, 0],
        ],
        '#b1784f',
        '#87553b',
        1,
      )
      poly(
        [
          [1, -11],
          [v - 1, -11],
        ],
        null,
        '#ffefba',
        1.6,
      )
      c.restore()
    }
    const free = Math.min(wall, near - Math.min(112, Math.max(77, near - 66)))
    if (free > 30) {
      if (right) {
        crate(28, 7, 27)
        if (free > 54) {
          crate(50, 3, 26)
          crate(40, -16, 22)
        }
      } else barrel(29, 7, 1)
      if (free > 152) {
        const x = free * (right ? 0.58 : 0.69)
        crate(x, -3, 34)
        crate(x - 32, 0, 30)
        crate(x - 18, -27, 28)
        barrel(x + 24, 0, 0.9)
        if (!right) barrel(54, 2, 0.87)
        if (free > 375) {
          barrel(free - 41, -9, 1.06)
          barrel(free - 19, -6, 0.8)
          crate(free * 0.34, 5, 24)
        }
      }
    }
    c.restore()
    if (len > 250 && near > 220) {
      const x = Math.min(len * 0.43, near - 156)
      pier(right ? W - x : x, quay + 20, right ? -37 : 37, 71, 57)
    }
  }

  function pier(x: number, y: number, lean: number, length: number, span: number) {
    place(x, y)
    const a = span / 2,
      end = lean + a
    glow(lean - 6, length + 12, span * 1.02, 29, '#0a3d65c4')
    for (const i of [-1, 1]) {
      const u = i * a + lean
      oval(u, length + 16, 14, 3.6, null, '#a6f3faae', 1.9)
      ripple(u - 2, length + 22, 11, 3, '#0146755c')
      poly(
        [
          [i * a, 0],
          [u, length],
          [u, length + 12],
          [i * a, 12],
        ],
        '#91552d',
        '#633e29',
        1.3,
      )
    }
    poly(
      [
        [lean - a, length - 2],
        [end, length - 2],
        [end, length + 7],
        [lean - a, length + 7],
      ],
      '#9f5c2f',
      '#694023',
      1.6,
    )
    const n = Math.max(4, Math.round(length / 8))
    for (let i = 0; i < n; i++) {
      const u = (lean * i) / n,
        v = (length * i) / n,
        d = lean / n,
        b = length / n
      const l = u - a - rand(0.5, 2),
        r = u + a + rand(0.5, 2)
      poly(
        [
          [l, v],
          [r, v],
          [r + d, v + b],
          [l + d, v + b],
        ],
        vert(v, v + b, '#ffce77', i % 3 ? '#d89048' : '#e6a95c'),
        '#844824',
        1.24,
      )
      poly(
        [
          [l + 4, v + 1.5],
          [r - 2, v + 1.5],
        ],
        null,
        '#ffe7a6ad',
        1.25,
      )
      ripple(rand(l + 14, r - 14) + d * 0.6, v + b * 0.57, 11, 0.93, '#994d234d')
    }
    for (const side of [-1, 1])
      for (const k of [0, 1]) {
        const u = lean * k + side * a,
          v = length * k
        const bottom = k ? 17 : 11
        draw(
          new Path2D(`M${u - 5} ${v - 9} v${bottom + 7} q5 4 10 0 v${-bottom - 7}Z`),
          horiz(u - 5, u + 5, '#76432b', '#b06a36', '#854826'),
          '#623920',
          1.15,
        )
        oval(u, v - 9, 5, 2.3, '#f4b96c', '#744323', 1.14)
        oval(u + 1, v - 9, 2, 0.9, '#c5864c')
      }
    c.restore()
  }

  function foundation(x: number, index: number) {
    const prev = towers[index - 1],
      next = towers[index + 1]
    const gap = Math.min(index ? x - prev : Infinity, index + 1 < towers.length ? next - x : Infinity)
    const a = Math.min(112, Math.max(73, gap * 0.468))
    const left = Math.min(a, Math.max(77, x - 66))
    const right = Math.min(a, Math.max(77, W - x - 66))
    const maxLean = Math.min(37, (a - 28) / 1.93)
    const lean = Math.max(-maxLean, Math.min(maxLean, (W * 0.5 - x) * 0.5))
    place(x, quay)
    glow(-1, 55, a * 1.25, 48, '#043857af')
    // Dappled reflection beneath the tower and stone ledge.
    for (let i = 0; i < 68; i++) {
      const y = rand(56, 142),
        extent = (1 - (y - 52) / 129) * a * 0.76
      ripple(rand(-extent, extent), y, rand(7, 32), rand(1.7, 6.5), i % 4 ? '#0b4e7526' : '#8c775e28')
    }
    const edge: Point[] = [
      [-left, 5],
      [-left * 0.78, 20],
      [-left * 0.36, 33],
      [right * 0.36, 33],
      [right * 0.78, 20],
      [right, 5],
    ]
    const rear: Point[] = [
      [right - 7, -19],
      [right * 0.53, -35],
      [-left * 0.5, -35],
      [7 - left, -19],
    ]
    place(0, 34)
    poly(edge, null, '#a7fff2a8', 5.1)
    poly(edge, null, '#f5fff2cc', 1.8)
    for (let i = 0; i < 8; i++) {
      const u = rand(-left * 0.88, right * 0.88),
        d = u < 0 ? left : right
      ripple(u, 37 - Math.max(0, Math.abs(u) / d - 0.35) * 30 + rand(1, 4), rand(3, 11), 1.37, '#ecffffaf')
    }
    c.restore()
    for (let i = 0; i < edge.length - 1; i++) masonry(edge[i], edge[i + 1], 32, 35)
    const cap = poly([...edge, ...rear], vert(-34, 34, '#cda87d', '#ffe1b6', '#ffebc9'), '#82654e', 1.64)
    c.save()
    c.clip(cap)
    // The upper paving courses follow the foreshortening of the stonework.
    for (let row = 0; row < 4; row++) {
      const y = 17 * row - 35
      for (let j = -3; j <= 2; j++) {
        const u = j * 49 + (row % 2 ? 18 : -4)
        poly(
          [
            [u, y],
            [u + 49, y],
            [u + 49 + (u + 49) * 0.06, y + 17],
            [u + u * 0.06, y + 17],
          ],
          rand() > 0.5 ? '#bf86531a' : '#fffad72f',
          '#a47d593e',
          1.1,
        )
      }
    }
    for (let i = 0; i < 33; i++) {
      const u = rand(-a, a),
        v = rand(-8, 31)
      oval(u, v, rand(1, 4), rand(0.6, 1.5), '#b8815038')
    }
    glow(-12, 0, 89, 24, '#71493060')
    c.restore()
    poly(edge, null, '#fff6da', 2.1)
    for (const i of [-1, 1]) {
      const outside = i < 0 ? left : right
      const x1 = i * outside * 0.48,
        x2 = i * outside * 0.77
      poly(
        [
          [x1, 19],
          [x1 + 8, 17],
          [x1 + 16, 21],
          [x1 + 5, 24],
        ],
        '#b7885c5c',
        '#ffebc7',
        0.9,
      )
      poly(
        [
          [x2, 9],
          [x2 + 7, 6],
          [x2 + 12, 10],
          [x2 + 6, 12],
        ],
        '#a07a595e',
        '#ffedca',
        0.8,
      )
    }
    pier(lean * 1.17, 25, lean * 0.76, 34, 54)
    c.restore()
  }

  function skiff(x: number, y: number, scale: number, angle: number, facing: number) {
    place(x, y, scale * facing, scale)
    c.rotate(angle)
    glow(-4, 22, 75, 20, '#0b497cd9')
    for (let i = 0; i < 10; i++) ripple(rand(-39, 39), rand(19, 33), rand(11, 26), rand(1.4, 4), '#044b7e36')
    draw(
      new Path2D('M-64 5 Q-71 22 -48 25 M-54 24 C-34 32 39 39 52 14 M51 10 Q62 5 60 1'),
      null,
      '#bcf6ff96',
      2.7,
    )
    draw(new Path2D('M-59 15 Q-55 24 -35 24 M-18 27 Q25 32 46 16'), null, '#e5ffffc2', 2)
    const brown = '#673721'
    draw(
      new Path2D('M-57 -12 Q-56 11 -44 18 C-17 31 36 25 49 11 L62 -16Z'),
      vert(0, 23, '#623923', '#a15a30', '#c7874a'),
      brown,
      2,
    )
    draw(
      new Path2D('M-54 6 C-31 23 29 20 54 4 L49 12 C29 29 -22 28 -46 18Z'),
      vert(8, 24, '#ffd991', '#f9e3b1', '#a9c2bc'),
      '#673721a6',
      1.1,
    )
    draw(new Path2D('M-55 1 Q-18 24 56 -3'), null, '#733a23', 1.7)
    draw(
      new Path2D('M-57 -13 C-28 -24 32 -26 62 -17 C45 16 -30 19 -56 -7Z'),
      vert(-18, 6, '#ffda8e', '#df8e44'),
      brown,
      2.1,
    )
    const inside = new Path2D('M-50 -11 C-19 -20 30 -20 54 -15 C28 9 -32 10 -50 -11Z')
    draw(inside, vert(-17, 3, '#603321', '#a55c2e'), brown, 1.7)
    c.save()
    c.clip(inside)
    draw(new Path2D('M-55 3 Q-12 -21 55 0Z'), '#b77039', '#603420', 1.6)
    for (let i = -2; i < 2; i++)
      poly(
        [
          [-42, i * 3],
          [37, i * 3],
        ],
        null,
        '#713a2180',
        1.6,
      )
    for (const u of [-29, 5, 31]) {
      poly(
        [
          [u - 6, -17],
          [u + 7, -18],
          [u + 1, 7],
          [u - 12, 7],
        ],
        '#582c1c',
      )
      poly(
        [
          [u, -17],
          [u + 10, -17],
          [u + 6, 6],
          [u - 6, 6],
        ],
        vert(-14, 7, '#e1a458', '#f3bf7a'),
        '#673721',
        1.6,
      )
      poly(
        [
          [u + 8, -15],
          [u + 4, 4],
        ],
        null,
        '#ffcf83',
        1.6,
      )
    }
    c.restore()
    draw(new Path2D('M-52 -12 Q-11 -24 55 -16 M-48 -5 C-18 13 34 7 52 -12'), null, '#ffe09b', 1.9)
    poly(
      [
        [52, -11],
        [56, -21],
        [64, -22],
        [60, -9],
        [51, 6],
      ],
      '#b96834',
      brown,
      1.6,
    )
    poly(
      [
        [56, -21],
        [64, -22],
        [62, -18],
        [55, -17],
      ],
      '#fbc16c',
    )
    c.restore()
  }

  function boats() {
    const extra = Math.max(0, W - 720)
    skiff(72 + extra * 0.14, (0.465 + 0.012 * wide) * H, 0.49 + 0.21 * wide, -0.28, -1)
    skiff(W - 82 - extra * 0.16, (0.445 + 0.043 * wide) * H, 0.61 + 0.19 * wide, -0.24, 1)
    skiff(27 + extra * 0.058, 0.633 * H, 1.04 + 0.32 * wide, -0.29, 1)
    skiff(W - 19 - extra * 0.042, (0.533 + 0.03 * wide) * H, 0.95 + 0.33 * wide, -0.35, -1)
    if (W > 1560) {
      skiff(0.799 * W, 0.656 * H, 0.89, -0.3, 1)
      skiff(0.225 * W, 0.567 * H, 0.66, -0.21, -1)
    }
  }

  // Each plank is sheared along a ray from the same vanishing point.
  // Its two sides spread apart independently, including the long grain.
  function plank(l: number, r: number, spread: number, height: number, lip: number) {
    const width = r - l,
      back = rand(0.1, 3.3),
      end = height - rand(0.2, 2.1)
    const front = width * (1 + spread),
      face = end + lip
    const x = (u: number, y: number) => u * width * (1 + (spread * y) / height)
    place(l, deck)
    c.transform(1, 0, ((l - W * 0.5) * spread) / height, 1, 0, 0)
    const dark = '#713a21'
    const thickness = new Path2D()
    thickness.moveTo(0, end - 8)
    thickness.lineTo(1.3, face - 2)
    thickness.quadraticCurveTo(2, face, 5, face)
    thickness.lineTo(front - 4, face)
    thickness.quadraticCurveTo(front - 1, face, front - 1, face - 4)
    thickness.lineTo(front, end - 8)
    draw(thickness, vert(end - 1, face, '#c4824c', '#a66236', '#854526'), '#5c301e', 2)
    for (let i = 0; i < 3; i++)
      ripple(rand(0.23, 0.77) * front, rand(end + 2, face - 2), front * rand(0.06, 0.2), 1.1, '#70351a36')
    poly(
      [
        [2, end + 1],
        [5, face - 1],
        [7, face - 1],
        [6, end - 1],
      ],
      '#622f1d4a',
    )
    poly(
      [
        [front - 6, end],
        [front - 5, face - 1],
        [front - 3, face - 2],
        [front - 2, end],
      ],
      '#ffc2784f',
    )
    const top = new Path2D()
    top.moveTo(1.2, back + 5)
    top.quadraticCurveTo(1.2, back, 5, back)
    top.lineTo(width - 5, back)
    top.quadraticCurveTo(width - 1.2, back, width - 1.2, back + 5)
    top.lineTo(front - 1.3, end - 5)
    top.quadraticCurveTo(front - 1.3, end, front - 5, end)
    top.lineTo(5, end)
    top.quadraticCurveTo(1.2, end, 1.2, end - 4)
    top.closePath()
    const base = ['#e4a763', '#d89855', '#e7ab65', '#d99a57', '#e0a361', '#cc8b4c'][Math.floor(rand(0, 6))]
    draw(top, base, dark, 1.9)
    c.save()
    c.clip(top)
    rect(0, 0, front, height, vert(0, height, '#ffe4a02e', '#ffdb862b', '#a5582733'))
    const hasKnot = rand() > 0.65,
      ky = rand(0.15, 0.875) * height,
      kx = rand(0.29, 0.74)
    for (let i = 0; i < 22; i++) {
      const u = rand(0.04, 0.96),
        v = rand(-0.25, 0.93) * height,
        len = rand(0.12, 0.81) * height
      const bw = rand(0.48, 4.3) / width
      const freq = rand(6, 14),
        angle = rand(0, tau)
      const grain: Point[] = []
      for (let j = 0; j <= 16; j++) {
        const t = j / 16,
          y = v + t * len
        let a = u + 0.036 * Math.sin((y * freq) / height + angle)
        if (hasKnot)
          a += Math.sign(u - kx) * 0.18 * Math.exp(-(((y - ky) / 31) ** 2) - ((u - kx) / 0.24) ** 2)
        const d = bw * Math.sin(t * Math.PI) * 0.5
        grain.push([x(a - d, y), y])
        grain.unshift([x(a + d, y), y])
      }
      poly(grain, i % 2 ? '#8a461d24' : '#fff4bb32')
    }
    if (hasKnot) {
      place(x(kx, ky), ky)
      c.rotate(rand(-0.06, 0.06))
      for (let i = 4; i >= 1; i--) {
        oval(
          0.33 * i,
          0,
          i * 1.53,
          1.41 * i ** 1.8,
          i === 1 ? '#8142255c' : null,
          i % 2 ? '#ffdc8a52' : '#883f1c39',
          1.18,
        )
      }
      c.restore()
    }
    const cut = rand(0.16, 0.84) * front
    const notch = rand(4, 15)
    poly(
      [
        [1, back],
        [6, back + 3],
        [5, end - 4],
        [1, end + 1],
      ],
      '#fff0ad52',
    )
    poly(
      [
        [width - 1, back + 2],
        [front - 1, end - 1],
        [front - 5, end - 5],
        [width - 4, back + 3],
      ],
      '#7d351b45',
    )
    poly(
      [
        [0, back],
        [width, back],
        [width - 4, back + 3],
        [5, back + 3],
      ],
      '#ffdf93bb',
    )
    poly(
      [
        [1, end],
        [5, end - 4],
        [front - 4, end - 4],
        [front - 1, end],
      ],
      '#ffcf838e',
    )
    const split = rand(0.19, 0.84) * width
    if (rand() < 0.58) {
      poly(
        [
          [split - 2, back],
          [split + 0.5, back + notch + 5],
          [split + 0.5, back + 5],
          [split + 2, back],
        ],
        '#7b391c8c',
      )
      poly(
        [
          [split + 2, back + 3],
          [split + 1, back + notch + 4],
          [split + 4, back + 3],
        ],
        '#fff0ad77',
      )
    }
    poly(
      [
        [cut - 1, end],
        [cut - 1, end - notch * 0.6],
        [cut + 1, end - notch],
        [cut + 1, end - 6],
        [cut + 3, end],
      ],
      '#7f391d91',
    )
    poly(
      [
        [cut - 2, end],
        [cut - 0.6, end - notch * 0.72],
        [cut - 0.3, end],
      ],
      '#ffe5a17d',
    )
    c.restore()
    poly(
      [
        [cut - 1, end],
        [cut, face - 1],
        [cut + 2, face - 1],
        [cut + 3, end],
      ],
      '#64301c84',
    )
    c.restore()
  }

  function bollard(x: number, y: number, z: number, foreground = false) {
    place(x, y, z)
    const ink = '#69371f'
    if (foreground) {
      rect(
        -24,
        -13,
        48,
        (H - y) / z + 14,
        horiz(-24, 24, '#683619', '#915126', '#ab602d', '#74351f', '#522815'),
      )
      rect(-17, -7, 2, 40, '#4b1d1761')
      rect(13, -7, 3, 40, '#d8954845')
    } else {
      oval(-11, 2, 32, 12, '#56251845')
      oval(-2, 0, 25, 11, '#47221472')
    }
    draw(
      new Path2D('M-22 -54 L-24 -7 C-24 9 24 10 24 -7 L22 -54Z'),
      horiz(-24, 24, '#714025', '#9a552d', '#ca7b40', '#af5c2b', '#783a22'),
      ink,
      2.1,
    )
    for (let i = 0; i < 16; i++) {
      const u = rand(-21, 21)
      const v = -4 - u * u * 0.014
      poly(
        [
          [u, -50],
          [u + rand(-3, 2), -27],
          [u + rand(-2, 2), v],
          [u + rand(-2, 2), -19],
        ],
        i % 3 ? '#481f1440' : '#ffe08d38',
      )
    }
    // Narrow riveted bronze collar to distinguish the mooring timber.
    draw(
      new Path2D('M-24 -30 C-21 -16 21 -16 24 -30 L24 -19 C20 -4 -20 -4 -24 -19Z'),
      horiz(-24, 24, '#845729', '#ce8840', '#ffdc7e', '#c18a44', '#7d4623'),
      ink,
      1.6,
    )
    draw(new Path2D('M-23 -29 C-18 -15 18 -15 23 -29'), null, '#ffefa4', 1.75)
    for (const u of [-16, 0, 16]) {
      oval(u, -14.7 - u * u * 0.014, 1.92, 2, '#8a5126')
      oval(u + 0.47, -15.6 - u * u * 0.014, 1.07, 0.88, '#fff2b8')
    }
    oval(0, -53, 22.5, 13.8, vert(-67, -39, '#ffda8a', '#d18e4f'), ink, 2)
    oval(0, -53, 20.7, 12.2, null, '#ffe3a0', 1.5)
    for (let i = 1; i < 5; i++) {
      const ring = new Path2D()
      ring.ellipse(0.58 * i - 2, -53, i * 4.2, 2.3 * i, 0.042, 1.33 * i, tau + 1.33 * i - 0.18)
      draw(ring, null, '#92462377', 1.04)
    }
    poly(
      [
        [-13, -45],
        [-8, -48],
        [-12, -45],
        [-13, -42],
        [-14, -34],
        [-15, -43],
      ],
      '#844126',
    )
    poly(
      [
        [11, -48],
        [16, -45],
        [15, -41],
        [16, -32],
        [18, -42],
        [17, -46],
      ],
      '#713417',
    )
    poly(
      [
        [-18, -51],
        [-20, -46],
        [-18, -42],
        [-15, -39],
      ],
      null,
      '#91431f',
      1.2,
    )
    c.restore()
  }

  function platform() {
    const height = (0.945 - 0.747) * H,
      depth = 0.024 * H
    const spread = Math.min(0.25, 196 / W)
    const foot = 0.969 * H
    rect(0, foot, W, H - foot, vert(foot, H, '#032848c7', '#072f5511'))
    rect(0, deck + 6, W, foot - deck - 6, vert(deck, foot, '#834521', '#773619', '#71351e'))
    rect(
      0,
      foot - depth * 0.48,
      W,
      depth * 0.48,
      vert(foot - depth * 0.48, foot, '#422317', '#804326', '#5c2c18'),
    )
    for (let i = 0; i < W / 30; i++)
      ripple(
        rand(0, W),
        foot - depth * rand(0.07, 0.39),
        rand(12, 69),
        1.6,
        i % 2 ? '#f2a36039' : '#371c164d',
      )
    rect(0, foot - 2, W, 2, '#452619')
    // Changing the tower count must not re-roll the wood beneath the puzzle.
    seed = 108
    let l = -rand(11, 31)
    while (l < W) {
      const r = l + rand(32, 59)
      plank(l, r, spread, height, 0.57 * depth)
      l = r
    }
    rect(
      0,
      deck + 6,
      W,
      height - 6,
      horiz(0, W, '#6b311e41', '#78321708', '#ffca7207', '#78321708', '#6b311e41'),
    )
    const postX = Math.min(W * 0.081, 70)
    for (const x of [postX, W - postX]) bollard(x, deck + 27, 0.95)
    for (const x of [12, W - 12]) bollard(x, foot + 8, 1.56, true)
  }

  sky()
  sea()
  if (!bay) skyline()
  const ships = W > 1200 ? [0.082, 0.215, 0.394, 0.64, 0.86, 0.956] : [0.068, 0.328, 0.93]
  for (const [i, f] of ships.entries()) {
    const z = [0.71, 0.46, 0.8, 0.59, 0.69, 0.89][i]
    const x = f * W
    if (towers.every((u) => Math.abs(u - x) > 77)) sailboat(x, horizon + z * 39, z)
  }
  shore(false)
  shore(true)
  towers.forEach(foundation)
  if (bay) boats()
  else {
    shallows(false)
    shallows(true)
  }
  platform()
  c.restore()
}
