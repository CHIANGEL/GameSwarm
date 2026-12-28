# Round 2 Surgical Fix Spec: Resolve All Round 1 Independent Playtest Findings (PH-01..PH-05)

## Context & Goal
Independent Round 1 Playtest (`games/006-pinwheel-harvest/qa_report/INTERNAL_PLAYTEST_REPORT.md`) scored **20/28 >= 8.5 (avg 8.54, min 8.0)**, with **0 P0**, **1 P1 (`PH-01`)**, and **4 P2 (`PH-02`..`PH-05`)**.
Every single core rule, anti-exploit, solver, touch drag, audio peak, and background mute check ALREADY PASSED 100%.
Your job is to cleanly fix **ALL 5 findings (`PH-01`..`PH-05`)** inside `games/006-pinwheel-harvest/` without introducing ANY regressions, rebuild `dist/`, and verify `npm run typecheck`, `node scripts/solve_levels.mjs`, `python3 ../../qa/check_bundle.py .`, and `node ../../qa/run_playtest.mjs --dir dist --out qa_report --steps 8` all pass with 0 errors!

Read `games/006-pinwheel-harvest/qa_report/INTERNAL_PLAYTEST_REPORT.md` FIRST so you have exact context on every single finding.

---

## Fix 1: `PH-01` (P1 — CRITICAL) — Lv 1 Onboarding Flow, Unified Preview Format & Clear Star/Order Teaching
1. **Preserve Exact Mathematical Invariants**:
   - DO NOT change Lv 1 board layout, `A→B = 19`, `B→A = 11`, `minScore = 12`, `maxScore = 24`, or `starThresholds = [0, 18, 22]` (every level keeps `star3 >= Math.ceil(maxScore * 0.90)`!).
2. **Fix Lv 1 Guided Sequence (`tutorialFocus` / `preview.kind = 'guide'`) so Following the Guide Earns 3★ (`24 / 22`)**:
   - Inspect `src/core/simulation.ts` and `src/render/canvasRenderer.ts` for how `tutorialFocus` and `preview.kind = 'guide'` work on Level 1 (`!isDaily && level === 1`).
   - Update Level 1 guided steps to follow `optimalOrder` (`[(0,1), (3,2), (1,3), (2,0)]`):
     - Move 1 (0 pigs placed): guide points to **`(0,1)`** (`A`, single-cell Wheat tile) → preview shows **`+8`** (harvest `0 → 8`).
     - Move 2 (1 valid pig at `(0,1)`): guide points to **`(3,2)`** (`D`, building up normal wheat BEFORE spinning the pinwheel!) → preview shows **`+4`** (harvest `8 → 12`). (Also allow a gentle subtle shimmer on pinwheel `(1,3)`, without telling the player to click it prematurely!)
     - Move 3 (2 valid pigs at `(0,1)` and `(3,2)`): guide points to **`(1,3)`** (`B`, Pinwheel `×2`!) → preview shows **`×2 → 24`** (instant **3★ MAX HARVEST** with crowned pig + `×2!` explosion!).
     - Move 4 (3 valid pigs, only `(2,0)` open): guide optional or clears cleanly (`(2,0)` finishes at **`24 / 22 ★★★`**!).
     - If the player deviates from the guide (e.g., clicks `(1,3)` first or second), stop forcing the old guide gracefully (`tutorialFocus = null`) so players who explore `A→B = 19` or `B→A = 11` are never nagged.
3. **Unify Pinwheel Preview Label Format (Zero Ambiguity!)**:
   - In `src/render/canvasRenderer.ts`, make BOTH guide previews AND hover/press-hold previews use ONE consistent, unmistakable format:
     - Normal cell: `+8` (with wheat icon)
     - Pinwheel `×2` cell: **`×2 → <postHarvest>`** (e.g. `×2 → 19` when pre=8 and gain=3; `×2 → 24` when pre=12 and gain=0; `×2 → 8` when pre=0 and gain=8!). Never mix `×2 → 19` and `×2 → +11`!
4. **Clarify 3★ Goal vs Level Clear on HUD**:
   - In the top Harvest progress bar (`canvasRenderer.ts`), show a crisp small star badge beside the target number (e.g. `19 / 22★` or a tiny drawn golden star right after `22`, and ensure `star1` on the bar clearly sits near the left fill threshold while `star2` and `star3` are cleanly spaced without crowding!).
   - Keep `0/4` piglet pill clear so new players immediately grasp: placing `4/4` pigs clears the field (1★ guaranteed), while reaching `22` earns 3★!
