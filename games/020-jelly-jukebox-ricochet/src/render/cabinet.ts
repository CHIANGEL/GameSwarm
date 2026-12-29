import {
  type Ctx,
  across,
  brown,
  cream,
  disc,
  gem,
  glint,
  grad,
  halo,
  label,
  metal,
  navy,
  note,
  path,
  record,
  rect,
  shadow,
  tau,
} from './draw'

function speaker(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 130, r / 130)
  disc(c, 0, 0, 134, '#172251', '#14204c', 5)
  disc(c, 0, 0, 130, grad(c, -130, 260, '#657fc4', '#192662', '#536eb9'), '#7587c2', 2)
  disc(c, 0, 0, 116, halo(c, 0, 0, 118, '#344a91', '#152359', '#263771', '#101d51', '#2d4289'), '#15285d', 4)
  for (let row = -18; row <= 18; row++)
    for (let col = -18; col <= 18; col++) {
      const px = col * 6 + Math.abs(row % 2) * 3,
        py = row * 6
      if (px * px + py * py > 112 * 112) continue
      disc(c, px, py + 1, 2.3, '#788cda44')
      disc(c, px, py, 2.2, '#071546be')
    }
  for (let i = 0; i < 8; i++) {
    disc(c, 124, 0, 3, '#324b90', '#8fa2dc', 1)
    c.rotate(tau / 8)
  }
  c.restore()
}

function staff(c: Ctx) {
  c.save()
  for (let i = 0; i < 5; i++) {
    c.translate(0, 16)
    path(c, 'M22 972C270 1095 450 811 748 896', null, '#77e6ff70', 3)
  }
  c.restore()
  c.save()
  c.translate(139, 1040)
  c.rotate(-0.17)
  shadow(c, '#68eaff', 9)
  path(
    c,
    'M-15 52C-18 69 8 68 5 46L-3 -30C-6 -72 30 -60 6 -26S-30 -5 -25 20C-21 44 23 41 20 16C18 -4 -15 4 -8 21Q-6 26 -1 26',
    null,
    '#82e4ff',
    4,
  )
  note(c, 221, 14, 47, '#76eaff')
  shadow(c, '#ff9c26', 14)
  note(c, 88, 8, 55, '#ffd257', true)
  shadow(c, '#f049ff', 14)
  note(c, 405, 28, 43, '#ff81fa', true)
  c.restore()
}

function neon(c: Ctx, fn: () => void) {
  shadow(c, '#1acfff', 20)
  fn()
  fn()
  shadow(c)
}

