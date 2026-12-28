# Independent Playtest Certifier Spec (Round 1) — `012-dead-track-reload`

- **Role**: Independent Non-Developer Playtest Certification Officer (`INTERNAL_PLAYTEST_PROTOCOL.md`)
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **STRICT INDEPENDENCE & BOUNDARY**:
  - You did NOT write this game and MUST NOT edit any game source files (`src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`).
  - You may ONLY write QA/certification outputs inside `games/012-dead-track-reload/qa_report/` (plus temporary scripts in `/tmp/` if needed, cleaned up after run).
  - You MUST test the **actual compiled production bundle** `games/012-dead-track-reload/dist/` served via local HTTP in real headless Chromium Playwright (with SwiftShader WebGL 2 flags from `qa/run_playtest.mjs`).
  - **NO INFLATED SCORES!** Be genuinely strict like a senior Poki/CrazyGames QA + demanding player. If ANY defect is P0 or P1, or ANY of the 28 rubric scores is `< 8.5/10`, issue verdict **`REJECTED_FOR_FIXES`** with actionable fix tickets so the Lead can send it back to engineering!

---

## 1. Mandatory Real-Browser Test Matrix (Load `source ../../scripts/env.sh`)

Serve `games/012-dead-track-reload/dist/` on `127.0.0.1` ephemeral port and drive Playwright Chromium (`--no-sandbox --disable-setuid-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`) across all 4 Personas:

