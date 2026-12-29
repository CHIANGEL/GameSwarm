# Worker V3-Fix-R2 Spec: Eliminate First-Half-Second (`z < 1`) PLAY/Replay Hitch (V3-01) + Tailor Boss Fail Tip (R2-04)

## Mission
Close the final 2 open defects from Independent Blind Certifier Round 2 (`qa_report/INTERNAL_PLAYTEST_REPORT.md` — already **25/28 >= 8.5, mean 8.657**, `V3-02` & `V3-03` CLOSED, all 3,621 `z=15..75` spotlight frames `<= 33.4 ms`) so Round 3 passes **28/28 >= 8.5, P0=0, P1=0, PLAYTEST_CERTIFIED**!

## Strict File Ownership
You may ONLY edit files inside `games/012-dead-track-reload/src/` and `games/012-dead-track-reload/index.html` (`src/core/simulation.ts`, `src/ui/hud.ts`, `src/main.ts`, `src/audio/synth.ts`, `src/render/threeRenderer.ts`, `index.html`).
DO NOT edit `src/core/levels.ts`, `src/core/types.ts`, `scripts/*`, `qa_report/*`, `dist*`, or run `git commit` (Lead will rebuild official dual targets cleanly).

## Exact Defects to Fix

### 1. `V3-01` (P1 — First-Half-Second `z = 0.00–0.63` Cold Launch & Replay Tutorial Frame Hitch)
**Round 2 Exact Findings**:
- All gameplay after `z = 1` (including ALL 3,621 spotlight `z=15..75` frames, Lv 34, and Lv 40) is already silky smooth (`p50 16.7ms`, `p95 16.8ms`, `z=15..75 max <= 33.4ms`, `Δlayout = 0`)!
- The ONLY remaining hitches occurred **exclusively in frames 1–3 (`z = 0.00–0.63`) immediately after clicking `PLAY` or `Rules → REPLAY TUTORIAL`**:
  - `dist-D Replay`: `483.3 ms @ z=0.07–0.28`
  - `dist-crazygames-D Replay`: `483.3 ms @ z=0.07–0.28`
  - `dist-M Replay`: `333.3 ms @ z=0.21–0.42`
  - `dist-crazygames-M Replay` (after `Lv 1 → Lv 34 → Lv 40 → Lv 3 → ? → Replay`): `150.0 @ z=0.07–0.28` + `183.4 @ z=0.28–0.49` (adjacent pair!)
  - `dist-crazygames-D Cold L1`: `133.4 @ z=0–0.21` + `150.0 @ z=0.21–0.42` (adjacent pair!)
  - `dist-crazygames-D Window`: `133.3 @ z=0.21–0.42` + `116.7 @ z=0.42–0.63` (adjacent pair!)

**STEP 1 — PROFILE THOSE EXACT `z = 0..1` FRAMES FIRST!**
Run a short CDP trace on BOTH:
1. Fresh CrazyGames Desktop `PLAY` (`z=0..2`)
2. Fresh CrazyGames Mobile `Lv 1 → Lv 34 → Lv 40 → Lv 3 → ? → Replay Tutorial` (`z=0..2`)
Identify the exact milliseconds spent in:
- Native `<dialog id="rules-modal">` `.showModal()/.close()` top-layer teardown & `::backdrop` compositor rebuild (huge suspect for the identical `483.3 ms` on BOTH offline & CrazyGames desktop Replay Tutorial!).
- `audio.unlock()` synchronous generation of 50 `AudioBuffer`s on the `PLAY` click! (If `unlock()` takes tens of ms or triggers GC right as Frame 1 starts, optimize it or lazily synthesize only 1–2 tiny shared noise buffers + lightweight oscillator/pooled buffers!).
- `display: none` (`hidden`) toggling on `#title`, `#driving`, `#curtain`, `#rules-modal` causing Skia compositor layer creation/destruction on the first frame of driving!
- `renderer.sync()` / static canyon chapter rebuild (`L40 Ch4 → L3 Ch1 → L1 Ch1`) or first-frame `rAF` scheduling right after button click (`PLAY` / `Replay Tutorial`)!

