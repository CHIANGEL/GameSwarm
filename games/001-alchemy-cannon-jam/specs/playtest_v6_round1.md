# Independent Playtest Audit Brief — v6 Round 1 (`001-alchemy-cannon-jam` · Juicy Critter Jam · 50 Levels + Golden Sawtooth Flow + Shared Save SDK)

> **Role**: Independent Blind Playtest & Certification Officer (QA / Player Advocate — NOT a developer).
> **Target Build**: Current built `games/001-alchemy-cannon-jam/dist/` and `dist-crazygames/` on branch `game/001-alchemy-cannon-jam` (v6 Studio-Wide Upgrade: `ee78839` Core 50L + `293e62f` Visuals/Audio 6th Color Cocoa Bear & 720-Voxel Stage + `d48bfb4` UI & Shared Save SDK).
> **Mandatory References**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> 2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> 3. `docs/SAVE_SYSTEM_GUIDE.md`
> 4. `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round2_audit.md` (v5 baseline: `8.77/10`, `28/28 >= 8.5`, `P0=0/P1=0/P2=0`)

---

## 1. Non-Negotiable Audit Rules (Strict Independence, Zero Tampering & Zero Leaked Processes)

1. **READ-ONLY on Game Source, Meta & Builds**:
   - You MUST **NOT** edit any file in `src/`, `index.html`, `package.json`, `vite.config.ts`, `tsconfig.json`, `scripts/`, `GAME_META.json`, `cover.jpg`, `dist/`, or `dist-crazygames/`.
   - Record SHA-256 hashes of `dist/index.html`, `dist/assets/*.js`, `dist-crazygames/index.html`, and `dist-crazygames/assets/*.js` at the start and end of your audit to prove zero tampering.
