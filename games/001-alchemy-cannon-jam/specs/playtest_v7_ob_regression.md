# Independent Zero-Regression Internal Playtest Re-Certification Spec (v7.1 Dual-Cert Gate): `001-alchemy-cannon-jam`

> Role: **Independent Internal QA Regression Certification Officer** (Codex `gpt-6.3-astra`, `--surface chat`, `--effort ultra`)
> Protocol: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md` + `docs/SIMULATED_OPEN_BETA_PROTOCOL.md` Section 5 (Mandatory Zero-Regression Gate after Open Beta polish `570661f`!)
> Upstream Certified Baseline: `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round2_audit.md` (`PLAYTEST_CERTIFIED`, `8.87/10`, `28/28 >= 8.5`, `P0=0 / P1=0 / P2=0`)

---

## 1. Strict Read-Only, Disk-Hygiene & Zero-Leak Rules

1. **STRICT READ-ONLY ON CODE, BUILDS & COVER**: Record BEFORE and AFTER SHA-256 hashes of `dist/`, `dist-crazygames/`, `cover.jpg`, `GAME_META.json`, and `src/`. Do NOT modify any file except `games/001-alchemy-cannon-jam/qa_report/playtest_v7_ob_regression_audit.md`.
2. **Environment**: Inside `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`. Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`. Launch Chromium with `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
3. **Zero-Process-Leak & Disk Hygiene**: Store any temp files strictly inside gitignored `test-results/v7_ob_reg/`, DELETE all temp PNGs immediately after visual inspection (`< 2 MB` left or empty), close every browser/context and HTTP server in `finally` blocks (`0` lingering processes/ports).

---

## 2. Full Mandatory Zero-Regression Matrix (Post-OB-Polish `570661f`)

1. **50-Level Headless Core + Dual-Strategy Solver**:
   - `node scripts/test_core.mjs` (0 errors, 30/60/120 Hz exact parity).
   - `SOLVER_REPORT_DIR=test-results/v7_ob_reg node scripts/solve_levels.mjs`: **50/50 deterministic proofs**, **650/650 4-heading × 30/60/120 Hz replays**, **20,000 dual-strategy games `stuck = 0`**, **4/4 difficulty tiers PASS**, **5/5 HARD→BONUS spikes PASS**.
2. **Dual Builds + Preflight + Shared Save SDK Persistence**:
   - `python3 ../../qa/check_bundle.py .` AND `--platform crazygames` — BOTH `0 errors / 0 warnings`, BOTH `< 900 KB` (`750,536 B` / `750,613 B`).
   - `node ../../qa/test_persistence.mjs --dir dist` AND `--dir dist-crazygames` — BOTH **`6/6 PASS`** + legacy `juicy-critter-jam:*` migration + sandbox fallback.
   - Verify `#boot-shell` in `index.html` contains ZERO external URLs/CDN, paints fast, and removes cleanly upon hydration without ever writing save data before `save.init()`.
3. **New OB-Polish Features Zero-Bug Stress Audit (Desktop `1280×720` + Mobile `390×844` + `375×667` + `412×915`)**:
   - **Upgraded Lv 1 3-Step Bright Onboarding**: Step 1 (`Red 0`) → Step 2 (`Blue 6`, plus test tapping `Blue 6` FIRST fallback!) → Step 3 (`rotate_3d` non-blocking, completes on drag or level win); `3.20 Hz` game & wall-clock pulse (`3.0–3.4 Hz`), `SKIP` persists across reload, `? → Replay Tutorial` works cleanly, `?` rules modal freezes `pulsePhase` / `turntableAngle` / `remainingVoxels` / `shakePx` with `0` drift!
   - **Mobile Lower-Screen Horizontal Turntable Swipe**: On `390×844` portrait, verify swiping horizontally on `NEXT` / lower empty margins rotates turntable smoothly with inertia AND NEVER accidentally blocks tapping blocks, `Undo`, `Melt`, `Hint`, or `SKIP`!
   - **New Viral Victory Card (`modalCard`) & `SAVE CARD` (`ui:save_card`)**: Test Lv 1 (`212× / 16 MOVES`), Lv 2 (`248× / 19 MOVES`), AND Lv 50 (`ALL 50 CLEAR` / `LEVEL 50 CLEAR`) across ALL 4 viewports (`375×667`, `390×844`, `412×915`, `1280×720`): `overlapCount === 0`, intact sculpture thumbnail visible, real `maxCombo` & `moves`, `SAVE CARD` generates `720×720` PNG with `0` console/page errors (including graceful fallback if download blocked!), `NEXT LEVEL` and `REPLAY` work in 1 tap!
4. **Core v4/v5/v6/v7 Iron-Rule Regressions**:
   - **Lv 50 `7 1 6 3 q1 q0 q6` Isolated Wall-Clock Fire Rate**: Desktop & Mobile `3/3` continuous + `3/3` endpoint trials inside `16.0–22.5` shots/sec, `blocks.count = 768`, 0 GL errors!
   - **Lv 3 First-Seen Mechanic Ring**: `0` pixel overlap on adjacent Green `12` pill on both viewports!
   - **Lv 4 Tray-Full Failure**: Single-line `failTip` across 4 viewports, Retry `< 300 ms`, single `Undo` stays `playing`!
   - **180° Back-Face Protection (`0` shots)**, **BFS orthogonal shortest paths**, **hidden-spawn double-tap guard**, **off-viewport drag cancel**, **2s multi-cannon audio peak `< 0.85`**, **4-beat haptics cadence**, **blur/hidden/mute `0` gain & `0` non-zero vibration**, **`0` console/page/request errors across ALL complete sessions**.

---

## 3. Deliverable

1. Write full 4-persona × 7-dimension regression certification report (`28/28 >= 8.5`, `P0=0`, `P1=0` required for `PLAYTEST_CERTIFIED`) to:
   `games/001-alchemy-cannon-jam/qa_report/playtest_v7_ob_regression_audit.md`
2. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v7_ob_regression_audit.md` with prefix `[qa]`.
3. Report verdict to Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 --type status --subject '[v7.1 Internal QA Regression Done] PLAYTEST_CERTIFIED Verdict' --body '...' --json`.
