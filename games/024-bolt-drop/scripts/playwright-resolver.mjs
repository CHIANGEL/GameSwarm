// Node ESM ignores NODE_PATH. Only resolve the shared runner's Playwright import.
import { registerHooks, createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name !== 'playwright') return next(name, context);
    return next(new URL('index.mjs', pathToFileURL(require.resolve('playwright'))).href, context);
  },
});