const palettes = [
  ['#405ecd', '#2a42ad', '#23338d', '#152058'],
  ['#25b0e3', '#1167bb', '#194491', '#132355'],
  ['#8655e8', '#5832bc', '#3b208b', '#211452'],
  ['#1e9dbf', '#126585', '#0e4b75', '#152252'],
  ['#ac498f', '#79268a', '#4e2175', '#2b184c'],
]
export function cabinet(c: Ctx, chapter = 0) {
  shadow(c, '#071036b5', 32, 10)
  rect(c, 1, 1, 754, 1342, 110, grad(c, 0, 1344, '#fffbe0', '#f6ddb0', '#ffeab8', '#fff8d6', '#e6bc83'))
  shadow(c)
  rect(
    c,
    7,
    5,
    742,
    1321,
    105,
    across(c, 6, 744, '#ffedbe', '#fffef4', '#fff3d4', '#f9dfae', '#fff9e1', '#fad797'),
    '#fffceb',
    6,
  )
  rect(c, 28, 27, 700, 1286, 91, '#ad6927', cream, 7)
  rect(c, 32, 30, 692, 1278, 88, metal(c, 27, 1286), '#e7b34f', 3)
  rect(c, 38, 38, 680, 1263, 83, null, '#fff3b1', 4)
  shadow(c, '#8e501c77', 12, 5)
  rect(c, 47, 48, 662, 1244, 74, grad(c, 48, 1260, '#fff5d5', '#ffeed0', '#fff6da'), '#a36d30', 3)
  shadow(c)
  rect(c, 52, 54, 652, 1232, 69, null, '#fffef3', 6)
  // Inlaid control rail and score glass.
  rect(c, 78, 100, 596, 11, 5, metal(c, 100, 11), brown, 1)
  rect(c, 193, 66, 327, 81, 22, metal(c, 66, 81), brown, 2)
  rect(c, 199, 72, 315, 69, 17, grad(c, 72, 69, '#102044', '#233868', '#0d1a3b'), '#ffecaa', 4)
  rect(c, 205, 78, 303, 26, 11, '#8dcbff1d')
  rect(c, 316, 78, 3, 57, 1, '#060e2c99')
  gem(c, 230, 105, 17)
  for (const x of [563, 640]) {
    shadow(c, '#9a5c21a0', 4, 4)
    disc(c, x, 106, 32, metal(c, 74, 64), brown, 2)
    shadow(c)
    disc(c, x, 105, 25, grad(c, 80, 50, '#fffef2', '#ffe3a6'), brown, 1.5)
  }
  label(c, '?', 640, 107, 43, '#975117', cream, 3)
  // The blue enamel playfield, recessed into the shell.
  rect(c, 55, 161, 646, 1127, 69, grad(c, 160, 1120, '#b29071', '#ffe6ba', '#fff7dd'))
  rect(c, 62, 173, 632, 1108, 60, halo(c, 368, 671, 648, ...palettes[chapter]), '#fff5da', 3)
  c.save()
  c.clip()
  for (const x of [79, 677]) for (const y of [190, 1253]) speaker(c, x, y, 128)
  rect(c, 63, 173, 630, 1108, 60, grad(c, 173, 250, '#101433a8', '#13286435', '#253c9600'))
  neon(c, () => rect(c, 80, 198, 596, 1078, 40, null, '#6ddfff', 4))
  rect(c, 81, 199, 594, 1077, 40, null, '#d5ffff', 1)
  staff(c)
  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(756, 0)
      c.scale(-1, 1)
    }
    path(
      c,
      'M40 1158L200 1242Q215 1250 215 1262V1310H40Z',
      grad(c, 1160, 140, '#4663c1', '#24378e'),
      '#6886d0',
      5,
    )
    neon(c, () => path(c, 'M50 1161L192 1251Q201 1256 201 1268V1300', null, '#7feeff', 5))
    c.restore()
  }
  c.restore()
  shadow(c, '#41210b7a', 6, 6)
  const tab = 'M104 68H159Q183 68 180 92L174 154Q172 176 152 176H112Q91 176 89 154L82 92Q80 68 104 68'
  path(c, tab, grad(c, 68, 110, '#fff496', '#ffcd35', '#eb8d13'), brown, 4)
  shadow(c)
  path(c, 'M95 104L93 90Q91 79 103 79H161', null, '#fff9ce', 6)
  label(c, 'WAVE', 131, 92, 28, cream, brown, 4)
}

export function cannon(c: Ctx, angle: number, kick: number) {
  c.save()
  c.translate(378, 1212)
  path(
    c,
    'M-74 78L-40 1H40L74 78Z',
    across(c, -74, 148, '#a7641c', '#ffdf79', '#a6560f', '#fff1b3', '#94541e'),
    brown,
    4,
  )
  disc(c, 0, 0, 60, metal(c, -60, 120), brown, 3)
  disc(c, 0, 0, 50, grad(c, -50, 100, '#67472e', '#111948'), cream, 2)
  c.rotate((angle * Math.PI) / 180)
  c.translate(0, kick)
  rect(
    c,
    -23,
    -106,
    46,
    214,
    6,
    across(c, -23, 46, '#604e47', '#a2a6ae', '#fffefa', '#c1c4c7', '#63626a', '#99989e', '#514137'),
    brown,
    3,
  )
  rect(
    c,
    -29,
    -118,
    58,
    22,
    7,
    across(c, -29, 58, '#965013', '#ffd856', '#fffbce', '#e5992e', '#874718'),
    brown,
    3,
  )
  c.beginPath()
  c.ellipse(0, -116, 28, 9, 0, 0, tau)
  c.fillStyle = '#ffea87'
  c.fill()
  c.strokeStyle = '#c5832a'
  c.lineWidth = 2
  c.stroke()
  c.beginPath()
  c.ellipse(0, -116, 19, 5, 0, 0, tau)
  c.fillStyle = '#733b1b'
  c.fill()
  if (kick > 0) disc(c, 0, -120, 47, halo(c, 0, -120, 47, cream, '#ffce4580', '#ffbf0000'))
  c.translate(0, -kick)
  disc(c, 0, 0, 35, metal(c, -35, 70), brown, 3)
  disc(c, 0, 0, 25, '#584239', cream, 2)
  disc(c, 0, 0, 20, halo(c, -6, -8, 29, '#fff', '#afb6c6', '#464355', '#d5d8de'), '#1b2545', 2)
  c.restore()
}

