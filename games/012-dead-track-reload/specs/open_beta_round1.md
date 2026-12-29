# Independent Open Beta & Viral Marketing Review Spec — `012-dead-track-reload` (Round 1)

## Role & Mindset
You are an **independent, non-dev Open Beta Reviewer & Overseas Viral UA Marketing Director** (Codex `gpt-6.3-astra`, `--surface chat`, `ultra`) executing **Global Iron Rule #12** (`docs/SIMULATED_OPEN_BETA_PROTOCOL.md`) on the compiled build `games/012-dead-track-reload/dist/`.
- **FORGET THE ENGINEERING CHECKLIST!** Judge strictly as a zero-patience real stranger scrolling TikTok/Poki/CrazyGames + a ruthless UA/Growth Marketing Director spending real ad dollars!
- **STRICT BOUNDARY**: NEVER edit game source code (`src/`, `index.html`, `vite.config.ts`, `package.json`, `scripts/`) or `dist*`. You may ONLY write:
  - Temporary videos/frames in `/tmp/open_beta_012-dead-track-reload/` (MUST delete all `.webm`/`.mp4` & `/tmp` frames before finishing!)
  - Final archived Open Beta evidence inside `games/012-dead-track-reload/qa_report/`:
    - `qa_report/OPEN_BETA_REPORT.md`
    - `qa_report/open_beta_audit.json`
    - `qa_report/open_beta_10s_desktop.jpg` (`<= 400 KB`, 16-frame 0s..15s stamped collage)
    - `qa_report/open_beta_10s_mobile.jpg` (`<= 400 KB`, 16-frame 0s..15s stamped collage)
- Do NOT run `git commit`.

## Step 1 — Record 3 Real-Time Uninterrupted Videos (Zero Agent Thinking Delay!)
Serve `games/012-dead-track-reload/dist/` over local HTTP (load `source ../../scripts/env.sh`). Write a fast deterministic human-speed Playwright driver script in `/tmp/open_beta_012-dead-track-reload/` using `recordVideo: { dir: '/tmp/open_beta_012-dead-track-reload', size: ... }`:
1. **`first_15s_desktop.webm` (`1280×720`, DPR 1)**:
   - Start recording BEFORE `page.goto(...)` so **true cold load + title screen + clicking PLAY + Lv 1 first 15–20 seconds of real-time play** are captured uninterrupted!
   - Simulate realistic human reaction time (~0.6–1.0s to notice and click PLAY, then human-speed continuous mouse drag / lane steering following the glowing Lv 1 onboarding beats straight into the blue gate, prism overdrive, and boss!).
2. **`first_15s_mobile.webm` (`390×844`, `hasTouch: true, isMobile: true`, DPR 1)**:
   - True cold load + title screen + tap PLAY + first 15–20 seconds of single-thumb drag steering through Lv 1!
3. **`full_round_climax.webm` (`1280×720` or `390×844`)**:
   - Continuous uninterrupted recording of **Lv 1 full clear → victory screen → click NEXT → Lv 2 Red→Blue Flip Gate + Barrel Chain + Overdrive + Boss clear** (capturing the 15–60s emotional arc, victory screen flex/shareability, and "one more try" transition!).

## Step 2 — Extract 0s..15s Stamped Collages via Built-in FFmpeg + Real-Time Pacing JSON
Use the built-in FFmpeg binary:
`/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux`
- From `first_15s_desktop.webm` and `first_15s_mobile.webm`, extract **16 frames at `t = 0s, 1s, 2s, ..., 15s`** (with crisp `t=00s`..`t=15s` timestamp labels overlaid via FFmpeg `drawtext` or Node/canvas/Pillow — verify labels are clearly legible!) and tile them into a **4×4 grid JPEG (`<= 400 KB`)**:
  - `games/012-dead-track-reload/qa_report/open_beta_10s_desktop.jpg`
  - `games/012-dead-track-reload/qa_report/open_beta_10s_mobile.jpg`
- Also extract key climax/victory frames from `full_round_climax.webm` into `/tmp/open_beta_012-dead-track-reload/` so you can visually inspect them!
- Record real wall-clock telemetry from the exact recorded runs into `games/012-dead-track-reload/qa_report/open_beta_audit.json`:
  - `desktop` and `mobile` objects each with:
    - `timeToInteractiveMs` (navigation start → PLAY clickable & rendered)
    - `timeToFirstInputMs` (navigation start → first real user action)
    - `timeToPlayStartMs` (navigation start → gameplay `z > 0`)
    - `timeToFirstRewardMs` (navigation start → first zombie kill / gate tick)
    - `timeToFirstDopamineHitMs` (navigation start → first BIG dopamine burst: horde multi-kill / gate upgrade / weapon evolve / prism overdrive / explosion — **HARD GATE: <= 10000 ms on BOTH desktop & mobile!**)
    - `eventsPerSecond` (array of 16 integers for seconds `0..15`: kills + hits + gate ticks + audio impact events per second)
    - `audioPeakPerSecond` (array of 16 floats for seconds `0..15`: peak Web Audio gain/amplitude per second)
    - `videoDurationSec`, `shotsInFirst10s`, `killsInFirst10s`, `overdriveTriggeredInFirst15s`, `lv1VictoryTimeSec`, `victoryToNextLv2Ms`

