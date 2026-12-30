// Resolve the shared ESM runner's Playwright on a worktree without its own qa/node_modules.
import {createRequire, registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
registerHooks({resolve(specifier,context,next){
  if(specifier==='playwright')return {url:pathToFileURL(require.resolve('playwright').replace(/index\.js$/, 'index.mjs')).href,shortCircuit:true};
  return next(specifier,context);
}});
await import('../../../qa/run_playtest.mjs');
