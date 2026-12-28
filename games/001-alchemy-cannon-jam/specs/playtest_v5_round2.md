# Independent Playtest Audit Brief — v5 Round 2 (`001-alchemy-cannon-jam` · Juicy Critter Jam)

> **Role**: Independent Playtest & Certification Officer (v5 Round 2 — brand-new independent QA session, NOT a developer).
> **Target Build**: Current built `games/001-alchemy-cannon-jam/dist/` on branch `game/001-alchemy-cannon-jam` (post-`v5-FIX-R1` commit `ab2bf2c`).
> **Mandatory References**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> 2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v5_1to1_waves_challenge.md`
> 3. `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round1_audit.md` (Round 1 baseline: `REJECTED_NEEDS_FIX`, avg `8.53/10`, `20/28 >= 8.5`, `P0=0`, `P1=1`, `P2=4`)

---

## 1. Non-Negotiable Audit Rules (Strict Independence & Zero Tampering)

1. **READ-ONLY on Game Source & Build**:
   - You MUST **NOT** edit any file in `src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`, or `dist/`.
   - Record SHA-256 hashes of `dist/index.html` and `dist/assets/*.js` at the start and end of your audit to prove zero tampering.
2. **Real Live Browser Interaction Only**:
   - Load toolchain via `source ../../scripts/env.sh` (from `games/001-alchemy-cannon-jam/`).
   - Serve `games/001-alchemy-cannon-jam/dist/` over a local HTTP server (keep the server alive cleanly for the full audit!) and open it in real **Playwright Chromium 1.49.1** (loaded via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`) with WebGL SwiftShader flags:
     `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
   - Perform genuine mouse clicks, touch taps, pointer/touch drags, 3D turntable drags, keyboard `Escape`, visibility/blur transitions, and disabled-storage tests.
3. **Storage & Git Hygiene**:
   - Save ALL raw screenshots (`.png`), Playwright test scripts, and raw telemetry `.json` ONLY inside the gitignored directory:
     `games/001-alchemy-cannon-jam/test-results/v5_round2/`
   - Write your formal certification report to:
     `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round2_audit.md`
   - Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round2_audit.md` (NEVER commit transient PNGs or `test-results/`).
4. **Honest & Strict Verdict**:
   - Visually inspect your captured screenshots yourself.
   - Certify **`PLAYTEST_CERTIFIED`** ONLY if:
     - `P0 = 0`, `P1 = 0`
     - ALL 5 Round 1 defects (`P1-01`, `P2-01..04`) are independently verified (`P1-01` MUST be `FIXED & VERIFIED`!)
     - ALL 4 Personas × 7 Dimensions = **28 / 28 cells `>= 8.5 / 10`**
     - All v5 mandatory suites (Sections A–D) PASS cleanly with zero browser/console/page/request errors.

---

## 2. Mandatory Round 2 Verification Matrix

### Part 1 · Rigorous Re-Verification of ALL 5 Round 1 Findings
1. **`P1-01` (Hidden Waiting Spawn Block Mis-Tap — CRITICAL)**:
   - On BOTH `390×844` (touch) and `1280×720` (mouse):
     - Lv 6 Blue `2` same-spot rapid double-taps (`~72 ms`, `~140 ms`, `~180 ms`) while Red `q2` is `waiting=true / progress=0`: assert `moves === 1`, `remainingVoxels === 116/120`, Red `q2` remains on board, visibly pops in with spawn audio & haptic, and is NOT in `getInteractiveTargets()` while hidden!
     - Cross-first-frame release test (`pointerdown` while hidden → `pointerup` after first visible frame): assert **0 accidental drains**!
     - Tap Red `q2` AFTER it is visible: drains cleanly (`moves === 2`, `112/120`).
     - Also re-test Lv 4 & Lv 11 same-spot rapid double-taps (`0` hidden-block drains).
     - Contrast test: rapid consecutive taps (`< 80 ms`) on **two DIFFERENT visible blocks** (Lv 1, Lv 11, Lv 20) still execute `100%` immediately with concurrent BFS animations; Undo & full-slot interactions remain clean!
2. **`P2-01` (High-Combo Haptics 1-Heavy-3-Light Cadence)**:
   - Play mobile `390×844` Lv 1–6 continuously with normal frequent 1:1 block loads & merges:
     - Verify high-combo double-pulse ratio is now **`~25%` (`22%–32%`)** instead of Round 1's `60.34%`, and full 4-beat runs strictly follow 1-heavy-3-light (`[18,20,26]` then 3× `[16]`), with `0` non-zero `navigator.vibrate` calls when blurred/hidden/disabled!
3. **`P2-02` (Rapid Same-Slot Merge Popup Coalescing)**:
   - On BOTH `1280×720` & `390×844`: Lv 1 skip tutorial → rapid Blue `1 → 2 → 6` (`~90 / 145 / 190 ms`) → capture & visually inspect screenshots confirming clean coalesced **`+6`** with ZERO overlapping numbers!
4. **`P2-03` (Pause Button Clearance on Wide 3D Silhouettes)**:
   - On `390×844` & `412×915` (plus `1280×720`): rotate Lv 9 (`teapot`, `180° / 195° / 210°`) and Lv 17 (`dino`, `90° / 105° / 120°`), capture & visually inspect screenshots confirming clear visual gap from `ui:autorotate` pause button, AND confirm `getLayoutMetrics()` on `390×844` still passes `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, and `overlapCount === 0` across all 4 viewports (`390×844`, `375×667`, `412×915`, `1280×720`)!
5. **`P2-04` (Lv 1 Onboarding Step 1 Same-Color Stacking Copy)**:
   - Fresh save on `1280×720` & `390×844`: capture & visually inspect Lv 1 Step 1 confirming `SAME COLOR STACKS!` (or equivalent stacking copy) is clearly legible with zero clipping/overflow, and complete full Step 1 → Step 2 → Step 3 + `Skip` + `Replay Tutorial`!

### Part 2 · Full Independent v5 Suites A–D & 4-Persona Playthrough (Fresh Verification on `ab2bf2c`)
- **A. 1:1 Conservation, Same-Color Merging & Tray-Jam Recovery**:
  - Multi-level playthrough verifying `block.ammo === block.cells.length`, `exact1to1Verified === true`, per-color `board + queue + cannons === aliveVoxels`, full 4-slot same-color merge (e.g. Lv 20 purple `5→8`), 5th-color `WAIT SLOT!` (`0` moves), and genuine 4-slot tray jam loss + `Retry` `< 500ms`.
- **B. Continuous Wave Spawning, `NEXT` Strip & Exact `Undo` Rollback**:
  - Complete full-level multi-wave victories (including Lv 1 and dense 5-color `7×7` Lv 11/18/20), verify `NEXT` strip matches `nextPreview` across all 4 viewports, and verify mid-slide / mid-spawn / post-spawn `Undo` cleanly returns spawned blocks to `spawnQueue` while preserving `autoRotate`, `turntableAngle`, and `autoRotateResumeIn`.
- **C. 3–5 Color 3D Sculptures & `6×6 → 7×7` Klotski**:
  - 4-angle (`0°/90°/180°/270°`) WebGL spot-check across representative themes (Lv 1 `cupcake`, Lv 9 `teapot`, Lv 11 `owl`, Lv 17 `dino`, Lv 18 `rocket`, Lv 20 `luckycat` — `webglActive === true`, `gl.getError() === 0`), Grape Fox 5th color + right-side dual gates, interlocking Klotski sequence check.
- **D. v4 & Platform Zero-Regression**:
  - BFS path slide telemetry (`150–290 ms` + `85 ms` suction, multi-turn screenshots), 4-viewport `overlapCount === 0`, 3.0s first-seen toasts (Lv 5/8/11), `?` 4-card rules modal freeze (`>= 1.5s` mid-volley + mid-slide + mid-spawn = `0` drift) & resume (`Got It!` / backdrop / `Escape`) & `Replay Tutorial`, 180° back-face hold `0` shots / `0°` instant fire (`0` back penetration), 4-edge OOB drag cancel `0` moves, disabled `localStorage` pass, blur/hidden `100%` mute & `0` non-zero vibrate, Lv 18/20 SwiftShader FPS & stability, `0` console/page/request errors across ALL sessions, `dist/` SHA-256 identical before & after, `check_bundle.py` PASSED, `test_core.mjs` PASS, `solve_levels.mjs` 20/20 PASS & 10,000 games `stuck = 0`.

---

## 3. Completion & Reporting

1. Write the complete certification report to `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round2_audit.md` including:
   - Verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`)
   - Round 1 → Round 2 4 Personas × 7 Dimensions Scoring Matrix (28 cells)
   - Round 1 Defect Verification Table (`P1-01`, `P2-01..04`: `FIXED & VERIFIED` / `FAILED`)
   - Quantitative evidence tables for Suites A–D + `dist/` SHA-256 before & after + session reliability table (`0` console/page/request errors)
   - Remaining defects (if any) with repro & evidence paths under `test-results/v5_round2/`.
2. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round2_audit.md` (`[qa][001] v5 Round 2 independent 4-persona certification audit`). Verify `git status` shows ZERO modified source/dist files and ZERO tracked PNGs.
3. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
     --type status \
     --subject '[v5 Playtest Round 2 Done] Final Certification Verdict' \
     --body '<verdict, Round 1->Round 2 28-cell matrix, all 5 defect statuses, key telemetry, commit hash>' \
     --json
   ```
