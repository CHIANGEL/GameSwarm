# Worker v5-Core Engineering Spec — 1:1 Cell-to-Ammo + Continuous Waves + 5-Color Rich 3D Sculptures + 6×6/7×7 Harder Klotski

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v5_1to1_waves_challenge.md`
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`)
> **Strict File Ownership (ONLY modify these files)**:
> - `src/core/types.ts`
> - `src/core/sculptures3d.ts`
> - `src/core/voxelGrid.ts`
> - `src/core/levels.ts`
> - `src/core/board.ts`
> - `src/core/rules.ts`
> - `src/core/simulation.ts`
> - `src/core/solver.ts`
> - `scripts/test_core.mjs`
> - `scripts/solve_levels.mjs`
>
> **DO NOT** touch `src/render/*`, `src/audio/*`, `src/main.ts`, `src/debug/*`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`. (Note: `src/render/` and `src/audio/` will be updated for the 5th color `'purple'` in Phase V5-2 right after your commit; verify your core TypeScript compilation via `esbuild` / `scripts/load_core.mjs` + `node scripts/test_core.mjs` + `node scripts/solve_levels.mjs` + `python3 ../../qa/check_bundle.py . --source-only`.)

---

## 1. Core Gameplay Overhaul Requirements

### 1.1 Five Colors (Adding Grape Purple)
- Update `AlchemyColor` in `src/core/types.ts`:
  ```ts
  export type AlchemyColor = 'red' | 'green' | 'blue' | 'amber' | 'purple';
  ```
- Update `COLORS` / color count records everywhere in `src/core/` (`voxelGrid.ts`, `rules.ts`, `levels.ts`, `solver.ts`) so all 5 colors (`red`, `green`, `blue`, `amber`, `purple`) are first-class citizens.
- Gate layout supports 3–5 colors cleanly around the 4 sides of the `6×6` / `7×7` board (e.g., splitting a side into 2 distinct color gates when a level has 5 colors so every color present in the level has at least one reachable matching gate!).

### 1.2 Strict 1:1 Cell-to-Ammo Conservation (ZERO Fake Big Numbers)
- **Absolute Invariant**: For EVERY level `1..20` and EVERY block `b` (both in `level.blocks` AND `level.spawnQueue`):
  ```ts
  b.ammo === b.cells.length
  ```
  - Use rich polyomino shapes: `1×2` (2), `2×1` (2), `1×3` (3), `3×1` (3), `L3` (3), `2×2` (4), `L4` (4), `J4` (4), `T4` (4), `S4` (4), `Z4` (4), `P5` (5), `U5` (5), `2×3` (6), `3×2` (6) (use `1×1` sparingly only if needed for exact parity, preferring multi-cell polyominoes for tactile Klotski feel!).
- **Exact Per-Color Conservation**: For EVERY level `1..20` and EVERY color `c ∈ AlchemyColor`:
  ```ts
  sum(b.cells.length for b in initialBlocks where b.color === c)
  + sum(b.cells.length for b in spawnQueue where b.color === c)
  === count(v in golemVoxels where v.color === c)
  ```
- **Same-Color Cannon Slot Merging (Essential for Juicy 1:1 Flow)**:
  - When a block of color `c` drains through a matching gate:
    1. First check if an existing cannon in `state.cannons` already has `cannon.color === c`.
    2. **If YES**: Merge into that existing slot!
       - `cannon.ammo += block.ammo`
       - `cannon.maxAmmo += block.ammo`
       - Keep `cannon.slotIndex` unchanged; if it was `firing` or `waiting`, preserve seamless firing/waiting continuity (or brief charge surge if it was still charging — never lose already-loaded ammo or stall an active volley!).
       - Emit `sand_drain` with `slotIndex: cannon.slotIndex` and `merged: true` (add `merged?: boolean` to `sand_drain` event).
    3. **If NO**: Occupy the first `null` slot in `state.cannons` (with `merged: false`).
  - **Slot availability rule**: A block of color `c` CAN drain whenever EITHER `state.cannons.includes(null)` OR `state.cannons.some(slot => slot && slot.color === c)`!
  - Update `railTemporarilyFull(s, color?)` (keep backwards-compatible signature `railTemporarilyFull(s: Readonly<CoreState>, color?: AlchemyColor): boolean`): if `color` is passed and already in `s.cannons`, the rail is NOT full for that color!
  - **Loss condition**: Only `lost` when all 4 slots are occupied (`!cannons.includes(null)`), all 4 cannons are `waiting` (cannot hit ANY exposed voxel at ANY angle, i.e., `exposedColorCounts[c.color] === 0` for all 4 occupied cannons), so no shot can fire to uncover new colors! Note: With 5 colors on Lv 11–20, filling 4 slots with 4 unexposed colors creates genuine, fair strategic risk!

### 1.3 Continuous Replenishment Queue (`spawnQueue`) + Anti-Deadlock + Exact Undo
- Add `QueuedBlock` type to `src/core/types.ts`:
  ```ts
  export interface QueuedBlock {
    id: string;
    color: AlchemyColor;
    cells: CellOffset[];
    ammo: number; // MUST equal cells.length
    iceCount: number;
    hasKey: boolean;
    axisLock: AxisLock;
    waveIndex?: number;
  }
  ```
- Add `WaveQueueState` type to `src/core/types.ts`:
  ```ts
  export interface WaveQueueState {
    initialTotalCells: number;
    queueRemainingBlocks: number;
    queueRemainingCells: number;
    onBoardBlocks: number;
    onBoardCells: number;
    totalSpawnedCount: number;
    nextPreview: Array<{ id: string; color: AlchemyColor; cells: CellOffset[]; ammo: number; hasKey: boolean; iceCount: number; axisLock: AxisLock }>;
    exact1to1Verified: boolean;
  }
  ```
- Add to `LevelDef`: `spawnQueue: QueuedBlock[];`
- Add to `CoreState`:
  - `spawnQueue: QueuedBlock[];`
  - `initialTotalCells: number;`
  - `totalSpawnedCount: number;`
- Add `SimEvent`:
  ```ts
  | {
      type: 'block_spawned';
      blockId: string;
      color: AlchemyColor;
      r: number;
      c: number;
      cells: CellOffset[];
      ammo: number;
      hasKey: boolean;
      iceCount: number;
      axisLock: AxisLock;
      queueRemainingBlocks: number;
      queueRemainingCells: number;
    }
  ```
- Add `getWaveQueueState(): WaveQueueState` on `GameSimulation` (computing `exact1to1Verified` live: every board + queued block has `ammo === cells.length`, and per-color `boardCells + queueCells + cannonAmmo === aliveVoxels`!).
- **Smart Real-Time Spawning Algorithm** (deterministic, zero RNG inside `rules.ts`!):
  - After every `sand_drain` (and optionally after a `slide` if free space opened up and board is below target occupancy):
    - Attempt to replenish from `state.spawnQueue` while `state.spawnQueue.length > 0` and spawned this turn `< maxSpawnsPerTurn` (e.g. `3`, or while board occupancy `< 0.78` and at least 1 block fits):
      - Inspect the head `idx = 0` first; if head doesn't fit anywhere on the board yet, allow checking `idx = 1..2` (top-3 lookahead) so a pending `2×3` big block doesn't freeze smaller queued pieces while waiting for a 2×3 opening! (Wait: if the head DOES fit, always prefer the head so `NEXT` preview feels truthful and predictable!)
      - Score every legal collision-free anchor `(r, c)` inside `[0..rows-1, 0..cols-1]`:
        - Prefer cells farther from the just-exited gate (so new blocks enter from the interior/opposite side rather than right on top of the exit the player just cleared!).
        - Prefer cells adjacent to walls/other blocks to maintain cohesive Klotski interlocking without blocking everything.
        - **Anti-Deadlock Placement Guard**: Test-place candidate at `(r, c)`. REJECT any placement that leaves the board with ZERO legal moves (`drains(testState).length === 0 && totalUsefulSlides === 0`), and strongly prefer placements that preserve `drains(testState).length >= 1`!
      - If a valid placement is found: remove the block from `spawnQueue`, add to `state.blocks`, increment `state.totalSpawnedCount`, emit `block_spawned`!
      - If no candidate in top-3 fits safely right now, stop spawning for this move — the `NEXT` strip shows the waiting upcoming pieces until the player clears room!
- **Exact Undo Rollback**:
  - `Undo` MUST snapshot & restore `spawnQueue` and `totalSpawnedCount` completely: undoing a move that triggered `k` newly spawned blocks removes those `k` blocks from the board and restores them to the exact front/positions of `spawnQueue`!
  - **Also preserve `autoRotate`, `turntableAngle`, AND current `autoRotateResumeIn`** on `Undo` (keeping v3 P1-01 fixed AND resolving v4 P2-04 where stale resume timers caused a brief ~1.5s pause!).

### 1.4 12+ Rich, Detailed 3–5 Color 3D Sculptures (`72 → 232` Voxels)
Upgrade `LevelDef['sculptureTheme']` and `src/core/sculptures3d.ts` to **12+ distinct, charming, solid multi-color 3D voxel themes** across the 20 levels — every single sculpture must look lush, colorful, detailed, and recognizable from ALL 4 sides (`0° / 90° / 180° / 270°`), with expressive silhouette details (`ear`, `accent` cherries/candles/wings/bow/crown/nose/eyes/cheeks/sprinkles):

Target voxel progression & color count (exact `72 → 232` range, solid multi-layer shells):
- **Lv 1 (`72` voxels, 3 colors: red/blue/amber, `6×6`)**: `'cupcake'` — Berry Cream Cupcake (3 colors immediately on Lv 1! Swirling frosting, wrapper stripes, cherry & colorful sprinkles)
- **Lv 2 (`84` voxels, 3 colors: amber/red/blue, `6×6`)**: `'corgi'` — Crowned Berry Corgi (distinct ears, snout, tail, golden crown & neckerchief)
- **Lv 3 (`96` voxels, 4 colors: red/green/blue/amber, `6×6`)**: `'sundae'` — 4-Scoop Rainbow Sundae (4 colorful scoops, waffle cup, cherry)
- **Lv 4 (`104` voxels, 4 colors, `6×6`)**: `'pineapple'` — Tropical Pineapple House (leafy crown, patterned rind, cute doorway)
- **Lv 5 (`112` voxels, 4 colors, `6×6`, Ice intro)**: `'icecream'` — Double Waffle Cone (chilled scoops & drips)
- **Lv 6 (`120` voxels, 4 colors, `6×6`)**: `'penguin'` — Chilly Scarf Penguin (wings, beak, colorful scarf & earmuffs)
- **Lv 7 (`132` voxels, 4 colors, `6×6`)**: `'mushroom'` — Spotted Fairy Toadstool (spotted dome cap, stem door & window)
- **Lv 8 (`140` voxels, 4 colors, `6×6`, Key+Lock intro!)**: `'cake'` — Party Tier Cake (2-tier frosting, colorful candles with flames)
- **Lv 9 (`144` voxels, 4 colors, `7×7` intro!)**: `'teapot'` — Blossom Teapot (spout, curved handle, lid knob, floral band)
- **Lv 10 (`148` voxels, 4 colors, `7×7`)**: `'duck'` — Bubble Bath Duck (wings, bill, crown/sailor cap, tail)
- **Lv 11 (`156` voxels, 5 colors — Grape Purple + Rail intro!, `7×7`)**: `'owl'` — Starry Berry Owl (ear tufts, big eyes, striped wings, belly)
- **Lv 12 (`164` voxels, 5 colors, `7×7`)**: `'boba'` — Rainbow Boba Cup (straw, translucent dome lid, colorful boba pearls)
- **Lv 13 (`172` voxels, 5 colors, `7×7`)**: `'fox'` — Grape Kitsune Fox (big fluffy tail, pointed ears, scarf & collar)
- **Lv 14 (`180` voxels, 5 colors, `7×7`)**: `'cactus'` — Fiesta Bloom Cactus (twin arms, colorful pot, flower crown)
- **Lv 15 (`186` voxels, 5 colors, `7×7`)**: `'train'` — Candy Express Engine (smokestack, cab, wheels, boiler stripes)
- **Lv 16 (`192` voxels, 5 colors, `7×7`)**: `'carousel'` — Mini Carousel Pavilion (striped canopy, spire, central column)
- **Lv 17 (`196` voxels, 5 colors, `7×7`)**: `'dino'` — Toy Stego Dino (colorful dorsal plates, snout, tail, belly)
- **Lv 18 (`208` voxels, 5 colors, `7×7`)**: `'rocket'` — Starburst Rocket (nose cone, porthole, 4 fins, booster flames)
- **Lv 19 (`220` voxels, 5 colors, `7×7`)**: `'castle'` — Rainbow Sugar Castle (4 corner turrets, gatehouse, central keep)
- **Lv 20 (`232` voxels, 5 colors, `7×7`)**: `'luckycat'` — Grand 5-Color Lucky Cat (raised paw cleanly separated by a 1-voxel silhouette gap from cheek so 90°/270° side profiles read crisply, fixing v4 P2-01!)

> **Exact count flexibility**: Minor ±2 voxel adjustments are acceptable if needed for clean symmetry, as long as Lv 1–3 are within `72–96`, Lv 4–10 within `104–148`, Lv 11–16 within `156–192`, Lv 17–20 within `196–232`, monotonically rising, and **100% EXACTLY equal per color to `initialBlocks + spawnQueue` cells**!

### 1.5 High-Density Interlocking Klotski Boards (`6×6` Lv 1–8 → `7×7` Lv 9–20)
- **Board size**:
  - Lv 1–8: `6 × 6` (36 cells), initial occupancy **`68% – 82%`** (`25–29` occupied cells across `7–10` interlocked polyominoes).
  - Lv 9–20: `7 × 7` (49 cells), initial occupancy **`68% – 82%`** (`34–40` occupied cells across `8–12` interlocked polyominoes).
- **Real Klotski Interlocking**:
  - Outer blocks genuinely block inner pieces so players must sequence exits or slide blocking pieces out of the way.
  - Keep `tutorialHint` on Lv 1 pointing to an immediately drainable multi-cell block (e.g., a 3-cell or 4-cell red/strawberry block that slides cleanly along a visible BFS path into a red gate!) so the Lv 1 onboarding feels super crisp and rewarding!
  - Introduce mechanics progressively:
    - Lv 1–4: Pure Klotski + 3→4 colors + continuous waves (`22–32` total blocks)
    - Lv 5–7: Ice countdown blocks (`iceCount: 1..3`)
    - Lv 8–10: Key + Locked Gate (`hasKey: true`, `gate.locked: true`) + `7×7` expansion at Lv 9
    - Lv 11–20: 5th color Grape Purple + Axis-locked rails (`horizontal` / `vertical`) + Ice + Key/Locked Gates (`42–62` total blocks across `5–7` continuous waves!)

### 1.6 BFS Path Slide & Solver / 10,000-Game Monte Carlo Calibration
- Preserve v4 BFS shortest orthogonal path (`path`, `slideSec` clamped `150–290 ms`, `suctionSec = 0.085`, `drain:<id>:<gateId>:drag`) for ALL new polyomino shapes (`L4`, `J4`, `T4`, `S4`, `Z4`, `P5`, `U5`, `2×3`, `3×2`).
- Update `src/core/solver.ts` and `scripts/solve_levels.mjs` for 1:1 + continuous `spawnQueue` + same-color merging:
  - **Deterministic Solution Verification**: Must prove **20 / 20 PASS (100% solvable)** via both instant replay AND 4-heading (`0°/90°/180°/270°`) real-time replay! Verify every level ends with `status === 'won'`, `remainingVoxels === 0`, `blocks.length === 0`, `spawnQueue.length === 0`, `totalSpawnedCount === level.spawnQueue.length`!
  - **500x Monte Carlo (`20 × 500 = 10,000` games, `seed = 42`, `stuck = 0`)**:
    - Use a realistic human-like heuristic/semi-greedy player model (choosing legal drains & occasional setup slides with calibrated noise/skill so careless moves can jam the 4 slots while smart color-matching & merging wins!).
    - Calibrate level/queue ordering & difficulty so the 4 tier win rates cleanly meet the v5 spec targets:
      - **Lv 1–3**: `85% – 100%`
      - **Lv 4–10**: `55% – 75%`
      - **Lv 11–15**: `35% – 52%`
      - **Lv 16–20**: `22% – 38%`
    - Also ensure `computeHintMove(state)` works fast (`< 25 ms` per call) even on dense `7×7` 5-color boards with `spawnQueue`!

---

## 2. Verification & Commit Checklist

Before reporting back to Sub-Project Lead:
1. Run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
2. Expand `scripts/test_core.mjs` to assert ALL v5 invariants:
   - 20/20 levels: `block.ammo === block.cells.length` for EVERY initial & queued block
   - 20/20 levels: per-color `initialCells + queueCells === sculptureVoxels`
   - 20/20 levels: initial occupancy in `68%–82%` (`6×6` Lv 1–8, `7×7` Lv 9–20), voxel counts `72 → 232`, 3 colors at Lv 1, 4 at Lv 3+, 5 at Lv 11+
   - Same-color cannon slot merging (including draining color `c` when all 4 slots are occupied and one is color `c`, increasing ammo `+= k`)
   - Continuous `spawnQueue` spawning (`block_spawned` events, anti-deadlock guarantee, exact `getWaveQueueState()`)
   - Exact `Undo` rollback of spawned blocks back into `spawnQueue` + preservation of `autoRotate`, `turntableAngle`, AND `autoRotateResumeIn`
   - BFS shortest orthogonal paths for `L4/J4/T4/S4/Z4/P5/U5/2×3` around obstacles & rapid-tap chaining
   - 30/60/120 Hz determinism & 0°/180° front-face firing cone (no back-face penetration)
3. Run:
   - `node scripts/test_core.mjs` → ALL PASS
   - `SOLVER_REPORT_DIR=scripts/.tmp_v5_report node scripts/solve_levels.mjs` (verify 20/20 PASS, 4-heading replay PASS, 10,000 games `stuck = 0`, all 4 win-rate tiers inside target bands, then remove `scripts/.tmp_v5_report` so `qa_report/` stays untouched by Core worker)
   - `python3 ../../qa/check_bundle.py . --source-only` → 0 errors, 0 warnings
4. Commit ONLY your modified files in `src/core/` and `scripts/` with message `[game/001-alchemy-cannon-jam] v5 core: 1:1 cell-to-ammo, continuous wave queue, 5-color 3D sculptures and 6x6/7x7 Klotski`.
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v5-Core Done] ...'`.
