// Bake metal, enamel and feathers into the renderer's mip chain once. All king
// attachments use the original SVG's 240-unit viewBox and its sloping brow.
type Brush = CanvasRenderingContext2D
type Paint = string | CanvasGradient
type Stamp = (id: string, size: number, draw: (c: Brush) => void) => void
type Sprite = (c: Brush, id: string, x: number, y: number, size: number, h?: number) => void

const ink = '#291947'
const pearl = '#fffde4'
const gold = ['#fffeba', '#ffcf15', '#ef680d', '#fff571']
const skies = [
  ['#ffffff', '#fffef1', '#74dcff', '#3970e3'],
  ['#fff866', '#ffb227', '#ff4224', '#ae0c51'],
  ['#efffff', '#70ffda', '#08c2b4', '#3157c7'],
  ['#ffaafe', '#ba63ff', '#5930c9', '#24195f'],
]

function enamel(c: Brush, y: number, h: number, colors = gold) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

// Recolour the cool enamel of the whale. Preserve the crown,
// eyes, linework and the original luminance transitions under the highlights.
function tint(c: Brush, theme: number) {
  if (!theme) return
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height)
  const p = pixels.data
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2]
    if (b <= r || b < 115 || b < g - 4) continue
    if (theme === 1) {
      p[i] = b
      p[i + 1] = 0.72 * g + 0.28 * r
      p[i + 2] = r + (b - g) * 0.32
    } else if (theme === 2) {
      p[i + 1] = 0.68 * b + 0.32 * g
      p[i + 2] = 0.76 * g + 0.24 * b
    } else {
      p[i] = 0.51 * g + 0.24 * b + 0.25 * r
      p[i + 1] = 0.52 * r + 0.48 * g
    }
  }
  c.putImageData(pixels, 0, 0)
}

// A pinion, a flame, a prism and a fork of lightning. Reuse these profiles
// for the tail, the dorsal crest and the pair of unfolding battle fins.
const fins = [
  'M0 0Q2-24 41-19Q78-15 103-34Q98-6 71 3L85 3Q75 16 52 15L62 19Q30 31 0 0Z',
  'M0 0Q6-28 42-24L33-13Q68-29 93-16Q74-15 65-5Q86 0 104-9Q84 26 45 13L54 23Q16 24 0 0Z',
  'M0 0L35-22L104-6L70 11L40 21Z',
  'M0 0L38-30L48-17L101-32L68 0L83 4L35 28L43 11Z',
]
const facets = [
  'M10-5Q25-18 53-13Q79-13 94-25Q74-5 49-7Q21-12 10-5M18 2Q44 8 68 0Q43 15 18 2',
  'M6 0Q23-16 43-8L37-2Q60-12 76 1Q65 1 52 6Q24 16 6 0',
  'M5 0L36-17L95-6L47-4ZM47-4L40 17L67 8L95-6Z',
  'M7 0L37-22L36-10L88-26L48-4L53-13Z',
]

