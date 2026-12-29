// The HQ runner is an ES module, while the shared installation is on NODE_PATH.
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const playwright = new URL('index.mjs', pathToFileURL(require.resolve('playwright')))
registerHooks({
  resolve(name, context, next) {
    return next(name === 'playwright' ? playwright.href : name, context)
  },
})
