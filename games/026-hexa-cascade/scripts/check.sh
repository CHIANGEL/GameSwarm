#!/usr/bin/env bash
set -eo pipefail
cd "$(dirname "$0")/.."
source ../../scripts/env.sh
export FONTCONFIG_FILE="$PWD/scripts/fonts.conf"
npm run build
npm run build:crazygames
python3 ../../qa/check_bundle.py .
python3 ../../qa/check_bundle.py . --platform crazygames
sha256sum dist*/assets/*.js
node ../../qa/test_persistence.mjs --dir ./dist
node ../../qa/test_persistence.mjs --dir ./dist-crazygames
node scripts/solve_levels.mjs
# The shared QA installation includes the Playwright ESM package.
runner=../../qa/run_playtest.mjs
if [[ ! -d ../../qa/node_modules/playwright ]]; then
  runner="${NODE_PATH%%:*}/../run_playtest.mjs"
  cmp "$runner" ../../qa/run_playtest.mjs
fi
node "$runner" --dir ./dist --out ./node_modules/.playtest --steps 6
