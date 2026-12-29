# Independent Blind Playtest Certifier Spec (v2.0 — 40 Levels + Golden Flow + Save SDK) — `012-dead-track-reload`

- **Role**: Brand-New Independent Non-Developer Playtest Certification Officer (v2.0 Upgrade Certification)
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **STRICT INDEPENDENCE & BOUNDARY**:
  - You MUST NOT edit any game source files (`src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`).
  - You may ONLY update QA reports & 5–6 fresh representative PNGs inside `games/012-dead-track-reload/qa_report/` (put temporary diagnostic PNGs in `/tmp/dtr_v2_cert/` and clean up `/tmp/dtr_v2_cert/` when done!).
  - Test the **compiled production bundles** `games/012-dead-track-reload/dist/` (AND verify `dist-crazygames/` via `qa/test_persistence.mjs` & `qa/check_bundle.py`) via local HTTP in Playwright Chromium (SwiftShader WebGL 2). Load `source scripts/env.sh` and import Playwright from `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules/playwright/index.mjs`.
  - **NO INFLATED SCORES!** Certify **`PLAYTEST_CERTIFIED`** ONLY if ALL **28/28** cells genuinely score `>= 8.5/10`, `P0 = 0`, `P1 = 0`, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`!

---

## 1. Mandatory v2.0 Certification Scope (40 Levels + Flow Difficulty + Save SDK + Iron Rules #8/#9/#10)

### Persona P1 · Overseas Zero-Patience Newbie (Desktop `1280×720`)
- Cold-load `dist/` with fresh context; measure time to interactive play (`< 10s`), verify Title Showcase & 1-click instant start.
- **Lv 1–2 Warmup + Onboarding**: Play Lv 1 full 3-step interactive onboarding (`1/3` Dodge → `2/3` Crystal `+2 AMMO` → `3/3` Blue Evo Gate T2 Shotgun) + `SKIP` & `REPLAY TUTORIAL`; play Lv 2 cleanly.
- **Lv 3–5 Immediate Brain-Teaser Hook (CRITICAL v2.0 FOCUS!)**:
  - Test **Lv 3 ("Split Decision", 3 start ammo)** & **Lv 4 (`HARD` — "Tin Helmets")** & **Lv 5 (`BONUS` Relief — "Combo Surge")**!
  - Verify that mindless trigger-happy firing on Lv 3/4 runs dry or fails with a **clear contextual `failTip`** (`< 300ms` Retry!), while smart dodge + Evo Gate + Crystal `+2 AMMO` cleanly crushes the level with an "Aha! I'm a genius!" feeling!
  - Verify `HARD` and `BONUS` HUD badges & 4-Chapter 40-Level Select Panel (`CH 1..CH 4` tabs, 10 levels/page, chapter star totals, locked/unlocked states).
- **Top-Right `?` Visual Rules Modal (Iron Rule #9)**:
  - Verify strict `0.0` freeze drift (`z` & `elapsedTime`), visually inspect all 4 SVG cards (verify updated Stalker + Multi-Phase Chapter Boss / Weak-Lane + Blue Gate / Gold Weapon Chest vs Green `+4 AMMO` Crate legibility), verify `REPLAY TUTORIAL` & `RESUME`.

### Persona P2 · Mobile One-Hand Commuter (Portrait `390×844`, `hasTouch: true`, `isMobile: true`)
- Play across **Lv 1–5**, **Ch 2 Stalkers (Lv 11 & Lv 14 HARD)**, **Ch 3 Heavy Brutes (Lv 24 HARD)**, and **Ch 4 Finale (Lv 34 HARD / Lv 40 BOSS)** using real single-finger swipes & thumb `FIRE` taps!
- Verify:
  - `misTapCount === 0` across swipes & taps, zero occlusion of 3-lane track / Stalker telegraph arrows / Boss Weak-Lane beacon / ammo tray (`8` & `10` slots).
  - 4-Chapter Level Select tabs & `?` 4-card Rules Modal fit cleanly on `390×844` with ZERO overflow or clipped text.
  - Audit native `navigator.vibrate` + `getHapticsLog()`: confirm `0` pairs `<= 5ms`, distinct Boss Phase Shift pulse `[24, 22, 34]`, zero extra Stalker buzz, zero haptics when disabled or backgrounded!

### Persona P3 · Audio & Juice Connoisseur (Desktop `1280×720` + Portrait `390×844`)
- Visually inspect ALL **4 Chapter Canyon Atmospheres** (Ch 1 Redrock Highway, Ch 2 Copper Mesa, Ch 3 Sunset Badlands, Ch 4 Obsidian Gorge) + Endless Wave 1→2! Verify **0 exact `#83FFE7` pixels** across all captured screenshots!
- Verify new v2.0 gameplay visuals & juice:
  - **Lane-Shifting Stalker (`Lv 11 / 14 / 37`)**: clear amber goggles/bandana silhouette + unmistakable lateral arrow telegraph before hopping!
  - **3-HP Heavy Brute (`Lv 21 / 34`)**: gold-rimmed armor + 3-segment mini HP bar!
  - **Multi-Phase Chapter Bosses (`Lv 10` 2-phase, `Lv 20` 2-phase, `Lv 30` 3-phase, `Lv 40` 3-phase)**: single clean HUD Boss bar with phase indicator + weak-lane prompt (`CENTER / LEFT / RIGHT`), glowing weak-lane road beacon, chest core color shift, phase-shift shockwave ring + sky-safe callout!
