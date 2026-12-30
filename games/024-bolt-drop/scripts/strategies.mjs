import { plan } from '../src/core/plan.ts';
// Both policies use exposed caps only. Planning uses the current two boxes,
// the preview and which recessed bolts would rise when a plate is released.
export function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function choose(s, ts, smart, random) {
  return smart ? plan(s, ts, random) : ts[Math.floor(random() * ts.length)];
}
