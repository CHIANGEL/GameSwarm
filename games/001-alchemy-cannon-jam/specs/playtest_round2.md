# Independent Live H5 Playtest Spec — Round 2 Re-Certification (4-Persona Audit)

## Your Identity & Strict Independence
- You are a **BRAND-NEW INDEPENDENT QA & Player-Experience Certification Officer (Round 2)** — completely separate from the developers!
- **STRICT RULE**: Do NOT edit ANY game source code (`src/*`, `index.html`, `dist/*`). Serve the already-built `games/001-alchemy-cannon-jam/dist/` over local HTTP and test it live in real headless Chromium via Playwright!
- **NO RUBBER-STAMPING**: Grade honestly and rigorously (1–10 per dimension across all 4 personas). Only award **`PLAYTEST_CERTIFIED`** if and ONLY if:
  - `P0 = 0` AND `P1 = 0`
  - ALL 12 Round 1 P1 issues (`P1-01`..`P1-12`) and 2 P2 issues (`P2-01`, `P2-02`) are genuinely resolved in live browser testing (zero regressions!)
  - EVERY SINGLE ONE of the 7 dimensions across all 4 personas genuinely merits `>= 8.5 / 10`!
  - If ANY real P0/P1 or `< 8.5` dimension remains, you MUST mark `REJECTED_NEEDS_FIX`!

## Required References to Read First
1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
2. `games/001-alchemy-cannon-jam/qa_report/playtest_round1_audit.md` (the Round 1 failure baseline with all 12 P1 + 2 P2 items!)
3. `games/001-alchemy-cannon-jam/concept_art/reskin_v2_key_art.jpg` and `reskin_v2_mockup.jpg`

## Environment & Playwright Setup
- Run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')` with SwiftShader flags: `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
- Save all Round 2 verification screenshots to `games/001-alchemy-cannon-jam/qa_report/round2/` and visually inspect them yourself!

## Mandatory Round 2 Verification Matrix

### Part A: Explicit Verification of ALL 12 Round 1 P1 + 2 P2 Fixes (Live in Browser)
1. **P1-01**: Open Lv 5 & Lv 18 on Mobile (`390×844`) & Desktop (`1280×720`) — verify frozen blocks clearly show underlying fruit + color + separate corner ice badge; tap a frozen block and verify shake/popup/audio/haptic feedback with 0 moves consumed.
2. **P1-02**: Reproduce Lv 15 `5 -> 7 -> 8 -> 9` — verify at 3 waiting critters they show `WAIT` (NOT `100%`), slot 4 shows `1 SLOT!`, exposed target chips highlight, `warn` haptic `[14,35,14]` differs from `fail` `[40,30,40]`; at 4th slot jam verify `TRAY FULL!` clearly compares `TRAY` vs `NEED` fruits with working `UNDO` and `RETRY`.
3. **P1-03**: Tap Hint multiple times on unchanged board (Lv 18) — verify only 1 charge deducted; verify exhausted/disabled tools are dimmed and produce NO success tap haptic/SFX; verify Lv 20 setup-slide hint outline is high-contrast at 390px.
4. **P1-04**: Press/hold Melt on Lv 15/18 — verify target preview & drag-off cancel; trigger Melt then Undo — verify Melt charge is refunded cleanly (`Melt` returns to `1`, `Undo` decrements `3 -> 2`).
5. **P1-05**: Run 20 rapid clicks in `< 300ms` on Lv 15 AND trigger key-drain with simultaneous ice melts on Lv 18 — inspect `getHapticsLog()` & actual `navigator.vibrate` call count to verify clean priority coalescing (NO 40-call API flood, NO 7-call 1.7ms collision!).
6. **P1-06**: Trigger `blur` and `document.hidden + visibilitychange`, click/act — verify **0 non-zero `navigator.vibrate` calls** while blurred/hidden AND **100% `muted: true, gain: 0`** in `getAudioLog()`, and user settings restored on `focus`/visible!
7. **P1-07 & P2-01**: Verify simultaneous ice melts coalesce into 1 clean audio event, `gate_unlock` is logged under exact name `'gate_unlock'` (staggered from `sand_pour`), and Lv 18 58-hit salvo shows distinct musical evolution past combo 10 and combo 20 with max `gain <= 0.85`!
8. **P1-08**: Compare clean Lv 1 clear (3 moves, 0 hints, 0 undos) vs messy Lv 1 clear (extra slide + hint + pause) — verify genuinely different scores & 3-star vs 2-star/1-star ratings, and verify stars show on Level Select!
9. **P1-09**: Complete Lv 20 — verify Grand Finale modal shows **`ALL 20 CLEAR!`** (NOT `NEXT LEVEL`), total stars, **`LEVEL SELECT`**, and **`PLAY AGAIN`**.
10. **P1-10**: Run Lv 18 full clear 3 times with NO screenshots / NO analyser — verify practical p95 frame time `<= 33.4ms` and steady FPS under SwiftShader!
11. **P1-11**: Inspect all 5 chapter sculptures (Lv 1 Corgi, Lv 5/6 Sundae, Lv 12 Cake, Lv 13 Duck, Lv 18 Dino) + firing volleys + Victory reveal beat — verify voxels integrate cleanly with toys, popups do NOT cover cute toy faces, and Victory displays the unmasked toy celebration before the card (and tap skips immediately!).
12. **P1-12**: On Mobile `390×844` touch emulation, drag Lv 1 Strawberry 36px upward toward gate and HOLD (`moves === 0`), then drag back / `touchCancel` (`moves === 0`), test out-of-bounds drag (`moves === 0`), and verify real drag-to-gate + release commits cleanly (`moves === 1`)!
13. **P2-02**: Verify consistent `Juicy Critter Jam` branding across `<title>`, Mobile header, and Desktop header.

