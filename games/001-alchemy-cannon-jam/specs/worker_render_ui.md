# Worker C Spec: 2.5D Interactive Canvas Renderer, Dual-Layout UI, Input, Debug Bridge & Playtest Integration

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (Alchemy Cannon Jam / 魔药流沙炮台)
- **STRICT FILE BOUNDARY**: You may ONLY edit/create:
  - `games/001-alchemy-cannon-jam/src/render/canvasRenderer.ts`
  - `games/001-alchemy-cannon-jam/src/debug/debugBridge.ts`
  - `games/001-alchemy-cannon-jam/src/main.ts`
  - `games/001-alchemy-cannon-jam/index.html`
- Do NOT edit `src/core/*`, `src/audio/synth.ts`, `src/render/theme.ts`, `src/render/primitives.ts`, `src/render/particles.ts`, or ANY file outside `games/001-alchemy-cannon-jam/`!
- **Visual Reference**: MUST read `games/001-alchemy-cannon-jam/concept_art/mockup_gameplay.jpg`, `key_art.jpg`, and `asset_sheet.jpg` before writing the renderer so the live game genuinely matches the approved Dark Slate Alchemical Workshop × Warm Brass × Luminous Crystal Voxel Golem aesthetic!
- **Environment**: Before running `node`/`npm`/`npx`, always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When done and all builds/tests pass, report back to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker C Done] Renderer + UI + Debug Bridge + Playtest Verified' \
    --body '<summary of build size, check_bundle, and run_playtest results>' \
    --json
  ```

## Existing Modules You MUST Integrate (Read Them First!)
1. `src/core/types.ts` & `src/core/simulation.ts`:
   - Instantiate `new GameSimulation(1, 20)` (or `new GameSimulation()` which defaults to `LEVELS.length = 20`). **IMPORTANT**: Replace the starter's `new GameSimulation(1, 15)`!
   - Read `sim.getState()`, `sim.drainEvents()`, `sim.getReachablePositions(blockId)`, `sim.findDrainPath(blockId)`, `sim.findMatchingGateAt(block, r, c)`, `sim.applyAction(actionId)`, `sim.tick(dt)`, `sim.reset(level)`.
   - Notice `state.hintMove`: `{ blockId, gateId, targetR, targetC }`. An empty `gateId` (`""`) means a setup slide to `(targetR, targetC)` (occurs on Lv 11, 14, 19, 20); non-empty `gateId` means slide/drain into that gate!
2. `src/audio/synth.ts` (`ProceduralAudio`):
   - Trigger the matching sound on every `SimEvent` drained from `sim.drainEvents()`:
     - `block_moved` → `audio.playSlide()`
     - `sand_drain` → `audio.playSandPour(0.32)`
     - `cannon_charged` → `audio.playCannonReady()`
     - `cannon_fire` → `audio.playCannonShot(ev.combo)`
     - `voxel_shatter` → `audio.playVoxelShatter(ev.combo)`
     - `ice_melt` → `audio.playIceMelt()`
     - `gate_unlock` → `audio.playKeyUnlock()`
     - `slot_jam_warn` → `audio.playSlotWarn()`
     - `level_won` → `audio.playWin()`
     - `level_lost` → `audio.playLose()`
   - Also play `audio.playToolUse()` when Undo/Melt/Hint succeeds, and wire the HUD Mute toggle to `audio.toggleMute()`.
3. `src/render/theme.ts`, `src/render/primitives.ts`, `src/render/particles.ts`:
   - Reuse EVERY high-craft primitive already built by Worker B:
     - `WORKSHOP`, `ALCHEMY_PALETTE`, `ThemeColorKey`
     - `drawRoundedRect`, `drawAlchemyLabel`, `drawAlchemyRune`, `drawCrystalTile`, `drawIceOverlay`, `drawKeyBadge`, `drawPadlockBadge`, `drawBrassFrame`, `drawGlassPipe`, `drawAlchemyCannon`, `drawIsoVoxel`
     - `VfxPool` (`emitSandStream`, `emitVoxelShatter`, `emitIceBurst`, `emitKeyBurst`, `emitVictoryBurst`, `emitBeam`, `emitPopup`, `update`, `render`, `clear`)

## Detailed Design & Polish Requirements

### 1. Dual-Orientation Responsive Layout (`src/render/canvasRenderer.ts`)
Must look super crisp, balanced, and uncrowded with ZERO overlapping text/buttons at BOTH:
- **Mobile Portrait** (`390×844` and any aspect ratio `width / height < 1.05`): Vertical stack faithful to `mockup_gameplay.jpg`:
  - **Top HUD Bar** (~56–62px height):
    - Left: Sleek brass-rimmed `LVL 1` pill (clickable to open compact Level Selector 1–20!).
    - Center: Segmented Armor Progress Bar showing remaining color distribution of the Golem + circular glowing target reticle icon (`remaining/total`).
    - Right: Clean circular Mute button (speaker icon) + Restart button (curved arrow icon).
  - **Upper Stage (~28% height)**: Floating 2.5D Isometric Crystal Voxel Golem!
    - Render all alive `state.golemVoxels` back-to-front in isometric painter's order (sort by `gx + gz` or `gy - gx + gz` so `gz=0` is behind `gz=1` behind `gz=2`, and lower `gy` behind higher `gy`).
    - Render a glowing obsidian visor with two luminous cyan/gold eyes on the Golem's `head` voxels so it has the charming chunky robot-golem personality from `mockup_gameplay.jpg` & `key_art.jpg`!
    - Subtle ambient floating bob (`Math.sin(t * 2.2) * 4`) + hit-recoil micro-shake when struck!
    - Exposed voxels (`!hasVoxelAt(gx, gy, gz+1)`) use `drawIsoVoxel(..., { exposed: true })`; occluded inner voxels use `{ exposed: false }` so the player immediately sees which armor colors are exposed!
    - Subtle floating color-pip indicator or glow around exposed armor colors (never cluttered!).
  - **Middle Rail (~13% height)**: Horizontal **Warm Brass Rail** with 4 recessed mounting cradles (`slot 0..3`).
    - Occupied slots render `drawAlchemyCannon(...)` aimed smoothly toward its `lastTargetVoxelId` (or the Golem center), with recoil kickback decay, charge fill, ammo badge, and `crowded` warning pulse when ≥3 slots occupied & waiting!
    - Empty slots show subtle dark recessed brass sockets so the 4-slot capacity limit is immediately legible!
    - Curved translucent **Glass Conduit Pipes** (`drawGlassPipe`) visually connecting the board's gates up to the rail (showing active sand fill `0% -> 100%` during `charging` and `100%` badge when full, and `isLocked` padlock on locked gates!).
  - **Lower Board (~43% height)**: Centered square `rows × cols` recessed slate board wrapped in `drawBrassFrame(...)`.
    - Recessed alternating dark slate cells (`#182336` / `#1D2A40`) with subtle inner bevel.
    - Colored glass conduit gate mouths protruding seamlessly from the brass frame edges (`top/bottom/left/right`) using `drawGlassPipe` stubs + `drawPadlockBadge` when `gate.locked`.
    - Each `BoardBlock` rendered with connected `drawCrystalTile(...)` (compute `connectTop/Bottom/Left/Right` from `block.cells` so L/T/2×2 blocks fuse seamlessly!), centered alchemy runes, small clean ammo pill badge on the block (e.g. `4` shots) so players can plan strategically, `drawIceOverlay` if `iceCount > 0`, `drawKeyBadge` if `hasKey`, and crisp subtle rail arrows (`◄ ►` or `▲ ▼`) if `axisLock` is set!
    - Smooth visual interpolation when a block slides (`lerp` visual position toward logical `(r, c)`), and live pixel offset while the player drags a block!
  - **Bottom Toolbar (~10% height, ~74px)**: Compact dark slate dock with 3 circular brass-rimmed buttons matching `mockup_gameplay.jpg`:
    - `Undo` (curved back-arrow icon + red/amber count badge `state.tools.undo`)
    - `Melt` (wrench/flame icon + count badge `state.tools.melt`)
    - `Hint` (lightbulb icon + count badge `state.tools.hint`)

