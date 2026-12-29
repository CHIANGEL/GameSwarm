import type { Brick, Peg } from '../core/types'
import {
  type Ctx,
  brown,
  cream,
  disc,
  glint,
  gold,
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
  sprite,
  tau,
} from './draw'

const jelly = [
  ['#a71b60', '#ff4b9f', '#ff98ca', '#e92377'],
  ['#b3530a', '#ff9912', '#ffc04d', '#fb6d0a'],
  ['#b67716', '#ffdf38', '#fff492', '#ffc01c'],
  ['#b73914', '#ff6a33', '#ffa85e', '#ef4620'],
  ['#2e72ac', '#63dafa', '#bdf9ff', '#2c9ae5'],
  ['#551abc', '#9654ff', '#dda7ff', '#632bdc'],
]
export const colors = jelly.map((p) => p[1])
const cache = new Map<string, HTMLCanvasElement>()
export function clearSprites() {
  cache.clear()
}
function cached(key: string, w: number, paint: (src: Ctx) => void) {
  if (!cache.has(key)) {
    cache.set(
      key,
      sprite(w, w, 1.5, (src) => {
        src.translate(w / 2, w / 2)
        paint(src)
      }),
    )
  }
  return cache.get(key)!
}
function stamp(c: Ctx, key: string, w: number, paint: (src: Ctx) => void) {
  c.drawImage(cached(key, w, paint), -w / 2, -w / 2, w, w)
}

// Share the same small set of painted sprites across every ball in a volley.
export type Fleck = 'chip' | 'drop' | 'spark' | 'note'
export function effectSprite(kind: Fleck | 'bloom', tint: string) {
  const key = kind + tint
  const img = cache.get(key)
  if (img) return img
  const size = kind === 'bloom' ? 128 : 28
  return cached(key, size, (c) => {
    if (kind === 'bloom') {
      disc(c, 0, 0, 64, halo(c, 0, 0, 64, '#fff', cream, tint + '99', tint + '00'))
      glint(c, 0, 0, 62, '#ffffffec')
      c.rotate(Math.PI / 4)
      glint(c, 0, 0, 49, '#ffffffac')
    } else if (kind === 'note') note(c, 0, 0, 21, tint)
    else if (kind === 'spark') {
      glint(c, 0, 0, 14, tint)
      glint(c, 0, 0, 10, '#fff')
    } else if (kind === 'chip') {
      path(
        c,
        'M-10 -5Q-9 -11 -4 -11L7 -8Q12 -7 10 -1L6 8Q4 12 -2 10L-9 6Q-12 4 -10 -5Z',
        grad(c, -11, 22, cream, tint, tint),
        '#fffadacc',
        1.5,
      )
      path(c, 'M-10 0L-3 5 9 0 5 9 -2 10 -9 6Z', '#55104d44')
      path(c, 'M-7 -4Q-7 -9 -2 -8', null, cream, 2.4)
    } else {
      path(c, 'M-12 0Q-3 -7 4 -7A7 7 0 1 1 4 7Q-3 7 -12 0Z', tint, '#fffadacc', 1.5)
      disc(c, 5, -3, 2, '#fff')
    }
  })
}

function keycap(c: Ctx, color: number, triangle: boolean, flip: boolean) {
  const [dark, mid, light, low] = jelly[color]
  shadow(c, '#061543a0', 6, 5)
  if (triangle) {
    c.scale(flip ? -1 : 1, 1)
    path(c, 'M-35 34V-35H34Z', grad(c, -33, 65, light, mid, low), dark, 5)
    shadow(c)
    path(c, 'M-33 33V-33H33Z', null, cream, 3)
    path(c, 'M-28 -14V-28H2', null, '#fff9', 4)
    c.scale(flip ? -1 : 1, 1)
    return
  }
  rect(c, -37, -35, 74, 74, 15, dark)
  shadow(c)
  rect(c, -36, -36, 72, 72, 14, grad(c, -36, 72, light, mid, low, mid), light, 2)
  rect(c, -33, -33, 66, 66, 12, halo(c, 0, 5, 38, mid, mid, low), light, 2)
  rect(c, -32, -32, 64, 63, 12, grad(c, -32, 63, '#fff7', '#fff1', '#fff0', '#fff3'))
  rect(c, -31, -31, 62, 23, 11, grad(c, -31, 23, '#fff5', '#fff0'))
  path(c, 'M-28 -19 Q-27 -28 -16 -28 L-14 -28 Q-20 -24 -22 -20 Q-26 -16 -28 -19Z', '#fffdea')
  disc(c, -27, -13, 2.2, '#fffee0c0')
  path(c, 'M-9 -28 L5 -28', null, '#fff9', 3)
  path(c, 'M29 17Q30 30 16 29 Q16 26 21 24L27 17Z', '#fff8ceba')
  path(c, 'M-12 30L8 30', null, '#fff5', 2)
}