export function prepareRegalia(
  stamp: Stamp,
  mip: Record<string, HTMLCanvasElement[]>,
  path: (c: Brush, d: string, fill: Paint, stroke?: string, width?: number) => void,
  circle: (c: Brush, x: number, y: number, r: number, fill?: Paint) => void,
) {
  function jewel(c: Brush, x: number, y: number, size: number, color: string) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    path(c, 'M-13 0L0-16L13 0L0 16Z', enamel(c, -14, 28), ink, 2.6)
    path(c, 'M-8 0L0-10L8 0L0 10Z', color, ink, 1.6)
    path(c, 'M-6 0L0-8L2-4L-3 1Z', 'white')
    c.restore()
  }

  skies.forEach((colors, theme) => {
    function fin(c: Brush, x: number, y: number, angle: number, k: number) {
      c.save()
      c.translate(x, y)
      c.rotate(angle)
      c.scale(k, k)
      path(c, fins[theme], enamel(c, -23, 46, colors), ink, 5)
      path(c, facets[theme], theme === 1 ? '#fffd94' : '#ffffffba')
      c.restore()
    }
    stamp('whale' + theme, 640, (c) => {
      c.lineJoin = 'round'
      c.scale(100 / 320, 100 / 320)
      c.translate(-120, -113.5)
      c.drawImage(mip.king[0], 0, -6.5, 240, 240)
      tint(c, theme)
      c.globalCompositeOperation = 'destination-over'
      if (theme === 3) {
        // A split bat sail and a pair of gold lightning conductors.
        path(
          c,
          'M111 65Q145-34 198-29Q180-6 186 16Q165 8 155 38Q137 30 111 65M198 67L246-24L247 16L274-6L256 63Q238 43 223 76Z',
          enamel(c, -18, 84, colors),
          ink,
          5,
        )
        path(c, 'M213 58L241-1L239 32L264 9L245 46L243 30Z', pearl)
      } else {
        fin(c, 135, 68, -1.38, theme === 1 ? 0.98 : 0.81)
        fin(c, 147, 76, -0.98, 0.79)
        fin(c, 206, 60, -0.6, 0.76)
        fin(c, 202, 61, -1.27, 0.83)
        if (theme === 1) {
          fin(c, 207, 115, -0.84, 0.79)
          fin(c, 199, 145, -0.6, 0.76)
        }
      }
      c.globalCompositeOperation = 'source-over'
      // The silhouette on the leading edge stays visible even at phone scale.
      if (theme === 0) {
        c.save()
        c.translate(31, 88)
        c.rotate(0.79)
        path(c, 'M-76 0Q-54-7 2-15Q15 0 2 15Q-40 10-76 0', enamel(c, -13, 29), ink, 4)
        path(c, 'M-45-4L-40 5L-35 6L-39-5ZM-25-8L-19 9L-14 10L-20-9Z', pearl)
        c.restore()
      } else if (theme === 1) {
        path(
          c,
          'M43 80C8 113-34 62-9 10Q-7 47 39 47Q63 52 43 80Z',
          enamel(c, 10, 82, [pearl, '#ffbd1b', '#ee4117', '#780e4a']),
          ink,
          5,
        )
        path(c, 'M-9 28Q0 52 30 52L19 60Q0 57-9 28', pearl)
      } else if (theme === 2) {
        fin(c, 39, 80, -1.95, 0.98)
        fin(c, 35, 83, -2.71, 0.71)
        fin(c, 38, 75, -2.26, 0.51)
      } else {
        path(c, 'M42 68L-34 56L-11 35L-31 5L46 39L17 51Z', enamel(c, 10, 55), ink, 5)
        path(c, 'M-19 14L32 40L7 50L-17 50L2 36Z', pearl)
        fin(c, 34, 76, -2.94, 0.61)
      }
      jewel(c, 36, 79, 1, colors[2])
      fin(c, 181, 188, 0.4, 0.82)
      fin(c, 177, 194, 0.81, 0.67)
      jewel(c, 163, 187, 1.32, colors[2])
    })
    stamp('fan' + theme, 288, (c) => {
      c.lineJoin = 'round'
      c.scale(100 / 144, 100 / 144)
      for (let j = 2; j >= 0; j--) fin(c, -52, 20, j * 0.49 - 0.6, 1.04 - j * 0.099)
      jewel(c, -8, 13, 0.95, colors[2])
    })
  })

  stamp('diadem', 360, (c) => {
    c.lineJoin = 'round'
    c.scale(0.56, 0.56)
    const g = enamel(c, -67, 92)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      path(c, 'M0 13L34-42L44-8L80-23Q72 17 40 35L0 39Z', g, ink, 4)
      path(c, 'M41 23L68-13L43 0L34-28L28 10Z', '#fffbba')
      jewel(c, 52, 3, 0.79, '#fe2666')
      c.restore()
    }
    path(c, 'M-27 8L0-76L27 8L0 37Z', g, ink, 4)
    jewel(c, 0, -35, 1.88, '#ff2551')
  })
  stamp('visor', 300, (c) => {
    c.lineJoin = 'round'
    c.scale(100 / 156, 100 / 156)
    c.translate(-72, -104)
    const g = enamel(c, 75, 60)
    path(
      c,
      'M69 94Q107 77 142 53L127 82L148 77L130 110L122 98Q87 110 69 137L55 124Q39 111 17 111L12 122L-2 89L19 96L9 77Z',
      g,
      ink,
      4,
    )
    path(c, 'M78 106L129 69L118 90L137 84L128 96ZM55 107L22 87L29 101L10 97L21 105Z', '#fffb93')
    jewel(c, 68, 104, 1.54, '#ff174f')
  })

  for (let v = 0; v < 4; v++) {
    stamp('elite' + v, 288, (c) => {
      c.scale(100 / 144, 100 / 144)
      c.lineJoin = 'round'
      const base = mip[['slime2', 'bee', 'jelly', 'slime2'][v]][0]
      if (v === 3) {
        // The heavy bubble is encased in a round, riveted steel porthole.
        const steel = enamel(c, -54, 108, ['#edffff', '#66f6ff', '#047bc3', '#6d34c6'])
        circle(c, 0, 0, 55, ink)
        circle(c, 0, 0, 52, steel)
        circle(c, 0, 0, 44, ink)
        circle(c, 0, 0, 41, '#3069b0')
        c.drawImage(base, -43, -42, 86, 86)
        for (let j = 0; j < 8; j++) {
          c.rotate(Math.PI / 4)
          circle(c, 0, 48, 3.8, ink)
          circle(c, -0.6, 47.5, 2.6, pearl)
        }
        path(c, 'M-18 33L0 28L18 33Q17 51 0 59Q-17 51-18 33Z', steel, ink, 3)
        path(c, 'M0 33L12 36Q11 46 0 53Z', pearl)
      } else {
        if (v === 1) {
          path(c, 'M9-22Q48-47 63-32Q74-19 21-5M28 14L64-6L33-7', enamel(c, -39, 47), ink, 3)
        }
        if (v === 2) {
          for (const x of [-44, 44]) {
            circle(c, x, -20, 12, ink)
            circle(c, x, -20, 9, enamel(c, -28, 17))
            jewel(c, x, -20, 0.52, '#ec3dff')
          }
        }
        c.drawImage(base, -50, -50, 100, 100)
      }
      if (v === 1) {
        c.translate(-18, 11)
        c.rotate(-0.27)
      } else if (v === 2 || v === 3) c.translate(0, -4)
      path(
        c,
        'M-25-44L-23-60L-10-49L0-65L12-49L26-59L21-37Q-3-43-22-34Z',
        enamel(c, -62, 28),
        '#672333',
        3,
      )
      path(c, 'M-19-41Q-3-47 19-42Q-3-44-19-38Z', pearl)
      if (v) jewel(c, 0, -48, 0.67, v === 2 ? '#28fffe' : '#ff185f')
    })
  }
  // Small formation guards have their own shield-shaped silhouette, with the
  // coronet built into the helmet so adjacent guards never share a floating crown.
  stamp('elite4', 144, (c) => {
    c.lineJoin = 'round'
    path(c, 'M-42-22L0-36L42-22Q43 26 0 46Q-43 26-42-22Z', enamel(c, -35, 73), ink, 6)
    path(
      c,
      'M-34-16L0-27L34-16Q32 19 0 36Q-32 19-34-16Z',
      enamel(c, -26, 56, ['#fc764d', '#ed183c', '#820a48']),
      ink,
      4,
    )
    path(c, 'M-36-12L0-5L36-12L30 9L0 23L-30 9Z', '#281035')
    path(c, 'M-25-6L-6 1V10Q-21 11-25-6M25-6L6 1V10Q21 11 25-6', '#ffff8b')
    path(c, 'M-24-38L-9-30L0-44L9-30L24-38L18-20L0-13L-18-20Z', enamel(c, -44, 32), ink, 5)
    path(c, 'M0-35L6-26L0-20L-6-26Z', 'white')
  })
  stamp('alert', 96, (c) => {
    c.lineJoin = 'round'
    path(c, 'M-42 27L-9-37Q0-51 9-37L42 27Q48 40 31 40H-31Q-48 40-42 27Z', '#e10d36', '#fff8c4', 5)
    path(c, 'M-7-19Q0-25 7-19L5 7H-5Z', pearl)
    circle(c, 0, 20, 6.5, pearl)
  })
  stamp('flame', 120, (c) => {
    c.lineJoin = 'round'
    path(
      c,
      'M-44-10L-19-11L-28-22Q0-17 12-20C55-34 51 28 18 21L-26 17L-13 12Z',
      enamel(c, -19, 40, ['#ff861b', '#ff410e', '#e40c32']),
      '#7e1238',
      5,
    )
    path(c, 'M-27-5L10-11Q37-23 36 2Q33 22 11 10L-10 6L0 3Z', '#ffde24')
    circle(c, 23, 0, 10, pearl)
  })
  stamp('frost', 112, (c) => {
    for (let j = 0; j < 3; j++) {
      c.rotate((Math.PI * 2) / 3)
      path(c, 'M0 0Q-2-38 39-23L27-10L45-7Q40 13 7 19Z', '#51faff', '#132977', 6)
    }
    circle(c, 0, 0, 27, '#13368d')
    circle(c, 0, 0, 21, '#057fff')
    path(c, 'M0-21L16 0L0 21L-16 0Z', 'white')
  })
  stamp('thunder', 120, (c) => {
    circle(c, 0, 0, 46, '#31104f')
    circle(c, 0, 0, 40, '#ffc4ff')
    circle(c, 0, 0, 36, enamel(c, -34, 65, ['#e333ff', '#7620d1', '#4b106f']))
    path(c, 'M4-30H23L7-6H24L-20 31L-8 6H-25Z', 'white', ink, 3)
  })
}

export function king(c: Brush, sprite: Sprite, theme: number, phase: number, crown: boolean, t: number) {
  if (phase >= 2) {
    const open = phase === 3
    for (let side = -1; side <= 1; side += 2) {
      c.save()
      c.scale(side, 1)
      c.translate(83, 20)
      c.rotate((open ? -0.36 : 0.33) + 0.12 * Math.sin(t * 5))
      const k = open ? 1.1 : 0.94
      sprite(c, 'fan' + theme, 52 * k, -20 * k, 144 * k)
      c.restore()
    }
  }
  if (crown) {
    c.save()
    c.translate(-40, -100)
    c.rotate(-0.16)
    sprite(c, 'diadem', 0, 0, 179)
    c.restore()
  }
  sprite(c, 'whale' + theme, 0, 0, 320)
  if (phase === 3) sprite(c, 'visor', -48, -9.5, 156)
  if (crown) sprite(c, 'glint', -54, -143, 40 + Math.sin(t * 5) * 18)
}
