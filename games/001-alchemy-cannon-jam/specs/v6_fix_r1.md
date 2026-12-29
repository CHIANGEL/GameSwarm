# Worker v6-FIX-R1 Engineering Spec — Fix Round 1 P1-01 + All 3 P2 Items (Zero Solver Regression)

> **Trigger**: Independent v6 Round 1 Blind Playtest Audit (`games/001-alchemy-cannon-jam/qa_report/playtest_v6_round1_audit.md`, commit `eb61bb7`) returned `REJECTED_NEEDS_FIX` (`24/28 >= 8.5`, avg `8.65`, `P0 = 0`, `P1 = 1`, `P2 = 3`).
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `eb61bb7`).
> **Allowed Files (ONLY modify these as needed)**:
> - `src/core/solver.ts`
> - `src/core/simulation.ts`
> - `src/core/rules.ts`
> - `src/render/canvasRenderer.ts`
> - `src/render/particles.ts`
> - `src/main.ts`
> - `scripts/test_core.mjs`
>
> **DO NOT** touch `src/core/levels.ts`, `src/core/sculptures3d.ts`, `qa_report/*`, `cover.jpg`, `GAME_META.json`, or ANY file outside `games/001-alchemy-cannon-jam/`! (Keep the 50-level dual-strategy solver win rates 100% intact!) Store temporary verification evidence ONLY in gitignored `test-results/v6-fix-r1/` and **CLOSE ALL BROWSERS & HTTP SERVERS BEFORE EXIT!**

---

## 1. Exact Fixes Required (1 P1 + 3 P2 + 1 Tiny Copy Polish)

### Fix 1 · `P1-01` (BLOCKING): Eliminate Hint Ping-Pong Loop (`src/core/solver.ts` & `src/core/simulation.ts`)
- **Exact Repro from Round 1**:
  - Load Lv 2 (`corgi`). Execute drains `4, 5, 6, 8, 0, 1, q0, q4, q7, q9, q11, q6, q5, q2, q10, q13, q15, q17, q18, 3, 7` (waiting for settle between each, move 21, 4 queued blocks left, 34–35 voxels remaining).
  - Calling Hint #1 recommended sliding bottom-row 3-cell red block `2` from `(5,3)` to `(5,2)`. Following it and calling Hint #2 recommended sliding the EXACT SAME block `2` RIGHT BACK from `(5,2)` to `(5,3)` — burning both hints (`2 → 0`) in a 2-step oscillation while a real multi-step unblock sequence existed (`3` `(1,2)→(0,4)`, `q16` `(1,0)→(1,3)` → Red `7` drains left!).
- **Required Root-Cause Fix**:
  1. In `src/core/solver.ts` (`computeHintMove(state)`):
     - First check if there is an immediate safe drain (from exact search or safe-drain priority).
     - Whenever no immediate drain is available (or exact `search` needs setup slides to open a drain), run a fast **bounded Breadth-First Search over board setup states (`depth 1..3`, e.g., up to ~400–600 board states)** specifically looking for the **shortest sequence of legal slides that unlocks a safe legal drain** (preferring drains whose color is exposed or matches an existing cannon slot, and NEVER returning a slide that merely moves a block back without shortening distance to an unlocked drain!).
     - Even if the board needs deeper setup (`> 3` slides) and falls back to heuristic, ensure the fallback NEVER recommends moving the same block back to its previous position (check/pass optional `lastMoved?: { blockId: string; fromR: number; fromC: number }` or `recentBoardKeys` from `GameSimulation` so consecutive hints NEVER oscillate!).
     - Keep `computeHintMove` super fast (`< 15 ms` worst-case across all 50 levels and the Lv 2 move-21 repro!).
  2. Add a dedicated automated unit test in `scripts/test_core.mjs` reproducing the EXACT Lv 2 move-21 state and asserting:
     - Hint #1 + following Hint #1 → Hint #2 NEVER returns to the previous board state (zero oscillation!),
     - Repeatedly following `computeHintMove` from that state opens a legal drain within `<= 3` setup slides and finishes Lv 2 in `status === 'won'`!

