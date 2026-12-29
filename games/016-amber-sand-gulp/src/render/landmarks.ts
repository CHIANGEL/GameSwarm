import { type C, colors, down, fill, glow, oval, randomizer, spark } from './art'

// All scenery is painted into the background cache. Seeded details stay put
// through retries and do not share state with the sand grain or gameplay.
function breeze(c: C, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  fill(c, 'M-136 8C-31 28 5 -6 32 -14C88 -33 81 22 50 14Q34 9 47 -3Q36 8 51 11C75 18 88 -29 33 -10Q-67 30 -136 8 M-64 26Q-22 28 25 6Q-13 30 -64 26', '#efffffaf')
  for (const [px, py, angle] of [[-67, 1, 0.1], [13, -16, -0.42], [100, 8, -0.9]]) {
    c.save()
    c.translate(px, py)
    c.rotate(angle)
    fill(c, 'M-11 0Q-4 -7 10 -1Q2 9 -11 0', down(c, -3, 4, '#effb77', '#7dcc3d', '#1fbb77'))
    fill(c, 'M-11 0Q1 -2 8 -1Q3 1 -11 0', '#fffbae')
    c.restore()
  }
  c.restore()
}

function rainbow(c: C, radius: number, height: number) {
  c.save()
  c.translate(200, 394)
  c.scale(radius, height)
  const band = c.createRadialGradient(0, 0, 0.74, 0, 0, 1.06)
  const stops = [
    '#fff7ff00', '#fff8ff80', '#b089ff', '#66cfff', '#63f9c1', '#fff97f',
    '#ffbb5f', '#ff658b', '#fff8dc87', '#fffedc00',
  ]
  fill(c, 'M-1.1 -1.1H1.1V0H-1.1Z', colors(band, ...stops))
  c.restore()
  for (const [u, size] of [[-0.84, 10], [-0.77, 4], [-0.57, 8], [0.3, 4], [0.68, 11], [0.79, 6]]) {
    const x = 200 + radius * u, y = 394 - height * Math.sqrt(0.82 - u * u)
    glow(c, x, y, size * 2, '#fff8b5', '#fffaff00')
    spark(c, x, y, size, '#fff')
  }
}

function disc(c: C, x: number, y: number, moon: boolean) {
  c.save()
  c.translate(x, y)
  const glowColor = moon ? '#89efff' : '#ffdf47'
  glow(c, 0, 0, 256, glowColor + 'da', glowColor + '00')
  glow(c, 0, 0, 119, '#fff9afac', '#fffeae00')
  if (moon) {
    c.rotate(0.32)
    fill(c, 'M16 -67A69 69 0 1 0 67 16C-6 42 -45 -26 16 -67Z',
      down(c, -65, 66, '#fffcd5', '#fffef6', '#a1fbff'), '#fffbe8', 2)
    fill(c, 'M-50 -42Q-90 29 -8 68Q-91 48 -50 -42', '#ffffff99')
    spark(c, 28, -20, 15, '#fffbb8')
    spark(c, 61, -47, 6, '#fff')
    spark(c, 11, -34, 4, '#fff')
  } else {
    oval(c, 0, 0, 82, 82, '#ffe88952')
    oval(c, 0, 0, 74, 74, down(c, -74, 74, '#ffffed', '#fff9a3', '#ffb855'))
    fill(c, 'M-150 33L49 31L-109 39Z M-23 44L150 42L61 49Z M-125 61L104 56L95 73Z', '#ffb250aa')
    for (const [bx, by, scale] of [[-110, -48, 1], [-71, -62, 0.58], [-38, -33, 0.74]]) {
      c.save()
      c.translate(bx, by)
      c.scale(scale, scale)
      fill(c, 'M-18 -5Q-4 -5 0 0Q7 -9 21 -8Q6 -6 1 5L-2 5Q-7 -3 -18 -5', '#b04755')
      c.restore()
    }
  }
  c.restore()
}

