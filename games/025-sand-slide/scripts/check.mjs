// The shared QA runner uses an ESM import, which doesn't search NODE_PATH.
// Resolve just Playwright from the shared toolchain without touching HQ files.
import { register, createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const url = pathToFileURL(
  createRequire(import.meta.url)
    .resolve('playwright')
    .replace('index.js', 'index.mjs'),
).href;
const code =
  'export async function resolve(name,context,next){return name==="playwright"?{url:' +
  JSON.stringify(url) +
  ',shortCircuit:true}:next(name,context)}';
register('data:text/javascript,' + encodeURIComponent(code));
process.argv = [
  process.argv[0],
  '../../qa/run_playtest.mjs',
  '--dir',
  './dist',
  '--out',
  '/tmp/open_beta_025-sand-slide/smoke',
  '--steps',
  '6',
];
await import('../../../qa/run_playtest.mjs');