5. **Fix Non-3★ Victory Card Order Tip (Truthful & Reproducible!)**:
   - Previously the non-3★ victory card showed `🐷 → 🌀×2 = 24`, which looked like "1 pig then pinwheel" (only gives `20`, NOT `24`!).
   - Compute dynamically from `state.optimalOrder` how many normal pigs come BEFORE the first pinwheel (e.g. on Lv 1, `optimalOrder` is `[normal, normal, pinwheel, normal]` → **2 normal pigs before the pinwheel!**).
   - Render the non-3★ victory card order tip truthfully as:
     - For `preCount === 2`: `🐷 + 🐷 → 🌀×2 = 24` (using crisp mini drawn piglet + `+` + piglet + `→` + pinwheel `×2` + `= 24` + wheat ear!)
     - For `preCount >= 3` (e.g., Lv 6+): `🐷×N → 🌀×2 = <maxScore>` (or `🐷×N → 🌀×2 → 🌀×2 = <maxScore>` if 2+ pinwheels)!
   - Verify on Lv 1: following `🐷 + 🐷 → 🌀×2` (`A → D → B → C` or `A → C → B → D`) literally yields `24` (or `23`), BOTH earning **3★**!

---

## Fix 2: `PH-02` (P2) — 2-Stage Hint Coherence & Zero Badge Occlusion
1. **Coherent Stage 1 → Stage 2 (`src/core/solver.ts` & `src/core/simulation.ts`)**:
   - When `requestHint()` is called on Stage 1:
     - First check if ANY immediately forced single-step placement exists on the current valid board (`single_cell_region`, `single_candidate_row`, `single_candidate_col` — preferring non-pinwheel forced cells first to subtly teach harvest order!).
     - If one exists, Stage 1 highlights that EXACT region/row/col + candidate cell(s) with its matching rule (`1 IN FIELD` / `ONLY IN ROW` / `ONLY IN COL`), AND remembers that exact target so Stage 2 illuminates THAT EXACT cell with the SAME `ruleKey` and highlight!
     - Only if NO immediate single-step placement exists yet (e.g. requires `region_locked_line` / `adjacent_elimination` / `subset_elimination` first), compute the first valid deduction chain to a forced placement cell, and lock Stage 1 and Stage 2 onto that SAME coherent deduction group + target cell (so Stage 2 NEVER jumps across the board to an unrelated cell with a completely different `ruleKey`!).
     - Verify on Lv 10, Lv 11, Lv 18, Lv 20 (empty board, double-click Hint): Stage 1 and Stage 2 share the EXACT SAME `ruleKey`, coherent `highlightCells` containing `targetCell`, and `targetCell` is always a true solution cell!
2. **Zero Badge Occlusion (`src/render/canvasRenderer.ts`)**:
   - Position the floating Hint badge strictly OUTSIDE every cell in `hint.highlightCells`!
   - Compute the bounding box of `hint.highlightCells`, and test candidate anchor positions in priority order (above the highlight box, below it, above the top board frame, below the bottom board frame — always clamped inside viewport safe margins), choosing the first position whose rectangle has **0 intersection** with `hint.highlightCells` and HUD bars! Verify on Lv 18 & Lv 20 at `390×844` that the hint badge NEVER overlaps any highlighted cell!

---

## Fix 3: `PH-03` (P2) — Mobile `levels` Plaque Vertical Hit Target `>= 24px` Half-Height (`>= 48px` Height)
- In `src/render/canvasRenderer.ts` & `src/main.ts`:
  - Ensure the top-left `LVL N` / `DAILY` plaque on `390×844` (and all viewports) has height `>= 48px` (specifically at least `50px`, i.e., vertical half-height `>= 25px` > `24px`!).
  - Ensure `getControlRects().levels` reports the exact same dimensions (`h >= 48`, `radius >= 24`) as hit-testing, and verify clicking `(cx, cy ± 24)` opens the Level Select modal on `390×844`!

---

