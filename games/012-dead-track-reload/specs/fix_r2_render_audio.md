# Round 2 Fix Spec B: Callout Layout + Haptics Frame Batching + Audio Dedupe + SwiftShader Perf (`R1-03`, `R1-04`, `R1-05`, `R1-06`)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/render/threeRenderer.ts`
    2. `games/012-dead-track-reload/src/audio/synth.ts`
    3. `games/012-dead-track-reload/src/audio/haptics.ts`
  - DO NOT touch `src/core/`, `src/ui/`, `src/main.ts`, `src/debug/`, or `qa_report/`.
  - Maintain backwards-compatible public method signatures (`handleEvents`, `render`, `playEvent`, `trigger`, etc.) AND add clean batch helpers `playEvents(events)` on both `ProceduralAudio` and `HapticsController` (note: keep `playEvent(ev)` working too AND enforce batching/cooldown inside `trigger`/`playEvent` itself so BOTH per-event and batch calls are 100% protected!).

---

## Defects to Fix (ALL 4 Must Be Eliminated Completely!)

### 1. `R1-03` — Floating Callout Overlap & Target/Boss Occlusion (`src/render/threeRenderer.ts`)
**Round 1 Finding**:
> "Lv18 吃右道弹药箱后紧接射晶柱，`+4 AMMO` 与 `RICOCHET +2 AMMO!` 互盖；Lv12 最后晶柱返弹字横跨 Boss 脸部；强光略吞没部分 Z 闪电折线。"

**Required Fixes**:
- **Non-Overlapping Multi-Zone Callout Layout**:
  - Assign floating callouts to **3 dedicated non-overlapping sky-safe elevation/lateral slots** cleanly ABOVE the road obstacle & Boss face silhouettes:
    - **Supply/Ammo Zone** (`+4 AMMO`, `+2 AMMO`, `GOLD CHEST!`): positioned high on the pickup's lateral lane side (`y = 4.9`) — NEVER overlapping center-top chain callouts!
    - **Ricochet / Chain / Combo Zone** (`RICOCHET +2 AMMO!`, `BOOM! x3`, `EVOLVED!`): positioned higher in the upper sky arc (`y = 6.2`, shifting to `y = 7.4` if another active callout is within `1.2` units vertically or `3.5` units horizontally!).
    - **Boss Protection Rule**: Whenever a living Boss is within `z <= playerZ + 50`, lift all active callouts cleanly ABOVE the Boss's helmet/HP bar (`y >= 6.8` or shift laterally to side canyon sky) so ZERO floating text EVER covers the Boss's face, HP bar, or road barricades!
  - **Dense Event Coalescing**: If multiple `barrel_explode` or `ammo_pickup` callouts trigger within `220ms`, update/merge the active callout cleanly instead of stacking 2–3 unreadable overlapping sprites!
  - **Portrait Scaling (`aspect < 0.85`)**: Make floating sprite horizontal scale ~`0.78x` on narrow portrait viewports so `RICOCHET +2 AMMO!` stays razor-crisp inside the 390px screen without colliding with roadside HUD or adjacent callouts!
- **Z-Lightning Contrast & Far Gate Readability**:
  - Give the golden Crystal Z-lightning arc a crisp dark-amber outer glow / high-contrast core + reduce overly bright central flash bloom opacity so every jagged Z-bounce across all 3 lanes reads unmistakably!
  - Push linear fog start slightly farther back (`fog.near` increased by ~15–20 units) and boost Evo Gate header plate contrast so distant Blue Evo Gates & Golden Weapon Chests read clearly from afar!

### 2. `R1-04` — Multiple `navigator.vibrate()` Calls Within 1ms During Chain Reactions (`src/audio/haptics.ts`)
**Round 1 Finding**:
> "Lv1 射末段晶柱同帧下发折射、爆炸、爆炸；手机 Lv12 在 13775.1–13776.0 ms 连发三次震动，后发会截断前发波形。"

**Required Fixes**:
- Add **`playEvents(events: ReadonlyArray<SimEvent>): void`** that aggregates all events from a single simulation tick into **AT MOST ONE** prioritized vibration call:
  - Priority order: `level_won` > `level_failed` > `kill_boss` > `player_hit` > `weapon_evolve` > `crystal_ricochet + barrel_explode` (composite crisp pattern `[14, 16, 26, 16, 30]` logged as `'ricochet'`) > `crystal_ricochet` > `barrel_explode` > `ammo_pickup` (`'charge'`) > `combo/kill` > `fire` > `lane_switch` (`'lane'`).
