# Worker A Spec: Pure Core Engine, 20 Levels & 500x Headless Solver

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (Alchemy Cannon Jam / 魔药流沙炮台)
- **STRICT FILE BOUNDARY**: You may ONLY create/edit files inside `games/001-alchemy-cannon-jam/src/core/` and `games/001-alchemy-cannon-jam/scripts/`. Do NOT edit any file outside `games/001-alchemy-cannon-jam/`, and do NOT edit `src/audio/`, `src/render/`, `src/main.ts`, or `src/debug/`.
- **ZERO DOM IRON RULE**: `src/core/` MUST NEVER reference `window`, `document`, `HTMLCanvasElement`, `AudioContext`, or any browser global. Pure TypeScript only so Node.js can run the headless solver directly.
- **Environment**: Before running `node`/`npm`/`npx`, always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When done, report back to Sub-Project Lead using:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker A Done] Core Engine + 20 Levels + 500x Solver' \
    --body '<summary with solver stats and build check>' \
    --json
  ```

## Target Files to Create/Update
1. `games/001-alchemy-cannon-jam/src/core/types.ts`
2. `games/001-alchemy-cannon-jam/src/core/levels.ts`
3. `games/001-alchemy-cannon-jam/src/core/simulation.ts`
4. `games/001-alchemy-cannon-jam/src/core/solver.ts`
5. `games/001-alchemy-cannon-jam/scripts/solve_levels.mjs` (runs headless via Node.js, e.g. compiled or via Vite/tsc or esbuild/tsx — note: `package.json` has `typescript` and `vite`, no `tsx`, so either compile `src/core` with `tsc` to a temp/cache folder or use Node 22's built-in `--experimental-strip-types` if supported, OR bundle/transpile via `esbuild` from vite's node_modules! Verify `node scripts/solve_levels.mjs` works cleanly with `source ../../scripts/env.sh`!)

## Exact Game Design Specification

### 1. Colors & Core Entities (`src/core/types.ts`)
- `export type AlchemyColor = 'red' | 'green' | 'blue' | 'amber';`
- `export type GameStatus = 'playing' | 'won' | 'lost';` (Instant play: opens directly into Level 1 `'playing'`!)
- `export type GateSide = 'top' | 'bottom' | 'left' | 'right';`
- `export type AxisLock = 'horizontal' | 'vertical' | null;`

- **Board Block (`BoardBlock`)**:
  - `id: string`
  - `color: AlchemyColor`
  - `r: number; c: number` (current top-left anchor row/col, `0`-indexed)
  - `cells: Array<{ dr: number; dc: number }>` (relative offsets forming 1x1, 1x2, 2x1, 2x2, L-shape, T-shape)
  - `ammo: number` (number of cannon shots this block yields when drained, e.g. 2 to 8)
  - `iceCount: number` (0 = free; >0 = frozen in place, decrements by 1 whenever ANY block drains)
  - `hasKey: boolean` (when drained, unlocks all locked gates on the board)
  - `axisLock: AxisLock` (`'horizontal'` = can only move along cols; `'vertical'` = can only move along rows; `null` = free 2D sliding)
  - `draining?: boolean` (true while draining animation runs in real-time mode)

- **Boundary Conduit Gate (`BoardGate`)**:
  - `id: string`
  - `side: GateSide`
  - `start: number` (0-indexed cell start along that edge: col for top/bottom, row for left/right)
  - `span: number` (number of edge cells wide, e.g. 1, 2, or 3)
  - `color: AlchemyColor`
  - `locked: boolean` (padlocked until a `hasKey` block drains or Melt/Wrench tool unlocks it)

- **Alchemy Cannon on the 4-Slot Brass Rail (`CannonSlot`)**:
  - `id: string`
  - `slotIndex: number` (`0..3`, max 4 slots)
  - `color: AlchemyColor`
  - `ammo: number`
  - `maxAmmo: number`
  - `fireCooldown: number` (seconds until next shot; fires every ~0.085s while an exposed target exists!)
  - `state: 'charging' | 'firing' | 'waiting'`
  - `chargeProgress: number` (`0..1`, fills over ~0.32s while sand pours through pipe; once `1`, transitions to firing/waiting)
  - `sourceGateId: string`
  - `lastTargetVoxelId: string | null`

- **2.5D Voxel Crystal Golem (`GolemVoxel`)**:
  - `id: string`
  - `gx: number; gy: number; gz: number` (`gx`: left-to-right `0..W-1`, `gy`: bottom-to-top `0..H-1`, `gz`: depth `0` = inner core, `1` = mid armor, `2` = outer shell)
  - `color: AlchemyColor`
  - `alive: boolean`
  - `hp: number` (1 per voxel, or 1 shot breaks 1 voxel cleanly)
  - `part: 'head' | 'torso' | 'arm_l' | 'arm_r' | 'leg_l' | 'leg_r' | 'core'` (helps renderer pose the cute chunky crystal golem!)
  - **Exposure Rule (Deterministic & Visually Transparent)**:
    - A surviving voxel `(gx, gy, gz)` is **exposed** iff there is NO surviving voxel at `(gx, gy, gz + 1)` (nothing directly covering it from the front layer!).
    - Helper `getExposedVoxels()` returns all alive exposed voxels; `getExposedColors()` returns counts per `AlchemyColor`.

- **Visual Events Queue (`SimEvent`)** — emitted by `GameSimulation` for Renderer & Audio to consume without coupling core to DOM:
  - `{ type: 'block_moved'; blockId: string; fromR: number; fromC: number; toR: number; toC: number }`
  - `{ type: 'sand_drain'; blockId: string; gateId: string; color: AlchemyColor; slotIndex: number; cells: Array<{ r: number; c: number }> }`
  - `{ type: 'cannon_charged'; slotIndex: number; color: AlchemyColor }`
  - `{ type: 'cannon_fire'; slotIndex: number; color: AlchemyColor; voxelId: string; gx: number; gy: number; gz: number; combo: number }`
  - `{ type: 'voxel_shatter'; voxelId: string; color: AlchemyColor; gx: number; gy: number; gz: number; damagePopup: number }`
  - `{ type: 'cannon_empty'; slotIndex: number; color: AlchemyColor }`
  - `{ type: 'ice_melt'; blockId: string; remainingIce: number }`
  - `{ type: 'gate_unlock'; gateId: string }`
  - `{ type: 'slot_jam_warn'; occupiedSlots: number }`
  - `{ type: 'level_won'; level: number; score: number }`
  - `{ type: 'level_lost'; level: number }`

- **Level Definition (`LevelDef`)**:
  - `level: number` (1..20)
  - `name: string` (evocative alchemy boss name, e.g. "Ruby Spark", "Twin Crucible", "Frost Sentinel", "Obsidian Alchemist")
  - `rows: number; cols: number` (`5x5` for Lv 1-3, `6x6` for Lv 4-20)
  - `maxSlots: number` (default `4`, Lv 16-20 can have `4` with tight multi-color layers or `3` + 1 bonus slot — keep `4` standard across UI, and create real 4-slot tension via layer ordering!)
  - `blocks: Array<Omit<BoardBlock, 'draining'>>`
  - `gates: BoardGate[]`
  - `golemVoxels: Array<Omit<GolemVoxel, 'alive' | 'hp'>>`
  - `tutorialHint?: { blockId: string; gateId: string }` (for Lv 1 glowing arrow!)
  - `tools: { undo: number; melt: number; hint: number }` (default `{ undo: 3, melt: 1, hint: 2 }`)

- **CoreState (`CoreState`)** — must remain clean, JSON-serializable for `window.__GAME_DEBUG__.getState()`:
  - `level: number; maxLevels: number; levelName: string`
  - `status: GameStatus`
  - `score: number; moves: number; combo: number; elapsedSec: number`
  - `rows: number; cols: number; maxSlots: number`
  - `blocks: BoardBlock[]`
  - `gates: BoardGate[]`
  - `cannons: Array<CannonSlot | null>` (fixed length 4)
  - `golemVoxels: GolemVoxel[]`
  - `totalVoxels: number; remainingVoxels: number`
  - `exposedColorCounts: Record<AlchemyColor, number>`
  - `tools: { undo: number; melt: number; hint: number }`
  - `hintMove: { blockId: string; gateId: string; targetR: number; targetC: number } | null`
  - `tutorialActive: boolean`
  - `canUndo: boolean`

- **InteractiveTarget (`InteractiveTarget`)**:
  - `id: string; label: string; x: number; y: number; radius: number`

### 2. Sliding, Draining & Firing Rules (`src/core/simulation.ts`)
- **Collision & Movement**:
  - A block cannot move if `iceCount > 0` or `draining === true`.
  - Orthogonal step movement (`dr = ±1, dc = 0` or `dr = 0, dc = ±1`), respecting `axisLock` (`horizontal` forbids `dr !== 0`, `vertical` forbids `dc !== 0`).
  - A placement `(r, c)` is valid iff all `block.cells` lie inside `[0..rows-1] × [0..cols-1]` and do not overlap any other non-draining block.
  - Provide `getReachablePositions(blockId)` (BFS of single-block orthogonal moves) and `canSlideTo(blockId, targetR, targetC)`.
  - Provide `findMatchingGateAt(block, r, c)`: returns a `BoardGate` if:
    - `gate.color === block.color` and `!gate.locked`
    - At placement `(r, c)`, the block touches `gate.side` (`top`: minRow === 0; `bottom`: maxRow === rows - 1; `left`: minCol === 0; `right`: maxCol === cols - 1)
    - AND the block's footprint projected onto the gate's edge fits completely inside `[gate.start, gate.start + gate.span - 1]` (i.e., `minEdge >= gate.start && maxEdge <= gate.start + gate.span - 1`).
  - Provide `findDrainPath(blockId)`: BFS over reachable positions of `blockId` to find if it can reach ANY position where `findMatchingGateAt` succeeds! Returns `{ gateId, targetR, targetC, path }` or `null`.
- **Draining**:
  - Requires at least 1 empty slot in `cannons` (`cannons.findIndex(c => c === null) !== -1`).
  - Removes block from board immediately (or marks drained), pushes undo snapshot BEFORE draining (undo restores board/golem/cannons/score/moves).
  - Spawns a `CannonSlot` in the first empty slot with `ammo = block.ammo`, `maxAmmo = block.ammo`, `state = 'charging'`, `chargeProgress = 0`.
  - Decrements `iceCount` by 1 on all remaining blocks with `iceCount > 0`.
  - If `block.hasKey`, sets `locked = false` on all locked gates and emits `gate_unlock`.
- **Firing Loop (`tick(dt)`)**:
  - Strictly `dt`-driven (`dt` clamped to `<= 0.05` externally and handled safely for arbitrary `dt`).
  - Also provide `flushAnimations()` (for headless solver / instant resolution): advances all charging cannons to `1.0` and resolves all available cannon shots in deterministic slot order until either `won`, `lost`, or idle waiting!
  - In real-time `tick(dt)`:
    - Charging cannons advance `chargeProgress += dt / 0.32`. Once `>= 1`, `chargeProgress = 1` and they enter `'firing'` or `'waiting'`.
    - Active cannons check if there is an exposed alive voxel matching `cannon.color`. If yes, `state = 'firing'`, count down `fireCooldown -= dt`; when `<= 0`, fire 1 shot (`fireCooldown = 0.085`), destroy the prioritized exposed matching voxel (highest `gz`, then closest to cannon/center), decrement `cannon.ammo`, increment `combo` and `score`, emit `cannon_fire` & `voxel_shatter`.
    - When `cannon.ammo <= 0`, clear the slot (`cannons[slotIndex] = null`), emit `cannon_empty`.
    - If `remainingVoxels === 0`, set `status = 'won'`, emit `level_won`.
    - Else if ALL 4 slots are occupied AND none are `'charging'` AND NO cannon in any of the 4 slots has a matching exposed voxel, set `status = 'lost'`, emit `level_lost`.
- **Actions (`applyAction(actionId: string)`)**:
  - Must support:
    - `slide:<blockId>:<r>:<c>` — moves block (if reachable); if at `(r, c)` it matches an unlocked gate and a slot is free, immediately drains it!
    - `drain:<blockId>:<gateId>` — slides block along BFS path to gate and drains it!
    - `tap_block:<blockId>` — smart one-tap: if `findDrainPath(blockId)` exists and a slot is free, drains it! Otherwise, if the block can slide to a position that opens a drain path for another block or shifts towards open space, slides it 1–2 cells toward the best empty spot.
    - `tool:undo` — consumes 1 undo charge and restores previous snapshot.
    - `tool:melt` — consumes 1 melt charge; unlocks 1 locked gate OR reduces `iceCount` on the most-frozen block to 0!
    - `tool:hint` — consumes 1 hint charge; invokes `computeHintMove(state)` from `src/core/solver.ts` and sets `state.hintMove`!
    - `ui:retry` — resets current level.
    - `ui:next` — loads next level (up to 20).
- **Event Consumption**:
  - `drainEvents(): SimEvent[]` returns and clears pending events so the renderer & audio can trigger particles, beams, screen shake, and sound effects cleanly every frame!
- **Clone / Snapshot**:
  - Provide `cloneForSolver()` or pure functional simulation step in `solver.ts` so 500x × 20 levels = 10,000 simulations run super fast (under 3–5 seconds total!).

### 3. 20 Levels + 500x Headless Solver (`src/core/levels.ts`, `src/core/solver.ts`, `scripts/solve_levels.mjs`)
- **Ammo Exactness Invariant (MUST HOLD FOR ALL 20 LEVELS)**:
  - For every level `1..20` and every `AlchemyColor`, `sum(block.ammo for color) === count(golemVoxels for color)`!
  - Every level's Golem must look like a distinct, symmetrical, appealing chunky 2.5D crystal golem silhouette (head, torso, left/right arms, left/right legs) with 2 to 3 depth layers (`gz = 0, 1, 2`), ranging from ~16 voxels (Lv 1) up to ~48–60 voxels (Lv 16–20)!
- **Difficulty Progression across all 20 levels**:
  - **Lv 1–3**: 5×5 board, 2→3 colors, 0 ice/keys/axisLocks, smooth spatial flow.
  - **Lv 4–10**: 6×6 board, 4 colors, L/T/2×2 polyominoes, Frosted Ice blocks (`iceCount: 1..3`) starting at Lv 5.
  - **Lv 11–15**: 6×6 board, 4 colors, Key & Locked Gates + Axis-Locked Rail blocks + Ice + 3-layer Golems.
  - **Lv 16–20**: 6×6 board, 4 colors, full combo of Ice + Key/Locked Gates + Rail blocks + deep 3-layer Boss Golems where firing wrong colors quickly jams the 4-slot rail!
- **Two-Mode Solver (`src/core/solver.ts`)**:
  1. **Exact / Guided Proof Solver (`proveSolvable(levelDef)`)**: Finds a real winning move sequence (using DFS/Beam search with memoization over `(remainingBlockMask, blockPositionsHash, cannonSlots, remainingVoxels)` — remember that moving non-draining blocks out of the way to clear a path is part of the puzzle!). MUST return `solvable: true` with an explicit verified move sequence for **20 / 20 levels**.
  2. **500x Monte Carlo Realistic Player Simulator (`simulateMonteCarlo(levelDef, runs = 500, seed = 42)`)**:
     - Simulates a realistic human player (bounded rationality: notices exposed colors with realistic probability, picks among currently drainable blocks or slides a blocking piece out of the way, occasionally gets tempted by a clear/easy drainable block whose color isn't exposed yet — causing authentic 4-slot rail jams on harder levels!).
     - Tune level layouts & layer depths so that the **500x win rate per tier** meets the BRIEF targets:
       - **Lv 1–3**: `95% – 100%`
       - **Lv 4–10**: `65% – 80%`
       - **Lv 11–15**: `35% – 55%`
       - **Lv 16–20**: `25% – 40%`
     - **IMPORTANT**: Do NOT fake the win rates with artificial random coin-flip failures! The win rates must emerge genuinely from the real game rules (board congestion + ice/key gating + outer-vs-inner voxel layer exposure vs 4-slot rail capacity) under a consistent, documented human-like player policy across all 20 levels!
  3. **Hint Solver (`computeHintMove(state)`)**: Fast (<15ms) solver usable at runtime when the player taps the Hint lightbulb button!

## Acceptance Criteria & Verification Commands
Before reporting back, you MUST run (from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`):
1. `npx tsc --noEmit` (zero TypeScript errors across `src/core/` — note: keep compatibility or check only `src/core/` if `src/main.ts` still has starter placeholder, OR verify `src/core/` compiles cleanly with `npx tsc --noEmit` — wait: since `src/main.ts` imports `CoreState`, `GameSimulation`, `InteractiveTarget` from `./core/types` and `./core/simulation`, keep those exported names compatible or note in your report if `src/main.ts` will be updated by Worker C; ideally keep `getState()`, `reset(level?)`, `tick(dt)`, `applyAction(actionId)` signatures compatible so `npx tsc --noEmit` passes right away!).
2. `node scripts/solve_levels.mjs` — prints a clean Markdown/JSON table for all 20 levels showing:
   - Level #, Name, Grid, Voxel Count, Block Count, Special Mechanics
   - Exact Solvability (`20/20 PASS`), Min Winning Steps
   - 500x Monte Carlo Win Rate %, Jam Rate %, Avg Moves
   - Tier averages confirming Lv1–3 (95–100%), Lv4–10 (65–80%), Lv11–15 (35–55%), Lv16–20 (25–40%)
   - Saves report to `games/001-alchemy-cannon-jam/qa_report/solver_report.json`
3. Verify zero browser globals in `src/core/` via `python3 ../../qa/check_bundle.py . --source-only` (check specifically that no DOM/browser global error occurs in `src/core/`).
