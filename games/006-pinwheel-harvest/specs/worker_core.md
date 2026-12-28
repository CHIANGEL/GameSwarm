# Worker A Spec: Decoupled Core Engine, 20 Verified Levels, Daily Harvest & Exact Solver

## Scope & Strict Boundaries
- **ONLY modify files inside `games/006-pinwheel-harvest/`**.
- **Owned files** (DO NOT touch `src/audio/`, `src/render/`, `src/main.ts`, `src/debug/`):
  - `games/006-pinwheel-harvest/src/core/types.ts` (read-only contract — keep compatible! You may add optional helper fields ONLY if backwards-compatible, prefer keeping as-is)
  - `games/006-pinwheel-harvest/src/core/solver.ts` (NEW)
  - `games/006-pinwheel-harvest/src/core/levels.ts` (NEW)
  - `games/006-pinwheel-harvest/src/core/simulation.ts` (REPLACE starter)
  - `games/006-pinwheel-harvest/scripts/solve_levels.mjs` (NEW)
- **Zero DOM / Browser globals in `src/core/`**: Never reference `window`, `document`, `HTMLCanvasElement`, or `AudioContext` inside `src/core/`. `qa/check_bundle.py` checks this!

## 1. Exact Mathematical Rules (`src/core/simulation.ts` & `src/core/solver.ts`)

### 1.1 M012 Find-the-Pig / Queens Board Rules
- Grid size `N × N` (`N` in `4..9`), partitioned into `N` 4-connected regions `0..N-1`.
- Valid terminal state (1★ minimum win): Exactly `N` pigs placed, zero conflicts:
  1. Exactly 1 pig per row `0..N-1`
  2. Exactly 1 pig per col `0..N-1`
  3. Exactly 1 pig per region `0..N-1`
  4. No two pigs are 8-neighbors (`max(|r1 - r2|, |c1 - c2|) > 1`; distant diagonals ARE allowed!).

### 1.2 M010 Order-of-Operations Harvest & Pinwheel `×2`
- Maintain `ruledOut`: set of cells excluded ONLY by **valid (non-conflicting)** placed pigs in `placementOrder`.
- **Anti-Exploit Iron Rule**: Player manual marks (`userMarks`) NEVER enter `ruledOut` and NEVER award points!
- When a pig is placed at `(r, c)`:
  - First check if `(r, c)` conflicts with ANY existing pig (same row, same col, same region, or 8-neighbor).
  - **If conflicting**:
    - Place the pig in `pigs` (so renderer shows dizzy piglet + coral wavy conflict band), record full `ConflictInfo` (including both the newly placed pig AND any existing pigs it conflicts with), **DO NOT** modify `placementOrder`, `ruledOut`, or `harvest`, **DO NOT** increment `combo`, emit `kind: 'pig_conflict'`, and push snapshot to `undoStack`.
  - **If non-conflicting (valid)**:
    - Add `(r, c)` to `pigs` and append to `placementOrder`.
    - Compute `cover(r, c)` = `{same row} ∪ {same col} ∪ {same region} ∪ {8-neighbors} \ {(r, c)}`.
    - `newlyExcluded` = all cells in `cover(r, c)` that are NOT in `ruledOut` and NOT currently in `placementOrder`.
    - `baseGain` = sum of tile weights over `newlyExcluded`: normal cell = `1`, golden harvest cell = `2`.
    - Let `preHarvest = harvest`.
    - **If `(r, c)` is a Pinwheel (`×2`) cell**:
      - `harvest = harvest * 2 + baseGain` (DOUBLE FIRST, THEN ADD `baseGain`!)
    - **Else**:
      - `harvest = harvest + baseGain`
    - Update `ruledOut = ruledOut ∪ newlyExcluded`.
    - Note: if `(r, c)` itself was previously in `ruledOut`? Impossible for a valid pig because if `(r, c)` was covered by an existing valid pig, then `(r, c)` shares a row/col/region/8-neighbor with that existing valid pig and would be a conflict!
    - Clear any `userMarks` on `(r, c)`.
    - Increment `combo` (`combo + 1`), compute `stars` if `placementOrder.length === N && conflicts.length === 0` (WIN!). Also compute `crossedStar` (1, 2, or 3) whenever `harvest` newly crosses `starThresholds[1]` or `starThresholds[2]` (or wins 1★).
    - Push pre-action snapshot to `undoStack` before mutating!
