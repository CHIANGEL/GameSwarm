# Delivery Report (v3): `005-firefly-canals` — Firefly Canals（萤河灯市：四则一笔画 · 40 夜黄金心流正式版）

- **Branch**: `game/005-firefly-canals`
- **Playtest Certification**: **`PLAYTEST_CERTIFIED` (v3 Round 2)** — **28 / 28 cells >= 8.5 / 10**, Mean **`8.7964 / 10`**, Min **`8.5`**, **`0 P0 / 0 P1 / 1 P2`**, **Pillars A–E & V3-01..V3-05 100% PASS**
- **Official Certification Archives**: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/v3_round2_audit.md](qa_report/v3_round2_audit.md) · [qa_report/v3_round2_summary.json](qa_report/v3_round2_summary.json) · [qa_report/v3_round1_audit.md](qa_report/v3_round1_audit.md) · [qa_report/solver_report.json](qa_report/solver_report.json)
- **Portal Cover Art & Metadata**: [cover.jpg](cover.jpg) (`1280×720` JPEG, `148,812 B`, root-only / excluded from `dist/`) · [GAME_META.json](GAME_META.json) (`cn_title`, `genre`, `tagline`, `cover`, `levels: 40`)
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **v3 Engineering & Independent Audit Team** (all `--surface chat`, `gpt-6.3-astra`, `ultra`):
  - **Worker V3-A** (`2394fa4`): 40-Night 4-Chapter Golden Sawtooth Flow Curve (`MEADOW`, `RAPIDS`, `STARLIGHT`, `FESTIVAL`), `HARD` / `BONUS` / `BOSS` rhythm, Dual-Strategy (`weakBot` vs `smartBot`) + 30/60/120 Hz Exact DFS Solver
  - **Worker V3-B** (`519fb50`): 4-Chapter 40-Night Level Select UI, Chapter Atmospheres, `shared/save-sdk` (`SaveManager`, `vitePlugin`, `build:crazygames`, v2 legacy migration), Milestone Celebrations & Rule #9 v3 Sync
  - **Independent Auditor v3-R1** (`468cb7d`): Caught 3 real P1s (`V3-01` empty cloud re-import, `V3-02` cold mobile first-touch silent drag, `V3-03` charmed peak softening) + 2 P2s (`V3-04` save debug contract, `V3-05` dead-end/subtraction tips)
  - **Worker V3-C** (`a5cbf19`): Closed ALL 5 defects (`V3-01`..`V3-05`) cleanly — one-time legacy guard, release-gesture cold-start audio/haptics unlock with zero N2 leakage, skill-rewarding charm rebalance + 80,000-trial charmed solver gates, full 9-method `window.__GAME_DEBUG__.save`, and unified failure diagnosis
  - **Independent Auditor v3-R2** (`7ba2224`): Full 4-Persona Dual-Build Dual-Viewport Certification (`dist` + `dist-crazygames` × `1280×720` mouse + `390×844` touch) — **`PLAYTEST_CERTIFIED` (`28/28 >= 8.5`, `8.7964/10`, `0 P0 / 0 P1`)**

---

## 1. v3 Studio-Wide Upgrade Summary
1. **40 Handcrafted Planar Nights Across 4 Themed Chapters (`MEADOW`, `RAPIDS`, `STARLIGHT`, `FESTIVAL`)**:
   - **Golden Sawtooth Flow Curve**: `Lv 1–2` smooth 3-second warm-up & onboarding; `Lv 3+` immediate 3–5s arithmetic-order brain teaser (naive greedy fails short & locks `NEXT`, rethinking order wins ★★★); escalating 5-night sawtooth cycles with 🔥 `HARD` peaks (`4, 9, 14, 19, 24, 29, 34, 39`), 🎁 `BONUS` breathers (`5, 15, 25, 35`), and 👑 Chapter `BOSS`es (`10, 20, 30, 40`) + `ALL 40 NIGHTS!` finale.
   - **Interactive 4-Chapter Level Select Modal**: Accessible via `NIGHT X/40` pill on desktop & portrait phone, displaying chapter tabs, star (`★ /120`) & crown tallies, `HARD`/`BONUS`/`BOSS` badges, lock gating, pause (`elapsedSec` frozen), and clean drag/auto-sail cancellation.
