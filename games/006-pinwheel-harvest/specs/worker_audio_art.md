# Worker B Spec: Storybook Procedural Art Library, Cozy Web Audio Synth & Tiered Haptics Engine

## Scope & Strict Boundaries
- **ONLY modify files inside `games/006-pinwheel-harvest/`**.
- **Owned files** (DO NOT touch `src/core/`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/`):
  - `games/006-pinwheel-harvest/src/audio/haptics.ts` (UPGRADE)
  - `games/006-pinwheel-harvest/src/audio/synth.ts` (UPGRADE)
  - `games/006-pinwheel-harvest/src/render/sprites.ts` (NEW)
- **Visual North Stars**: Inspect these 3 files FIRST before drawing anything:
  - `games/006-pinwheel-harvest/concept_art/key_art.jpg`
  - `games/006-pinwheel-harvest/concept_art/mockup_gameplay.jpg`
  - `games/006-pinwheel-harvest/concept_art/asset_sheet.jpg`
- **Zero External Assets / CDNs**: Everything MUST be 100% procedural Canvas 2D vector drawing & Web Audio API synthesis.

## 1. Tiered Haptics Engine (`src/audio/haptics.ts`)
Must satisfy `docs/INTERNAL_PLAYTEST_PROTOCOL.md` & `BRIEF.md`:
- Export `HapticKind = 'tap' | 'mark' | 'charge' | 'hit' | 'combo' | 'win' | 'fail'`
- Export `HapticEvent { timeMs: number; kind: HapticKind; pattern: number[]; supported: boolean }`
- Export `HapticsController`:
  - Distinct well-calibrated waveform patterns (crisp, tactile, never numbing!):
    - `tap`: `[10]` (UI buttons / mode switch)
    - `mark`: `[8]` (manual X mark / drag step — throttled to at most once per `55ms` during rapid drag so fingers never feel numb!)
    - `charge`: `[12, 24, 14]` (hover/press preview lock or hint reveal)
    - `hit`: `[16]` (normal pig placement)
    - `combo`: `[18, 22, 28]` (pinwheel `×2` double or high combo placement)
    - `win`: `[25, 45, 55]` (level victory celebration)
    - `fail`: `[40, 30, 40]` (conflict warning)
  - **Mandatory Background/Blur Suppression**:
    - `setBackgrounded(bg: boolean): void` — when backgrounded/hidden/blurred, `trigger()` MUST do NOTHING (do NOT call `navigator.vibrate`, do NOT log false triggers while hidden, and call `navigator.vibrate(0)` when entering background if supported!).
  - `setEnabled(enabled: boolean): void` & `isEnabled(): boolean`
  - `getLog(): ReadonlyArray<HapticEvent>` (returns up to last 150 events)
  - `clearLog(): void`

## 2. Cozy Storybook Web Audio Synthesizer (`src/audio/synth.ts`)
Must satisfy `docs/INTERNAL_PLAYTEST_PROTOCOL.md` & `docs/CRAZYGAMES_QA_CHECKLIST.md`:
- Export `AudioLogEntry` (matching `src/debug/debugBridge.ts`: `{ timeMs: number; sound: string; freqHz?: number; combo?: number; gain?: number; muted: boolean }`).
- Export `ProceduralAudio`:
  - Uses a master `DynamicsCompressorNode` + master `GainNode` (capped at `0.78`, guaranteeing ZERO clipping and every logged `gain <= 0.85`!).
  - `unlock(): void`: creates/resumes `AudioContext` on first user gesture.
  - `setUserMuted(muted: boolean): void`, `isUserMuted(): boolean`, `isMuted(): boolean`
  - `setAutoMuted(muted: boolean): void`: IMMEDIATELY suspends `AudioContext` when muted (tab hidden / blur / pagehide) and resumes only when `!muted && !userMuted`.
  - `getAudioLog(): ReadonlyArray<AudioLogEntry>` & `clearAudioLog(): void`
  - **CRITICAL TELEMETRY RULE**: Every `play*` method logs an `AudioLogEntry` with `{ timeMs, sound, freqHz, combo, gain, muted: this.isMuted() }`. If muted (or auto-muted), DO NOT emit any oscillator sound (still safe no-op; if autoMuted due to background, do not even wake AudioContext).
  - **Musical Sound Palette (warm, sunlit Poki/Nintendo storybook marimba + acoustic farm feel — never harsh square-wave beeps!)**:
    - `playTap()`: soft warm wooden button click (`freq ~ 420Hz`, gain `0.18`).
    - `playMark(added: boolean, dragStep = 0)`: crisp wooden peg tap (`added=true`: ascending pentatonic wood tap `330Hz..520Hz`; `added=false`: softer lower pluck `260Hz`, gain `0.14`, throttled safely during fast drag).
    - `playPigPlace(combo: number, newlyExcludedCount: number)`: layered cozy sound!
      1. Warm marimba pop rising along C-major pentatonic scale with `combo` (`C5, D5, E5, G5, A5, C6, D6, E6, G6`, so `freqHz` visibly ascends with `combo`!).
      2. Cute subtle cheerful pitch-bend chirp ("happy piglet squeak-pop", soft sine glide).
      3. Gentle grain-rustle sparkles proportional to `Math.min(newlyExcludedCount, 6)` staggered by `28ms`!
    - `playPinwheelDouble(combo: number)`: unforgettable "Balatro ×2" satisfaction!
      1. Airy filtered-noise wind-whoosh swell (`160ms`).
      2. Sparkling 3-note golden wind-chime arpeggio (`G5 → B5 → D6 → G6`) scaled slightly higher with `combo`!
      3. Warm low-mid bell resonance (`gain <= 0.32`).
    - `playGoldenGrain()`: crystalline high harp/glockenspiel glint (`1318.5Hz → 1760Hz`, gain `0.16`).
    - `playConflict()`: comical gentle cartoon boing / hollow wood wobble (`240Hz → 165Hz → 195Hz`, soft triangle, gain `0.22`).
    - `playUndo()`: soft descending wooden two-note blip (`440Hz → 330Hz`, gain `0.16`).
    - `playHint(stage: 1 | 2)`: gentle storybook chime (`stage 1`: warm fifth `523Hz→784Hz`; `stage 2`: sparkling triad `523→659→1046Hz`).
    - `playStar(starIndex: 1 | 2 | 3)`: bright star-pop chime ascending per star (`659Hz`, `784Hz`, `1046.5Hz`).
    - `playWin(stars: 1 | 2 | 3)`: joyful sunlit harvest fanfare (bright marimba + bell chord progression; extra triumphant golden arpeggio on 3★!).

## 3. Storybook Procedural Vector Art Library (`src/render/sprites.ts`)
Strictly match the visual craftsmanship of `concept_art/key_art.jpg`, `mockup_gameplay.jpg`, and `asset_sheet.jpg`:
- **Color Constants**:
  - `INK = '#4A2C1D'` (warm dark cocoa outline — NEVER pure black `#000`!)
  - `CREAM = '#FFF5E1'` (warm honey-cream highlight)
  - `WOOD_LIGHT = '#E8BE82'`, `WOOD_MID = '#C99252'`, `WOOD_DARK = '#8C582B'`
  - `GOLD_BRIGHT = '#FFD84D'`, `GOLD_DEEP = '#E59A1A'`
  - `CORAL_CONFLICT = '#EF5350'`
- **`REGION_PALETTES`** (9 distinct, sunlit, colorblind-friendly farm palettes with base, light bevel, shadow bevel, and motif type):
  0. `wheat`: Golden Wheat (`#F7CB54` / `#FFE17D` / `#D9A128`, motif `'wheat'`)
  1. `clover`: Coral Clover (`#F27E7E` / `#FFA4A4` / `#D15858`, motif `'clover'`)
  2. `meadow`: Sunny Meadow (`#8FD05E` / `#B4E886` / `#68A83B`, motif `'meadow'`)
  3. `pond`: Sky Pond (`#6CC4E6` / `#9EE0F7` / `#479BC0`, motif `'pond'`)
  4. `orchard`: Lavender Orchard (`#BC8FE6` / `#D7B6F5` / `#9567C2`, motif `'orchard'`)
  5. `pumpkin`: Pumpkin Patch (`#F49642` / `#FFB873` / `#CE6E1E`, motif `'pumpkin'`)
  6. `mint`: Sage Mint (`#5EC6A8` / `#8DE0C7` / `#3D9E82`, motif `'mint'`)
  7. `apricot`: Sunburst Peach (`#F5B183` / `#FFD1B0` / `#D18758`, motif `'apricot'`)
  8. `flax`: Periwinkle Flax (`#82A3EA` / `#B0C7F7` / `#5A7CC7`, motif `'flax'`)
- **Exported Drawing Primitives** (all pure Canvas 2D, crisp at any DPR, zero external images):
  1. `drawWoodTableBackground(ctx, width, height, time)`: Warm honey-cream tabletop planks with subtle grain lines, plank seams, warm vignette, and soft diagonal golden sunlight beams from top-left!
  2. `drawWoodenFrame(ctx, x, y, w, h, borderThickness)`: Carved storybook wooden board frame with corner square wood joints, bevel highlights, rivets/pegs, and soft grounded drop shadow (matching `mockup_gameplay.jpg`!).
  3. `drawRegionTile(ctx, x, y, size, regionId, seed, isHovered, isGolden, time)`: Rounded beveled farm tile with top specular sheen, bottom depth edge, subtle low-contrast storybook motif (wheat stalks, tiny clover blooms, grass tufts, pond ripples+lilypad, blossoms, pumpkin ribs, etc.), and optional Golden Harvest `+2` shimmering wheat corner glow + crisp `+2` mini-medallion!
  4. `drawPicketFence(ctx, x1, y1, x2, y2, thickness, orientation: 'h' | 'v')`: Warm cream-white & light-wood miniature picket fence separating neighboring cells of DIFFERENT regions! Crisp `#4A2C1D` outline, cute fence posts and horizontal rails so region shapes pop effortlessly at 1280×720 AND 390×844!
  5. `drawPiglet(ctx, cx, cy, size, variant: 'sleepy' | 'placed' | 'bonus' | 'conflict', time: number, popScale?: number)`:
     - Hand-crafted multi-part Canvas vector piglet matching `asset_sheet.jpg`!
     - Soft rosy pink `#FFAEB9` / `#FFD0D7` body with `#4A2C1D` warm cocoa outline, cute ears, oval pink snout with 2 nostrils, blushing cheeks, tiny hooves, curly tail!
     - `'placed'`: happy smiling piglet wearing a woven golden straw hat with red ribbon band, gentle breathing idle bob!
     - `'bonus'`: jubilant piglet raising tiny hooves with a shiny golden crown & twinkling sparkles!
     - `'conflict'`: panicked dizzy piglet with spinning spiral eyes, wavy worried mouth, and animated blue sweat drops!
     - `'sleepy'`: curled snoozing piglet with soft blue nightcap & floating gentle `Z`s!
  6. `drawPinwheel(ctx, cx, cy, size, spinAngle, burstGlow, showBadge)`: 4-blade golden origami/wooden pinwheel with alternating light/deep gold curved blades, warm cocoa outline, central peg, soft spinning aura when `burstGlow > 0`, and a crisp high-contrast `×2` pill badge tucked cleanly at bottom-right!
  7. `drawExcludeMark(ctx, cx, cy, size, kind: 'manual' | 'auto', scale?: number)`:
     - `'manual'`: bold, warm carved cocoa-wood `×` peg (`#6E3E22` fill, `#4A2C1D` stroke, subtle cream highlight) — unmistakable player draft mark!
     - `'auto'`: softer wooden peg + tiny white storybook daisy dot (slightly lower opacity `0.58`, distinctly lighter/smaller than manual X so player immediately distinguishes auto-ruled-out vs manual draft marks!).
  8. `drawWheatGrain(ctx, x, y, angle, scale, alpha)`: Detailed little golden wheat ear with glowing trail aura for flying harvest arcs!
  9. `drawStar(ctx, cx, cy, outerR, filled, glow, withWheatSprig?)`: Plump cartoon golden star (with warm cocoa outline, specular highlight, optional tiny wheat sprig like `mockup_gameplay.jpg`!).
  10. `drawWoodPlaque(ctx, x, y, w, h, radius)`: Rope-bound wooden plaque (like `LVL 1` in `mockup_gameplay.jpg`) for HUD labels and victory modals!
  11. `drawWoodCircleButton(ctx, cx, cy, radius, icon: ButtonIconKind, opts?: { active?: boolean; disabled?: boolean; badge?: string; badgeColor?: string; pressed?: boolean; pulse?: number })`:
      - Supports icons: `'undo' | 'autox' | 'hint' | 'audio_on' | 'audio_off' | 'haptics_on' | 'haptics_off' | 'restart' | 'pig' | 'mark' | 'cycle' | 'levels' | 'daily' | 'next' | 'close'`
      - Matches `asset_sheet.jpg` UI Controls: concentric warm-wood ring, cream recessed center, bold `#4A2C1D` icon, optional pill badge (e.g. green `ON` / gray `OFF` or mode dot).
  12. `drawHarvestBasket(ctx, cx, cy, size)` & `drawVictoryMedal(ctx, cx, cy, size, stars, time)`: Charming woven basket overflowing with golden wheat + 3-star ribbon medallion for the victory panel!
  13. `drawOutlinedText(ctx, text, x, y, opts)`: Clean bold rounded typography helper with warm `#4A2C1D` outline and `#FFF9EE` (or custom) fill, centered or aligned cleanly.

## Acceptance Criteria & Reporting
- Ensure all TypeScript types compile cleanly (`source ../../scripts/env.sh && npm run typecheck` inside `games/006-pinwheel-harvest`).
- Ensure ZERO external URLs/CDNs and ZERO unused/broken exports.
- Report back to Sub-Project Lead via:
  `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31 --type done --subject '[006-pinwheel-harvest] Worker B Audio, Haptics & Sprites Complete' --body '<concise summary of exports and typecheck>' --json`
