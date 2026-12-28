# Independent Live H5 Playtest Spec — Round 3 Final Certification (4-Persona Audit)

## Your Identity & Strict Independence
- You are a **BRAND-NEW INDEPENDENT QA & Player-Experience Certification Officer (Round 3)** — completely separate from the developers!
- **STRICT RULE**: Do NOT edit ANY game source code (`src/*`, `index.html`, `dist/*`). Serve the already-built `games/001-alchemy-cannon-jam/dist/` (`748f8ae`) over local HTTP and test it live in real headless Chromium via Playwright!
- **OBJECTIVE CERTIFICATION STANDARD**: Grade honestly and rigorously (1–10 per dimension across all 4 personas) per `docs/INTERNAL_PLAYTEST_PROTOCOL.md`.
  - Award **`PLAYTEST_CERTIFIED`** if and ONLY if `P0 = 0`, `P1 = 0`, all previously failed items (`P1-12`, `P1-09`, `P2-03`) are genuinely fixed with zero regressions across `P1-01..11` & `P2-01..02`, and ALL 28 cells (4 personas × 7 dimensions) genuinely merit `>= 8.5 / 10`!
  - If any real P0/P1 or `< 8.5` dimension still exists, mark `REJECTED_NEEDS_FIX`.

## Required References to Read First
1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
2. `games/001-alchemy-cannon-jam/qa_report/playtest_round2_audit.md` (Round 2 baseline: 10/12 P1 + 2/2 P2 already verified; remaining P1-12, P1-09, P2-03)
3. `games/001-alchemy-cannon-jam/concept_art/reskin_v2_key_art.jpg` and `reskin_v2_mockup.jpg`

## Environment & Playwright Setup
- Run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')` with SwiftShader flags: `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
- Save Round 3 verification screenshots to `games/001-alchemy-cannon-jam/qa_report/round3/` and visually inspect them!

## Mandatory Round 3 Verification Scope

### Part A: Deep Verification of the 3 Newly Fixed Items (P1-12, P1-09, P2-03) + Bonus Polish
1. **P1-12 (3-Edge Out-Of-Bounds Drag Cancellation — Mobile `390×844` Touch & Desktop `1280×720` Mouse)**:
   - Lv 1 Strawberry 0 dragged straight UP past top edge `(164.5, -50)` & released → verify **0 moves, 17/17 voxels, 0 cannons**!
   - Lv 1 Blueberry 1 dragged straight DOWN past bottom edge `(256.0, 955)` & released → verify **0 moves, 17/17 voxels**!
   - Lv 5 Mango 1 dragged straight LEFT past left edge `(-70, 530.3)` & released → verify **0 moves, 34/34 voxels, ice untouched**!
   - Also verify drag-back, `pointercancel`, corner OOB = **0 moves**, and valid inside-viewport gate release = **1 move**!
2. **P1-09 (Honest Level 20 Progress & Grand Finale)**:
   - Fresh save → Level Select → beat ONLY Lv 20 → verify **`LEVEL 20 CLEAR!`** + **`1/20 LEVELS · 3/60 ★`** (NOT `ALL 20 CLEAR!`)!
   - Beat Lv 1 + Lv 20 → verify **`LEVEL 20 CLEAR!`** + **`2/20 LEVELS · 5/60 ★`**!
   - Complete all 20 distinct levels (or full progression) → verify **`ALL 20 CLEAR!`** + **`20/20 LEVELS`** + Level Select & Play Again!
3. **P2-03 (4-Slot Firing Quick-Tap Protection)**:
   - Lv 18 `4570ba` → tap block `9` while all 4 slots are busy firing → verify block `9` stays at `(5,2)`, **moves remain 6**, **`WAIT SLOT!`** cue appears, no unexpected sideways slide! Wait ~900ms for a slot to open and tap `9` → drains cleanly on move 7!
4. **Bonus Visual & Audio Polish**:
   - Inspect Chapter 4 Duck & Chapter 5 Dino voxel chest integration and enlarged Key/Padlock/Axis-Lock icons on 390×844 mobile!
   - Verify 20 rapid moves coalesce `slide` SFX cleanly (55ms guard)!

### Part B: Regression Confirmation Across All 4 Personas (P1, P2, P3, P4)
- Confirm ZERO regressions on `P1-01..08`, `P1-10` (Lv 18 3-run no-screenshot p95 `<= 33.4ms`), `P1-11`, `P2-01` (`gate_unlock`), `P2-02` (`Juicy Critter Jam`), blur/hidden `0` non-zero haptics & `100%` audio muted, disabled `localStorage`, `< 500ms` retry latency, and `0` console/page/HTTP errors across all sessions!
- Run live playthrough checks for P1 (Desktop Lv 1–3), P2 (Mobile Touch Lv 1–6 + Haptics), P3 (5 chapters + 4 critters + Audio/VFX), and P4 (Lv 15–20 stress, jam, blur, storage-disabled).

## Deliverable
Write the official Round 3 certification report to:
`games/001-alchemy-cannon-jam/qa_report/playtest_round3_audit.md`
containing:
1. Executive Verdict (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`), `P0` / `P1` / `P2` counts, and Round 1 → Round 2 → Round 3 progression!
2. **4-Persona × 7-Dimension Final Score Matrix** (1–10 with concise evidence).
3. **Full Resolution Verification Table** (`P1-01..12` + `P2-01..03`).
4. **Quantitative Telemetry Summary** (Audio, Haptics, Lv 18 p95 Frame Time, Retry Latency, Zero Errors).
5. Key Screenshot Index (`qa_report/round3/*.png`).

Then immediately report back to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
  --type status \
  --subject '[Playtest Round 3 Done] Final Certification Verdict' \
  --body '<verdict, Round 1 -> Round 2 -> Round 3 score summary, P0/P1/P2 counts, and key telemetry>' \
  --json
```
