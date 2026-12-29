import { choose } from './policies.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { GameSimulation, LEVELS, HZ, GATE } from '../src/core/simulation.ts'

const advance = (game, ticks) => {
  for (let i = 0; i < ticks; i++) game.tick(1 / HZ)
}
test('no unattended damage, validation of sockets and bounded delta', () => {
  const game = new GameSimulation()
  const before = game.getState()
  for (const lane of [-1, game.lane, 9, NaN]) assert.equal(game.move(lane), false)
  advance(game, 5 * HZ)
  assert.deepEqual(game.getState(), before)
  assert(game.move(game.wind))
  assert(!game.move(0))
  game.tick(10)
  assert.equal(game.ticks, 3)
})

test('new route gets double speed, old flight keeps its speed and lane', () => {
  const game = new GameSimulation()
  const old = game.flights.find((f) => !f.red && f.lane === 0)
  const { p, speed, lane } = old
  assert(game.crossed)
  assert(game.move(1))
  assert(!game.crossed)
  advance(game, 1)
  const fresh = game.flights.at(-1)
  assert.equal(old.p, p + speed)
  assert.equal(old.lane, lane)
  assert.equal(fresh.lane, 1)
  assert.equal(fresh.speed, speed * 2)
  const count = fresh.count
  advance(game, Math.ceil(GATE / fresh.speed) - 1)
  assert.equal(fresh.count, count * 3)
  advance(game, 1)
  assert.equal(fresh.count, count * 3)
})

test('identical state and event sequence across frame rates, all stages', () => {
  function play(level, fps) {
    const game = new GameSimulation(level)
    let clock = 0
    for (let beat = 0; beat < 240 && game.status === 'playing'; beat++) {
      const action = choose(game, true)
      if (action) assert(game[action[0]](action[1]))
      // Split a display interval at each half-second input boundary (165 Hz).
      let target = (beat + 1) * 0.5
      while (clock < target - 1e-9) {
        const next = Math.min(clock + 1 / fps, target)
        game.tick(next - clock)
        clock = next
      }
    }
    assert.equal(game.status, 'won', 'stage ' + level + ' at ' + fps + 'Hz')
    assert.equal(game.stars, 3)
    const final = game.getState()
    assert(!game.move(0))
    advance(game, 60)
    assert.deepEqual(game.getState(), final)
    return [final, game.effects]
  }
  for (let level = 1; level <= LEVELS; level++) {
    const baseline = play(level, 60)
    for (const fps of [30, 120, 144, 165]) assert.deepEqual(play(level, fps), baseline)
  }
})

test('wind shifts, double gate whale, storm, missed defenses and fresh retry', () => {
  const kinds = new Set()
  let storm = false
  for (const level of [5, 8, 21, 40, 50]) {
    const game = new GameSimulation(level)
    for (let i = 0; i < 90 * HZ && game.status === 'playing'; i++) {
      if (!(i % 30)) {
        const action = choose(game, true)
        if (action) game[action[0]](action[1])
      }
      storm ||= game.storm
      game.tick(1 / HZ)
    }
    assert.equal(game.status, 'won')
    for (const e of game.effects) kinds.add(e.kind)
    const miss = new GameSimulation(level)
    miss.move(miss.wind)
    advance(miss, 120 * HZ)
    assert.equal(miss.status, 'lost')
    assert.equal(miss.hull, 0)
    assert.equal(miss.effects.at(-1).kind, 'fail')
    assert(!miss.move(miss.wind))
    const retry = new GameSimulation(level)
    assert.equal(retry.hull, retry.maxHull)
    assert.equal(retry.started, false)
  }
  assert(storm)
  for (const name of ['wind', 'snap', 'pop', 'gate', 'whale', 'hit', 'break', 'win', 'blocked']) {
    assert(kinds.has(name), name)
  }
})