- **Desktop Landscape** (`1280×720` and any aspect ratio `width / height >= 1.05`): Workshop side-by-side layout inspired by `key_art.jpg`!
  - **Top HUD Bar** (~56px height): Full-width sleek header (`LVL 1 · Ruby Spark` pill on left, Armor Progress Bar + Score/Combo center, Mute + Restart on right).
  - **Left Zone (~50% width)**: Generously sized ornate Brass Sliding Board + 3 circular tool buttons neatly docked below it (plenty of breathing room, never clipped!).
  - **Center Bridge (~14% width)**: Vertical **Warm Brass Rail** holding the 4 Alchemy Cannon cradles stacked vertically (`slot 0..3`), barrels pointing right toward the Golem, with glowing Glass Conduit Pipes curving smoothly from the board edge into the cannons!
  - **Right Zone (~36% width)**: Dramatic, large 2.5D Isometric Crystal Voxel Golem levitating above an engraved circular glowing alchemy rune pedestal, with exposed-color chips subtly listed beneath the pedestal so desktop players can plan moves effortlessly!

### 2. Visual Onboarding & Hints (Zero Wall-of-Text!)
- **Level 1 (`state.tutorialActive && state.level === 1 && state.moves === 0`)**:
  - Draw a luminous pulsing dashed curved arrow from the tutorial red block directly into the top red glass gate, plus a gentle pulsing halo around the block and gate!
  - Zero paragraphs of text — pure visual 3-second comprehension!
- **Active Hint (`state.hintMove`)**:
  - Draw a bright golden pulsing outline around `hintMove.blockId` and an animated glowing arrow pointing to `hintMove.gateId` (if non-empty) or to the target grid cell `(hintMove.targetR, hintMove.targetC)` (if `gateId === ''`)!

