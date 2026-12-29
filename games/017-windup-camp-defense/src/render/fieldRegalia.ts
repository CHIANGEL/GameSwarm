import { type Ctx, brass, ink, paint, steel } from './fieldPaint'

export const kings = [
  ['#f7c9ff', '#d968eb', '#8c38b2', '#572281', '#38134c', '#ff78cb'],
  ['#fffd90', '#99eb52', '#1fb878', '#146461', '#153540', '#91ec66'],
  ['#fffaa3', '#ffa02e', '#f64022', '#a41339', '#501435', '#ffc332'],
  ['#fff', '#96ffff', '#459dff', '#3341bb', '#25275a', '#91faff'],
  ['#ffd4fe', '#a489ff', '#5245bd', '#322071', '#181540', '#e17bff'],
]
export const shells = [
  ['#fce1f6', '#99639c', '#573861', '#34203b', '#754363'],
  ['#ffda87', '#b07537', '#7a4321', '#432230', '#904f23'],
  ['#ff9446', '#6d3748', '#32203b', '#221c2b', '#f15824'],
  ['#edffff', '#a0eaff', '#518eef', '#35458e', '#bff9ff'],
  ['#fcb4ff', '#8546cd', '#492480', '#1d193d', '#9646bf'],
]
const frost = ['#fff', '#a4ffff', '#39c4f9', '#4475de', '#c5faff']

export function horns(c: Ctx, chapter: number) {
  const { path, grad, line } = paint(c)
  for (const j of [-1, 1]) {
    c.save()
    c.scale(j, 1)
    if (chapter === 1) {
      const d = 'M18 -8Q46 -14 38 -39M37 -20Q46 -20 48 -31M39 -28Q30 -30 29 -37'
      line(d, ink, 8)
      line(d, grad(0, -39, 0, -9, '#fff7a3', '#eba342', '#86401b'), 4.5)
    } else if (chapter === 2) {
      path('M15 -6Q39 -10 47 -38Q53 -6 24 6Z', grad(32, -32, 39, 3, ...shells[2]), ink, 2.3)
      line('M44 -15L37 -11L38 -6L30 -4', '#ffb018', 2.7)
    } else if (chapter === 4) {
      path('M17 -13Q33 -38 50 -29Q40 -25 46 -13Q37 -16 39 -4Q30 -7 27 4Z', grad(28, -30, 38, -4, ...shells[4]), ink, 2.1)
      line('M22 -7Q33 -23 46 -28M28 -8L41 -16', '#eeb4ff', 1.8)
    } else {
      path('M20 0Q39 -3 42 -23Q29 -11 15 -15L9 -9Z', grad(29, -20, 36, -2, ...(chapter === 3 ? frost : brass)), ink, 2)
    }
    c.restore()
  }
}

export function crown(c: Ctx, chapter: number) {
  const { path, grad, line, oval } = paint(c)
  c.save()
  c.translate(6, 0)
  const gold = grad(-13, -43, 8, -17, ...brass)
  if (chapter === 0) {
    path('M-16 -17L-23 -40L-9 -32L-1 -48L8 -32L21 -40L16 -17Q0 -22 -16 -17Z', gold, ink, 2.2)
    for (const [x, y] of [[-23, -40], [-1, -48], [21, -40]]) oval(x, y, 3.3, 3.3, '#ffdf51', ink, 1.8)
  } else if (chapter === 1) {
    for (const a of [-1, 1, 0]) {
      c.save()
      c.translate(0, -19)
      c.rotate(a * 1.02)
      path('M0 0Q-18 -10 0 -33Q18 -13 0 0', grad(0, -32, 1, -1, '#fff783', '#95e73c', '#0d8153'), ink, 2)
      line('M0 -3V-24M0 -11L5 -16', '#faff91', 1.8)
      c.restore()
    }
  } else if (chapter === 2) {
    path('M-18 -15Q-26 -24 -21 -40L-13 -32Q-3 -39 -6 -52Q8 -48 10 -33L20 -43Q26 -25 15 -16Z', grad(0, -50, 0, -16, '#fff54f', '#ff7824', '#d20c29'), ink, 2)
    path('M-14 -20L-14 -30L-10 -27L0 -44L6 -29L15 -34L12 -20Z', '#fff35f')
  } else if (chapter === 3) {
    for (const a of [-0.79, 0.79, 0]) {
      c.save()
      c.translate(0, -16)
      c.rotate(a)
      path('M0 -36L10 -16L5 -2H-6L-10 -18Z', grad(-7, -31, 6, -7, ...frost), '#29375e', 2.1)
      path('M0 -33L0 -4L-8 -18Z', '#edffff')
      c.restore()
    }
  } else {
    path('M-20 -17L-24 -35L-10 -28L10 -28L22 -36L16 -17Z', grad(0, -35, 0, -18, ...shells[4]), ink, 2)
    path('M-1 -52A17 17 0 1 0 16 -32Q-7 -27 -1 -52Z', gold, ink, 2)
    path('M10 -52L13 -46L19 -44L13 -42L10 -36L8 -42L2 -44L8 -46Z', '#fffaa6', ink)
  }
  line('M-15 -18Q0 -22 16 -18', ink, 7)
  line('M-15 -18Q0 -22 16 -18', chapter === 3 ? '#dcffff' : '#ffd74a', 3.6)
  const gem = ['#fc1351', '#06e7af', '#fa3122', '#195de6', '#ee45ea'][chapter]
  path('M-7 -24L0 -33L7 -24L0 -16Z', grad(0, -30, 5, -17, '#fff', gem, '#72174e'), ink, 1.9)
  c.restore()
}

export function buckler(c: Ctx) {
  const { path, grad, line, oval } = paint(c)
  c.save()
  c.translate(-23, 0)
  c.rotate(-0.12)
  const d = 'M0 -22Q8 -16 21 -15L19 2Q17 16 0 24Q-17 16 -19 2L-21 -15Q-8 -16 0 -22Z'
  path(d, grad(-8, -19, 8, 22, ...steel), ink, 2.5)
  c.scale(0.79, 0.79)
  path(d, grad(0, -22, 6, 22, '#88e7ff', '#4075d6', '#202365'), ink, 2)
  path('M0 -20V22Q-16 13 -18 0L-20 -14Z', '#12115856')
  for (const y of [-8, 2]) {
    c.translate(0, y)
    path('M-12 0L0 -6L12 0V7L0 1L-12 7Z', grad(0, -5, 0, 6, '#fffcc5', '#ffb62c'), ink, 1.5)
    c.translate(0, -y)
  }
  for (const x of [-22, 22]) oval(x, -12, 2.3, 2.3, '#fff6aa', ink, 1.3)
  line('M-22 -5Q-21 11 -9 17', '#efffff', 2.3)
  c.restore()
}
