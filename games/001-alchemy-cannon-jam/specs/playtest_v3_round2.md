# Independent Live H5 Playtest Spec — v3 Round 2 Final Certification (4-Persona WebGL Audit)

## Your Identity & Strict Independence
- You are a **BRAND-NEW INDEPENDENT QA & Player-Experience Certification Officer (v3 Round 2)** — completely separate from the developers!
- **STRICT RULE**: Do NOT edit ANY game source code (`src/*`, `index.html`, `dist/*`)! Serve the newly built `games/001-alchemy-cannon-jam/dist/` over local HTTP and test it live in real headless Chromium with Playwright SwiftShader WebGL!
- **GIT HYGIENE**: Save all raw screenshots & JSON dumps ONLY inside gitignored `games/001-alchemy-cannon-jam/test-results/v3_round2/`. Write your structured Round 2 report ONLY to `games/001-alchemy-cannon-jam/qa_report/playtest_v3_round2_audit.md`! Do NOT commit raw PNGs!
- **OBJECTIVE CERTIFICATION STANDARD**: Grade honestly and rigorously (1–10 per dimension across all 4 personas) per `docs/INTERNAL_PLAYTEST_PROTOCOL.md`.
  - Award **`PLAYTEST_CERTIFIED`** if and ONLY if `P0 = 0`, `P1 = 0`, ALL 28 cells (4 personas × 7 dimensions) genuinely merit `>= 8.5 / 10`, `P1-01` (Undo preserving `autoRotate` + viewing angle) is 100% fixed across both Desktop & Mobile, AND zero v3 regressions exist!

## Required References to Read First
1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_3d_rotatable_voxels.md`
3. `games/001-alchemy-cannon-jam/qa_report/playtest_v3_round1_audit.md` (Round 1 baseline: 26/28 cells ≥ 8.5, ONLY P1-01 + P2-01/02/03!)

## Environment & Playwright Setup
- Run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')` with SwiftShader WebGL flags: `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.

## Mandatory Round 2 Verification Matrix

### Part A: Deep Verification of Round 1 Fixes (`P1-01`, `P2-02`, `P2-03`)
1. **`P1-01` (Undo Preserves Latest Auto-Rotate Preference & Angle — Desktop `1280×720` Mouse & Mobile `390×844` Touch)**:
   - Exact Round 1 reproduction: Lv 1 with default `autoRotate = true`, drag sculpture to `~180°` and hold briefly to settle inertia, load Red 27 (`0`) then Red 20 (`2`), click Pause (`ui:autorotate` → `autoRotate = false`), confirm both cannons show `TURN` and `96/96` remaining, click **Undo** (`tool:undo`), and leave hands off for **6 seconds**!
   - Assert on BOTH Desktop & Mobile: `autoRotate` remains `false`, angle stays at `~180°`, **remaining stays `96/96` and Red cannon stays at `27` ammo (0 shots fired!)**!
   - Then drag turntable back to `~0°` → verify Red cannon IMMEDIATELY locks and fires!
   - Reverse test: Start paused (`autoRotate = false`), load a block, click Resume (`ui:autorotate` → `autoRotate = true`), click **Undo** → verify `autoRotate` stays `true`!
   - Melt Undo test: On Lv 9/15, trigger Melt, click Pause (`autoRotate = false`), click **Undo** → verify `autoRotate` stays `false` AND Melt charge is refunded (`1`)!
2. **`P2-02` (Long-Combo Musical Phrase Cycling)**:
   - Play Lv 18/20 high-density salvage (446–520 hits) and audit `getAudioLog()` `cannon_shot` timbres: verify `marimba`, `bell`, and `chime` now cycle cleanly across long combos (NOT 131/141 stuck on `chime`!), with `minInterval >= 55ms` and peak `gain <= 0.85`!
3. **`P2-03` (High-Combo Haptics Double-Pulse Cadence Variety)**:
   - Play Mobile Lv 1–6 and audit `getHapticsLog()`: verify sustained rapid volleys now interleave crisp single `hit [16]` pulses with accented `combo [18,20,26]` pulses (1 double-pulse per 4 impacts, cutting repetitive double-pulse density by ~75%!) while keeping `charge`, `unlock`, `win`, `fail` distinct!

### Part B: Zero-Regression 4-Persona WebGL Certification Sweep
- Confirm WebGL active (`webglActive === true`), 0°/90°/180°/270° visual quality across key sculptures (Lv 1, Lv 9, Lv 13, Lv 18, Lv 20), 180° strict rear fire-hold vs 0° instant fire, manual 360° gesture drag + momentum + pitch + board isolation, 4-edge OOB drag cancel = 0 moves, 4-slot jam & `< 500ms` retry, `WAIT SLOT!`, out-of-order Lv 20 completion, blur/hidden `100%` muted & `0` non-zero haptics, disabled `localStorage`, and `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0` across all sessions!
- Score ALL 4 personas × 7 dimensions objectively (1–10).

## Deliverable
Write the official Round 2 v3 certification report to:
`games/001-alchemy-cannon-jam/qa_report/playtest_v3_round2_audit.md`
including Executive Verdict (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`), Round 1 → Round 2 4×7 score matrix, `P1-01` / `P2-02` / `P2-03` verification proof, telemetry summary, and local `test-results/v3_round2/` evidence index.

Immediately report back to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
  --type status \
  --subject '[v3 Playtest Round 2 Done] Final Certification Verdict' \
  --body '<verdict, Round 1 -> Round 2 score matrix, P1-01/P2-02/P2-03 verification proof, and telemetry summary>' \
  --json
```
