# Worker C Spec: Renderer Integration, Seamless Drag/Backtrack Controls, Junction Preview, Overlays, Debug Bridge & Build Verification

## Role & Ownership
You are Worker C (`codex`, `gpt-6.3-astra`, `max`) for GameSwarm game `005-firefly-canals` (**Firefly Canals · 萤河灯船 · 欧美卡通版**).
**Sub-Project Lead Session**: `orca_session_id:ee8338a3-6cfc-4c17-bff6-0e8688dfc3f7`

### File Boundary (STRICT)
ONLY create/edit files inside `games/005-firefly-canals/`:
- `games/005-firefly-canals/src/render/vectorText.ts` (NEW: pure vector rounded cartoon alphabet so ALL UI text renders crisply even on headless Linux without system fonts!)
- `games/005-firefly-canals/src/render/canvasRenderer.ts`
- `games/005-firefly-canals/src/debug/debugBridge.ts`
- `games/005-firefly-canals/src/main.ts`
- `games/005-firefly-canals/index.html` (if background color/title tweaks needed; keep relative `./src/main.ts` and zero CDN!)

DO NOT modify `src/core/*`, `src/audio/synth.ts`, `src/render/cartoonSprites.ts`, `src/render/palette.ts`, or anything outside `games/005-firefly-canals/`. (If you discover a tiny bug in another file inside `games/005-firefly-canals/`, only touch it if truly broken, and note it in your report.)

---

## 0. Read First
Before coding, inspect:
1. `games/005-firefly-canals/concept_art/mockup_gameplay.jpg` and `games/005-firefly-canals/concept_art/asset_sheet.jpg` (visual north star!)
2. `games/005-firefly-canals/src/core/types.ts`, `src/core/simulation.ts`, `src/core/charms.ts`, `src/core/solver.ts`
3. `games/005-firefly-canals/src/render/palette.ts`, `src/render/cartoonSprites.ts`
4. `games/005-firefly-canals/src/audio/synth.ts`

### CRITICAL HEADLESS FONT NOTE (from Worker B)
The headless Chromium QA browser on this Linux server measures system `ctx.fillText` fonts at zero width (no system TTF fonts in sysroot). Worker B already uses vector paths inside `cartoonSprites.ts` for bridge labels, HUD scores, and charm badges.
**You MUST build `src/render/vectorText.ts`** with clean, chunky, rounded cartoon vector glyphs for uppercase `A-Z`, digits `0-9`, `+`, `-`, `×`, `/`, `!`, `?`, `→`, `⚡`, `★`, `:`, `.`, ` ` (rendered with two passes: thick `#141B38` ink outline + bright fill) and use `drawVectorText(...)` for **ALL** remaining canvas labels (`NIGHT 1`, junction preview bubbles `+3 → 8` / `×2 → 16!`, floating popups `+3`, `×2!`, win banner `NIGHT CLEAR!`, `NEXT`, `RETRY`, `UNDO`, `PICK A CHARM`, `11 / 13`, etc.)! Zero reliance on `ctx.fillText` for any visible gameplay or HUD label!

---

## 1. Visual Scene & Board Rendering (`src/render/canvasRenderer.ts`)
Faithfully capture the charm, depth, and clarity of `mockup_gameplay.jpg` across BOTH **Desktop Landscape (1280×720)** and **Mobile Portrait (390×844)**:

### Layout & Responsive Framing
- Compute a clean `boardRect` inside the canvas leaving safe zones for:
  - Top HUD bar (height ~76–86px on desktop, ~84px on mobile):
    - Top-left: `drawHudLanternPill(ctx, x, y, w, h, { score, target, progress, time, lanternGlow })`
    - Top-center: Chunky royal-indigo rounded capsule (`#3B3B98` fill, `#5B5BC0` top sheen, `#141B38` thick 4px border) showing `NIGHT 1` .. `NIGHT 20` using `drawVectorText`.
    - Top-right: Two circular comic buttons via `drawComicButton`: `reset` (blue) and `sound_on`/`sound_off` (green/coral).
  - Bottom HUD bar (height ~74–82px):
    - Bottom-left: Equipped wooden charm plaques (up to 4) rendered with `drawCharmMedallion(..., style: 'plaque')`, nicely spaced so they never overlap the board or right buttons!
    - Bottom-right: Two circular comic buttons via `drawComicButton`: `undo` (purple, `disabled: moves === 0`) and `hint` (gold).
  - Center Playfield (`boardRect`):
    - Map normalized coordinates `x ∈ [0..1]`, `y ∈ [0..1]` into a well-proportioned square/aspect-friendly region centered in the available middle space (with generous padding so edge badges & outer cottages never clip against the HUD or viewport edges!).
    - Fill outer background with rich Twilight Sky → Deep Royal Canal gradient (`#2E2B78` → `#1D317A`) with softly twinkling tiny golden/white stars in the upper twilight sky and gentle animated water shimmer rings around the island edges.