**STEP 2 — CLEAN SURGICAL FIX**:
- Eliminate the root cause(s) of BOTH cold `PLAY` (`z=0..1`) AND `Rules → Replay Tutorial` (`z=0..1`) stalls while preserving:
  - Accessible modal semantics (`role="dialog"`, `aria-modal="true"`, Escape to close, `?` freezes simulation with `0.0` drift, focus management, 4 illustrated cards cleanly fitting both 1280×720 and 390×844).
  - Zero regressions on `V3-02` (5.24 px left-edge clearance, 0 seams), `V3-03` (Boss bar clearance), `R1-01` (background lockout), 16-voice audio (`peak <= 0.58`), haptics (`min 80 ms`), `Δlayout = 0`, and `shared/save-sdk` (`test_persistence.mjs` 6/6 PASS).
  - Verify on BOTH Offline & CrazyGames in-memory builds across Desktop `1280×720` & Mobile `390×844`:
    - Cold `PLAY` (`Lv 1`, `z=0..86` & full run), `Lv 34`, `Lv 40`, AND `Lv 1 → Lv 34 → Lv 40 → Lv 3 → ? → Replay Tutorial` (repeated ≥ 2× per config!):
    - **0 consecutive frames > 50.5 ms** across EVERY single run including `z = 0..1`!
    - **Max single frame during `z = 0..1` crushed well below 100 ms** (target `<= 50 ms`, zero 333–483 ms replay spikes!)!
    - `Δ layout = 0`!

### 2. `R2-04` (P2 — Boss-Loss Failure Tip Ignores Prior Weapon Evolutions)
- In `src/core/simulation.ts` (`failureTip`):
  - Currently, on a single-phase `boss_ram` (e.g. Lv 21 after evolving to T2 at z=59 and T3 at z=172), check why the tip asked for a blue-gate evolution!
  - Fix cleanly:
    - Look up `const def = getLevelDefinition(s.level);`
    - If `s.bossMaxPhases >= 2 && s.bossWeakLane !== null`: keep weak-lane DPS coaching (and tailor if `s.weaponTier < def.threeStarTier` vs already evolved).
    - If single-phase `boss_ram`:
      - If `s.weaponTier < def.threeStarTier`: coach evolving via Blue Evo Gates (`Boss armor held at ${s.weaponName}! Shoot & drive through Blue Evo Gates to reach LV.${def.threeStarTier}.`).
      - Else (already evolved to `>= threeStarTier`, like Lv 21 with T3!): coach pumping firepower & Overdrive (`Boss armor held at ${s.weaponName} (PWR ×${s.firepower})! Pump blue/red gates for higher PWR and shatter prisms for 2× Overdrive!`).
  - **CRITICAL CHECK**: Run `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` — MUST exit `0` (byte-identical! Do not alter physics or level entities!).

## Verification Required Before Reporting
1. `source ../../scripts/env.sh && npx tsc --noEmit` (zero errors).
2. `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` (exit `0`, byte-identical!).
3. Test in-memory Vite builds (both offline & crazygames modes, without modifying official `dist/` or `qa_report/*`) with Playwright Chromium 131 SwiftShader:
   - Full isolated 16-run matrix (`OD/OM/CD/CM` × `Cold Lv1`, `Lv34`, `Lv40`, `Lv3→?→Replay Tutorial`) + extra repeated `Cold Lv1` & `Replay Tutorial` runs: report exact `p50/p95/max`, `>50.5ms` count & max streak (must be `<= 1`, target `0`!), `z=0..1 max`, `z=15..75 max`, `Δlayout = 0`.
   - Verify `R2-04` directly in browser on Lv 21 `boss_ram` at T3 (confirms updated tip mentions `PWR` / `Overdrive` and does NOT ask to evolve via Blue Evo Gate!).
   - Verify `V3-02`, `V3-03`, `?` Rules Modal freeze (`0.0` drift), `R1-01` background lockout, `check_bundle.py`, and `test_persistence.mjs` (6/6 on in-memory builds).
4. Clean up all `/tmp/*` files, confirm `git status` shows ONLY allowed `src/` + `index.html` edits, and report via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3-Fix-R2] Entry z<1 Hitch (V3-01) & Boss Tip (R2-04) Fixed' --body '<exact metrics>' --json`
