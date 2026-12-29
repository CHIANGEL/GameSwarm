// Node's ESM loader ignores NODE_PATH. Let the repository runner use the
// same Playwright package as the other tests, with its native ESM exports.
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const resolve = createRequire(import.meta.url).resolve
registerHooks({
  resolve(specifier, context, next) {
    if (specifier !== 'playwright') return next(specifier, context)
    const parentURL = pathToFileURL(resolve('playwright/package.json')).href
    return next(specifier, { ...context, parentURL })
  },
})
