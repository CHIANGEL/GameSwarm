# Worker B Spec: Procedural Web Audio Synth, Alchemy Visual Theme & Fixed-Pool VFX

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (Alchemy Cannon Jam / 魔药流沙炮台)
- **STRICT FILE BOUNDARY**: You may ONLY create/edit:
  - `games/001-alchemy-cannon-jam/src/audio/synth.ts`
  - `games/001-alchemy-cannon-jam/src/render/theme.ts`
  - `games/001-alchemy-cannon-jam/src/render/particles.ts`
  - `games/001-alchemy-cannon-jam/src/render/primitives.ts`
- Do NOT touch `src/core/`, `src/main.ts`, `src/debug/`, `src/render/canvasRenderer.ts`, or any file outside `games/001-alchemy-cannon-jam/`.
- **Visual Reference**: Read the 3 approved concept art files inside `games/001-alchemy-cannon-jam/concept_art/` (`key_art.jpg`, `mockup_gameplay.jpg`, `asset_sheet.jpg`) to match the exact Dark Slate Alchemical Workshop × Warm Brass × Luminous Crystal Voxel palette and geometric runes.
- **Zero External Assets / CDN**: 100% procedural Canvas 2D drawing primitives and Web Audio API synthesis.
- **Report Back**: When done, report back to Sub-Project Lead using:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker B Done] Audio Synth + Alchemy Theme + VFX Pool' \
    --body '<summary of modules, palette, audio voices, and tsc verification>' \
    --json
  ```

## Target Files & Detailed Specification

### 1. `games/001-alchemy-cannon-jam/src/audio/synth.ts` (`ProceduralAudio`)
Keep existing public methods (`unlock()`, `setUserMuted(muted)`, `isMuted()`, `setAutoMuted(muted)`, `playPop(combo)`, `playWin()`) so starter code stays compatible, and add rich, crisp, ASMR-grade procedural sound voices:
- `playSlide()`: Soft tactile crystal-on-slate whoosh/click (short bandpass-filtered noise + gentle wooden thud).
- `playSandPour(durationSec?: number)`: ASMR shimmering sand pouring sound (high-passed pink/white noise sweep + sparkling ascending crystalline micro-chimes representing `0% -> 100%` glass pipe fill!).
- `playCannonReady()`: Crisp brass pneumatic lock + bright harmonic chime when pipe reaches 100%.
- `playCannonShot(combo: number)`: Punchy rapid-fire alchemical bolt ("da-da-da!") with combo pitch escalation (`Math.pow(1.045, Math.min(combo, 20))`), snappy transient + laser zap tail. Keep gain balanced so rapid 12-shots/sec bursts sound thrilling without clipping (use a master `DynamicsCompressorNode` or gentle master gain!).
- `playVoxelShatter(combo: number)`: High crystalline gem-crack sparkle (short triangle/sine FM ping + tiny noise burst).
- `playIceMelt()`: Crisp frosty glass crackle.
- `playKeyUnlock()`: Golden brass padlock click + celebratory 2-note fifth chime.
- `playSlotWarn()`: Subtle low pulsing brass warning tone when 3/4 slots are occupied & blocked.
- `playToolUse()`: Warm magical chime for Undo / Melt / Hint.
- `playLose()`: Gentle descending minor brass cadence (not harsh).
- `toggleMute(): boolean`: Convenience toggle returning new `userMuted` state.
- **Audio Safety**: Master gain node + DynamicsCompressor to prevent distortion; strict `try/catch` around `AudioContext` creation/resume; auto-mute suspends context cleanly and never leaks oscillators.

### 2. `games/001-alchemy-cannon-jam/src/render/theme.ts`
Export `export type ThemeColorKey = 'red' | 'green' | 'blue' | 'amber';` (structurally identical to `AlchemyColor`) and rich color definitions matching `concept_art/asset_sheet.jpg`:
- Background & Workshop palette:
  - Deep slate navy gradient (`#0B1322` → `#132038` → `#0A101E`)
  - Subtle alchemical blueprint grid (`rgba(56, 189, 248, 0.045)`)
  - Warm Brass metallic gradient stops (`#E8C57B`, `#D4A359`, `#9C7133`, `#5B3E16`)
  - Recessed tile board floor (`#182336`, `#1F2D45`, grid bevel `#2A3B58`)
- 4 Alchemy Crystal Palettes (`ALCHEMY_PALETTE: Record<ThemeColorKey, AlchemyPalette>`):
  - `'red'` (Ruby Alchemy): `main: '#FF4D6D'`, `light: '#FF8FA3'`, `dark: '#A4133C'`, `deep: '#590D22'`, `glow: 'rgba(255, 77, 109, 0.65)'`, `rune: 'diamond'`
  - `'green'` (Emerald Alchemy): `main: '#2EE59D'`, `light: '#7BF4C2'`, `dark: '#0E8F5B'`, `deep: '#064E3B'`, `glow: 'rgba(46, 229, 157, 0.65)'`, `rune: 'leaf'`
  - `'blue'` (Sapphire Alchemy): `main: '#38BDF8'`, `light: '#93DFFF'`, `dark: '#0284C7'`, `deep: '#0C4A6E'`, `glow: 'rgba(56, 189, 248, 0.65)'`, `rune: 'droplet'`
  - `'amber'` (Amber Alchemy): `main: '#FBBF24'`, `light: '#FDE68A'`, `dark: '#B45309'`, `deep: '#78350F'`, `glow: 'rgba(251, 191, 36, 0.65)'`, `rune: 'star'`

