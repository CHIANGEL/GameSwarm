# Round 3 Final Polish Spec: Clear All Remaining 4 P2 Items (`PH-01`, `PH-02`, `PH-06`, `PH-07`) for 28/28 PLAYTEST_CERTIFIED

## Context
Round 2 Independent Playtest (`games/006-pinwheel-harvest/qa_report/INTERNAL_PLAYTEST_REPORT.md`) passed **P0 = 0, P1 = 0, Rule #9 PASSED, 24/28 >= 8.5, avg 8.65, min 8.3**.
Only 4 small, surgical P2 items remain between us and **28/28 >= 8.7 `PLAYTEST_CERTIFIED`**. Fix ALL 4 cleanly inside `games/006-pinwheel-harvest/` with zero regressions!

---

## Fix 1: `PH-01` — Unambiguous Harvest Scoring & Order Explanation (Victory Card + `?` Rules Card 2)
1. **Non-3★ Victory Card (`canvasRenderer.ts`)**:
   - Compute exact `prePinwheelHarvest` (the harvest score immediately BEFORE the first pinwheel placement in `state.optimalOrder` — on Lv 1, `A(0,1)=8` + `D(3,2)=4` = **`12`**!).
   - Display the non-3★ optimal order tip as: **`BUILD 12 → ×2 = 24`** (with mini wheat ear + mini pinwheel `×2` icon, or `12 🌾 → 🌀×2 = 24 🌾`; for 2+ pinwheels like Lv 6, e.g. `31 🌾 → 🌀×2 → 🌀×2 = 126`!).
   - Why this is 100% bulletproof: on Lv 1, building to `12` BEFORE spinning `×2` guarantees `24` (3★), eliminating the `A→C→B→D = 23` vs `24` discrepancy!
2. **`?` Illustrated Rules Modal — Card 2 (`×2 ORDER`) (`canvasRenderer.ts`)**:
   - Make the top vs bottom comparison 100% apples-to-apples (final score vs final score on Lv 1!):
     - Top golden pill: **`12 [wheat] → [pinwheel ×2] = 24 ★★★`**
     - Bottom muted pill: **`0 [wheat] → [pinwheel ×2] = 12 ★`**
   - Caption lines (crisp, fits comfortably on both `1280×720` and `390×844`!):
     - Line 1: **`EACH NEW × = +1 (GOLD +2)`** (immediately teaches new players how wheat gain is counted!)
     - Line 2: **`BUILD WHEAT FIRST, DOUBLE LAST`**

---

## Fix 2: `PH-02` — 100% Zero Board-Cell Occlusion for Hint Badge Across ALL 276 States
- Previously, the floating Hint Badge (`1 IN FIELD`, `ROW LOCK`, etc.) only avoided `hint.highlightCells`, so on mid-game boards (e.g., mobile Lv 5) it sat over placed pigs or other board cells!
- **100% Guaranteed Fix (`canvasRenderer.ts`)**:
  - ALWAYS render the Hint Badge **strictly OUTSIDE the wooden board frame rectangle**!
  - Specifically: place it in the clean margin **above the board frame** (between the top HUD / pig-pill / onboarding banner and the board top edge, or if onboarding banner is active on desktop/mobile, cleanly replace/sit directly over the coach banner slot OR in the clean strip directly BELOW the board frame above the bottom button dock!).
  - Check layout geometry carefully on BOTH `1280×720` and `390×844` (even on `9×9` Lv 20!):
    - Guarantee `hintBadgeRect` has **ZERO intersection** with:
      1. The entire board grid (`boardInnerRect` — all `N×N` cells: 0/276 intersections!)
      2. Top HUD bar (`levels`, Harvest Bar, pig-pill, `?`/Audio/Haptics/Restart buttons)
      3. Bottom control dock (`undo`, `pig/mark/cycle`, `autox`, `hint`)
      4. Active onboarding Coach Banner (if visible at the same time)
  - Expose `getHintBadgeRect(): { x: number; y: number; w: number; h: number } | null` on `window.__GAME_DEBUG__` (returning the exact drawn hint badge rect when a hint is active, `null` otherwise) so automated verification can prove `0 / 276` cell intersections directly!

---

## Fix 3: `PH-06` — Touch Hitbox `>= 48×48px` (`±24px` Both Axes) for `skip_onboarding` and `dismiss_lv6`
- In `src/render/canvasRenderer.ts` & `src/main.ts`:
  - Ensure BOTH `skip_onboarding` (Lv 1 onboarding Skip button) and `dismiss_lv6` (Lv 6 intro pill dismiss button) have hit dimensions **`w >= 48` AND `h >= 48`** (specifically `skip_onboarding`: `w >= 72, h >= 48`; `dismiss_lv6`: `w >= 48, h >= 48`) on BOTH `1280×720` AND `390×844`!
  - Ensure their expanded hitboxes do NOT overlap the board grid cells or top HUD buttons (give the banner at least `48px` vertical clearance or cleanly center the `48px`-tall button inside the banner band above the board!).
  - Verify by real Playwright clicks at `(cx ± 24, cy)` and `(cx, cy ± 24)` on `390×844`: BOTH `skip_onboarding` and `dismiss_lv6` MUST respond cleanly to `±24px` on both X and Y axes without leaking clicks to any board cell!

---

## Fix 4: `PH-07` — Preserve Pending Victory Card When Opening & Closing Level Select During 0.35s Climax Beat
- In `src/main.ts`:
  - When `status === 'won'` triggers the `0.35s` victory modal delay (`pendingWinModal = true`, `winModalTimer = 0.35`):
    - Opening `levels` (`modal = 'levels'`) or `rules` (`modal = 'rules'`) MUST **PAUSE** `winModalTimer`, NOT clear `pendingWinModal`!
    - Closing `levels` or `rules` (`×` or `Esc`) without changing levels / resetting / undoing MUST **resume** `winModalTimer` (or show `modal = 'win'` cleanly within `<= 0.35s`) so the Victory Card ALWAYS appears automatically!
    - Switching to another level (`loadLevel` / `loadDaily`), calling `resetLevel()`, or pressing `undo()` MUST clear `pendingWinModal = false` immediately (so switching levels never pops up an old Victory Card!).

---

## Verification & Reporting
1. Run inside `games/006-pinwheel-harvest`:
   - `source ../../scripts/env.sh && npm run typecheck`
   - `node scripts/solve_levels.mjs` (100% pass!)
   - `npm run build` (`dist/` < 110 KB)
   - `python3 ../../qa/check_bundle.py .` (PASSED, 0 errors, 0 warnings!)
   - `node ../../qa/run_playtest.mjs --dir dist --out /tmp/ph_r3_smoke --steps 8` (`allPassed: true`)
   - Update/run `node scripts/round2_regression.mjs` PLUS verify ALL 4 Round 3 fixes (`PH-01`, `PH-02` 0/276 board-cell intersections via `getHintBadgeRect()`, `PH-06` `±24px` clicks on `skip_onboarding` & `dismiss_lv6` at `390×844`, `PH-07` open/close `levels` during 0.35s win beat still shows `modal === 'win'`)!
   - Visually inspect desktop & mobile screenshots of the updated Hint Badge (Lv 5 mobile!), Rules Modal Card 2, Victory Card, and Lv 1/Lv 6 banners; clean up `/tmp` screenshots and leave `qa_report/` untouched for Round 3 Certifier!
2. Commit cleanly on the current branch (`[game/006-pinwheel-harvest] resolve Round 2 P2 items PH-01, PH-02, PH-06, PH-07`) and report back to Sub-Project Lead (`orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31`).
