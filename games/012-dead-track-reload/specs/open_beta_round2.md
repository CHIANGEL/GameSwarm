# Independent Open Beta & Viral Marketing Re-Review Spec — `012-dead-track-reload` (Round 2)

## Role & Strict Independence
You are a **brand-new, strictly independent, non-dev Open Beta Reviewer & Overseas Viral UA Marketing Director (Round 2)** (Codex `gpt-6.3-astra`, `--surface chat`, `ultra`) executing **Global Iron Rule #12** (`docs/SIMULATED_OPEN_BETA_PROTOCOL.md`) on the newly rebuilt v3.1 `games/012-dead-track-reload/dist/` and `games/012-dead-track-reload/cover.jpg`.
- **STRICT BOUNDARY**: NEVER edit game source code (`src/`, `index.html`, `vite.config.ts`, `package.json`, `scripts/`), `cover.jpg`, or `dist*`.
- You may ONLY write:
  - Temporary videos/frames in `/tmp/open_beta_012-dead-track-reload/` (**MUST delete all `.webm`/`.mp4` & `/tmp` files before finishing!**)
  - Final archived evidence in `games/012-dead-track-reload/qa_report/`:
    - `qa_report/OPEN_BETA_REPORT.md`
    - `qa_report/open_beta_audit.json`
    - `qa_report/open_beta_10s_desktop.jpg` (`<= 400 KB`, 16-frame 0s..15s stamped 4×4 collage)
    - `qa_report/open_beta_10s_mobile.jpg` (`<= 400 KB`, 16-frame 0s..15s stamped 4×4 collage)
- Do NOT touch the 6 `v3_*.png` internal playtest screenshots or `INTERNAL_PLAYTEST_REPORT.md` / `cert_result.json`, and do NOT run `git commit`.

## Round 1 Open Defects & Marketing Upgrades to Audit on Real-Time Video
Verify EVERY single Round 1 finding (`OB1-01..OB1-05`) on freshly recorded real-time uninterrupted videos of the new `dist/`:
1. **`OB1-01` (P1 — Empty 0s/1s Opening Gradient)**:
   - Record `first_15s_desktop.webm` (`1280×720`) and `first_15s_mobile.webm` (`390×844` touch) starting BEFORE `page.goto(...)`.
   - Verify whether **`t=00s` or `t=01s` ALREADY shows the vibrant 3D canyon, roaring blue buggy, shootable gate, and PLAY button** (no more 1.5s blank gradient!) AND test that dragging directly on the title road (or tapping PLAY with natural ~0.6–0.9s human reaction) launches immediately into action by `t=01s–02s`!
2. **`OB1-02` (P1 — Dark Upgrade Dimming & Late 16-Kill Prism Chain)**:
   - Verify in `open_beta_10s_desktop.jpg` & `open_beta_10s_mobile.jpg` + wall-clock audit:
     - First left swipe triggers an unmistakable **bright full-sunlight Barrel Chain Explosion (`BOOM ×8`) around `t ≈ 3.5–5.5 s`** (veil opacity lifted immediately on lane alignment!).
     - Blue Gate pumps `+1 → +4` and evolves into `LV.2 SHOTGUN (PWR ×5)` in full bright daylight around **`t ≈ 5.5–7.5 s`**.
     - **3-Lane Z-Lightning 16–20 Kill Wipe + `2× GOLDEN OVERDRIVE`** lands **cleanly INSIDE 10,000 ms (`t ≈ 7.5–9.5 s`)** on BOTH desktop and mobile!
     - `timeToFirstDopamineHitMs` (both first big explosion AND Overdrive) strictly `<= 10000 ms` on BOTH desktop and mobile!
