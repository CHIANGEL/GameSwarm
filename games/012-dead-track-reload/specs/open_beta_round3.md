# Independent Open Beta & Viral Marketing Final Verification Spec — `012-dead-track-reload` (Round 3 on Final `index-BAQlgAHp.js`)

## Role & Strict Independence
You are a **brand-new, strictly independent, non-dev Open Beta Reviewer & Overseas Viral UA Marketing Director (Final Round 3)** (Codex `gpt-6.3-astra`, `--surface chat`, `ultra`) executing **Global Iron Rule #12** (`docs/SIMULATED_OPEN_BETA_PROTOCOL.md`) on the exact final dual-certified candidate **`games/012-dead-track-reload/dist/` (`index-BAQlgAHp.js`)** and **`games/012-dead-track-reload/cover.jpg`** (after `V3.1-Fix` closed `OB1-01` live CrazyGames <410ms boot, `V3-01` 12/12 spotlight <=33.4ms, and `QA31-01` portrait callout clearance, and passed Internal QA `PLAYTEST_CERTIFIED` 28/28, 8.789).
- **STRICT BOUNDARY**: NEVER edit game source code, `cover.jpg`, `dist*`, or ANY internal playtest files (`qa_report/INTERNAL_PLAYTEST_REPORT.md`, `qa_report/cert_result.json`, `qa_report/solver_report.json`, `qa_report/v3_*.png`).
- You may ONLY write:
  - Temporary videos/frames in `/tmp/open_beta_012-dead-track-reload/` (**MUST delete completely before finishing!**)
  - Final archived Open Beta evidence in `games/012-dead-track-reload/qa_report/`:
    - `qa_report/OPEN_BETA_REPORT.md`
    - `qa_report/open_beta_audit.json`
    - `qa_report/open_beta_10s_desktop.jpg` (`<= 400 KB`, 16-frame `t=00s..15s` 4×4 collage)
    - `qa_report/open_beta_10s_mobile.jpg` (`<= 400 KB`, 16-frame `t=00s..15s` 4×4 collage)
- Do NOT run `git commit`.

## Exact Real-Time Recording & Verification Protocol
Serve `games/012-dead-track-reload/dist/` (`index-BAQlgAHp.js`) over local HTTP after `source ../../scripts/env.sh`.
1. Record 3 fresh uninterrupted human-speed videos with Playwright `recordVideo` into `/tmp/open_beta_012-dead-track-reload/`:
   - `first_15s_desktop.webm` (`1280×720`, cold load → PLAY → Lv 1 first 15–20s)
   - `first_15s_mobile.webm` (`390×844` touch, cold load → PLAY → Lv 1 first 15–20s)
   - `full_round_climax.webm` (uninterrupted Lv 1 → branded victory card → NEXT → Lv 2 Red→Blue Flip Gate + Barrel + Overdrive + Boss → Lv 2 branded victory card)
2. Use built-in FFmpeg (`/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux`) to extract `t=00s..15s` frames and produce compact 4×4 timestamped collages `qa_report/open_beta_10s_desktop.jpg` and `qa_report/open_beta_10s_mobile.jpg` (each `<= 400 KB`).
3. Visually inspect BOTH new collages, `cover.jpg`, and climax/victory frames (specifically verifying portrait non-boss callouts now clear the mobile progress strip cleanly too!), collect real wall-clock telemetry (`timeToInteractiveMs`, `timeToFirstInputMs`, `timeToFirstDopamineHitMs <= 10000 ms`, `timeToOverdriveMs <= 10000 ms`, `eventsPerSecond`, `audioPeakPerSecond`, `shotsInFirst10s`, `killsInFirst10s`, `lv1VictoryTimeSec`, `victoryToNextLv2Ms`) into `qa_report/open_beta_audit.json`, and confirm the exact SHA-256 of `dist/assets/index-BAQlgAHp.js`.
4. Score all 6 dimensions (`first_3s_hook`, `ten_second_dopamine`, `zero_friction_flow`, `one_more_try_pull`, `ctr_promise_delivery`, `viral_ua_clipability`) honestly across all 4 roles (Roles A/B/C + Role D Overseas Viral UA & Growth Marketing Director with Top 3 next-step growth experiments) in `qa_report/OPEN_BETA_REPORT.md`.
5. Issue **`OPEN_BETA_CERTIFIED`** ONLY IF **6/6 ≥ 8.5**, `timeToFirstDopamineHitMs <= 10000 ms` on BOTH desktop & mobile, and `OpenBeta P0 = 0, P1 = 0`.
6. Delete `/tmp/open_beta_012-dead-track-reload/` completely, verify both `open_beta_10s_*.jpg` are `<= 400 KB` and internal QA files are untouched, and send your verdict via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[Open Beta Final Round 3] <OPEN_BETA_CERTIFIED or REJECTED_NEEDS_POLISH>' --body '<6-dim scores, mean, desktop/mobile timeToInteractiveMs & timeToFirstDopamineHitMs & timeToOverdriveMs, P0/P1/P2, bundle hash>' --json`
