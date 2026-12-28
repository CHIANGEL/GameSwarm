# Worker v4-Core Spec: Full BFS Grid Path Waypoints for Tap-to-Slide & Setup Slides

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (**Juicy Critter Jam v4**)
- Goal: Upgrade `src/core/` so every `tap_block`, `drain`, and `slide` emits the **exact shortest valid orthogonal BFS grid path** (`path: Position[]`) and block metadata needed by the renderer to animate smooth, crisp, non-teleporting multi-waypoint sliding (`150–290ms` + `80ms` pipe suction) with zero lockup during rapid consecutive taps!
- **STRICT FILE BOUNDARY**: You may ONLY edit files inside:
  - `games/001-alchemy-cannon-jam/src/core/` (`types.ts`, `board.ts`, `rules.ts`, `simulation.ts`)
  - `games/001-alchemy-cannon-jam/scripts/test_core.mjs`
- Do NOT touch `src/render/*`, `src/audio/*`, `src/main.ts`, `src/debug/*`, `src/core/levels.ts`, `src/core/sculptures3d.ts`, `src/core/solver.ts`, or ANY file outside `games/001-alchemy-cannon-jam/`!
- **ZERO REGRESSION INVARIANT**: `node scripts/solve_levels.mjs` MUST still pass **20 / 20 PASS** with identical 4-tier win rates (`100.0% / 70.5% / 46.1% / 33.2%`, `stuck = 0`), `npx tsc --noEmit` MUST pass immediately, and `check_bundle.py . --source-only` MUST pass with 0 errors and 0 warnings!
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When built, tested, and committed inside `games/001-alchemy-cannon-jam/`, report back via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker v4-Core Done] BFS Waypoints + Rapid-Tap Path Support Verified' \
    --body '<summary of event schema, BFS path unit tests, solver parity, and commit hash>' \
    --json
  ```

## Detailed Core Changes

### 1. `src/core/board.ts` — Shortest Orthogonal Path Finder for Both Drains & Slides
- Check existing `drainPath(s, block, gateId)` — verify it already returns the full BFS shortest orthogonal `path: Position[]` starting at `{ r: block.r, c: block.c }` and ending at `{ r: targetR, c: targetC }` where every consecutive pair `(p[k], p[k+1])` differs by exactly Manhattan distance `1` (`|dr| + |dc| === 1`), respects `axisLock` (`horizontal` / `vertical`), stays inside board bounds, and collides with ZERO other blocks!
- Export helper `findSlidePath(s: Readonly<CoreState>, block: BoardBlock, targetR: number, targetC: number): Position[] | null`:
  - Uses the exact same orthogonal BFS over reachable placements of `block` to reconstruct the shortest legal grid waypoint list `[{ r: block.r, c: block.c }, ..., { r: targetR, c: targetC }]` (returns `null` if unreachable).
  - Update `drainPath()` to reuse the same clean BFS path reconstruction helper if helpful!

### 2. `src/core/types.ts` — Enrich `SimEvent` with Full Path & Exit Metadata
Keep backward compatibility with all existing fields on `SimEvent`:
- On `{ type: 'block_moved' }`:
  - Existing: `blockId: string; fromR: number; fromC: number; toR: number; toC: number`
  - ADD: `path: Position[]` (full BFS waypoints from `(fromR, fromC)` to `(toR, toC)`!), `slideSec: number` (`steps <= 0 ? 0 : Math.min(0.29, Math.max(0.15, steps * 0.048))` where `steps = Math.max(0, path.length - 1)`!)
- On `{ type: 'sand_drain' }`:
  - Existing: `blockId: string; gateId: string; color: AlchemyColor; slotIndex: number; cells: Position[]`
  - ADD:
    - `path: Position[]` (full BFS waypoints from block's starting `(r, c)` to its gate-adjacent `(targetR, targetC)`!)
    - `exitSide: GateSide` (`gate.side`)
    - `exitVector: { dr: number; dc: number }` (`top: { dr: -1, dc: 0 }`, `bottom: { dr: 1, dc: 0 }`, `left: { dr: 0, dc: -1 }`, `right: { dr: 0, dc: 1 }`)
    - `cellsLocal: Array<{ dr: number; dc: number }>` (relative shape offsets so renderer draws the exact polyomino along every waypoint even after the block is removed from `state.blocks`!)
    - `ammo: number; hasKey: boolean; axisLock: AxisLock`
    - `slideSec: number` (`steps === 0 ? 0.15 : Math.min(0.29, Math.max(0.15, steps * 0.048))` for `tap_block` / `drain`! Note: if `fromDrag === true` and `steps === 0`, i.e., player already dragged the block right up to the gate mouth, `slideSec = 0` so dragged releases immediately perform the snappy `0.08s` pipe suction with zero artificial delay! Let's support an optional `viaDrag?: boolean` flag or `slideSec` calculation cleanly!)
    - `suctionSec: number` (`0.085` seconds for the silky suction into the fruit pipe!)
- On `CannonSlot`:
  - ADD optional `chargeDuration?: number` (defaults to `0.32` if omitted, or set to `Math.max(0.32, slideSec + suctionSec)` for tapped drains so the cannon's charge finishes right as the block finishes sliding & pouring into the fruit pipe — while in instant solver mode `advance()` with no `seconds` it still resolves instantaneously!). Wait: double-check `rules.ts`: `cannon.chargeProgress += dt / (cannon.chargeDuration ?? CHARGE)` — check that `test_core.mjs` 30/60/120 Hz consistency still holds 100%! YES, because `chargeDuration` is deterministic per move!

### 3. `src/core/rules.ts` & `src/core/simulation.ts` — Pass Path Through Cleanly
- In `Engine.move(move)` (in `src/core/rules.ts`):
  - Accept optional `path?: Position[]` and `viaDrag?: boolean` on the internal move object (extending `HintMove` cleanly or `MoveRequest extends HintMove { path?: Position[]; viaDrag?: boolean }`).
  - When emitting `'block_moved'` (when `r !== targetR || c !== targetC`), attach `path` (defaulting to `[{ r, c }, { r: targetR, c: targetC }]` if none passed) and `slideSec`.
  - When emitting `'sand_drain'`, look up `gate = s.gates.find(g => g.id === gateId)!`, compute `steps = Math.max(0, fullPath.length - 1)`, `slideSec = viaDrag && steps === 0 ? 0 : Math.min(0.29, Math.max(0.15, steps * 0.048))`, `suctionSec = 0.085`, and set `cannon.chargeDuration = Math.max(0.32, slideSec + suctionSec)`!
  - Emit full `sand_drain` event with `path: fullPath`, `exitSide`, `exitVector`, `cellsLocal`, `ammo`, `hasKey`, `axisLock`, `slideSec`, `suctionSec`!
- In `GameSimulation.resolveMove(actionId)`:
  - Support existing action IDs (`slide:<id>:<r>:<c>`, `drain:<id>:<gateId>`, `tap_block:<id>`) PLUS optional `drag_drain:<id>:<gateId>` (or detect when block is already at the gate `steps === 0` after a manual drag vs a quick tap!). Actually, for `drain:<id>:<gateId>` (used by manual drag release!), if the player already dragged the block to `(anchorR, anchorC)` touching the gate, we can accept `drain:<id>:<gateId>:drag` (or keep `drain:<id>:<gateId>` computing `findDrainPath`, and allow `drag_drain:<id>:<gateId>:<r>:<c>` for zero-slide immediate suction after manual drag!). Keep `drain:<id>:<gateId>` 100% backward-compatible for `solver.ts` and `test_core.mjs`!
  - For `tap_block:<id>`: compute `drainPath(s, block)` (which already has the exact shortest BFS `path`!), or if `smartSlide`, compute `findSlidePath(s, block, target.r, target.c)`!
  - For `slide:<id>:<r>:<c>`: compute `findSlidePath(s, block, target.r, target.c)` and pass `path`!
- **Verify Rapid-Tap Non-Locking**:
  - Because `Engine.move()` immediately vacates Block A's cells on `state.blocks`, tapping Block B 1 frame later immediately computes a valid BFS path for Block B across the newly freed cells and emits a second concurrent `sand_drain` event!

### 4. `scripts/test_core.mjs` — Add v4 Path & Rapid-Tap Unit Tests
Add crisp automated assertions to `scripts/test_core.mjs`:
1. Multi-turn BFS path legality test across polyomino shapes (`1×2`, `L`, `2×2`), obstacles, ice, and axis-locked rails: verify every emitted `sand_drain.path` & `block_moved.path` starts at the block's initial `(r, c)`, ends at a valid gate-touching/target position, has Manhattan step `=== 1` between every consecutive waypoint, and NEVER overlaps any other living block at any intermediate waypoint!
2. Duration bounds check: verify `0.15 <= slideSec <= 0.29` for all Tap-to-Slide drains, and `suctionSec === 0.085`!
3. Concurrent rapid-tap test: tap Block A then immediately tap Block B (passing through cells A just vacated) without ticking between taps → both succeed cleanly, both emit valid `sand_drain` paths, and `Undo` reverts cleanly!

## Mandatory Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npx tsc --noEmit` — 0 errors!
2. `python3 ../../qa/check_bundle.py . --source-only` — `PASSED (0 errors, 0 warning(s))`!
3. `node scripts/test_core.mjs` — ALL tests including new v4 BFS path & rapid-tap tests PASS!
4. `node scripts/solve_levels.mjs` — **20/20 PASS**, 10,000 games `stuck = 0`, identical 4-tier win rates (`100.0% / 70.5% / 46.1% / 33.2%`)!
5. Commit your changes cleanly inside `games/001-alchemy-cannon-jam/` and report back via `orca orchestration send`.
