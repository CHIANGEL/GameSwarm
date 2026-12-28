# Worker FIX-R2 Spec: Surgical Resolution of Final 2 P1s (P1-12, P1-09), P2-03 & Final Polish for Round 3 PLAYTEST_CERTIFIED

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (*Juicy Critter Jam*)
- Round 2 Independent Audit (`games/001-alchemy-cannon-jam/qa_report/playtest_round2_audit.md`) verified **10/12 P1s and 2/2 P2s FIXED & VERIFIED** and raised the overall score from `7.14` → `8.44 / 10`.
- Only **2 P1s (`P1-12`, `P1-09`) + 1 P2 (`P2-03`)** plus 3 minor readability/polish tweaks stand between us and **`PLAYTEST_CERTIFIED (P0=0, P1=0, ALL 28 cells >= 8.5/10)`**!
- **STRICT FILE BOUNDARY**: Only edit files inside `games/001-alchemy-cannon-jam/`. NEVER touch core level layouts or solver win rates (`20/20 PASS`, `100.0% / 72.5% / 45.8% / 33.1%` MUST remain unchanged!).
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When built, verified, and committed, report to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker FIX-R2 Done] P1-12 + P1-09 + P2-03 Fixed & Verified' \
    --body '<summary of fixes, exact Chromium verification results, solver parity, and bundle size>' \
    --json
  ```

## Exact Surgical Fixes Required

### 1. FIX `P1-12`: Viewport Out-Of-Bounds Check MUST Precede `readyGateId` (BOTH `dragTo` & `pointerup`!)
- Read `src/main.ts` (`dragTo` and `pointerup`).
- Define helper `isOutsideViewport(x: number, y: number): boolean`:
  - Returns `true` whenever `x < 0 || y < 0 || x > rect.width || y > rect.height` (where `rect = canvas.getBoundingClientRect()`).
- In `dragTo(e)`:
  - If `isOutsideViewport(x, y)`: immediately set `drag.readyGateId = undefined`, snap preview back toward `(block.r, block.c)` (clear gate highlight so the player visually sees the drag will cancel if released outside the screen!), and return!
- In `pointerup(e)`:
  - Check `const outside = isOutsideViewport(x, y);` **FIRST** (before checking `drag.readyGateId` or `anchor`!).
  - If `moved && outside`: cancel cleanly (**0 moves consumed**, NO drain, NO slide, increment `dragMissteps++`)!
  - Only if `!outside`: check `drag.readyGateId` (drain) or moved `anchor` (slide)!
- **Verify in Chromium (BOTH Mobile `390×844` touch & Desktop `1280×720` mouse)**:
  - Lv 1 Strawberry 0 dragged straight up to `(164.5, -50)` & released → **0 moves, 17/17 voxels, 0 cannons**!
  - Lv 1 Blueberry 1 dragged straight down to `(256.0, 955)` & released → **0 moves, 17/17 voxels**!
  - Lv 5 Mango 1 dragged straight left to `(-70, 530.3)` & released → **0 moves, 34/34 voxels, ice untouched**!
  - Two-corner out-of-bounds, drag-back, `pointercancel`, and normal inside-viewport release on gate (`(164.5, 420)`) → normal gate release = **1 move**, all cancel/OOB cases = **0 moves**!

### 2. FIX `P1-09`: Honest Level 20 Completion & Clear Progress Tracking
- Read `src/render/canvasRenderer.ts` (`modalCard`, `drawLevels`, `controls`).
- Compute `clearedCount = this.records.size` (number of distinct levels `1..20` with a saved win record) and `totalStars` (sum of saved stars across `1..20`, max `60`).
- On `state.level === state.maxLevels && state.status === 'won'`:
  - If `clearedCount >= state.maxLevels` (ALL 20 distinct levels actually cleared!):
    - Heading: **`ALL 20 CLEAR!`**
    - Progress line: **`20/20 LEVELS · ${totalStars}/60 ★`**
    - Primary button: **`LEVEL SELECT`** (`ui:levels`)
    - Secondary button: **`PLAY AGAIN`** (`ui:next` → starts Lv 1)
  - Else (player jumped to Lv 20 via Level Select with unfinished levels remaining!):
    - Heading: **`LEVEL 20 CLEAR!`** (NEVER falsely claim `ALL 20 CLEAR!`!)
    - Progress line: **`${clearedCount}/20 LEVELS · ${totalStars}/60 ★`**
    - Primary button: **`LEVEL SELECT`** (`ui:levels` so player can finish remaining levels!)
    - Secondary button: **`PLAY AGAIN`** (`ui:retry` or `ui:next` — keep **`PLAY AGAIN`** going to Lv 1 as before so navigation stays consistent, OR `REPLAY`! Keeping primary `LEVEL SELECT` + secondary `PLAY AGAIN` preserves button layout while clearly showing honest `1/20 LEVELS` / `2/20 LEVELS` progress!).
- Also in the **Level Select modal header**, display a crisp compact progress summary: **`${clearedCount}/20 · ${totalStars}/60 ★`** so jumping between levels and chasing 60 stars feels genuinely rewarding!
- **Verify in Chromium**:
  - Fresh profile → Level Select → beat ONLY Lv 20 → modal says **`LEVEL 20 CLEAR!`** and **`1/20 LEVELS`** (NOT `ALL 20 CLEAR!`)!
  - Beat Lv 1 + Lv 20 → says **`LEVEL 20 CLEAR!`** and **`2/20 LEVELS`**!
  - All 20 distinct levels cleared → says **`ALL 20 CLEAR!`** and **`20/20 LEVELS`**!

### 3. FIX `P2-03`: Do NOT Unexpectedly Slide a Drainable Block When All 4 Slots Are Busy Firing
- Read `src/core/simulation.ts` (`resolveMove`) & `src/main.ts`.
- In `src/core/simulation.ts` (`resolveMove`, `kind === 'tap_block'` branch):
  - When `!free` (all 4 slots occupied) AND `drainPath(s, block)` exists AND at least one cannon on the rail is actively `'charging'` or `'firing'` (meaning a slot is about to open up!):
    - Do **NOT** fall through to `smartSlide(s, block)`! Return `null` so tapping a ready-to-drain block during a 4-cannon volley does NOT accidentally shove it sideways and waste a move / break 3-star efficiency!
  - Explicit manual dragging (`kind === 'slide'`) still works freely at any time!
- In `src/main.ts` & `src/render/canvasRenderer.ts`:
  - When `tap_block:<id>` is rejected specifically because all 4 slots are temporarily busy firing (`!state.cannons.includes(null) && state.cannons.some(c => c && c.state !== 'waiting') && sim.findDrainPath(block.id)`), display a quick friendly non-intrusive micro-feedback: soft pulse on the busy rail + floating **`WAIT SLOT!`** popup near the rail + gentle `warn` haptic (0 moves consumed!).
- **Verify in Chromium**: Reproduce Lv 18 `4570ba` then tap block `9` while all 4 slots are actively firing → block `9` stays at `(5,2)`, **moves stay 6** (no unwanted sideways slide!), `WAIT SLOT!` cue appears; wait ~850ms for a slot to free and tap `9` again → drains cleanly on move 7!

### 4. Final High-Polish Tweaks (Push ALL 28 Cells Comfortably ≥ 8.8 / 10!)
- **P3 Visual Polish (`src/render/canvasRenderer.ts`)**:
  - On Chapter 4 (Rubber Duck) and Chapter 5 (Toy Dino), softly tuck the voxel cluster deeper into the toy's chest/belly with subtle overlapping foreground fluff/bubble tufts (Duck) and cute curved tummy highlight/paws (Dino) so the voxels feel organically sculpted into the toy rather than pasted on top!
- **P4 Dense-Board Readability (`src/render/canvasRenderer.ts` & `src/render/primitives.ts`)**:
  - Increase Key badge radius by ~18%, Padlock badge radius by ~15%, and Axis-Lock directional chevron thickness/size by ~18% (with crisp warm-cocoa outline) so dense 6×6 boards (Lv 13–20) read effortlessly on 390×844 mobile!
- **P4 Rapid-Slide Audio Coalescing (`src/audio/synth.ts`)**:
  - Add a tiny `55ms` minimum spacing guard on `playSlide()` so 20 rapid-fire clicks in 240ms sound clean instead of queueing 20 overlapping slide swooshes (without affecting normal gameplay slides!).

## Mandatory Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npm run build` — 0 errors, `dist/` `< 200 KB`.
2. `python3 ../../qa/check_bundle.py .` — `PASSED (0 errors, 0 warning(s))`.
3. `node scripts/solve_levels.mjs` — `20/20 PASS`, `100.0% / 72.5% / 45.8% / 33.1%`.
4. `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — BOTH desktop & mobile PASS.
5. `node scripts/test_core.mjs && node scripts/regress_round1.mjs && node scripts/perf_round1.mjs` (update `regress_round1.mjs` if needed to also assert P1-12 3-edge OOB = 0 moves, P1-09 partial Lv20 = `LEVEL 20 CLEAR!`, and P2-03 4-slot firing tap = 0 slide!) — verify Lv 18 p95 still `<= 33.4ms`!
6. Commit cleanly inside `games/001-alchemy-cannon-jam/` and report back via `orca orchestration send`.
