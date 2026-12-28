# Worker 3D-Renderer Spec: Three.js InstancedMesh True 3D Rotatable Voxel Stage, Turntable, 3D Debris Pool, Enlarged Dual Layout & Debug Bridge

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (**Juicy Critter Jam v3**)
- Goal: Replace the old 2D toy sticker + small 2.5D voxel patch with a **TRUE 3D, LARGE, DENSE, ROTATABLE THREE.JS `InstancedMesh` VOXEL SCULPTURE** sitting on a warm sunlit wooden turntable, seamlessly integrated with our existing `PLAYTEST_CERTIFIED` sunlit Juicy Critter Jam 2D Canvas UI (cream wood board, glossy fruit jelly blocks, bubbly juice pipes, 4 Q-bounce Critter Cannons, marimba/juice SFX, graded haptics)!
- **STRICT FILE BOUNDARY**: You may ONLY create/edit:
  - `games/001-alchemy-cannon-jam/index.html`
  - `games/001-alchemy-cannon-jam/src/render/voxelStage3d.ts` (NEW — Three.js 3D stage!)
  - `games/001-alchemy-cannon-jam/src/render/canvasRenderer.ts`
  - `games/001-alchemy-cannon-jam/src/debug/debugBridge.ts`
  - `games/001-alchemy-cannon-jam/src/main.ts`
  - `games/001-alchemy-cannon-jam/src/audio/synth.ts` (minor high-rate shot/shatter audio pacing guard so 21–33 shots/sec sounds exhilarating without flooding audio nodes!)
- Do NOT touch `src/core/*` (already 20/20 verified in `4c02702`!), `src/audio/haptics.ts` (unless needed for high-rate spacing — already has 95ms guard!), or ANY file outside `games/001-alchemy-cannon-jam/`!
- **Read First**: Inspect `src/core/types.ts`, `src/core/simulation.ts`, `src/render/theme.ts`, `src/render/canvasRenderer.ts`, `src/main.ts`, and `src/debug/debugBridge.ts`.
- **Bundle Size Target**: Tree-shake Three.js imports (`import { Scene, PerspectiveCamera, WebGLRenderer, ... } from 'three'` — NEVER `import * as THREE from 'three'`) so total `dist/` stays **< 1.0 MB** (target ~500–700 KB, gzip ~160–220 KB)!
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When built, verified in Playwright SwiftShader WebGL, and committed, report to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker 3D-Renderer Done] True 3D Three.js Voxel Stage + 360° Turntable + Build & WebGL Verified' \
    --body '<summary of 3D rendering, bundle size, SwiftShader FPS, 0°/90°/180°/270° visual check, and debug bridge>' \
    --json
  ```

## Detailed Engineering Specification

### 1. Dual-Canvas Architecture (`index.html`)
- Keep `<canvas id="game-canvas"></canvas>` for the warm cream cafe backdrop, HUD, wooden board, fruit jelly blocks, glass juice pipes, 4 Critter Cannons, 2D juice bubble streams, popups, and modals.
- Add `<canvas id="voxel-3d-canvas"></canvas>` cleanly layered over `#game-canvas` (OR render the 3D stage to an offscreen WebGL canvas / positioned transparent WebGL canvas sized strictly to the 3D target viewport rectangle with `pointer-events: none` so `#game-canvas` handles all unified pointer events cleanly, AND **CRITICAL Z-ORDERING**: think about layering!!):
  - **WAIT — THINK ABOUT LAYERING!!**
    - What needs to appear **BEHIND** the 3D sculpture? The warm sunlit cream cafe background!
    - What needs to appear **IN FRONT OF** the 3D sculpture?
      1. The glowing juicy bubble streams shooting from the Critter Cannons onto the front-facing 3D voxel!
      2. The floating combo damage popups (`+24`, `+36`)!
      3. Modal overlays (`SWEET VICTORY!`, `TRAY FULL!`, `SELECT LEVEL`)!
  - **BEST, CLEANEST, ZERO-Z-FIGHTING SOLUTION**:
    - Render the 3D Three.js scene (`VoxelStage3D`) to an offscreen transparent `WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: false })` canvas sized cleanly to the exact 3D stage viewport rectangle `(stageRect.w * dpr, stageRect.h * dpr)` AND composite it right inside `CanvasRenderer.render()` via `ctx.drawImage(voxel3d.canvas, stageRect.x, stageRect.y, stageRect.w, stageRect.h)` at the EXACT right painter's layer:
      1. Draw sunlit cream backdrop + wooden tabletop + board + pipes + rail (`staticCache` + dynamic blocks/critters)
      2. **Composite `voxelStage3d.canvas` right into `stageRect`** (so the 3D sculpture + 3D turntable + 3D tumbling debris float seamlessly on the cream table!)
      3. Draw juicy bubble streams (`vfx.render(ctx)`), combo popups, `↻ ROTATE TO AIM` hint badge, auto-rotate button, exposed fruit chips, and Victory/Jam/Level-Select modals **CLEANLY ON TOP** of the 3D sculpture!!
    - **BONUS**: Because everything composites onto `#game-canvas`, screenshots, modals, juice streams hitting the exact 3D voxel face, and SwiftShader WebGL work with ZERO CSS z-index glitches!
    - **SwiftShader Performance Tip**: Keep `voxelStage3d` canvas DPR clamped to `Math.min(window.devicePixelRatio || 1, 1.5)` (or `2` on high-DPI mobile), disable expensive shadow maps (use a crisp soft procedural radial contact shadow disc under the wooden turntable + warm 3-point `DirectionalLight` + `HemisphereLight`!), and use `InstancedMesh` (only **2 draw calls total** for up to 520 voxels + 260 tumbling 3D debris cubes!!).

