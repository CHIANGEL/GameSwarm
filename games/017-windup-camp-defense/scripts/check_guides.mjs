// Exercise every legal introductory roll, including both blind-test failures.
// No DOM, artificial dice or changes to the campaign RNG.
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const { outputFiles } = await build({
  stdin: {
    contents:
      "export {GameSimulation, isAttack} from './core/simulation'; export {guide, cell, snap} from './render/layout'",
    resolveDir: fileURLToPath(new URL('../src', import.meta.url)),
  },
  format: 'esm',
  platform: 'node',
  bundle: true,
  write: false,
})
const { GameSimulation, isAttack, guide, cell, snap } = await import(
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
