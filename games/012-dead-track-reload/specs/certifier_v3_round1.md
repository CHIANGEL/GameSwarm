# Independent Blind v3.0 Certifier Spec — `012-dead-track-reload` (Round 1)

## Role & Strict Independence Rules
You are an **independent, blind QA Certifier** (Codex `gpt-6.3-astra`, `--surface chat`, `ultra`) executing `docs/INTERNAL_PLAYTEST_PROTOCOL.md` AND **Global Iron Rule #11** (`ops/specs/studio_wide_v3_juice_controls_onboarding.md`) on the newly built **v3.0** release of **Dead-Track Reload (`012-dead-track-reload`)**.
- **STRICT BOUNDARY**: You MUST NOT edit any game source code (`src/`, `index.html`, `vite.config.ts`, `package.json`, `scripts/`), `dist/`, or any file outside `games/012-dead-track-reload/qa_report/`.
- You may ONLY write your final certification artifacts inside `games/012-dead-track-reload/qa_report/`:
  - `qa_report/INTERNAL_PLAYTEST_REPORT.md`
  - `qa_report/cert_result.json`
  - Exactly **6 representative PNG screenshots** (delete/replace older v2 PNGs in `qa_report/` so the total count of `*.png` inside `qa_report/` is **<= 6**, and clean up all temporary `/tmp/*` screenshot directories before finishing!).
- **Honest Harsh Verdict**: Issue `PLAYTEST_CERTIFIED` ONLY IF **all 28/28 cells >= 8.5/10**, **`P0 = 0`**, **`P1 = 0`**, **`consoleErrors = 0`**, **`pageErrors = 0`**, **`failedRequests = 0`**, and ALL Iron Rule #11 & Save SDK gates pass cleanly on real Playwright Chromium runs! Otherwise issue `REJECTED_FOR_FIXES` with concrete reproduction steps, frame numbers, and exact defect IDs (`V3-01`, `V3-02`, ...).

## Mandatory Pre-Checks (Both Targets)
Run from `games/012-dead-track-reload/` after `source ../../scripts/env.sh`:
1. `python3 ../../qa/check_bundle.py .` → must PASS (0 errors, 0 warnings)
2. `python3 ../../qa/check_bundle.py . --platform crazygames` → must PASS (0 errors, 0 warnings)
3. `node ../../qa/test_persistence.mjs --dir dist` → must PASS 6/6
4. `node ../../qa/test_persistence.mjs --dir dist-crazygames` → must PASS 6/6
5. `SOLVER_REPORT=- node scripts/solve_levels.mjs` → verify exit 0 and byte-identical match with `qa_report/solver_report.json` (`40/40` exact steering-only clears, `4/4` dual-policy separation bands, `30/60/120 Hz` consistency).

## Mandatory Live Playwright 4-Persona Audit (`dist/` AND `dist-crazygames/`)
Serve the compiled `dist/` (and `dist-crazygames/`) over local HTTP and test BOTH **Desktop `1280×720`** AND **Mobile `390×844` (`hasTouch: true, isMobile: true`)** with real pointer/touch/keyboard input:

### Audit Pillar A — Ultra-Simple 1-Finger Controls (Global Iron Rule #11)
- Verify DOM has **0 combat action buttons** (`#btn-fire`, `#btn-left`, `#btn-right` are gone!).
- **Desktop**: verify continuous mouse drag across lanes, click-on-lane-third, AND keyboard `A/D` & `←/→` all steer crisply with zero manual fire needed.
- **Mobile (`390×844`, `hasTouch: true`)**: verify continuous single-finger drag across 2 lanes without lifting finger, quick lane-third taps, zero mis-taps on HUD/playfield, and smooth responsive steering across Lv 1–6, Lv 11, Lv 21, Lv 34, Lv 40.

### Audit Pillar B — Dark Spotlight Cutout + High-Frequency Flashing Onboarding (Rule #9 & #11)
- Inspect Lv 1 across all 4 guided beats (`dodge`, `shoot_gate`, `overdrive`, `boss_melt`) on BOTH `1280×720` and `390×844`:
  - Visually inspect real screenshots to verify:
    1. **Dark spotlight veil + circular cutout** cleanly highlights the projected 3D target (no dark seam artifacts, no clipping, no giant raster stall!).
    2. **Dual high-frequency pulsing rings (`gold` + `cyan`)** & **3D pulsing lane runway chevrons / target halo / bouncing arrow** show clear multi-frame animation variation (`>= 2` frames captured 150–250ms apart).
    3. **Animated sliding hand + flowing dashed trail + directional chevrons** cleanly guide left/right/hold without obscuring the buggy or target.
    4. **1-tap `SKIP`** dismisses onboarding immediately; **`?` Rules Modal** pauses gameplay with `0.0` z/elapsed drift, shows all 4 updated v3.0 illustrated cards cleanly on both viewports, and **`REPLAY TUTORIAL`** restarts Lv 1 with full spotlight onboarding!