### 2. True 3D Voxel Stage (`src/render/voxelStage3d.ts` — `VoxelStage3D`)
- **Tree-Shaken Three.js Imports ONLY**:
  `Scene`, `PerspectiveCamera`, `WebGLRenderer`, `Group`, `InstancedMesh`, `Mesh`, `BoxGeometry`, `CylinderGeometry`, `RingGeometry`, `CircleGeometry`, `MeshStandardMaterial`, `MeshBasicMaterial`, `DirectionalLight`, `HemisphereLight`, `AmbientLight`, `Matrix4`, `Quaternion`, `Vector3`, `Euler`, `Color`, `CanvasTexture`, `SRGBColorSpace` (or minimal set needed for glossy, bright sunlit toy look!).
- **Sunlit Toy Lighting & Material**:
  - Bright, appetizing, joyful sunlit lighting matching our cream cafe palette:
    - `HemisphereLight(0xfffaf0, 0xf3cfa8, 1.15)` (warm creamy sky + apricot bounce light — eliminates dark mud shadows!)
    - Key `DirectionalLight(0xfff8eb, 1.25)` from front-top-right `(6, 12, 10)`
    - Rim/fill `DirectionalLight(0xdff4ff, 0.45)` from back-left `(-8, 6, -6)`
  - **Glossy Beveled/Candy Voxel Cube Geometry**:
    - Build a crisp `BoxGeometry(0.92, 0.92, 0.92)` (the `0.08` seam gap creates clean, satisfying Lego/voxel block separation!) OR subtle chamfered cube geometry (`<= 48` tris per cube) + bright toy candy `MeshStandardMaterial({ roughness: 0.30, metalness: 0.04 })` (with per-instance `setColorAt`!).
    - **Color & Visual Readability**:
      - Base colors matching `ALCHEMY_PALETTE` vibrant fruit candy tones:
        - `'red'`: `#FF4D6D` (Strawberry)
        - `'green'`: `#22C55E` (Kiwi)
        - `'blue'`: `#3B82F6` (Blueberry)
        - `'amber'`: `#F59E0B` (Mango)
      - **Cute Accent Voxels (`voxel.accent`)**: For voxels marked with `accent` (`'eye'`, `'nose'`, `'cheek'`, `'cherry'`, `'flame'`, `'sprinkle'`, `'bill'`), subtly tint or apply a crisp small decorative face/dot detail (OR gently darken `'eye'`/`'nose'` by ~35% while keeping its base hue recognizable, OR render tiny cute 3D eye/cheek/cherry cap studs on top of those few accent voxels that disappear when that voxel shatters!!). **YES!!** Rendering tiny cute 3D glossy eye-pupils / nose / rosy cheek / cherry stem / candle flame micro-caps attached to living accent voxels makes the 3D Corgi, Cupcake, Sundae, Pineapple, Birthday Cake, Bath Duck, Toy Dino, and Lucky Cat **UNMISTAKABLY ADORABLE** while keeping the voxel cube itself 100% its true fruit gameplay color!!
      - **Subtle Depth & Front-Facing Highlight**: Slightly brighten exposed front-facing voxels (+8% brightness) vs recessed inner voxels (-14% brightness) so players instantly feel the juicy 3D depth and see which face is locked in the golden aiming zone!