### 2.5D Village Meadow Tabletop & Curved Canals
1. **Meadow Island Base**:
   - Draw a lush rounded cartoon village tabletop polygon/rounded-island behind the canal network:
     - Outer stone quay wall drop-depth (`#4A5878` & `#6B7A99`, offset ~10px downward for rich 2.5D tabletop volume!) with thick `#141B38` outline.
     - Vibrant Storybook Meadow grass (`#4ADE80` main fill, `#2EA85B` lower cel-shade rim, subtle bright `#86EFAC` meadow contour patches, scattered tiny `drawWildflower` clusters and warm cream footpaths).
2. **Carved Curved Bezier Canals**:
   - For each `CanalEdge` (`from -> ctrl -> to`) and each `CanalNode` (circular harbor junction):
     - Draw layered curved canal strokes so canals look recessed into the green island with stone embankments just like `mockup_gameplay.jpg`:
       1. Outer dark ink rim (`#141B38`, width ~`canalW + 10`)
       2. Stone embankment bevel (`#6B7A99`, width ~`canalW + 5`)
       3. Deep royal water (`#1D317A`, width ~`canalW`)
       4. Brighter mid-channel water (`#2846A8`, width ~`canalW * 0.76`)
       5. Subtle animated cyan-white water ripple dashes (`#3B6CE6` / `rgba(147,197,253,0.38)`) drifting smoothly using `time` (`dt`-driven!).
   - **Harbor Docks / Junction Nodes**:
     - Draw subtle recessed water basins at every node; for the current node / selectable start docks (when `moves === 0`), draw a soft inviting ripple ring (and when `moves === 0`, lightly highlight alternate start docks on hover).
   - **Directed Rapid Current Chevrons (`edge.directed === true`)**:
     - Animate 3–4 bright cyan-gold chevron arrows (`>>>`) flowing smoothly along the Bezier curve from `from` to `to` (both sides of the bridge) so one-way canals are instantly unmistakable!
3. **Golden Luminescent Firefly Wake (Visited Edges)**:
   - For every edge in `state.visitedEdgeIds`, trace its quadratic Bezier curve with a gorgeous multi-layer glow:
     - Wide soft amber halo (`rgba(255, 209, 102, 0.32)`)
     - Vibrant golden core (`#FFD166`)
     - Sparkling cream center thread (`#FFF7E6`)
     - 2–3 animated `drawFirefly` sprites gently bobbing along the lit canal!
4. **Live Drag Guide, Hint Path & Night-1 Zero-Text Onboarding**:
   - If `state.level === 1 && state.moves === 0 && state.status === 'playing'`: compute the first optimal edge via `solveFromCurrentState` and draw a gentle pulsing golden dashed guide arrow along that first canal so a new player immediately sees what to drag in 0–3 seconds!
   - If `state.hintVisible && state.hintEdgeIds.length > 0`: draw a bright pulsing golden dashed trail + glowing directional chevrons along those up to 3 hint edges!
   - For every available outgoing edge from `currentNodeId`, draw a crisp subtle dashed white-gold preview arc (becoming bright, thick, and magnetic when hovered or actively dragged toward!).
   - If dragging backward toward the previous node (`steps.at(-1).fromNodeId`), draw a soft lavender-purple retract arc along the last edge so seamless drag-back undo feels super responsive!
5. **Scenery (`cottages` & `trees`)**:
   - Draw all `level.trees` via `drawCartoonTree` and all `level.cottages` via `drawVillageCottage`.
   - Maintain per-cottage smooth `litProgress` (0 → 1 eased via `dt`): a cottage lights up when any edge in `cottage.nearEdgeIds` is visited, OR when `state.status === 'won'` (entire village glows warmly!).
6. **Cartoon Bridges**:
   - At `t = 0.5` along each edge's quadratic Bezier curve:
     - Compute the curve tangent vector `(dx, dy)` at `t = 0.5`: `dx = to.x - from.x`, `dy = to.y - from.y` (exact tangent at `t=0.5` of a quadratic Bezier!).
     - Since `bridgeDeck` spans along `heading` (`u ∈ [-64, 64]`), set `angle = Math.atan2(dy, dx) + Math.PI / 2` so the bridge arches **across** the canal!
     - Scale appropriately to board size (e.g., `bridgeScale = clamp(boardMin / 580, 0.48, 0.92)` so bridges & badges are crisp and never collide on 390×844 mobile or 1280×720 desktop!).
     - Animate an elastic `popScale` spring (peaks at ~1.28, settles to 1.0) whenever a bridge is crossed!
     - Draw with `drawCartoonBridge(ctx, bx, by, angle, { kind, label, scale, visited, popScale, time, hovered })`.
