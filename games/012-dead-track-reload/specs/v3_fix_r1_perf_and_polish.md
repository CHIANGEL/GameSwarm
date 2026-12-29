# Worker V3-Fix-R1 Spec: Eliminate V3-01 Frame Stalls + Fix V3-02 Portrait Spotlight Clip + Fix V3-03 Boss HUD Callout Overlap

## Mission
Fix all 3 defects from Independent Blind Certifier Round 1 (`qa_report/INTERNAL_PLAYTEST_REPORT.md`) so the next blind certification round passes **28/28 >= 8.5, P0=0, P1=0, PLAYTEST_CERTIFIED**!

## Strict File Ownership
You may ONLY edit files inside `games/012-dead-track-reload/src/` and `games/012-dead-track-reload/index.html` (primarily `src/render/threeRenderer.ts`, `src/audio/synth.ts`, `src/ui/hud.ts`, `index.html`, `src/main.ts`).
DO NOT edit `src/core/*`, `scripts/solve_levels.mjs`, `qa_report/*`, `dist*`, or anything outside `games/012-dead-track-reload/`. Do NOT run `git commit` (Lead will rebuild dual targets and commit cleanly).

## Exact Defects to Fix & Verify

### 1. `V3-01` (P1 — CRITICAL): Eliminate 500–680ms Stalls & Consecutive `> 50.5 ms` Frame Chains on SwiftShader
**Observed in Round 1**:
- Isolated single-page Playwright Chromium 131 SwiftShader runs (`dist/` and `dist-crazygames/`, `1280×720` and `390×844`) had:
  - Cold & warm stalls of **433–683 ms** at Lv 1 `z ≈ 23` (first tutorial beat), `z ≈ 66` (gate evolve / transition), `z ≈ 80–81` (prism overdrive), plus **350–816 ms** stalls on non-tutorial levels (`Lv 34 z ≈ 86.6`, `Lv 40 z ≈ 65.6–66.5`).
  - Consecutive `> 50.5 ms` frame chains of 2–11 frames on all 12 runs (`p50 16.7–33.3ms`, `p95 50–99.9ms`).
- **Compare to v2.0 Round 4 (`git show 3470859:games/012-dead-track-reload/src/render/threeRenderer.ts`)**: v2.0 Round 4 achieved **27,130 isolated frames with MAX 33.4 ms and ZERO consecutive `> 50.5 ms` frames** on this exact same machine!

**MANDATORY STEP 1 — PROFILE FIRST (NO GUESSING!)**:
- Instrument a temporary Playwright script (in `/tmp/v3-prof/`, delete before finishing) that runs Lv 1 (`z=0..110`), Lv 34, and Lv 40 in SwiftShader and logs per-frame breakdown (`rAF delta`, `simMs`, `renderMs`, `hudMs`, `audioMs`, `gl.drawCalls`, `gl.triangles`, `CDP Tracing / Paint / Composite / Raster` events) on every frame `> 40ms`!
- Pinpoint the EXACT cause(s) of:
  1. Why `Lv 1 z ≈ 23`, `z ≈ 66`, `z ≈ 81` and `Lv 34 z ≈ 86.6`, `Lv 40 z ≈ 66.2` stall 400–800ms!
     - Check ALL likely culprits:
       - **Un-warmed WebGL shaders / pipelines / textures**: Did `threeRenderer.ts` compile while `runway`, `hazard`, `beacon`, `halo`, `lightning`, `explosionRing`, `overdriveAura`, `shellPool`, `sparkPool`, `debrisPool`, `tracerPool`, `flipGate` had `visible = false` or `count = 0`? In Three.js + ANGLE/SwiftShader, ANY mesh/InstancedMesh with `visible=false` or `count=0` during `compile()`/`render()` triggers a **cold Vulkan shader JIT stall** the first frame it appears! Fix by running a 1-frame offscreen/hidden warmup draw with **EVERY material, shader, InstancedMesh (`count >= 1`), and pre-baked texture active** at init!
       - **Mid-run `CanvasTexture` redraws / `needsUpdate = true` uploads**: Does `gate_charge` / `gate_flip` / `caption()` redraw and upload a CanvasTexture or DOM `<canvas>` (`1056×54`) on the frame a gate ticks or tutorial changes? Pre-bake static gate number textures (`-5..+9`, `LV.2/3/4`) at startup so gate ticks just swap a pre-uploaded texture reference at **0.0 ms**!
       - **Full-screen / large CSS `box-shadow` software blur in SwiftShader**:
         - `#fever-glow` has `position: absolute; inset: 0; box-shadow: inset 0 0 13px 3px #ffec4c, inset 0 0 44px 10px #ff9400;` — a **44px blur inset box-shadow over 1280×720** triggers massive software blur rasterization in SwiftShader EVERY time `.fever` activates (`Lv 1 z≈81`, `Lv 34 z≈86.6`, `Lv 40 z≈66.2` — ALL THREE ARE OVERDRIVE ACTIVATIONS!!)! Replace `#fever-glow` with 4 lightweight GPU-composited linear-gradient edge bars (zero `box-shadow` blur!)!
         - Also audit `.pulse-ring`, `#coach::before`, `.fever #drive`, `#tutorial` `visibility: hidden` (use `opacity: 0; pointer-events: none` or pre-promoted layers so toggling `#tutorial` at `z=23` NEVER allocates new compositor layers or triggers a 600ms blur rasterize!). Replace multi-blur `box-shadow` on animated `.pulse-ring` / `#coach::before` with crisp border + clean radial-gradient or SVG ring!
       - **Per-frame SwiftShader WebGL overdraw & draw-call budget**:
         - Compare draw calls & triangle count against v2.0 Round 4 (`~22 draw calls`, `~18k triangles`, software GL scale `0.65` desktop / `0.8` portrait, `MeshLambertMaterial`). Keep v3.0 visually vibrant & lush (all tracers, shells, sparks, runway chevrons, halos, Z-lightning, hordes) while optimizing software-GL draw calls, transparent overdraw area, and particle/shell budgets so isolated SwiftShader runs hold **p50 ~16.7ms, p95 <= 33.4ms, ZERO 550ms stalls, and ZERO consecutive frames > 50.5ms**!
       - **Web Audio / GC pauses**: Verify `synth.ts` creates zero large buffers or GC spikes during `overdrive_start` / `gate_flip` / rapid bursts.

