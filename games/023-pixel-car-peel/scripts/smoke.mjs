// The shared Playwright install lives on NODE_PATH. The QA runner uses ESM
// import(), so resolve just this package through Node's shared CJS search path.
import {createRequire, registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
const require = createRequire(import.meta.url)
const playwright = pathToFileURL(require.resolve('playwright').replace(/index\.js$/, 'index.mjs')).href
registerHooks({
  resolve(name, context, next) {
    return name === 'playwright' ? {url: playwright, shortCircuit: true} : next(name,context)
  }
})
process.argv = [process.execPath, '../../qa/run_playtest.mjs', '--dir', 'dist',
  '--out', 'node_modules/smoke', '--steps', '8']
await import('../../../qa/run_playtest.mjs')
