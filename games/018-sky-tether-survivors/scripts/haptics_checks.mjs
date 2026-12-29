// Reproduce the close finish from the stage 34 touch audit with a virtual clock.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'

const bundle = await build({
  entryPoints: ['src/audio/haptics.ts'],
  write: false,
  bundle: true,
  format: 'iife',
  globalName: 'motor',
})
function replay(finish, interrupt = false) {
  let now = 252172,
    timer
  const patterns = []
  const Controller = runInNewContext(bundle.outputFiles[0].text + '\nmotor.HapticsController', {
    performance: { now: () => now },
    document: { hidden: false, hasFocus: () => true },
    navigator: {
      vibrate: (pattern) => {
        patterns.push(pattern)
        return true
      },
    },
    window: {
      setTimeout: (call, delay) => {
        timer = { call, due: now + delay }
        return 1
      },
      clearTimeout: () => {
        timer = undefined
      },
    },
  })
  const h = new Controller()
  h.trigger('burst')
  now = 252205
  h.trigger('fail')
  now = 252236
  h.trigger(finish)
  if (interrupt) h.setBlocked(true)
  if (timer) {
    now = timer.due + 1
    timer.call()
  }
  assert.equal(patterns.length, 2)
  const log = Array.from(h.getLog(), (e) => e.kind)
  if (interrupt) assert.equal(patterns[1], 0)
  return log
}
assert.deepEqual(replay('boss'), ['burst', 'boss'])
assert.deepEqual(replay('win'), ['burst', 'fail']) // A rank-up must not hide damage.
assert.deepEqual(replay('boss', true), ['burst'])
console.log('PASS close finish, ordinary rank-up and focus loss')
