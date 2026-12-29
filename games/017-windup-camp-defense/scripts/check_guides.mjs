// Exercise every legal introductory roll, including both blind-test failures.
// No DOM, artificial dice or changes to the campaign RNG.
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const { outputFiles } = await build({
  stdin: {
    contents:
      "export {GameSimulation, isAttack, gatePlates} from './core/simulation'; export {guide, cell, snap, suggested} from './render/layout'",
    resolveDir: fileURLToPath(new URL('../src', import.meta.url)),
  },
  format: 'esm',
  platform: 'node',
  bundle: true,
  write: false,
})
const { GameSimulation, isAttack, gatePlates, guide, cell, snap, suggested } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
)
function follow(sim) {
  const h = guide(sim, false)
  assert.ok(h?.to, 'No guided move, seed ' + sim.s.seed)
  assert.ok(h.text.split(/\s+/).length <= 10)
  const drag = { id: h.id, ...cell(sim.s, h.to.x, h.to.y), dx: 0, dy: 0 }
  const pos = snap(sim, drag, h)
  assert.deepEqual(pos, h.to)
  assert.equal(sim.place(h.id, pos.x, pos.y), 'put')
  return h.id
}
const shapes = new Set()
const examples = [4090721128, 3961685672]
let runs = 0
for (const seed of [...examples, ...Array.from({ length: 512 }, (_, i) => i + 1)]) {
  for (const fan of [false, true]) {
    const sim = new GameSimulation(21, seed)
    const key = sim.s.dice.map((d) => d.pattern).join('/')
    shapes.add(key)
    assert.equal(follow(sim), 'gear1-0')
    if (fan) assert.equal(sim.place('gear1-1', 0, 0), 'put')
    assert.equal(follow(sim), 'die0')
    if (sim.s.dice[1].pattern === 'horizontal') {
      assert.equal(sim.place('die1', 1, 2), 'put')
      const recovery = guide(sim, false)
      assert.equal(recovery.id, 'die1')
      assert.equal(sim.place(recovery.id, -1, -1), 'return')
    }
    const second = follow(sim)
    const cannon = sim.s.items.find((i) => i.kind === 'cannon')
    assert.deepEqual(
      sim.links(cannon).map((d) => d.id),
      ['die0', second],
      key + ' ' + seed,
    )
    assert.equal(guide(sim, false), undefined)
    runs++
  }
}
assert.equal(shapes.size, 6)
for (const level of [1, 2, 3, 4, 6, 11]) {
  for (let seed = 1; seed <= 100; seed++) {
    const sim = new GameSimulation(level, seed)
    assert.equal(follow(sim), 'gear1-0')
    if (level === 1) assert.equal(follow(sim), 'gear1-1')
    const die = follow(sim)
    const linked = sim.s.items.filter((i) => isAttack(i) && sim.links(i).some((d) => d.id === die))
    assert.equal(linked.length, level === 1 ? 2 : 1)
    if (level === 1) assert.equal(guide(sim, false).id, 'fight')
    assert.equal(guide(sim, true), undefined)
  }
}
console.log(
  'PASS 600 introductory rolls and',
  runs,
  'Lv 21 same-cannon links across',
  shapes.size,
  'patterns',
)

