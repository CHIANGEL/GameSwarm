# Independent Playtest Audit Brief — v6 Round 2 (`001-alchemy-cannon-jam` · Juicy Critter Jam · Final Certification)

> **Role**: Independent Blind Playtest & Certification Officer (v6 Round 2 — brand-new independent QA session, NOT a developer).
> **Target Build**: Current built `games/001-alchemy-cannon-jam/dist/` and `dist-crazygames/` on branch `game/001-alchemy-cannon-jam` (post-`v6-FIX-R1` commit `652f786`).
> **Mandatory References**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> 2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> 3. `docs/SAVE_SYSTEM_GUIDE.md`
> 4. `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round1_audit.md` (Round 1 baseline: `REJECTED_NEEDS_FIX`, `24/28 >= 8.5`, avg `8.65`, `P0=0`, `P1=1`, `P2=3`)

---

## 1. Non-Negotiable Audit Rules (Strict Independence, Zero Tampering & Zero Leaked Processes)

1. **READ-ONLY on Game Source, Meta & Builds**:
   - You MUST **NOT** edit any file in `src/`, `index.html`, `package.json`, `vite.config.ts`, `tsconfig.json`, `scripts/`, `GAME_META.json`, `cover.jpg`, `dist/`, or `dist-crazygames/`.
   - Record SHA-256 hashes of `dist/index.html`, `dist/assets/*.js`, `dist-crazygames/index.html`, and `dist-crazygames/assets/*.js` at the start and end of your audit to prove zero tampering.
2. **Real Live Browser Interaction Only + Zero Process Leak**:
   - Load toolchain via `source ../../scripts/env.sh` (from `games/001-alchemy-cannon-jam/`).
   - Serve `games/001-alchemy-cannon-jam/dist/` over a local read-only HTTP server and test in real **Playwright Chromium 1.49.1** (`createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`) with SwiftShader WebGL flags:
     `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
   - **CLEANUP IRON RULE**: Close EVERY Playwright browser AND terminate EVERY local HTTP server before finishing — ZERO lingering background processes or open ports!
3. **Storage & Git Hygiene**:
   - Save ALL raw screenshots (`.png`), scripts, and raw `.json` ONLY inside the gitignored directory:
     `games/001-alchemy-cannon-jam/test-results/v6_round2/`
   - Write your formal certification report to:
     `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round2_audit.md`
   - Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round2_audit.md` (NEVER commit transient PNGs or `test-results/`).
4. **Honest & Strict Verdict**:
   - Visually inspect your captured screenshots yourself.
   - Certify **`PLAYTEST_CERTIFIED`** ONLY if:
     - `P0 = 0`, `P1 = 0`
     - ALL 4 Round 1 defects (`P1-01`, `P2-01..03`) are independently verified (`P1-01` MUST be `FIXED & VERIFIED`!)
     - ALL 4 Personas × 7 Dimensions = **28 / 28 cells `>= 8.5 / 10`**
     - All v6 suites (A–E) PASS cleanly with zero browser/console/page/request errors!

---

## 2. Mandatory Round 2 Verification Matrix

### Part 1 · Rigorous Re-Verification of ALL 4 Round 1 Defects (+ Lv 11 Copy)
1. **`P1-01` (Lv 2 Hint Ping-Pong Loop — CRITICAL)**:
   - On BOTH `1280×720` (mouse) and `390×844` (touch):
     - Reproduce the EXACT Round 1 Lv 2 move-21 sequence (`4 5 6 8 0 1 q0 q4 q7 q9 q11 q6 q5 q2 q10 q13 q15 q17 q18 3 7`).
     - Press `Hint`, execute the recommended slide, press `Hint` again, execute — assert ZERO oscillation back to prior position, opens a real legal drain (e.g., `3` → `q16` → Red `7` left exit!), and finish Lv 2 cleanly to `status === 'won'`!
     - Also test Hint on at least 2 other mid/late boards (e.g. Lv 4 `HARD`, Lv 20 `BOSS`) to confirm helpful non-oscillating recommendations and fast response (`< 15 ms`).
2. **`P2-01` (Desktop Slot 4 Merge Popup `+6` vs Slot 3 Ammo Badge `8`)**:
   - Reproduce exact Round 1 Lv 16 desktop `90°` sequence (`3 0 5 8 9 q2 2 q4 q5` → merge Cocoa `4` `2→8` in Slot 3 while Slot 2 holds Blue Duck `8`):
     - Capture & visually inspect screenshots at `150 ms / 350 ms / 450 ms / 550 ms` confirming `+6` stays cleanly clear to the right of Slot 3 with ZERO overlap against Blue Duck's `8` badge!
     - Also verify rapid same-slot merge (`+2` + `+4` → single coalesced `+6`) still works cleanly on both viewports.
3. **`P2-02` (1-Line Crisp `failTip` Across All Viewports)**:
   - Trigger genuine `TRAY FULL!` defeats on Lv 3, Lv 4, and Lv 50 across `375×667`, `390×844`, `412×915`, and `1280×720`:
     - Visually inspect screenshots confirming `failTip` renders strictly on **ONE single centered unclipped line**, accurately identifies exposed vs buried colors, AND `Retry` latency stays **`< 300 ms`**!
