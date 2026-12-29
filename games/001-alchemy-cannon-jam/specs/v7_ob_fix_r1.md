# Worker OB-FIX-R2 Spec: Fix Lv 2 Post-Victory Long Frames (`P1-01`) & Sandboxed `SAVE CARD` False Positive (`P1-02`)

> Branch: `game/001-alchemy-cannon-jam`
> Upstream Audit: `games/001-alchemy-cannon-jam/qa_report/playtest_v7_ob_regression_audit.md` (commit `70b4d19`, `P0=0`, `P1=2`, `P2=2`)
> Scope: Fix BOTH blocking P1 defects cleanly without breaking ANY Open Beta (Rule #12) or Internal QA (Rule #11) requirement!

---

## 1. Strict File & Process Boundaries

- **ONLY modify needed rendering/runtime files inside `games/001-alchemy-cannon-jam/src/`** (primarily `src/render/canvasRenderer.ts`, and `src/render/voxelStage3d.ts` / `src/main.ts` ONLY if profiling proves the root cause touches them).
- **DO NOT touch** `src/core/*`, `scripts/*`, `index.html`, `cover.jpg`, `GAME_META.json`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`.
- **NEVER commit** `dist/`, `dist-crazygames/`, `test-results/`, or any `.png`/`.jpg` files. (Rebuild `dist/` and `dist-crazygames/` for verification, leaving them uncommitted.)
- **Environment**: Load `source ../../scripts/env.sh` inside `games/001-alchemy-cannon-jam/`. Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`.
- **Zero-Process-Leak & Disk Hygiene**: Close every Playwright browser/context and local HTTP server in `finally` blocks, and delete all temporary verification files/screenshots before committing.

---

## 2. Two Mandatory P1 Fixes

### Fix 1 (`P1-01`, BLOCKING): Eliminate `1,200–1,750 ms` Long Frames on Lv 2 After Victory Card (`Group B` & `Group C`)

**Exact Repro from Audit (`playtest_v7_ob_regression_audit.md`)**:
- Open `dist/` in Chromium 131 SwiftShader (`1280×720` Desktop and `390×844` Mobile).
- Win Lv 1 genuinely (16 real clicks).
- Compare 3 paths entering Lv 2 and playing 6 moves (`4 6 8 0 1 5`, then observing 5.6s of rAF intervals):
  - **Group A** (switch to Lv 2 via `loadLevel(2)` BEFORE Victory Card finishes reveal): smooth (`p95 = 64.0 / 37.8 ms`, `max = 107.2 / 55.0 ms`, `0` frames `> 500 ms`).
  - **Group B** (wait until Victory Card + `SAVE CARD` appear + `350 ms`, then call `loadLevel(2)`): **BROKEN** (`max = 1,613.6 / 1,208.6 ms`, `4` frames `> 500 ms`, FPS collapses to ~3 FPS!).
  - **Group C** (wait until Victory Card + `SAVE CARD` appear + `350 ms`, then click `NEXT LEVEL`): **BROKEN** (`max = 1,751.2 / 1,197.2 ms`, `4–6` frames `> 500 ms`, FPS collapses to ~3 FPS!).

**Required Diagnostic & Root-Cause Fix**:
1. **Profile first** (before guessing!) in SwiftShader comparing Group A vs Group B/C by instrumenting phase durations (`sim.tick`, `renderer.update`, `stage.update`, `stage.draw` / `gl.render` / `ctx.drawImage(stage.canvas)`, `captureSculpture`, `drawScene`, `vfx.render`, `modalCard`, plus Canvas2D/WebGL backing state!).
2. **Prime Suspects to Inspect Immediately**:
   - **`sculptureThumb` GPU-to-CPU Canvas2D thrash**: `this.canvas` uses `{ alpha: false, willReadFrequently: true }`, whereas `this.sculptureThumb` in `captureSculpture()` uses `thumb.getContext('2d')!` (WITHOUT `{ willReadFrequently: true }`), AND `modalCard()` calls `this.ctx.drawImage(this.sculptureThumb, ...)` ONLY in Group B & C (NEVER in Group A!), followed by `loadLevel(2)` resizing `thumb.width = thumb.height = 224` and calling `thumbCtx.drawImage(this.stage.canvas, ...)`! In Chromium 131 + SwiftShader, mixing GPU-backed `sculptureThumb`, WebGL `stage.canvas`, and CPU `willReadFrequently: true` `this.canvas` — OR `this.canvas` falling out of / into GPU acceleration or triggering Chromium's Skia readback / `ctx.imageSmoothingQuality = 'high'` / `ctx.clip()` path — can permanently tank frame time from 35 ms to 1,200+ ms!
   - **`VoxelStage3D` / `CanvasRenderer` state after Victory reveal (`>= 0.65s`)**: Check `stillTime`, `lowPower`, `setSize()`, `boardLayer`, `staticCache`, `vfx` win confetti, or anything in `modalCard()` / `victorySummary()` that mutates WebGL or Canvas2D state!
3. **Fix cleanly at the root cause** (preserving the exact crisp Victory Card artwork, intact 3D sculpture medallion thumbnail, confetti, and `720×720` PNG export!).
4. **Hard Verification Gate**: Re-run the EXACT Group A / Group B / Group C alternating benchmark (with zero screenshots/probes during timing, reading ONLY `performance.now()` on each rAF!) on **BOTH Desktop `1280×720` AND Mobile `390×844`**:
   - **Group A, B, AND C** MUST ALL achieve **`0` frames `> 500 ms`**!
   - **Group B & C** `p50 / p95 / max` MUST match Group A's smooth SwiftShader budget (e.g., Desktop `p95 <= 100 ms` / `max <= 180 ms`, Mobile `p95 <= 70 ms` / `max <= 120 ms`, **NO FPS collapse** across Lv 1 → Lv 2 → Lv 3!).
   - Also verify Lv 1–3 continuous play via `NEXT LEVEL` on Mobile stays smoothly `>= 18–25 FPS` (was collapsing from `21.95 FPS` to `3.01 FPS`!).

---

### Fix 2 (`P1-02`, BLOCKING): Fix Sandboxed iframe `SAVE CARD` False `"Saved!"` Feedback

**Exact Root Cause from Audit (`src/render/canvasRenderer.ts` line 1435 & 1455)**:
1. `frame instanceof HTMLIFrameElement` is ALWAYS `false` inside an iframe because `frameElement` comes from the parent realm's constructor!
2. In an opaque-origin sandbox (`sandbox="allow-scripts"` without `allow-same-origin`), `window.frameElement` is `null` (and `window.origin === 'null'`)!
3. `link.click()` returns normally even when the browser silently blocks the download, causing line 1455 to falsely set `Saved!` with `0` files downloaded!

**Exact Implementation Required (`src/render/canvasRenderer.ts`)**:
1. Add a clean, realm-safe download capability check `canDownloadCard()`:
   - If `window.self === window.top`: return `'allowed'`.
   - Inside an iframe (`window.self !== window.top`):
     - Try accessing `window.frameElement` safely (NEVER use `instanceof HTMLIFrameElement`; duck-type `hasAttribute` / `sandbox`).
     - If `frame` is accessible:
       - If `frame.hasAttribute?.('sandbox')`: return `frame.sandbox?.contains?.('allow-downloads') ? 'allowed' : 'blocked'`.
       - Otherwise (unsandboxed same-origin iframe): return `'allowed'`.
     - If `frame` is `null` or throws `SecurityError` (cross-origin or opaque-origin sandbox like `sandbox="allow-scripts"` where `window.origin === 'null'`):
       - Return `'blocked'` (never assume downloads succeed when sandbox permissions cannot be verified!).
2. Behavior of `saveCard()`:
   - If `canDownloadCard() !== 'allowed'`:
     - Do **NOT** set `Saved!` and do **NOT** trigger a doomed silent `link.click()`.
     - Keep the full screenshot-ready Victory Card crisp and intact, and set a truthful non-blocking button feedback label (e.g., `this.saveFeedback = 'Screenshot!'; this.savedUntil = this.time + 1.8;` — NOT `"Saved!"`!) so the player immediately knows to take a screenshot instead of losing their card!
   - If `canDownloadCard() === 'allowed'`:
     - Render the `720×720` PNG card, create blob URL + `<a download="juicy-critter-jam-lvN.png">`, click it inside `try/catch`, and ONLY if `link.click()` completes without throwing set `this.saveFeedback = 'Saved!'; this.savedUntil = this.time + 1.4;`!
     - If `link.click()` throws synchronously (e.g., `SecurityError`), catch cleanly, leave `0` downloads, do NOT show `"Saved!"`, and show truthful `'Screenshot!'` (or keep `'Save Card'`).
   - `NEXT LEVEL` and `REPLAY` MUST remain 1-tap functional in ALL modes!

**Hard Verification Gate for `P1-02`**:
Verify in Playwright on **BOTH `dist/` (Desktop) AND `dist-crazygames/` (Mobile)** across ALL 4 cases:
1. Top-level browser: downloads valid `720×720` PNG (`~150–170 KB`), shows `Saved!`, `Next` → Lv 2.
2. `iframe sandbox="allow-scripts allow-same-origin allow-downloads"`: downloads valid `720×720` PNG, shows `Saved!`, `Next` → Lv 2.
3. `iframe sandbox="allow-scripts allow-same-origin"` (no `allow-downloads`): `0` downloads, NEVER shows `Saved!` (shows truthful `Screenshot!` hint), `Next` → Lv 2.
4. `iframe sandbox="allow-scripts"` (opaque origin): `0` downloads, memory fallback works, NEVER shows `Saved!` (shows truthful `Screenshot!` hint), `Next` → Lv 2.
5. Sync `SecurityError` thrown from `link.click()`: `0` downloads, NEVER shows `Saved!`, `Next` → Lv 2.

---

## 3. Full Self-Verification & Commit

Run ALL from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`:
1. `npx tsc --noEmit` — 0 errors.
2. `node scripts/test_core.mjs` — all PASS.
3. `npm run build` AND `npm run build:crazygames` — both `< 900 KB`.
4. `python3 ../../qa/check_bundle.py .` AND `python3 ../../qa/check_bundle.py . --platform crazygames` — both `0 errors / 0 warnings`.
5. `node ../../qa/test_persistence.mjs --dir dist` AND `node ../../qa/test_persistence.mjs --dir dist-crazygames` — both `6/6 PASS`.
6. Complete Group A / B / C Lv 2 frame-time verification + 5-case `SAVE CARD` sandbox matrix + Lv 1–3 continuous Mobile FPS check + Lv 50 `7 1 6 3 q1 q0 q6` wall-clock fire-rate check + `run_playtest.mjs` (`0/0/0` errors).
7. **Close all browsers/servers and delete all temporary files/screenshots** before committing!
8. Commit ONLY your modified source files on `game/001-alchemy-cannon-jam` with prefix `[game/001-alchemy-cannon-jam]`.
9. Report back to Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 --type status --subject '[Worker OB-FIX-R2 Done] P1-01 Lv2 Long Frames & P1-02 Sandbox SaveCard Fixed' --body '...' --json` with exact root cause of `P1-01`, Group A/B/C before/after frame timings, all 5 `SAVE CARD` matrix results, and dual build + preflight + persistence results.
