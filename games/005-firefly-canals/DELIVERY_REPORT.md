# Delivery Report (v3.1 · Global Iron Rule #12 Dual-Certified): `005-firefly-canals` — Firefly Canals（萤河灯市：四则一笔画）

- **Branch**: `game/005-firefly-canals`
- **Dual-Certificate Status (Global Iron Rule #12)**:
  1. **`OPEN_BETA_CERTIFIED` (Open Beta & Viral Marketing R2)**: **6 / 6 dims >= 8.5**, Mean **`8.78 / 10`**, **`0 P0 / 0 P1 / 0 P2`**, real-time `timeToFirstDopamineHitMs` Desktop **`4,271 ms`** / Mobile **`4,380 ms`** (`<= 10,000 ms`) — Commit `3ca4bead`
  2. **`PLAYTEST_CERTIFIED` (Internal 4-Persona Zero-Regression Re-Cert)**: **28 / 28 cells >= 8.5**, Mean **`8.83 / 10`**, Min `8.5`, **`0 P0 / 0 P1 / 1 P2`** — Commit `fa5b22b7`
- **Certified Source Commit**: `4eedd9692cffedc8f6f703ff9005678344d7d7cb` (Worker V3-F: `OB-01`, `OB-02`, `OB-03` + Frame-0 `#141B38`)
- **Official Certification Archives**:
  - Open Beta & Viral Marketing: [qa_report/OPEN_BETA_REPORT.md](qa_report/OPEN_BETA_REPORT.md) · [qa_report/open_beta_audit.json](qa_report/open_beta_audit.json) · [qa_report/open_beta_10s_desktop.jpg](qa_report/open_beta_10s_desktop.jpg) · [qa_report/open_beta_10s_mobile.jpg](qa_report/open_beta_10s_mobile.jpg)
  - Internal Playtest & Solver: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/v3_rule12_playtest_audit.md](qa_report/v3_rule12_playtest_audit.md) · [qa_report/v3_rule12_playtest_summary.json](qa_report/v3_rule12_playtest_summary.json) · [qa_report/solver_report.json](qa_report/solver_report.json)
- **Portal Cover Art & Metadata**: [cover.jpg](cover.jpg) (`1280×720` JPEG, `148,812 B`, root-only / excluded from `dist/`) · [GAME_META.json](GAME_META.json)

---

## 1. Open Beta & Overseas Viral Marketing Upgrades Landed (`4eedd969`, R1 → R2)
Open Beta Round 1 (`6806e9f7`, `REJECTED_NEEDS_POLISH`, `3/6 >= 8.5`) exposed 3 high-leverage first-10s & viral-UA gaps; ALL 3 were genuinely shipped and closed in Round 2 (`3ca4bead`, **`OPEN_BETA_CERTIFIED` `6/6 >= 8.5`, `8.78/10`, `0/0/0`**):
1. **Zero White Flash + `OB-01` (P1) — 0–3s "×2 FIRST OR LAST?" Choice Hook (`first3sHook 7.4 → 8.6`, `viralUaClipability 7.1 → 8.7`)**:
   - Inline `#141B38` midnight-blue first paint (`2,501,520 / 2,501,520` pixels zero white flash at `t=00s`).
   - First `0.85s` of Night 1 spotlights BOTH `+3` and `×2` brightly under `×2 FIRST OR LAST?` (playable immediately either way), smoothly transitioning at `>= 0.85s` into the full `3.35 Hz` flashing spotlight & gloved hand.
   - Night 1 win card reveals the viral punchline `×2 FIRST: 11 (LOCK) · ×2 LAST: 18!`, while loss states paint canals in unmistakable coral-violet warning glow vs golden victory canals.
2. **`OB-02` (P1) — Cover-Faithful Golden Lantern & In-Place `9 × 2 → 18!` Surge (`ctrPromiseDelivery 7.6 → 8.6`, `tenSecondDopamineHit 8.6 → 9.1`)**:
   - Boosted Hero Otter (`1.12×`) with warm golden lantern glow illuminating adjacent bridges; `×2`/`×3` bridges transform into blazing golden lantern arches on approach/crossing.
   - Full equation (`9 × 2 → 18!`, `18 × 2 → 36!`) pops directly above the boat (`991/991` frames zero face/sign/HUD/thumb collision) paired with a `0.52s` luminous golden surge wave sweeping all crossed canals.
3. **`OB-03` (P2) — Screenshot-Worthy Comeback & Target-Multiplier Flex Cards (`oneMoreTryPull 8.8 → 9.0`)**:
   - Real retry comebacks display `COMEBACK! 28 → 43 (+15)`; high-score clears highlight `2.28× TARGET!` (crowned `>= 2.0×`), clearly separated from the secondary `NEXT CHALLENGE · OTHER DOCK: 720!` button (`>= 72.83 px` Otter clearance, `260 ms` win guard intact).

---

## 2. Full Zero-Regression Internal Verification (`fa5b22b7`)
- **Workspace Dual Builds**:
  - `dist/` (offline): **`192,084 B`** (`index-CT1n9Thp.js`) — `check_bundle.py .` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs` **6/6 PASS**.
  - `dist-crazygames/` (CrazyGames): **`192,161 B`** (`index-CT1n9Thp.js`) — `check_bundle.py . --platform crazygames` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs` **6/6 PASS**.
- **40-Night Dual-Strategy & Charmed Solver**: **40/40 Exact DFS PASS**, `0` truncations, `0` unrecoverable dead ends, 30/60/120 Hz identical, 0-charm 4-tier PASS + 80,000 charmed trials (`0/34 > 75%`, `N38 → N39 HARD`).
- **HQ 5-Flag SwiftShader Performance**: Serial N35–40 **`24/24` PASS**, same-page 3-segment replay **`12/12` PASS (`p95 <= 33.4 ms`)**, live pulse **`3.3448–3.3496 Hz`**.
- **1-Finger, 16-Voice Audio & Haptics**: `160/160` single-stroke wins, `56` drag-back undos (`maxLagT = 0`, `maxJumpDeltaT = 0.1247`, `minCommitT = 0.8605`); 16-voice `DynamicsCompressorNode` PCM peak **`0.7017 < 0.92`** (`0` clipping), cold-start N2 `0` leak, native `navigator.vibrate` **`2,362/2,362` (100%)** (`0` `< 50 ms`), empty-cloud `12/12` `0` idle writes, `0` runtime errors.
- **Git & Disk Hygiene**: Zero `.webm`/`.mp4` committed, `/tmp` completely clean, strictly `6` `qa_report/v3*.png` + `2` `open_beta_10s_*.jpg` contact sheets.
