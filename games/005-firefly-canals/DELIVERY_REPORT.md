# Delivery Report (v3.0 · Global Iron Rule #11): `005-firefly-canals` — Firefly Canals（萤河灯市：四则一笔画 · 40 夜黄金心流 + 单指闪烁聚光灯与叠层打击感正式版）

- **Branch**: `game/005-firefly-canals`
- **Playtest Certification**: **`PLAYTEST_CERTIFIED` (v3.0 Rule #11 Round 2)** — **28 / 28 cells >= 8.5 / 10**, Mean **`8.82 / 10`**, Min **`8.5`**, **`0 P0 / 0 P1 / 0 P2`** (Zero open defects!)
- **Official Certification Archives**: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/v3_rule11_r2_audit.md](qa_report/v3_rule11_r2_audit.md) · [qa_report/v3_rule11_r2_summary.json](qa_report/v3_rule11_r2_summary.json) · [qa_report/v3_rule11_audit.md](qa_report/v3_rule11_audit.md) · [qa_report/solver_report.json](qa_report/solver_report.json)
- **Portal Cover Art & Metadata**: [cover.jpg](cover.jpg) (`1280×720` JPEG, `148,812 B`, root-only / excluded from `dist/`) · [GAME_META.json](GAME_META.json) (`cn_title`, `genre`, `tagline`, `cover`, `levels: 40`, `rule11_compliant: true`)
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **v3.0 Rule #11 Engineering & Independent Audit Team** (all `--surface chat`, `gpt-6.3-astra`, `ultra`):
  - **Worker V3-A/B/C** (`2394fa4`, `519fb50`, `a5cbf19`): 40-Night 4-Chapter Golden Sawtooth Flow Curve, 4-Tier + 80,000-Trial Charmed Dual-Strategy Solver, 4-Chapter Level Select, `shared/save-sdk` (`dist/` & `dist-crazygames/`), Cold-Start Mobile Audio/Haptics
  - **Worker V3-D** (`231e083`): Global Iron Rule #11 Core Implementation — 0-Action-Button 1-Finger Telemetry, High-Frequency `3.35 Hz` Flashing Spotlight & Animated Hand Onboarding (Lv 1 Steps 1–3 + Debut Nights N2/3/6/9/11/12), 16-Voice Anti-Clip `DynamicsCompressorNode` Layered Audio Pool, Bridge Hit-Flash & Jelly Bounce, Dense Firefly/Water/Star Particles (`<= 240`), Shockwave Rings, HUD Lantern Pop & Drag-Safe Micro Screen-Shake
  - **Independent Auditor Rule #11 R1** (`8505aca`): Caught stale workspace bundles (`FC11-01`), HQ SwiftShader post-spotlight 10×–15× slowdown (`FC11-02`), portrait glove cuff gap (`FC11-03`), and ambiguous dead-end title (`FC11-04`)
  - **Worker V3-E** (`01f465c`): Eliminated offscreen `destination-out` mask & `evenodd` clip in favor of direct GPU-native radial dimmer + foreground focus re-render (`24/24` HQ SwiftShader N35–40 `p95 <= 33.4 ms`, `3.35 Hz` live replay), intact glove steering, `STUCK! NO WAY OUT HERE`, and fresh workspace `dist/` & `dist-crazygames/` builds
  - **Independent Auditor Rule #11 R2** (`61cab16`): Full 4-Persona Dual-Build Dual-Viewport Final Certification — **`PLAYTEST_CERTIFIED` (`28/28 >= 8.5`, `8.82/10`, `0 P0 / 0 P1 / 0 P2`)**

---

## 1. Global Iron Rule #11 Three-Pillar Summary
1. **Ultra-Simple 1-Finger Core Loop (`coreActionButtons = 0`, `oneFingerCompleteLoop = true`)**:
   - **160 / 160** single-stroke 1-finger full clears (`1,604` bridges, `480` stars, `14,650` tracking samples) across both builds & viewports (`maxLagT = 0`, `maxJumpDeltaT = 0.1548 <= 0.22`, `minCommitT = 0.8608 >= 0.85`), smooth 4-bridge continuous drag-back undo, and optional click-to-sail.