export function heavens(c: C, chapter: number, west: number, east: number, left: number, right: number, top: number) {
  if (chapter === 2) {
    glow(c, west + 201, 21, 304, '#faffb283', '#fffceb00')
    breeze(c, west + 157, top + 63, 0.98)
    breeze(c, east - 28, top + 135, 0.87)
  } else if (chapter === 3) {
    rainbow(c, (east - west) * 0.59, 373 - top)
    glow(c, 200, 326, 270, '#fffac390', '#fffcc800')
  } else if (chapter === 4) {
    disc(c, east - 22, 215, false)
  } else {
    c.save()
    c.translate(west, top)
    fill(c, 'M-800 0H285C20 54 41 161 -700 228Z',
      down(c, 0, 185, '#86f7ff00', '#6bfdee4f', '#86e7ff00'))
    fill(c, 'M-620 0H328C153 20 3 158 -526 181C-136 110 -147 74 -620 0',
      down(c, 0, 165, '#88eaff00', '#88fff838', '#f6b2ff00'))
    fill(c, 'M50 93L184 36L53 96Z', colors(c.createLinearGradient(52, 95, 183, 35), '#fffbea', '#fff7ff00'))
    spark(c, 52, 94, 6)
    c.restore()
    const random = randomizer(511)
    for (let i = 0; i < 315; i++) {
      const x = 200 + (random() - 0.5) * 2100, y = top + random() * (294 - top)
      const r = 0.5 + random() ** 8 * 5.6
      if (x < left || x > right) continue
      if (r > 2.7) {
        glow(c, x, y, 2 * r, '#c3fffc96', '#c2faff00')
        spark(c, x, y, r, '#fffbe3')
      } else oval(c, x, y, r, r, '#e4f8ffac')
    }
    disc(c, east, 209, true)
  }
}

export function windmill(c: C, x: number, y: number, size: number, angle: number) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  oval(c, 0, 0, 50, 6, '#246c5d66')
  fill(c, 'M-33 0L-20 -82H22L34 0Q13 8 -33 0Z',
    colors(c.createLinearGradient(-28, 0, 31, 0), '#fffdeb', '#fff6c5', '#e6bd84', '#949897'))
  fill(c, 'M-22 -77H23L25 -57Q-5 -73 -22 -66Z', '#b159514a')
  fill(c, 'M-12 2V-14C-12 -30 7 -30 7 -14V3Z M-6 -40V-47A5 5 0 0 1 4 -47V-40Z',
    down(c, -49, 0, '#176d86', '#34637d', '#713c2e'), '#f0bb76', 2)
  fill(c, 'M-26 -77Q-20 -99 1 -111Q23 -98 28 -77Q5 -69 -26 -77',
    down(c, -109, -73, '#ffc344', '#ff6e40', '#bf4052'), '#bb4952', 1.8)
  fill(c, 'M-26 -78Q-15 -103 1 -110Q-6 -98 -9 -79Z', '#ffd88b7a')
  c.translate(0, -86)
  c.rotate(angle)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    fill(c, 'M-2 0V-83H3V0Z', '#97503f')
    fill(c, 'M0 -18V-85Q-17 -87 -25 -80Q-21 -46 -10 -20Z',
      down(c, -85, -20, '#ffefe3', '#fffdf1', '#ffd384'), '#ab6252', 1.8)
    fill(c, 'M-24 -80Q-12 -86 0 -84V-72L-23 -68Z M-22 -63L0 -67V-61L-21 -57Z', '#ff6547')
    fill(c, 'M-11 -22L-21 -55L-8 -57L-6 -20Z', '#ffffffaa')
  }
  oval(c, 0, 0, 12, 12, '#a34c31')
  oval(c, 0, -1, 9, 9, down(c, -10, 8, '#fffebd', '#ffb224', '#f36f29'))
  oval(c, -3, -4, 3, 2.6, '#fff')
  c.restore()
}