7. **Otter Captain Boat (Smooth Bezier Glide!)**:
   - Track smooth visual boat position (`boatPos`, `boatFacing`, `boatBounce`) using `dt`:
     - When a step is traversed or undone, smoothly glide the boat along the traversed edge's quadratic Bezier curve over ~0.22s (interruptible immediately if the player drags fast so fast dragging NEVER feels sluggish!).
     - While dragging along an outgoing edge before threshold commit, gently lean/nudge the boat 20–30% along that canal curve toward the pointer for juicy tactile responsiveness!
     - Pass `mood`: `'speeding'` while actively gliding or dragging, otherwise `state.otterMood` (`'idle'`, `'dizzy'`, `'win'`).
     - Scale `lanternGlow` from `0.4` up to `1.4` as `score / targetScore` rises!
8. **Junction Live Score Preview Bubbles (CRITICAL FEATURE)**:
   - For every `JunctionPreview` from `sim.getJunctionPreviews()` (up to 4 outgoing forks from `currentNodeId`):
     - Place a crisp cartoon cream speech bubble (`#FFF7E6` fill, thick `#141B38` outline, golden highlight border if `preview.willExceedTarget` or hovered!) near `t = 0.28` along that outgoing edge (offset slightly away from the bridge badge & current node so it NEVER overlaps the bridge's `+3`/`×2` pill!).
     - Inside the bubble, draw `preview.deltaText` (e.g. `+3 → 8` or `×2 → 16!`) via `drawVectorText`!
     - Highlight the currently hovered/drag-targeted branch bubble at `1.12x` scale with golden fill!
9. **Particles, Floating Score Popups & Fireworks**:
   - On bridge crossing: spawn 10–16 golden/bridge-colored sparkle particles + floating bold popup (`+3`, `×2!`, `×2⚡`) rising & fading over 0.75s; add brief 0.16s micro screen shake on `mul` bridges!
   - On `status === 'won'`: launch repeating colorful cartoon **fireworks bursts** across the top/sides of the screen (gold `#FFD166`, coral `#FF5964`, purple `#A855F7`, mint `#4ADE80`)!
10. **Clean Cartoon Overlays (Zero Clutter, Tactile Buttons)**:
    - **Win Overlay (`status === 'won'`)**: Positioned cleanly (e.g., compact lower-center or centered translucent backdrop card with wooden-cream cartoon panel, `#141B38` thick border) so the lit-up village and celebrating Otter + fireworks remain visible! Shows:
      - `NIGHT CLEAR!` (or `ALL 20 NIGHTS!` on Night 20)
      - 3 chunky cartoon stars (1–3 filled gold `#FFD166`, remaining dark slate) popping in sequentially!
      - Score readout: `18 / 13`
      - Big glossy green `NEXT` button (or `REPLAY` on Night 20) + smaller blue `RETRY` button!
    - **Dizzy Fail Pill (`status === 'lost'`)**: Non-blocking sleek cartoon banner at bottom-center (above bottom HUD or replacing bottom center) so the Otter's hilarious dizzy spiral eyes remain front-and-center! Shows `11 / 13` (if `score_short`) or `STUCK!` (if `dead_end`) + chunky purple `UNDO` & blue `RETRY` buttons!
    - **Every-3-Nights Charm Picker (`status === 'charm_select'`)**: Dark twilight translucent overlay (`rgba(14, 21, 56, 0.78)`) + bold golden header `PICK A CHARM` + 3 large evenly-spaced tactile Wooden Medallions (`drawCharmMedallion(..., style: 'medallion')`) with hover lift, gentle sparkle aura, and crisp pure-symbol badges (`1st +2`, `4th 2×`, etc.) — responsive row on desktop (horizontal 3-up) and comfortable 3-card layout on mobile (2 top + 1 bottom or 3 spacious cards that never clip!).

---

## 2. Smooth Input Handling & Audio Wiring (`src/main.ts`)
Implement ultra-responsive Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`):
1. **Hit Priority**:
   - First check active modal buttons (`charm_select` medallions, `won` `NEXT`/`RETRY`, `lost` `UNDO`/`RETRY`) and HUD buttons (`undo`, `reset`, `hint`, `mute`).
   - During `playing`:
     - **Drag Start**: If pointer presses near `currentNodeId` (within generous radius `~44px`), OR starts dragging along an available outgoing canal, enter `dragging` state (`audio.playWaterSplash()`).
     - **Tap/Click Anywhere on Outgoing Edge or Destination Node**: Immediately traverse that edge (`sim.tryTraverseEdge(edge.id)`) — AND stay in `dragging` mode if pointer stays down so the user can seamlessly keep dragging to the next canal!
     - **Tap/Click Previous Node**: Immediately call `sim.undoLastStep()` (`audio.playUndo()`).
     - **Tap/Click Another Dock when `moves === 0`**: If no direct edge connects `currentNodeId` to that node, call `sim.selectStartNode(node.id)` (`audio.playWaterSplash()`) and start dragging from there!
     - **Continuous Drag Move**:
       - Sample closest point & parameter `t ∈ [0..1]` along each available outgoing edge's quadratic Bezier curve.
       - Update `renderer.setDragPreview(edgeId, progress)` so the boat leans smoothly along the canal and the junction preview bubble highlights!
       - If the pointer reaches `t >= 0.46` along an outgoing edge (within canal corridor `<= 46px`) OR enters the destination node's magnetic snap radius (`~36px`), immediately commit `sim.tryTraverseEdge(edge.id)`!
       - **Seamless Drag-Back Undo**: Check the last traversed edge (`steps.at(-1)`). Measure reverse progress from `currentNodeId` back toward `fromNodeId`. If reverse progress `>= 0.45` (within corridor `<= 48px`) OR pointer enters `fromNodeId` snap radius (`~34px`), with a tiny `180ms` anti-bounce guard after a forward commit, call `sim.undoLastStep()` and `audio.playUndo()`!
2. **Audio Cues**:
   - On `move` / `win` / `lose`:
     - `bridgeOp === 'add'` → `audio.playMarimbaAdd(combo)`
     - `bridgeOp === 'mul'` → `audio.playWindChimeMul(bridge.value, combo)`
     - `bridgeOp === 'sub'` → `audio.playFogSub()`
     - If `status === 'won'` → `audio.playWin()`
     - If `status === 'lost'` → `audio.playDizzy()`
   - On `undo` → `audio.playUndo()`
   - On `charm` pick → `audio.playCharmPick()`
   - On UI clicks (`reset`, `hint`, `mute`, `next`) → `audio.playClick()`
3. **Auto-Mute & Safe Storage**:
   - Call `audio.unlock()` on first `pointerdown` / `keydown`.
   - Wire `visibilitychange`, `blur`, `focus`, `pagehide` to `audio.setAutoMuted(...)` (and keep `syncAutoMute` explicit in `main.ts` so static preflight checks always see `visibilitychange`).
   - Wrap `localStorage` best stars/level progress in `try/catch`.
4. **DeltaTime Main Loop**:
   - `const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);`

---

## 3. Debug Bridge (`src/debug/debugBridge.ts`)
Expose `window.__GAME_DEBUG__`:
- `version: '1.0'`
- `getState(): Readonly<CoreState>`
- `getInteractiveTargets(): InteractiveTarget[]` — MUST return accurate screen-pixel `{ id, kind, label, x, y, radius }` matching the current rendered layout!
  - **CRITICAL Ordering for `qa/run_playtest.mjs`**:
    - When `status === 'playing'`: put the **optimal next edge target** (`edge:<id>`, positioned at the bridge/edge midpoint) FIRST, followed by any other outgoing edge targets, then `ui_hint`, `ui_undo`, `ui_mute`, `ui_reset` (never put `ui_reset` first!).
    - When `status === 'won'`: put `ui_next` FIRST!
    - When `status === 'charm_select'`: put the 3 `charm:<id>` medallions FIRST!
    - When `status === 'lost'`: put `ui_undo` FIRST, then `ui_reset`!
- `loadLevel(level: number): void`
- `resetLevel(): void`
- `applyAction(actionId: string): CoreActionResult`
- `getOptimalRoute(): { edgeIds: string[]; score: number; edgeMidpoints: Array<{ edgeId: string; x: number; y: number }>; nodePositions: Record<string, { x: number; y: number }> }` (so QA scripts can simulate realistic pointer drags and verify win, lose, undo, and charm screens!)

---

## 4. Verification & Reporting
1. Inside `games/005-firefly-canals/`, run:
   ```bash
   source ../../scripts/env.sh
   npm run build
   python3 ../../qa/check_bundle.py .
   node scripts/solve_levels.mjs
   ```
2. Run the official GameSwarm Playwright test (using the shared `qa/` script from the main repo where `playwright` is installed):
   ```bash
   source ../../scripts/env.sh
   node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs \
     --dir "$PWD/dist" \
     --out "$PWD/qa_report" \
     --steps 8
   ```
   Confirm **0 console errors, 0 page errors, 0 failed HTTP requests**, `allPassed: true`, and verify state progression in `qa_report/playtest_summary.json`!
3. Check bundle size (`du -sh dist` — target `< 1.2MB`).
4. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:ee8338a3-6cfc-4c17-bff6-0e8688dfc3f7 \
  --type status \
  --subject '[Worker C] Full Integration, Renderer & Build QA Ready' \
  --body '<summary, bundle size, check_bundle & run_playtest results>' \
  --json
```
