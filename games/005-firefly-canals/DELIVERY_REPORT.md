# Delivery Report (v2): `005-firefly-canals` — Firefly Canals（萤河灯船 · v2 四则丝滑拖动版）

- **Branch**: `game/005-firefly-canals`
- **Playtest Certification**: **`PLAYTEST_CERTIFIED` (v2)** — **28 / 28 cells >= 8.5 / 10**, Mean **`8.754 / 10`**, **`0 P0 / 0 P1 / 3 P2`**, **Modules A–E & Global Rule #9 100% PASS**
- **Official Certification Archives**: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/v2_round1_audit.md](qa_report/v2_round1_audit.md) · [qa_report/v2_round1_summary.json](qa_report/v2_round1_summary.json) · [qa_report/solver_report.json](qa_report/solver_report.json)
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **v2 Engineering & Independent Audit Team** (all `--surface chat`, `gpt-6.3-astra`, `ultra`):
  - **Worker V2-A** (`d709022`): 4-Operation Arithmetic Core (`+ - × ÷`), Free Eulerian Paths & 123 Unlocked Start Docks, Nights 1–8 Bidirectional Freedom, Strict Threshold Gate, 20/20 Exact DFS Calibration & `qa_report/solver_report.json`
  - **Worker V2-B** (`8731f05`): Strict 1:1 Linear Canal-Following Drag Engine (`getDragTrackingTelemetry()`), Water-Glide Synth, Cyan Whirlpool `÷2`/`÷3` Waterwheel Art/Audio/Haptics, Score-Threshold Padlock HUD & Shortfall Banner, Global Rule #9 v2 Sync
  - **Independent v2 Certification Auditor** (`1526c2b`): Full 4-Persona Dual-Viewport Live H5 Playwright Certification (`28/28 >= 8.5`, 6 representative PNGs only)

---

## 1. v2 Core Upgrades Summary
1. **Strict 1:1 Silky Linear Canal-Following Drag (Zero Spring Lag, Zero 46% Jump)**:
   - 64-sample arc-length-parameterized curve projection tracks Otter position, heading, paddling cadence, and glowing golden wake **1:1 linearly (`maxLagT = 0.000`, `maxJumpDeltaT = 0.101`, `commitProgressT >= 0.900`)** from dock to dock, seamlessly chaining across 4, 8, or 12 bridges in a single unbroken stroke, 1:1 drag-back undoing cleanly, gently settling in ~120ms only on mid-canal release, paired with rate-limited `water_glide` paddling audio (`gain <= 0.08`, 100% muted in background) while preserving click-to-sail & click-ahead auto-sail.
2. **Unlocked Free Eulerian Paths & All Start Docks**:
   - Zero score-based banning of legal moves or start docks: all **123** valid Eulerian start docks across the 20 Nights (including 26 below-threshold exploration docks) are selectable; Nights 1–8 are **100% bidirectional** (0 rapid locks); Night 1 allows sailing `×2` first freely so players organically discover score-order strategy.
3. **Strict Score-Threshold Unlock Gate & 20/20 Exact DFS Calibration**:
   - Completing all bridges with `score < targetScore` strictly locks `NEXT` (`status = 'lost'`, `lossReason = 'score_short'`), clearly presenting the exact shortfall (`11 / 14 · NEED +3 TO UNLOCK!`), contextual strategy tip, and `< 97 ms` `RETRY`/`UNDO`/`REWIND`.
   - 20/20 Nights verified with 0 truncations by exact DFS (`solver_report.json`): `minScore < targetScore <= maxScore` on every Night, calibrated default-dock 0-charm pass-rate staircase (`Lv 1–4: 50.0%–37.5%`, `Lv 5–12: 25.0%–16.67%`, `Lv 13–20: 25.0%–8.33%`), 2,448 legacy saves verified compatible.
4. **Full 4 Arithmetic Operations (`+`, `-`, `×`, `÷`) & Global Rule #9 Sync**:
   - Added animated **Cyan Whirlpool Waterwheel Division Bridges (`÷2` Night 6+, `÷3` Night 12+)** with exact `Math.floor` live junction previews, `whirlpool_div` bubbly downward synth (`620 Hz`), `[14, 18, 12]` haptic pulse, and full 6-charm compatibility (`Echo Bell` double-divides cleanly).
   - Updated Night 1 step-by-step interactive onboarding, Night 2/3/6/9 debut micro-tips, and persistent top-bar `?` 4-card pure-vector Visual Rules Modal (`SILKY 1:1 DRAG`, `SCORE TO UNLOCK`, `4 MATH BRIDGES`, `DOCKS, CHARMS & CROWNS`) with zero-drift pause/resume & `REPLAY TUTORIAL`.

---

## 2. Build, Preflight & Certified v2 QA Metrics
- **Bundle Footprint (`dist/`)**: **143,731 bytes (~140.4 KB, 2 files, 0 CDN)** — `dist/index.html` (`1,485 B`) + `dist/assets/index-*.js` (`142,246 B`).
- **Preflight (`python3 ../../qa/check_bundle.py .`)**: **PASSED (0 errors, 0 warnings)**.
- **Exact DFS Solver (`node scripts/solve_levels.mjs`)**: **20 / 20 PASS** (`370` default-dock / `1,720` all-dock complete Eulerian paths, `10,000` Monte Carlo walks, `230` guided recoveries, `0` truncations).
- **Independent v2 Certification (`v2_round1_audit.md`)**:
  - **28 / 28 cells >= 8.5**, Mean **`8.754 / 10`**, **`0 P0 / 0 P1 / 3 P2`**.
  - **1:1 Drag**: `maxLagT = 0`, `maxJumpDeltaT = 0.1009`, `commitProgressT >= 0.8999`, **40/40** single-stroke 1-touch full clears (`356` bridges).
  - **Browser & Audio/Haptics**: **0** HTTP/404/console/page errors; `842,752` AudioWorklet PCM samples **0** clipping (`peakGain = 0.184`); `2,827` native `navigator.vibrate` calls **0** `< 50 ms` intervals on both clocks; isolated SwiftShader N15–20 (`1,499` intervals) **0** frames `> 50.0 ms` (`p50 = 16.7 ms`, `p95 = 33.4 / 16.8 ms`).
  - **Representative Screenshots (6 PNGs)**: `qa_report/v2_drag_1to1.png`, `qa_report/v2_threshold_lock.png`, `qa_report/v2_whirlpool_n6.png`, `qa_report/v2_rules_desktop.png`, `qa_report/v2_rules_mobile.png`, `qa_report/v2_mobile_finale.png`.
