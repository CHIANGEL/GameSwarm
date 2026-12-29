# Independent Playtest Audit Brief — v7 Round 1 (`001-alchemy-cannon-jam` · Studio-Wide v3.0 Overhaul / Global Iron Rule #11)

> **Role**: Independent Blind Playtest & Certification Officer (v7 Round 1 — brand-new independent QA session, NOT a developer).
> **Target Build**: Current built `games/001-alchemy-cannon-jam/dist/` and `dist-crazygames/` on branch `game/001-alchemy-cannon-jam` (v7 Studio-Wide v3.0: `07097d0` Core 1-Cell-4-Shots & 212→1,200 Mini-Voxels + `b37dbc3` 4-Berry/1300-Culled-3D/Hit-Flash/14-Voice-Audio + `6b0924a` Flashing Spotlight Onboarding & Micro-Shake UI).
> **Mandatory References**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> 2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_v3_juice_controls_onboarding.md` (Global Iron Rule #11)
> 3. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> 4. `docs/SAVE_SYSTEM_GUIDE.md`
> 5. `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round2_audit.md` (v6 baseline: `8.75/10`, `28/28 >= 8.5`, `P0=0/P1=0/P2=0`)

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
     `games/001-alchemy-cannon-jam/test-results/v7_round1/`
   - Write your formal certification report to:
     `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round1_audit.md`
   - Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round1_audit.md` (NEVER commit transient PNGs or `test-results/`).
