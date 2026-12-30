// Shared browser installation is on NODE_PATH. Bridge the ESM-only QA runner.
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
registerHooks({
  resolve(id, ctx, next) {
    if (id === 'playwright')
      return {
        shortCircuit: true,
        url: pathToFileURL(require.resolve('playwright').replace(/index\.js$/, 'index.mjs')).href,
      };
    return next(id, ctx);
  },
});
