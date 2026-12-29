# Worker V3.1-Fix Spec: Close Final 3 Internal QA Gates (OB1-01 CrazyGames <600ms Boot + V3-01 Spotlight <=33.4ms + QA31-01 Portrait Callout Clearance)

## Mission
Close the ONLY 3 items from v3.1 Internal QA Re-Certification (`qa_report/INTERNAL_PLAYTEST_REPORT.md` — already **26/28 >= 8.5, mean 8.725**, 0 stalls, 0 consecutive slow pairs across 23,567 frames, 52/52 clears, 18,191 matched haptics, 0 errors!) so BOTH `PLAYTEST_CERTIFIED` (28/28 >= 8.5, P0=0, P1=0) and `OPEN_BETA_CERTIFIED` (6/6 >= 8.5) hold cleanly!

## Strict File Ownership
You may ONLY edit these files inside `games/012-dead-track-reload/`:
- `vite.config.ts`
- `src/main.ts`
- `src/render/threeRenderer.ts`
- `src/ui/hud.ts`
- `index.html`

DO NOT edit `src/core/*`, `scripts/*`, `cover.jpg`, `qa_report/*`, `dist*`, or anything outside `games/012-dead-track-reload/`. Do NOT run `git commit` (Lead rebuilds official targets cleanly).

## Exact 3 Fixes Required

### 1. `OB1-01` (P1 — CrazyGames Cold First Paint `819–981 ms` → Strictly `< 600 ms`!)
**Root Cause Identified**:
- `shared/save-sdk/vitePlugin.ts` prepends synchronous `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>` in `<head>`, which blocks HTML parsing and `index-*.js` startup for ~400–500 ms over live network, AND `src/main.ts` `boot()` awaits `save.init()` before rendering the first 3D canyon frame!
**Clean Fix**:
1. In `games/012-dead-track-reload/vite.config.ts`, add a tiny post-order `transformIndexHtml` plugin (`order: 'post'`) that adds `async` (and `id="cg-sdk"`) to the `https://sdk.crazygames.com/crazygames-sdk-v3.js` `<script>` tag in `dist-crazygames/index.html`!
   - Keeps the exact URL so `qa/check_bundle.py --platform crazygames` passes **0 errors, 0 warnings**, and `qa/test_persistence.mjs` detects `loadsSDK = true`!
2. In `games/012-dead-track-reload/src/main.ts`:
   - **Paint the live 3D title scene + title HUD (canyon, blue buggy, gates, emblem, PLAY button) IMMEDIATELY on script start BEFORE awaiting CrazyGames SDK load or `save.init()`!**
   - Then await `#cg-sdk` script `load`/`error` (only if `#cg-sdk` exists and `!(window as any).CrazyGames`, with a safe timeout e.g. 2,500 ms so offline/blocked environments never hang!) → THEN run `await save.init()` → THEN reconcile `save.get().currentLevel` (updating `sim` & title HUD if cloud/local saved level differs from Lv 1!) → THEN attach `window.__GAME_DEBUG__` and drain any queued early PLAY click/drag!
   - **CRITICAL PERSISTENCE INVARIANT**: `window.__GAME_DEBUG__` MUST NOT exist before `await save.init()` resolves, and gameplay MUST NOT start with an unhydrated default level if cloud/local save has a higher `currentLevel`! Verify `node ../../qa/test_persistence.mjs --dir <tmp-crazygames-build>` passes **6/6** (especially Test 5: Delayed CrazyGames hydration and cloud write)!
   - **Target**: Cold navigation on BOTH Offline AND live-SDK CrazyGames (even with realistic network delay on `crazygames-sdk-v3.js`!) paints the full 3D canyon, blue buggy, gates, and PLAY in **`< 500 ms` (strictly `< 600 ms` 10/10 runs!)**.

