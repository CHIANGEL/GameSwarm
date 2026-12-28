# Worker B Spec: European/American Cartoon Vector Sprites & Web Audio Marimba/Chime Synth

## Role & Ownership
You are Worker B (`codex`, `gpt-6.3-astra`, `max`) for GameSwarm game `005-firefly-canals` (**Firefly Canals · 萤河灯船 · 欧美卡通版**).
**Sub-Project Lead Session**: `orca_session_id:ee8338a3-6cfc-4c17-bff6-0e8688dfc3f7`

### File Boundary (STRICT)
ONLY create/edit these files inside `games/005-firefly-canals/`:
- `games/005-firefly-canals/src/audio/synth.ts`
- `games/005-firefly-canals/src/render/palette.ts`
- `games/005-firefly-canals/src/render/cartoonSprites.ts`

DO NOT edit `src/core/*`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/*`, or anything outside `games/005-firefly-canals/`.
Wait: `src/render/cartoonSprites.ts` MUST NOT import types from `src/core/types.ts` (to stay 100% decoupled while Worker A builds `src/core/`); instead define lightweight string union parameters (`'idle' | 'speeding' | 'dizzy' | 'win'`, `'add_coral' | 'add_honey' | 'mul_windmill' | 'mul_lighthouse' | 'sub_fog'`, etc.) that match Worker A's types identically!

---

## 1. Visual Reference (MUST READ FIRST!)
Before writing any drawing code, inspect the 3 approved concept art files in:
- `games/005-firefly-canals/concept_art/key_art.jpg`
- `games/005-firefly-canals/concept_art/mockup_gameplay.jpg`
- `games/005-firefly-canals/concept_art/asset_sheet.jpg`

### Visual Style Non-Negotiables (Poki / CrazyGames European-American Cartoon Standard)
- **Thick Comic Ink Outline**: `#141B38` on ALL characters, boats, bridges, cottages, trees, badges, charms, and HUD buttons (`lineJoin = 'round'`, `lineCap = 'round'`).
- **Two-Tone Cel Shading**: Clean bright base fill + crisp shadow/highlight band (NO muddy gradients, NO generic flat circles, NO cheap programmer art!).
- **High-Contrast Color Palette (`src/render/palette.ts`)**:
  - `ink`: `'#141B38'` (Comic Ink Outline)
  - `canalDeep`: `'#1D317A'` (Twilight Royal Canal)
  - `canalMid`: `'#2846A8'`
  - `canalBright`: `'#3B6CE6'`
  - `canalRipple`: `'rgba(147, 197, 253, 0.35)'`
  - `skyTop`: `'#2E2B78'`
  - `skyBottom`: `'#1E317A'`
  - `meadowTop`: `'#52D67A'` / `'#4ADE80'`
  - `meadowShade`: `'#2EA85B'`
  - `bankStone`: `'#6B7A99'` / `'#4A5878'` (2.5D curved canal stone quay edge)
  - `fireflyGold`: `'#FFD166'`
  - `fireflyAmber`: `'#F59E0B'`
  - `coralBridge`: `'#FF5964'` / `'#FB7185'`
  - `honeyBridge`: `'#F59E0B'` / `'#FBBF24'`
  - `berryBridge`: `'#A855F7'` / `'#C084FC'`
  - `lighthouseBridge`: `'#EC4899'` / `'#F472B6'`
  - `fogBridge`: `'#64748B'` / `'#94A3B8'`
  - `cream`: `'#FFF7E6'`
  - `woodLight`: `'#C98349'`
  - `woodMid`: `'#A66230'`
  - `woodDark`: `'#78411D'`

---

## 2. Procedural Vector Cartoon Sprite Library (`src/render/cartoonSprites.ts`)
Export polished, reusable Canvas 2D drawing functions (all centered cleanly around `(x, y)` with `scale` and animation `time` in seconds, strictly `deltaTime`-friendly):

1. **`drawOtterCaptain(ctx, x, y, opts)`**:
   - `opts: { scale: number; facing: number; mood: 'idle' | 'speeding' | 'dizzy' | 'win'; time: number; lanternGlow: number; bounce?: number }`
   - Faithfully reproduces `asset_sheet.jpg` OTTER CAPTAIN POSES:
     - **Wooden rowboat** with curved plank seams, rim highlight, water splash/ripple base (extra foamy splashes when `speeding`!), and **glowing bow lantern** on the front prow with warm radial glow proportional to `lanternGlow`.
     - **Cute round Otter Captain**: brown body `#8B5A3C`, lighter cream belly & round snout `#E5C39C`, shiny dark oval nose, cute whiskers, rounded ears.
     - **Yellow fisherman rain hat** `#FFD166` with curved brim, `#F59E0B` ridge highlight, `#141B38` thick ink outline.
     - **Red fluttering scarf** `#FF5964` with twin animated tails waving behind!
     - **Wooden oar** held in paws (waving gently in `idle`, rowing fast in `speeding`, dropped/flailing in `dizzy`, both paws raised triumphantly in `win`!).
     - **4 distinct comedic facial expressions**:
       - `'idle'`: Big expressive white cartoon eyes with glossy pupils (periodic cute blink every ~3s), happy rosy smile.
       - `'speeding'`: Forward-leaning energetic grin, wide excited eyes, bright directional headlight beam from the bow lantern, frothy white side water splashes!
       - `'dizzy'`: Spinning spiral eyes (`@ @`), open wavy "uh-oh!" mouth, flying blue cartoon sweat droplets, subtle horizontal boat wobble!
       - `'win'`: Joyful squinted crescent eyes (`^ ^`), wide open cheering laugh, raised paws, sparkling golden stars & circling tiny fireflies!

2. **`drawCartoonBridge(ctx, x, y, angle, opts)`**:
   - `opts: { kind: 'add_coral' | 'add_honey' | 'mul_windmill' | 'mul_lighthouse' | 'sub_fog'; label: string; scale: number; visited: boolean; popScale: number; time: number; hovered?: boolean }`
   - Faithfully reproduces `asset_sheet.jpg` PUZZLE BRIDGES & `mockup_gameplay.jpg`:
     - Rotated along the canal normal (`angle`), drawn with arched 2.5D cartoon bridge deck, railings/posts, brick/plank texture accents, thick `#141B38` outline, and soft shadow on the water underneath!
     - `add_coral`: Warm coral-red bridge with glowing golden corner lanterns on the 4 posts.
     - `add_honey`: Warm honey-gold stone bakery arch bridge with cozy arch stones.
     - `mul_windmill`: Berry-violet stone arch bridge + cute miniature cream/purple windmill tower on the side with **smoothly rotating 4-blade sails** (spins faster when `visited`!).
     - `mul_lighthouse`: Berry-pink stone arch bridge + miniature red/cream striped lighthouse tower with **rotating golden light cone**.
     - `sub_fog`: Cool slate-gray stone arch bridge with softly drifting semi-transparent mist clouds.
     - **Giant Speech-Bubble / Pill Numeric Badge** drawn upright (unrotated, always crisp and readable!) above the bridge center:
       - Color-coded pill with thick `#141B38` border, bottom pointer tail, glossy top highlight bar, bold white text with dark comic outline (`+3`, `+5`, `×2`, `×3`, `-2`).
       - When `visited === true`: Bridge gets a golden lit rim; badge shrinks slightly (`0.82x`) and shows a warm settled tint + tiny golden sparkle/check dot so unvisited bridges visually pop!

3. **`drawVillageCottage(ctx, x, y, opts)`**:
   - `opts: { scale: number; lit: boolean; litProgress: number; roofVariant: 'coral' | 'amber' | 'plum'; time: number; seed: number }`
   - Reproduces `asset_sheet.jpg` VILLAGE COTTAGES:
     - Charming 2.5D storybook cottage with pitched roof, timber trim, stone chimney, wooden door, two glowing/unlit multi-pane windows, soft drop shadow, thick `#141B38` ink outline.
     - Unlit (`lit === false`): Deep twilight muted roof & dark slate-blue windows (`#283659`).
     - Lit (`lit === true`): Warm radiant golden windows (`#FFD166` + soft radial glow halo spilling onto the grass), warm brightened roof, and cute cartoon drifting white chimney smoke puffs!

4. **`drawCartoonTree(ctx, x, y, scale, time, seed)`** & **`drawWildflower(ctx, x, y, scale, color)`**:
   - Fluffy multi-puff storybook green trees (`#2E8B57` / `#4ADE80`) with cel-shaded crown highlight, brown trunk, gentle breeze sway, `#141B38` outline.

5. **`drawCharmMedallion(ctx, x, y, radius, opts)`**:
   - `opts: { charmId: 'golden_oar' | 'echo_bell' | 'firefly_jar' | 'rainbow_lantern' | 'twin_windmill' | 'clover_compass'; badge: string; style: 'plaque' | 'medallion'; selected?: boolean; hovered?: boolean; time: number }`
   - Reproduces `asset_sheet.jpg` CHARM MEDALLIONS & `mockup_gameplay.jpg` bottom-left wooden hang tags!
   - Drawn as carved warm wood medallion/tag with wood grain lines, metal hang ring (for `'plaque'` style), thick `#141B38` ink outline, custom detailed cartoon vector icon for each of the 6 charms:
     - `golden_oar`: Gleaming diagonal golden paddle with sparkles.
     - `echo_bell`: Tilted golden brass bell with ringing comic sound arcs.
     - `firefly_jar`: Glass mason jar with cork lid & 3 animated glowing fireflies inside.
     - `rainbow_lantern`: Ornate lantern emitting soft prismatic rays.
     - `twin_windmill`: Cute purple-and-gold windmill icon with turning blades.
     - `clover_compass`: Golden brass compass rose with 4-leaf accent.
   - Crisp bottom pill showing `badge` (e.g. `1st +2`, `4th 2×`, `+N +1`).

6. **`drawComicButton(ctx, x, y, radius, opts)`** & **`drawHudLanternPill(ctx, x, y, w, h, opts)`** & **`drawFirefly(ctx, x, y, scale, time, seed)`**:
   - Glossy Poki/CrazyGames round comic buttons (`undo` purple, `reset` royal blue, `sound_on` emerald green, `sound_off` muted coral, `hint` golden yellow) with thick `#141B38` outline, bottom bevel shadow, top crescent gloss highlight, and crisp vector icon!
   - Top-left Lantern Score Pill matching `mockup_gameplay.jpg`: golden wood-bevel rounded pill, detailed glowing hanging lantern icon on left, huge bold `14 / 18` text, and golden star progress bar tucked neatly underneath!

---

## 3. Web Audio Procedural Synthesizer (`src/audio/synth.ts`)
Upgrade `games/005-firefly-canals/src/audio/synth.ts` with rich, crisp, musical zero-asset Web Audio synthesis:
- Maintain full compliance with `unlock()`, `setUserMuted()`, `toggleUserMuted()`, `isMuted()`, `setAutoMuted()` (auto-suspend on `visibilitychange`/`blur`/`pagehide`, resume cleanly on focus when not user-muted).
- Sound palette:
  1. `playMarimbaAdd(combo: number)`: Warm wooden marimba strike (fundamental sine + 4th harmonic wooden overtone with fast percussive decay) stepping up a cheerful major pentatonic scale (`C5, D5, E5, G5, A5, C6, D6, E6, G6`) as `combo` climbs!
  2. `playWindChimeMul(multiplier: number, combo: number)`: Sparkling wind-chime / celesta shimmer chord (staggered high crystalline sine/triangle partials + shimmering fifth/octave harmonic) — bigger and brighter for `×3`!
  3. `playFogSub()`: Soft hollow low wood-block thud + brief filtered noise mist whoosh (gentle warning, never harsh).
  4. `playUndo()`: Crisp downward 2-note wooden marimba blip (satisfying zero-friction backtrack feel).
  5. `playWaterSplash()`: Subtle soft filtered noise ripple when starting drag or changing dock.
  6. `playDizzy()`: Comedic cartoon descending slide + gentle wobble boing when Otter gets dizzy!
  7. `playWin()`: Celebratory ascending marimba + sparkling wind-chime fanfare + 2–3 subtle firework pop sparkles!
  8. `playCharmPick()`: Magical warm wooden chord + chime shimmer when choosing a wooden plaque charm.
  9. `playClick()`: Snappy crisp UI wooden button tap.
  10. Keep `playPop(combo)` as an alias to `playMarimbaAdd(combo)` so existing starter callers stay type-compatible until Worker C wires everything!

---

## Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/005-firefly-canals/` to confirm zero TypeScript errors.
2. Confirm zero external URLs / CDN references and zero hardcoded 60fps assumptions.
3. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:ee8338a3-6cfc-4c17-bff6-0e8688dfc3f7 \
  --type status \
  --subject '[Worker B] Cartoon Sprites & Marimba Audio Synth Ready' \
  --body '<summary of implemented sprites and audio voices>' \
  --json
```