### 3. `games/001-alchemy-cannon-jam/src/render/primitives.ts`
High-craft procedural Canvas 2D drawing utilities matching `asset_sheet.jpg` & `mockup_gameplay.jpg`:
- `drawRoundedRect(ctx, x, y, w, h, r)`
- `drawAlchemyRune(ctx, colorKey, cx, cy, size, alpha?)`: Draws crisp, colorblind-friendly white/translucent geometric runes:
  - `'red'`: Concentric double diamond (`◇` inside `◇`)
  - `'green'`: Botanical leaf with central vein
  - `'blue'`: Smooth glossy water droplet with specular dot
  - `'amber'`: Crisp 4-point / 8-point starburst
- `drawCrystalTile(ctx, x, y, size, colorKey, opts)`: Draws a glossy 2.5D beveled gem block tile with top specular highlight, lower depth shadow, inner bevel, and centered alchemy rune. Supports connected neighbor flags (`connectTop/Bottom/Left/Right`) so multi-cell L/T/2×2 polyomino blocks look like cohesive sculpted alchemical blocks!
- `drawIceOverlay(ctx, x, y, size, iceCount)`: Semi-transparent crystalline frosted ice cube shell with diagonal frost sheen, cracks, and a crisp dark-rimmed numeric countdown badge (`iceCount`).
- `drawKeyBadge(ctx, cx, cy, radius)`: Gleaming golden brass key medallion overlay on key blocks.
- `drawPadlockBadge(ctx, cx, cy, radius)`: Brass padlock icon on locked conduit gates.
- `drawBrassFrame(ctx, x, y, w, h, thickness)`: Ornate beveled warm-brass workshop border with dark corner plates and metallic corner rivets (just like `mockup_gameplay.jpg`!).
- `drawGlassPipe(ctx, points, width, colorKey, fillRatio, isLocked, pulseTime)`: Draws a curved or straight translucent glass conduit tube with brass end-collars, glass specular reflection stripe, glowing liquid/sand fill from `0..1`, and optional `100%` golden-red badge when full!
- `drawAlchemyCannon(ctx, cx, cy, scale, angleRad, colorKey, opts)`: Draws a chunky brass-and-glass alchemy cannon mounted on a colored base carriage:
  - `chargeProgress` (0..1 glowing glass chamber fill)
  - `recoil` (0..1 barrel kickback)
  - `ammo` (clean bold badge)
  - `state` (`'charging' | 'firing' | 'waiting'`, with muzzle glow when firing or subtle amber warning pulse when waiting & rail crowded)
- `drawIsoVoxel(ctx, cx, cy, size, colorKey, opts)`: Draws a 2.5D isometric crystal cube (top face, left face, right face, beveled glossy edge highlight, subtle inner-core shading when occluded vs luminous rim when exposed, optional crack lines!).

### 4. `games/001-alchemy-cannon-jam/src/render/particles.ts` (`VfxPool`)
- **Fixed-Size Particle Pool** (`MAX_PARTICLES = 400`, zero GC churn during heavy bursts!) + `MAX_BEAMS = 24` + `MAX_POPUPS = 32`.
- All updates strictly `dt`-driven (`Math.min(dt, 0.05)`).
- Emitters:
  - `emitSandStream(fromX, fromY, toX, toY, colorKey, count)`: Sparkling fine sand grains streaming along curve toward glass pipe mouth!
  - `emitVoxelShatter(x, y, colorKey, count)`: Tumbling 2.5D diamond/square crystal shards + radial sparkles with gravity & air drag.
  - `emitBeam(fromX, fromY, toX, toY, colorKey)`: Luminous glowing laser/alchemical bolt beam with white core, colored outer halo, and impact starburst that fades smoothly over ~0.16s.
  - `emitPopup(x, y, text, colorKey)`: Juicy floating `+12` / `100%` / `UNLOCK!` popup with elastic pop-in scale and upward float fade!
  - `emitIceBurst(x, y)` / `emitKeyBurst(x, y)` / `emitVictoryBurst(cx, cy, width, height)`
- `update(dt: number)` and `render(ctx: CanvasRenderingContext2D)` and `clear()`.

## Verification
Before reporting back, run (from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`):
- `npx tsc --noEmit` to ensure zero TypeScript errors across all 4 files (and keeping compatibility with existing `src/main.ts`).
- Verify zero external URLs/CDNs.
