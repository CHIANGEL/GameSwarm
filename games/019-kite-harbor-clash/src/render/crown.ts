import { at, bird, clamp, fish, glow, mix, oval, path, sparkle, text, v, type C } from './art'
import { GATE } from '../core/simulation'

// The school is held in the middle of the crossed lines. It dives into
// the selected gate, then arcs back out toward its actual tower.
export function crownSchool(
  c: C,
  w: number,
  h: number,
  s: number,
  t: number,
  side: number,
  x: number,
  y: number,
  progress: number,
  contact: number,
  remaining: number,
) {
  const waiting = progress === 0
  const dive = waiting ? 0 : clamp((progress - 0.26) / (GATE - 0.26))
  const rise = clamp((progress - GATE) / (1 - GATE))
  const launch = Math.sin(Math.PI * rise)
  const surge = Math.sin(Math.PI * clamp(rise * 2.4))
  const lift = waiting ? Math.sin(t * 4.6) * 10 * s : 0
  const center = w / 2
  const dir = side ? 1 : -1
  const bow = launch * dir * Math.min(w * 0.17, s * 218)
  const cx = mix(center, x, dive) - bow
  const cy = mix(h * 0.435 + lift, y, dive) - surge * 59 * s
  const angle = dir * (mix(0.98 + 0.08 * Math.sin(t * 4.6), 0.1, dive) + launch * 0.88)
  const size = mix(3.8, 1.4, dive) + 4.45 * launch + 1.05 * surge
  at(c, cx, cy, s)
  const radius = size * 46
  glow(c, 0, 0, radius + 32, '#fff158', 0.97)
  glow(c, 0, 0, radius * 0.77, '#ffffcf')
  if (waiting) {
    // A fan of enemy kites closes in, but the unplayed board never deals damage.
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const wave = (t * 0.8 + j / 3) % 1
        at(c, sign * (217 - 88 * wave), -104 + wave * 105 + (j - 1) * 34, 1.18 + wave * 0.32, sign * 0.46)
        c.globalAlpha = clamp(5 * Math.min(wave, 1 - wave))
        path(c, 'M-4 -7L-11 -55L-1 -23L1 -48L5 -5', '#fff6ba')
        bird(c)
        c.restore()
      }
    }
  } else if (rise > 0) {
    for (let j = 0; j < 15; j++) {
      const k = (Math.floor(j / 3) / 5 + t * 1.45) % 1
      const dx = ((j % 3) - 1) * (size * 16 + k * 77)
      at(c, dx, size * 10 + k * 126, 0.55 + launch * 0.57, dx * 0.003)
      c.globalAlpha = Math.min(1, launch * 3) * Math.sin(k * Math.PI)
      path(c, 'M-7 7L0 66L7 7', '#dcffff')
      fish(c)
      c.restore()
    }
  }
  // The two converging flanks part at the crown and tumble outwards.
  if (rise > 0 && rise < 0.68) {
    const collision = clamp((rise - 0.24) / 0.44)
    const flyIn = clamp(1 - rise / 0.24)
    for (let j = 0; j < 5; j++) {
      const sign = j % 2 ? 1 : -1
      const offset = (j - 2) * 39
      const scatter = sign * collision * (160 + 26 * j)
      at(
        c,
        dir * (69 + flyIn * 82) + offset + scatter,
        -91 - 96 * flyIn - 36 * Math.sin(collision * 5 + j) + collision * (j - 2) * 52,
        1.54 + collision * 0.4,
        offset / 195 + collision * sign * 6,
      )
      c.globalAlpha = clamp((1 - collision) * 2) * clamp(rise * 13)
      bird(c)
      c.restore()
    }
    if (collision > 0 && collision < 0.6) {
      at(c, dir * 85, -97, 1)
      c.globalAlpha = 1 - collision / 0.6
      for (let j = 0; j < 10; j++) {
        c.rotate(0.628)
        path(c, 'M-14 -26 L0 -146 L14 -26Z', j % 2 ? '#ffad15' : '#fffce3')
      }
      c.restore()
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + t * 0.95
    sparkle(c, Math.cos(a) * radius * 0.83, Math.sin(a) * radius * 0.55, 6 + 6 * Math.sin(t * 9 + i))
  }
  at(c, 0, 0, size, angle)
  c.scale(1 + contact * 0.16, 1 - contact * 0.13)
  fish(c, true)
  c.restore()
  if (waiting && remaining > 0) {
    at(c, 0, 93, 1)
    oval(c, 0, 0, 86, 26, '#083770', '#fff', 4)
    text(c, (Math.ceil(remaining * 10) / 10).toFixed(1) + 's', 0, 0, 36, '#fff361', '#864118', 5)
    c.restore()
  }
  c.restore()
}

// Keep the multiplication legible for the whole ascent, even as
// newer collision icons take the usual floating-text positions.
export function triple(c: C, w: number, h: number, s: number, lane: number, p: number) {
  const u = clamp((p - GATE) / 0.36)
  if (u === 0 || u === 1) return
  const dir = lane ? 1 : -1
  at(
    c,
    w / 2 - dir * Math.min(w * 0.25, 228 * s),
    h * 0.414,
    s * (0.93 + Math.sin(Math.PI * clamp(u * 4)) * 0.2),
    -0.09,
  )
  c.globalAlpha = clamp(Math.min(u * 9, (1 - u) * 5))
  path(
    c,
    'M-122 -32L-63 -41L-76 -69L-15 -54L14 -79L28 -54L89 -70L74 -38L123 -34L101 6L132 32L75 31L80 54L-14 45L-83 65L-71 39L-125 36L-105 9Z',
    v(c, -68, 54, '#fff69d', '#ffcc25', '#ff7716'),
    '#a33411',
    6,
  )
  text(c, '22 × 3', 0, -24, 38, '#fffddd', '#9e340e', 7)
  text(c, '66 FISH', 0, 18, 50, '#ffffff', '#812414', 8, 176)
  sparkle(c, 98, -12, 16)
  c.restore()
}
