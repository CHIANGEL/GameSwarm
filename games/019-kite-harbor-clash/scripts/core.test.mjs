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
    for (let second = 0; second < 60 && game.status === 'playing'; second++) {
      if (game.crossed) assert(game.move(game.wind))
      for (let i = 0; i < fps; i++) game.tick(1 / fps)
    }
    assert.equal(game.status, 'won', 'stage ' + level + ' at ' + fps + 'Hz')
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
  for (const level of [6, 8, 13, 20]) {
    const game = new GameSimulation(level)
    for (let i = 0; i < 90 * HZ && game.status === 'playing'; i++) {
      if (game.crossed) game.move(game.wind)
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

test('gust spends five passes once and clears only the chosen lane', () => {
  const game = new GameSimulation(18)
  assert(!game.gust(1))
  assert(game.move(game.wind))
  for (let i = 0; i < 5 * HZ && !game.gustReady; i++) game.tick(1 / HZ)
  assert.equal(game.gustCharge, 5)
  assert(!game.gust(-1))
  const elsewhere = game.flights.filter((f) => f.lane !== 1)
  const red = game.flights.filter((f) => f.lane === 1 && f.red).reduce((n, f) => n + f.count, 0)
  const kills = game.kills
  assert(red > 0)
  assert(game.gust(1))
  assert.equal(game.kills, kills + red)
  assert.equal(game.gustCharge, 0)
  assert(!game.gust(0))
  assert.deepEqual(
    game.flights.filter((f) => f.lane !== 1),
    elsewhere,
  )
  assert(!game.flights.some((f) => f.lane === 1 && f.red))
  assert.equal(game.effects.at(-1).kind, 'gust')
})
