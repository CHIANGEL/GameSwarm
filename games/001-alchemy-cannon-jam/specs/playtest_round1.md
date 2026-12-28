# Independent Live H5 Playtest Spec — Round 1 (4-Persona Certification Audit)

## Your Identity & Strict Independence
- You are an **INDEPENDENT QA & Player-Experience Evaluator** (NOT a developer of this game!).
- **STRICT RULE**: Do NOT modify ANY game source code (`src/*`, `index.html`, `dist/*`)! Your ONLY job is to **brutally, honestly, and thoroughly test the compiled H5 build (`games/001-alchemy-cannon-jam/dist/`) in a real headless Chromium browser via Playwright**, audit every visual/tactile/audio/haptics/gameplay detail against `docs/INTERNAL_PLAYTEST_PROTOCOL.md`, and write an uncompromising Round 1 audit report to `games/001-alchemy-cannon-jam/qa_report/playtest_round1_audit.md`!
- **NO SUGAR-COATING**: Score strictly (1–10 per dimension across all 4 personas). Flag EVERY real `P0` (blocker/crash/unplayable), `P1` (serious UX/readability/aesthetic/tactile/audio/haptics flaw), and `P2` (nice-to-have polish) with exact reproduction steps, telemetry numbers, and screenshot references! Remember: the certification gate requires `P0 = 0`, `P1 = 0`, and ALL 7 dimensions `>= 8.5 / 10` across all 4 personas. If ANY flaw exists, CALL IT OUT clearly so the dev team fixes it before Round 2!

## Required References to Read First
1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
2. `games/001-alchemy-cannon-jam/concept_art/reskin_v2_key_art.jpg` and `reskin_v2_mockup.jpg` (compare live screenshots against the approved sunlit Juicy Critter Jam target!)

## Environment & Playwright Usage
- Always `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/` before running Node.
- Playwright 1.49.1 is available via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')` (with SwiftShader flags: `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`).
- Serve `games/001-alchemy-cannon-jam/dist/` on an ephemeral `127.0.0.1` HTTP server inside your playtest script (delete any temporary script outside `qa_report/`, or keep screenshots cleanly inside `games/001-alchemy-cannon-jam/qa_report/round1/`).

## Mandatory 4-Persona Live Browser Playtest Matrix

Execute REAL browser pointer clicks, drags, touches, and state checks on `dist/` for ALL 4 personas, saving key screenshots to `games/001-alchemy-cannon-jam/qa_report/round1/` and INSPECTING EVERY SCREENSHOT visually yourself:

### Persona P1 · Overseas Impatient Newcomer (`1280×720` Desktop)
- Open fresh page, capture `p1_00_first_paint.png` within 500ms.
- Verify instant-play (<10s, zero text wall, Level 1 immediately interactive).
- Play through **Lv 1, Lv 2, Lv 3** using real mouse clicks & drags (ONLY reading visual state + `getInteractiveTargets()` / canvas coords, NOT skipping levels!).
- Measure `getTelemetry().firstRewardSec` (time from open to first satisfying juice pour / voxel shatter!).
- Capture screenshots of Lv 1 start, Lv 1 firing action, Lv 1 Victory modal, Lv 3 gameplay.
- Inspect: First-glance Poki/CrazyGames mainstream sunlit appeal? 3-second intuitive clarity? Zero dark-alchemy leftovers?

### Persona P2 · One-Handed Mobile Commuter (`390×844` Portrait with Touch Emulation `hasTouch: true, isMobile: true`)
- Play through **Lv 1 – Lv 6** using real touch taps & drags (`page.mouse` / touchscreen drag gestures across grid cells!).
- Specifically test:
  - Bottom toolbar hit targets (`Undo`, `Melt`, `Hint`) — verify actual diameter/height (is it >= 44px thumb-friendly? Any edge clipping or accidental hits?).
  - Drag smoothness & snap-to-gate feel; intentionally do a small drag that snaps back to test `dragMissteps` telemetry.
  - Toggle the HUD Haptics button (`ui:haptics`) off and back on, confirming `getTelemetry().hapticsEnabled` changes and disabled state stops vibrations.
  - **Audit `window.__GAME_DEBUG__.getHapticsLog()`**: Verify distinct waveforms exist (`tap`/`slide` `[10]`, `charge` `[12,22,14]`, `hit` `[16]`, `combo` `[18,20,26]`, `win` `[25,45,55]`, `fail` `[40,30,40]`), verify anti-numbness rate-limiting (`throttled: true` kicks in during rapid bursts so it never buzzes continuously!).
- Capture screenshots of Lv 5 (Rainbow Sundae + Ice), Lv 6 gameplay, and firing action!

