# Delivery Report: `005-firefly-canals` — Firefly Canals（萤河灯船 · 欧美卡通版）

- **Branch**: `game/005-firefly-canals`
- **Playtest Certification**: **`PLAYTEST_CERTIFIED`** (**28 / 28 cells >= 8.5 / 10**, Mean **`8.81 / 10`**, **`0 P0 / 0 P1 / 3 P2`**, **Global Rule #9 `9A + 9B` 100% PASS**)
- **Official Certification Archive**: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/ROUND15_PLAYTEST_AUDIT.md](qa_report/ROUND15_PLAYTEST_AUDIT.md)
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Codex Execution & Independent Audit Team** (all `--surface chat`, `gpt-6.3-astra`, `ultra`/`max`):
  - Core, Art, Audio, Integration (`1701bf4`, `7b6007d`, `dafbbbc`)
  - Haptics & Telemetry Instrumentation (`d585a2d`)
  - 15-Round Independent 4-Persona Playtest & Rework Closure (`d0037c3`, `2a38544`, `ccbb27f`, `0015692`, `62efca7`, `edfa367`, `6049839`, `9e7e634`, `5c5d578`, `eedc18e`, `2488b32`, `90973ed`, `d0e8fa3`, `f696e97`, `3643bc1`)

---

## 1. Core Gameplay, Combinatorial Innovation & Global Rule #9 Summary
- **Formula**: **M011 (One-Stroke Eulerian Canal Path)** + **M010 (Balatro-Style Order-of-Operations Brightness Multiplier & Every-3-Nights Charm Deckbuilding)** + **S010 Western Cartoon Canal Village & Otter Captain**.
- **Delivered Features**:
  - **20 Handcrafted Planar Canal Nights** scaling from a 4-edge onboarding diamond (Night 1) to a horizontal mid-route fork village (Night 2), double-windmill anchor bow-tie (Night 3), Chapter 2 one-way rapid + early-multiplier misty fog twist (Night 4), and 12-edge grand double-loop lantern towns (Night 20).
  - **Global Rule #9 Interactive Onboarding & Persistent `?` Visual Rules Modal**:
    - Non-blocking **Night 1 3-Step Interactive Onboarding** with spotlight halo, animated gliding cartoon hand gesture, concise `STEP 1–3` floating ribbon, `SKIP` button, and **Night 2–4** 1-line new-mechanic debut ribbons (zero obstruction on frame 1 or during active drag).
    - **Persistent Top-Bar `?` Button** on both `1280×720` and `390×844` opening a **4-Card Pure-Vector Illustrated `HOW TO PLAY` Modal** (`SAIL & SWEEP`, `CROSS ALL & ORDER`, `RAPIDS, FOG & DOCKS`, `CHARMS & CROWNS`), pausing `elapsedSec` cleanly, cancelling active drags/auto-sails, supporting 6 close/resume pathways, and providing `REPLAY TUTORIAL` while preserving career best stars and crowns.
  - **Zero-Friction Controls**: Continuous single-finger drag with magnetic snap, seamless spatial drag-back undo, single-tap bridge/dock stepping, **click-ahead auto-sail** along unique forced corridors (`135ms` musical beats), previous-dock purple `UNDO` hover preview, and non-adjacent alternate start-dock switching (`START` ghost cue) + **`OTHER DOCK 👑`** mastery challenges with persistent Crown trophies (`totalCrowns`).
  - **Every-3-Nights Wooden Plaque Charm Deckbuilding**: 6 carved wooden charms (**Golden Oar**, **Echo Bell**, **Firefly Jar**, **Rainbow Lantern**, **Twin Windmill** with dynamic armed golden `×3` bridge signs, **Clover Compass**) with Balatro-style multi-beat arithmetic popups, `charm_proc` chimes/pulses, 0.55s golden handoff ribbon, and tap-to-inspect mobile tooltips.
  - **Tiered Haptics & Web Audio Synth**: 10 rhythmic `navigator.vibrate` waveforms with cross-kind 50ms cooldown + persistent player toggle, 11 Web Audio synthesized marimba/wind-chime/crown-bell cues with `visibilitychange`/`blur` auto-mute, and full `window.__GAME_DEBUG__` telemetry (`getHapticsLog()`, `getAudioLog()`, `getTelemetry()`).

---

## 2. 20-Night Exact DFS Eulerian Solver & 500x Monte Carlo Verification
Verified via `source ../../scripts/env.sh && node scripts/solve_levels.mjs` (zero charms, exact full DFS from both default dock and all docks, **0 truncations**, **10.86 ms** total, **20 / 20 PASS**):
- Every Night satisfies `Valid Eulerian Paths >= 2`, `Best Score (0 charms) >= Target × 1.15`, `Min Score < Target`, zero canal intersections, verified scenery clearance, Night 2 mid-route fork (`33/30/29/20` + `36` crown), Night 4 early-`×` fog twist (`45 > 40`, `C: 46 > 36`, Twin Windmill `68 > 48`), 5 guided rewind recoveries, and full legacy checkpoint compatibility across Nights 2–4.

---

## 3. Build, Bundle Preflight & Certified 4-Persona Playtest Results
- **Production Build (`npm run build` on `3643bc1`)**: Clean (`tsc --noEmit` + Vite 6.4.6).
- **Bundle Footprint (`dist/`)**: **134,468 bytes (2 files, 0 external CDN)** — `dist/index.html` (`1,485 B`) + `dist/assets/index-CuTaSaCc.js` (`132,983 B`) — **~0.13 MB** (far under the 1.2 MB target and 5 MB HQ budget).
- **Static & Bundle Preflight (`python3 ../../qa/check_bundle.py .`)**: **PASSED (0 errors, 0 warnings)**.
- **Official Headless Playwright Smoke (`qa/run_playtest.mjs`)**: **`allPassed: true`** on both `1280×720` and `390×844` with zero console/page/network errors.
- **Final Round 15 Independent 4-Persona Live H5 Playtest (`d567493`)**:
  - **Verdict**: **`PLAYTEST_CERTIFIED`** (**28 / 28 cells >= 8.5 / 10**, Mean **`8.81 / 10`**, **`0 P0 / 0 P1 / 3 P2`**)
  - **P1 Newcomer**: `8.89` (7/7; 3s Clarity `9.2`, Controls `9.1`, Fun/Replay `8.7`)
  - **P2 Mobile Commuter**: `8.76` (7/7; both 20-Night touch campaigns `6,093` & `9,760` + Replay/reload PASS, `0 / 6,577,774` thumb-occluded formula pixels)
  - **P3 Audiovisual Enthusiast**: `8.90` (7/7; `7,930` audio cues, peak gain `0.184 <= 0.85`, analyser peak `0.341486`, 0 clipping, 0 N12/N20 popup overlap)
  - **P4 Adversarial QA**: `8.71` (7/7; `415` docs / `830` HTTP 200 / `0` errors, `6,151/6,151` matched vibrations with `0 / 5,822` intervals `< 50 ms` on both clocks, isolated SwiftShader `p50/p95 = 16.7 / 33.3 ms`, Otter win clearance `>= 56 px`, 10/10 recoveries, 12/12 blocked currents)
  - **Global Rule #9 (`9A` + `9B`)**: **100% PASS** (4/4 frame-1 direct play, 132 HUD states 0 clipping, 12/12 pause/resume 0 clock drift, `REPLAY TUTORIAL` preserving 20 stars & crowns, storage-denial safe).
