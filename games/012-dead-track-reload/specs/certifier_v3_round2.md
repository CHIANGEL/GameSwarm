# Independent Blind v3.0 Certifier Spec — `012-dead-track-reload` (Round 2)

## Role & Strict Independence Rules
You are a **brand-new, strictly independent blind QA Certifier (Round 2)** (Codex `gpt-6.3-astra`, `--surface chat`, `ultra`) re-auditing **Dead-Track Reload (`012-dead-track-reload`) v3.0** (`dist/` and `dist-crazygames/`, freshly rebuilt after `V3-01`, `V3-02`, and `V3-03` fixes) per `docs/INTERNAL_PLAYTEST_PROTOCOL.md` AND **Global Iron Rule #11** (`ops/specs/studio_wide_v3_juice_controls_onboarding.md`).
- **STRICT BOUNDARY**: NEVER edit game source code (`src/`, `index.html`, `vite.config.ts`, `package.json`, `scripts/`), `dist*`, or any file outside `games/012-dead-track-reload/qa_report/`.
- You may ONLY update inside `games/012-dead-track-reload/qa_report/`:
  - `qa_report/INTERNAL_PLAYTEST_REPORT.md`
  - `qa_report/cert_result.json`
  - Exactly **6 representative PNGs** (overwrite/replace the 6 `v3_*.png` files in `qa_report/` so total PNG count in `qa_report/` stays strictly `<= 6`, and clean up ALL `/tmp/*` directories before finishing!).
- **Honest Harsh Verdict**: Issue `PLAYTEST_CERTIFIED` ONLY IF **all 28/28 cells >= 8.5/10**, **`P0 = 0`**, **`P1 = 0`**, **`consoleErrors = 0`**, **`pageErrors = 0`**, **`failedRequests = 0`**, ALL 3 Round 1 defects (`V3-01`, `V3-02`, `V3-03`) are cleanly verified CLOSED on real Playwright Chromium SwiftShader runs, AND all Rule #11 + Save SDK + 40-level solver gates pass! Otherwise issue `REJECTED_FOR_FIXES`.

## Mandatory Pre-Checks (Both Targets)
Run from `games/012-dead-track-reload/` after `source ../../scripts/env.sh`:
1. `python3 ../../qa/check_bundle.py .` → PASS (0 errors, 0 warnings)
2. `python3 ../../qa/check_bundle.py . --platform crazygames` → PASS (0 errors, 0 warnings)
3. `node ../../qa/test_persistence.mjs --dir dist` → PASS 6/6
4. `node ../../qa/test_persistence.mjs --dir dist-crazygames` → PASS 6/6
5. `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` → exit 0 (40/40 exact steering-only clears, 4/4 dual-policy separation, 30/60/120 Hz consistency).

## Targeted Verification of Round 1 Open Defects (MUST CLOSE ALL 3)
1. **`V3-01` (P1 — SwiftShader Stalls & Consecutive Slow-Frame Chains)**:
   - Run fresh isolated single-page Playwright Chromium 131 ANGLE/Vulkan SwiftShader (DPR 1) tests on **all 4 configs (`dist/` & `dist-crazygames/` × `1280×720` & `390×844`)** covering **Lv 1 (`z=15..75` spotlight window + full run), Lv 34, Lv 40, and Rules → Replay Tutorial** (no tracing/screenshots/analyser during timing runs!).
   - Verify:
     - **0 stalls >= 550 ms** on Lv 1 spotlight window (`z=15..75`) and across all transitions (`z≈23, 66, 81`, `Lv 34 z≈86.6`, `Lv 40 z≈66.2`)!
     - **0 consecutive frames > 50.5 ms** across the isolated matrix (or clearly record every single frame > 50.5 ms and host load)!
     - `Δ layout = 0` throughout live driving!
     - Uninterrupted continuous auto-fire stream (Lv 1 >= 300+ rounds, sim fire gap <= 0.20s, smooth visual presentation)!
2. **`V3-02` (P2 — Portrait `390×844` Left-Edge Spotlight Clip)**:
   - At `390×844` (`hasTouch: true, isMobile: true`), hold left lane through Lv 1 Step 2 (`z=65–66`, approaching `+4` gate).
   - Inspect real captured PNGs visually & programmatically: verify the **entire glowing cyan & gold pulse ring + bright cutout stay strictly inside `x >= 0..390`**, with **0 dark/bright veil seams**!
3. **`V3-03` (P2 — Desktop Lv 10 Boss HUD Covering `RICOCHET!` Sky Callout)**:
   - On desktop `1280×720` (and mobile `390×844`) Lv 10 (`z ≈ 316`), trigger the final prism with Overdrive active as Boss HUD bar + weak-lane hint appear simultaneously.
   - Visually inspect captured PNG: verify **`RICOCHET!` / `OVERDRIVE!` callouts have ZERO overlap with the `#boss` HUD bar**!

## Full 4-Persona × 7-Dimension & Global Iron Rule #11 Audit
Re-verify ALL core pillars on the new build (`dist/` & `dist-crazygames/`, `1280×720` & `390×844`):
- **1-Finger Controls**: 0 combat action buttons (`#btn-fire/#btn-left/#btn-right` absent), continuous single-finger drag across 2 lanes, lane-third taps, desktop mouse + A/D/←→, 0 mis-taps.
- **Flashing Spotlight Onboarding & `?` Rules Modal**: multi-frame animated spotlight/rings/hand/runway check across all 4 Lv 1 beats, 1-tap `SKIP`, `?` 4-card Rules Modal (`0.0` drift), `REPLAY TUTORIAL`, plus Lv 2/10/11/21 non-blocking flash cues.
- **Continuous Auto-Fire + 16-Voice Layered Web Audio + Continuous Haptics**: 2s burst audio layering (`auto_fire` + `gate_charge` rising pitch + `gate_flip` + `kill_zombie` combo progression + explosions/overdrive), sampled peak `< 0.92` zero clipping, native `navigator.vibrate` match with 0 pairs `<= 5ms`, 0 mute/background leaks.
- **R1-01 Background Lockout, Retry `< 300ms`, Campaign Lv 1–40 Sampled Clears + Endless Wave 3, Zero Console/Page/HTTP Errors, Zero `#83FFE7`**.

## Retain Exactly 6 Fresh Representative PNGs in `qa_report/`
Overwrite these 6 files in `games/012-dead-track-reload/qa_report/` from the new Round 2 build:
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
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3 Certifier Round 2] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>' --body '<concise summary with 28-cell min/avg/passed, P0/P1/P2 counts, V3-01..03 closure & key metrics>' --json`
