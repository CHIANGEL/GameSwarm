// Run from the game directory after sourcing ../../scripts/env.sh and building both targets.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { hash, js } from './browser.mjs';
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const run = (exe, ...args) => {
  const text = execFileSync(exe, args, { encoding: 'utf8' });
  console.log(text.slice(0, 580));
  return text;
};
const report = { date: new Date().toISOString(), jsSHA256: hash(js), targets: [] };
run('node', 'scripts/solve_levels.mjs');
const solver = read('qa_report/solver_report.json');
assert.equal(solver.solved, 30);
assert.equal(solver.deadlocks, 0);
report.solverSHA256 = hash('qa_report/solver_report.json');
for (const dir of ['dist', 'dist-crazygames']) {
  const files = fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => fs.statSync(dir + '/' + f).isFile());
  const meta = files
    .sort()
    .map((f) => ({ name: f, bytes: fs.statSync(dir + '/' + f).size, sha256: hash(dir + '/' + f) }));
  assert.equal(meta.find((f) => f.name.endsWith('.js')).sha256, report.jsSHA256);
  const size = meta.reduce((n, a) => n + a.bytes, 0);
  const preflight = run(
    'python3',
    '../../qa/check_bundle.py',
    '.',
    ...(dir === 'dist' ? [] : ['--platform', 'crazygames']),
  );
  assert(preflight.includes('PASSED (0 errors, 0 warning(s))'));
  const save = run('node', '../../qa/test_persistence.mjs', '--dir', './' + dir);
  assert(save.includes('PASS 6/6'));
  report.targets.push({
    dir,
    size,
    files: meta,
    preflight: preflight.trim().split('\n').at(-1),
    persistence: save.trim().split('\n').slice(0, 6),
  });
}
const out = './node_modules/screens';
run(
  'node',
  '--import',
  './scripts/playwright-import.mjs',
  '../../qa/run_playtest.mjs',
  '--dir',
  './dist',
  '--out',
  out,
  '--steps',
  '8',
);
const smoke = read(out + '/playtest_summary.json');
assert(smoke.allPassed);
report.playtest = smoke.results.map(
  ({
    viewport,
    size,
    initialState,
    finalState,
    actionsTakenCount,
    consoleErrors,
    pageErrors,
    failedRequests,
  }) => {
    assert(actionsTakenCount > 0 && finalState.boarded > initialState.boarded);
    return {
      viewport,
      size,
      actionsTakenCount,
      boarded: finalState.boarded,
      consoleErrors,
      pageErrors,
      failedRequests,
    };
  },
);
fs.writeFileSync('qa_report/build_checks.json', JSON.stringify(report, null, 2) + '\n');
