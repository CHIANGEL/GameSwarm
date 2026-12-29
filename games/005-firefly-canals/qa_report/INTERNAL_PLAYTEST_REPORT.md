# Internal 4-Persona Playtest Certification Report (v3): `005-firefly-canals` — Firefly Canals（萤河灯市：四则一笔画 · 40 夜黄金心流正式版）

- **Certification Verdict**: **`PLAYTEST_CERTIFIED` (v3 Round 2)**
- **Certified Source Commits**: `2394fa4` (Worker V3-A 40-Night Core & Dual-Strategy Solver) + `519fb50` (Worker V3-B 4-Chapter UI & Save SDK) + `a5cbf194ecf3d1ef951f85a0b5cbe690a7efc24e` (Worker V3-C Surgical Fix of all 5 v3-R1 defects `V3-01`..`V3-05`)
- **Independent v3 Audit Commits**: `468cb7d` (v3 Round 1 `NEEDS_REWORK`: 18/28, `8.34/10`, 3 P1 + 2 P2) → **`7ba22243256f885bb4dad73eb038722aff576d1f`** (v3 Round 2 **`PLAYTEST_CERTIFIED`**: [v3_round2_audit.md](v3_round2_audit.md) · [v3_round2_summary.json](v3_round2_summary.json))
- **Exact DFS & Dual-Strategy Proof**: [solver_report.json](solver_report.json) (40/40 PASS, 0 truncations, 30/60/120 Hz PASS, 0 unrecoverable dead ends, 0-charm 4-tier PASS + 80,000-trial campaign & first-card charm gates PASS)
- **Dual-Platform Production Bundles**:
  - `dist/` (offline): **175,201 bytes** (`check_bundle.py .` **0 errors, 0 warnings** · `test_persistence.mjs` **6/6 PASS**)
  - `dist-crazygames/` (CrazyGames): **175,278 bytes** (`check_bundle.py . --platform crazygames` **0 errors, 0 warnings** · `test_persistence.mjs` **6/6 PASS**)
- **Final v3 Certified Score**: **28 / 28 cells >= 8.5 / 10** · **Overall Mean `8.7964 / 10`** · **Minimum Cell `8.5`** · **`P0 = 0, P1 = 0, P2 = 1`**

---

## 1. v3 Round 2 Independent 4-Persona × 7-Dimension Scorecard

| Persona | Visual Fit | 3s Clarity | Controls | Juice & Perf | Audio | Haptics | Flow & Replay | Mean | Pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **P1 · Dual-Viewport Newcomer** | 9.1 | 9.0 | 9.2 | 8.9 | 8.8 | 8.7 | 8.9 | **8.94** | **7/7** |
| **P2 · Mobile One-Hand Commuter** (`390×844`) | 8.8 | 8.7 | 9.0 | 8.8 | 8.7 | 8.8 | 8.7 | **8.79** | **7/7** |
| **P3 · Puzzle & Audiovisual Connoisseur** | 8.9 | 8.6 | 9.0 | 8.8 | 8.6 | 8.7 | 8.6 | **8.74** | **7/7** |
| **P4 · Adversarial QA Breaker** | 8.7 | 8.6 | 9.0 | 8.5 | 8.8 | 8.8 | 8.6 | **8.71** | **7/7** |
| **Overall Mean** | **8.88** | **8.73** | **9.05** | **8.75** | **8.73** | **8.75** | **8.70** | **8.7964** | **28/28** |

---

## 2. v3 Round 1 → Round 2 Defect Closure Matrix (5 / 5 CLOSED)

| ID | Orig. Sev. | Issue Caught in v3-R1 | v3-R2 Verification Result |
| --- | :---: | --- | --- |
| **V3-01** | P1 | Empty CrazyGames cloud slot / Account B re-imported legacy v2 save & overwrote local N7/N1 | **CLOSED (PASS)**: First migration `112/112` preserved; `12/12` empty-cloud / reset / A→B switches caused **0** idle cloud writes and **0** hot-backup overwrites; fallback cleanly restored N7, N1, and N8. |
| **V3-02** | P1 | Mobile cold-start first touch drag stayed silent (AudioContext suspended) and leaked win audio to Night 2 | **CLOSED (PASS)**: Cold mobile single-stroke N1 win, single-bridge drag, Skip tap, and bridge tap all unlocked on release with non-zero PCM on Night 1; `NEXT` played ONLY click; native `navigator.vibrate` matched **`469 / 469` (100%)** with **0** `< 50 ms` gaps and **0** PCM clipping. |
| **V3-03** | P1 | Equipped campaign / first-card charms pushed N7 (100%), N10 (89.8%), and N39 HARD (81.0% > N38 18.4%) too easy | **CLOSED (PASS)**: Rebalanced charms to skill-rewarding routing bonuses + added charmed solver gates; `0 / 34` non-tutorial non-BONUS nights > 75% across both builds; `N38 → N39 HARD` restored (`10.0% → 7.8%` 0-charm, `16.4% → 12.4%` campaign, `16.8% → 12.4%` first-card). |
| **V3-04** | P2 | `window.__GAME_DEBUG__.save` lacked `getState`, `getLastSavedAt`, `isDirty` | **CLOSED (PASS)**: All 9 save debug methods verified across 10 storage scenarios including manual `flush`, debounce, `reset`, and blocked `localStorage`. |
| **V3-05** | P2 | N40 dead-end recommended early `÷`; N3 tutorial & failure card gave opposite subtraction advice | **CLOSED (PASS)**: Dead-end loss strictly displays fork-undo guidance; N3 tutorial, N3 failure card, and `?` Rules Card 3 (`TAKE ÷ EARLY · SAVE - AFTER ×`) are 100% consistent; `N3 E` & `N21 F` retain low-dock diagnosis. |