function crystals(c: C, x: number, y: number, size: number, lean: number) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  const shard = (px: number, angle: number, s: number, base: string, edge: string) => {
    c.save()
    c.translate(px, 0)
    c.rotate(angle)
    c.scale(s, s)
    fill(c, 'M-30 0L-38 -116L-6 -178L34 -137L26 0Z',
      down(c, -178, 0, '#fffafb', edge, base), '#fff3fd', 2.2)
    fill(c, 'M-38 -116L-6 -178L-14 -110L-9 0H-29Z', '#fffaf7aa')
    fill(c, 'M-14 -110L34 -137L26 0L14 -8Z', base + '9d')
    fill(c, 'M-6 -178L34 -137L-14 -110Z', '#fffeff85')
    fill(c, 'M-38 -116L-14 -110L32 -137L-12 -106L-9 -10L-17 -106Z', '#fff9ee')
    fill(c, 'M-35 -77L32 -118L31 -101L-34 -54Z M-34 -51L31 -95L31 -89L-34 -46Z', '#fffefa47')
    spark(c, -14, -110, 12, '#fff')
    c.restore()
  }
  shard(-30, -0.4, 0.75, '#ec58c5', '#ffb9e8')
  shard(8, lean, 1.13, '#8657ea', '#59eafe')
  shard(35, 0.54, 0.67, '#ac60ff', '#ffb6fc')
  shard(-6, -0.21, 0.49, '#e644a5', '#ffd782')
  for (const [px, py, r] of [[66, -175, 9], [-64, -144, 6], [-26, -99, 4], [56, -91, 5]]) {
    glow(c, px, py, 3 * r, '#fffcf2', '#fffefa00')
    spark(c, px, py, r, '#fff')
  }
  c.restore()
}

function volcano(c: C, x: number) {
  c.save()
  c.translate(x, 226)
  // Smoke trails are backlit by the molten rim.
  fill(c, 'M-19 12C-14 -20 -71 -12 -52 -56C-124 -80 -81 -125 -52 -116C-43 -166 28 -128 53 -157C77 -186 181 -174 197 -136Q138 -152 117 -129C65 -86 -9 -127 11 -83Q53 -63 20 -29Q11 -9 28 12Z',
    down(c, -174, 9, '#ad498f27', '#c13f77b3', '#ffb34c'))
  fill(c, 'M10 -82Q-45 -120 34 -120Q-25 -122 10 -82 M-49 -116Q-34 -148 17 -138Q-42 -141 -49 -116', '#ffcf8d9e')
  glow(c, 0, 0, 144, '#fff65c', '#ff952000')
  const random = randomizer(47)
  for (let i = 0; i < 39; i++) {
    const px = (random() - 0.5) * 169, py = -random() * 130
    const r = random() * 3 + 0.9
    oval(c, px, py, r * 0.6, r * 1.5, '#fffa9a', px * 0.01)
  }
  fill(c, 'M-25 2Q-43 -50 -76 -44Q-49 -64 -15 -15Q-30 -82 -4 -98Q-18 -72 2 -35Q48 -106 72 -52Q37 -89 19 -7Q42 -32 63 -21Q34 -19 30 3Z',
    down(c, -90, 8, '#ff7746', '#ff8a26', '#fff370'))
  fill(c, 'M-313 166Q-175 132 -110 74Q-83 49 -44 0Q-6 -9 46 0Q93 87 143 111L225 166Z',
    down(c, -4, 169, '#a03a62', '#87305d', '#533468'))
  fill(c, 'M41 0Q100 101 151 114L219 165L45 139Q70 114 6 1Z',
    down(c, 0, 147, '#f64e37', '#df484e', '#9c3667'))
  fill(c, 'M-171 120L-43 3L-93 92L-67 86L-150 152Z M94 142L67 68L133 120L106 113L153 151Z', '#54286483')
  fill(c, 'M-49 2Q-8 -10 47 0L71 40L54 29Q62 62 107 89L77 75Q84 111 142 146Q83 130 54 61L31 37L24 15Q7 12 4 34C-6 64 -40 58 -30 80Q-25 103 -90 136Q-36 94 -49 80Q-61 60 -19 41L-12 15L-34 31L-31 18L-81 51Z',
    down(c, 0, 140, '#ffff83', '#ff9928', '#ff5821', '#fe3537'))
  fill(c, 'M-3 1C-7 53 -64 55 -38 85C-66 61 -16 43 -22 8Z M31 6L56 36L36 21L48 48Z', '#fff78d')
  oval(c, 0, 1, 47, 5, '#fff8a3')
  glow(c, 0, 1, 77, '#fff471ae', '#ff943000')
  c.restore()
}