### Fix 2 · `P2-01`: Prevent Desktop Vertical Dock Merge Popup (`+6`) From Overlapping Slot Above (`8` → `+68`)
- **Exact Repro from Round 1**:
  - Desktop `1280×720`, Lv 16, auto-rotate OFF, drag to `90°`, click `3, 0, 5, 8, 9, q2, 2, q4, q5`, then merge Cocoa `4` (`2 → 8`) in Slot 3 (4th slot) while Slot 2 (3rd slot) holds Blue Duck `8`. Between `350–550 ms`, brown `+6` drifted straight upward across Blue Duck's `8` badge, visually reading `+68`.
- **Required Fix (`src/render/canvasRenderer.ts` & `src/render/particles.ts`)**:
  - On Desktop (where the 4 cannon slots are arranged vertically), emit the merge popup cleanly to the **right** of the cannon slot (`x = dockRect.x + dockRect.w + 22`, `y = slotCenterY`) with gentle short upward/rightward float (`<= 14 px` vertical drift!) so `+k` stays **100% outside ALL 4 cannon slot hitboxes & ammo badges** throughout its entire lifetime (`0..750 ms`)!
  - Preserve coalescing (`+2` + `+4` → single `+6`) AND keep Mobile horizontal dock popups clean above the slot!

### Fix 3 · `P2-02`: Render `failTip` Strictly on ONE Single Crisp Line Across All 4 Viewports
- **Exact Repro from Round 1**:
  - `TRAY FULL!` overlay on Lv 3, Lv 4, Lv 50 wrapped `failTip` onto 2 lines (`TIP: CLEAR AMBER FIRST` / `— PURPLE IS BURIED!`), failing the literal 1-line requirement.
- **Required Fix (`src/core/rules.ts` & `src/render/canvasRenderer.ts`)**:
  - Keep `failTip` wording razor-concise (<= 38 chars, e.g., `CLEAR ${EXPOSED} FIRST - ${BURIED} IS BURIED!`, `UNLOCK ${NEEDED} GATE WITH KEY EARLY!`, `THAW ICE FOR ${NEEDED} FIRST!`, `CHECK EXPOSED 3D COLORS FIRST!`).
  - In `canvasRenderer.ts`, render `state.failTip` on **ONE single centered line** inside a full-inner-width warm pill using `label(ctx, state.failTip, cx, tipY, tipFontH, ink, maxTipWidth)` (auto-fitting width cleanly with zero line wrapping and zero clipping across `375×667`, `390×844`, `412×915`, `1280×720`)!

### Fix 4 · `P2-03`: Prevent `Undo` on `TRAY FULL` From Immediately Auto-Relosing in ~200ms
- **Exact Repro from Round 1**:
  - Lv 4, auto-rotate ON, click `6, 3, 4, 0, 5, 7, q1, 2, 1, q4, q0, q3`, rotate ~`90°` until `TRAY FULL` (`status === 'lost'`, move 12). Clicking `Undo` ONCE returned to move 11 where all 4 slots were ALREADY doomed (full & unexposed/finishing charge), so `201/226 ms` later with zero user input it auto-transitioned right back to `status === 'lost'`!
- **Required Fix (`src/core/simulation.ts`)**:
  - When `undo()` is invoked from `status === 'lost'`, pop `this.history` back to the **most recent recoverable snapshot** — i.e., keep popping (still costing ONLY **1** undo tool charge!) while `this.history.length > 0` AND the restored snapshot would inevitably lose with zero player input (specifically: `!s.cannons.includes(null)` AND advancing a forked copy of that snapshot without any player input ends in `status === 'lost'`!).
  - Wait: double-check edge cases!
    - If `this.history` has a recoverable state 2 moves back (like Lv 4 move 10!), clicking `Undo` ONCE from `TRAY FULL` cleanly restores move 10 (with an open slot / live playable state!), stays `status === 'playing'` indefinitely hands-off (`> 1.5s`), deducts only 1 `tools.undo`, AND preserves `autoRotate`, `turntableAngle`, and `autoRotateResumeIn`!
    - If the player was NOT in `status === 'lost'` (normal mid-game Undo), behavior remains 100% single-step Undo as before!
  - Add a unit test in `scripts/test_core.mjs` verifying Lv 4 `TRAY FULL` single-click `Undo` stays `playing` after `2.0s` of ticking!

