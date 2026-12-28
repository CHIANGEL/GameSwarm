# Worker v4-UI Spec: BFS Path Slide Animation, Full-Width Symmetrical Mobile Board, 3-Step Interactive Onboarding & Illustrated `?` Rules Modal

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (**Juicy Critter Jam v4**)
- Source of Truth: Read `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v4_polish_onboarding.md` AND the freshly updated `src/core/types.ts`, `src/core/rules.ts`, `src/core/simulation.ts` (commit `2491622`)!
- **STRICT FILE BOUNDARY**: You may ONLY edit:
  - `games/001-alchemy-cannon-jam/src/render/canvasRenderer.ts`
  - `games/001-alchemy-cannon-jam/src/render/primitives.ts` (only if adding helper icons/glyphs for rules cards or `?` icon — keep existing signatures intact!)
  - `games/001-alchemy-cannon-jam/src/main.ts`
  - `games/001-alchemy-cannon-jam/src/debug/debugBridge.ts`
- Do NOT touch `src/core/*` (already 20/20 verified in `2491622`!), `src/audio/*`, or ANY file outside `games/001-alchemy-cannon-jam/`!
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When built, visually inspected in Playwright Chromium across `390×844`, `375×667`, `412×915`, `1280×720`, verified with `check_bundle.py`, `solve_levels.mjs`, and `run_playtest.mjs`, and committed (ZERO transient PNGs in git!), report back via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker v4-UI Done] Path Slide + Full-Width Mobile + Onboarding & Rules Modal Verified' \
    --body '<summary of all 4 v4 upgrades, layout metrics at 390x844, slide telemetry, bundle size, and commit hash>' \
    --json
  ```

## Detailed Engineering Specifications (All 4 Boss Mandates)

### 1. Real BFS Grid Path Slide Animation (`src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/debugBridge.ts`)
- Consume the new BFS waypoints from `SimEvent` (`sand_drain` & `block_moved`):
  - **For `sand_drain` events**:
    - Spawn a concurrent `DrainSlideAnim` entry (supports multiple blocks sliding simultaneously during rapid-tap bursts!):
      - `blockId`, `color`, `cellsLocal`, `ammo`, `hasKey`, `axisLock`, `gateId`, `slotIndex`, `exitSide`, `exitVector`
      - `waypoints: Position[]` (full BFS `ev.path`)
      - `slideSec = ev.slideSec` (`0.15..0.29s` for Tap-to-Slide, `0` for zero-step manual drag release via `drain:<id>:<gateId>:drag`!)
      - `suctionSec = ev.suctionSec` (`0.085s`)
      - `elapsed = 0`, `frameSamples: Array<{ tMs: number; r: number; c: number; phase: 'slide' | 'suction' }>`
    - **Phase 1 (`0 <= elapsed < slideSec`)**:
      - Compute smooth eased progress along the piecewise orthogonal segments `waypoints[0] -> waypoints[1] -> ... -> waypoints[N-1]` (using gentle ease-in-out per total path so corners glide fluidly without snapping or diagonal cutting!).
      - Apply subtle directional **squash & stretch** (`~7%` elongated along active travel axis `horizontal` vs `vertical`!).
      - Draw a **soft glowing fruit-colored path trail / dotted ribbon** along the traversed grid cell centers behind the block so the player's eye instantly tracks the exact cornering path!
      - Play `audio.playSlide()` at slide start (if `slideSec > 0`) and emit the bubbly `sand_pour` smoothie stream right as Phase 2 suction begins!
    - **Phase 2 (`slideSec <= elapsed < slideSec + suctionSec`)**:
      - Smoothly pull the block `~0.42 cells` into `exitVector` toward the colored gate mouth while scaling/squishing seamlessly into the glass pipe mouth + emitting fizzy smoothie particles (`vfx.emitSandStream`)!
    - **Concurrent Rapid-Tap & Clean Undo**:
      - Multiple `DrainSlideAnim` instances render simultaneously with zero input locking!
      - In `main.ts`, manual drag-release directly onto a gate uses `drain:<blockId>:<gateId>:drag` when the block is already dragged to the gate anchor (`anchor.r`/`anchor.c` matches gate, `slideSec = 0`), while `tap_block:<blockId>` uses full BFS `slideSec (150–290ms)`! Wait: what if the player drags from `(1,1)` to `(0,1)` and releases? `drain:<id>:<gateId>` or `slide:`? Look at `simulation.ts` (`2491622`) to see exact `drain:<id>:<gateId>:drag` behavior and wire manual drag-to-gate cleanly so dragged blocks slide smoothly into the pipe mouth without re-running from the start cell!
      - On `reset()` or `tool:undo`, immediately clear all active `DrainSlideAnim` & `MoveSlideAnim` arrays so Undo leaves ZERO visual ghosts!
  - **For `block_moved` events (setup slides without draining)**:
    - Also interpolate smoothly along `ev.path` over `ev.slideSec` (`150–290ms`) with subtle glowing trail instead of straight-line lerping through obstacles!
  - **Telemetry (`window.__GAME_DEBUG__.getSlideAnimTelemetry()`)**:
    - Returns `{ last: { blockId, color, waypoints, waypointCount, durationMs, suctionMs, frameSampleCount, samplePositions, completed } | null, active: Array<{ blockId, phase, progress, r, c }>, totalAnimatedDrains: number }`.
    - Record a frame sample on every `render()` tick while active so Playwright can mathematically prove multi-frame non-teleporting motion along every intermediate waypoint!

### 2. Full-Width Symmetrical Mobile Portrait Layout (`src/render/canvasRenderer.ts` & `debugBridge.ts`)
- **HARD QUANTITATIVE TARGETS AT `390×844` (Playwright WILL assert these!)**:
  - `stageHeightRatio = stageRect.h / viewportH >= 0.37` (target `0.38 – 0.40`, i.e., `322–338 px` tall — keeping the 3D sculpture HUGE & dramatic!)
  - `boardWidthRatio = boardRect.w / viewportW >= 0.85` (target `0.88 – 0.91`, i.e., `344–356 px` wide with symmetric `17–23 px` left/right margins!)
  - `boardHeightRatio = boardRect.h / viewportH >= 0.37` (target `0.38 – 0.41`, creating **1:1 Golden Top-Bottom Symmetry** with the 3D stage!)
  - `overlapCount === 0` (strictly ZERO overlap between `hudRect`, `stageRect`, `dockRect`, `boardRect`, `toolsRect`, and ZERO overlap between any two interactive buttons!)
- **Exact Portrait Vertical Budget (`390×844`)**:
  - **Top HUD (`hudRect`)**: `y: 0..52` (`52px`, `6.2%`). Sleek cream pill bar holding `LVL 1 v`, golden Star + progress bar (`96/96`), and 4 crisp circular wooden buttons on the right: **`?` (Rules)**, **Sound**, **Haptics**, **Restart**.
    - IMPORTANT: Make sure all 4 right-side HUD buttons fit cleanly on `390px` width! Use `36–38px` visual circles (with `22px` hit radius / `44px` comfortable touch target, spaced cleanly with `4–6px` gap) and keep `LVL 1 v` (~`68px`) + compact Star progress bar (~`108px`) nicely balanced so `overlapCount === 0`!
  - **3D Voxel Turntable Stage (`stageRect`)**: `y: 52..378` (`326px` = **`38.6%`** of `844px`!).
    - **Float the Exposed Fruit Chips** (`🍓30 🫐43`) as compact translucent cream pills tucked cleanly along the bottom-left / bottom-right edges **INSIDE `stageRect`** (below the turntable arc rim, zero separate vertical band!).
    - Auto-Rotate Pause/Resume button (`40–44px`) cleanly tucked in top-right corner of `stageRect`.
  - **Compact Wooden 4-Critter Rail (`dockRect`)**: `y: 378..444` (`66px` total including compact `10–12px` bubbly glass conduit connectors seamlessly bridging into the board frame top!).
    - Critter cannons scale crisply inside the `56–60px` high wooden rail so all 4 critters + ammo pills + `100%`/`WAIT`/`↻ TURN` badges look plump, cute, and uncrowded!
  - **Full-Width Symmetrical Fruit Jelly Board (`boardRect`)**: `y: 444..786` (`342px` tall × `346px` wide = **`88.7%` width** × **`40.5%` height**!! Symmetric `22px` left/right margins!).
    - On 6×6 boards, each fruit jelly cell jumps from `35.9px` up to **`~53–55px`** — HUGE, luscious, super easy for thumbs to tap & drag!!
  - **Compact Bottom 3-Tool Shelf (`toolsRect`)**: `y: 786..844` (`58px` tall), 3 glossy circular buttons (`48–50px` diameter, `>= 44px` thumb hitboxes, centered cleanly with safe bottom padding!).
- **Also verify responsiveness on `375×667` (iPhone SE), `412×915`, AND `1280×720` Desktop**:
  - On shorter phones like `375×667` (aspect `0.562`), gracefully compute `boardW = Math.min(w * 0.90, availBoardH)` while ensuring `stageH >= h * 0.37` and `overlapCount === 0`!
  - On Desktop `1280×720`, keep our beloved spacious side-by-side layout (Left Board + Tools, Center Vertical Rail, Right ~48–50% 3D Stage) and cleanly add the `?` button into the top-right HUD bar!
- **Expose `window.__GAME_DEBUG__.getLayoutMetrics()`**:
  - Returns `{ viewportW, viewportH, portrait, hudRect, stageRect, dockRect, boardRect, toolsRect, boardWidthRatio, stageHeightRatio, boardHeightRatio, overlapCount, buttonOverlaps }` (compute `overlapCount` dynamically by checking pairwise AABB intersections of `[hudRect, stageRect, dockRect, boardRect, toolsRect]` and all active HUD/toolbar controls!).

### 3. 3-Step Interactive Spotlight Onboarding + First-Seen Mechanic Micro-Toasts (`src/render/canvasRenderer.ts` & `src/main.ts`)
- **State Machine & Persistence**:
  - Persist `juicy-critter-jam:tutorial_v4_done` in `localStorage` (`try/catch`, memory fallback if storage blocked!).
  - On fresh launch into Lv 1 (when `!tutorialDone`), automatically start interactive tutorial at `step = 1`:
    - **Step 1 (`'load'`)**:
      - Soft warm translucent spotlight overlay (`rgba(74, 44, 42, 0.28)` — subtle, never dark or claustrophobic!) with a bright soft cutout halo highlighting Lv 1 Red Strawberry block (`0`) + top Red gate!
      - Animated hand/pointer indicator smoothly alternating a **Tap ripple** on block `0` and a **curving dashed Drag arrow** from block `0` to the top Red gate!
      - Clean cream-wood floating banner pill (positioned neatly below block `0` or near the middle-top without covering block `0`, the red gate, or the 3D Corgi!):
        - Text: **`1/3 · TAP OR DRAG TO MATCHING GATE!`** (≤ 10 crisp words!)
        - Right-side clickable **`SKIP`** mini-pill (`ui:tutorial_skip`)!
      - Advances to Step 2 the instant the player taps/drags any block to drain!
    - **Step 2 (`'front_fire'`)**:
      - Soft spotlight highlight rings pulsing on the active firing Strawberry Cat cannon + the 3D turntable's golden `±52°` front aiming arc!
      - Floating banner pill: **`2/3 · CANNONS BLAST FRONT CUBES!`** + **`SKIP`**!
      - Advances automatically to Step 3 after `1.8s` of watching the cannon fire (or immediately if the player drains a 2nd block or starts dragging the 3D toy!).
    - **Step 3 (`'rotate_3d'`)**:
      - Animated curved two-way swipe arrows + cute pointer icon sweeping horizontally across the 3D wooden turntable!
      - Floating banner pill: **`3/3 · DRAG 3D TOY TO SPIN BACK COLORS!`** + **`SKIP`**!
      - Completes cleanly (marks `tutorialDone = true`, saves to `localStorage`, pops a brief joyful `YOU GOT IT!` sparkle toast!) the instant the player drags the 3D turntable by `>= 10°` (`0.175 rad`) OR clears Lv 1!
  - **NEVER Blocks Veterans**: Every normal game interaction (tapping/dragging blocks, rotating the 3D toy, clicking `Skip`, opening `?` Rules) works freely at ALL times during Steps 1–3!
  - **First-Seen Mechanic Micro-Toasts** (1-line warm floating pill near board top, non-blocking, auto-fades after `3.8s` or first move, tracked per-mechanic in memory/storage so it shows once on first encounter):
    - First level entered containing `iceCount > 0` (Lv 5): **`MELT ICE BY CLEARING NEARBY BLOCKS!`**
    - First level entered containing `hasKey` / `gate.locked` (Lv 11): **`SLIDE KEY BLOCK OUT TO UNLOCK GATE!`**
    - First level entered containing `axisLock !== null` (Lv 11 — if same level has Key & Rail, show combined **`KEY UNLOCKS GATE · ARROWS SLIDE 1-WAY!`** or queue cleanly, and if entering Lv 8 or Lv 11 specifically make sure each mechanic has a crystal-clear 1-line toast!).
- **Expose `window.__GAME_DEBUG__.getTutorialState()`**:
  - Returns `{ active: boolean; step: 0 | 1 | 2 | 3; stepId: 'done' | 'load' | 'front_fire' | 'rotate_3d'; completed: boolean; skipped: boolean; mechanicToast: string | null }`.

### 4. Permanent HUD `?` Button + Illustrated 4-Card `HOW TO PLAY` Rules Modal (`src/render/canvasRenderer.ts` & `src/main.ts`)
- **Top HUD `?` Button (`ui:rules`)**:
  - Crisp circular wooden button displaying a bold cocoa `?` icon, positioned right beside Sound / Haptics / Restart in the top HUD bar (both Desktop & Mobile, `>= 44px` touch target, zero overlap!).
- **Illustrated `HOW TO PLAY` Modal**:
  - Clicking `?` (or `openRulesModal()`) sets `renderer.rulesOpen = true` and **immediately pauses `sim.tick(dt)` AND 3D auto-rotation AND cannon firing** (zero shots fired, zero elapsedSec drift while reading rules!).
  - Warm cream-wood centered modal (`HOW TO PLAY` title + top-right `×` close orb):
    - **4 Crisp Illustrated Cards** (2×2 grid on Desktop `1280×720`, clean compact 2×2 or 4-row cards on Mobile `390×844` — ZERO text overflow, ZERO overlap, readable with our vector `drawAlchemyLabel` font engine!):
      1. **Card 1 — `1. TAP OR DRAG`**: Mini procedural illustration of a Strawberry jelly block + dashed curved arrow sliding into a red gate + mini Strawberry Cat! Short caption: `SLIDE BLOCKS TO MATCHING GATE`.
      2. **Card 2 — `2. FRONT BLAST`**: Mini illustration of a critter firing into a glowing golden front arc `±52°` + 4-slot bar! Short caption: `HITS FRONT CUBES ONLY!`.
      3. **Card 3 — `3. SPIN 360°`**: Mini illustration of a wooden turntable with curved `↻` double-arrow spin! Short caption: `DRAG 3D TOY TO AIM BACK`.
      4. **Card 4 — `4. SPECIALS`**: Mini procedural illustrations of Ice (`drawIceOverlay`), Key (`drawKeyBadge`), Rail arrows, + Undo / Melt / Hint icons! Short caption: `ICE · KEY · RAIL · TOOLS`.
    - **Bottom Buttons**:
      - **`REPLAY TUTORIAL`** (`ui:replay_tutorial`): closes rules modal, resets tutorial (`completed = false, step = 1`), loads Level 1 so the player experiences the full 3-step interactive onboarding again!
      - **`GOT IT!`** (`ui:close_rules`): closes rules modal and resumes the exact paused game seamlessly!
    - Also closes cleanly on clicking outside the modal backdrop OR pressing **`Escape`** key!
- **Expose on `window.__GAME_DEBUG__`**:
  - `openRulesModal: () => void`
  - `closeRulesModal: () => void`
  - `isRulesOpen: () => boolean`
  - `getTutorialState: () => TutorialState`
  - `getSlideAnimTelemetry: () => SlideAnimTelemetry`
  - `getLayoutMetrics: () => LayoutMetrics`

## Mandatory Self-Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npm run build` — 0 errors, `dist/` `< 1.0 MB`!
2. `python3 ../../qa/check_bundle.py .` — `PASSED (0 errors, 0 warning(s))`!
3. `node scripts/test_core.mjs && node scripts/solve_levels.mjs` — 100% PASS, 20/20 solver unchanged!
4. `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — BOTH `1280×720` and `390×844` PASS with 0 console/page/network errors!
5. Run a quick Chromium SwiftShader verification checking ALL 4 v4 upgrades & visually inspecting your own screenshots (in gitignored `test-results/`):
   - `390×844` `getLayoutMetrics()` → `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `overlapCount === 0`! Also verify `375×667`, `412×915`, `1280×720` have `overlapCount === 0`!
   - Tap-to-Slide multi-turn path (`getSlideAnimTelemetry()`) → `waypointCount >= 2`, `150 <= durationMs <= 290`, `frameSampleCount >= 4` (proving genuine multi-frame sliding, NOT teleporting!), rapid consecutive taps work cleanly!
   - Lv 1 3-step interactive onboarding (`getTutorialState()`) → Step 1 → Step 2 → Step 3 → completed, plus `Skip` button works!
   - `?` Rules Modal → opens cleanly on both `1280×720` and `390×844`, pauses firing/rotation while open (0 voxels lost while open!), `Got It!` & `Escape` resume cleanly, `Replay Tutorial` jumps to Lv 1 Step 1!
6. Commit cleanly inside `games/001-alchemy-cannon-jam/` (ZERO transient PNGs committed!) and report back via `orca orchestration send`.
