#!/usr/bin/env bash
# Run from games/021-boba-express. Uses the repository's shared Playwright and Save SDK.
set -eo pipefail
source scripts/qa_env.sh
mkdir -p build
exec > >(tee build/checks.log) 2>&1
mkdir -p qa_report
npm run build
npm run build:crazygames
sha256sum dist*/assets/*.js
python3 ../../qa/check_bundle.py .
python3 ../../qa/check_bundle.py . --platform crazygames
node scripts/solve_levels.mjs
node ../../qa/test_persistence.mjs --dir ./dist
node ../../qa/test_persistence.mjs --dir ./dist-crazygames
node scripts/shared_playtest.mjs --dir ./dist --out build/smoke --steps 8 > build/smoke.log
grep -E 'allPassed|actionsTakenCount' build/smoke.log
node scripts/audio_probe.mjs
node scripts/progression.mjs
node scripts/summarize.mjs
node scripts/embed.mjs
node scripts/challenge.mjs
node scripts/jams.mjs