export function logo(c: Ctx, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.rotate(-0.1)
  for (const [title, dy, size, c1, c2, border] of [
    ['JELLY', -43, 135, '#ffb6dd', '#ff247d', '#921450'],
    ['JUKEBOX', 49, 98, '#fff975', '#ff9918', '#aa3d12'],
  ] as const) {
    const gradient = grad(c, dy - size * 0.34, size * 0.73, '#fff9c9', c1, c2)
    label(c, title, 0, dy + 11, size, navy, navy, 36, 433)
    label(c, title, 0, dy + 4, size, border, cream, 23, 433)
    label(c, title, 0, dy + 5, size, border, border, 10, 433)
    label(c, title, 0, dy - 2, size, gradient, border, 6, 433)
  }
  glint(c, -180, -84, 23)
  glint(c, 178, -98, 13)
  glint(c, 110, 11, 14)
  c.restore()
}

// The speaker wings appear only when there is room outside the cabinet.
export function backdrop(c: Ctx, w: number, h: number, scale: number, chapter = 0) {
  const x = w / 2,
    y = h / 2
  c.fillStyle = halo(
    c,
    x,
    y,
    Math.max(w, h) * 0.75,
    palettes[chapter][0],
    palettes[chapter][2],
    palettes[chapter][3],
    '#08133d',
  )
  c.fillRect(0, 0, w, h)
  c.save()
  c.translate(x, y)
  const long = Math.max(w, h)
  for (let i = 0; i < 34; i++) {
    c.rotate(tau / 34)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(long, 0)
    c.lineTo(long, long * 0.09)
    c.fillStyle = '#4979e911'
    c.fill()
  }
  for (let row = 0; row < 9; row++) {
    for (let i = 0; i < w / 12; i++) {
      disc(c, i * 12 - x, row * 11 - y, 3 - row * 0.28, '#8aabfe22')
      disc(c, i * 12 - x, y - row * 11, 3 - row * 0.28, '#8aabfe22')
    }
  }
  c.restore()
  const margin = (w - 756 * scale) / 2
  if (margin < 148) {
    if (h - 1344 * scale > 76)
      logo(c, x, (h - 1344 * scale) / 4 + 3, Math.min(0.37, (h - 1344 * scale) / 520))
    return
  }
  const s = Math.min(margin / 600, h / 1080)
  for (let i = 0; i < 2; i++) {
    c.save()
    c.translate(i ? w - margin / 2 : margin / 2, y)
    c.scale(s, s)
    const mirror = i ? -1 : 1
    c.save()
    c.scale(mirror, 1)
    for (let j = 0; j < 5; j++) {
      c.translate(0, 20)
      path(c, 'M-880 0Q-430 -360 -210 -134T325 -104', null, '#70ccff45', 4)
    }
    for (const [px, py, r] of [
      [-245, -74, 52],
      [228, -12, 47],
      [-156, -405, 50],
      [173, -454, 33],
    ]) {
      shadow(c, '#7adaff', 12)
      note(c, px, py, r, px < 0 ? '#66e7ff' : '#ff64cc', py < -100)
    }
    shadow(c)
    for (let k = 0; k < 25; k++)
      glint(c, Math.sin(32 * k) * 250, Math.cos(7 * k) * 490, 4 + (k % 6) * 2, '#c2faffae')
    c.restore()
    if (!i) logo(c, 0, -215, 1)
    else {
      record(c, 0, -215, 156)
      shadow(c, '#ff753d', 10)
      note(c, 0, -221, 63, '#ffec76', true)
      shadow(c)
      path(c, 'M157 -311L186 -202 119 -139', null, navy, 24)
      path(c, 'M157 -311L186 -202 119 -139', null, metal(c, -312, 176), 16)
      disc(c, 157, -311, 26, metal(c, -337, 52), brown, 3)
      gem(c, 157, -311, 15)
      c.save()
      c.translate(112, -134)
      c.rotate(-0.73)
      rect(c, -31, -15, 63, 30, 9, metal(c, -15, 30), brown, 3)
      c.restore()
    }
    c.globalAlpha = 0.77
    speaker(c, 0, 472, 190)
    c.restore()
  }
}
