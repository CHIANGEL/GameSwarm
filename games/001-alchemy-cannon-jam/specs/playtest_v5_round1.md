# Independent Playtest Audit Brief — v5 Round 1 (`001-alchemy-cannon-jam` · Juicy Critter Jam)

> **Role**: Independent Playtest & Certification Officer (QA / Player Advocate — NOT a developer).
> **Target Build**: Current built `games/001-alchemy-cannon-jam/dist/` on branch `game/001-alchemy-cannon-jam` (v5 Core Overhaul: `270c7c6` Core + `7f9ec3d` Visuals/Audio + `453ab87` UI Integration).
> **Mandatory References**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> 2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v5_1to1_waves_challenge.md`
> 3. `games/001-alchemy-cannon-jam/qa_report/playtest_v4_round1_audit.md` (v4 baseline: 8.80/10, 28/28 >= 8.5)

---

## 1. Non-Negotiable Audit Rules (Strict Independence & Zero Tampering)

1. **READ-ONLY on Game Source & Build**:
   - You MUST **NOT** edit any file in `src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`, or `dist/`.
   - Record SHA-256 hashes of `dist/index.html` and `dist/assets/*.js` at the start and end of your audit to prove zero tampering.
2. **Real Live Browser Interaction Only**:
   - Load toolchain via `source ../../scripts/env.sh` (from `games/001-alchemy-cannon-jam/`).
   - Serve `games/001-alchemy-cannon-jam/dist/` over a local HTTP server and open it in real **Playwright Chromium 1.49.1** (loaded via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`) with WebGL SwiftShader flags:
     `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
   - Perform genuine mouse clicks, touch taps, pointer/touch drags, 3D turntable drags, keyboard `Escape`, visibility/blur transitions, and disabled-storage tests.
   - Use `window.__GAME_DEBUG__` ONLY to query telemetry, wave queue state, layout metrics, hitboxes/coords, tutorial/rules state, audio/haptics logs, and level navigation where needed — NEVER to fabricate player actions or skip actual input verification.
3. **Storage & Git Hygiene**:
   - Save ALL raw screenshots (`.png`), Playwright scripts, and raw telemetry `.json` ONLY inside the gitignored directory:
     `games/001-alchemy-cannon-jam/test-results/v5_round1/`
   - Write your formal audit report to:
     `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round1_audit.md`
   - Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round1_audit.md` (NEVER commit transient PNGs or `test-results/`).
4. **Honest & Strict Verdict**:
   - Visually inspect your captured screenshots yourself (do NOT rely on numbers alone!).
   - Certify **`PLAYTEST_CERTIFIED`** ONLY if:
     - `P0 = 0`, `P1 = 0`
     - ALL 4 Personas × 7 Dimensions = **28 / 28 cells `>= 8.5 / 10`**
     - All v5 mandatory test suites (Sections A–D below) PASS cleanly.
   - If ANY `P0`, `P1`, or `< 8.5` score occurs, issue **`REJECTED_NEEDS_FIX`** with exact repro steps, screenshots, and fix guidance.

---

## 2. Mandatory v5 Test Matrix (A–D) + 4-Persona Live Playthrough

Play genuinely as all 4 Personas defined in `INTERNAL_PLAYTEST_PROTOCOL.md`:
- **P1: Casual Newcomer (`1280×720` Desktop Mouse)** — Fresh save (cleared `localStorage`), plays blind from Lv 1 through the v5 3-step onboarding (`1 CELL = 1 SHOT`, continuous waves & front-face `±52°`, 360° spin), opens `?` rules modal, plays Lv 1–4.
- **P2: One-Handed Mobile Commuter (`390×844` Touch + `375×667` & `412×915` layout checks)** — Thumb taps & drags on dense `6×6` and `7×7` boards, `NEXT` queue readability, continuous wave flow, 3D turntable thumb-spin, Lv 1–6 playthrough, `?` modal readability.
- **P3: Audiovisual Veteran (`1280×720` + Lv 1, 5, 8, 11, 13, 17, 18, 20)** — Multi-color 3D sculpture craftsmanship across themes (`cupcake`, `corgi`, `cake`, `owl`, `fox`, `dino`, `rocket`, `luckycat`), 5th color Grape Fox critter & purple juice/shards, rapid chained BFS path slides, same-color ammo merge surge, spawn pop-in juice, audio & haptics feel.
- **P4: Chaos / Edge-Case Tester (`390×844` + `1280×720`)** — Same-color merge when all 4 slots are occupied vs 5th color `WAIT SLOT!` / real 4-slot tray jam loss on Lv 11–20, mid-slide & post-spawn `Undo` (verifying spawned blocks return cleanly to `spawnQueue`!), opening `?` modal mid-volley + mid-slide + mid-spawn, rapid consecutive taps, 4-edge OOB drag cancel, disabled `localStorage`, blur/hidden mute + 0 non-zero haptics, `Retry` latency `< 500ms`.

### Mandatory Evidence Suites

#### A. Strict 1:1 Cell-to-Ammo Intuition & Same-Color Cannon Merging
1. **Zero Abstract Big Numbers (Visual + Core Proof)**:
   - Across sampled levels (Lv 1, 5, 8, 11, 15, 20), assert EVERY board block and queued block satisfies `block.ammo === block.cells.length`, AND `getWaveQueueState().exact1to1Verified === true` throughout play!
   - Visually inspect screenshots of Lv 1 (`6×6`), Lv 8 (`6×6`), Lv 11 (`7×7`), Lv 18/20 (`7×7`) to confirm NO misleading big numbers appear on blocks — every cell shows its plump fruit icon matching its true shot count!
2. **Exact 1:1 Shot & Voxel Conservation**:
   - Slide out a `k`-cell block (e.g., 3-cell or 4-cell) and assert cannon ammo increases by **exactly `+k`** and each shot destroys **exactly `1`** matching 3D voxel.
3. **Same-Color Cannon Slot Merging (Even at 4/4 Occupied Slots!)**:
   - On a 5-color level (e.g. Lv 11 or Lv 18) or multi-slot board, fill all 4 cannon slots with 4 colors, then tap/drag another block whose color ALREADY occupies one of the 4 slots:
     - Assert the move SUCCEEDS, merges `+= block.cells.length` into the existing matching slot (preserving its `slotIndex`), triggers merge VFX/audio (`cannon_merge`) & haptic (`merge`), and does NOT falsely trigger `WAIT SLOT!`.
   - Then tap a block of the **5th color** (NOT in the 4 occupied slots): assert it is blocked with `WAIT SLOT!` (`0` moves consumed) until a slot frees up!
   - Also trigger a genuine 4-slot jam defeat on a 5-color level (e.g. 4 occupied colors with 0 exposed voxels while only the 5th color is exposed) and verify clean `Retry` recovery `< 500ms`.

#### B. Continuous Replenishment Waves (`spawnQueue`), `NEXT` Strip & Exact Undo Rollback
1. **Continuous Multi-Wave Flow**:
   - Play Lv 1 (3 waves, 72 voxels) and at least one dense `7×7` 5-color level (e.g. Lv 11 or Lv 18/20) to full `status === 'won'` victory in real browser clicks/drags!
   - Track `getWaveQueueState()` across every move: verify `totalSpawnedCount` climbs steadily to match the full `spawnQueue` (`queueRemainingBlocks -> 0`, `queueRemainingCells -> 0`, `remainingVoxels -> 0`, `onBoardBlocks -> 0`), zero overlap/clipping during block drop-in, zero deadlock, and `block_spawn` audio + `spawn` haptic events fire smoothly.
2. **`NEXT` Queue Preview Strip Accuracy & Readability**:
   - Capture and visually inspect screenshots of the `NEXT` preview strip on `390×844`, `375×667`, `412×915`, and `1280×720`: verify the miniature polyomino shapes & colors match `getWaveQueueState().nextPreview`, remaining `+N` badge updates accurately after spawns, and it never clips or collides with the 3D turntable, cannon dock, or board frame.
3. **Exact `Undo` Rollback Into `spawnQueue`**:
   - Trigger a drain that spawns 1+ new blocks from `spawnQueue` (recording `queueRemainingBlocks`, `nextPreview`, `blocks`, and `totalSpawnedCount` before and after).
   - Click `Undo` (both mid-slide/mid-spawn AND post-spawn) on BOTH desktop and mobile:
     - Assert newly spawned blocks vanish cleanly from the board and return to `spawnQueue` in exact original order (`queueRemainingBlocks` & `totalSpawnedCount` restored!), zero ghost blocks/trails, AND `autoRotate`, `turntableAngle`, AND `autoRotateResumeIn` are preserved (verify v4 P2-04 fix too!).

#### C. Richer 3–5 Color 3D Sculptures & Harder `6×6` → `7×7` Interlocking Klotski
1. **3→5 Color Richness & 4-Angle Visual Inspection**:
   - Verify Lv 1 starts immediately with **3 colors** (`72` voxels, `cupcake`), Lv 3 has **4 colors**, and Lv 11–20 have **5 colors** including **Grape Purple (`purple`)** with the **Grape Fox** critter cannon & grape cluster fruit icons!
   - Capture & visually inspect 4-angle (`0° / 90° / 180° / 270°`) WebGL screenshots of at least 5 diverse v5 themes: e.g. Lv 1 (`cupcake`), Lv 2 (`corgi`), Lv 8 (`cake`), Lv 11 (`owl` or Lv 13 `fox`), Lv 18 (`rocket`) and Lv 20 (`luckycat` — specifically checking 90°/270° raised paw separation for v4 P2-01!). Confirm zero black frames, zero clipping, `webglActive === true`, `gl.getError() === 0`.
2. **`6×6` → `7×7` High-Density Interlocking Klotski Feel**:
   - Verify Lv 1–8 are `6×6` and Lv 9–20 are `7×7`, initial occupancy `68%–82%`, with right-side dual gates rendering cleanly on 5-color levels without pipe/badge overlap.
   - Verify genuine Klotski strategy (blocked inner pieces require clearing/sliding outer pieces first).

#### D. Full v4 & Platform Zero-Regression Suite
1. **BFS Path Slide Animation (No Teleportation)**:
   - Verify multi-turn Tap-to-Slide on `6×6` and `7×7` polyominoes (`L4/T4/S4/2×3`, etc.) via `getSlideAnimTelemetry()` (`waypointCount >= 2`, `150 <= durationMs <= 290`, `suctionSec ≈ 0.085s`, `frameSampleCount >= 4`) + mid-slide cornering screenshots + rapid consecutive taps `< 100ms` apart with zero dropped inputs!
2. **4-Viewport Quantitative Layout Proof (`overlapCount === 0`)**:
   - Measure `getLayoutMetrics()` on `390×844`, `375×667`, `412×915`, `1280×720` (both `6×6` Lv 1 and `7×7` Lv 11/18):
     - Assert on `390×844`: `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0`.
     - Assert `overlapCount === 0` across ALL 4 viewports (including `nextRect`!).
3. **v5 3-Step Interactive Onboarding & 3.0s First-Seen Mechanic Toasts**:
   - Fresh save on `1280×720` & `390×844`: walk through Step 1 (`1 CELL = 1 SHOT`) → Step 2 (waves & `±52°` front fire) → Step 3 (drag 3D toy) → persists on reload; verify `Skip` works cleanly; verify Lv 5 (Ice — accurate non-`NEARBY` wording), Lv 8 (real Key+Lock), and Lv 11 (bidirectional Rail + Grape Fox) toasts dismiss cleanly at `~3.0s` (fixing v4 P2-05/P2-06/P2-07) or on first move.
4. **Permanent HUD `?` Button & v5 4-Card Illustrated `HOW TO PLAY` Modal**:
   - Click real HUD `?` button (`>= 44px`) on `1280×720`, `390×844`, and `375×667`: visually inspect all 4 v5 illustrated cards (`1 CELL = 1 SHOT`, `FRONT BLAST`, `CONTINUOUS WAVES`, `SPIN 360° & SPECIALS`) — zero clipping/overlap!
   - Open `?` WHILE cannon is firing + turntable rotating + block sliding/spawning, hold `>= 1.5s`: assert `0` voxel/angle/timer/shot drift; resume via `Got It!` / backdrop / `Escape`; test `REPLAY TUTORIAL` from Lv 5 jumps cleanly to Lv 1 Step 1.
5. **3D Front-Face Firing, Audio/Haptics, Storage & Reliability**:
   - 180° back-face hold `>= 1.5s` = `0` shots (`0` back penetration); rotate to `0°` = immediate front-face firing.
   - 4-edge OOB drag cancel = `0` moves.
   - Audio: `gain <= 0.85`, 3-stage timbre cycle (`marimba/bell/chime`), `block_spawn` & `cannon_merge` logged & throttled, `100%` muted on blur/hidden.
   - Haptics: `1/4` high-combo double-pulse cadence, `spawn` & `merge` logged, `0` non-zero `navigator.vibrate` calls while blurred/hidden.
   - Disabled `localStorage` completes Lv 1 cleanly without crash.
   - `consoleErrors === 0`, `pageErrors === 0`, `failedRequests === 0` across ALL sessions; SwiftShader FPS & WebGL stability on Lv 18/20 verified; `dist/` SHA-256 identical before & after; `check_bundle.py` PASSED, `test_core.mjs` PASS, `solve_levels.mjs` 20/20 PASS & 10,000 games `stuck = 0`.

---

## 3. Completion & Reporting

1. Write the complete report to `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round1_audit.md` including:
   - Verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`)
   - 4 Personas × 7 Dimensions Scoring Matrix (comparing v4 Round 1 → v5 Round 1)
   - Quantitative tables for Sections A–D (1:1 & merge telemetry, wave spawning & Undo rollback proof, 4-viewport layout metrics, 20-theme/5-color 3D review, BFS path slide, onboarding/rules pause proof, audio/haptics/regression stats, dist SHA-256 before & after)
   - Complete defect list (`P0 / P1 / P2`) with exact repro steps & evidence paths under `test-results/v5_round1/`.
2. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v5_round1_audit.md` on the current branch (`[qa][001] v5 Round 1 independent 4-persona playtest audit`). Verify `git status` shows ZERO modified source/dist files and ZERO tracked PNGs.
3. Report your verdict and full summary back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
     --type status \
     --subject '[v5 Playtest Round 1 Done] Verdict + Telemetry Summary' \
     --body '<concise verdict, 28-cell matrix, P0/P1/P2 list, key metrics, commit hash>' \
     --json
   ```