2. **Quantified Dual-Strategy & Charmed Solver Verification (`qa_report/solver_report.json`)**:
   - **40 / 40 Exact DFS PASS** (`0` truncations, 30/60/120 Hz deterministic, `0` unrecoverable dead ends across 20,000 Monte Carlo walks + 11,528 dead-end recoveries).
   - **0-Charm Dual-Strategy (`40,000` trials)**: `Lv 1–2` weak `76.00%` / smart `100.00%`; `Lv 3–10` weak `36.50%` / smart `93.10%`; `Lv 11–30` weak `21.94%` / smart `87.10%`; `Lv 31–40` weak `12.80%` / smart `80.66%` — ALL 4 HQ bands PASS.
   - **Charmed Dual-Strategy (`80,000` trials across Campaign & First-Card builds)**: **`0 / 34`** non-tutorial non-BONUS nights exceed `75%` weakBot win rate; `N38 → N39 HARD` maintains strict difficulty spike under all 3 profiles (`10.0% → 7.8%` 0-charm, `16.4% → 12.4%` campaign, `16.8% → 12.4%` first-card).
3. **Shared Cross-Platform Save SDK (`shared/save-sdk`)**:
   - Integrated `SaveManager` (`gameId: '005-firefly-canals'`, `await save.init()` before first frame, one-time v2 `legacyMigrate` with empty-cloud & Account A→B isolation `12/12` / `0` idle cloud writes, 9-method `window.__GAME_DEBUG__.save`, `vitePlugin` + `build:crazygames`).
4. **Silky 1:1 Drag, Cold-Start Mobile Audio/Haptics & Global Rule #9**:
   - Preserved true 1:1 linear canal-following drag (`maxLagT = 0`, `maxJumpDeltaT = 0.0788`, `minCommitT = 0.8724`), cold-start mobile first-touch unlock on release (`0` delayed N2 leakage, `469/469` native `navigator.vibrate` match, `0` `< 50 ms` gaps, `0` PCM clipping), `< 208 ms` fast retry with distinct dead-end / low-dock / arithmetic diagnosis, and updated Rule #9 onboarding + `?` 4-card visual rules book.
5. **High-CTR 16:9 Portal Cover Art (`cover.jpg`)**:
   - Delivered `1280×720` (`148,812 B`) glossy cartoon cover showcasing the golden **FIREFLY CANALS** logo, Otter Captain, and `+5 / ×2 / ÷2` bridges for instant 0.5-second lobby recognition (kept strictly outside `dist/`).

---

## 2. Dual-Platform Build, Preflight & Persistence Gates
- **Offline Bundle (`dist/`)**: **175,201 bytes (~171.1 KB, 2 files, 0 CDN)** — `python3 ../../qa/check_bundle.py .` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs --dir dist` **PASS 6/6**.
- **CrazyGames Bundle (`dist-crazygames/`)**: **175,278 bytes (~171.2 KB, 2 files, official SDK plugin)** — `python3 ../../qa/check_bundle.py . --platform crazygames` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs --dir dist-crazygames` **PASS 6/6**.
- **Runtime Hygiene**: **438** full browser documents audited across both builds & viewports — **0 HTTP 404s, 0 console errors, 0 page errors**, SwiftShader late-chapter (`N35–N40`) `p95 <= 33.4 ms`.
- **Representative Archived Visual Evidence (Strictly 6 v3 PNGs)**: `qa_report/v3_desktop_select.png`, `qa_report/v3_mobile_select.png`, `qa_report/v3_desktop_hard_lv4.png`, `qa_report/v3_mobile_boss_lv40.png`, `qa_report/v3_desktop_finale_lv40.png`, `qa_report/v3_mobile_rules.png`.