### Persona P1 · Overseas Zero-Patience Newbie (Desktop `1280×720`)
- Cold-load `dist/` with fresh context; measure time to interactive play (`< 10s`).
- Play **Lv 1–3** using real keyboard/mouse inputs (no skipping at first):
  - Verify **Lv 1 3-Step Interactive Onboarding** genuinely teaches:
    1. `1/3` Dodge Barricade & Save Ammo (verify slow-mo engages cleanly and snaps back on lane switch).
    2. `2/3` Shoot Golden Crystal Pillar → verify `+2 AMMO` refund & 3-lane Z-lightning sweep.
    3. `3/3` Grab Blue Evo Gate → verify visible 3D turret morph to Tier 2 Shotgun!
  - Verify `SKIP` button works cleanly without breaking state.
  - Click top-right **`?` Button** (Iron Rule #9):
    - Verify simulation & timer **strictly freeze** (`z` and `elapsedTime` delta === `0` over 600ms while open!).
    - Capture screenshot of `?` Rules Modal and visually inspect all 4 SVG rule cards for clarity, zero clipping, zero overlap!
    - Verify **`REPLAY TUTORIAL`** resets Lv 1 with tutorial active, and **`RESUME` / close** resumes seamlessly!
  - Visually compare against `games/012-dead-track-reload/concept_art/key_art.jpg` and `mockup_gameplay.jpg` (sunny terracotta canyon, cobalt buggy, physical rear golden shells, zero Poki mint `#83FFE7`).

### Persona P2 · Mobile One-Hand Commuter (Portrait `390×844`, `hasTouch: true`, `isMobile: true`)
- Play **Lv 1–6** using real touch gestures / pointer swipes & thumb taps:
  - Test horizontal swipe left/right (`>= 30px`) → switches lane ONCE without firing an unintended shot (`misTapCount === 0`)!
  - Test tapping bottom-right `FIRE` thumb button & lane buttons → crisp firing, zero overlap with golden ammo tray or buggy!
  - Inspect `390×844` screenshots (Title, Gameplay with 8/10 ammo slots, Onboarding, `?` Rules Modal on mobile, Victory) — check for ANY text clipping, cramped buttons, or obscured 3-lane track!
  - Audit `window.__GAME_DEBUG__.getHapticsLog()`: verify distinct tiered waveforms (`lane`, `fire`, `hit`, `ricochet`, `explosion`, `evolve`, `win`, `fail`), verify anti-buzz throttling (no spam bursts), and verify **0 haptics emitted** when haptics toggle is OFF or tab is blurred/hidden!

### Persona P3 · Audio & Juice Connoisseur (Desktop `1280×720` + Portrait `390×844`)
- Play **Lv 1, Lv 6, Lv 12, Lv 18 + Endless Mode**:
  - Trigger and capture visual evidence of: Crystal Ricochet Z-lightning (`+2 AMMO`), Red Fuel Barrel explosion, Weapon Evolutions (`T1 Pistol → T2 Shotgun → T3 Saw → T4 Laser`), Armored Brute & Boss Showdown, and Victory Stars!
  - Audit `window.__GAME_DEBUG__.getAudioLog()`:
    - First gesture unlocks Web Audio cleanly.
    - Distinct weapon sounds across tiers + crystal arpeggio + barrel boom + combo pitch escalation (`freqHz` ascends with `combo`).
    - **Peak gain safety**: verify `max(gain) <= 0.85` (zero clipping risk).
    - **Auto-mute compliance**: simulate `blur` / `visibilitychange` (`hidden`) → verify **0 unmuted audio events** while hidden/blurred, and clean restore on focus!
  - Inspect visual polish, color harmony, animation crispness, and whether mid/late levels (Lv 12, Lv 18) maintain excitement AND smooth performance!

### Persona P4 · Adversarial QA Breaker (Desktop `1280×720` + Portrait `390×844`)
- Torture test every boundary:
  1. **Blocked `localStorage`**: Inject `initScript` throwing `SecurityError` on `localStorage.getItem/setItem` → verify 0 pageErrors, 0 consoleErrors, full playability!
  2. **Spam inputs & drag out of bounds**: Rapidly fire 20 times in 500ms, mash lane keys, drag pointer outside viewport, empty ammo completely → verify crisp dry-fire feedback, 0 NaN/crash/softlock!
  3. **Intentional crash & `< 0.5s` Fast Retry**: Deliberately collide with 2 hazards to trigger `phase: 'failed'`, click `RETRY`, measure elapsed ms back to `phase: 'playing'` (MUST be `< 500ms`!).
  4. **Focus/Tab Blur during active gameplay**: Trigger `window.dispatchEvent(new Event('blur'))` & visibility hidden → verify auto-mute + zero haptics + no unfair death while blurred, then resume cleanly!
  5. **High-Difficulty Levels Lv 15–20 + Telemetry Audit**: Load Lv 15, Lv 18, Lv 20, run active combat, collect `getTelemetry()` (`p50FrameMs`, `p95FrameMs`, `avgFps`, `firstRewardSec`), check zero `console.error`, zero `pageerror`, zero failed HTTP `>= 400` requests!

---

## 2. Mandatory 28-Cell Scoring Rubric & Certification Gate

Score every Persona (`P1`, `P2`, `P3`, `P4`) across all 7 Dimensions (1.0–10.0):
1. Visual & Market Fit (Target Portal Aesthetic vs Concept Art)
2. 3s Clarity & Onboarding (Instant Play + Lv 1 Guide + `?` Visual Rules Modal)
3. Tactile Controls (Desktop Keyboard/Mouse + Mobile One-Hand Swipe/Fire)
4. Juice & Animations (Rear Ammo WYSIWYG, 4-Tier Morph, Z-Lightning, Explosions, Shake)
5. Audio Design & Telemetry (Layered Synth, Combo Escalation, Limiter, Auto-Mute)
6. Haptics Design & Telemetry (Tiered Patterns, Throttling, Toggle & Blur Suppression)
7. Fun & Replay Hook (Risk-Reward Dodge vs Shoot, Crystal Loop, Boss Showdown, Difficulty Curve)

**Verdict Rules**:
- **`PLAYTEST_CERTIFIED`** ONLY IF: ALL 28/28 individual scores `>= 8.5` AND `P0 = 0` AND `P1 = 0` AND `consoleErrors = 0` AND `pageErrors = 0` AND `failedRequests = 0`!
- Otherwise: **`REJECTED_FOR_FIXES`** with exact reproducible P0/P1/P2 tickets!

---

## 3. Deliverables & Screenshot Hygiene (STRICT!)

- **CRITICAL GIT HYGIENE**: Do NOT leave dozens of temporary PNGs inside `games/012-dead-track-reload/qa_report/`!
  - Put temporary diagnostic screenshots in `/tmp/dtr_cert_tmp/` while inspecting them with your multimodal vision.
  - Copy ONLY **5–6 clean, high-value representative PNGs** into `games/012-dead-track-reload/qa_report/`:
    1. `cert_desktop_title.png` (1280×720 Title Showcase)
    2. `cert_desktop_action.png` (1280×720 Gameplay / Ricochet / Weapon Evolution Action)
    3. `cert_desktop_rules_modal.png` (1280×720 `?` 4-Card Visual Rules Modal)
    4. `cert_mobile_gameplay.png` (390×844 Mobile Portrait Gameplay & Ergonomics)
    5. `cert_mobile_rules_or_onboarding.png` (390×844 Mobile Onboarding or `?` Rules Modal)
    6. `cert_boss_victory.png` (Boss Showdown or 3-Star Victory Screen)
- Write structured machine-readable summary: `games/012-dead-track-reload/qa_report/cert_result.json`
- Write full certification report: `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` (containing Round 1 full 4×7 score matrix, telemetry audit tables for Audio/Haptics/FPS/Retry, defect ledger P0/P1/P2, visual review findings, and clear verdict banner `PLAYTEST_CERTIFIED` or `REJECTED_FOR_FIXES`).
- Report results to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Certifier Round 1] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>" \
  --body "<include min/avg score across 28 cells, P0/P1/P2 counts, telemetry highlights, and exact list of any P0/P1/<8.5 items>" \
  --json
```