### 2. `V3-02` (P2): Fix Portrait Left-Edge Spotlight Clip at `390×844`
- In `src/ui/hud.ts`:
  - At `390×844` on Lv 1 step 2 (`z=65–66`), the approaching left-lane gate pushed the cyan outer pulse ring (`inset: -9px`, animated scale up to `~1.38×`) past `x = 0`.
  - Fix cleanly: compute the max expanded visual radius of the outer cyan pulse ring (`const maxPulseR = Math.ceil((cr + 10) * 1.40)` or clamp `cr` when near viewport edges so the cutout stays centered on the target AND `cx - maxPulseR >= 4`, `cx + maxPulseR <= vw - 4`, `cy - maxPulseR >= 4`, `cy + maxPulseR <= vh - 4`!).
  - Double-check that the 4 solid veil bars (`veil-top/bottom/left/right`) and `spotlight-corners` remain **100% seamless** with ZERO dark/bright edge gap after clamping!

### 3. `V3-03` (P2): Fix Desktop Lv 10 Boss HUD Covering `RICOCHET!` Sky Callout
- In `src/render/threeRenderer.ts` (`SkyCallouts`):
  - When `bossTarget(state)` is non-null (or `state.bossHp > 0 && boss.z - state.z <= 50`), the top-center `#boss` HUD bar occupies the upper-center band on desktop (`top ≈ 12..64px` or `var(--callout)`).
  - Fix cleanly: when Boss HUD is visible (or whenever stacked `#boss` + `#coach` HUD is visible), offset `SkyCallouts` vertically below the Boss HUD safe zone (or render callouts cleanly in the unobstructed sky/mid-upper zone, verified by screenshot on Desktop Lv 10 `z ≈ 316` with Boss bar + `RICOCHET!` + `OVERDRIVE!` + weak-lane hint active simultaneously!).

## Verification Required Before Reporting
1. `source ../../scripts/env.sh && npx tsc --noEmit` (zero errors).
2. Build in-memory or verify `npm run build` / `npm run build:crazygames` cleanly (do NOT leave broken dist; actually DO NOT touch `qa_report/*`, and rebuild `dist/` + `dist-crazygames/` OR test via memory Vite build — wait: you may test via memory Vite build in `/tmp` so Lead does the official final build, and delete `/tmp/*` when done!).
3. Run an **isolated Playwright Chromium SwiftShader verification** (same protocol as Round 1: fresh page, Lv 1 `z=15..75` AND full run + Lv 34 + Lv 40 on BOTH `1280×720` and `390×844`, plus `Replay Tutorial`):
   - Report exact before vs after `p50`, `p95`, `maxFrameMs`, `slowFrames (>50.5ms)`, `maxConsecutiveSlow`, `Lv 1 z=15..75 maxFrameMs`, and `Δ layout` (`0`).
   - Confirm `V3-02` screenshot at `390×844` Lv 1 `z=65–66` has **0 pixels of cyan/gold pulse ring clipped at `x=0`**.
   - Confirm `V3-03` screenshot at `1280×720` Lv 10 `z≈316` has **0 overlap between `#boss` HUD bar and `RICOCHET!` / `OVERDRIVE!` callouts**.
   - Confirm **0 `#83FFE7`**, **0 console/page errors**, **16-voice audio peak < 0.92**, **haptics min gap >= 65ms**.
4. Clean up all `/tmp/*` temporary scripts/screenshots, confirm `git status` shows ONLY your allowed `src/` + `index.html` edits, and report to Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3-Fix-R1] V3-01 Stalls + V3-02 Spotlight Clamp + V3-03 Callout Clearance Fixed' --body '<exact before/after metrics & verification>' --json`
