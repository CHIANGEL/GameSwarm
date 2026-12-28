# Worker R-B Spec: Juicy Critter Jam — Sunlit Renderer, 5 Chapter Toy Sculptures, Haptics/Telemetry Integration & Debug Bridge

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` — Completing the overseas mass-market sunlit reskin into **《Juicy Critter Jam（鲜果萌宠流沙炮）》**!
- **MANDATORY VISUAL REFERENCE**: Read `games/001-alchemy-cannon-jam/concept_art/reskin_v2_key_art.jpg` and `games/001-alchemy-cannon-jam/concept_art/reskin_v2_mockup.jpg` BEFORE coding! Match their joyful, warm, sunlit creamy wooden cafe aesthetic with ZERO dark-navy/alchemy/metal remnants!
- **STRICT FILE BOUNDARY**: You may ONLY edit:
  - `games/001-alchemy-cannon-jam/index.html`
  - `games/001-alchemy-cannon-jam/src/core/levels.ts` (**ONLY update the 20 display `name` strings**! Do NOT alter ANY `board`, `channels`, `palette`, `statue`, `armor`, `ice`, `key`, `locked`, `horizontal`, or `vertical` field so the 20/20 solver proof & 4-tier win rates remain 100.0% unchanged!)
  - `games/001-alchemy-cannon-jam/src/render/canvasRenderer.ts`
  - `games/001-alchemy-cannon-jam/src/debug/debugBridge.ts`
  - `games/001-alchemy-cannon-jam/src/main.ts`
- Do NOT touch `src/audio/*`, `src/render/theme.ts`, `src/render/primitives.ts`, `src/render/particles.ts`, other `src/core/*` files, or ANY file outside `games/001-alchemy-cannon-jam/`!
- **Read Updated Phase R1 Modules First**: Inspect `src/audio/haptics.ts`, `src/audio/synth.ts`, `src/render/theme.ts`, `src/render/primitives.ts`, and `src/render/particles.ts` so every color, muzzle offset, haptics trigger, and audio log matches cleanly.
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/` before `node`/`npm`/`npx`.
- **Report Back**: When finished and all checks pass, report back to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker R-B Done] Juicy Critter Renderer + 5 Sculptures + Telemetry + Build Verified' \
    --body '<summary of 5 chapter sculptures, bundle size, solver parity, check_bundle, and playtest>' \
    --json
  ```

## Detailed Requirements

### 1. `index.html`
- Update `<title>` to `Juicy Critter Jam`.
- Update `background` from `#0f172a` to `#FFF5E4` (sunlit warm cream — eliminates any dark flash on first paint!).

### 2. `src/core/levels.ts` (Display Names ONLY!)
Rename the 20 levels into cheerful Juicy Critter & Dessert Toy chapter names matching the 5 rotating voxel sculptures (keep ALL puzzle geometry/colors/mechanics byte-for-byte untouched!):
- **Chapter 1 (Lv 1–4 · Voxel Corgi Cupcake)**: `Berry Pup`, `Twin Cupcake`, `Kiwi Corgi`, `Honey Paws`
- **Chapter 2 (Lv 5–8 · Rainbow Berry Sundae)**: `Frosty Cone`, `Mint Parfait`, `Berry Swirl`, `Mango Float`
- **Chapter 3 (Lv 9–12 · Birthday Cream Cake)**: `Chilly Tart`, `Sunny Layer`, `Candle Wish`, `Creamy Crown`
- **Chapter 4 (Lv 13–16 · Bath Rubber Duck)**: `Berry Duckling`, `Mango Quack`, `Splashy Pond`, `Bubble Bath`
- **Chapter 5 (Lv 17–20 · Toy Plump Dino)**: `Berry Rex`, `Kiwi Stego`, `Sunny Dino`, `Grand Picnic`

### 3. `src/render/canvasRenderer.ts` — Sunlit Cream Cafe Overhaul & 5 Chapter Voxel Sculptures
Eliminate ALL dark navy (`#081225`, `#0b1322`), heavy metal/brass bolts, dark obsidian visors, metal robot hands, and glowing sci-fi magic circles! Replace every single element with `reskin_v2_mockup.jpg` & `reskin_v2_key_art.jpg` perfection:

1. **Sunlit Warm Cream Cafe Backdrop**:
   - Soft sunlit radial & vertical apricot-cream gradient (`#FFF8EC` → `#FFF1D9` → `#FFE3BE`) with gentle sunlit tabletop warmth, subtle pale woodgrain horizontal lines along the bottom tabletop (on desktop) and soft floating sunlit bokeh sparkles (`rgba(255, 255, 255, 0.55)`).
2. **Cozy Cream-and-Caramel Top HUD Bar** (matching `reskin_v2_mockup.jpg`!):
   - Rounded creamy white HUD pill strip (`#FFFDF7`) with warm caramel border (`#D7A46E`) and soft bottom drop shadow!
   - Left: Warm honey-gold `LVL 1 v` pill button (desktop shows `LVL 1 · BERRY PUP v`) with dark cocoa text `#4A2C2A` (`drawAlchemyLabel`!).
   - Center: Cute golden 5-point Star icon + juicy segmented fruit-color progress bar showing remaining armor (`17/17`, crisp cocoa-outlined white text) + subtle tiny `JUICY CRITTER JAM` pill header tab on portrait or `SCORE` / `COMBO` warm cocoa badges on desktop!
   - Right: Crisp circular cream-wood buttons: **Sound Toggle** (speaker icon), **Haptics Toggle** (vibrating phone/wave icon, `ui:haptics` so mobile players can toggle vibration!), and **Restart** (curved arrow icon). Make sure all 3 top-right buttons have comfortable spacing and ZERO overlap at BOTH `390×844` and `1280×720`!
3. **5 Rotating Adorable 2.5D Voxel Toy/Dessert Sculptures** (`chapter = Math.floor((state.level - 1) / 4)`):
   - Every sculpture sits atop a **fluffy cream cloud / pastry doily pedestal** (NO dark magic circle!) with soft warm drop shadow!
   - Keep EVERY armor voxel from `state.golemVoxels` rendered in isometric painter's order with `drawIsoVoxel(..., { exposed, cracked })` so gameplay exposure & peeling remain 100% clear and faithful!
   - Replace the old dark robot visor + metal fists with **chapter-specific charming voxel/cartoon decorations** that scale & bob playfully with the sculpture and react with a happy jiggle when hit:
     - **Ch 1 (Lv 1–4 · Corgi Cupcake)**: Golden fluted cupcake wrapper base under the lower voxels, cute pastel pink-and-caramel upright Corgi ears atop the head voxels, adorable smiling puppy face plate (sparkling dark cocoa eyes with white catchlights, little black nose, rosy cheeks, happy pink tongue!) and tiny whipped-cream cherry tuft on top!
     - **Ch 2 (Lv 5–8 · Rainbow Sundae)**: Striped pastel pink-and-cream glass parfait bowl pedestal underneath, crispy diagonal wafer biscuit + glossy red cherry & mint leaf topper, and kawaii sparkling face on the scoop!
     - **Ch 3 (Lv 9–12 · Birthday Cake)**: Scalloped cream porcelain cake stand base, glossy melting vanilla frosting scallops & colorful confetti sprinkles along top rim, 2 cute glowing birthday candles with tiny flickering golden flames, and happy smiling kawaii eyes!
     - **Ch 4 (Lv 13–16 · Bath Rubber Duck)**: Fluffy sky-blue soap bubble cluster around base, cute curved yellow duck tuft atop head, adorable bright orange rounded duck bill + rosy cheeks + sparkling eyes, tiny wing nubs on the sides!
     - **Ch 5 (Lv 17–20 · Toy Plump Dino)**: Sunny gingham/meadow pastel cushion base, cute rounded pastel crest/dorsal plates along top/side, bright cheerful toy dino smile with tiny cute tooth, rosy cheeks & joyful eyes!
   - Below (desktop) or beside (mobile) the sculpture, show crisp **Exposed Fruit Target Chips** (small white-bordered fruit badges with count, e.g. Strawberry `11`, Blueberry `2`) so players can read exposed colors at a glance!
4. **Rounded Wooden 4-Slot Critter Rail & Clear Glass Smoothie Pipes**:
   - Replace the dark brass rail with a **warm rounded wooden bar / pastel peach-caramel tray** (`#E8BE8C` / `#D69F67`, warm woodgrain, soft rounded ends, 4 recessed carved circular wooden cup-holders for empty slots — just like `reskin_v2_mockup.jpg`!).
   - Occupied slots render `drawAlchemyCannon(...)` (which now draws the 4 adorable Q-bounce Critters: Strawberry Cat, Kiwi Frog, Blueberry Duck, Mango Bunny!).
   - Clear glass smoothie pipes (`drawGlassPipe`) route cleanly from the colored board edge gates into the rail cradles, showing sparkling bubbly fruit smoothie filling `0% → 100%` + sunny yellow `100%` pill badge!
5. **Warm Wooden Sliding Board**:
   - Framed with `drawBrassFrame(...)` (now warm rounded caramel wood!), recessed alternating warm cream cells (`#FFF6E6` / `#F7E7CE`) with soft bevels (`#DFC19A`).
   - Colored fruit gate mouths cleanly integrated into the wooden rim (`top`/`bottom`/`left`/`right`) with cute chevrons & fruit icon badge (and cute caramel padlock if locked).
   - Connected translucent glossy fruit jelly blocks (`drawCrystalTile`) with crisp dark-cocoa-outlined ammo count pill (`6`), chilled ice overlay (`drawIceOverlay`), golden key medallion (`drawKeyBadge`), and subtle rail slide arrows (`◄ ►` / `▲ ▼`).
   - Level 1 animated tutorial guide: bright cheerful golden-coral pulsing dashed arrow with soft drop shadow guiding the first fruit block into its matching top gate!
6. **Colorful Tactile Bottom Toolbar** (matching `reskin_v2_mockup.jpg`!):
   - Warm wooden docked card (`#F3D3A6` / `#E0B078` top-rounded shelf) holding 3 bright glossy circular candy-style buttons with red count badges:
     - **Undo**: Sky-blue glossy button (`#38BDF8` → `#0284C7`) with crisp white curved arrow + count badge!
     - **Melt**: Sunny-orange glossy button (`#FBBF24` → `#F97316`) with cute warm sun/flame icon + count badge!
     - **Hint**: Lavender-pink glossy button (`#C084FC` → `#A855F7`) with bright glowing lightbulb icon + count badge!
   - Ensure generous touch hitboxes (≥ 44px diameter even on 390×844 mobile!) so one-handed thumb tapping never misses!
7. **Bright Friendly Overlays (Victory, Tray Full / Jam, Level Select)**:
   - Warm cream modal cards (`#FFFDF7`) with rounded caramel wood frames, soft sunlit backdrop dim (`rgba(74, 44, 42, 0.35)` with subtle blur), bold warm-cocoa text, and juicy tactile green/coral/blue candy buttons:
     - Victory: `SWEET VICTORY!` + 3 shiny golden stars + Score & Moves + big emerald `NEXT LEVEL` & caramel `REPLAY` buttons.
     - Defeat / Jam: `TRAY FULL!` + concise subtitle (`TRY ANOTHER ORDER!`) + big juicy coral `RETRY` (instant `<0.1s` reset!) & sky-blue `UNDO` button (if `canUndo`).
     - Level Select: `SELECT LEVEL` 5×4 grid of `1..20` with golden star markers on completed levels!

### 4. `src/main.ts` & `src/debug/debugBridge.ts` — Haptics + Telemetry + Debug Bridge
1. **Haptics Wiring (`src/main.ts`)**:
   - Instantiate `const haptics = new HapticsEngine();`
   - Wire haptics to every meaningful interaction & simulation event:
     - Button press / block select: `haptics.trigger('tap')`
     - `block_moved`: `haptics.trigger('slide')`
     - `sand_drain`: `haptics.trigger('charge')`
     - `cannon_fire`: `haptics.trigger('hit', ev.combo)` (automatically escalates to `'combo'` at `combo >= 4` and rate-limits at 95ms!)
     - `ice_melt`: `haptics.trigger('ice_melt')`
     - `gate_unlock`: `haptics.trigger('unlock')`
     - `level_won`: `haptics.trigger('win')`
     - `level_lost` or `slot_jam_warn`: `haptics.trigger('fail')`
   - Wire `ui:haptics` button in HUD to `haptics.toggle()`.
   - Update localStorage key safely (`juicy-critter-jam:completed`, still wrapped in `try/catch`!).
2. **Runtime Performance & Interaction Telemetry (`src/main.ts`)**:
   - Maintain a clean telemetry tracker (`frameSamplesMs` ring buffer of last 120 raw rAF frame intervals, `dragAttempts`, `dragSuccesses`, `dragMissteps` when a drag moves ≥10px but snaps back without sliding/draining, `undoCount`, `firstRewardSec` = seconds from session start until first `voxel_shatter` or `sand_drain`, `totalActions`).
   - Compute `p50FrameMs`, `p95FrameMs`, `fpsEstimate` accurately!
3. **Extended `window.__GAME_DEBUG__` (`src/debug/debugBridge.ts`)**:
   - Keep ALL existing properties (`version: '1.0'`, `getState()`, `getInteractiveTargets()`, `loadLevel(level)`, `resetLevel()`).
   - ADD the mandatory protocol methods from `docs/INTERNAL_PLAYTEST_PROTOCOL.md`:
     - `getHapticsLog: () => HapticsLogEntry[]`
     - `getAudioLog: () => AudioLogEntry[]`
     - `getTelemetry: () => GameTelemetry` (`{ p50FrameMs, p95FrameMs, sampleCount, fpsEstimate, dragAttempts, dragSuccesses, dragMissteps, undoCount, firstRewardSec, audioUnlocked, hapticsEnabled, muted }`)
     - `setHapticsEnabled: (enabled: boolean) => void`
     - `getControls: () => InteractiveTarget[]` (super useful for P4 QA testing Mute, Haptics, Undo, Melt, Hint, Restart, Level Select buttons directly at their true screen coordinates!)

## Mandatory Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npm run build` — 0 errors, total `dist/` size `< 2 MB` (target `< 150 KB`!).
2. `python3 ../../qa/check_bundle.py .` — MUST print `RESULT: PASSED (0 errors, 0 warning(s))`.
3. `node scripts/solve_levels.mjs` — MUST confirm **20/20 PASS** and identical 4-tier rates (`100.0% / 72.5% / 45.8% / 33.1%`)!
4. `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — MUST pass BOTH `1280x720` and `390x844` with 0 errors and real state progression!
5. Visually check your own rendered desktop & mobile screenshots to verify warm sunlit cream aesthetic, adorable critters, legible dark-cocoa-on-cream HUD, and zero overlapping buttons!