function lighthouse(c: C, x: number) {
  c.save()
  c.translate(x, 341)
  const beam = colors(c.createLinearGradient(0, 0, 295, 0), '#fff9aeaa', '#acefff00')
  fill(c, 'M0 -121L306 -203V-74Z', beam)
  fill(c, 'M-34 0L-19 -98H20L34 0Z', down(c, -97, 0, '#f1ecff', '#cac2ff', '#8e87e2'))
  fill(c, 'M-22 -77H23L26 -55H-26Z M-29 -35H29L32 -14H-32Z', '#ff728a')
  fill(c, 'M-34 0L-19 -98H4L-2 0Z', '#40388471')
  fill(c, 'M16 -98H20L34 0H28Z M-24 -92H22L23 -86H-17Z', '#fff7dd86')
  fill(c, 'M-5 0V-13A6 6 0 0 1 7 -13V0 M-4 -48H5V-37H-4Z', '#343474')
  fill(c, 'M-25 -100V-130L-32 -132Q-9 -147 0 -164Q12 -144 31 -132L25 -130V-100Z M-34 -105H34L24 -93H-24Z', '#373879')
  fill(c, 'M-18 -125H18V-106H-18Z', '#fff8a5')
  fill(c, 'M-20 -136L1 -160L17 -136Z', '#e979a4')
  fill(c, 'M-31 -132L0 -164L-11 -132Z M-34 -105H34V-103H-34Z', '#92deff')
  oval(c, 0, -164, 4, 4, '#fff095')
  for (let p = -30; p <= 30; p += 6) {
    c.fillStyle = '#363471'
    c.fillRect(p, -113, 1.6, 10)
  }
  c.fillRect(-31, -114, 64, 2)
  glow(c, 0, -116, 53, '#fffb9a', '#ffe59a00')
  spark(c, 0, -116, 15, '#fff')
  c.restore()
}

const reefs = [
  ['#ffdc95', '#ff86a5', '#a04f9d', '#ffe6a5', '#ff8ec1', '#b03591'],
  ['#eb6d53', '#963c68', '#472b61', '#ffb349', '#ef5e3a', '#882857'],
  ['#b292ff', '#584ac4', '#332e83', '#75fff2', '#328bbc', '#473285'],
]