export function keyColor(k: Brick) {
  return k.shield ? 4 : k.kind === 'core' || k.kind === 'boss' ? 5 : k.color
}
export function hitFlash(hit: number) {
  return Math.max(0, Math.min(1, (hit - 0.65) / 0.29))
}
const hpX = (k: Brick) => (k.kind === 'ramp' ? (k.flip ? 14 : -14) : 0)
const hpY = (k: Brick) => (k.kind === 'ramp' ? -14 : k.kind === 'core' ? 9 : 2)

// The renderer can paint effects above the balls. Collect only the keys actually
// drawn on this canvas so a single clip protects all HP, including ramp labels.
const drawnKeys = new WeakMap<Ctx, Brick[]>()
export function protectCounters(c: Ctx, drop: number, active: boolean) {
  const keys = drawnKeys.get(c)
  if (!keys?.length) return
  if (!active) {
    keys.length = 0
    return
  }
  // The two descending boards move at most twelve units per turn.
  const slide = Math.ceil(12 * drop * drop)
  c.beginPath()
  c.rect(0, 244, 756, 760)
  for (const k of keys) {
    if (!k?.hp) continue
    const tri = k.kind === 'ramp'
    const x = k.x + hpX(k),
      y = k.y + hpY(k)
    const w = tri ? 19 : k.hp > 99 ? 31 : k.hp > 9 ? 27 : 16
    const h = tri ? 15 : 21
    c.rect(x - w, y - h - slide, w * 2, 2 * h + slide)
  }
  c.clip('evenodd')
  keys.length = 0
}

export function drawBrick(c: Ctx, k: Brick, hit: number, locked = false) {
  let keys = drawnKeys.get(c)
  if (!keys) drawnKeys.set(c, (keys = []))
  keys[k.id] = k
  const color = keyColor(k),
    tri = k.kind === 'ramp'
  c.save()
  c.translate(k.x, k.y)
  if (hit > 0) {
    c.save()
    const phase = (1 - hit) * 11.5
    const squash = hit * (Math.cos(phase) + 0.26 * Math.sin(phase))
    c.scale(1 + squash * 0.15, 1 - squash * 0.21)
  }
  stamp(c, 'k' + color + (tri ? String(k.flip) : ''), 92, (src) => keycap(src, color, tri, k.flip))
  if (k.kind === 'boss' || k.kind === 'core') {
    if (k.kind === 'boss') {
      stamp(c, 'record', 72, (src) => record(src, 0, 0, 32))
      for (let j = 0; j < Math.ceil((3 * k.hp) / k.max); j++) rect(c, -22 + 16 * j, -25, 13, 5, 2, gold)
    } else {
      stamp(c, 'core', 72, (src) => note(src, -3, -21, 21, cream, true))
      rect(c, -34, -34, 68, 68, 12, null, cream, 3)
    }
  } else if (k.shield) {
    path(c, 'M-32 -8L-12 -31H4L-32 4ZM12 33L33 12V20L23 32Z', '#ecffff9c')
    path(c, 'M12 -28L-26 19M-2 32L33 -7', null, '#fff7', 3)
  } else if (k.kind === 'anchor') {
    for (const x of [-25, 25]) for (const y of [-25, 25]) disc(c, x, y, 4, navy, '#fff2bc', 2)
    rect(c, -34, -34, 68, 68, 12, null, '#24324c99', 3)
  }
  if (k.hp <= k.max * 0.5 && !tri && k.kind !== 'boss') {
    path(c, 'M34 7L24 15 28 20 13 35 M24 15L16 14', null, jelly[color][0], 2.6)
    if (k.hp <= k.max * 0.25) path(c, 'M-32 -16L-20 -17 -19 -24 -7 -34', null, jelly[color][0], 2.6)
  }
  if (k.plate) {
    stamp(c, 'plate', 86, (src) => {
      path(
        src,
        'M-36 20L-25 26H25L36 20V33L0 40L-36 33Z',
        grad(src, 21, 18, '#effaff', '#99abcd', '#46649a'),
        navy,
        3,
      )
      path(src, 'M-33 25L-24 29H24L33 25', null, cream, 2)
      for (const x of [-28, 28]) disc(src, x, 32, 2.4, navy)
    })
  }
  if (hit > 0) {
    const white = hitFlash(hit)
    if (white > 0) {
      c.globalAlpha *= white
      if (tri) {
        if (k.flip) c.scale(-1, 1)
        path(c, 'M-35 34V-35H34Z', '#ffffffad', '#fff', 4)
      } else rect(c, -36, -36, 72, 72, 14, '#ffffffad', '#fff', 4)
    }
    // Keep HP and locks upright, at full contrast, outside the squash and flash.
    c.restore()
  }
  const x = hpX(k),
    y = hpY(k)
  const size = tri ? 24 : k.hp > 99 ? 29 : k.kind === 'boss' || k.kind === 'core' ? 32 : 37
  const edge = color === 2 ? '#a06410' : k.kind === 'boss' ? navy : jelly[color][0]
  label(c, k.hp, x, y + 1, size, edge, edge, 5, tri ? 32 : 56)
  label(c, k.hp, x, y - 1, size, '#fffef6', edge, 3, tri ? 32 : 56)
  if (locked) {
    c.translate(24, -23)
    path(c, 'M-7 -1V-7A7 7 0 0 1 7 -7V-1', null, navy, 8)
    path(c, 'M-7 -1V-7A7 7 0 0 1 7 -7V-1', null, cream, 4)
    rect(c, -13, -4, 26, 20, 6, grad(c, -4, 20, '#fff04a', '#ff798b', '#92faff'), navy, 3)
    disc(c, 0, 4, 3, navy)
    rect(c, -1.6, 4, 3.2, 7, 1, navy)
  }
  c.restore()
}

