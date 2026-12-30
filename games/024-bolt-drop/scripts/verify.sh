#!/usr/bin/env bash
set -eo pipefail
cd "$(dirname "$0")/.."
source scripts/qa-env.sh
mkdir -p test-results
node scripts/solve_levels.mjs
npm run build
npm run build:crazygames
python3 ../../qa/check_bundle.py .
python3 ../../qa/check_bundle.py . --platform crazygames
node ../../qa/test_persistence.mjs --dir ./dist
node ../../qa/test_persistence.mjs --dir ./dist-crazygames
node --import ./scripts/playwright-resolver.mjs ../../qa/run_playtest.mjs --dir ./dist --out test-results/shared --steps 8 >test-results/shared-log.json
node scripts/regression.mjs
node scripts/restart.mjs
node scripts/check_wave.mjs
sha256sum dist*/assets/*.js