### Fix 5 · Tiny Copy Polish (`src/main.ts`)
- On Lv 11 first-seen rail toast, change `'SLIDE ALONG ARROWS! 6TH COLOR: GRAPE FOX!'` → `'SLIDE ALONG ARROWS! ALL 6 COLORS ACTIVE!'` (since Grape Fox first appeared on Lv 4 and Cocoa on Lv 3, Lv 11 is the first level where all 6 colors play together!).

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Run ALL gates:
   - `npx tsc --noEmit` → 0 errors
   - `node scripts/test_core.mjs` → PASS (including new Lv 2 Hint non-oscillation test & Lv 4 Lost-Undo recovery test!)
   - `SOLVER_REPORT_DIR=test-results/v6-fix-r1 node scripts/solve_levels.mjs` → **50/50 PASS**, 650/650 replays, 20,000 games `stuck = 0`, all 4 Naive/Smart tiers unchanged & PASS!
   - `npm run build` (`< 900 KB`) & `npm run build:crazygames` (`< 900 KB`)
   - `python3 ../../qa/check_bundle.py .` → **PASSED (0 errors, 0 warnings)**
   - `python3 ../../qa/check_bundle.py . --platform crazygames` → **PASSED (0 errors, 0 warnings)**
   - `node ../../qa/test_persistence.mjs --dir dist` → **PASS 6/6**
   - `node ../../qa/test_persistence.mjs --dir dist-crazygames` → **PASS 6/6**
   - `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out test-results/v6-fix-r1/official_playtest --steps 8` → `allPassed: true`
3. Run targeted Playwright Chromium SwiftShader verification (saving PNGs/JSONs ONLY in gitignored `test-results/v6-fix-r1/`, and **CLEANLY CLOSING ALL BROWSERS & HTTP SERVERS BEFORE EXIT!**) proving ALL 4 Round 1 defects are FIXED:
   - **P1-01**: Reproduce exact Lv 2 move-21 sequence on BOTH `1280×720` and `390×844` → follow Hint #1 → Hint #2 → verify zero ping-pong, unlocks a real drain, and Lv 2 clears!
   - **P2-01**: Reproduce exact Lv 16 desktop Slot 4 Cocoa `2→8` merge (`90°`) → capture screenshots at `150ms / 350ms / 450ms / 550ms` confirming `+6` floats cleanly to the RIGHT of Slot 4 with ZERO overlap against Slot 3 Blue Duck `8`!
   - **P2-02**: Trigger Lv 3, Lv 4, Lv 50 `TRAY FULL` across `375×667`, `390×844`, `1280×720` → visually verify `failTip` renders on **1 single crisp unclipped line** AND `Retry` latency `< 300ms`!
   - **P2-03**: Reproduce exact Lv 4 move-12 `TRAY FULL` on BOTH `1280×720` and `390×844` → click `Undo` ONCE → wait `1.5s` hands-off → assert `status === 'playing'` (ZERO auto-reloss!) and player can immediately make a new move!
4. Commit ONLY your modified source/test files (`src/core/solver.ts`, `src/core/simulation.ts`, `src/core/rules.ts`, `src/render/canvasRenderer.ts`, `src/render/particles.ts`, `src/main.ts`, `scripts/test_core.mjs`) with `[game/001-alchemy-cannon-jam] v6 FIX-R1: fix Lv2 hint oscillation (P1-01), vertical merge popup, 1-line failTip & lost-state undo`. (DO NOT commit PNGs, `dist/`, `dist-crazygames/`, or `qa_report/`.)
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v6-FIX-R1 Done] ...'`.