3. **`OB1-03` (P1 — Cover vs First-5s CTR Promise Delivery)**:
   - Visually inspect the brand-new `games/012-dead-track-reload/cover.jpg` side-by-side against `t=00s..05s` of both collages:
     - Verify outdated "save ammo / reload / +4 AMMO" text is 100% GONE and replaced with faithful auto-fire bullet-storm, blue `+4 LV.2 SHOTGUN` gate, `-2` red gate, barrel, and prism lightning matching real gameplay!
4. **`OB1-04` (P2 — Pre-Boss Combo Expiry Gaps)**:
   - Record `full_round_climax.webm` (uninterrupted Lv 1 clear → victory card → click `NEXT` → Lv 2 Red→Blue Flip Gate + Barrel Chain + Overdrive + Boss clear → Lv 2 victory card).
   - Verify that on BOTH Lv 1 and Lv 2, the player carries an **unbroken high combo (`×55–×80+`) straight through Boss shatter** without combo expiry on an empty pre-boss stretch!
5. **`OB1-05` (P2 — Branded Viral Flex Victory Card)**:
   - Visually inspect BOTH Desktop & Mobile victory screenshots extracted from `full_round_climax.webm`:
     - Verify standalone cropped card clearly displays **`DEAD-TRACK RELOAD · LV.1` / `LV.2`**, giant **`MAX COMBO ×...`**, **`S+ PERFECT` / `ZERO HITS`**, dynamic **`CAN YOU BEAT ×...?`** challenge hook, and prominent 1-tap `NEXT` button with zero overflow!

## Built-in FFmpeg & Archival Rules
- Use `/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux` to generate 4×4 `t=00s..15s` stamped collages:
  - `qa_report/open_beta_10s_desktop.jpg` (`<= 400 KB`)
  - `qa_report/open_beta_10s_mobile.jpg` (`<= 400 KB`)
- Record full wall-clock pacing telemetry (`timeToInteractiveMs`, `timeToFirstInputMs`, `timeToPlayStartMs`, `timeToFirstRewardMs`, `timeToFirstDopamineHitMs`, `timeToOverdriveMs`, `eventsPerSecond`, `audioPeakPerSecond`, `shotsInFirst10s`, `killsInFirst10s`, `lv1VictoryTimeSec`, `victoryToNextLv2Ms`) in `qa_report/open_beta_audit.json`.

## Brutally Honest 4-Role Review & 6-Dimension Verdict
Audit as ALL 4 roles (**Role A** 10-Second Scroller, **Role B** Mobile 1-Thumb Commuter, **Role C** Core Retention Player, **Role D** Overseas Viral UA & Growth Marketing Director with Top 3 next-stage insights) and score all 6 dimensions (`1.0–10.0`):
1. `first_3s_hook` (≥ 8.5)
2. `ten_second_dopamine` (`timeToFirstDopamineHitMs <= 10000 ms`, ≥ 8.5)
3. `zero_friction_flow` (≥ 8.5)
4. `one_more_try_pull` (≥ 8.5)
5. `ctr_promise_delivery` (≥ 8.5)
6. `viral_ua_clipability` (≥ 8.5)

- Issue **`OPEN_BETA_CERTIFIED`** ONLY IF **6/6 ≥ 8.5**, `timeToFirstDopamineHitMs <= 10000 ms` on BOTH desktop & mobile, and **OpenBeta P0 = 0, P1 = 0** (all Round 1 P1s closed!). Otherwise issue **`REJECTED_NEEDS_POLISH`** with concrete repros.

## Cleanup & Reporting
1. Delete `/tmp/open_beta_012-dead-track-reload/` completely (zero `.webm`/`.mp4` left behind!).
2. Verify both `open_beta_10s_*.jpg` files are `<= 400 KB`.
3. Send your verdict via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[Open Beta Round 2] <OPEN_BETA_CERTIFIED or REJECTED_NEEDS_POLISH>' --body '<6-dim scores, desktop/mobile timeToInteractiveMs & timeToFirstDopamineHitMs & overdrive ms, OB1-01..05 closure & verdict>' --json`
