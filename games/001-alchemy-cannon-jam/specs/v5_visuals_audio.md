# Worker v5-Visuals-Audio Engineering Spec — 5th Color Grape Fox + 20-Theme 3D Polish + Spawn/Merge Juice

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v5_1to1_waves_challenge.md`
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `270c7c6` with v5-Core already landed)
> **Strict File Ownership (ONLY modify these 6 files)**:
> - `src/render/theme.ts`
> - `src/render/primitives.ts`
> - `src/render/particles.ts`
> - `src/render/voxelStage3d.ts`
> - `src/audio/synth.ts`
> - `src/audio/haptics.ts`
>
> **DO NOT** touch `src/core/*`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/*`, `scripts/*`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`.

---

## 1. Exact Requirements by File

### 1.1 `src/render/theme.ts`
- Extend `ThemeColorKey`:
  ```ts
  export type ThemeColorKey = 'red' | 'green' | 'blue' | 'amber' | 'purple';
  ```
- Extend `AlchemyPalette['rune']` to `'diamond' | 'leaf' | 'droplet' | 'star' | 'grape'`.
- Add `purple` (**Grape Fox**) entry to `ALCHEMY_PALETTE`:
  ```ts
  purple: {
    main: '#9B5DE5',
    light: '#D8B4FE',
    dark: '#7C3AED',
    deep: '#4C1D95',
    glow: 'rgba(155, 93, 229, 0.58)',
    rune: 'grape',
  },
  ```
- Preserve all existing exports (`WOOD`, `CAFE`, `WORKSHOP`, `ALCHEMY_PALETTE`, `ThemeColorKey`, `AlchemyPalette`).

### 1.2 `src/render/primitives.ts`
1. **5th Fruit Icon (Grape Cluster for `'purple'`)**:
   - In fruit/rune drawing helpers (`drawAlchemyRune`, `drawCrystalTile`, `drawFruitIcon` or equivalent), add a super-appetizing glossy **Grape Cluster** icon for `'purple'` (6 plump violet spheres in an inverted triangle cluster with bright specular crescents + tiny fresh green stem & curled leaf on top) so `'purple'` is instantly distinguishable by both hue AND silhouette (colorblind-friendly!).
2. **5th Critter Cannon: Grape Fox (`'purple'`)**:
   - In `drawCannon`, add the adorable **Grape Fox** critter for `'purple'`:
     - Pointed fox ears (deep violet tips + soft cream inner ear), fluffy side cheek tufts, warm cream snout, cute glossy dark nose & bright eyes, purple juice barrel with glossy highlights, matching the exact `scale=1` pedestal width (`52px`) and muzzle geometry (`(40 - 6 * recoil) * scale`) of Strawberry Cat (`red`), Kiwi Frog (`green`), Blueberry Duck (`blue`), and Mango Bunny (`amber`)!
   - Also allow `CannonOptions` to accept optional `mergePulse?: number` (`0..1`) that gives the critter cannon a juicy elastic scale bounce & bright radial ring glow whenever same-color ammo merges into it!
3. **Polyomino Miniature Preview Helper (`drawPolyominoPreview`)**:
   - Export a clean reusable helper for Stage 3's `NEXT` supply wave strip:
     ```ts
     export function drawPolyominoPreview(
       ctx: CanvasRenderingContext2D,
       x: number, y: number, w: number, h: number,
       color: ThemeColorKey,
       cells: ReadonlyArray<{ dr: number; dc: number }>,
       opts?: { hasKey?: boolean; iceCount?: number; axisLock?: 'horizontal' | 'vertical' | null; showCount?: boolean },
     ): void
     ```
   - Normalizes `cells` bounding box to center cleanly inside `(x, y, w, h)` with padding, draws miniature rounded glossy jelly blocks in `ALCHEMY_PALETTE[color]` with crisp outline & subtle shine, tiny gold key / blue frost / rail dot indicator if special, and crisp small count label (e.g. `4` or `×4`) if `showCount` is enabled.
4. **Update Illustrated 4-Card Rules Art (`drawRulesCardIllustration`) for v5**:
   - Check the existing signature of `drawRulesCardIllustration` in `primitives.ts` and preserve backwards-compatible signature while upgrading the 4 procedural illustrations to teach v5 mechanics clearly at a glance:
     - Card 0 (`1. 1 CELL = 1 SHOT`): Shows a 3-cell strawberry polyomino block sliding into the red gate with `= 3` / 3 plump fruit icons filling `+3` ammo!
     - Card 1 (`2. MERGE & FRONT BLAST`): Shows same-color ammo stacking/merging into the Strawberry Cat cannon + firing into the golden `±52°` front arc!
     - Card 2 (`3. CONTINUOUS WAVES`): Shows the `NEXT` mini polyomino strip feeding new fruit blocks dropping onto the board with golden sparkle pop!
     - Card 3 (`4. SPIN 360° & SPECIALS`): Shows the 3D colorful voxel toy spinning on the wooden turntable + crisp mini icons for Ice, Key+Lock, Rail arrows, and Undo/Melt/Hint!
5. **Preserve `drawAlchemyLabel`**: Ensure `×` (or `X`), `+`, `=`, `°`, `:`, `!`, `?`, `/`, `.`, `-`, `0-9`, `A-Z` all render crisply without needing system fonts.

### 1.3 `src/render/particles.ts`
- Ensure `'purple'` works seamlessly across ALL existing emitters (using `ALCHEMY_PALETTE[color]`).
- Add two new zero-allocation emitters reusing the existing fixed pools (`400` particles, `24` beams, `32` popups):
  - `emitBlockSpawn(x: number, y: number, color: ThemeColorKey): void` — soft warm golden + fruit-tinted landing sparkles & puff ring when a block pops in from `spawnQueue`.
  - `emitCannonMerge(x: number, y: number, color: ThemeColorKey, addedAmmo: number): void` — celebratory upward juice sparkle burst + bouncy `+{addedAmmo}` popup when same-color ammo merges into an existing cannon!

### 1.4 `src/render/voxelStage3d.ts`
- Add `'purple'` to `colors: AlchemyColor[]` and `fruit` `Color` table (`purple: new Color(palette.purple.main)` converted via `.convertLinearToSRGB()`).
- Check theme-specific framing & micro-decorations across ALL 20 themes (`corgi`, `cupcake`, `sundae`, `pineapple`, `icecream`, `penguin`, `mushroom`, `cake`, `teapot`, `duck`, `owl`, `boba`, `fox`, `cactus`, `train`, `carousel`, `dino`, `rocket`, `castle`, `luckycat`):
  - Ensure the camera distance & turntable scale adapt smoothly from `72`-voxel Lv 1 (`cupcake`) up to `232`-voxel Lv 20 (`luckycat`) so **Lv 1–3 look big, chunky, lush, and super-detailed** (NOT tiny!) and **Lv 17–20 fit cleanly inside the 3D stage with zero clipping on all 4 rotations (`0°/90°/180°/270°`)**!
  - Ensure all voxel accents (`eye`, `nose`, `cheek`, `cherry`, `flame`, `sprinkle`, `bill`) render cleanly and disappear immediately when their host voxel is shattered.
  - Ensure zero per-frame geometry/material allocations and clean `dispose()` / WebGL context-loss handling.

### 1.5 `src/audio/synth.ts`
- Add `playBlockSpawn(cells = 3): void`:
  - Warm, crisp wooden marimba "plop-pop" (`~300→460 Hz` sine/triangle + brief soft wood knock, ~70 ms), independently throttled (`>= 60 ms` spacing so simultaneous multi-block spawns sound musical and never stack-clip), logged in `getAudioLog()` as `sound: 'block_spawn'`, peak gain well within `<= 0.85`, 100% silent (`gain: 0, muted: true`) when muted/blurred/hidden!
- Add `playCannonMerge(addedAmmo = 3): void`:
  - Bright joyful rising bubble-chime (`~560→880 Hz` dual harmonic pop, ~110 ms), logged as `sound: 'cannon_merge'`, respecting mute & gain ceiling!
- Preserve ALL existing 12 methods, 3-stage `marimba/bell/chime` shot timbre cycle, `55 ms` spacing on `slide`/`cannon_shot`/`voxel_shatter`, `MASTER_LEVEL = 0.72`, `getAudioLog()`, `clearAudioLog()`, `isUnlocked()`, and `setAutoMuted()`.

### 1.6 `src/audio/haptics.ts`
- Add `'spawn'` (`[8]`, priority `0`) and `'merge'` (`[12, 18, 16]`, priority `2`) to `HapticEventName`, `PATTERNS`, and `PRIORITY`.
- Preserve `95 ms` hit interval, `70 ms` min interval, `1/4` high-combo double-pulse cadence, `getHapticsLog()`, and **0 non-zero `navigator.vibrate()` calls when suspended or disabled**.

---

## 2. Verification & Commit Checklist

1. Load `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
2. Verify your 6 files compile cleanly with `src/core/` (e.g. via `esbuild` bundle check on your 6 modules + `python3 ../../qa/check_bundle.py . --source-only` -> 0 errors, 0 warnings; note `canvasRenderer.ts` / `main.ts` / `debugBridge.ts` will be wired in Stage 3 immediately after you).
3. Verify `node scripts/test_core.mjs` still passes 100%.
4. Commit ONLY your 6 modified files with `[game/001-alchemy-cannon-jam] v5 visuals & audio: grape fox 5th color, 20-theme 3D polish, polyomino preview, spawn & merge juice`.
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v5-Visuals-Audio Done] ...'`.