## Step 3 — Brutal 4-Persona Open Beta & Viral Marketing Critique
**MUST visually inspect** `open_beta_10s_desktop.jpg`, `open_beta_10s_mobile.jpg`, `games/012-dead-track-reload/cover.jpg`, AND key frames from `full_round_climax.webm`!
Act ruthlessly as ALL 4 roles per `docs/SIMULATED_OPEN_BETA_PROTOCOL.md`:
1. **Role A — Zero-Patience Short-Video Scroller (TikTok / Poki 10-Second Rule)**:
   - Beat-by-beat verdict on `0–3s`, `3–6s`, `6–10s`, `10–20s`. Did the title screen slow down the hook? Did slow-mo onboarding kill momentum or help? Did you genuinely grin within 10s?
2. **Role B — Mobile 1-Thumb Commuter**:
   - Audit `open_beta_10s_mobile.jpg`: portrait focal balance, thumb clarity, zero friction, immediate urge to hit NEXT.
3. **Role C — Core Casual Retention Player (15–60s "One More Try")**:
   - Audit `full_round_climax.webm` frames: Lv 1 → Lv 2 Red→Blue Flip Gate + Barrel escalation, victory pacing, replay pull.
4. **Role D — Overseas Viral UA & Growth Marketing Director (Commercial / Non-Player Lens)**:
   - **3s Ad Hook / Thumb-Stop Rate**: If you cut seconds `0–8` into a TikTok/Shorts playable ad, do people stop scrolling? Is there an unmistakable visual spectacle (red→blue flip, 3-lane lightning, massive horde burst) in the first 5 seconds?
   - **Cover Promise (`cover.jpg`) vs First-5s Reality**: Compare `cover.jpg` side-by-side with `t=00s..05s` of the real video! Any "clickbait / bait-and-switch gap" where the cover promises explosive multi-lane carnage / red-blue gates / giant boss action while seconds 0–5 look slow, dim, or sparse?
   - **Social Shareability & Viral Flex Hook**: Look closely at the Victory / Boss Shatter / High-Combo moments! Is there a punchy screenshot-worthy flex card (e.g. Rank S/S+ badge, Shots Fired / Max Combo / Overdrive Count / "CAN YOU BEAT THIS?" brag stat) or does the victory screen feel plain/generic?
   - **MANDATORY**: Produce **Top 3 High-Leverage Actionable Upgrades** (explicitly tagging any P0/P1 blockers that hurt the 0–10s hook, cover-to-5s delivery, or viral shareability!).

## Step 4 — Score 6 Dimensions & Issue Honest Verdict
Score all 6 dimensions (`1.0–10.0`, 1 decimal) in `OPEN_BETA_REPORT.md` and `open_beta_audit.json`:
1. `first_3s_hook` — 0–3s Thumb-Stopping Hook (≥ 8.5)
2. `ten_second_dopamine` — 10-Second Dopamine Hit (`timeToFirstDopamineHitMs <= 10000 ms`, ≥ 8.5)
3. `zero_friction_flow` — 1-Hand Intuition & Zero Friction (≥ 8.5)
4. `one_more_try_pull` — 15–60s Retention & Replay Pull (≥ 8.5)
5. `ctr_promise_delivery` — Cover (`cover.jpg`) vs First-5s Delivery Match (≥ 8.5)
6. `viral_ua_clipability` — Short-Video UA & Viral Shareability (≥ 8.5)

**Verdict Rules**:
- Be RUTHLESSLY HONEST! Do NOT rubber-stamp! If the title screen wastes 2–3s, if the first 5s lack cover-level spectacle (e.g. no red→blue flip or explosion in the first 5s), or if the victory screen lacks a viral share/flex hook, score those dimensions `< 8.5`, log concrete `OB1-01`, `OB1-02`, ... defects (P1/P2), and issue **`REJECTED_NEEDS_POLISH`** so the team genuinely upgrades the game!
- Issue `OPEN_BETA_CERTIFIED` ONLY IF **6/6 ≥ 8.5**, `timeToFirstDopamineHitMs <= 10000 ms` on BOTH desktop & mobile, and `P0 = 0, P1 = 0`.

## Cleanup & Reporting
1. Delete all temporary `.webm`/`.mp4` and `/tmp/open_beta_012-dead-track-reload/` files!
2. Verify `qa_report/open_beta_10s_desktop.jpg` & `qa_report/open_beta_10s_mobile.jpg` are each `<= 400 KB`.
3. Send your verdict to Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[Open Beta Round 1] <OPEN_BETA_CERTIFIED or REJECTED_NEEDS_POLISH>' --body '<6-dim scores, desktop/mobile timeToFirstDopamineHitMs, P0/P1/P2 & Top 3 Viral Marketing Upgrades>' --json`
