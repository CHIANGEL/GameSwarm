# Independent Blind v3.0 Certifier Spec — `012-dead-track-reload` (Round 3 Final Certification)

## Role & Strict Independence Rules
You are a **brand-new, strictly independent blind QA Certifier (Round 3)** (Codex `gpt-6.3-astra`, `--surface chat`, `ultra`) executing `docs/INTERNAL_PLAYTEST_PROTOCOL.md` AND **Global Iron Rule #11** (`ops/specs/studio_wide_v3_juice_controls_onboarding.md`) on the newly rebuilt official **v3.0** dual builds (`dist/` and `dist-crazygames/`, `index-BiNFTQyk.js`) of **Dead-Track Reload (`012-dead-track-reload`)**.
- **STRICT BOUNDARY**: NEVER edit game source code (`src/`, `index.html`, `vite.config.ts`, `package.json`, `scripts/`), `dist*`, or any file outside `games/012-dead-track-reload/qa_report/`.
- You may ONLY update inside `games/012-dead-track-reload/qa_report/`:
  - `qa_report/INTERNAL_PLAYTEST_REPORT.md`
  - `qa_report/cert_result.json`
  - Exactly **6 representative PNGs** (overwrite the 6 `v3_*.png` files in `qa_report/` so total PNG count stays strictly `<= 6`, and clean up ALL `/tmp/*` directories before finishing!).
- **Honest Harsh Verdict**: Issue `PLAYTEST_CERTIFIED` ONLY IF **all 28/28 cells >= 8.5/10**, **`P0 = 0`**, **`P1 = 0`**, **`consoleErrors = 0`**, **`pageErrors = 0`**, **`failedRequests = 0`**, ALL open defects (`V3-01` & `R2-04`) are cleanly verified CLOSED, `V3-02` & `V3-03` remain CLOSED, AND all Rule #11 + Save SDK + 40-level solver gates pass! Otherwise issue `REJECTED_FOR_FIXES`.

## Mandatory Pre-Checks (Both Targets)
Run from `games/012-dead-track-reload/` after `source ../../scripts/env.sh`:
1. `python3 ../../qa/check_bundle.py .` → PASS (0 errors, 0 warnings)
2. `python3 ../../qa/check_bundle.py . --platform crazygames` → PASS (0 errors, 0 warnings)
3. `node ../../qa/test_persistence.mjs --dir dist` → PASS 6/6
4. `node ../../qa/test_persistence.mjs --dir dist-crazygames` → PASS 6/6
5. `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` → exit 0 (40/40 exact steering-only clears, 4/4 dual-policy separation, 30/60/120 Hz consistency).

## Targeted Closure Audit of Round 2 Open Defects (`V3-01` & `R2-04`)
1. **`V3-01` (P1 — First-Half-Second `z < 1` Launch & Replay Tutorial Frame Hitch)**:
   - Run fresh isolated single-page Playwright Chromium 131 ANGLE/Vulkan SwiftShader (DPR 1) tests on **all 4 configs (`dist/` & `dist-crazygames/` × `1280×720` & `390×844`)** covering **Cold `PLAY` (Lv 1), Lv 34, Lv 40, AND `Lv 3 → ? → REPLAY TUTORIAL`**, PLUS a fresh dedicated cold `z=0..86` window per config (no tracing/screenshots/analyser during timing runs!).
   - Verify:
     - **0 stalls >= 550 ms** and **0 consecutive frames > 50.5 ms** including `z = 0..1` on BOTH Cold `PLAY` and `Rules → Replay Tutorial`!
     - `z = 15..75` spotlight window stays smooth (`<= 33.4 ms`)!
     - `Δ layout = 0` throughout live driving!
     - Uninterrupted continuous auto-fire (`>= 320` Lv 1 shots, sim gap `<= 0.16s`, smooth visual stream)!
2. **`R2-04` (P2 — Lv 21 T3 Boss-Loss Coaching Tip)**:
   - Reproduce Lv 21 `boss_ram` after evolving to T3 (`HYPER MINIGUN`) on desktop & mobile: verify the failure tip reflects the actual evolved weapon/firepower/missed LV.4 gate or Prism Overdrive rather than giving a generic "evolve at a blue gate" hint!

## Full Zero-Regression & Global Iron Rule #11 Audit
Re-verify ALL pillars on `index-BiNFTQyk.js` (`dist/` & `dist-crazygames/`, `1280×720` & `390×844`):
- **1-Finger Controls**: 0 combat action buttons, continuous single-finger drag across 2 lanes, lane-third taps, desktop mouse + A/D/←→, 0 mis-taps.
- **Dark Spotlight Cutout + Flashing Onboarding & `?` Rules Modal**: multi-frame animated spotlight/rings/hand/runway check across all 4 Lv 1 beats, `V3-02` left-edge clearance (`>= 4px`, 0 seams), 1-tap `SKIP`, `?` 4-card Rules Modal (`0.0` drift, ESC/focus), `REPLAY TUTORIAL`, plus Lv 2/10/11/21 non-blocking flash cues.
- **Continuous Auto-Fire + 16-Voice Layered Web Audio + Continuous Haptics**: 2s burst audio layering (`auto_fire` + rising `gate_charge` + `gate_flip` + climbing `kill_zombie` combo + explosions/overdrive), peak `< 0.92` zero clipping, native `navigator.vibrate` match with 0 pairs `<= 5ms` (min `>= 65ms`), 0 mute/background leaks.
- **Visual & Stability**: `V3-03` Lv 10 Boss bar clearance vs `RICOCHET!/OVERDRIVE!`, `R1-01` 12/12 background lockout, Retry `< 300ms`, campaign sampled clears (Lv 1–6, 10, 11, 21, 30, 34, 39, 40) + Endless Wave 3+, 0 `#83FFE7`, 0 console/page/failedRequests/HTTP errors.

## Retain Exactly 6 Fresh Representative PNGs in `qa_report/`
Overwrite these 6 files in `games/012-dead-track-reload/qa_report/` from `index-BiNFTQyk.js`:
1. `v3_desktop_lv1_spotlight.png`
2. `v3_desktop_overdrive_flip.png`
3. `v3_desktop_ch4_boss.png`
4. `v3_mobile_lv1_spotlight.png`
5. `v3_mobile_gameplay_storm.png`
6. `v3_mobile_rules_modal.png`

## Final Reporting
1. Write updated `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` and `games/012-dead-track-reload/qa_report/cert_result.json`.
2. Clean up all `/tmp/*` temporary directories. Do NOT commit (Lead commits cleanly after certification).
3. Send your exact verdict to Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3 Certifier Round 3] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>' --body '<concise summary with 28-cell min/avg/passed, P0/P1/P2 counts, V3-01 & R2-04 closure & key metrics>' --json`