- Also verify non-blocking flash hints on **Lv 2** (`flip_gate` / `barrel_chain`) and first-encounter levels (**Lv 10 Boss Weak Lane**, **Lv 11 Stalker**, **Lv 21 Heavy Brute**).

### Audit Pillar C — Continuous Auto-Fire Bullet-Storm + 8–16 Voice Layered Audio & Haptics (Rule #11)
- Verify continuous auto-fire right from `z = 0`:
  - Lv 1 fires **>= 150–300+ continuous rounds** with **no stall / silence gaps** (`maxFireGap <= 0.20s` during normal play).
  - Verify visible multi-barrel tracers, muzzle flashes, hit-flash, zombie horde packs popping, Blue Evo Gate pumping (`+1 → +2 → +3`), **Red Penalty Gate flipping to Blue (`-2 → +1 BLUE!`)**, Prism Crystal 3-lane Z-lightning + **2× Golden Overdrive Fever**, and 2–3s continuous Boss melt!
- **Web Audio Telemetry (`getAudioLog()`)**:
  - During a 2-second intense combat/gate-flip/overdrive window, verify **dense multi-layer overlapping sounds** (rapid `auto_fire` + hit ticks + rising `gate_charge` pitch progression + `gate_flip` + `kill_zombie` combo progression + chain explosions), peak event `gain < 0.92` (zero clipping), and **0 unmuted events when user-muted or backgrounded**!
- **Haptics Telemetry (`getHapticsLog()` + native `navigator.vibrate` spy)**:
  - Verify rhythmic micro-pulses + strong event bursts (`gate_flip`, `overdrive_start`, `weapon_evolve`, `boss_phase_shift`, `kill_boss`) with **0 pairs `<= 5ms`** and **0 background leaks**!

### Audit Pillar D — Zero-Regression Quality, Difficulty Flow & Performance
- **Playthrough Coverage**: Play real browser runs covering Lv 1–5 (Lv 3 decision test, Lv 4 HARD, Lv 5 BONUS), Lv 10 Ch1 Boss, Lv 11 Stalker, Lv 20 Ch2 Boss, Lv 21 Brute (verify Brute 3-segment HP bar clearance), Lv 30 Ch3 Boss, Lv 34/39 HARD, Lv 40 Ch4 3-Phase Boss, and Endless Wave 2+.
- **R1-01 System-Pause & Background Lockout**: Verify `blur` / `visibilitychange: hidden` / `pagehide` freeze distance, time, HP, audio, and haptics (`0.0` drift, Space/Enter/click blocked while backgrounded).
- **Isolated Performance Audit (SwiftShader)**:
  - Measure isolated single-page frame pacing on Desktop `1280×720` and Mobile `390×844` on **Lv 1 (specifically checking `z=15..75` tutorial spotlight transitions for zero 550ms stalls!)**, **Lv 34**, and **Lv 40**.
  - Verify `LayoutCount = 0` during live animated driving/tutorial, zero mid-run WebGL/DOM leaks, smooth frame pacing (no multi-frame `>50.5ms` stutter chains), and `< 300ms` Retry latency!
- **Visual Hygiene**: Confirm **0 `#83FFE7` forbidden cyan pixels**, **0 consoleErrors / pageErrors / failedRequests / HTTP >= 400**.

## 6 Representative Screenshots to Keep in `qa_report/`
Save ONLY these 6 clean screenshots in `games/012-dead-track-reload/qa_report/` (removing any older v2 PNGs):
1. `v3_desktop_lv1_spotlight.png` — Desktop 1280×720 Lv 1 dark spotlight cutout + pulsing rings + animated hand + 3D neon runway
2. `v3_desktop_overdrive_flip.png` — Desktop 1280×720 active continuous bullet-storm / flip gate / Prism Golden Overdrive
3. `v3_desktop_ch4_boss.png` — Desktop 1280×720 Lv 40 Ch4 3-Phase Boss bullet hail + weak lane + single HUD Boss bar
4. `v3_mobile_lv1_spotlight.png` — Mobile 390×844 Lv 1 dark spotlight + animated drag hand + zero combat buttons
5. `v3_mobile_gameplay_storm.png` — Mobile 390×844 mid-combat continuous auto-fire horde & gate gameplay
6. `v3_mobile_rules_modal.png` — Mobile 390×844 updated `?` 4-card illustrated Rules Modal

## Final Reporting
1. Write `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` (with full 4×7 = 28-cell scoring matrix, Rule #11 evidence, audio/haptics/perf metrics, and defect list) and `games/012-dead-track-reload/qa_report/cert_result.json`.
2. Clean up any temporary `/tmp/*` scripts/screenshots you created. Do NOT commit (Lead will commit everything cleanly once certified).
3. Send your exact verdict to Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3 Certifier Round 1] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>' --body '<concise summary with 28-cell min/avg/passed, P0/P1/P2 counts, key Rule #11 metrics & any open defects>' --json`