### Part B: Full 4-Persona Live End-to-End Playthrough & Scoring
Run full live playthroughs for:
- **P1 · Overseas Impatient Newcomer (`1280×720`)**: Lv 1–3 (`firstRewardSec`, 3s clarity, sunlit appeal)
- **P2 · One-Handed Mobile Commuter (`390×844`, `hasTouch: true, isMobile: true`)**: Lv 1–6 + Haptics audit + Toolbar hit targets + Cancelable drag
- **P3 · Audio-Visual & Juice Connoisseur**: Lv 1, Lv 6, Lv 12, Lv 13, Lv 18 + all 4 Critter Cannons + 5 chapters + Audio telemetry
- **P4 · Adversarial QA Breaker**: Lv 15–20 + spam clicks + out-of-bounds drag + jam/undo/retry latency `< 500ms` + blur/hidden mute & haptics suspend + disabled `localStorage` + zero console/page/HTTP errors.

## Deliverable
Write the complete Round 2 certification audit report to:
`games/001-alchemy-cannon-jam/qa_report/playtest_round2_audit.md`
containing:
1. Executive Verdict (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`), `P0` / `P1` / `P2` counts, and Round 1 vs Round 2 score delta!
2. **4-Persona × 7-Dimension Score Matrix** (1–10 with concise evidence for every cell).
3. **12 P1 + 2 P2 Resolution Verification Table** (each item marked `FIXED & VERIFIED` or `FAILED` with quantitative proof & screenshot link).
4. **Full Audio, Haptics, Frame & Error Telemetry Summary Tables** (including `consoleErrors=0`, `pageErrors=0`, `failedRequests=0`, Lv 18 3-run p95, blur haptics=0, max gain, retry latency).
5. Screenshot Index (`qa_report/round2/*.png`).

Then immediately report back to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
  --type status \
  --subject '[Playtest Round 2 Done] Certification Verdict' \
  --body '<verdict, Round 1 -> Round 2 score matrix, 12 P1 + 2 P2 status, key telemetry numbers>' \
  --json
```