4. **`P2-03` (Single-Click `Undo` From `TRAY FULL` Never Auto-Reloses)**:
   - Reproduce exact Round 1 Lv 4 move-12 `TRAY FULL` (`6 3 4 0 5 7 q1 2 1 q4 q0 q3` + ~`90°` turn until `lost`) on BOTH `1280×720` and `390×844`:
     - Click `Undo` ONCE, leave hands-off for `>= 1.5s`: assert game rewinds cleanly to a recoverable `status === 'playing'` state (e.g. move 10, deducting only `1` undo, preserving `autoRotate`, `turntableAngle`, `autoRotateResumeIn`), ZERO auto-reloss, and player can immediately play on!
     - Contrast check: normal mid-game `Undo` (while `status === 'playing'`) still rewinds exactly 1 step!
5. **Lv 11 Toast Polish**: Verify Lv 11 first-seen toast reads `SLIDE ALONG ARROWS! ALL 6 COLORS ACTIVE!` and auto-dismisses at `~3.0s`.

### Part 2 · Full Independent v6 Suites A–E & 4-Persona Re-Scoring (Fresh Verification on `652f786`)
- **A. Sawtooth Flow Curve & High-Density Boss Playthrough**:
  - Blind Lv 1–5 playthrough (confirming Lv 1–2 smooth onboarding, Lv 3–4 real 3–5s brain-teaser hook, Lv 5 relief breather), plus real browser 3-star wins on representative HARD & Boss levels (Lv 4 `HARD`, Lv 10 `BOSS` Castle Cake, Lv 20 `BOSS` Pirate Ship, Lv 30 `BOSS` Ferris Wheel, Lv 40 `BOSS` Star Station, Lv 49 `HARD`, Lv 50 `BOSS` 606-voxel Mecha Dragon) verifying strict 1:1 (`exact1to1Verified === true`).
  - Re-verify `node scripts/test_core.mjs` PASS and `SOLVER_REPORT_DIR=test-results/v6_round2 node scripts/solve_levels.mjs` **50/50 PASS**, 650/650 replays, 20,000 dual-strategy games `stuck = 0`, all 4 Naive/Smart tiers PASS!
- **B. High-Density 3D Sculptures, Cocoa Bear & Lv 50 Smoothness**:
  - 4-angle WebGL spot-checks (`gl.getError() === 0`, `webglActive === true`, zero clip, pause clearance `>= 14px`) + Lv 50 (`606` voxels) SwiftShader active-rotation + volley stability.
- **C. 5-Chapter 50-Level Selector & 4-Viewport Layout (`overlapCount === 0`)**:
  - Verify `CH1–CH5` navigation (`1..50`, `X/150 ★`, `HARD`/`BOSS`/`BONUS` badges) + `getLayoutMetrics()` on `390×844` (`boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0`) and `375×667`, `412×915`, `1280×720` (`overlapCount === 0`).
- **D. Dual Builds, Shared Save SDK (`6/6` Each), Cover Art & `GAME_META.json`**:
  - Run `python3 ../../qa/check_bundle.py .` & `--platform crazygames` (both `0` errors `0` warnings, `< 900 KB`), `node ../../qa/test_persistence.mjs --dir dist` & `--dir dist-crazygames` (both **6/6 PASS**), independent `legacyMigrate` & sandboxed storage test, confirm `cover.jpg` (`1280×720`, `80–180 KB`, outside `dist/`) & `GAME_META.json` intact.
- **E. Full v4/v5 Zero-Regression**:
  - BFS path slide, hidden-waiting-spawn double-tap guard (`P1-01` v5), continuous-wave `Undo`, `?` 4-card rules modal `0`-drift freeze + `Replay Tutorial`, `180°` back-face `0` penetration, 4-edge OOB drag cancel `0` moves, audio (`gain <= 0.85`, 3-stage cycle, Boss win chord), haptics (`~25%` 1-heavy-3-light high-combo cadence), `100%` blur/hidden mute & `0` non-zero vibrate, `0` console/page/request errors across ALL sessions, `dist/` & `dist-crazygames/` SHA-256 identical before & after!

---

## 3. Completion & Reporting

1. Cleanly close ALL Playwright browsers and terminate ALL local HTTP servers; confirm ZERO lingering processes or ports.
2. Write the complete certification report to `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round2_audit.md` including:
   - Verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`)
   - Round 1 → Round 2 4 Personas × 7 Dimensions Scoring Matrix (28 cells)
   - Round 1 Defect Verification Table (`P1-01`, `P2-01..03`: `FIXED & VERIFIED` / `FAILED`)
   - Quantitative evidence tables for Suites A–E + dual-build SHA-256 before & after + session reliability table (`0/0/0`)
   - Remaining defects (if any).
3. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round2_audit.md` (`[qa][001] v6 Round 2 independent 4-persona certification audit`). Verify `git status` shows ZERO modified source/dist files and ZERO tracked PNGs.
4. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
     --type status \
     --subject '[v6 Playtest Round 2 Done] Final Certification Verdict' \
     --body '<verdict, Round 1->Round 2 28-cell matrix, all 4 defect statuses, key metrics, commit hash>' \
     --json
   ```