// Replay the same two waves twice per seed, changing only the selected die.
function settle(game) {
  assert.ok(game.start())
  while (game.s.status === 'battle') game.tick(1 / 30)
  assert.equal(game.s.status, 'won')
}
function firstTwo(seed) {
  const game = new GameSimulation(1, seed)
  assert.equal(gatePlates(game.s), 2)
  follow(game)
  assert.equal(gatePlates(game.s), 1)
  const before = game.snapshot()
  follow(game)
  game.restoreProgress(before)
  assert.equal(gatePlates(game.s), 1)
  assert.ok(game.start())
  game.tick(1 / 30)
  assert.equal(game.s.enemies[0].hp, 384)
  game.retry()
  follow(game)
  follow(game)
  assert.equal(gatePlates(game.s), 0)
  assert.ok(game.start())
  game.tick(1 / 30)
  assert.equal(game.s.enemies[0].kind, 'boss')
  assert.equal(game.s.enemies[0].hp, 256)
  game.retry()
  settle(game)
  assert.equal(game.s.bounty, 70)
  game.next()
  const pack = (i) => {
    const dest = suggested(game, i.id)
    assert.notEqual(game.place(i.id, dest.x, dest.y), 'bad')
  }
  game.s.items.filter((i) => i.x < 0).forEach(pack)
  assert.ok(game.buy())
  pack(game.s.items.find((i) => i.x < 0))
  const common = game.snapshot()
  const test = (choice) => {
    game.restoreProgress(common)
    pack(game.s.dice[choice])
    settle(game)
    const { score, campCombo, bounty, missedCounters, elapsedSec } = game.s
    game.next()
    const checkpoint = game.snapshot()
    game.restoreProgress(checkpoint)
    assert.equal(game.s.campCombo, campCombo)
    assert.equal(game.s.missedCounters, missedCounters)
    assert.equal(missedCounters, choice === 2 ? 0 : 2)
    return { score, bounty, ticks: Math.round(elapsedSec * 30) }
  }
  const speed = test(0)
  const pulse = test(2)
  assert.equal(speed.bounty, 0)
  assert.ok(pulse.bounty > 0)
  assert.equal(pulse.score - speed.score, pulse.bounty)
  return { bonus: pulse.bounty, savedTicks: speed.ticks - pulse.ticks }
}
const choices = Array.from({ length: 500 }, (_, seed) => firstTwo(seed + 1))
const average = (k) => choices.reduce((sum, row) => sum + row[k], 0) / choices.length
console.log('PASS 500 paired openings, plate recovery, wave 2 PULSE vs SPEED', {
  bonus: average('bonus'),
  savedTicks: average('savedTicks'),
  fasterPulse: choices.filter((row) => row.savedTicks > 0).length,
  fasterSpeed: choices.filter((row) => row.savedTicks < 0).length,
})

// Same pack and rolls on the armor wave. Replaying replaces the attempted
// checkpoint and restores the RNG. Neither branch can bank rewards twice.
function armorRun(seed) {
  const game = new GameSimulation(1, seed)
  const tap = (id) => {
    const pos = suggested(game, id)
    if (pos) assert.notEqual(game.place(id, pos.x, pos.y), 'bad')
  }
  follow(game)
  follow(game)
  follow(game)
  settle(game)
  for (let wave = 2; wave <= 8; wave++) {
    game.next()
    for (const i of game.s.items.filter((item) => item.x < 0)) tap(i.id)
    if ([2, 4, 5, 7, 8].includes(wave) && game.buy()) tap(game.s.items.at(-1).id)
    const base = game.s.score
    if (wave === 5 || wave === 7) {
      tap('die0')
      const before = game.snapshot()
      settle(game)
      assert.equal(game.s.streakPrize, 0)
      assert.equal(game.s.bounty, 0)
      assert.ok(game.s.missedCounters & (1 << (wave - 1)))
      game.retry()
      assert.equal(game.snapshot(), before)
      tap('die1')
      settle(game)
      const s = game.s
      const goal = wave === 5 ? 20 : 24
      assert.ok(s.peakCombo >= goal)
      assert.equal(s.streakPrize, goal * 10)
      assert.equal(s.score, base + s.kills * 10 + s.bounty + s.streakPrize + (s.hearts === 3 ? 150 : 100))
      assert.equal(s.missedCounters & (1 << (wave - 1)), 0)
      const result = game.snapshot()
      game.retry()
      settle(game)
      assert.equal(game.snapshot(), result)
    } else {
      tap(wave === 2 || wave === 3 ? 'die2' : 'die0')
      settle(game)
      assert.equal(game.s.streakPrize, 0)
    }
  }
}
for (let seed = 1; seed <= 500; seed++) armorRun(seed)
console.log('PASS 500 camps with same-wave retries, score rollback and single-award CRIT goals')
