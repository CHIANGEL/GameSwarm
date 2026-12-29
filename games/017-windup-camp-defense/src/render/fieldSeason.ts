import { type Ctx, paint, surface, tau } from './fieldPaint'

// Details that sit behind the switchback. Long slivers of light and fractures
// run under the road, so the path stays continuous even on the frozen lake.
export function ice(c: Ctx) {
  const { path, line, oval, grad } = paint(c)
  for (const [x, y, s] of [[38, 162, 1], [475, 176, 0.8], [241, 356, 1.4], [5, 546, 1], [495, 612, 1]]) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    path('M-90 66L106 -66H192L-8 66ZM16 66L216 -66H233L33 66Z', grad(0, -66, 0, 66, '#ffffff00', '#e7fdff55', '#ffffff00'))
    const crack = 'M0 34L90 13L134 16L186 -12L256 -16M90 13L76 -8L34 -36M134 16L159 43L204 53'
    line(crack, '#277db993', 3)
    c.translate(0, 2)
    line(crack, '#ecffffd4', 2)
    for (let i = 0; i < 9; i++) oval(i * 28, 56 * Math.sin(i * 7), 14 + 7 * Math.sin(i), 1.6, '#efffff99')
    c.restore()
  }
}

export function season(c: Ctx, theme: number) {
  const { oval, path, line, grad, glow, shadow } = paint(c)
  function flowers() {
    for (const [x, y, s] of [[-13, 2, 0.68], [12, 0, 0.83], [0, -9, 1]]) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      line('M0 7Q-4 -4 0 -18', '#477c2a', 3)
      path('M-1 5Q-13 4 -15 -6Q-4 -5 -1 5Q1 -8 10 -10Q10 0 -1 5', '#89ca38', '#497d30')
      c.translate(0, -18)
      for (let i = 0; i < 8; i++) {
        c.rotate(tau / 8)
        oval(0, -7, 3.5, 6, x < 0 ? '#ff9866' : '#fffddd', '#c8853e', 0.95)
      }
      oval(0, 0, 5, 5, glow(-1, -2, 7, '#fff858', '#ff9515'), '#b7671a')
      c.restore()
    }
  }
  function fern() {
    for (const a of [-1, -0.4, 0.3, 1]) {
      c.save()
      c.rotate(a)
      line('M0 0Q0 -23 7 -41', '#154d3a', 4)
      for (let i = 0; i < 5; i++) {
        const r = 10 - i
        for (const j of [-1, 1]) {
          oval(i * i * 0.32 + j * r * 0.57, -8 - i * 7, 3.5, r, i > 2 ? '#b1df50' : '#6cb640', '#295e38', 1.4, j * 0.96)
        }
      }
      oval(7, -42, 3.7, 7, '#d3ec66', '#295e38', 1.3, 0.31)
      c.restore()
    }
  }
  function ridge() {
    for (const [x, y, s] of [[-19, 0, 0.73], [6, -3, 1.17], [29, 3, 0.54]]) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      path('M-21 -4L-13 -57L4 -64L17 -56L21 -5L3 2Z', grad(-12, -54, 9, 0, '#ff9d32', '#c55138', '#752744'), '#74293b', 2)
      path('M4 -47L17 -56L21 -5L3 1Z', '#73243a85')
      path('M-13 -57L4 -64L17 -56L4 -47L-14 -51Z', '#ffd066', '#a94622', 1.6)
      path('M-17 -26L4 -19L19 -25L4 -22ZM-15 -40L4 -34L16 -40L4 -36Z', '#ffac57')
      line('M-13 -50L-15 -31M-11 -57L4 -62', '#ffeb8d', 2)
      c.restore()
    }
  }
  function crystals() {
    oval(0, 1, 39, 8, '#bcdeff', '#6a9dce', 1.4)
    for (const a of [-0.85, 0.69, -0.12]) {
      c.save()
      c.rotate(a)
      const k = 1.2 - Math.abs(a) * 0.65
      c.scale(k, k)
      path('M-11 -7L-9 -36L0 -54L10 -37L12 -7L1 0Z', grad(0, -51, 0, -3, '#fff', '#75fcff', '#477ade'), '#3865a3', 2)
      path('M0 -52L2 -28L-9 -36ZM2 -28L10 -36L11 -8L1 -2Z', '#ffffffb8')
      line('M-9 -36L2 -28L9 -36M2 -28L1 -3', '#ecffff', 1.6)
      c.restore()
    }
    oval(0, 2, 24, 5, '#edffff')
  }
  function moonbells() {
    oval(0, -21, 74, 74, glow(0, -21, 74, '#80faff89', '#51ace300'))
    for (const [x, y] of [[-19, -16], [19, -24], [0, -39]]) {
      c.save()
      line('M0 3Q' + x + ' -8 ' + x + ' ' + y, '#96edcf', 3)
      c.translate(x, y)
      path('M0 6Q-13 2 -12 -12L-4 -8L0 -19L5 -8L12 -12Q13 1 0 6Z', grad(0, -16, 0, 6, '#edffff', '#53faff', '#8274fd'), '#2e426c', 1.7)
      oval(0, -5, 3, 7, '#feffdd')
      c.restore()
    }
  }
  const cluster = [flowers, fern, ridge, crystals, moonbells][theme]
  for (const [x, y, s] of [[195, 166, 0.88], [548, 160, 0.69], [662, 208, 0.9], [62, 482, 0.8], [601, 574, 1.1], [165, 557, 0.64]]) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    shadow(0, 2, 31, 6)
    cluster()
    c.restore()
  }
  if (theme === 1) {
    for (const x of [148, 220, 560]) {
      c.save()
      c.translate(x, 0)
      path('M0 0L-193 360H-73L41 0ZM57 0L-45 310H-19L70 0Z', grad(0, 4, 0, 351, '#fffca745', '#fffbb300'))
      c.restore()
    }
  } else if (theme === 4) {
    for (const [x, y] of [[112, 169], [638, 140], [703, 232], [83, 529]]) {
      c.save()
      c.translate(x, y)
      line(y > 500 ? 'M0 -29V-15' : 'M0 -58V-15', '#ffe7a0', 1.6)
      oval(0, -15, 3, 3, '#ffc63f')
      oval(0, 0, 49, 49, glow(0, 0, 49, '#ffce6abf', '#ff943800'))
      path('M5 -13A14 14 0 1 0 13 7Q-6 9 5 -13', grad(0, -14, 0, 14, '#fffbba', '#ffc73c'), '#804839', 1.4)
      c.restore()
    }
  }
}

