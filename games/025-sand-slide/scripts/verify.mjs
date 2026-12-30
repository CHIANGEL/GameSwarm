// Check both already built bundles, including subpath loads and simulated SDK adapters.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const report = {};
function run(bin, args) {
  const out = execFileSync(bin, args, { encoding: 'utf8' });
  console.log(out.trim());
  return out.trim().split('\n');
}
for (const dir of ['dist', 'dist-crazygames']) {
  const files = readdirSync(dir, { recursive: true })
    .filter((name) => statSync(dir + '/' + name).isFile())
    .sort();
  const hashes = {};
  let bytes = 0;
  for (const name of files) {
    const data = readFileSync(dir + '/' + name);
    bytes += data.length;
    hashes[name] = createHash('sha256').update(data).digest('hex');
  }
  const preflight = run('python3', [
    '../../qa/check_bundle.py',
    '.',
    '--platform',
    dir === 'dist' ? 'offline' : 'crazygames',
  ]);
  assert.match(preflight.at(-1), /PASSED \(0 errors, 0 warning/);
  const storage = run('node', ['../../qa/test_persistence.mjs', '--dir', './' + dir]);
  assert.match(storage.at(-1), /PASS 6\/6/);
  report[dir] = { bytes, hashes, preflight: preflight.at(-1), persistence: storage.slice(0, 6) };
}
for (const [name, hash] of Object.entries(report.dist.hashes)) {
  if (name !== 'index.html') assert.equal(report['dist-crazygames'].hashes[name], hash);
}
const base = 'qa_report/';
const audit = JSON.parse(readFileSync(base + 'open_beta_audit.json'));
assert.equal(report.dist.hashes[audit.js.slice(5)], audit.sha256);
execFileSync('node', ['scripts/check.mjs']);
const smoke = JSON.parse(readFileSync('/tmp/open_beta_025-sand-slide/smoke/playtest_summary.json'));
assert(smoke.allPassed);
report.smoke = smoke.results.map(
  ({ viewport, size, passed, actionsTakenCount, consoleErrors, pageErrors, failedRequests }) => ({
    viewport,
    size,
    passed,
    actionsTakenCount,
    consoleErrors,
    pageErrors,
    failedRequests,
  }),
);
writeFileSync(base + 'build_checks.json', JSON.stringify(report, null, 2) + '\n');