2. **Rich Flashing Spotlight & Animated Hand Onboarding (Lv 1 + Debut Nights N2/3/6/9/11/12)**:
   - Direct GPU-native radial dark spotlight (`dimAlpha = 0.56` on Lv 1 Steps 1–3, `0.50` on debuts including `N6 ÷2` Whirlpool), **3.35 Hz** dual gold/cyan flashing pulse rings (`3.34997–3.35004 Hz` verified live on HQ SwiftShader!), bridge scale breathing (`1.00–1.09`), streaming dashed firefly trail, intact exaggerated gloved hand with 0 bridge-sign/formula occlusion, instant persistent `SKIP`, and `?` 4-card visual rules book with zero-drift pause & `REPLAY TUTORIAL`.
3. **16-Voice Anti-Clip Polyphonic Audio & Multi-Layer Impact Juice**:
   - Master `DynamicsCompressorNode` + **16 concurrent voices** strictly ascending `freqHz` across 2-second N6/N40 bursts (`8/8` bursts PASS, `24.5M+` AudioWorklet samples, peak **`0.711502` / `0.779005 < 0.92`**, **0 clipping / 0 non-finite**).
   - Visible bridge hit-flash (`1.0`), jelly elastic bounce (`0.88–1.379×`), dense firefly/water/star particles (bounded `<= 240`), expanding shockwave rings (`7–9` active in climax), HUD lantern pop (`1.167×`), drag-safe micro screen-shake (`252` simultaneous drag+shake frames with `maxLagT = 0`), **2,285 / 2,285 (100%)** native `navigator.vibrate` match (min gap `55.1 ms`, `0` `< 50 ms`, distinct `threshold_unlock` `[16,18,28]` & `win_crown` `[25,40,55,40,75]`), and cold-start mobile first-touch unlock (`0` N2 audio leak).

---

## 2. Zero-Regression Gates (40 Nights · Dual-Platform Save SDK · HQ SwiftShader)
- **Offline Bundle (`dist/`)**: **186,768 bytes** (`index-Dx-BVhCX.js`, SHA-256 `8625767e...`) — `check_bundle.py .` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs --dir dist` **PASS 6/6**.
- **CrazyGames Bundle (`dist-crazygames/`)**: **186,845 bytes** (`index-Dx-BVhCX.js`, SHA-256 `8625767e...`) — `check_bundle.py . --platform crazygames` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs --dir dist-crazygames` **PASS 6/6**.
- **Save Isolation & Bridge**: `12 / 12` empty-cloud / Account A→B switches with `0` idle cloud writes & `0` hot-backup overwrites; `8 / 8` 9-method `window.__GAME_DEBUG__.save` verification (incl. blocked `localStorage`).
- **40-Night Dual-Strategy & Charmed Solver (`solver_report.json`)**: **40 / 40 Exact DFS PASS** (`0` truncations, 30/60/120 Hz identical, `0` unrecoverable dead ends); 0-charm 4-tier PASS (`76%/100%`, `36.5%/93.1%`, `21.94%/87.1%`, `12.8%/80.66%`); 80,000-trial campaign & first-card charmed gates **0 / 34** non-tutorial non-BONUS nights `> 75%`, `N38 → N39 HARD` strict difficulty peak preserved.
- **HQ 5-Flag SwiftShader Performance**: N1 spotlight → `SKIP` (no reload) → N35–40 **`24 / 24` PASS (`p95 <= 33.4 ms`)**; same-page `N40 → REPLAY N1 → SKIP → N40` **`12 / 12` PASS (`p95 <= 33.4 ms`)**; follow-up stability **`32 / 32` PASS (`max 50.1 ms`)**; **0** HTTP 404 / console / page errors across 230 responses.
- **Representative Archived Visual Evidence (Strictly 6 v3 PNGs)**: `v3_rule11_spotlight_lv1.png`, `v3_rule11_spotlight_lv6.png`, `v3_rule11_impact_burst.png`, `v3_desktop_select.png`, `v3_desktop_finale_lv40.png`, `v3_mobile_rules.png`.