## Fix 4: `PH-04` (P2) — Proper Redo Support (`Ctrl+Shift+Z` / `Meta+Shift+Z` / `Ctrl+Y`)
- In `src/core/simulation.ts`:
  - Add a clean `redoStack` alongside `undoStack`.
  - When `undo()` pops a snapshot from `undoStack`, push the current state snapshot onto `redoStack` before restoring.
  - Add `redo(): ActionResult` that pops from `redoStack`, pushes current state onto `undoStack`, and restores the redone snapshot cleanly (including exact `harvest`, `pigs`, `placementOrder`, `ruledOut`, `userMarks`, `combo`, `stars`, `status`).
  - Clear `redoStack` on any new player board mutation (`placePig`, `removePig`, `toggleMark`, `drag`, `reset`, `loadLevel`, `loadDaily`).
- In `src/main.ts` & `src/debug/debugBridge.ts`:
  - In keyboard handler:
    - `(ev.ctrlKey || ev.metaKey) && ev.shiftKey && key === 'z'` OR `(ev.ctrlKey || ev.metaKey) && key === 'y'` → call **`redo()`** (NEVER undo!).
    - `(ev.ctrlKey || ev.metaKey) && !ev.shiftKey && key === 'z'` OR plain `'z'` (no shift/ctrl/meta) → call **`undo()`**.
  - Expose optional `redo()` on `window.__GAME_DEBUG__` as well.
  - Verify: on Lv 1 `A → B` (`19`), `Ctrl+Z` → `8`, then `Ctrl+Shift+Z` → **`19`**! `Meta+Shift+Z` after `Ctrl+Z` → **`19`**! `Ctrl+Y` after `Ctrl+Z` → **`19`**!

---

## Fix 5: `PH-05` (P2) — Rapid-Spam Low-Priority Haptics Coalescing Guard
- In `src/audio/haptics.ts`:
  - Add a **`65ms` minimum cooldown** between low-priority repetitive haptic triggers (`'tap' | 'mark' | 'charge' | 'hit'`), so frantic 24x/sec spam-clicking or rapid Undo tapping coalesces gracefully instead of buzzing every `31ms`!
  - High-priority milestone/feedback events (`'combo' | 'win' | 'fail'`) ALWAYS fire immediately (bypassing the low-priority cooldown and updating the timestamp), ensuring pinwheel `×2`, conflict warnings, and victory celebrations are never dropped!
  - Keep background suppression (`setBackgrounded(true)`) 100% strict (`0` triggers in background).

---

## Bonus Polish (P3 Late-Game Climax Beat)
- On victory (`status === 'won'`), keep `sim.getState().status === 'won'` immediate, and give a crisp **`0.35s`** visual anticipation delay before the Victory Card fades/slides in (so on Lv 20 `320 → 640`, the player enjoys seeing the final pinwheel `×2` explosion and crowned piglet before the plaque opens!). Make sure clicking or calling `resetLevel()`/`loadLevel()` cancels any pending win-modal timer cleanly.

---

## Verification & Reporting
1. Run inside `games/006-pinwheel-harvest`:
   - `source ../../scripts/env.sh && npm run typecheck`
   - `node scripts/solve_levels.mjs` (100% pass!)
   - `npm run build` (keep total `dist/` well under 150 KB!)
   - `python3 ../../qa/check_bundle.py .` (PASSED, 0 errors, 0 warnings!)
   - `node ../../qa/run_playtest.mjs --dir dist --out qa_report --steps 8` (`allPassed: true`)
2. Run a focused regression script verifying ALL 5 fixes (`PH-01`..`PH-05`) on `dist/` via Playwright (then delete any temporary files in `/tmp` and preserve `qa_report/INTERNAL_PLAYTEST_REPORT.md` & representative PNGs untouched for the Round 2 Independent Certifier to overwrite!).
3. Commit your fixes cleanly on the current branch (`[game/006-pinwheel-harvest] fix Round 1 playtest findings PH-01..PH-05`, making sure `src/core/types.ts` and all touched files in `games/006-pinwheel-harvest/` are cleanly committed, WITHOUT committing temporary PNGs).
4. Report back to Sub-Project Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31 --type done --subject '[006-pinwheel-harvest] Round 2 Fixes PH-01..PH-05 Complete' --body '<concise summary of fixes, commit hash, build size, and verification>' --json`
