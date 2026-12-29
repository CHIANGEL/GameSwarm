# Worker v6-Visuals-Audio Engineering Spec — 6th Color Cocoa Bear + 720-Voxel 3D Stage + 50-Theme Framing + HARD/BOSS Badges

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `ee78839` with v6-Core 50 levels already landed)
> **Strict File Ownership (ONLY modify these 6 files)**:
> - `src/render/theme.ts`
> - `src/render/primitives.ts`
> - `src/render/particles.ts`
> - `src/render/voxelStage3d.ts`
> - `src/audio/synth.ts`
> - `src/audio/haptics.ts`
>
> **DO NOT** touch `src/core/*`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/*`, `scripts/*`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`. Keep procedural code super compact so total offline bundle stays well under `< 900 KB`!

---

## 1. Exact Requirements by File

### 1.1 `src/render/theme.ts`
- Extend `ThemeColorKey`:
  ```ts
  export type ThemeColorKey = 'red' | 'green' | 'blue' | 'amber' | 'purple' | 'cocoa';
  ```
- Extend `AlchemyPalette['rune']` to `'diamond' | 'leaf' | 'droplet' | 'star' | 'grape' | 'cocoa'`.
- Add `cocoa` (**Cocoa Bear / Dark Chocolate Outline**) to `ALCHEMY_PALETTE`:
  ```ts
  cocoa: {
    main: '#5E3828',
    light: '#B07D62',
    dark: '#3D2217',
    deep: '#23110B',
    glow: 'rgba(138, 86, 58, 0.56)',
    rune: 'cocoa',
  },
  ```
  *(High contrast against `#FFF5E4` cream backdrop, rich appetizing chocolate tone, crisp dark-outline look on 3D voxel sculptures, clearly distinct from wood/red/amber/purple!)*

### 1.2 `src/render/primitives.ts`
1. **6th Cafe Treat Icon (`'cocoa'`)**:
   - In fruit/rune icon drawing helpers (`drawAlchemyRune`, `drawCrystalTile`, etc.), add a super-distinctive glossy **Cocoa Truffle / Chocolate Swirl Drop** icon for `'cocoa'` (rich chocolate bonbon silhouette with warm caramel-cream icing swirl & specular highlight — instantly readable at `6×6` and `7×7` cell sizes and colorblind-distinct from strawberry/kiwi/blueberry/mango/grape!).
2. **6th Critter Cannon: Cocoa Bear (`'cocoa'`)**:
   - In `drawAlchemyCannon`, add the adorable Q-bouncy **Cocoa Choco Bear** for `'cocoa'`:
     - Round chocolate teddy ears with warm caramel inner ears, creamy snout with cute glossy dark nose & bright twinkling eyes, rosy cheeks, tiny choco-swirl tuft, and glossy chocolate-frosted juice barrel, matching the exact `scale=1` pedestal width (`52px`), muzzle distance `(40 - 6 * recoil) * scale`, and `mergePulse` animation of the other 5 critters!
3. **Sawtooth Badge Primitive (`drawLevelTagBadge`)**:
   - Export a clean, reusable badge helper for Stage 3's HUD & 50-Level 5-Chapter selector:
     ```ts
     export function drawLevelTagBadge(
       ctx: CanvasRenderingContext2D,
       x: number, y: number, h: number,
       tag: 'hard' | 'boss' | 'relief',
       compact?: boolean,
     ): number
     ```
     - `'hard'`: vibrant crimson-orange pill with mini flame vector icon + `HARD` (or compact flame badge)
     - `'boss'`: gleaming gold-violet pill with mini crown vector icon + `BOSS`
     - `'relief'`: fresh mint-gold pill with mini star/gift sparkle + `BONUS`
     - Returns drawn pill width so callers can position cleanly with zero overlap!
4. **Update `drawRulesCardIllustration(ctx, i)`**:
   - Keep the 4 cards (`0..3`) crystal clear while updating Card 1 (`FRONT BLAST`) or Card 3 (`SPIN 360° & SPECIALS`) to hint at **onion-peel hidden inner colors** & **6th color Cocoa Bear** without crowding the frame!
5. **Verify `drawPolyominoPreview` & `drawAlchemyLabel`**: full support for `'cocoa'` and all punctuation (including `:` / `—` / `-` / `!` / `°` / `+` / `/` / `0-9` / `A-Z`).

### 1.3 `src/render/particles.ts`
- Ensure `'cocoa'` works seamlessly across all emitters (warm cocoa bubbles, glossy chocolate splash droplets, golden caramel candy stars, coalesced merge popups `+k` preserving P2-02 fix!).

### 1.4 `src/render/voxelStage3d.ts`
1. **Add `'cocoa'` to `colors` & `fruit` `Color` map** (`new Color(palette.cocoa.main).convertLinearToSRGB()`). Tune the candy shader gently if needed so dark-chocolate `'cocoa'` cubes keep crisp glossy bevel highlights and rich chocolate color (never pitch-black blobs!).
2. **Raise `InstancedMesh` Voxel Capacity from `520` to `720`** (covering Lv 50 `606` voxels with generous headroom!) in ONE single draw call, keeping debris pool at `260` so 606 voxels renders smoothly at high FPS!
3. **50-Theme Adaptive Camera Framing & Zero-Clip / Pause-Button Clearance**:
   - Inspect all 50 levels' `bounds3d` in `src/core/levels.ts` (including wide/tall Bosses: Lv 10 `castlecake`, Lv 20 `pirateship`, Lv 30 `ferriswheel`, Lv 40 `starstation`, Lv 50 `mechadragon` 606 voxels!).
   - Guarantee that across ALL 50 levels × 4 angles (`0°/90°/180°/270°`) × 4 viewports (`390×844`, `375×667`, `412×915`, `1280×720`):
     - Sculptures fill the 3D stage dramatically and cleanly with ZERO edge clipping;
     - Wide/tall silhouettes keep clean visual clearance from the top-right `ui:autorotate` pause button (`>= 14 px` clearance);
     - All voxel accents (`eye`, `nose`, `cheek`, `cherry`, `flame`, `sprinkle`, `bill`) render crisply on all 50 themes and clear immediately when their host voxel shatters;
     - Zero per-frame allocations, clean `dispose()` and WebGL context-loss recovery!

### 1.5 `src/audio/synth.ts` & `src/audio/haptics.ts`
- Verify all v5 audio & haptics guarantees remain 100% intact (12+ sounds including `playBlockSpawn` & `playCannonMerge`, 3-stage `marimba/bell/chime` timbre cycle, `55ms`/`60ms`/`80ms` throttles, `MASTER_LEVEL = 0.72`, `1/4` high-combo haptics cadence `~25%` across loads/merges, 100% blur/hidden silence & `0` non-zero `navigator.vibrate`).
- Optionally add a tiny warm triumphant harmonic chord flourish inside `playWin(isBoss?: boolean)` when `isBoss === true` (keeping backwards-compatible signature `playWin(isBoss = false)` and peak gain well under `<= 0.85`).

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Verify your 6 modules compile cleanly against `src/core/` (via `esbuild` bundle check on your 6 modules + `python3 ../../qa/check_bundle.py . --source-only` → 0 errors, 0 warnings).
3. Run `node scripts/test_core.mjs` → PASS.
4. Run a fast Node/Playwright SwiftShader framing sanity check across sampled high-density Boss & wide themes (Lv 1, 10, 20, 30, 40, 50 at `0°/90°/180°/270°` — saving any temp outputs ONLY in gitignored `test-results/v6-visuals/` and **cleanly closing your browser & HTTP server before exiting!**) confirming `606`-voxel Lv 50 `mechadragon` renders with `gl.getError() === 0`, zero clipping, and crisp dark-chocolate outline definition!
5. Commit ONLY your 6 modified files with `[game/001-alchemy-cannon-jam] v6 visuals & audio: cocoa bear 6th color, 720-voxel 3D stage, 50-theme framing & HARD/BOSS badges`.
6. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v6-Visuals-Audio Done] ...'`.