### 3. Tactile Dual Input: Drag-to-Slide AND Smart One-Tap (`src/main.ts`)
- **Pointer Dragging**:
  - `pointerdown` on a movable block (`iceCount === 0`) captures pointer, computes `sim.getReachablePositions(block.id)`, and lets the player drag smoothly cell-by-cell along valid adjacent reachable grid cells!
  - While dragging, show a subtle translucent ghost highlight of reachable cells and highlight any matching unlocked gate the block can snap into!
  - If the dragged block moves onto a valid cell touching a matching unlocked gate (or is dragged slightly outward into that gate's direction!), trigger `sim.applyAction('drain:' + block.id + ':' + gate.id)` immediately!
  - If released after moving to a new reachable cell `(r, c)`, trigger `sim.applyAction('slide:' + block.id + ':' + r + ':' + c)`!
- **Smart Click / Tap (pointer moved `< 10px`)**:
  - Clicking/tapping a block triggers `sim.applyAction('tap_block:' + block.id)` — which automatically slides & drains the block if it has a clear path to a matching gate, or makes a smart slide move to clear space!
  - Clicking/tapping HUD buttons (`Mute`, `Restart`, `LVL` selector toggle) or Toolbar buttons (`Undo`, `Melt`, `Hint`) or Win/Lose overlay buttons (`NEXT LEVEL`, `RETRY`) works with crisp hit-testing!
- **Clean Overlays**:
  - **Victory Overlay (`status === 'won'`)**: Translucent blurred dark vignette card with brass border, `VICTORY!`, level name, Score, Moves, big glowing emerald `NEXT LEVEL` button (or `PLAY AGAIN` on Lv 20) and `REPLAY` button.
  - **Slot Jam / Defeat Overlay (`status === 'lost'`)**: Warm-amber/ruby brass card: `RAIL JAMMED!`, concise 1-line subtitle (`All 4 cannon slots full — try a different order!`), big glowing `RETRY` button + `UNDO` button (if `canUndo`).
  - **Level Select Drawer** (toggled by clicking `LVL` pill): Clean 5×4 grid of levels `1..20` with saved completion stars (`localStorage` wrapped in `try/catch`!).

### 4. `window.__GAME_DEBUG__` Contract (`src/debug/debugBridge.ts`)
Must work seamlessly with `../../qa/run_playtest.mjs` (which calls `getState()`, `getInteractiveTargets()`, and `page.mouse.click(pick.x, pick.y)` for 6–8 steps!):
- `version`: `'1.0'`
- `getState()`: returns `sim.getState()`
- `getInteractiveTargets()`: returns screen-pixel `{ id, label, x, y, radius }` targets in **smart priority order**:
  - When `status === 'playing'`:
    - First prioritize movable blocks that currently have a valid drain path AND match an exposed Golem color (`tap_block:<id>`), positioned at the exact screen pixel center of that block!
    - Then other movable blocks that can drain or slide.
    - (Do NOT put `ui:retry` or `Mute` first so automated playtest clicks real game blocks and advances game state cleanly!)
  - When `status === 'won'`: return the `NEXT LEVEL` button's exact screen coordinates (`ui:next`).
  - When `status === 'lost'`: return the `RETRY` button's exact screen coordinates (`ui:retry`).
- `loadLevel(level: number)`: loads level `1..20` and clears VFX pool.
- `resetLevel()`: resets current level and clears VFX pool.

### 5. CrazyGames / Poki Technical Compliance Checklist
- `index.html`: Zero external fonts/CDN, `touch-action: none; user-select: none;`, relative `./src/main.ts`.
- `src/main.ts`:
  - `dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05)` strictly enforced.
  - `visibilitychange`, `blur`, `focus`, `pagehide` wired to `audio.setAutoMuted(...)`.
  - `localStorage` strictly wrapped in `try/catch`.
  - Screen shake decays smoothly with `dt`.
  - When consuming `sim.drainEvents()`, map grid/voxel/cannon/gate coordinates accurately to screen pixels via renderer coordinate helpers so sand streams, laser beams, voxel shatters, and `+12` popups hit the EXACT right spots!

## Mandatory Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npm run build` (runs `tsc --noEmit && vite build`) — MUST pass with 0 errors and total `dist/` size `< 2 MB`!
2. `python3 ../../qa/check_bundle.py .` — MUST print `RESULT: PASSED (0 errors, 0 warning(s))`!
3. `node ../../qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — MUST pass BOTH desktop (`1280x720`) and mobile (`390x844`) with 0 console errors, 0 page errors, 0 failed requests, AND real state progression (`moves > 0` / `score > 0` / `remainingVoxels < totalVoxels` or level advanced)!
4. Also run `node scripts/solve_levels.mjs` once so `qa_report/solver_report.json` is freshly generated in `games/001-alchemy-cannon-jam/qa_report/`.
