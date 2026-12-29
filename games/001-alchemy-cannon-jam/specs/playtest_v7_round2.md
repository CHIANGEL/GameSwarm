# Independent v7 Round 2 Certification Spec: Juicy Critter Jam (`001-alchemy-cannon-jam`)

> Role: **Independent v7 Round 2 Blind Playtest & QA Certification Officer** (Codex `gpt-6.3-astra`, `--surface chat`, `--effort ultra`)
> Branch: `game/001-alchemy-cannon-jam`
> Upstream Audit: `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round1_audit.md` (`REJECTED_NEEDS_FIX`, `P0=0`, `P1=1`, `P2=2`, `26/28 >= 8.5`, avg `8.80`)
> Protocol & Specs:
> - `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> - `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_v3_juice_controls_onboarding.md`
> - `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> - `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/SAVE_SYSTEM_GUIDE.md`

---

## 1. Strict Independence, Read-Only & Hygiene Rules

1. **STRICT READ-ONLY ON GAME CODE & BUILDS**:
   - Record SHA-256 hashes of `dist/index.html`, `dist/assets/*.js`, `dist-crazygames/index.html`, `dist-crazygames/assets/*.js`, `cover.jpg`, `GAME_META.json`, and `src/` BEFORE and AFTER your audit. They MUST be 100% identical!
   - Do **NOT** modify `src/`, `scripts/`, `dist/`, `dist-crazygames/`, `cover.jpg`, `GAME_META.json`, or any file outside `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round2_audit.md`.
   - Store all raw Playwright JSON logs, screenshots, and temporary solver reports strictly inside the gitignored folder `games/001-alchemy-cannon-jam/test-results/v7_round2/` (NEVER commit raw PNGs or JSONs).
