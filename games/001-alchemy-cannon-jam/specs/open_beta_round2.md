# Independent Simulated Open Beta & Viral Marketing Certification Spec (Round 2): Juicy Critter Jam (`001-alchemy-cannon-jam`)

> Role: **Independent Non-Developer Open Beta & Viral Marketing Certification Director** (Codex `gpt-6.3-astra`, `--surface chat`, `--effort ultra`)
> Protocol: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/SIMULATED_OPEN_BETA_PROTOCOL.md` (Global Iron Rule #12)
> Upstream Round 1 Report: `games/001-alchemy-cannon-jam/qa_report/OPEN_BETA_REPORT.md` (`REJECTED_NEEDS_POLISH`, `6.5/10`, `0/6 >= 8.5`, `P0=0`, `P1=3`: `OB-01`, `OB-02`, `OB-03`)

---

## 1. Strict Independence, Read-Only & Honest Verdict Rules

1. **STRICT READ-ONLY ON CODE, BUILDS & COVER**: Do NOT modify `src/`, `index.html`, `dist/`, `dist-crazygames/`, `cover.jpg`, `GAME_META.json`, or `scripts/`. You may ONLY update:
   - `games/001-alchemy-cannon-jam/qa_report/OPEN_BETA_REPORT.md`
   - `games/001-alchemy-cannon-jam/qa_report/open_beta_audit.json`
2. **NO RUBBER-STAMPING**: Re-evaluate ALL 6 dimensions & ALL 3 Round 1 `OpenBeta P1` defects (`OB-01`, `OB-02`, `OB-03`) from scratch using the newly recorded Round 2 real-time videos, contact sheets, victory screenshots, telemetry JSON, and updated reproducible `cover.jpg`.
   - Certify `OPEN_BETA_CERTIFIED` ONLY IF: **6/6 dimensions `>= 8.5 / 10`**, BOTH Desktop & Mobile `timeToFirstDopamineHitMs <= 10000 ms`, `OpenBeta P0 = 0`, `OpenBeta P1 = 0`, AND all 3 Round 1 `OpenBeta P1` marketing upgrades (`OB-01`, `OB-02`, `OB-03`) are genuinely `FIXED & VERIFIED` in real footage!
3. **Zero-Process-Leak & Disk Hygiene**: Clean up any temporary sub-second FFmpeg frames you extract, close any browser/server if launched, and NEVER commit `.webm`/`.mp4` or extra PNGs.

---

## 2. Mandatory Round 2 Evidence to Inspect

1. `games/001-alchemy-cannon-jam/qa_report/open_beta_10s_desktop.jpg` (`<= 400 KB`) & `/tmp/open_beta_001-alchemy-cannon-jam/first_15s_desktop.webm`
2. `games/001-alchemy-cannon-jam/qa_report/open_beta_10s_mobile.jpg` (`<= 400 KB`) & `/tmp/open_beta_001-alchemy-cannon-jam/first_15s_mobile.webm` (extended through Mobile Lv 1 Victory Card + 1-thumb `NEXT LEVEL`!)
3. `/tmp/open_beta_001-alchemy-cannon-jam/full_round_climax_sheet.jpg` & `/tmp/open_beta_001-alchemy-cannon-jam/full_round_climax.webm` (Lv 1 full collapse + Victory Card + `SAVE CARD` + `NEXT LEVEL` → Lv 2 Crowned Corgi climax + Victory Card!)
4. Victory card full-res frames:
   - `/tmp/open_beta_001-alchemy-cannon-jam/desktop_victory_lv1.png`
   - `/tmp/open_beta_001-alchemy-cannon-jam/desktop_victory_lv2.png`
   - `/tmp/open_beta_001-alchemy-cannon-jam/mobile_victory_card.png`
5. Real-time rhythm telemetry: `/tmp/open_beta_001-alchemy-cannon-jam/rhythm_telemetry.json`
6. Reproducible synced portal cover & metadata: `games/001-alchemy-cannon-jam/cover.jpg` & `games/001-alchemy-cannon-jam/GAME_META.json`

---

## 3. Mandatory Round 1 `OpenBeta P1` Closure Matrix

Verify EVERY criterion in real footage:
1. **`OB-01` (Bright Cold Start + Non-Darkening Spotlight + Seamless 2-Move Opening + Mobile Lower-Screen Turntable Swipe)**:
   - Cold-start bright Cupcake composition visible `<= 0.50s` (`fcpMs` & video `0.0–0.5s` frames).
   - Zero full-screen dark blackout in first 5s; Cupcake stays bright & sunny while Red `0` → Blue `6` spotlight guides 2 seamless moves; non-blocking rotation; Mobile lower-half 1-thumb play & lower-band turntable swipe verified; `timeToFirstInputMs <= 2500 ms` on both platforms!
2. **`OB-02` (First-5s Dual-Critter Crossfire + Synced Reproducible Cover)**:
   - Both Desktop & Mobile achieve `>= 0.30s` genuine overlapping dual-color dual-critter crossfire (Strawberry Cat + Blueberry Duck) in first 5s, visible pink-to-blue layer peel, `remainingVoxels <= 188 / 212` by second 5, max gap with no shatters between first hit and 10s `<= 1.5s`, and `timeToFirstDopamineHitMs <= 10000 ms`.
   - Side-by-side comparison of `cover.jpg` vs muted `0–5s` live opening confirms IDENTICAL hero (Berry Cream Cupcake), IDENTICAL dual critters (Strawberry Cat + Blueberry Duck), and IDENTICAL pink-to-blue dual crossfire peel!
3. **`OB-03` (Screenshot-Ready Viral Victory Card + Optional `SAVE CARD`)**:
   - Inspect `desktop_victory_lv1.png`, `desktop_victory_lv2.png`, AND `mobile_victory_card.png`: even with top HUD cropped out, card clearly displays game name, level name, intact sculpture thumbnail, real `maxCombo` (`212×` / `248×`), exact moves (`16` / `19`), same-level challenge (`CAN YOU MATCH IT IN 16 MOVES?` / `19 MOVES?`), 3 stars, confetti, 1-tap green `NEXT LEVEL`, `REPLAY`, and non-blocking `SAVE CARD`!

---

## 4. Deliverables

1. Overwrite `games/001-alchemy-cannon-jam/qa_report/OPEN_BETA_REPORT.md` with complete Round 1 → Round 2 comparison table (4 personas × 6 dimensions), `OB-01 / OB-02 / OB-03` closure evidence, second-by-second timeline, cover-vs-first-5s verification, and final verdict (`OPEN_BETA_CERTIFIED` or `REJECTED_NEEDS_POLISH`).
2. Overwrite `games/001-alchemy-cannon-jam/qa_report/open_beta_audit.json` (`round: 2`, all 6 scores, `avgScore`, desktop & mobile telemetry arrays, `openBetaDefects`, `top3MarketingUpgrades`, `verdict`).
3. Commit ONLY `qa_report/OPEN_BETA_REPORT.md` and `qa_report/open_beta_audit.json` with prefix `[qa]`, then report back to Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 --type status --subject '[Open Beta Round 2 Done] Final Open Beta Verdict' --body '...' --json`.