2. **Real Live Browser Interaction Only**:
   - Load toolchain via `source ../../scripts/env.sh` (from `games/001-alchemy-cannon-jam/`).
   - Serve `games/001-alchemy-cannon-jam/dist/` over a local HTTP server and open it in real **Playwright Chromium 1.49.1** (loaded via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`) with WebGL SwiftShader flags:
     `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
   - **CLEANUP IRON RULE**: You MUST cleanly close every Playwright browser AND terminate your local HTTP server(s) before finishing — ZERO background node/python/chromium processes may remain running after your turn!
3. **Storage & Git Hygiene**:
   - Save ALL raw screenshots (`.png`), test scripts, and raw telemetry `.json` ONLY inside the gitignored directory:
     `games/001-alchemy-cannon-jam/test-results/v6_round1/`
   - Write your formal certification report to:
     `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round1_audit.md`
   - Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round1_audit.md` (NEVER commit transient PNGs or `test-results/`).
4. **Honest & Strict Verdict**:
   - Visually inspect your captured screenshots yourself (including `cover.jpg`!).
   - Certify **`PLAYTEST_CERTIFIED`** ONLY if:
     - `P0 = 0`, `P1 = 0`
     - ALL 4 Personas × 7 Dimensions = **28 / 28 cells `>= 8.5 / 10`**
     - All v6 mandatory suites (Sections A–E below) PASS cleanly with zero browser/console/page/request errors.

---

## 2. Mandatory v6 Blind Playtest Matrix (Sections A–E) + 4-Persona Playthrough

Play genuinely as all 4 Personas defined in `INTERNAL_PLAYTEST_PROTOCOL.md`:
- **P1: Casual Newcomer (`1280×720` Desktop Mouse)** — Fresh save, plays blind from Lv 1–5 (experiencing Lv 1–2 smooth 3-second onboarding + **Lv 3–4 Aha! brain-teaser jump** + **Lv 5 relief breather**!), opens `?` rules modal, tests `failTip` + `<300ms` retry on a real Lv 4 jam, navigates 5-chapter level select.
- **P2: One-Handed Mobile Commuter (`390×844` Touch + `375×667` & `412×915` layout checks)** — Thumb taps & drags on 6-color `7×7` boards, 5-chapter selector `CH1 → CH5`, `HARD`/`BOSS`/`BONUS` readability, 6 exposed color chips (`3+3`), `NEXT` bar, Lv 1–6 + Lv 10 Boss + Lv 20 Boss touch play.
- **P3: Audiovisual Veteran (`1280×720` + Lv 10 Castle Cake, Lv 20 Pirate Ship, Lv 30 Ferris Wheel, Lv 40 Star Station, Lv 44/49 HARD, Lv 50 606-Voxel Mecha Dragon)** — High-density dark-chocolate-outlined 3D voxel craftsmanship across 4 angles, onion-peel inner color reveals, 6th color Cocoa Bear critter & truffle icon, Boss win fanfare, audio/haptics cadence, and SwiftShader smoothness at 606 voxels!
- **P4: Chaos / Edge-Case & Persistence Tester (`390×844` + `1280×720`)** — Shared Save SDK (`window.__GAME_DEBUG__.save`, reload recovery, legacy migration, reset, `dist` & `dist-crazygames` 6/6 `test_persistence.mjs`), P1-01 hidden-waiting-spawn double-tap guard, rapid same-slot merge `+k`, `?` modal freeze mid-volley/slide/spawn, 4-edge OOB drag cancel, 180° back-face zero penetration, blur/hidden 100% mute & 0 non-zero vibrate.

### Mandatory Evidence Suites

#### A. Golden Sawtooth Flow Curve & "Aha! Brain-Teaser Without Frustration" (Lv 3–5, HARD & Lv 30–50 Bosses)
1. **Lv 1–2 Warmup vs. Lv 3–5 Early Hook**:
   - Play Lv 1–2 blind: verify 3-second onboarding smoothness and 100% approachable wins.
   - Play **Lv 3 & Lv 4 (`HARD`)**: verify **5 colors (including Cocoa) into 4 slots + onion-peel buried inner colors** creates genuine 3–5 second thinking (careless buried-color clicks genuinely trigger `TRAY FULL` defeat with accurate 1-line `failTip`, while thinking about exposed outer-shell colors + rotating wins crisply with strong Aha! satisfaction!).
   - Play **Lv 5 (`BONUS` / Relief)**: verify noticeable celebratory breather rhythm after Lv 4 `HARD`.
2. **HARD & High-Tier Boss Playthrough (Lv 10, 20, 30, 40, 44/49 HARD, 50 Boss)**:
   - Play and win at least Lv 4 (`HARD`), Lv 10 (`BOSS` Castle Cake), Lv 20 (`BOSS` Pirate Ship), Lv 30 (`BOSS` Ferris Wheel), Lv 40 (`BOSS` Star Station), Lv 49 (`HARD`), and **Lv 50 (`BOSS` 606-voxel Mecha Dragon)** in real browser clicks/drags, verifying strict 1:1 cell-to-ammo (`exact1to1Verified === true`), full wave depletion (`queueRemainingBlocks -> 0`), and `BOSS` win chord audio!
3. **Failure `< 300ms` Instant Retry + Contextual `failTip`**:
   - Trigger genuine `TRAY FULL` defeats on Lv 4 (`HARD`) and a 6-color high-tier level (e.g. Lv 20 / Lv 49):
     - Visually inspect the `TRAY FULL` overlay on both `1280×720` and `390×844` (and `375×667`) confirming `failTip` is accurate, helpful, legible, and unclipped!
     - Measure `Retry` latency (`< 300 ms` target!).
4. **Dual-Strategy Solver Read-Only Verification**:
   - Re-verify `node scripts/test_core.mjs` PASS and `SOLVER_REPORT_DIR=test-results/v6_round1 node scripts/solve_levels.mjs` proves **50/50 PASS**, 650 replays, **20,000 dual-strategy games `stuck = 0`**, and ALL 4 Naive vs. Smart win-rate tiers pass:
     - Lv 1–2: Naive `≥ 70%` | Smart `100%`
     - Lv 3–10: Naive `25%–55%` | Smart `85%–100%`
     - Lv 11–30: Naive `10%–35%` | Smart `75%–95%`
     - Lv 31–50: Naive `< 20%` | Smart `65%–90%`

#### B. High-Density Multi-Layer 3D Sculptures (`84 → 606` Voxels), 6th Color Cocoa Bear & 600+ Voxel Smoothness
1. **4-Angle WebGL Visual Inspection**:
   - Capture & visually inspect `0° / 90° / 180° / 270°` screenshots of Lv 1 (`cupcake`), Lv 3 (`sundae` outlined!), Lv 10 (`castlecake`), Lv 20 (`pirateship`), Lv 30 (`ferriswheel`), Lv 40 (`starstation`), and **Lv 50 (`mechadragon`, 606 voxels)**:
     - Verify rich dark-chocolate outline definition, 360° distinct silhouettes, onion-peel inner hidden color reveals when outer layers shatter, `webglActive === true`, `gl.getError() === 0`, ZERO black frames, ZERO edge clipping, and clean clearance from `ui:autorotate` pause button!
2. **6th Color Cocoa Bear & Multi-Gate Clarity**:
   - Visually inspect Cocoa Bear cannon, cocoa truffle fruit icon, cocoa bubbles/debris, and dual-gate left/right edges on 6-color levels (`Lv 11–50`).
3. **Lv 50 (606 Voxels) Performance Check**:
   - Measure SwiftShader FPS & frame p50/p95 on Lv 50 (`606` voxels) during active 3D rotation + volley on both `1280×720` and `390×844` — verify smooth playability and `0` WebGL context loss!

#### C. 5-Chapter 50-Level Selector, `HARD`/`BOSS`/`BONUS` Badges & 4-Viewport Layout (`overlapCount === 0`)
1. **5-Chapter Level Selector**:
   - Open level select on both `1280×720` and `390×844` (and `375×667`), click through `CH1 → CH2 → CH3 → CH4 → CH5`, verify `10` levels per chapter (`1..50`), per-chapter stars `Y/30 ★`, total stars `X/150 ★`, compact `HARD`/`BOSS`/`BONUS` badges, and jumping into Lv 50 from `CH5` works cleanly!
2. **4-Viewport Quantitative Layout Proof (`overlapCount === 0`)**:
   - Verify `getLayoutMetrics()` on `390×844`, `375×667`, `412×915`, `1280×720` across Lv 1, Lv 4 (`HARD`), Lv 10 (`BOSS`), Lv 20 (`BOSS`), Lv 50 (`BOSS` with 6 exposed chips!):
     - `390×844`: `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0`!
     - All 4 viewports: `overlapCount === 0`!

#### D. Shared Cross-Platform Save SDK, Dual Builds (`dist/` & `dist-crazygames/`), Cover Art & Portal Meta
1. **Dual-Build & Persistence Verification**:
   - Run `python3 ../../qa/check_bundle.py .` → **PASSED (0 errors, 0 warnings)**, `dist/` `< 900 KB`!
   - Run `python3 ../../qa/check_bundle.py . --platform crazygames` → **PASSED (0 errors, 0 warnings)**, `dist-crazygames/` `< 900 KB`!
   - Run `node ../../qa/test_persistence.mjs --dir dist` → **PASS 6/6**!
   - Run `node ../../qa/test_persistence.mjs --dir dist-crazygames` → **PASS 6/6**!
   - Independently verify `legacyMigrate` (seeding old `juicy-critter-jam:completed` + `tutorial_v5_done` keys in `localStorage` and opening `dist/` migrates cleanly into `gameswarm:001-alchemy-cannon-jam:save`!).
2. **Portal Cover Art & `GAME_META.json` Check**:
   - Visually inspect `games/001-alchemy-cannon-jam/cover.jpg` (verify 16:9 ratio, crisp vibrant high-CTR composition, bold readable `JUICY CRITTER JAM` title, size `80–180 KB`, NOT inside `dist/`) and verify `GAME_META.json` fields (`cover`, `cn_title`, `genre`, `tagline`, `levels: 50`).

#### E. Full v4/v5 Zero-Regression Suite
1. **BFS Path Slide** (`150–290 ms` + `85 ms` suction, glowing dashed trail, rapid distinct-block taps).
2. **v5-FIX-R1 `P1-01` Hidden-Waiting-Spawn Double-Tap Guard** (`0` accidental hidden-block drains on both viewports, visible tap succeeds).
3. **Rapid Same-Slot Merge Coalescing** (`+6` single popup, no overlap) + **Continuous Wave `Undo` Rollback** (spawned blocks returned to `spawnQueue`, `autoRotate/angle/resumeIn` preserved).
4. **Updated Lv 1–2 Onboarding, Dynamic 3.0s Mechanic Toasts & `?` 4-Card Rules Modal** (strict `0`-drift freeze mid-volley + mid-slide + mid-spawn, `Got It!` / backdrop / `Escape` / `Replay Tutorial`).
5. **180° Back-Face Zero Penetration**, **4-Edge OOB Drag Cancel (`0` moves)**, **Audio (`gain <= 0.85`, 3-stage cycle, Boss win chord)**, **Haptics (`~25%` 1-heavy-3-light high-combo cadence)**, **100% Blur/Hidden Mute & `0` Non-Zero Vibrate**, and **`0` Console/Page/Request Errors** across ALL browser sessions!

---

## 3. Completion & Reporting

1. Cleanly close ALL Playwright browsers and terminate ALL local HTTP servers; confirm `ps` shows ZERO lingering processes from your audit.
2. Write the complete certification report to `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round1_audit.md` including:
   - Verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`)
   - v5 Round 2 → v6 Round 1 4 Personas × 7 Dimensions Scoring Matrix (28 cells)
   - Quantitative evidence tables for Suites A–E + SHA-256 before & after for `dist/` and `dist-crazygames/` + session error table (`0/0/0`)
   - Defect list (`P0 / P1 / P2`) with exact repro steps & evidence paths under `test-results/v6_round1/`.
3. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v6_round1_audit.md` (`[qa][001] v6 Round 1 independent 4-persona certification audit`). Verify `git status` shows ZERO modified source/dist files and ZERO tracked PNGs.
4. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
     --type status \
     --subject '[v6 Playtest Round 1 Done] Verdict + Telemetry Summary' \
     --body '<verdict, 28-cell matrix, P0/P1/P2 list, dual-strategy + save-sdk + cover metrics, commit hash>' \
     --json
   ```