- **Warm Wooden 3D Turntable + Golden Firing Arc**:
  - Rotatable warm caramel-wood circular disc (`CylinderGeometry`, procedural warm woodgrain `CanvasTexture` or layered warm wood rings + subtle carved paw/rim trim) sitting right beneath `gy = bounds3d.minY`!
  - Fixed (non-rotating) **Glowing Golden Aiming Arc** (`RingGeometry` spanning the `±52°` front sector facing `+Z` toward the 4 Critter Cannons!) with gentle animated pulse + soft warm floor shadow disc under the platter!
- **Auto-Framing Camera**:
  - Dynamically frames ANY sculpture (`bounds3d` from 96-voxel Lv 1 Corgi up to 520-voxel Lv 20 Lucky Cat!) so the entire 3D sculpture fills ~72–80% of the enlarged target stage cleanly with ZERO top/bottom clipping at ANY rotation angle `0..360°` and ANY pitch `15°..38°`!
  - Default pitch ~`24°` (`0.42 rad`), smoothly interactive between `15°` (`0.26 rad`) and `38°` (`0.66 rad`) when the user drags vertically in the 3D stage!
- **3D Tumbling Shatter Debris Pool (`InstancedMesh`, 260 fixed instances)**:
  - On every `voxel_shatter` event, spawn `1–2` tumbling glossy 3D mini-cubes (`scale 0.42..0.68`) at the shattered voxel's world position with outward radial burst velocity, upward pop, random 3D angular spin, real gravity (`-22 u/s²`), and **elastic bounce off the wooden turntable surface (`y = platterTopY`)** before shrinking smoothly to 0 over `0.55–0.75s`!
  - Zero per-frame object allocations (pre-allocated typed/object pool + single `Matrix4`/`Quaternion`/`Vector3`/`Color` scratch instances!).
- **Impact Micro-Recoil & Victory Celebration**:
  - Subtle lively jiggle/squash when voxels take rapid fire!
  - When `status === 'won'`, spin celebratory 3D rainbow confetti cubes / sparkle burst around the turntable!
- **Exact 3D → 2D Screen Projection (`projectVoxelToScreen(gx, gy, gz, stageRect)`)**:
  - Transforms the voxel's local `(gx, gy, gz)` through the turntable rotation `theta` and camera `viewProjection` matrix to exact `(screenX, screenY)` inside `stageRect`, so every 2D Critter Cannon aims directly at the rotating 3D voxel AND the glossy bubbly juice beam hits the EXACT 3D cube that shatters!!
- **WebGL Context Safety**:
  - Gracefully handles `webglcontextlost` / fallback without throwing uncaught exceptions; exposes `isWebGLActive(): boolean` for telemetry!

### 3. Enlarged Dual-Layout Canvas UI & 360° Gesture Rotation (`src/render/canvasRenderer.ts` & `src/main.ts`)
- **Enlarged 3D Target Stage Proportions** (per HQ v3 spec!):
  - **Mobile Portrait (`390×844`)**:
    - Top HUD bar: ~`56px` (~`6.6%`)
    - **3D Voxel Turntable Stage**: **~`44%` height** (~`370px` tall! HUGE, bold, unmistakable 3D hero!)
    - Wooden 4-Critter Rail + Glass Pipes: ~`10.5%`
    - Wooden Fruit Jelly Board: ~`30%` (still crisp & easy to tap/drag on 5×5 & 6×6!)
    - Bottom 3-Tool Shelf (`Undo`, `Melt`, `Hint`): ~`8.9%` (`>= 52px` thumb-friendly circular buttons, zero clipping!)
  - **Desktop Landscape (`1280×720`)**:
    - Top HUD bar: ~`56px`
    - **Left Zone (~`40%` width)**: Crisp Wooden Fruit Jelly Board + Bottom 3-Tool Shelf cleanly centered underneath!
    - **Center Bridge (~`10%` width)**: Vertical Wooden 4-Critter Rail with barrels pointing right toward the huge 3D sculpture!
    - **Right Zone (~`50%` width)**: **MASSIVE 3D Voxel Turntable Stage** (~`620 × 620 px`!) with floating exposed-fruit chips neatly docked below the turntable!
- **360° Interactive Gesture Rotation in 3D Stage (`src/main.ts`)**:
  - Pressing anywhere inside `renderer.stageRect` (and NOT on a HUD button / `ui:autorotate` button):
    - Captures pointer and drags horizontally to rotate the turntable smoothly 360° (`deltaAngle = dx * 0.011`), calling `sim.rotateTurntableBy(deltaAngle)` (which pauses auto-rotate for `1.8s` after release!).
    - Tracks angular velocity during drag so releasing imparts smooth **inertial spin momentum** with exponential damping (`rate = 5.5`), stopping cleanly if you tap again!
    - Gentle vertical drag adjusts viewing pitch smoothly within `[15°, 38°]`!
    - Does NOT touch or interfere with Klotski block dragging or tapping on the board!