2. **Environment**:
   - Inside `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
   - Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`.
   - Launch Chromium with `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
3. **Zero-Process-Leak & Disk-Space Hygiene Iron Rule**:
   - Every Playwright browser/context AND local HTTP server MUST be closed inside `try { ... } finally { ... }`.
   - Before committing and reporting, verify **0** leftover node/chromium processes and **0** listening ports from your run, and record the cleanup check in your report.
   - **STRICT DISK SPACE BUDGET (~17 GB free on host)**: Keep temporary Playwright screenshots/JSONs inside `games/001-alchemy-cannon-jam/test-results/v7_round2/` lean (`< 120 MB` peak; prefer JPEG or targeted PNG frames instead of hundreds of full-res PNGs, avoid Playwright trace/video recordings). **Delete all temporary PNGs/traces inside `test-results/v7_round2/` immediately after visual inspection and verification** (you may keep only small JSON summaries `< 5 MB`, or delete the temp folder completely before exiting) so disk footprint stays `< 5 MB`! Do NOT add any new PNGs to `qa_report/`.
4. **Honest Verdict**:
   - Certify `PLAYTEST_CERTIFIED` ONLY IF **all 28/28 persona×dimension cells `>= 8.5 / 10`**, **`P0 = 0`**, **`P1 = 0`**, and ALL mandatory Round 1 defect verifications + Suites A–F pass with verifiable evidence. Otherwise return `REJECTED_NEEDS_FIX` with exact repro steps.

---

## 2. Mandatory Round 1 Defect Closure Verification

### 1) `P1-01` (BLOCKING — Desktop Lv 50 Wall-Clock Fire Rate & SwiftShader Performance)
- Run in **isolated single-browser sessions** (no screenshots or heavy tracing during timing) on **BOTH Desktop `1280×720` AND Mobile `390×844`**:
  - Skip tutorial, load Lv 50 (`1,200` mini-voxels, **keep auto-rotate ON**), click `7 1 6 3 q1 q0 q6` (Cocoa cannon merges to `84` ammo).
  - Run **3 separate continuous wall-clock firing rate trials** AND **3 separate endpoint-only trials** on BOTH Desktop and Mobile (12 trials total).
  - **PASS Gate**: ALL 3/3 continuous trials AND ALL 3/3 endpoint trials on BOTH Desktop and Mobile MUST fall inside **`16.0–22.5` shots/sec**! Verify ammo delta === shattered voxel delta.
  - Run Desktop `1280×720` & Mobile `390×844` Lv 50 active drag-rotate + firing benchmark: report FPS, `p50 / p95 / max` frame ms, `blocks.count` on frame 0 (`<= 768` confirming buried voxels are compacted out!), GL errors = `0`, context loss = `0`.
  - Verify `30/60/120 Hz` core parity via `node scripts/test_core.mjs` AND `SOLVER_REPORT_DIR=test-results/v7_round2 node scripts/solve_levels.mjs` (`50/50` proofs, `650/650` replays, `20,000` dual-strategy games `stuck = 0`, 4/4 tiers PASS).
  - Verify visually on Lv 1, Lv 18, Lv 30, and Lv 50 screenshots that the 12-tri analytical-bevel candy cubes look glossy, sharp, and vibrant with zero jagged/blurry artifacts.

### 2) `P2-01` (Lv 3 First-Seen Mechanic Ring Overlapping Adjacent Green `12` Pill)
- Fresh save → load Lv 3 on **BOTH `390×844` AND `1280×720`**, capture frames during the `0–2.0s` first-seen flashing window (and after ring fades at `> 2.2s` as baseline).
- Verify:
  1. Cocoa L-block has an unmistakable high-frequency `3.2 Hz` gold+cyan contour flashing ring hugging ONLY the L-block's cells.
  2. Adjacent Green block's **`12`** ammo pill (both digits + pill border) has **0 pixel overlap / 0 obstruction** across all frames on both viewports!
  3. Also spot-check Lv 6 (Ice), Lv 8 (Key + Locked Gate), and Lv 11 (Rail + 6-Color) first-seen rings (`8/8` appear, clear at `2.0s` / toast at `3.0s` / instant clear on first move).

### 3) `P2-02` (`cover.jpg` Synced with v7 4-Berry Board & `NEXT` `24`)
- Visually inspect `games/001-alchemy-cannon-jam/cover.jpg` side-by-side with live v7 Lv 50 screenshot:
  - Confirm `1280×720`, JPEG, `80–180 KB`, NOT inside `dist/` or `dist-crazygames/`.
  - Confirm board blocks display v7 **`2×2` four-berry tiles**, **`12/16/24` ammo pills**, **`NEXT` `24`**, and v7 super-ammo critters (`24 / 48 / 36 / 16`) firing at the 1,200-voxel Mecha Dragon, matching `GAME_META.json`.

---

## 3. Full Suites A–F Spot & Regression Matrix (Zero Regression)

- **Suite A (Rule #11 1-Finger Loop)**: Desktop & Mobile real pointer 360° drag-rotate + real drag-to-gate + tap-to-slide BFS + auto-fire/merge/replenish, `0` extra combat buttons, first-click-to-first-reward `< 2.0s`.
- **Suite B (Rule #11 Flashing Spotlight Onboarding)**: Lv 1 Steps 1–3 on Desktop & Mobile — confirm dark spotlight mask, animated hand & path, **`3.20 Hz` game-clock AND wall-clock (~`3.0–3.4 Hz`)** pulse on BOTH viewports (confirming Desktop no longer drops to `2.70 Hz`!), `SKIP` persists across reload, `?` → `Replay Tutorial` works cleanly.
- **Suite C (Rule #11 1-Cell-4-Shots + 14-Voice Audio + Juice + Haptics)**:
  - Verify `block.ammo === block.cells.length * 4` & exact per-color conservation on live wins (incl. Lv 1, Lv 4 HARD, Lv 10/20/30/40/50 Bosses).
  - 2-second multi-cannon barrage AudioWorklet bus peak `< 0.85` (0 clipping), 10–14+ polyphonic voices, marimba/bell/chime 10-hit tier rotation, 4-beat `1-heavy / 3-light` haptics cadence, `super_merge` (`>= 32`) & `boss_win` waveforms, and `0` audio gain / `0` non-zero vibration on blur/hidden/mute/refocus/CDP-freeze.
  - 9-frame mid-barrage filmstrip inspection: 55 ms hit-flash white, 360-shard burst, damped 3D tremor, micro screen-shake (`<= 3.5 px`).
- **Suite D (Golden Flow & 20,000-Game Dual-Strategy Solver)**:
  - Blind fresh-save play Lv 1–5 + Lv 4 intentional Tray-Full failure (`CLEAR AMBER FIRST. COCOA IS BURIED!` single-line across 4 viewports, Retry `< 300 ms`, single Undo recovery stays `playing`).
  - Full `solve_levels.mjs` 50/50, 650/650 replays, 20,000 games `stuck = 0`, 4/4 tiers PASS.
- **Suite E (Dual Builds, Shared Save SDK, 4-Viewport Layout)**:
  - `check_bundle.py .` & `--platform crazygames` (`0 errors / 0 warnings`, both `< 900 KB`).
  - `test_persistence.mjs` on BOTH `dist/` and `dist-crazygames/` (`6/6` each) + legacy `juicy-critter-jam:*` migration + sandbox fallback.
  - 4 viewports (`390×844`, `375×667`, `412×915`, `1280×720`) `overlapCount = 0`, `390×844` board width `>= 85%`, stage height `>= 37%`, board height `>= 37%`, CH1–CH5 50-level selector.
- **Suite F (v4/v5/v6 Regressions)**:
  - BFS orthogonal shortest paths, hidden-spawn double-tap guard, Desktop vertical slot `+24` merge popup non-overlap, `180°` back-face `0` shots, `?` 4-card rules modal `0`-drift freeze (incl. `pulsePhase` & `shakePx`), off-viewport drag cancel, Lv 2 multi-step non-oscillating hint, `0` console/page/request errors across ALL complete sessions.

---

## 4. Deliverable

1. Write comprehensive audit report with Round 1 → Round 2 4-persona × 7-dimension score delta table, defect closure proofs (`P1-01`, `P2-01`, `P2-02`), telemetry tables, SHA-256 verification, and cleanup log to:
   `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round2_audit.md`
2. Commit **ONLY** `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round2_audit.md` on `game/001-alchemy-cannon-jam` with prefix `[qa]`.
3. Send final verdict to Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 --type status --subject '[v7 Playtest Round 2 Done] Final Certification Verdict' --body '...' --json`
