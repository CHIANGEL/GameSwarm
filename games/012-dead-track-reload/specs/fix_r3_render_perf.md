# Round 3 Surgical Fix Spec 2: Eliminate Duplicate Boss Bar + Crisp Far Evo Gate + Major SwiftShader Speedup (`R1-03`, `R1-06`)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/render/threeRenderer.ts`
  - DO NOT touch `src/core/`, `src/ui/`, `src/audio/`, `src/main.ts`, `qa_report/`.
  - First inspect `games/012-dead-track-reload/qa_report/cert_boss_victory.png` to see the exact duplicate Boss HP bar behind the HUD banner!

---

## Exact Round 2 Findings to Eliminate (`R1-03` & `R1-06` → P3 Visual `8.4 → 9.1+`, P3/P4 Juice `8.2–8.3 → 9.0+`)

### 1. `R1-03` (Part A) — Remove Redundant Overlapping 3D Boss HP Bar (`cert_boss_victory.png`)
**Round 2 Finding**:
> "在桌面 Lv12 左道 z≈331 射末晶，保留 1 HP 至 z≈355–359。固定的 `SHOOT THE BOSS!` 条会挡住场景 3D 血条的一部分。错开两条血条或只显示一条，再对照竖屏。"

**Surgical Fix**:
- The HUD already displays a gorgeous, crisp, high-contrast top-center Boss HP bar (`SHOOT THE BOSS! [=== 1]`) on BOTH desktop `1280×720` and mobile `390×844`!
- Simply **hide/suppress the redundant 3D world-space Boss HP bar mesh** (`bossHpGroup.visible = false`) whenever `boss.z - state.z <= 50` (i.e., the entire time the HUD Boss HP bar is active — or simply omit rendering the redundant 3D floating Boss HP bar altogether so there is ALWAYS exactly ONE clean, unmistakable Boss HP bar!). Keep the Armored Brute's mini 3D HP bar untouched!
- Double-check that floating sky callouts (`RICOCHET +2 AMMO!`, `+4 AMMO`, `BOSS SHATTERED!`) still never overlap each other, the HUD Boss banner, or the Boss face!

### 2. `R1-03` (Part B) — Razor-Sharp Far Evo Gate Header Readability (Readable at 48–55u Away!)
**Round 2 Finding**:
> "Lv1 z≈110 距蓝门约 48 单位，能辨门和箭头，缩小的武器名难读。复查远门标题。"

**Surgical Fix**:
- Upgrade the Blue Evo Gate overhead header plaque in `threeRenderer.ts`:
  - Increase plaque physical size by ~`1.5×` width & height (e.g. `3.7 × 1.15` world units) seated cleanly atop the glowing electric-blue archway.
  - Use shorter, MUCH larger, bold high-contrast typography on the procedural canvas texture: dark deep-navy plate (`#0F172A`), thick electric-cyan border (`#38BDF8`), bright golden-white bold text (`"T2 SHOTGUN"` / `"T3 SAW"` / `"T4 LASER"`, crisp large font filling ~70% of plaque height with thick dark stroke!).
  - Set `fog: false` on the Evo Gate header plaque material (`MeshBasicMaterial({ map, fog: false })`) so atmospheric haze NEVER washes out the gate title at `48–55` units distance!

### 3. `R1-06` — Major SwiftShader Software WebGL Speedup (Target `p50 <= 33–45ms`, `22–30+ fps` on Lv 15/18/20 while Keeping 9/10 Cartoon Visuals!)
**Round 2 Finding**:
> "Lv15、18、20 在 SwiftShader 下 p50 仍为 66.7–83.3 ms（~12.7 fps），Lv18/20 连续战斗实耗比游戏计时多约 9 秒，动作反馈间隔被拉长。"

**Root Cause & High-Impact Fixes**:
Under CPU SwiftShader, **fragment shader complexity (`MeshStandardMaterial` PBR) × pixel count + draw calls** dominate 90% of frame time!
1. **Use Crisp Cartoon `MeshLambertMaterial` (instead of heavy PBR `MeshStandardMaterial`)** — or automatically use `MeshLambertMaterial` for all terrain/canyon/prop/entity cartoon surfaces (and especially when `isSoftwareGL` is true)!
   - Cartoon flat/cel-lit sunlit terracotta canyons, cobalt buggy, lime zombies, red barrels, and golden crystals actually look **BRIGHTER, MORE VIBRANT, AND CLOSER TO `key_art.jpg`** with `MeshLambertMaterial` + directional sun + hemisphere light, while slashing per-pixel SwiftShader shader instructions by **~2.5–3×**!
2. **Smart Software-GL Internal Buffer Scale (`isSoftwareGL`)**:
   - On `isSoftwareGL`, scale internal WebGL drawing buffer cleanly (`0.65×` CSS width/height on wide desktop `>= 900px`, e.g., `832×468` stretched cleanly to `1280×720` via CSS, and `0.80×` on mobile portrait `390×844` → `312×675`) — **cuts software fragment rasterization load by another 2.4×** while HTML/SVG HUD, ammo tray, rules modal, and callouts stay 100% razor-sharp native resolution!
3. **Cut Draw Calls & Overdraw Further**:
   - Tighten active entity/scenic culling to `[playerZ - 10, playerZ + 74]` on `isSoftwareGL` (keep distant Finish Arch & Evo Gate visible up to `+85` so landmarks always read early!).
   - On `isSoftwareGL`, skip extra outline back-face duplicate meshes on roadside props/fences/boulders and keep particle pool tight (`<= 32` active particles on software GL), using `InstancedMesh` or merged static geometry per roadside canyon chunk so the ENTIRE roadside canyon renders in **~4–6 draw calls instead of 80+ draw calls**!!
4. **Verify Live in SwiftShader Playwright (Lv 15, Lv 18, Lv 20)**:
   - Measure `p50FrameMs`, `p95FrameMs`, `avgFps`, AND wall-clock vs game-clock ratio on Lv 18 (13.4 game sec) — target **`p50 <= 45ms` (`22–35+ fps`)** and wall-clock stretch cut dramatically from `+9s` down to `< 1–2s`!
   - Visually inspect screenshots of Lv 1 far Evo Gate (at `z=110`), Lv 12 Boss (confirm ZERO duplicate 3D HP bar behind HUD!), and Lv 18 combat to verify the cartoon aesthetic remains 9/10+!

---

## Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — 0 errors.
2. Verify zero external URLs/CDN.
3. Report completion with measured before/after Lv 15/18/20 SwiftShader `p50 / p95 / avgFps / wall-clock` and visual check via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Fix R3-2] Single Boss Bar + Crisp Far Gate + SwiftShader Speedup Complete (R1-03, R1-06)" \
  --body "<summary + measured Lv 15/18/20 SwiftShader p50/p95/avgFps before vs after>" \
  --json
```
