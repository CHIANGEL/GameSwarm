# Worker 3D-Core Spec: Dense 3D Multi-Layer Voxel Sculptures (80–520+ Voxels), 360° Turntable Front-Face Firing & 500x Solver

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (**Juicy Critter Jam v3**)
- Goal: Upgrade the pure-TS core engine from small 2.5D front-layered patches (17–58 voxels) into **TRUE 3D dense solid multi-layer voxel sculptures (80–120 voxels on Lv 1–3 scaling up to 400–520+ voxels on Lv 17–20)** placed on a **360° rotatable turntable** with **STRICT front-facing exposure firing (NO shooting through the back!)**, while preserving 100% solvability across all 20 levels and our healthy 4-tier 500x Monte Carlo difficulty curve!
- **STRICT FILE BOUNDARY**: You may ONLY create/edit files inside:
  - `games/001-alchemy-cannon-jam/src/core/` (`types.ts`, `sculptures3d.ts` [NEW], `levels.ts`, `rules.ts`, `simulation.ts`, `solver.ts`, `board.ts` if needed)
  - `games/001-alchemy-cannon-jam/scripts/` (`solve_levels.mjs`, `test_core.mjs`, `load_core.mjs`)
- Do NOT touch `src/render/*`, `src/audio/*`, `src/main.ts`, `src/debug/*`, or ANY file outside `games/001-alchemy-cannon-jam/`!
- **ZERO THREE.JS / DOM IN `src/core/`**: `src/core/` MUST remain 100% pure TypeScript with ZERO imports of `three`, `window`, `document`, `HTMLCanvasElement`, or `AudioContext` so `check_bundle.py` and pure Node.js `solve_levels.mjs` pass cleanly!
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When done, tested, and verified, commit your core changes inside `games/001-alchemy-cannon-jam/` and report to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker 3D-Core Done] 20 Dense 3D Sculptures + Front-Face Firing + 500x Solver Verified' \
    --body '<summary of voxel counts Lv1..20, front/back firing test, solver 20/20 + 4-tier rates>' \
    --json
  ```

## Detailed Core Architecture Specification

### 1. Updated Core Types (`src/core/types.ts`)
Keep ALL existing exported names and properties compatible (`AlchemyColor`, `GameStatus`, `GateSide`, `AxisLock`, `Position`, `HintMove`, `DrainPath`, `BoardBlock`, `BoardGate`, `CannonSlot`, `GolemVoxel`, `SimEvent`, `LevelDef`, `CoreState`, `InteractiveTarget`, `CoreActionResult`) and extend cleanly for 3D turntable gameplay:
- On `GolemVoxel`:
  - `id: string; gx: number; gy: number; gz: number` (integer 3D lattice coordinates centered around `(0, gy, 0)` or `0..W-1, 0..H-1, 0..D-1`)
  - `color: AlchemyColor`
  - `alive: boolean; hp: number`
  - `layer: number` (`0` = innermost core, `1` = mid shell, `2+` = outer skin)
  - `part: 'head' | 'torso' | 'arm_l' | 'arm_r' | 'leg_l' | 'leg_r' | 'core' | 'ear' | 'accent' | 'base'` (helps the 3D renderer optionally apply subtle visual shading like rosy cheeks / glossy icing / wooden base trim without altering gameplay color!)
  - `accent?: 'eye' | 'nose' | 'cheek' | 'cherry' | 'flame' | 'sprinkle' | 'bill' | null` (optional pure-visual decorative flag on a few surface voxels so the 3D Corgi/Cupcake/Sundae/Cake/Duck/Dino/LuckyCat looks instantly adorable & recognizable while keeping its gameplay `color`!)
- On `LevelDef`:
  - `sculptureTheme: 'corgi' | 'cupcake' | 'sundae' | 'pineapple' | 'cake' | 'duck' | 'dino' | 'luckycat'`
  - `bounds3d: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }`
  - `fireInterval: number` (seconds per shot: ~`0.048s` on Lv 1–3 scaling down to ~`0.030s` on Lv 17–20 = **21–33 shots/sec**!)
- On `CoreState`:
  - Keep ALL existing fields (`level`, `maxLevels`, `levelName`, `status`, `score`, `moves`, `combo`, `elapsedSec`, `rows`, `cols`, `maxSlots`, `initialBlockCount`, `hintsUsed`, `undosUsed`, `meltsUsed`, `maxCombo`, `idleSinceHitSec`, `efficiencyBonus`, `starsEarned`, `blocks`, `gates`, `cannons`, `golemVoxels`, `totalVoxels`, `remainingVoxels`, `exposedColorCounts`, `tools`, `hintMove`, `tutorialActive`, `canUndo`).
  - ADD:
    - `sculptureTheme: LevelDef['sculptureTheme']`
    - `bounds3d: LevelDef['bounds3d']`
    - `turntableAngle: number` (radians in `[0, 2π)`, `0` = sculpture front `+Z` facing the cannons)
    - `autoRotate: boolean` (default `true`)
    - `autoRotateSpeed: number` (radians/sec, default `20 * Math.PI / 180` ≈ `0.349066`)
    - `autoRotateResumeIn: number` (countdown seconds after manual drag before auto-rotate resumes, default `0`)
    - `frontFacingColorCounts: Record<AlchemyColor, number>` (exposed voxels currently inside the front firing cone at `turntableAngle`!)
    - `needsRotate: boolean` (`true` when at least 1 waiting cannon has `exposedColorCounts[c.color] > 0` AND `frontFacingColorCounts[c.color] === 0`!)
- Export `export interface Voxel3DStats`:
  `{ total: number; remaining: number; exposedByColor: Record<AlchemyColor, number>; frontFacingByColor: Record<AlchemyColor, number>; turntableAngle: number; autoRotate: boolean; needsRotate: boolean }`

### 2. High-Density Procedural 3D Voxel Sculptures (`src/core/sculptures3d.ts` + `src/core/levels.ts`)
Build **recognizably cute, plump, solid, multi-layer 3D voxel sculptures** across all 20 levels with strictly escalating voxel density:
- **Chapter 1 (Lv 1–3 · Onboarding)**: **80 – 120 voxels**
  - Lv 1 (`Berry Pup`, `corgi`): **~88–96 voxels** (cute chunky 3D Corgi with upright ears, snout, body, stubby legs & tail!)
  - Lv 2 (`Twin Cupcake`, `cupcake`): **~100–110 voxels** (3D fluted cupcake with swirled frosting mound & cherry!)
  - Lv 3 (`Kiwi Corgi`, `corgi`): **~112–120 voxels** (3-color 3D Corgi!)
- **Chapter 2 (Lv 4–8 · Expansion)**: **140 – 220 voxels**
  - Lv 4–6 (`Honey Paws` / `Frosty Cone` / `Mint Parfait`, `sundae`): **144 – 184 voxels** (3D layered rainbow ice-cream sundae cup with scoops, wafer & cherry!)
  - Lv 7–8 (`Berry Swirl` / `Mango Float`, `pineapple`): **196 – 220 voxels** (3D plump pineapple house with leafy crown & cozy window!)
- **Chapter 3 (Lv 9–12 · Intermediate)**: **230 – 300 voxels**
  - Lv 9–12 (`Chilly Tart` / `Sunny Layer` / `Candle Wish` / `Creamy Crown`, `cake`): **236 – 300 voxels** (3D two-tier birthday cake with dripping frosting edge & tall voxel candles on top!)
- **Chapter 4 (Lv 13–16 · Hard)**: **310 – 380 voxels**
  - Lv 13–16 (`Berry Duckling` / `Mango Quack` / `Splashy Pond` / `Bubble Bath`, `duck`): **312 – 380 voxels** (3D chunky bath rubber duck with rounded head, orange bill, side wings, tail & bubble base!)
- **Chapter 5 (Lv 17–20 · Endgame Giants)**: **400 – 520+ voxels**
  - Lv 17–18 (`Berry Rex` / `Kiwi Stego`, `dino`): **408 – 448 voxels** (3D chubby toy dinosaur with round belly, dorsal spine plates, cute snout & tail!)
  - Lv 19–20 (`Sunny Lucky` / `Grand Cat`, `luckycat`): **472 – 520 voxels** (3D giant chunky Lucky Cat with raised beckoning paw, pointed ears, collar bell & round cushion!)

**CRITICAL SCULPTURE COLORING & PUZZLE COUPLING DESIGN**:
1. **Keep the 20 Klotski Board Puzzles!** Reuse the proven 5×5 (Lv 1–3) & 6×6 (Lv 4–20) board layouts, polyominoes, ice counts, keys, locked gates, and horizontal/vertical rail blocks from `levels.ts` (or lightly tune only if needed to preserve exact 4-tier win rates!).
2. **Onion-Layer + Directional Face Coloring**:
   - Assign every 3D voxel an integer `depthFromSurface` (`0` = outermost skin, `1` = 2nd shell, `2+` = inner core) computed via 3D BFS inward from the exterior!
   - Color the **outermost surface (`depth === 0`)** and **inner layers (`depth >= 1`)** using the level's color sequence so that:
     - **Directional Variety**: On multi-color levels, distinct faces (front `+Z`, right `+X`, back `-Z`, left `-X`) carry coherent color patches (e.g., on Lv 1, front & left outer shell has a prominent Strawberry patch while back & inner core has Blueberry — so at `theta = 0` Strawberry fires immediately, and rotating to `theta = π` reveals Blueberry on the back face!).
     - **Onion-Peeling Dependency**: For harder levels (Lv 4–20), keep 1–2 colors genuinely **buried in deeper layers (`depth >= 1`)** at level start (0 exposed on the outer skin initially!) so the **exact same 4-slot strategic order constraint** creates real puzzle tension and authentic 4-slot jams when players drain buried colors too early!
3. **100% Exact Ammo Conservation Invariant (STRICTLY ENFORCED)**:
   - For EVERY level `1..20` and EVERY `color ∈ {red, green, blue, amber}`:
     `sum(block.ammo for blocks of color) === count(golemVoxels of color)`!
   - Distribute each color's total voxel count cleanly across the board blocks of that color (proportional to block cell count, e.g. 16–54 ammo per block, every block having `ammo >= 8`).
   - Verify no color appears on the board without matching voxels, and no voxel color lacks matching board blocks!

### 3. Strict Front-Face Exposure & Firing Rules (`src/core/rules.ts` & `simulation.ts`)
- **6-Direction Exterior Exposure (O(1) lookup via dense 3D grid index)**:
  - A surviving voxel at `(gx, gy, gz)` is **exposed** (`exposedMask !== 0`) iff at least one of the 5 reachable neighbors `(+Z, -Z, +X, -X, +Y)` is NOT alive. (Bottom `-Y` sits on the wooden turntable so it isn't an exposed face unless top/sides are gone; actually if a floating voxel only has `-Y` open after everything beneath it shatters, allow any of the 5 directions OR fallback so no voxel can ever become permanently untargetable! Specifically: if a voxel has NO living neighbor in `+Z`, `-Z`, `+X`, `-X`, or `+Y`, it is exposed; and every finite 3D shape ALWAYS has exposed voxels on `+Y` or sides!).
  - Maintain `exposedColorCounts` incrementally (exact count of alive exposed voxels per color across ALL faces — independent of rotation!).
- **Strict Front-Facing Cone Check (`isFrontFacing(voxelIndex, theta)`)**:
  - Cannons sit along the world `+Z` side facing the turntable center `(cx, cy, cz)`.
  - Rotating the sculpture around `+Y` by `theta` maps local vector `(vx, vy, vz)` to world `(vx*cos(theta) + vz*sin(theta), vy, -vx*sin(theta) + vz*cos(theta))`.
  - Compute `cosT = Math.cos(theta)`, `sinT = Math.sin(theta)` and `FRONT_COS = Math.cos(52 * Math.PI / 180)` (`≈ 0.615661475`).
  - An exposed alive voxel `i` is **front-targetable at `theta`** iff:
    1. Any open horizontal face `(nx, nz) ∈ {(0,1), (0,-1), (1,0), (-1,0)}` of voxel `i` satisfies:
       `worldNz = -nx * sinT + nz * cosT >= FRONT_COS`
    2. OR its top face (`+Y`) is open AND its rotated horizontal position relative to the sculpture's `(cx, cz)` center lies on the front side (`rotZ = -(gx - cx) * sinT + (gz - cz) * cosT >= 0.05`) AND it has no alive voxel directly blocking it toward `+Z` in the front half — wait: even cleaner and 100% immune to back-face leakage:
       - If a voxel is strictly on the back half (`rotZ < -0.25`) AND has NO open horizontal face with `worldNz >= FRONT_COS`, it is **STRICTLY NOT front-targetable**!
       - If a voxel has its `+Y` top face open AND `rotZ >= 0` (on the front half of the sculpture facing the cannons!), it IS front-targetable!
       - **CRITICAL CHECK**: What if only 1 last voxel remains at the very center `(cx, cz)` with `rotZ === 0`? All 4 of its horizontal faces are open, so whichever horizontal face points closest to `+Z` ALWAYS satisfies `worldNz >= Math.cos(45°) = 0.707 >= 0.6157`! Therefore, **every exposed voxel on the entire sculpture is guaranteed to enter the front firing cone as `theta` sweeps `[0, 2π)`** — ZERO unreachable voxels, AND ZERO back-face shooting!!
  - Maintain `frontFacingColorCounts` accurately whenever `turntableAngle` changes or a voxel shatters!
- **Turntable Auto-Rotation in `Engine.advance(dt)`**:
  - When `seconds !== undefined` (real-time gameplay tick):
    - If `s.autoRotateResumeIn > 0`: decrement `s.autoRotateResumeIn = Math.max(0, s.autoRotateResumeIn - dt)`.
    - Else if `s.autoRotate`: advance `s.turntableAngle = normalizeAngle(s.turntableAngle + s.autoRotateSpeed * dt)` and recompute `frontFacingColorCounts`!
  - **Firing Rule**:
    - A ready cannon (`state !== 'charging'`) fires ONLY when `s.frontFacingColorCounts[cannon.color] > 0` AND `cannon.fireCooldown <= EPSILON`!
    - Target priority among front-targetable matching voxels: pick the voxel with the highest world Z (`rotZ`), breaking ties by closest `|rotX|` to cannon slot X and highest `gy` — so cannons visibly peel the exact front-most face facing them like a 3D laser/bubble blaster!!
    - Shot interval = `def.fireInterval` (`0.048s` down to `0.030s`, **21–33 shots/sec**!).
  - **4-Slot Jam vs Needs-Rotate Rule**:
    - If a ready cannon has `frontFacingColorCounts[c.color] === 0` AND `exposedColorCounts[c.color] > 0`:
      - It stays `state = 'waiting'` and `s.needsRotate = true` — it does **NOT** trigger `status = 'lost'` because rotating the turntable brings its target into the front firing cone!
    - `status = 'lost'` (`level_lost`) triggers ONLY when ALL `maxSlots` (4) slots are occupied by ready cannons AND **for EVERY cannon on the rail, `exposedColorCounts[c.color] === 0`** (truly buried/impossible even with 360° rotation!).
    - `slot_jam_warn` triggers when `maxSlots - 1` (3) slots are occupied by genuinely buried cannons (`exposedColorCounts[c.color] === 0`), preventing false jam alarms while a cannon is simply waiting for rotation!
  - **Headless Solver (`flushAnimations()` / `advance()` with `seconds === undefined`)**:
    - In instant solver flush mode (`seconds === undefined`), the solver assumes the player can freely rotate the turntable to any angle, so ready cannons fire against `exposedColorCounts` (any exterior face across 360°)! That keeps the 500x Monte Carlo solver super fast (< 3 seconds for 10,000 games!) and 100% mathematically sound!
- **New `GameSimulation` Methods**:
  - `setTurntableAngle(rad: number, pauseAutoSec = 0): void` (normalizes angle, updates `frontFacingColorCounts` & `needsRotate`, sets `autoRotateResumeIn = Math.max(autoRotateResumeIn, pauseAutoSec)`)
  - `rotateTurntableBy(deltaRad: number): void` (convenience wrapper calling `setTurntableAngle(angle + deltaRad, 1.8)`)
  - `setAutoRotate(enabled: boolean): void`
  - `get3DVoxelStats(): Voxel3DStats`
  - Also keep `applyAction('ui:autorotate')` toggling `autoRotate` cleanly!

### 4. Verification Requirements (`scripts/solve_levels.mjs` & `scripts/test_core.mjs`)
Before reporting back, run (from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`):
1. `node scripts/solve_levels.mjs`:
   - Prints table of all 20 levels showing: Level #, Name, Theme, Grid, **3D Voxel Count** (verifying Lv1–3 80–120, Lv4–8 140–220, Lv9–12 230–300, Lv13–16 310–380, Lv17–20 400–520+), Blocks, Mechanics, Exact Proof (`20/20 PASS`), Min Steps, 500x Win Rate, Jam Rate, Stuck (`0`).
   - Verifies 4-tier 500x win rates meet the healthy curve:
     - Lv 1–3: `95% – 100%`
     - Lv 4–10: `65% – 80%`
     - Lv 11–15: `35% – 55%`
     - Lv 16–20: `25% – 40%`
   - Writes `qa_report/solver_report.json`.
2. `node scripts/test_core.mjs`:
   - Verifies ammo conservation across all 20 levels (`sum(block.ammo[c]) === count(voxels[c])`).
   - **Explicit Front vs Back Rotation Unit Test**: Verifies that on a level with asymmetric front/back exposed colors, setting `turntableAngle` so a color is strictly on the back (`180°` away) causes **0 shots fired** when ticked with `autoRotate = false`, while rotating it to the front (`0°`) immediately fires and shatters voxels!
   - Verifies `needsRotate === true` does NOT false-trigger `level_lost`, while 4 truly buried cannons DO trigger `level_lost`!
   - Verifies `src/core/` has ZERO `three` or browser global references via `python3 ../../qa/check_bundle.py . --source-only` (note: check `src/core/` specifically passes `tsc` even before Worker 3D-Renderer updates `canvasRenderer.ts` — keep `CoreState` and `GolemVoxel` backward-compatible so `npx tsc --noEmit` STILL passes right away!).