export function starPath(c: Ctx, r: number) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10 - Math.PI / 2,
      rad = i % 2 ? r * 0.54 : r
    c.lineTo(rad * Math.cos(a), rad * Math.sin(a))
  }
  c.closePath()
}
export function star(c: Ctx, active: boolean, rainbow = false) {
  if (active) disc(c, 0, 0, 62, halo(c, 0, 0, 62, rainbow ? '#ff98df' : '#ffb61f', '#ffd55a68', '#ffd85500'))
  starPath(c, 33)
  c.strokeStyle = active ? '#864215' : '#172666'
  c.lineWidth = 9
  c.stroke()
  if (!active) {
    c.strokeStyle = '#d3dbf8'
    c.lineWidth = 4
    c.stroke()
    return
  }
  const g = c.createConicGradient(-Math.PI * 0.5, 0, 0)
  const palette = ['#ffec48', '#ff6781', '#ff83f1', '#6f8aff', '#43f5ff', '#73ff85', '#ffec48']
  palette.forEach((v, i) => g.addColorStop(i / 6, v))
  c.fillStyle = rainbow ? g : grad(c, -33, 33, '#ffe899', '#ffbe32', '#ec8a0c')
  c.fill()
  c.strokeStyle = rainbow ? cream : '#ffdc69'
  c.lineWidth = 5
  c.stroke()
  c.strokeStyle = rainbow ? '#ffffff8c' : '#b46f10'
  c.lineWidth = 1.5
  c.stroke()
  if (!rainbow) {
    for (let i = 0; i < 5; i++) {
      c.rotate(tau / 5)
      path(c, 'M0 0L0 -29L9 -12Z', i < 2 ? '#fff5a0' : '#ffdc57')
      path(c, 'M0 0L0 -29L-9 -12Z', i < 2 ? '#ffcc44' : '#fffad0')
    }
  } else disc(c, 0, 0, 24, halo(c, 0, 0, 24, cream, '#ffffff9c', '#fff0'))
}

export function drawPeg(c: Ctx, p: Peg, t: number, pulse: number) {
  if (p.kind === 'note' && !p.active) return
  const rainbow = p.kind === 'refresh'
  c.save()
  c.translate(p.x, p.y)
  const q = 1 + pulse * (0.14 + 0.12 * Math.cos((1 - pulse) * tau)) + (rainbow ? 0.07 * Math.sin(4 * t) : 0)
  c.scale(q, q)
  if (p.kind === 'note') {
    c.translate(0, 3 * Math.sin(3 * t + p.id))
    stamp(c, 'note', 88, (src) => {
      shadow(src, '#2df7e9', 10)
      note(src, -15, -7, 40, '#5fffac')
      shadow(src)
      label(src, '+3', 12, 7, 26, '#98ffc1', navy, 5)
    })
  } else {
    stamp(c, p.kind + String(p.active), 126, (src) => {
      star(src, p.active, rainbow)
      if (p.kind === 'bolt') path(src, 'M4 -26L-15 5H-3L-6 25 15 -5H4Z', '#69f9ff', navy, 3)
    })
    if (pulse > 0 && p.active && !rainbow) {
      // Only the restored gold/bolt pins flare when the rainbow refills the bank.
      c.save()
      c.globalAlpha *= pulse
      disc(c, 0, 0, 34 + (1 - pulse) * 22, null, '#9cffff', 1 + pulse * 3)
      starPath(c, 32)
      c.fillStyle = '#ffffffe0'
      c.fill()
      glint(c, 22, -19, 16 * pulse)
      c.restore()
    }
    if (rainbow) {
      if (p.active || pulse <= 0) label(c, 'REFRESH', 0, (p.y < 850 ? -52 : 52) / q, 20, cream, brown, 5)
      if (p.active) {
        c.rotate(t * 1.9)
        for (let i = 0; i < 6; i++) {
          c.rotate(tau / 6)
          disc(c, 41, 0, 2 + (i % 2), cream)
        }
      }
    }
  }
  c.restore()
}

export function drawBall(c: Ctx, x: number, y: number, hot: boolean, size = 1) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  stamp(c, 'b' + hot, 70, (src) => {
    disc(src, 0, 0, 34, halo(src, 0, 0, 34, cream, hot ? '#ffb229b5' : '#ffb22969', '#ffaa2900'))
    disc(src, 0, 0, 15, metal(src, -15, 30), cream, 1.5)
    disc(src, 0, 0, 13, halo(src, -5, -6, 19, '#fff', '#ffe96e', '#ff9e09', '#e65e00'), '#be6115', 1)
    disc(src, -4, -6, 3.8, '#fff')
  })
  c.restore()
}