// Each reef grows in from the outside of the frame, toward the board.
function reef(c: C, chapter: number, x: number, side: number, height: number) {
  const [rim, rock, dark, top, mid, shade] = reefs[chapter - 3]
  c.save()
  c.translate(x, 427)
  c.scale(side, height)
  oval(c, -72, 9, 263, 18, down(c, 4, 29, dark + '84', dark + '00'))
  oval(c, -58, 3, 259, 5, top)
  const random = randomizer(side + 27)
  for (let i = 0; i < 46; i++) {
    const px = random() * 294 - 122, py = 5 + random() ** 2 * 54
    oval(c, px, py, 5 + 29 * random(), 0.65 + random(), i % 3 ? top + '77' : rock + '4a')
  }
  fill(c, 'M-1600 -63Q-202 -64 -136 -96C-61 -128 -53 -89 -3 -93Q48 -95 73 -56Q82 -43 116 -47Q151 -51 162 -18L187 0H-1600Z',
    down(c, -106, 3, rim, rock, dark))
  fill(c, 'M-185 0L-146 -78Q-80 -103 -47 -76L-74 -19L-44 -23L-39 -62L-14 -77L-29 0 M39 0L54 -49L115 -27L88 -21L82 0', dark + '8f')
  fill(c, 'M-26 0L-13 -76Q-1 -86 31 -76L13 -63L5 -19Z M164 -5Q133 -45 88 -41L132 -35Z', rim + 'aa')
  fill(c, 'M-1600 -77L-167 -96Q-93 -129 -53 -103L-11 -105Q41 -111 73 -56Q-7 -96 -32 -79C-114 -58 -86 -97 -203 -51L-1600 -40Z',
    down(c, -118, -56, top, mid, shade))
  fill(c, 'M-1600 1V-29Q-88 -44 -28 -19Q41 -12 88 -25Q111 -29 127 -18Q166 -16 193 1Z',
    down(c, -36, 0, dark, rock, rim))
  for (const [px, py, scale] of [[-118, -84, 1.35], [-80, -91, 0.72], [28, -72, 1.1],
    [57, -61, 0.5], [-48, -18, 1.43], [-16, -15, 0.94], [89, -16, 1.1], [126, -15, 0.56]]) {
    c.save()
    c.translate(px, py)
    c.scale(scale, scale)
    oval(c, 0, 1, 40, 5, dark + '7c')
    fill(c, 'M-37 1Q-35 -17 -21 -14C-16 -34 16 -36 22 -14Q37 -15 39 0Q2 9 -37 1Z',
      down(c, -30, 3, top, mid, shade))
    fill(c, 'M-19 -17Q-14 -32 8 -27Q-7 -27 -19 -17 M-33 -8Q-33 -13 -22 -12Z', '#fff2beaf')
    for (const [sx, sy, r] of [[-12, -13, 12], [9, -8, 16], [24, -4, 10]]) {
      glow(c, sx, sy, r, top + '80', mid + '00')
    }
    if (chapter === 5 || chapter === 3) {
      oval(c, -11, -19, 2, 1.2, '#ffffc8', -0.34)
      oval(c, -5, -21, 1.3, 1, '#fffbe1')
    }
    c.restore()
  }
  for (const [px, r] of [[-68, 16], [-30, 6], [61, 8], [155, 16], [176, 7], [211, 10]]) {
    oval(c, px, 2, 1.5 * r, 3, '#fcffffaa')
    oval(c, px, -r * 0.43, r, r * 0.67, down(c, -r, 2, rim, rock, dark))
    oval(c, px - 0.28 * r, -r * 0.87, r * 0.37, r * 0.12, '#fffac491', -0.29)
  }
  c.restore()
}

function reflection(c: C, x: number, moon: boolean) {
  const light = moon ? '#9bffff' : '#ffff88'
  const random = randomizer(67)
  c.save()
  c.translate(x, 392)
  c.scale(0.55, 1)
  glow(c, 0, 0, 232, light + '91', light + '00')
  for (let i = 0; i < 90; i++) {
    const d = random()
    const px = (random() - 0.5) * (105 + 210 * d)
    const py = d * d * 209
    oval(c, px, py, 4 + random() * 58, 0.6 + 2.5 * d, light + (i % 4 ? '64' : 'ab'))
    if (i % 15 === 0) spark(c, px, py, 6, '#fffed9')
  }
  c.restore()
}

export function coast(c: C, chapter: number, west: number, east: number) {
  if (chapter === 3) {
    crystals(c, west, 355, 1.04, -0.06)
    crystals(c, east, 349, 0.86, 0.13)
  } else {
    reflection(c, chapter === 4 ? east - 22 : east, chapter === 5)
    if (chapter === 4) volcano(c, west)
    else lighthouse(c, west)
  }
  reef(c, chapter, west - 10, 1, chapter === 4 ? 0.54 : 0.91)
  reef(c, chapter, east + (chapter === 3 ? 0 : 151), -1, chapter === 3 ? 0.94 : 0.79)
  if (chapter === 5) {
    for (const [dx, y, r] of [[-92, 374, 4], [-73, 362, 2], [44, 354, 3], [92, 337, 5], [120, 388, 3]]) {
      glow(c, west + dx, y, r * 4, '#f1ffbcda', '#74ffff00')
      oval(c, west + dx, y, r * 0.58, r * 0.58, '#fcffd8')
    }
  }
}