- **Minimalist Turntable Controls & Clear Aiming Cues**:
  - Top-right corner of the 3D stage: crisp circular cream-wood **Auto-Rotate Toggle button** (`ui:autorotate`, showing `⏸` pause or `↻` play icon, hit-tested cleanly via `getControls()`!).
  - When `state.needsRotate === true` (a critter on the rail has matching exposed voxels on the back/side of the sculpture, NOT in the front firing arc):
    - Show a friendly, unobtrusive pulsing **`↻ ROTATE TO AIM`** curved double-arrow pill near the front turntable rim!
    - On the critter's pipe/label: distinguish **`WAIT`** (color buried inside inner layers, cannot fire even if rotated) vs **`↻ TURN`** (color IS exposed on the back/side — just rotate or wait for auto-rotate!).
  - **Exposed Fruit Chips**: Show BOTH total exposed count AND highlight colors currently inside the front firing cone (`frontFacingColorCounts[c] > 0`) with a bright golden glow ring so players immediately see what's aimed at the cannons right now!
- **Fix P2-04 (Immediate Out-Of-Order All-20 Completion Celebration)**:
  - Whenever completing a level causes `this.records.size` to reach `state.maxLevels` (20/20 distinct levels cleared for the first time, even if the 20th cleared level was Lv 19!), display the celebratory **`ALL 20 CLEAR!`** + `20/20 LEVELS · X/60 ★` card with `LEVEL SELECT` & `NEXT LEVEL`/`PLAY AGAIN`!

### 4. High-Rate Audio Pacing (`src/audio/synth.ts`)
- Because cannons now fire at **21–33 shots/sec** (up to 4 cannons simultaneously!), add a crisp `55ms` minimum audio spacing guard on `playCannonShot()` and `playVoxelShatter()` (while still keeping `combo` ascending musically across all 3 marimba → bell → chime stages and keeping `gain <= 0.80`!). That makes rapid 3D voxel demolition sound like a buttery, euphoric, TikTok-viral ASMR cascade without ever overwhelming Web Audio!

### 5. Extended `window.__GAME_DEBUG__` (`src/debug/debugBridge.ts`)
Keep ALL existing v2 methods (`version`, `getState`, `getInteractiveTargets`, `loadLevel`, `resetLevel`, `getHapticsLog`, `getAudioLog`, `getTelemetry`, `setHapticsEnabled`, `getControls`) and ADD the mandatory v3 methods from HQ spec:
- `getTurntableAngle: () => number`
- `setTurntableAngle: (rad: number, pauseAutoSec?: number) => void`
- `setAutoRotate: (enabled: boolean) => void`
- `get3DVoxelStats: () => Voxel3DStats`
- `getStageRect: () => { x: number; y: number; w: number; h: number }` (lets Playwright drag directly inside the 3D stage to test manual 360° gesture rotation!)
- Include `webglActive: boolean` in `getTelemetry()`!

## Mandatory Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npm run build` — 0 errors, total `dist/` size **`< 1.0 MB`** (report exact bytes & gzip!).
2. `python3 ../../qa/check_bundle.py .` — MUST print `RESULT: PASSED (0 errors, 0 warning(s))`.
3. `node scripts/solve_levels.mjs` — refreshes `qa_report/solver_report.json` confirming **20/20 PASS** & `100.0% / 70.5% / 46.1% / 33.2%`.
4. `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — BOTH `1280×720` and `390×844` PASS with 0 console/page/network errors!
5. Run a quick Chromium SwiftShader WebGL visual & functional smoke check verifying:
   - WebGL active (`webglActive === true`), ZERO black screen, visible 3D sunlit voxel sculpture at `0°`, `90°`, `180°`, `270°` on both Lv 1 (96 voxels) & Lv 20 (520 voxels)!
   - Front vs Back firing live in browser (`setAutoRotate(false); setTurntableAngle(Math.PI)` → 0 shots fired; `setTurntableAngle(0)` → immediate volley & 3D shattering debris!).
   - Manual pointer drag inside `getStageRect()` genuinely changes `getTurntableAngle()`!
   - Inspect your own screenshots to make sure the 3D sculptures look HUGE, vibrant, crisp, sunlit, and gorgeous on BOTH 1280×720 and 390×844!
6. Do NOT leave stray temporary PNGs tracked in git; commit clean code changes inside `games/001-alchemy-cannon-jam/` and report back!