test('five passes bank one automatic sweep, no separate skill action', () => {
  const game = new GameSimulation(2)
  assert(game.move(game.wind))
  for (let i = 0; i < 7 * HZ && !game.crossed; i++) {
    if (game.passed < 5) assert.equal(game.gusts, 0)
    advance(game, 1)
  }
  assert(game.gustReady)
  assert.equal(game.gusts, 0)
  assert(game.move(game.route))
  advance(game, 1)
  assert.equal(game.gusts, 1)
  const last = game.effects.find((e) => e.kind === 'gust')
  assert.equal(last.lane, game.route)
  assert(!game.flights.some((f) => f.lane === last.lane && f.red))
  assert.equal(game.gustCharge, 0)
  assert.equal(typeof game.gust, 'undefined')
})

test('all five chapters carry two hard peaks, a bonus and a flagship', () => {
  assert.equal(LEVELS, 50)
  for (let chapter = 1; chapter <= 5; chapter++) {
    for (let slot = 1; slot <= 10; slot++) {
      const g = new GameSimulation((chapter - 1) * 10 + slot)
      assert.equal(g.chapter, chapter)
      assert.equal(g.badge, slot === 10 ? 'BOSS' : slot === 5 ? 'BONUS' : slot % 5 === 4 ? 'HARD' : '')
      if (g.level >= 3) {
        assert(g.anchors.includes('iron'))
        assert.equal(g.anchors.filter((a) => a === 'red').length, 2)
        assert.equal(g.hp.length, 3)
        assert(g.danger().some((n) => n > 0))
        assert.equal(g.gate(g.nextWind), -5)
      }
    }
  }
})
test('double knots slow launches, NEXT blocks counter and arrives after swap', () => {
  const fast = new GameSimulation(4),
    late = new GameSimulation(4)
  for (const g of [fast, late]) {
    assert.equal(g.knots, 2)
    const slow = g.flights.find((f) => !f.red && f.lane === g.lane)
    assert(g.move(g.wind))
    advance(g, 1)
    assert(Math.abs(g.flights.at(-1).speed - 3 * slow.speed) < 1e-9)
    advance(g, g.remaining - 60)
    assert.equal(g.forecast, g.nextWind)
  }
  const next = fast.forecast
  assert.equal(fast.gate(next), -5)
  assert(fast.move(next))
  advance(fast, 1)
  const launched = fast.flights.at(-1)
  advance(fast, 70)
  advance(late, 71)
  assert.equal(fast.wind, next)
  assert.equal(launched.gate, 3)
  assert.equal(fast.counters, 0)
  assert.equal(late.counters, 1)
})
test('opening gust waits for untangle and picks the larger of two raids', () => {
  const g = new GameSimulation(49)
  const lane = g.danger().indexOf(Math.max(...g.danger()))
  advance(g, 60)
  assert.equal(g.ticks, 0)
  assert.equal(g.gusts, 0)
  assert(g.move(g.wind))
  advance(g, 1)
  assert.equal(g.effects.find((e) => e.kind === 'gust').lane, lane)
  assert.equal(g.intercepted, 1)
  assert.equal(g.danger().filter(Boolean).length, 1)
})

test('a misrouted peg exposes the open lane, an invalid drop does not', () => {
  const g = new GameSimulation(3)
  const before = g.danger()
  assert(!g.move(-1))
  assert(!g.move(g.lane))
  assert.deepEqual(g.danger(), before)
  assert(g.move(1))
  assert.equal(g.danger()[g.wind], before[g.wind] + 6)
  advance(g, 9)
  const afterInterception = g.danger()[g.wind]
  assert.equal(afterInterception, 0) // The blue formation already in flight absorbed the first 6.
  assert(g.move(0))
  assert.equal(g.danger()[g.wind], afterInterception + 16)
  assert.equal(g.flights.at(-1).p, GATE)
  assert.equal(g.badDrops, 2)
  assert(g.gustReady)
  advance(g, 9)
  assert(g.move(g.wind))
  advance(g, 1)
  assert.equal(g.gusts, 1)
  assert(!g.gustReady)
})