### Persona P3 · Audio-Visual & Juice Connoisseur (Lv 1, Lv 6, Lv 12, Lv 18)
- Inspect live gameplay screenshots across **all 5 chapters** (Lv 1 Corgi Cupcake, Lv 5/6 Sundae, Lv 9/12 Birthday Cake, Lv 13 Duck, Lv 17/18 Toy Dino) AND compare directly against `concept_art/reskin_v2_key_art.jpg` & `reskin_v2_mockup.jpg`!
- Trigger all 4 Critter Cannons (Strawberry Cat, Kiwi Frog, Blueberry Duck, Mango Bunny) so you actually SEE all 4 critters firing on the rail!
- **Audit `window.__GAME_DEBUG__.getAudioLog()`**:
  - Verify `audioUnlocked === true` after first pointer gesture.
  - Verify ascending pitch progression across combos (`freqHz` climbs musically during multi-hit volleys!).
  - Verify peak `gain <= 0.85` on every single logged entry (zero clipping!).
  - Verify distinct sound variety (`slide`, `sand_pour`/`charge`, `cannon_ready`, `cannon_shot`, `voxel_shatter`, `ice_melt`, `gate_unlock`, `win`, `lose`, `tool_use`).
- Closely inspect visual readability:
  - Are frozen blocks' underlying fruit color / fruit icon clearly readable beneath the ice overlay, or does the ice obscure the color too much?
  - Are `100%` badges, ammo counters, exposed fruit chips, key/padlock icons, and rail arrows crystal clear at both 1280×720 and 390×844?
  - Does the juice bubble stream pop sharply against the sunlit cream background?

### Persona P4 · Adversarial QA Breaker (Lv 15 – Lv 20 + Stress Tests)
- Execute destructive browser tests:
  1. **Rapid spam clicking** (20 clicks in 300ms on blocks, buttons, empty cells, modal edges).
  2. **Out-of-bounds drags** (start drag on a block, pull cursor way outside the canvas to `(-50, -50)` and `(1500, 900)`, release).
  3. **Repeated Undo + Melt + Hint stress** on Lv 15 & Lv 18 (verify state stays consistent, hint arrow renders clearly for both drain & setup-slide hints!).
  4. **Intentional 4-Slot Rail Jam (`status === 'lost'`)**: Deliberately drain non-exposed colors until all 4 slots jam; capture `p4_rail_jam_modal.png`; verify `haptics` logged `fail` `[40,30,40]`; click `RETRY` and measure exact retry recovery latency (MUST be `< 500ms`!).
  5. **Background / Blur Auto-Mute**: Dispatch `window.dispatchEvent(new Event('blur'))` and toggle `document.hidden` / `visibilitychange`, trigger actions, and check `getAudioLog()` confirms 100% `muted: true, gain: 0` while blurred/hidden, then resumes cleanly on `focus`!
  6. **Disabled `localStorage`**: Open a context where `localStorage.getItem`/`setItem` throws `SecurityError` via `page.addInitScript`, play & complete Lv 1 — confirm ZERO console errors / page errors!
  7. **Frame Telemetry Audit**: Check `getTelemetry()` `p50FrameMs` & `p95FrameMs` under SwiftShader and verify zero memory/console/page/network errors across the entire session.

## Deliverable
Write a comprehensive, strictly graded Round 1 report to:
`games/001-alchemy-cannon-jam/qa_report/playtest_round1_audit.md`

Include:
1. Executive Verdict: `PLAYTEST_CERTIFIED` OR `REJECTED_NEEDS_FIX` (strict rule: ANY dimension < 8.5 OR ANY P0/P1 => MUST be `REJECTED_NEEDS_FIX`!).
2. **4-Persona × 7-Dimension Score Matrix** (1–10 with concise evidence-backed justification for every score!).
3. **Prioritized Issue List** (`P0`, `P1`, `P2`) with exact file/component hints, screenshots, and concrete fix suggestions.
4. **Quantitative Telemetry Tables**:
   - Audio Log Audit (total entries, unique sound types, max gain, combo pitch escalation proof, blur auto-mute proof)
   - Haptics Log Audit (total entries, distinct patterns triggered, throttled count during bursts, toggle proof)
   - Frame & Interaction Telemetry (`firstRewardSec`, `p50FrameMs`, `p95FrameMs`, `dragAttempts/Successes/Missteps`, `retryLatencyMs`, `consoleErrors=0`, `pageErrors=0`, `failedRequests=0`).
5. Screenshot Index (`qa_report/round1/*.png`).

Then immediately report your Round 1 verdict and findings back to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
  --type status \
  --subject '[Playtest Round 1 Done] Verdict + P0/P1 Summary' \
  --body '<verdict, 7-dimension scores across P1-P4, and exact list of P0/P1/P2 findings>' \
  --json
```