- **Removal & Undo Anti-Exploit Iron Rule**:
  - `undo()` pops exact snapshot from `undoStack`, restoring `pigs`, `placementOrder`, `userMarks`, `ruledOut`, `harvest`, `combo`, `status`, `stars`, `hint`.
  - Removing an existing pig by clicking it (`removePig(r, c)`):
    - Push pre-action snapshot to `undoStack`.
    - Remove `(r, c)` from `pigs` and `placementOrder`.
    - Re-evaluate all remaining pigs: recompute conflicts; if a previously conflicting pig is now valid, wait — to keep scoring 100% deterministic & exploit-free, replay `placementOrder` from scratch (`harvest = 0`, `ruledOut = empty`) so every remaining valid pig scores in its exact placement order. (And if removing a pig resolves a conflict on another remaining pig, append that newly conflict-free pig to `placementOrder` and include it in replay!)
    - Verify via automated test that `place → remove → place`, `mark → unmark → mark`, and `place → undo → place` can NEVER inflate `harvest`!

### 1.3 Live Preview (`previewPlacement(r, c)`)
- Pure read-only method returning `HarvestPreview`:
  - If cell already has a pig, `canPlace: false`.
  - Computes exact conflict check against current `pigs`.
  - If valid, computes exact `newlyExcluded`, `baseGain`, `goldenCount`, `isPinwheel`, `preHarvest`, `postHarvest`, `deltaHarvest`, and `projectedStars`!