---

## 3. Five-Pillar Quantitative Certification Summary

| Pillar | Verdict | Verified Evidence (`v3_round2_summary.json`) |
| --- | :---: | --- |
| **A. 40-Night Golden Flow & Dual-Strategy Solver** | **PASS** | 40/40 Exact DFS (0 truncations, 30/60/120 Hz PASS, 0 unrecoverable dead ends). 0-charm 4-tier: `Lv 1–2` `76.0% / 100%`, `Lv 3–10` `36.5% / 93.1%`, `Lv 11–30` `21.94% / 87.1%`, `Lv 31–40` `12.8% / 80.66%`. Both campaign & first-card builds `0/34` > 75%. 4 full 40-Night live campaigns cleared + Replay preserved all stars & crowns; `64/64` losses locked `NEXT` with max retry `207.9 ms` (`< 300 ms`). |
| **B. 4-Chapter Level Select & Atmosphere** | **PASS** | `160/160` level jumps across 4 chapters (`MEADOW`, `RAPIDS`, `STARLIGHT`, `FESTIVAL`), `16/16` locked nights blocked, `elapsedSec` frozen while open, clean drag/auto-sail cancellation, zero text clipping across inspected desktop & `390×844` mobile frames. |
| **C. Shared Cross-Platform Save SDK** | **PASS** | Both `check_bundle.py .` and `--platform crazygames` **0 errors / 0 warnings**; both `test_persistence.mjs --dir dist` and `--dir dist-crazygames` **6/6 PASS**; `146/146` independent save/migration checks PASS; `12/12` empty-cloud/account switches `0` idle writes. |
| **D. 1:1 Silky Drag, 4-Op Bridges & Free Docks** | **PASS** | Worst-case 1:1 drag telemetry across desktop & mobile: `maxLagT = 0`, `maxJumpDeltaT = 0.078762` (`<= 0.22`), `minCommitT = 0.872408` (`>= 0.85`). Full `+ - × ÷` floor division previews & free Euler dock selection verified. |
| **E. Rule #9, Cold-Start Audio/Haptics & Runtime** | **PASS** | Lv 1 onboarding + `?` 4-card modal + Replay Tutorial + storage denial PASS. `469/469` native `navigator.vibrate` match, `0` `< 50 ms` gaps, `0` PCM clipping. **438** full browser documents tested with **0 HTTP 404, 0 console errors, 0 page errors**; SwiftShader `N35–N40` `p95 <= 33.4 ms`. |

---

## 4. Historical Evolution (v1 → v2 → v3)
- **v1 (Rounds 1–15)**: 20 Nights, haptics/telemetry, Balatro charms, Global Rule #9 → `PLAYTEST_CERTIFIED` (`28/28`, `8.81/10`).
- **v2 (Round 1)**: 1:1 linear drag, 123 free Euler docks, strict threshold gate, full `+ - × ÷` → `PLAYTEST_CERTIFIED` (`28/28`, `8.754/10`).
- **v3 (Rounds 1–2)**: 40 Nights / 4 Chapters Golden Flow Curve, Dual-Strategy & Charmed Solver, `shared/save-sdk` (offline + CrazyGames), Cold-Start Mobile Audio/Haptics, 16:9 Portal Cover → **`PLAYTEST_CERTIFIED` (`28/28`, `8.7964/10`, `0 P0 / 0 P1`)**.

---

## 5. Representative Archived v3 Visual Evidence (Strictly 6 PNGs)
- [v3_desktop_select.png](v3_desktop_select.png) — Desktop `1280×720` 4-Chapter 40-Night Level Select Modal
- [v3_mobile_select.png](v3_mobile_select.png) — Mobile `390×844` 4-Chapter 40-Night Level Select Modal
- [v3_desktop_hard_lv4.png](v3_desktop_hard_lv4.png) — Desktop Night 4 `HARD` gameplay & live junction previews
- [v3_mobile_boss_lv40.png](v3_mobile_boss_lv40.png) — Mobile Night 40 `BOSS` Chapter 4 Festival gameplay
- [v3_desktop_finale_lv40.png](v3_desktop_finale_lv40.png) — Desktop `ALL 40 NIGHTS!` victory finale & `OTHER DOCK` mastery
- [v3_mobile_rules.png](v3_mobile_rules.png) — Mobile `?` 4-card Visual Rules Modal (updated v3-R2 `TAKE ÷ EARLY · SAVE - AFTER ×`)