// Draw each moving motif once. Only its trajectory, rotation and opacity
// depend on the simulation clock. No particles accumulate during a pause.
export function mote(theme: number) {
  const c = surface(32, 32)
  c.translate(16, 16)
  const { grad, path, line, oval, glow } = paint(c)
  if (theme === 0) {
    for (let i = 0; i < 2; i++) {
      c.scale(-1, 1)
      path('M0 1C12 -19 17 -5 9 1Q12 10 2 6Z', grad(0, -7, 0, 6, '#fff8af', '#ff9426'), '#a45920', 1.3)
      oval(9, -4, 2, 2, '#fff')
    }
    line('M0 -4V5', '#572e21', 2.6)
  } else if (theme === 1) {
    path('M-11 6Q-9 -8 12 -5Q7 9 -11 6', '#bddf49', '#356d28')
    line('M-12 7L6 -3', '#fff28d', 1.6)
  } else if (theme === 3) {
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 6)
      line('M0 0V-12M-4 -9L0 -6L4 -9', '#ffffff', 2.5)
    }
  } else {
    const ember = theme === 2
    oval(0, 0, 16, 16, glow(0, 0, 16, ember ? '#ff8a00' : '#aff950', ember ? '#ff361000' : '#abff2800'))
    if (ember) path('M0 7Q-6 4 2 -13Q1 -4 4 -2Q6 4 0 7', '#fff8a2')
    else oval(0, 0, 3.4, 3.4, '#fffde5')
  }
  return c.canvas
}

export function drift(c: Ctx, sprite: HTMLCanvasElement, theme: number, t: number) {
  const count = [6, 14, 25, 45, 25][theme]
  const speed = [0.052, 0.11, -0.15, 0.09, 0.029][theme]
  c.save()
  const alpha = c.globalAlpha
  for (let i = 0; i < count; i++) {
    const phase = i * 2.4 + t * (1.2 + (i % 3) * 0.2)
    const v = i * 0.618 + speed * t * (0.8 + i % 5 * 0.11)
    const u = v - Math.floor(v)
    const x = 32 + (i * 283) % 692 + 26 * Math.sin(phase)
    const y = 53 + u * 575 + 7 * Math.cos(phase * 1.7)
    const r = (theme === 3 ? 3 : 7) + i % 4 * 1.6
    c.save()
    c.globalAlpha = alpha * Math.min(1, u * 9, (1 - u) * 9) * (0.73 + 0.25 * Math.sin(phase * 2))
    c.translate(x, y)
    if (theme === 0) c.scale(0.63 + 0.36 * Math.sin(t * 16 + i), 1)
    c.rotate(theme === 1 || theme === 3 ? phase : Math.sin(phase) * 0.51)
    c.drawImage(sprite, -r, -r, r * 2, r * 2)
    c.restore()
  }
  c.restore()
}