test('victory rewards clean, quick finishes and cannot farm reinforcements for score', () => {
  const game = new GameSimulation(3)
  assert.equal(game.score, 0)
  assert(game.move(1))
  assert.equal(game.speedBonus, 1160)
  advance(game, 30)
  assert.equal(game.speedBonus, 1150)
  const planner = new GameSimulation(3)
  while (planner.status === 'playing' && planner.ticks < 120 * HZ) {
    const action = choose(planner, true)
    if (action) assert(planner[action[0]](action[1]))
    advance(planner, 30)
  }
  assert.equal(planner.status, 'won')
  const damage = planner.maxHp.reduce((a, b) => a + b)
  assert.equal(planner.score, damage * 5 + planner.hull * 4 + planner.speedBonus)
  assert.equal(planner.getState().speedBonus, planner.speedBonus)
})

test('repeated knots double the raid outside bonus stages and reset on restart', () => {
  for (const level of [3, 5, 7, 11, 19, 25, 39, 50]) {
    const g = new GameSimulation(level)
    for (let attempt = 1; attempt <= 3; attempt++) {
      const target = g.hp.findIndex((hp, lane) => hp && lane !== g.lane && lane !== g.route)
      assert(g.move(target))
      const incoming = g.flights.at(-1)
      const doubled = attempt > 1 && g.badge !== 'BONUS'
      assert.equal(incoming.count, (4 + 2 * g.knots) * (doubled ? 2 : 1))
      assert.equal(incoming.p, doubled ? GATE : 0.55)
      assert(g.move(g.route) === false)
      assert.equal(g.badDrops, attempt)
      advance(g, 10)
      assert(g.move(g.route))
      advance(g, 10)
    }
    assert.equal(new GameSimulation(level).badDrops, 0)
  }
})

test('opening crown really triples once, then a quick return earns a second one', () => {
  for (const level of [1, 2]) {
    for (const offset of [-1, 0, 1]) {
      const g = new GameSimulation(level)
      assert(g.move(g.wind))
      const lead = g.flights.find((f) => f.whale)
      assert.equal(lead.count, 22)
      advance(g, 23)
      assert.equal(lead.gate, 3)
      assert.equal(lead.count, 66)
      assert.equal(g.effects.filter((e) => e.kind === 'whale').length, 1)
      while (!g.crossed && g.ticks < 400) advance(g, 1)
      assert.equal(g.crownLeft, g.crownWindow)
      advance(g, g.crownWindow + offset)
      assert(g.move(g.wind))
      assert.equal(g.swapTicks, g.crownWindow + offset)
      assert.equal(g.whales, offset < 0 ? 2 : 1)
      assert.equal(g.crownLeft, 0)
      advance(g, 1000)
      assert.equal(g.status, 'won')
      assert.equal(g.stars, 3)
      if (level === 2) {
        assert(g.gusts > 0)
        assert.equal(g.rescued, offset < 0 ? 16 : 0)
      }
    }
  }
  const g = new GameSimulation(1)
  g.move(1)
  advance(g, 10)
  g.move(0)
  advance(g, 10)
  g.move(1)
  assert.equal(g.whales, 1)
  assert.equal(g.flights.filter((f) => f.whale).length, 1)
  assert.equal(new GameSimulation(3).crownWindow, 0)
})

test('last hit cannot swallow victory or leave a vibration pending after blur', async (t) => {
  const { HapticsController } = await import('../src/audio/haptics.ts')
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  for (const action of ['foreground', 'blur', 'off']) {
    const h = new HapticsController()
    h.trigger('hit')
    now += 16
    h.trigger('win')
    h.flushVictory()
    assert.deepEqual(
      h.getLog().map((e) => e.kind),
      ['hit'],
    )
    if (action === 'blur') {
      h.setAutoMuted(true)
      h.setAutoMuted(false)
    }
    if (action === 'off') {
      h.setEnabled(false)
      h.setEnabled(true)
    }
    now += 50
    h.flushVictory()
    now += 1000
    h.flushVictory()
    assert.deepEqual(
      h.getLog().map((e) => e.kind),
      action === 'foreground' ? ['hit', 'win'] : ['hit'],
    )
  }
})