### 2. `V3-01` (P1 — Eliminate Isolated `> 33.4 ms` Frames Inside Lv 1 Spotlight Window `z = 15..75`)
**Observed in v3.1 Internal QA**:
- Across 23,567 isolated frames, there were `0` stalls `>= 550 ms`, `0` adjacent `> 50.5 ms` pairs, and `Δlayout = 0` — BUT `21 / 3,781` frames inside `z = 15..75` exceeded `33.4 ms`:
  - Offline desktop Replay frame 427 reached `116.7 ms` at **`z = 74.84`** (exact Prism Crystal 25-kill burst + Overdrive activation + triple callout + veil lift!).
  - CrazyGames portrait PLAY frame 390 reached `100.0 ms` at **`z = 65.71`** (exact Step 3 `overdrive` beat transition: prism spotlight & caption swap!).
**Clean Fix**:
- Profile `z = 15..80` on Replay Tutorial & PLAY with CDP Trace to confirm the exact spike at `z ≈ 65.7` and `z ≈ 74.8`!
- Bound per-event burst debris/spark spawn count in `threeRenderer.ts` during software GL so a simultaneous 25-kill `crystal_ricochet` burst spawns crisp, vibrant debris/sparks within a single-frame software pixel budget (zero 100–116ms raster spike!).
- Ensure ALL 4 Lv 1 tutorial step captions, `BOOM! ×8` / `RICOCHET!` / `NICE DODGE!` / `OVERDRIVE!` callout planes, Overdrive edge strips, and spotlight transitions are 100% warmed (including on `Rules → Replay Tutorial`) so **every `z = 15..75` interval stays `<= 33.4 ms`**, while keeping **0 consecutive `> 50.5 ms` frames** and **`Δlayout = 0`** across Lv 1, Lv 34, Lv 40, and Replay!

### 3. `QA31-01` (P2 — Portrait Non-Boss Callouts Touch Mobile Progress Strip)
**Observed**:
- On portrait (`390×844`) Lv 1, Lv 2, and Lv 34, the top rim of `RICOCHET!` / `NICE DODGE!` touches the bottom edge of the mobile progress strip during stacked non-boss rewards.
**Clean Fix**:
- In `src/render/threeRenderer.ts` (`SkyCallouts`), when in portrait (`aspect < 1`) and Boss bar is NOT active, shift the callout stack's top anchor Y cleanly downward by ~24–30 CSS px (e.g., so the top edge of the highest stacked callout clears the bottom of the mobile progress strip by at least `>= 10–14 px`!), while preserving `V3-03` (`>= 28.73 px` Boss bar clearance on portrait & `37 px` on desktop) and `R3-01` (`x >= 544` desktop left-HUD clearance)!

## Verification Required Before Reporting
1. `source ../../scripts/env.sh && npx tsc --noEmit` (0 errors).
2. Test BOTH in-memory/temp Vite builds (`offline` and `crazygames`, without modifying official `dist*` or `qa_report/*`):
   - `check_bundle.py` (offline + crazygames) → **0 errors, 0 warnings**
   - `test_persistence.mjs` (offline + crazygames) → **6/6 PASS** on both!
   - Cold-start paint test with **live `https://sdk.crazygames.com/crazygames-sdk-v3.js`** (5 runs desktop + 5 runs portrait): confirm **10/10 `< 600 ms`** (target `~350–480 ms`)!
   - Isolated SwiftShader timing matrix (Cold `z=0..86`, Full PLAY, `Lv 3 → ? → Replay Tutorial`, `Lv 34`, `Lv 40` on desktop & portrait): confirm `z=15..75 max <= 33.4 ms`, `0` stalls `>= 550ms`, `0` consecutive `> 50.5ms` pairs, `Δlayout = 0`.
   - Visually inspect portrait `390×844` Lv 1/2/34 triple callouts screenshot confirming **clear gap below mobile progress strip (`0` overlap)**, plus confirm `V3-02`, `V3-03`, `R3-01`, `R1-01`, and `0` `#83FFE7`!
3. Clean up all `/tmp/*` files, verify `git status` shows ONLY your allowed files, and report via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3.1-Fix] CrazyGames <600ms Boot + Spotlight <=33.4ms + Portrait Callouts Fixed' --body '<exact metrics>' --json`
