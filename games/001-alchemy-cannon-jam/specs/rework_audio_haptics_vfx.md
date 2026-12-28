# Worker R-A Spec: Juicy Critter Jam Reskin — Palette, Fruit/Critter Primitives, Fizzy VFX, Cheerful Audio + Graded Haptics

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` — Major Reskin from dark alchemy to **《Juicy Critter Jam（鲜果萌宠流沙炮）》** targeting Poki / CrazyGames / YouTube Playables mass-market casual players!
- **MANDATORY VISUAL REFERENCE**: Read `games/001-alchemy-cannon-jam/concept_art/reskin_v2_key_art.jpg` and `games/001-alchemy-cannon-jam/concept_art/reskin_v2_mockup.jpg` BEFORE writing a single line of code! Match their sunlit, joyful, cozy, appetizing, glossy fruit-jelly + chubby kawaii critter aesthetic!
- **STRICT FILE BOUNDARY**: You may ONLY create/edit:
  - `games/001-alchemy-cannon-jam/src/audio/haptics.ts` (NEW)
  - `games/001-alchemy-cannon-jam/src/audio/synth.ts` (UPDATE)
  - `games/001-alchemy-cannon-jam/src/render/theme.ts` (UPDATE)
  - `games/001-alchemy-cannon-jam/src/render/primitives.ts` (UPDATE)
  - `games/001-alchemy-cannon-jam/src/render/particles.ts` (UPDATE)
- Do NOT touch `src/core/*`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/debugBridge.ts`, or ANY file outside `games/001-alchemy-cannon-jam/`.
- **Backward Compatibility**: Keep all existing exported symbol names from `theme.ts`, `primitives.ts`, `particles.ts`, and `synth.ts` so the repo still compiles cleanly with `npx tsc --noEmit` immediately after your changes! (You may add new exports/options while preserving existing call signatures.)
- **Environment**: Before running `node`/`npm`/`npx`, run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When finished and verified, report back to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker R-A Done] Juicy Critter Theme + Primitives + VFX + Audio + Haptics' \
    --body '<summary of all 5 files, haptics patterns, audio telemetry, and tsc check>' \
    --json
  ```

## Detailed Module Specifications

### 1. NEW: `games/001-alchemy-cannon-jam/src/audio/haptics.ts` (`HapticsEngine`)
Per `docs/INTERNAL_PLAYTEST_PROTOCOL.md`:
- Export interface `HapticsLogEntry`:
  `{ timeMs: number; event: HapticEventName; pattern: number[]; supported: boolean; enabled: boolean; throttled: boolean }`
- Export type `HapticEventName = 'tap' | 'slide' | 'charge' | 'hit' | 'combo' | 'ice_melt' | 'unlock' | 'win' | 'fail';`
- Export class `HapticsEngine`:
  - Uses standard `navigator.vibrate(pattern)` wrapped in safe feature detection (`typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'`) + `try/catch` so desktop/iOS never throw!
  - Distinct tactile patterns:
    - `tap` / `select`: `[10]`
    - `slide`: `[10]`
    - `charge` / `pour`: `[12, 22, 14]`
    - `hit`: `[16]`
    - `combo` (when combo >= 4): `[18, 20, 26]` (or `[22]` for rapid bursts)
    - `ice_melt`: `[14, 18, 12]`
    - `unlock`: `[16, 20, 24]`
    - `win`: `[25, 45, 55]`
    - `fail` / `blocked`: `[40, 30, 40]`
  - **Smart Rate-Limiting / Anti-Numbness Guard**: Rapid cannon volleys (12 shots/sec) must NOT buzz continuously! Throttle `'hit'`/`'combo'` pulses to at most once every `95ms` (recording `throttled: true` or skipping duplicate buzzes cleanly while logging meaningful pulses so mobile fingers feel crisp rhythmic pops rather than constant buzz!). Never throttle `'win'`, `'fail'`, `'charge'`, or `'unlock'`.
  - Methods:
    - `trigger(event: HapticEventName, combo?: number): void`
    - `setEnabled(enabled: boolean): void`
    - `isEnabled(): boolean`
    - `toggle(): boolean`
    - `getLog(): HapticsLogEntry[]` (capped ring buffer, e.g. last 200 entries, JSON-serializable copy)
    - `clearLog(): void`

### 2. UPDATE: `games/001-alchemy-cannon-jam/src/audio/synth.ts` (`ProceduralAudio`)
- **Complete Cheerful Toy / Fruit ASMR Sound Overhaul** (zero harsh metal clangs or dark sci-fi tones!):
  - `playSlide()`: Soft, pleasant wooden-toy glide + gentle marshmallow/jelly squish pop!
  - `playSandPour(durationSec?)`: Refreshing **fizzy fruit smoothie pour** (soft filtered soda fizz + cheerful ascending marimba/water-drop bubbles!).
  - `playCannonReady()`: Adorable happy critter "chirp-pop!" (cute rising pitch bend + bright wooden marimba chime!).
  - `playCannonShot(combo)`: Juicy **bubble-pop / fruit-plop** ("bloop-pop-pop!") layered with bright **marimba/xylophone ascending major pentatonic scale** (`C5, D5, E5, G5, A5, C6, D6, E6, G6...`) so rapid bursts sound ridiculously musical and addictive!
  - `playVoxelShatter(combo)`: Crisp candy/sugar-cube sparkle pop + light xylophone harmonic twinkle!
  - `playIceMelt()`: Refreshing iced-drink glass clink & frosty sparkle!
  - `playKeyUnlock()`: Playful toy music-box 3-note sparkle chime!
  - `playSlotWarn()`: Cute gentle rubber-duck/boing double wobble (friendly warning, never harsh!).
  - `playToolUse()`: Warm sparkling magic wand bell!
  - `playWin()`: Joyful upbeat marimba + glockenspiel sunny arpeggio fanfare!
  - `playLose()`: Cute gentle cartoon descending "wah-wah" marimba cadence (lighthearted, encourages instant retry!).
- **Mandatory Audio Telemetry (`getAudioLog()`)**:
  - Export interface `AudioLogEntry`: `{ timeMs: number; sound: string; freqHz: number; combo: number; gain: number; muted: boolean }`
  - Every `play*()` method appends an entry to an internal ring buffer (max 300 entries), recording the primary frequency (`freqHz`), `combo`, effective peak `gain` (strictly `<= 0.80` to prevent clipping!), and whether `this.isMuted()` was true (note: when muted, STILL log `{ ..., muted: true, gain: 0 }` or log zero-gain muted attempt so QA can prove 100% auto-mute works on blur/hidden!).
  - Expose `getAudioLog(): AudioLogEntry[]`, `clearAudioLog(): void`, `isUnlocked(): boolean`.
  - Keep `DynamicsCompressorNode` and `MASTER_LEVEL <= 0.72` so combined rapid bursts never clip!

### 3. UPDATE: `games/001-alchemy-cannon-jam/src/render/theme.ts`
Match `reskin_v2_key_art.jpg` & `reskin_v2_mockup.jpg`!
- Keep `ThemeColorKey = 'red' | 'green' | 'blue' | 'amber'`, `AlchemyPalette`, `ALCHEMY_PALETTE`, `WORKSHOP` (keep `WORKSHOP.brass` property name populated with warm caramel wood tones so existing imports never break, and add clean semantic aliases like `CAFE` / `WOOD`!).
- **Sunlit Cream Wooden Cafe Palette**:
  - Background gradient: `['#FFF8EC', '#FFF1D9', '#FFE3BE']` (warm sunlit apricot cream — joyful & bright, avoids Poki's `#83FFE7` mint green!).
  - Soft warm brown cartoon ink outline: `ink: '#4A2C2A'`, `inkSoft: '#7A503C'`.
  - Cozy wooden toy tray (`wood` / `brass` stops): `['#F3D3A6', '#E0B078', '#C48A52', '#8E5A31']`.
  - Board tray recessed grid tiles: `floor: '#EED4B1'`, `tile: '#FFF6E6'`, `tileAlt: '#F7E7CE'`, `bevel: '#DFC19A'`.
  - Cream HUD card fill: `'#FFFDF7'`, border `'#D7A46E'`.
- **4 Appetizing Fruit Jelly Palettes (`ALCHEMY_PALETTE`)**:
  - `'red'` (**Strawberry**): `main: '#FF4D6D'`, `light: '#FF9AB0'`, `dark: '#D9264B'`, `deep: '#881337'`, `glow: 'rgba(255, 77, 109, 0.55)'`, `rune: 'diamond'` (rendered as cute Strawberry icon!)
  - `'green'` (**Kiwi**): `main: '#22C55E'`, `light: '#86EFAC'`, `dark: '#15803D'`, `deep: '#14532D'`, `glow: 'rgba(34, 197, 94, 0.55)'`, `rune: 'leaf'` (rendered as cute Kiwi slice icon!)
  - `'blue'` (**Blueberry**): `main: '#3B82F6'`, `light: '#93C5FD'`, `dark: '#1D4ED8'`, `deep: '#1E3A8A'`, `glow: 'rgba(59, 130, 246, 0.55)'`, `rune: 'droplet'` (rendered as cute Blueberry icon!)
  - `'amber'` (**Mango**): `main: '#F59E0B'`, `light: '#FDE68A'`, `dark: '#D97706'`, `deep: '#92400E'`, `glow: 'rgba(245, 158, 11, 0.55)'`, `rune: 'star'` (rendered as cute Mango/Star icon!)

### 4. UPDATE: `games/001-alchemy-cannon-jam/src/render/primitives.ts`
Re-craft EVERY primitive into sunlit kawaii fruit-jelly & critter toy perfection (while preserving all exported function names and compatible parameter lists!):
- **`drawAlchemyRune(ctx, colorKey, cx, cy, size, alpha?)`** → Draws crisp, charming, high-contrast **Fruit Icons** (matching `reskin_v2_mockup.jpg`):
  - `'red'`: Cute plump **Strawberry** with tiny bright green leaf crown and pale pink seeds!
  - `'green'`: Fresh **Kiwi Slice** with pale lime core, dark tiny seed ring, and bright green ring!
  - `'blue'`: Cute glossy **Blueberry** with 5-point berry crown and soft highlight!
  - `'amber'`: Juicy **Mango / Golden Fruit Star** with cute green leaf highlight!
  - All outlined softly in warm brown `#4A2C2A` / deep tint so they are 100% colorblind-friendly and super readable at mobile 390px!
- **`drawCrystalTile(ctx, x, y, size, colorKey, opts)`** → Draws **Glossy Translucent Fruit Jelly Blocks**!
  - Plump rounded silhouette with soft warm-brown outline (`#4A2C2A`, crisp `1.8px`), translucent glowing candy center, bright white curved jelly highlight pill at top-left, bottom candy bounce reflection, and seamless connected polyomino blending across `connectTop/Bottom/Left/Right`!
- **`drawIceOverlay(ctx, x, y, size, iceCount)`** → Sparkling translucent **Chilled Ice Cube** with frosty white corners, soft sky-blue inner tint, glossy highlight, and a crisp dark-ink-rimmed sunny badge showing `iceCount`!
- **`drawKeyBadge` & `drawPadlockBadge`**: Cute rounded **Golden Cookie/Honey Key** & **Caramel Toy Padlock** with warm brown cartoon outlines.
- **`drawBrassFrame(ctx, x, y, w, h, thickness)`** → **Cozy Rounded Wooden Toy Tray Frame** (matching `reskin_v2_mockup.jpg` & `reskin_v2_key_art.jpg`!):
  - Warm creamy oak/caramel wood border with gentle woodgrain accents, rounded tubular toy edges, subtle glossy top bevel, and soft warm tabletop drop shadow — ZERO dark rivets or heavy metal!
- **`drawGlassPipe(ctx, points, width, colorKey, fillRatio, isLocked, pulseTime, showFullBadge)`** → **Clear Glass Smoothie Straw/Pipe**:
  - Crisp translucent glass tube with bright white specular shine, filled with **sparkling bubbly fruit smoothie** (moving animated tiny white soda bubbles inside the liquid!) and a cheerful warm-yellow `100%` rounded pill badge with brown outline (`#4A2C2A`) when full!
- **`drawAlchemyCannon(ctx, cx, cy, scale, angleRad, colorKey, opts)`** → **4 Adorable Chubby Q-Bounce Critter Cannons!!** (Look closely at `reskin_v2_key_art.jpg` & `reskin_v2_mockup.jpg`!):
  - Sitting inside a cute glossy colored saucer/pedestal ring!
  - Squash-and-stretch elastic animation driven by `recoil` (squashes wide & cheeks puff when firing!) and `pulseTime` (gentle happy breathing bounce when idle!).
  - Cute rounded translucent fruit-jelly **spout/nozzle** oriented smoothly along `angleRad` (same muzzle math: `angleRad = atan2(dy, dx)`, muzzle at `~(40 - 6*recoil)*scale` along aim vector so laser/bubble streams shoot right out of the critter's nozzle!).
  - Distinct adorable character face per color:
    - `'red'` (**Strawberry Cat**): Round pink-red cat head with pointed cat ears, cute green strawberry leaf sprout on top, happy curved `^ ^` eyes (or wide excited eyes while firing!), tiny cat whiskers, rosy cheeks, cute `w` mouth!
    - `'green'` (**Kiwi Frog**): Round bright-green chubby frog with two cute raised round frog eyes on top, cheerful wide frog smile, rosy pink cheeks!
    - `'blue'` (**Blueberry Duck**): Round sky-blue duckling with cute feather tuft on head, bright glossy dark eyes, adorable sunny-orange rounded duck bill, rosy cheeks!
    - `'amber'` (**Mango Bunny**): Round warm-mango chubby bunny with two tall cute bunny ears (pink inner ear), sparkling eyes, cute pink nose & cheeks!
  - When `state === 'waiting' && crowded`: cute gentle wobble + tiny blue comic sweat-drop so player notices the rail is getting full without feeling stressed!
  - Crisp rounded ammo badge on bottom-right (`opts.ammo`) with warm brown outline!
- **`drawIsoVoxel(ctx, cx, cy, size, colorKey, opts)`** → Bright **Candy/Lego-Style Toy Voxel Cube**!
  - Clean pastel-glossy isometric cube with soft warm-brown/deep edge definition, bright candy top specular glint, distinct dimmed/recessed look when `exposed === false` so outer vs inner layers remain immediately readable, and crisp crack lines when `cracked === true`.
- **`drawAlchemyLabel`**: Ensure dark warm-brown outlines (`#4A2C2A`) and high contrast on bright cream surfaces! Also support all uppercase A-Z, digits `0-9`, `+`, `-`, `/`, `%`, `!`, `.`, `:`, `·`, `X`, space cleanly with crisp rounded stroke glyphs so ZERO text ever disappears in headless Chromium!

### 5. UPDATE: `games/001-alchemy-cannon-jam/src/render/particles.ts` (`VfxPool`)
Keep `MAX_PARTICLES = 400`, `MAX_BEAMS = 24`, `MAX_POPUPS = 32` and all existing emitter signatures (`emitSandStream`, `emitVoxelShatter`, `emitIceBurst`, `emitKeyBurst`, `emitVictoryBurst`, `emitBeam`, `emitPopup`, `update`, `render`, `clear`):
- **`emitSandStream`**: Sparkling **bubbly fruit smoothie droplets & fizzy white foam bubbles** curving playfully into the glass juice tube!
- **`emitBeam`**: **Juicy Bubble Stream!** Instead of a harsh sci-fi laser beam, draw a lush glowing translucent **juice stream dotted with glossy spheres/jelly bubbles** rushing from the critter nozzle to the voxel target, bursting into a cute 4-point star + fruit splash at impact! (Still renders cleanly on light cream backgrounds — use `source-over` with rich saturated juice + bright white specular highlights instead of washed-out `lighter` additive blending that vanishes on cream backgrounds!! HUGE VISUAL DETAIL — remember `lighter` on `#FFF5E4` washes out to white, whereas rich saturated `source-over` with bright specular bubbles POPS off the cream table like candy!!)
- **`emitVoxelShatter`**: Tumbling glossy candy/fruit voxel cubes + tiny white sparkles & juice splashes!
- **`emitPopup`**: Bouncy cartoon `+12` / `100%` / `POP!` badges with crisp warm-brown outline `#4A2C2A` and vibrant candy fill so they pop sharply against the sunlit cream background!

## Verification
Before reporting back, run (from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`):
1. `npx tsc --noEmit` — MUST pass with 0 errors!
2. `python3 ../../qa/check_bundle.py . --source-only` — MUST pass with 0 errors and 0 warnings!