4. **Honest & Strict Verdict**:
   - Visually inspect your captured screenshots yourself.
   - Certify **`PLAYTEST_CERTIFIED`** ONLY if:
     - `P0 = 0`, `P1 = 0`
     - ALL 4 Personas × 7 Dimensions = **28 / 28 cells `>= 8.5 / 10`**
     - All v7 mandatory suites (Sections A–F below, including the 3 Global Iron Rule #11 hard gates!) PASS cleanly with zero browser/console/page/request errors!

---

## 2. Mandatory v7 (v3.0 Rule #11) Verification Matrix (Sections A–F)

Play genuinely as all 4 Personas (`P1` Casual Newcomer `1280×720`, `P2` One-Handed Mobile Commuter `390×844` Touch + `375×667`/`412×915`, `P3` Audiovisual Veteran across Bosses & Lv 50 1,200-voxel Mecha Dragon, `P4` Chaos/Edge-Case & Persistence Tester):

#### A. Ultra-Simple 1-Finger Core Loop Audit (Rule #11 Gate #1)
1. Confirm **0 extra combat buttons** are required to play: pure single-finger tap-to-slide BFS, single-finger block drag, and single-finger 360° turntable drag perform **100% of the core loop** on BOTH `390×844` touch and `1280×720` mouse!
2. Verify all secondary actions (rapid auto-fire, front-face lock-on, same-color ammo merging, continuous wave spawning) run **100% automatically** without cumbersome switching.

#### B. Rich Dark Spotlight + High-Frequency Flashing Onboarding Audit (Rule #11 Gate #2)
1. **Multi-Frame Lv 1 Spotlight & Flashing Pulse Proof** on BOTH `1280×720` and `390×844`:
   - Fresh save → capture `>= 4` sequential frames (`~120 ms` apart) of Step 1 (`load`), plus screenshots of Step 2 (`front_fire`) and Step 3 (`rotate_3d`).
   - Query `getTutorialState()` on each frame: assert `spotlightActive === true`, `pulsePhase` & `pulseAlpha` visibly modulate across frames (`~3.2 Hz`), `handX / handY` animate along the target trajectory, and `targetRect` wraps the target cleanly.
   - **Visually inspect screenshots**: confirm (a) dark spotlight dim mask clearly focuses attention on the target, (b) bright golden/cyan double pulse ring visibly breathes/flashes across frames, (c) exaggerated animated hand & glowing dashed trail clearly show the gesture, (d) prominent `SKIP` button works cleanly & `Replay Tutorial` from `?` modal restarts Lv 1 Step 1 cleanly!
2. **First-Seen Mechanic Flashing Highlight Rings (Lv 3 Cocoa / Lv 6 Ice / Lv 8 Key+Lock / Lv 11 Rail+6 Colors)**:
   - On fresh save visiting Lv 3, Lv 6, Lv 8, Lv 11: verify `mechanicFlashActive === true` with visible glowing flashing pulse ring on the newly introduced mechanic for `~2.0s` (non-blocking, clears immediately on first move!) and `mechanicToast` dismisses cleanly at `~3.0s`.

#### C. Multi-Berry 12–60+ Shot Rapid Barrage & 14-Voice Layered Impact Juice Audit (Rule #11 Gate #3)
1. **1 Cell = 4 Mini-Berry Shots & Super-Cannon Merging**:
   - Visually inspect `2×2` four-berry cells & `8 / 12 / 16 / 20 / 24` total ammo pills on Lv 1 (`6×6`), Lv 4 (`6×6`), Lv 11 (`7×7`), Lv 50 (`7×7`): confirm crisp legibility with zero overlap against key/ice/rail badges!
   - Verify exact conservation (`block.ammo === block.cells.length * 4`, `exact1to1Verified === true`) across full live wins including Lv 1 (`212` mini-voxels), Lv 4 (`HARD`), Lv 10 (`BOSS`), Lv 20 (`BOSS`), Lv 30 (`BOSS`, `111` ornaments!), Lv 40 (`BOSS`), and **Lv 50 (`BOSS` 1,200-voxel Mecha Dragon)**!
   - Trigger a **same-color super-cannon merge (`>= 32` shots, up to `48–84` shots!)** and verify continuous rapid-fire barrage (`16–22` shots/sec per cannon, staggered multi-cannon chorus!).
2. **2-Second Burst Layered Polyphonic Web Audio Proof (`getAudioLog()`)**:
   - During a live 2–4 cannon rapid-fire burst window (`2.0 s`), audit `getAudioLog()`:
     - Assert **high-frequency layered shots & shatters** (e.g. `>= 25–40+` rapid sound events in 2 seconds with `activeVoices >= 2` concurrent overlap),
     - Assert **pitch climbing** across combos (`freqHz` rising across musical scale across `marimba / bell / chime`),
     - Assert **zero clipping**: every logged event gain & peak `< 0.85` (strictly `< 0.92`),
     - Assert **100% blur/hidden silence** (`gain === 0, muted === true`) and Boss win chord distinct from normal win!
3. **Visual Impact Juice & Layered Haptics Proof**:
   - Capture multi-frame burst screenshots proving **hit-flash white**, **cascading 3D mini-voxel shards (360 pool)**, **damped 3D tremor / micro screen-shake (`<= 3.5 px`, frozen while `?` modal is open!)**, and sparkling fruit beams!
   - Audit `getHapticsLog()` & `navigator.vibrate`: confirm `'super_merge'` (`>= 32` ammo), `'boss_win'`, steady rapid-burst ~25% 1-heavy-3-light cadence, and **0 non-zero calls while blurred/hidden/disabled**!

#### D. 50-Level Golden Sawtooth Flow Curve & Dual-Strategy Solver Verification
- Blind Lv 1–5 playthrough (confirming Lv 1–2 effortless onboarding, Lv 3–4 real brain-teaser hook + `failTip` + `< 300 ms` instant Retry, Lv 5 relief breather).
- Re-verify `node scripts/test_core.mjs` PASS and `SOLVER_REPORT_DIR=test-results/v7_round1 node scripts/solve_levels.mjs` proves **50/50 PASS, 650/650 replays, 20,000 dual-strategy games `stuck = 0`, 4/4 Naive/Smart tiers PASS**!

#### E. Dual Builds, Shared Save SDK (`6/6` Each), 4-Viewport Layout, Cover Art & `GAME_META.json`
- Run `python3 ../../qa/check_bundle.py .` & `--platform crazygames` (both `0` errors `0` warnings, `< 900 KB`), `node ../../qa/test_persistence.mjs --dir dist` & `--dir dist-crazygames` (both **6/6 PASS**), plus independent `legacyMigrate` & sandboxed storage test!
- Measure `getLayoutMetrics()` across `390×844`, `375×667`, `412×915`, `1280×720`: assert `390×844` `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, and `overlapCount === 0` across ALL 4 viewports (including 5-chapter 50-level selector `CH1–CH5` & updated `?` 4-card rules modal)!
- Verify `cover.jpg` (`1280×720`, `80–180 KB`, outside `dist/`) and `GAME_META.json` (`tagline` updated for `1格4弹`, `levels: 50`, `cover: "cover.jpg"`).

#### F. Full v4/v5/v6 Zero-Regression & Performance Check
- BFS path slide (`150–290 ms` + `85 ms`), v5 hidden-waiting-spawn double-tap guard (`0` mis-taps), v6 Lv 2 non-oscillating Hint (`3 → q16 → Red 7`), desktop vertical dock merge popup clearance, single-line `failTip`, Lv 4 lost-state single-click `Undo` (`> 1.5s` hands-off `playing`), `?` 4-card rules `0`-drift freeze (incl. `pulsePhase` & `shake`!), `180°` back-face `0` penetration, 4-edge OOB drag cancel `0` moves, Lv 50 `1,200`-voxel SwiftShader stability (0 WebGL errors/context loss, interior culling active), `0/0/0` console/page/request errors across ALL sessions, dual-build SHA-256 identical before & after!

---

## 3. Completion & Reporting

1. Cleanly close ALL Playwright browsers and terminate ALL local HTTP servers; confirm ZERO lingering processes or open ports!
2. Write the complete report to `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round1_audit.md` including:
   - Verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`)
   - v6 Round 2 → v7 Round 1 4 Personas × 7 Dimensions Scoring Matrix (28 cells)
   - Dedicated Rule #11 Audit Summary (1-Finger / Multi-Frame Flashing Spotlight / 2s Polyphonic Layered Audio & Impact Juice)
   - Quantitative evidence tables for Suites A–F + dual-build SHA-256 before & after + session error table (`0/0/0`)
   - Complete defect list (`P0 / P1 / P2`) with exact repro steps & evidence paths under `test-results/v7_round1/`.
3. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round1_audit.md` (`[qa][001] v7 Round 1 independent 4-persona certification audit`). Verify `git status` shows ZERO modified source/dist files and ZERO tracked PNGs.
4. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
     --type status \
     --subject '[v7 Playtest Round 1 Done] Verdict + Telemetry Summary' \
     --body '<verdict, 28-cell matrix, Rule #11 telemetry, P0/P1/P2 list, commit hash>' \
     --json
   ```
