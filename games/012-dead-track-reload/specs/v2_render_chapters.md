# Worker V2-B Spec: 4-Chapter Canyon Themes + Moving Stalker 3D + Multi-Phase Boss VFX + Cold-Start Warmup

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload v2.0
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/render/threeRenderer.ts`
    2. `games/012-dead-track-reload/src/audio/synth.ts`
    3. `games/012-dead-track-reload/src/audio/haptics.ts`
  - Read-only references: `src/core/types.ts` (v2.0 updated contract!), `concept_art/key_art.jpg`, `concept_art/mockup_gameplay.jpg`, `concept_art/asset_sheet.jpg`.
  - DO NOT touch `src/core/`, `src/ui/`, `src/main.ts`, `src/debug/`, `qa_report/`.
  - **CRITICAL CONSTRAINTS**:
    - ZERO Poki mint green `#83FFE7` anywhere!
    - Keep total `dist/` bundle `< 850 KB` (zero bloat!).
    - Maintain SwiftShader software WebGL performance **`>= 30 fps` (`p50 <= 33ms`)** on heavy late levels (Lv 30–40)!

---

## 1. Visual & Performance Upgrades (`src/render/threeRenderer.ts`)

### A. 4 Distinct Desert Chapter Atmospheres (Dynamic Per-Chapter Palette!)
Switch canyon sky, horizon fog, cliff rock colors, sand shoulders, and roadside accent tint cleanly whenever `state.chapter` changes (or Endless cycles chapters every 2 waves!):
- **Ch 1 · Redrock Highway (`chapter === 1`)**: Classic sunny blue sky (`#4AA4E6 → #FFE4A3`), vibrant terracotta cliffs (`#D96B38 / #E8854B / #B84E24`), warm golden sand (`#E4B474`), green cacti. (Exact v1 certified aesthetic!)
- **Ch 2 · Copper Mesa (`chapter === 2`)**: Crisp turquoise-azure high desert sky (`#3B9ED8 → #FFE8B5`), burnished copper-ochre cliffs (`#C97A2B / #DF9B42 / #9A551C`), pale amber sand (`#ECC788`), sage cacti.
- **Ch 3 · Sunset Badlands (`chapter === 3`)**: Dramatic warm sunset sky (`#5C6BC0 → #F48FB1 → #FFB74D` / golden-orange horizon `#FFCC80`), deep burnt-sienna crimson cliffs (`#B6422C / #D65B3A / #7F261A`), terracotta sand (`#D69A62`).
- **Ch 4 · Obsidian Gorge (`chapter === 4`)**: High-contrast sunlit golden-dusk sky (`#374A7A → #E8824E → #FFD580`), dark volcanic slate-basalt cliffs (`#4A4656 / #615B6E / #2E2B38`) with sunlit warm-amber rim tops (`#E89A48`), warm dusty road edges (`#B88D63`) — dramatic finale while keeping every bright green zombie, red barrel, golden crystal, and blue gate popping at 10/10 contrast!

### B. New 3D Entities & Multi-Phase Chapter Boss Visuals
1. **Lane-Shifting Stalker (`kind === 'shifter'`)**:
   - Distinct silhouette & coloring from normal Lime Zombie: crouched athletic raider zombie in **vivid amber-orange desert goggles & bright crimson bandana**, leaning dynamically as it hops laterally (`entity.visualLaneX ?? (entity.lane - 1)`!).
   - **Unmistakable Directional Telegraph**: When `entity.shiftTelegraph > 0 && entity.shiftTargetLane !== undefined`, render a pulsing glowing amber-yellow chevron arrow right beside the Stalker pointing clearly toward `shiftTargetLane` so players can read the dodge 1–2 seconds ahead!
2. **Heavy 3-HP Armored Brute (`kind === 'brute' && entity.maxHp >= 3`)**:
   - Distinct gold-trimmed iron crown/pauldron sheen + 3-segment mini floating HP bar (shows cleanly when damaged or when `maxHp >= 3` so players instantly recognize Heavy Brutes!).
3. **Multi-Phase Chapter Boss (`state.bossMaxPhases >= 2`)**:
   - Larger imposing horn/crown silhouette & glowing armored chest core that intensifies color across Phase 1 (amber) → Phase 2 (fiery orange) → Phase 3 (blazing crimson)!
   - **Exposed Weak-Lane Beacon**: When `state.bossWeakLane !== null` and the Boss is within `55u` ahead, render a crisp **pulsing golden target lane beacon / crosshair strip** on the road leading straight into `bossWeakLane` so players immediately see WHICH lane grants `+1` Weak-Lane Crit damage!
   - **Phase Shift VFX**: On `'boss_phase_shift'` event, trigger an expanding golden-crimson shockwave ring around the Boss + camera micro-shake + sky-safe floating callout (`"PHASE 2!"` / `"PHASE 3!"`) cleanly outside the Boss face & HUD bar!
   - Keep the v1 certified rule: **NO duplicate 3D floating Boss HP bar** (HUD displays the single crisp Boss HP bar!).
4. **Cold-Start Shader Warmup (`R3-01` Fix!)**:
   - During constructor initialization (or right after first title frame when idle), call `this.renderer.compile(this.scene, this.camera)` (wrapped in safe `try/catch`) with a brief hidden warmup pass of shared materials so clicking `PLAY` into Lv 1 has ZERO 600–750ms first-frame shader hitch!

---

## 2. Audio & Haptics Upgrades (`src/audio/synth.ts` & `src/audio/haptics.ts`)

Add clean support for the 2 new `SimEventType` events (`'shifter_hop'` & `'boss_phase_shift'`) while strictly preserving v1's certified guarantees (`max(gain) <= 0.65`, `0` muted leaks, `>= 70ms` haptic global guard, `0` pairs `<= 5ms`, `lane_switch` 75ms dedupe, 1–16 combo escalation!):
- **`synth.ts`**:
  - `'shifter_hop'`: crisp agile desert zip/dash cue (`380→640 Hz` short triangle sweep, low gain `0.15`, throttled `90ms`).
  - `'boss_phase_shift'`: dramatic brass-horn power chord + metallic armor clang (`165 Hz + 247 Hz + 330 Hz`, gain `0.36`, unmistakable audio cue that the Boss just shifted phases!).
- **`haptics.ts`**:
  - `'boss_phase_shift'`: strong high-priority phase-shift pulse `[24, 22, 34]` (mapped to `'explosion'` or `'evolve'` priority tier so it never creates sub-70ms duplicates!).
  - `'shifter_hop'`: NO extra vibrate (keeps haptics clean and reserved for player actions/impacts!).

---

## 3. Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — verify your 3 files have ZERO TypeScript errors.
2. Verify zero external URLs/CDN and zero `#83FFE7` hex strings.
3. Report completion via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2-RenderAudio] 4 Chapters + Stalker + Multi-Phase Boss + Warmup Complete" \
  --body "<summary of 4 chapter themes, stalker telegraph, multi-phase boss beacon, warmup, and tsc verification>" \
  --json
```