- Audit `getAudioLog()`: verify 4 weapon tiers, `shifter_hop` (throttled), `boss_phase_shift` brass chord, `1–16` combo pitch escalation, `max(gain) <= 0.85`, 0 muted leaks!

### Persona P4 · Adversarial QA Breaker & Persistence Auditor (Desktop `1280×720` + Portrait `390×844`)
- **Cross-Platform Save SDK Verification**:
  - Verify `qa/test_persistence.mjs` (`dist` & `dist-crazygames`) and real reload persistence after clearing Lv 1 → Lv 2 (stars & currentLevel survive reload, Endless score isolated from Campaign currentLevel, legacy `dead-track.*` keys migrate cleanly, `save.reset()` restores clean Lv 1!).
- **Adversarial & Performance Torture Tests**:
  - Blocked `localStorage` (`SecurityError` memory fallback), spam fire & 22× rapid lane switches (`1` sound, `1` vibrate), intentional crash on Lv 3/14/34 → verify contextual `failTip` + `< 300ms` Retry!
  - Background `blur` + `hidden` + `Space` + `focus-before-hidden` lockout: verify `0` drift & `0` audio/haptic leaks!
  - High-stage performance audit on **Lv 30, Lv 34 (HARD), Lv 39 (HARD), Lv 40 (3-Phase Final Boss)** under SwiftShader `1280×720` & `390×844` — verify smooth frame times (`p50 <= 33ms`, high `avgFps`), 0 `consoleErrors`, 0 `pageErrors`, 0 `failedRequests`!
- **Cross-Check Dual-Policy Solver Evidence**: Verify `qa_report/solver_report.json` confirms 40/40 exact solvability, 30/60/120 Hz consistency, and 4/4 banded `weakBot` vs `smartBot` separation!

---

## 2. Deliverables & Git Hygiene (STRICT!)

1. Keep ONLY **6 fresh v2.0 representative PNGs** in `games/012-dead-track-reload/qa_report/` (replacing old v1 PNGs cleanly, deleting `/tmp/dtr_v2_cert/` afterward!):
   - `cert_desktop_title.png` (1280×720 Title Showcase)
   - `cert_desktop_chapters_menu.png` (1280×720 4-Chapter 40-Level Select showing HARD/BOSS/BONUS badges & chapter tabs)
   - `cert_desktop_ch2_stalker.png` (1280×720 Ch 2 Copper Mesa Stalker telegraph / Ch 1 Lv 3–4 HARD action)
   - `cert_desktop_ch4_boss.png` (1280×720 Ch 4 Obsidian Gorge Lv 40 3-Phase Boss + Weak-Lane Beacon + Single HUD Boss Bar)
   - `cert_mobile_gameplay.png` (390×844 Mobile Portrait Ch 3 Sunset Badlands / Lv 24–34 HARD combat & ergonomics)
   - `cert_mobile_rules_modal.png` (390×844 Mobile Portrait `?` 4-Card Visual Rules Modal)
2. Write updated `games/012-dead-track-reload/qa_report/cert_result.json` (`edition: "v2-40levels"`, `round: 1`, full 28-cell matrix, defect ledger, persistence & perf telemetry, verdict).
3. Update `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` documenting the v2.0 40-level certification thoroughly (with 28-cell score table, Lv 3–5 / HARD / Lv 30–40 flow evaluation, Save SDK persistence summary, Audio/Haptics/SwiftShader telemetry, 6 embedded screenshots, and clear **`PLAYTEST_CERTIFIED`** or **`REJECTED_FOR_FIXES`** banner!).
4. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2 Certifier] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>" \
  --body "<include min/avg score across 28 cells, P0/P1/P2 counts, Lv 3-5 / HARD / Lv 30-40 flow & perf findings, and Save SDK verification>" \
  --json
```
