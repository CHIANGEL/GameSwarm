# Worker v7-Juice-3D-Audio Engineering Spec — 2×2 Multi-Berry Cells + 1,300-Voxel Culled 3D Stage + Hit-Flash/Tremor/360 Shards + 14-Voice Polyphonic Anti-Clipping Audio

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_v3_juice_controls_onboarding.md` (Global Iron Rule #11 — 001 Priority #2 Overhaul)
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `07097d0` with v7-Core 1-cell-4-shots & 212→1,200 mini-voxel sculptures landed)
> **Strict File Ownership (ONLY modify these 6 files)**:
> - `src/render/theme.ts`
> - `src/render/primitives.ts`
> - `src/render/particles.ts`
> - `src/render/voxelStage3d.ts`
> - `src/audio/synth.ts`
> - `src/audio/haptics.ts`
>
> **DO NOT** touch `src/core/*`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/*`, `scripts/*`, `qa_report/*`, `cover.jpg`, `GAME_META.json`, or ANY file outside `games/001-alchemy-cannon-jam/`. Close ALL browsers & HTTP servers cleanly before exit!

---

## 1. Exact Requirements by File

### 1.1 `src/render/theme.ts`
- Raise `MAX_VOXELS` from `720` → **`1300`** (supporting Lv 50 `1,200` mini-voxels with generous headroom).

### 1.2 `src/render/primitives.ts`
1. **2×2 Plump Mini-Berry Quad Inside Every Fruit Cell (`drawCrystalTile`)**:
   - Upgrade `drawCrystalTile` so each grid cell draws a super-appetizing, crisp **`2×2` quad of 4 plump mini-fruits** (4 mini strawberries / kiwis / blueberries / mangos / grapes / cocoa truffles) with glossy highlights — visually telegraphing **`1 CELL = 4 MINI SHOTS`** at a single glance!
   - Keep the 2×2 quad crisp and legible even on `7×7` mobile cells (`~44–52 px`) and ensure translucent ice frost, key badges, rail arrows, and Stage 3's total-ammo pill remain razor-sharp on top!
   - Optionally allow `CrystalTileOptions` to accept `berryCount?: 1 | 4` (default `4` for board blocks, `1` if any mini badge wants a single icon).
2. **Total Block Ammo Pill Helper (`drawBlockAmmoPill`)**:
   - Export a clean, high-contrast miniature pill helper for Stage 3 (`canvasRenderer.ts`) to stamp the exact block ammo (`8 / 12 / 16 / 20 / 24`, strictly `block.cells.length * 4`) cleanly onto each board block without covering key/ice/rail indicators!
3. **Flashing Spotlight Pulse Ring Helper (`drawSpotlightPulseRing`)**:
   - Export a reusable high-frequency breathing double-ring helper for Stage 3's v3.0 Spotlight Onboarding:
     ```ts
     export function drawSpotlightPulseRing(
       ctx: CanvasRenderingContext2D,
       x: number, y: number, w: number, h: number, radius: number,
       phase: number,
       accentColor?: string,
     ): void
     ```
     Draws a vibrant dual-layer pulsing ring (warm electric gold `#FFE066` + bright cyan/white `#67E8F9` expanding halo) whose scale, glow width, and alpha modulate dramatically across `phase` (`0..2π`) so it is unmistakable both to human eyes and in multi-frame Playwright audits!
4. **Update `drawRulesCardIllustration(ctx, i)`**:
   - Card 0 (`1 CELL = 4 SHOTS`): Clearly depicts a 3-cell strawberry block containing `2×2` mini-berries per cell (`= 12`) loading Strawberry Cat (`12`) and stacking same color (`36+`)!
   - Cards 1–3 remain super crisp and aligned with v7.

### 1.3 `src/render/voxelStage3d.ts`
1. **Capacity & Subdivided Coordinates**:
   - Use `MAX_VOXELS` (`1300`) for `InstancedMesh` and all per-voxel arrays/masks (1 single draw call for all 1,200 mini-voxels!).
   - Raise `maxOrnaments` from `96` → **`160`** (v7-Core measured Lv 30 = `111` ornaments!).
   - Update `addThemeDetails` to use v7-Core's new subdivided coordinates and single-point `accent` anchors cleanly across ALL 50 themes (inspect `src/core/sculptures3d.ts` to match exact lattice & accent conventions!).
2. **Interior Surface Culling (Performance Boost at 1,200 Mini-Voxels!)**:
   - Ensure completely buried interior mini-voxels (all 6 orthogonal neighbors alive) have zero-scale instance matrices until at least 1 neighbor is shattered, so even the `1,200`-voxel Lv 50 Mecha Dragon only rasterizes visible exterior shells on SwiftShader while immediately popping newly uncovered inner colors as outer shells peel away!
3. **High-Impact Juice: 360-Instance 3D Shard Waterfall + Hit-Flash White + Damped Sculpture Tremor**:
   - Raise the 3D tumbling debris pool (`capacity`) from `260` → **`360`** instances so multi-cannon 40–80 shots/sec barrages send an exhilarating waterfall of glossy 3D mini-cubes cascading off the turntable!
   - **Hit-Flash White (`55 ms`)**: When `voxel_shatter` / `cannon_fire` strikes the sculpture, flash immediate neighbor surface voxels (or a bright impact halo / emissive flash pulse on nearby struck voxels) crisp luminous white-gold for `~55 ms` so high-speed hits visually sparkle across the 3D model!
   - **Damped 3D Sculpture Tremor**: Each rapid hit injects a tiny capped recoil tremor (`<= 0.055` world units, smoothly damped via `dt`) into the sculpture group so continuous barrages make the 3D toy tremble dynamically without causing camera nausea!
4. **50-Theme Framing Verification**:
   - Confirm ALL 50 subdivided themes (`Lv 1` 212 → `Lv 50` 1,200 mini-voxels) across `0°/90°/180°/270°` × 4 viewports (`390×844`, `375×667`, `412×915`, `1280×720`) fit cleanly with ZERO clipping and `>= 18 px` clearance from the upper-right pause button!

### 1.4 `src/render/particles.ts`
- Expand zero-allocation fixed pools to **`500` particles / `36` beams / `40` popups** so 2–4 simultaneous staggered cannons firing 16–22 shots/sec each NEVER exhaust the beam/particle pools!
- Add a punchy bright **hit-flash burst** sparkle at impact coordinates (`emitImpactFlash(x, y, color)`) while preserving all existing emitters (`emitBlockSpawn`, `emitCannonMerge` with desktop right-of-dock clearance & `+k` coalescing!).

### 1.5 `src/audio/synth.ts` (14-Voice Polyphonic Anti-Clipping Layered Audio Pool!)
- Upgrade `ProceduralAudio` to a true **12–16 voice (`MAX_VOICES = 14`) polyphonic anti-clipping audio pool**:
  - Track `activeVoices` accurately (increment on voice start, decrement on `onended` / cancel, cap concurrent shot/shatter voices at `14` via oldest-voice stealing or smooth gate).
  - Lower minimum shot/shatter spacing from `55 ms` → **`28 ms`** so 2–4 staggered cannons produce **`30–60` rich overlapping musical hits in a 2-second burst window**!
  - **Pitch Climbing + Organic Micro-Detune**:
    - Musical pitch ramp climbing clearly with combo (`base * 2^((step) / 12)` over a bright 2-octave pentatonic/chromatic ladder with cycling registers across `marimba` / `bell` / `chime`) + tiny organic `±1.2%` pitch micro-detune so high-speed streams sound sparkling and alive, never robotic!
  - **Hard Anti-Clipping Master Bus (`peak < 0.85`, iron rule `< 0.92`)**:
    - Add a gentle `WaveShaperNode` soft-limiter (`tanh` saturation curve) before `DynamicsCompressorNode` (`threshold: -14`, `knee: 8`, `ratio: 10`, `attack: 0.0015`, `release: 0.10`) AND dynamic polyphony gain attenuation (`peak / Math.sqrt(Math.max(1, activeVoices))`)!
    - Raise audio log ring buffer `LOG_CAPACITY` from `300` → **`600`** so dense 2-second burst windows are 100% captured in `getAudioLog()`, and include **`activeVoices: number`** on `AudioLogEntry`!
  - Preserve 100% blur/hidden mute (`gain: 0, muted: true`), `playBlockSpawn`, `playCannonMerge`, `playWin(isBoss)`, and all existing methods!

### 1.6 `src/audio/haptics.ts`
- Add `'super_merge'` (`[16, 20, 24, 18, 28]`, priority `3`) and `'boss_win'` (`[28, 36, 40, 36, 65]`, priority `4`) to `HapticEventName`, `PATTERNS`, and `PRIORITY`!
- Preserve ~25% 1-heavy-3-light high-combo cadence during continuous rapid bursts (`comboAccentTick` preserved across loads/merges!) AND **0 non-zero `navigator.vibrate()` calls when suspended/blurred/hidden/disabled**!

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Run:
   - `npx tsc --noEmit` (or esbuild + tsc check on your 6 modules + `src/core/`)
   - `node scripts/test_core.mjs` → PASS
   - `python3 ../../qa/check_bundle.py . --source-only` → **PASSED (0 errors, 0 warnings)**
3. Run fast SwiftShader & Web Audio verification (saving temp artifacts ONLY in gitignored `test-results/v7-juice/` and **CLEANLY CLOSING ALL BROWSERS & HTTP SERVERS BEFORE EXIT!**):
   - Verify 50 themes × 4 angles × 4 viewports (especially Lv 1 212, Lv 30 111 ornaments, Lv 50 1,200 mini-voxels Mecha Dragon) render with `gl.getError() === 0`, ZERO clipping, pause clearance `>= 18 px`, 1 draw call for sculpture + interior culling active, and crisp hit-flash white + 360 shards!
   - Verify `ProceduralAudio` 2-second 4-cannon burst test logs **`>= 30` polyphonic pitch-climbing hits** with `activeVoices >= 4`, `maxGain < 0.85` (zero clipping), and 100% blur/hidden silence!
   - Verify `2×2` 4-berry tiles & `drawSpotlightPulseRing` render crisply on a test canvas snapshot (`test-results/v7-juice/art.png`).
4. Commit ONLY your 6 modified files with `[game/001-alchemy-cannon-jam] v7 juice & audio: 4-berry tiles, 1300-voxel culled 3D stage with hit-flash/360 shards & 14-voice polyphonic audio`.
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v7-Juice-3D-Audio Done] ...'`.