### 1.4 2-Stage Scarecrow Reasoning Hint (`requestHint()`)
- Never spoils the answer on tap 1!
- If there is any conflict on the board: stage 1 & 2 highlight the conflicting pig with `ruleKey: 'fix_conflict'`, `badgeText: 'FIX CONFLICT'`.
- Otherwise, run the human deduction step engine from `solver.ts` on the current valid pigs (`placementOrder`, ignoring userMarks so wrong userMarks don't break hints!):
  - Prefer deducible cells that are **non-pinwheel** first when multiple cells are immediately deducible (subtly teaching optimal harvest order!).
  - Stage 1 (first click): sets `hint = { stage: 1, ruleKey, badgeText, highlightRegion/Row/Col, highlightCells }` (NO `targetCell`).
  - Stage 2 (second click while `hint.stage === 1` and board unchanged): sets `hint.stage = 2` and populates `targetCell`!
  - Any board mutation (place/remove/undo/reset) clears `hint = null`.

### 1.5 Interaction Methods on `GameSimulation`
- `constructor(initialLevel = 1)`
- `loadLevel(levelId: number): void`
- `loadDaily(dateStr?: string): void`
- `reset(): void`
- `setInputMode(mode: InputMode): void`
- `setAutoX(enabled: boolean): void`
- `tapCell(r: number, c: number): ActionResult`
  - In `'pig'` mode:
    - If cell has pig → remove pig
    - Else → place pig (even if manual X was there, upgrade to pig!)
  - In `'mark'` mode:
    - If cell has pig → no-op (`accepted: false`, never accidentally deletes a pig!)
    - Else → toggle manual `userMarks` on `(r, c)` (even if auto-marked, allow toggling or ignore auto-marked gracefully)
  - In `'cycle'` mode:
    - Empty (not auto-marked) → manual X → Pig → Empty! (If auto-marked and empty → Pig → Empty)
- `placePig(r: number, c: number): ActionResult` (direct API for debug bridge & tests)
- `removePig(r: number, c: number): ActionResult`
- `toggleMark(r: number, c: number, forceValue?: boolean): ActionResult` (NEVER places pigs! Used by right-click & drag-mark!)
- `applyDragMark(cells: CellPos[], value: boolean): ActionResult` (batched single-snapshot drag mark/erase so 1 Undo undoes the whole drag stroke, or per-cell mark with clean UX — let's provide `beginDragStroke()` + `applyDragCell(r, c, value)` + `endDragStroke()` so drag-marking pushes 1 clean snapshot on the first changed cell and NEVER places a pig!)
- `undo(): ActionResult`
- `requestHint(): HintInfo | null`
- `previewPlacement(r: number, c: number): HarvestPreview`
- `getState(): Readonly<CoreState>`
- `tick(dt: number): void` (increments `elapsedSec` while `status === 'playing'`).

## 2. 20 Verified Levels + Daily Harvest (`src/core/levels.ts`)

### Level 1 (MANDATORY EXACT BRIEF LAYOUT):
```text
C A D D
C C D B
C C D D
C C D D
```
Map region IDs cleanly so colors look super vibrant & distinct:
- Region 0 (Wheat Gold): `A = {(0,1)}` (normal)
- Region 1 (Clover Coral): `B = {(1,3)}` (**Pinwheel `×2`** at `(1,3)`)
- Region 2 (Meadow Green): `C = {(0,0),(1,0),(1,1),(2,0),(2,1),(3,0),(3,1)}`
- Region 3 (Pond Blue): `D = {(0,2),(0,3),(1,2),(2,2),(2,3),(3,2),(3,3)}`
- Solution: `(0,1), (1,3), (2,0), (3,2)`.
- Verify math:
  - `A -> B`: `0 + 8 = 8`, then `8 * 2 + 3 = 19`!
  - `B -> A`: `0 * 2 + 8 = 8`, then `8 + 3 = 11`!
  - Exact DP across all `4! = 24` orders: `minScore = 12`, `maxScore = 24`, `starThresholds = [0, 18, 22]` (so `A→B→C→D = 20` is 2★, `A→C→B→D = 23` and `A→C→D→B = 24` are 3★, and `22 >= 24 * 0.90 = 21.6`!).
  - `tutorialFocus`: On Level 1 when `pigs.length === 0`, set `tutorialFocus = { r: 0, c: 1 }` (pointing to A, the single-cell normal tile, so the player gets the immediate `+8` reward and then sees B double it!).

### Levels 2–20 Progression (ALL 20 MUST BE 100% VERIFIED BY `solver.ts`!):
- **Lv 1–4 (`tier: 'tutorial'`)**:
  - Lv 1: `4×4`, 1 pinwheel, 0 golden (exact BRIEF board above!)
  - Lv 2: `4×4`, 1 pinwheel, 0 golden (different region shape!)
  - Lv 3: `5×5`, 1 pinwheel, 0 golden
  - Lv 4: `5×5`, 1 pinwheel, 0 golden
- **Lv 5–10 (`tier: 'meadow'`)**:
  - Lv 5: `6×6`, 1 pinwheel, 0 golden
  - Lv 6: `6×6`, 2 pinwheels, 2 golden cells (`+2` introduced!)
  - Lv 7: `6×6`, 2 pinwheels, 3 golden cells
  - Lv 8: `7×7`, 2 pinwheels, 3 golden cells
  - Lv 9: `7×7`, 2 pinwheels, 4 golden cells
  - Lv 10: `7×7`, 2 pinwheels, 4 golden cells
- **Lv 11–16 (`tier: 'orchard'`)**:
  - Lv 11: `7×7`, 2 pinwheels, 4 golden cells
  - Lv 12: `7×7`, 2 pinwheels, 5 golden cells
  - Lv 13: `8×8`, 2 pinwheels, 5 golden cells
  - Lv 14: `8×8`, 2 pinwheels, 6 golden cells
  - Lv 15: `8×8`, 2 pinwheels, 6 golden cells
  - Lv 16: `8×8`, 2 pinwheels, 6 golden cells
- **Lv 17–20 (`tier: 'harvest'`)**:
  - Lv 17: `8×8`, 3 pinwheels, 6 golden cells
  - Lv 18: `9×9`, 2 pinwheels, 7 golden cells
  - Lv 19: `9×9`, 3 pinwheels, 8 golden cells
  - Lv 20: `9×9`, 3 pinwheels, 9 golden cells (Grand Autumn Harvest finale!)

**CRITICAL LEVEL QUALITY RULES**:
1. Every region in every level MUST be **4-connected** (orthogonally contiguous, so wooden picket fences wrap cleanly around cohesive farm plots!).
2. Every pinwheel cell MUST be on one of the `N` **solution cells** (otherwise it can never be triggered in a valid solution!).
3. Golden cells (`+2`) should be placed on **non-solution cells** so they actually contribute `+2` when excluded by pigs!
4. **100% Unique Solution**: Exact backtracking solver finds `solutionCount === 1`.
5. **100% Human Zero-Guess Solvable**: Deterministic human logic engine solves from empty board to all `N` pigs using ONLY human rules (single-cell region, single-candidate row/col, region-locked row/col elimination, 8-neighbor forced elimination, Hall color-group / row-col subset elimination) with ZERO trial-and-error guessing!
6. **Exact Bitmask DP (`2^N`, N <= 9 => max 512 states!)**:
   - Compute exact `minScore`, `maxScore`, `optimalOrder`, `worstOrder` across ALL `N!` permutations via `O(N * 2^N)` bitmask DP!
   - Verify `maxScore > minScore` with strong spread (`maxScore / minScore >= 1.35` on all 20 levels!).
   - Set `starThresholds`:
     - `star1 = 0` (any valid completion wins 1★)
     - `star2 = Math.round(minScore + 0.5 * (maxScore - minScore))`
     - `star3 = Math.ceil(maxScore * 0.90)` (and verify via DP/enumeration that at least one valid ordering achieves `>= star3`, clamped to `maxScore` if needed — note `maxScore >= Math.ceil(maxScore * 0.90)` is always true for `maxScore >= 10`!).
7. **Daily Harvest (`getDailyLevel(dateStr?: string)`)**:
   - Deterministic from `YYYY-MM-DD` (defaults to current UTC date string if omitted, passed from caller so `src/core/` stays pure).
   - Picks from a curated pool of 6×6 / 7×7 / 8×8 verified boards (or applies one of the 8 dihedral symmetries — 4 rotations × 2 reflections + region color permutation — to a dedicated verified daily base pool so daily puzzles never feel identical to Lv 1–20!), recomputing exact transformed coordinates and preserving 100% uniqueness, zero-guess solvability, and exact `minScore/maxScore/starThresholds`.

## 3. Verification Script (`scripts/solve_levels.mjs`)
Write `games/006-pinwheel-harvest/scripts/solve_levels.mjs` using Node.js + local `esbuild` (`node_modules/esbuild`) to compile & import `src/core/levels.ts`, `src/core/solver.ts`, and `src/core/simulation.ts` and verify:
1. All 20 levels:
   - Region 4-connectivity check
   - Exact uniqueness (`solutionCount === 1`)
   - Deterministic zero-guess human deduction check (outputs max rule tier used & step count)
   - Exact bitmask DP (`minScore`, `maxScore`, `optimalOrder`, `worstOrder`, `starThresholds`)
   - 500x Monte Carlo random-valid-order simulation per level (reports avg score, 2★ rate, 3★ rate, 0% dead-end rate when following valid deductions)
   - Replay `optimalOrder` and `worstOrder` through `GameSimulation` and assert `sim.getState().harvest === maxScore` and `=== minScore` AND `status === 'won'`!
2. Level 1 exact BRIEF regression check:
   - `A (0,1) → B (1,3)` yields `harvest === 19` after 2 moves
   - `B (1,3) → A (0,1)` yields `harvest === 11` after 2 moves
3. Anti-exploit & integrity checks:
   - Manual `toggleMark` repeated 20 times changes `harvest` by `0` and `ruledOut.length` by `0`.
   - `placePig → undo` restores exact `harvest`, `ruledOut`, `combo`.
   - `placePig → removePig → placePig` yields identical `harvest` (zero farming).
   - Conflict placement does NOT alter `harvest` or `ruledOut`; removing conflict restores clean state.
   - 2-stage Hint progresses `stage 1 → stage 2` cleanly on multiple levels.
4. Daily Harvest check across 7 distinct dates (`2026-12-25`..`2026-12-31`): all unique, zero-guess solvable, DP-verified.
5. Print a clean Markdown summary table + JSON summary to stdout, exit code `0` iff 100% pass.

## Acceptance Criteria & Reporting
- Run `source ../../scripts/env.sh && npm run typecheck` and `node scripts/solve_levels.mjs` inside `games/006-pinwheel-harvest` until BOTH pass with 0 errors.
- Report back to Sub-Project Lead via:
  `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31 --type done --subject '[006-pinwheel-harvest] Worker A Core & Solver Complete' --body '<concise summary of 20 levels, solver verification, and typecheck>' --json`