- ALSO enforce a strict **global minimum inter-vibrate guard** inside `trigger()`:
  - Normal/chain events: minimum **`70ms`** gap since last actual vibrate call (coalesce/drop redundant same-frame or sub-70ms triggers!).
  - Only `win` / `fail` may interrupt early if `>= 35ms` has elapsed (or if different from last kind and `>= 25ms`).
  - Result: **0 pairs of consecutive `navigator.vibrate()` calls within `<= 5ms`** across the entire campaign (including huge Lv 12 / Lv 18 crystal+barrel chain reactions!), while every major beat (`lane`, `fire`, `hit`, `ricochet`, `explosion`, `evolve`, `win`, `fail`) stays crisp and distinct!

### 3. `R1-05` — High-Frequency Lane Switching Produces 22 Stacked 240 Hz Sounds in 33ms (`src/audio/synth.ts`)
**Round 1 Finding**:
> "Lv1 交替按方向键 22 次，33 ms 内记录 22 个 240 Hz 换道音，同音密集叠加。"

**Required Fixes**:
- Add per-sound minimum cooldown + per-frame deduplication inside `ProceduralAudio` (AND export `playEvents(events: ReadonlyArray<SimEvent>): void`!):
  - `lane_switch`: minimum **`75ms`** cooldown (rapid 22× mashing in 33ms produces only **1** clean crisp whoosh, NEVER 22 stacked oscillators!).
  - `dry_fire`: minimum **`110ms`** cooldown.
  - `barricade_clank`: minimum **`80ms`** cooldown.
  - `kill_zombie` / `kill_brute` / `barrel_explode`: if multiple kills/explosions happen in the exact same tick (`<= 25ms`), trigger at most 1 representative burst (using the highest `combo` value so ascending pentatonic combo pitch escalation from combo 1 → 16 stays 100% intact and musical!).
  - Keep `max(gain) <= 0.65` (well below 0.85) and keep 100% zero unmuted events when `autoMuted` or `userMuted` is true!

### 4. `R1-06` — SwiftShader Software Rendering Frame Time Optimization (`src/render/threeRenderer.ts`)
**Round 1 Finding**:
> "SwiftShader 软件渲染下 Lv15/18/20 p50 ≈ 100 ms, p95 ≈ 166.7 ms（~10 fps）。"

**Required Fixes**:
- Detect software WebGL renderer (`rendererStr` matching `/swiftshader|llvmpipe|software|mesa/i`) cleanly on startup (without breaking WebGL 2 or logging any warnings!):
  - On software renderer (`isSoftwareGL`):
    - Use `pixelRatio = 1.0` (and slight internal resolution scale e.g. `0.85` CSS-fitted on desktop 1280×720 if needed — check crispness carefully: `pixelRatio = 1.0` with `antialias: false` on SwiftShader alone cuts software fragment rasterization cost by 2.5–4× while keeping crisp cartoon colors!). Wait: test whether `antialias: false` on SwiftShader + distance culling looks great and doubles FPS!
    - **Aggressive Distance & Geometry Optimization** (beneficial for BOTH hardware and software!):
      - Tighten active scenic chunk visibility radius to `[playerZ - 14, playerZ + 92]` (skip updating/rendering distant chunks & behind-camera meshes!).
      - Reduce canyon cliff/cactus/boulder draw calls by merging or simplifying distant props and cutting outline duplicate draw-passes on background rocks/fences (keep crisp dark accents on hero buggy, zombies, barrels, crates, crystals, barricades, and boss!).
      - Cap active explosions/dust particles smartly (`<= 45` on software GL, `<= 110` on hardware GPU) and reuse pooled geometries/materials with ZERO per-frame allocations!
  - Verify visually in Playwright (SwiftShader) that **visual fidelity remains 9/10+** (crisp sunny canyon, clear outlines on hero/enemies/crystals) AND measure Lv 18 SwiftShader `p50FrameMs` / `avgFps` improvement (target cutting p50 frame time significantly from `100ms` down toward `35–60ms`!).

---

## Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — 0 errors.
2. Verify zero external URLs/CDN.
3. Report completion with measured SwiftShader Lv 18 frame-time before/after, haptics batching proof, and audio dedupe proof via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Fix B] Renderer + Audio + Haptics Fixes Complete (R1-03..R1-06)" \
  --body "<summary of fixes + measured SwiftShader perf & haptics/audio checks>" \
  --json
```
