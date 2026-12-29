import { GameSimulation, HZ } from '../src/core/simulation.ts'

export const limit = HZ * 120
export function generator(state) {
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}
// Both strategies see the same state, refresh at the same cadence, and
// spend at most one action per observation. No access to future spawns.
export function choose(g, plan) {
  if (!g.started) return ['move', g.wind]
  const target = plan ? g.route : g.wind
  if (plan && g.gustReady) {
    const threats = g.danger()
    for (const f of g.flights) if (f.red) threats[f.lane] += f.count * (1 - f.p)
    const best = threats.indexOf(Math.max(...threats))
    if (threats[best] >= 8) return ['gust', best]
  }
  if (target !== g.lane) return ['move', target]
  if (g.gustReady && (!plan || g.hp.filter(Boolean).length === 1)) return ['gust', g.wind]
}
export function play(level, plan, cadence, random, trace = false) {
  const g = new GameSimulation(level)
  const actions = []
  let next = 0
  while (g.status === 'playing' && g.ticks < limit) {
    if (g.ticks >= next) {
      if (!g.hp[g.wind] || !g.hp[g.route]) throw Error('no live target on ' + level)
      const action = choose(g, plan)
      if (action) {
        const [verb, lane] = action
        if (!g[verb](lane)) throw Error('rejected ' + [level, g.ticks, ...action])
        if (trace) actions.push([g.ticks, verb, lane])
      }
      next = g.ticks + Math.round(cadence * (random ? 0.7 + 0.6 * random() : 1))
    }
    g.tick(1 / HZ)
    g.effects.length = 0
  }
  return { g, actions }
}
export function sample(level, n, seed) {
  const random = generator(seed + level)
  const results = []
  for (let j = 0; j < n; j++) {
    const start = Math.floor(random() * 4294967296)
    const cadence = 24 + random() * 151
    results.push([false, true].map((plan) => play(level, plan, cadence, generator(start)).g))
  }
  return results
}

// Adversarial inputs in addition to the paired skill comparison. One bot hits
// physical positions without checking their status. The other can read the
// cooldown and see valid slots, but cannot see the wind or lane pressure.
export function randomTrial(level, seed, trial, ready, interval = 59) {
  const g = new GameSimulation(level)
  const rand = generator(seed + 571 * level + 1123 * trial)
  const period = [25, 43, 61, 33][trial % 4]
  const lanes = g.hp.length
  let next = 0,
    lastMove = -100
  for (let time = 0; time < limit && g.status === 'playing'; time++) {
    if (time === next) {
      if (ready) {
        const live = g.hp.map((h, i) => (h ? i : -1)).filter((i) => i >= 0)
        const pick = () => live[Math.floor(rand() * live.length)]
        if (g.gustReady) g.gust(pick())
        if (time - lastMove >= interval) {
          const lane = pick()
          if (g.move(lane) || (!g.started && g.move(live.find((i) => i !== lane)))) lastMove = time
        }
        next += (interval > 84 ? 18 : 15) + Math.floor(rand() * 4)
      } else {
        const index = Math.floor(rand() * lanes * 2)
        if (index < lanes) g.move(index)
        else g.gust(index - lanes)
        next += period
      }
    }
    g.tick(1 / HZ)
    g.effects.length = 0
  }
  return g
}
