import type { Effect } from '../core/types'

export type Cue = Effect | 'tap'
// Root Hz, final frequency ratio, length in seconds, level, steal priority.
export const effects: Record<Cue, [number, number, number, number, number]> = {
  tap: [490, 1.35, 0.07, 0.09, 2],
  start: [360, 2, 0.18, 0.13, 3],
  shot: [490, 0.27, 0.092, 0.066, 2],
  impact: [315, 0.32, 0.112, 0.108, 0],
  shatter: [880, 0.57, 0.37, 0.17, 4],
  pop: [285, 2.18, 0.155, 0.117, 1],
  star: [710, 1.04, 0.24, 0.075, 1],
  hook: [440, 2, 0.26, 0.125, 3],
  dash: [760, 0.23, 0.39, 0.11, 3],
  hit: [180, 0.26, 0.28, 0.19, 4],
  rank: [587, 1, 0.32, 0.12, 4],
  pick: [622, 1.5, 0.18, 0.11, 3],
  evolve: [493, 1.12, 0.52, 0.13, 4],
  pulse: [244, 0.42, 0.26, 0.105, 2],
  warning: [225, 1.2, 0.14, 0.095, 4],
  boss: [150, 0.57, 0.55, 0.195, 4],
  won: [523, 1, 0.42, 0.14, 5],
  lost: [330, 0.75, 0.42, 0.145, 5],
  cache: [660, 1.83, 0.31, 0.09, 3],
}

// Cache one mono transient per cue. All its partials, clicks and noise share
// one source and one envelope lifetime, even on a 16-way simultaneous hit.
export function renderEffect(ctx: AudioContext, sound: Cue) {
  const [base, bend, duration] = effects[sound]
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(duration * rate), rate)
  const data = buffer.getChannelData(0)
  function layer(hz: number, ratio: number, length: number, level: number, air = 0, delay = 0) {
    const start = Math.round(delay * rate)
    const count = Math.min(data.length - start, Math.ceil(length * rate))
    const glide = ratio ** (1 / count)
    const decay = Math.exp(-5 / count)
    const attack = rate * Math.min(0.003, length * 0.045)
    let phase = 0,
      step = (2 * Math.PI * hz) / rate,
      noise = 0
    for (let i = 0; i < count; i++) {
      // The noise darkens as the transient fades.
      if (air) noise += (Math.random() * 2 - 1 - noise) * (0.59 - (0.52 * i) / count)
      const envelope = Math.min(1, i / attack, (count - i) / (0.005 * rate))
      data[start + i] += (level * Math.sin(phase) + air * noise) * envelope
      phase += step
      step *= glide
      level *= decay
      air *= decay
    }
  }
  layer(base, bend, duration, 1)
  switch (sound) {
    case 'shot':
      layer(1480, 0.26, 0.033, 0.39, 0.74)
      layer(202, 0.47, 0.075, 0.66)
      break
    case 'impact':
      layer(115, 0.4, 0.1, 0.82)
      layer(1950, 0.39, 0.041, 0.45, 1.32)
      break
    case 'pop':
      layer(157, 0.54, 0.09, 0.8, 0.41)
      layer(775, 1.52, 0.062, 0.39, 0, 0.009)
      break
    case 'star':
      layer(base * 2.04, 0.98, 0.114, 0.35)
      layer(base * 3.13, 0.89, 0.06, 0.18, 0.14)
      break
    case 'shatter':
      layer(192, 0.34, 0.26, 1.12, 1.32)
      for (let i = 0; i < 5; i++) layer(3060 - 391 * i, 0.68, 0.145, 0.44, 0.61, 0.012 * i ** 1.6)
      break
    case 'hit':
    case 'boss':
    case 'pulse':
    case 'dash':
      layer(base * 0.52, bend, duration, 0.81, sound === 'dash' ? 1.4 : 0.89)
      break
    case 'evolve':
    case 'won':
    case 'rank':
      layer(base * 2.01, 0.96, duration * 0.8, 0.56, 0.23)
      layer(base * 1.5, bend, duration * 0.75, 0.79, 0, 0.065)
      break
    case 'lost':
      layer(base * 0.6, 0.39, 0.33, 1, 0.4, 0.08)
      break
    default:
      layer(base * 1.5, bend, duration * 0.72, 0.46)
  }
  return buffer
}
