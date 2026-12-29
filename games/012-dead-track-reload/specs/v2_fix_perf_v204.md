# V2 Round 3 Surgical Performance Spec: Eliminate Desktop Lv 34 / Lv 40 Consecutive Long Frames (`V2-04`)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload v2.0
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/render/threeRenderer.ts`
    2. `games/012-dead-track-reload/src/ui/hud.ts`
    3. `games/012-dead-track-reload/index.html` (only if tiny CSS helper needed for pre-created `#rounds` shell slots / GPU-composited progress bar)
  - DO NOT modify `src/core/`, `src/audio/`, `src/main.ts`, `qa_report/`, or any file outside `games/012-dead-track-reload/`.
  - **STRICT ZERO REGRESSION**: Preserve ALL visual fidelity, 4 chapter palettes, Stalker telegraph arrows, Lv 21 Brute 3-segment HP bar clearance (`>= 8px` from `T2 SHOTGUN` gate plaque!), Multi-Phase Boss weak-lane beacon & single HUD bar, zero `#83FFE7` pixels, and `dist/` `< 850 KB`!

---

## Exact Round 2 Finding (`V2-04` — ONLY Remaining Cell Below 8.5: `P4 动效 = 8.3`, All Other 27/28 Cells ≥ 8.6!)

**Round 2 Certifier Finding**:
> "27/28 达标（均分 8.68，P0=0，P1=0）。唯一未过线项是 P4 动效（8.3）：高负载下穿插对照 `1 → 34 → 1 → 40 → 1` 与 `1 → 40 → 1 → 34 → 1` 中，Lv 1 的最长连续长帧（>50.5 ms）为 0–1 且平均 47–56 FPS，而 Lv 34 出现连续 6 个长帧、Lv 40 出现连续 7 个长帧（合计 583.2 ms，单帧峰值 133.2 ms），Lv 34/40 平均 36.8–40.2 FPS，差距明确可复现。交研发复核：优先采集桌面 Lv 34、40 开局前 3 秒的主线程和渲染耗时，定位连续长帧。"

---

## Required Engineering Approach (Profile First, Then Slash Draw Calls & Layout Reflows!)

### Step 1: Instrument & Profile First (in temp `/tmp/` script, never left in repo)
- Measure per-frame `renderer.info.render.calls`, `renderer.info.render.triangles`, JS `render()` time, `hud.update()` time, and WebGL draw time during the first 8 seconds of **Lv 1 vs Lv 34 vs Lv 40** on `1280×720` SwiftShader!
- Pinpoint the EXACT cause of the Lv 34 / Lv 40 vs Lv 1 delta (almost certainly: **many more active multi-part `THREE.Group` entities → 4×–6× more WebGL draw calls + mid-run `new Mesh`/entity pool growth + per-frame DOM layout reflows on `#distance` width & `#rounds` innerHTML**!).

### Step 2: High-Impact Optimizations (Zero Visual Compromise!)
1. **Batch/Merge Multi-Part Entity Geometries via Vertex Colors (`src/render/threeRenderer.ts`)**:
   - Currently each static/semi-static entity (`barricade`, `barrel`, `crystal`, `ammo_crate`, `weapon_crate`, `evo_gate` frame, `zombie` body, `shifter` body, `brute` body/armor) consists of many individual child `Mesh` draw calls!
   - Pre-bake vertex-colored merged `BufferGeometry` templates (using `mergeGeometries` already imported in `threeRenderer.ts`!) so each entity renders in **1–2 draw calls** instead of 8–18 draw calls!
   - Keep animated parts (arms/bobbing/spin/telegraph arrow/Brute 3-segment HP bar/Evo Gate plaque/Boss chest core & shockwave) crisp and identical in appearance!
   - **Pre-warm entity pools** during init / `loadLevel` BEFORE active gameplay ticks so ZERO `new Mesh`, `new Geometry`, `new Material`, or `new CanvasTexture` allocations happen mid-run during `t = 0.8s..7.5s`!
   - Target: bring Lv 34 & Lv 40 total `renderer.info.render.calls` down near Lv 1's level (**e.g. `< 55–70` draw calls total** even in the densest Lv 34 / Lv 40 gauntlets!!).
2. **Eliminate Per-Frame DOM Layout Reflows (`src/ui/hud.ts` + `index.html`)**:
   - **Progress bar (`#distance`)**: Replace per-frame layout-invalidating `style.width = percent + '%'` with GPU-composited `transform` (e.g., move buggy icon via `translateX(...)` and scale fill bar via `scaleX(...)`, skipping redundant writes when delta `< 0.15%`) — ZERO per-frame layout reflows!
   - **Ammo tray (`#rounds`)**: Pre-build the 10 shell `<svg>` slots ONCE on init (or on `maxAmmo` change) and simply toggle `hidden` / CSS class (`loaded`) when `ammo` changes instead of tearing down and re-parsing `innerHTML` on every shot & reload!
   - **Score / Combo / Boss HP**: Avoid unnecessary `innerHTML` writes when value hasn't changed, and use `transform: scaleX(...)` for the Boss HP fill bar!
3. **Smart Software-GL Scaling Guard**:
   - Keep `V2-03` Lv 21 Brute HP bar vs Evo Gate screen-space clearance (`>= 8px` on BOTH `1280×720` and `390×844`!) 100% intact!
   - Ensure `isSoftwareGL` skips redundant matrix/visibility work for entities outside `[z - 8, z + 72]` (keeping landmarks/gates/boss visible to `+85`).

### Step 3: Rigorous Before → After Verification (Exact Alternating Control!)
Run the EXACT alternating control benchmark on `1280×720` AND `390×844` SwiftShader (matching Round 2's protocol: 2.4s warmup, 7.5s per level skipping first 0.8s, plus 14s inverse):
- Sequence A: `1 → 34 → 1 → 40 → 1`
- Sequence B: `1 → 40 → 1 → 34 → 1`
- Target:
  - Lv 34 & Lv 40 `renderer.info.render.calls` slashed dramatically (close to Lv 1!).
  - Lv 34 & Lv 40 desktop `avgFps` closing right up to Lv 1 (**`>= 48–55+ FPS`**, `p50 = 16.7ms`, `p95 <= 33.4ms`, **max consecutive `>50.5ms` frames `<= 1–2`** instead of `6–7`!).
  - Re-verify Lv 21 `z=14..26` desktop & mobile `0` overlap (`V2-03` intact!), Lv 40 3-phase Boss visuals intact, `#83FFE7` = 0, `npx tsc --noEmit` = 0 errors!
- Report exact profiled numbers (draw calls before→after, Sequence A & B FPS / p95 / max consecutive `>50.5ms` frames before→after) via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2-Perf] V2-04 Draw-Call Batching & Zero-Reflow HUD Complete" \
  --body "<include draw calls before->after, Seq A/B FPS/p95/max-consecutive-long-frames, and V2-03 clearance check>" \
  --json
```
