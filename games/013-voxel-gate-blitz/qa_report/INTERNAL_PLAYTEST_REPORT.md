# Voxel Gate Blitz · v3.1 internal playtest

**PLAYTEST_CERTIFIED · 29 December 2026 · Build `9c792c4` · 28/28 cells ≥8.5 · P0 0 · P1 0 · P2 5**

**The pinned build passes the internal gate.** All six immediate and four held desktop steering traces met the 100 ms deadline in isolation. The slowest measured 59.720 ms. Both screens cleared the 360-voxel boss and passed the feedback, campaign and save checks. The [Open Beta decision](OPEN_BETA_REPORT.md) covers the same bundle.

**Measurement caveat.** Eight immediate starts with extra WebGL queries from the QA harness took 333.917–424.676 ms. The control experiments below explain why I excluded those readings from the isolated gate. The JSON includes all 26 trace results.

[Structured evidence](internal_playtest_v3_1.json) · [Internal protocol](../../../docs/INTERNAL_PLAYTEST_PROTOCOL.md) · [V3.0 baseline](internal_playtest_v3.json) · [V2 regression evidence](internal_playtest_v2_r2.json)

## Independent scorecard

| Persona | Visual fit | 3s clarity | Controls | Juice | Audio | Haptics | Replay |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Impatient newcomer | 8.9 | 9.0 | 8.7 | 9.0 | 8.8 | 8.6 | 8.6 |
| One-thumb commuter | 8.6 | 8.9 | 8.8 | 9.0 | 8.8 | 8.9 | 8.8 |
| Audiovisual veteran | 8.8 | 8.7 | 8.5 | 9.3 | 9.0 | 8.8 | 8.7 |
| Adversarial QA | 8.5 | 8.5 | 8.5 | 8.8 | 8.7 | 8.8 | 8.5 |

The mean is **8.7679** and the minimum is **8.5**. Each cell must meet 8.5, and any open P0 or P1 blocks release. These are simulated personas. The required specifications and baseline were read before testing. Audio and vibration scores cover the measured signals and timing.

- **Newcomer.** The pointing hand, left prompt and blue reward make the opening readable. The first turn responded promptly in isolated play. In a HUD-driven attempt I switched at 27% while the guide still said Hold LEFT. I missed the pickup and ran out of power at the wall. L2 left 16 cubes and L3 lost at armor. Following the updated prompts through the crossing won L1 with 4,110 points. The timing of the turn mattered more than the number of drags.
- **Commuter.** One continuous thumb drag per level at y=762 cleared L1–6 in sequence. The lower rail left the boss visible. The alternating upgrade and combo pulses were distinct. The distant barrel caption was harder to read during the flip.
- **Veteran.** L1 → 6 → 12 → 18 gave progressively busier streams and distinct impacts. The L40 beam opened visible holes in the crown. Combo records and the new challenge offered a reason to replay. Repeated boss silhouettes and silent clipboard denial weakened that incentive.
- **Adversarial QA.** Lost capture, edge drags, reversals, rapid taps, pause cycles, storage denial and deliberate losses all recovered. L15–20 rewarded early barrel positioning. First steering was sensitive to the QA instrumentation. A one-cube L2 loss showed unhelpful advice.

## R1-06 · First desktop steering

I started each test in a fresh process. At `stage-ready` I read Play’s center, clicked immediately or waited 3.2 seconds, then pressed at (640,480) and moved to (510,480) in four steps. Play delay starts at the ready event. The other times start at the first trusted pressed move. The first display may still show the previous position.

In these ten isolated tests the QA harness added no WebGL queries or pre-update game-state sampling during startup. All matched the animation ID and flow for the first negative player X to the compositor presentation and exact `Display::FrameDisplayed` timestamp. All reached `STATE_PRESENTED_ALL`.

| Trial | Play delay, ms | X changed, ms | First display, ms | Changed frame, ms | <100 ms |
| --- | --- | --- | --- | --- | --- |
| lighta | 8.5 | 6.135 | 1.305 | 31.622 | Pass |
| lightd | 8.6 | 5.904 | 0.886 | 25.542 | Pass |
| bare1Heavy | 8.7 | 4.554 | 45.251 | 53.075 | Pass |
| bare1Light | 8.8 | 4.457 | 20.049 | 54.527 | Pass |
| lightb | 9.1 | 3.038 | 26.137 | 30.184 | Pass |
| bare2Heavy | 9.4 | 3.456 | 20.480 | 56.587 | Pass |
| bare2Light | 3205.7 | 4.480 | 0.262 | 19.120 | Pass |
| bare4Light | 3209.2 | 4.349 | 24.961 | 40.209 | Pass |
| bare3Light | 3209.7 | 3.732 | 25.152 | 59.720 | Pass |
| lightc | 3210.2 | 3.813 | 3.347 | 26.142 | Pass |

### Why the first measurements differed

I initially treated the immediate-start delay as a release blocker. The first four trials from the adapted V3 harness measured **370.360, 362.478, 333.917 and 372.202 ms**. Four held controls took **29.070, 50.349, 24.834 and 54.457 ms**. The first immediate trial changed X at 4.424 ms. An older frame appeared at 31.355 ms. The changed animation `bdde27cefa178f2f` reached display at 370.360 ms.

I varied both the trace categories and the test harness in fresh processes. The original harness queried the canvas context, renderer and drawing-buffer dimensions during startup. The isolated tests kept the pointer and post-update marks without those extra reads. The table includes all immediate `stage-ready` starts.

| Startup probe | Full trace, ms | Reduced trace, ms |
|---|---|---|
| No GL or pre-game sampler | 53.075, 56.587 | 31.622, 30.184, 25.542, 54.527 |
| Original sampler with GL queries | 370.360, 362.478, 333.917, 372.202, 404.611, 355.479 | 394.980, 424.676 |
| Same counters and sampler with GL queries removed | 53.376, 40.288 | — |

The two counter-only runs retained the GL call wrappers, layout observer and animation sampling. They used canvas dimensions in place of context queries. Two further clicks at `play-ready`, before `stage-ready`, reached display in **55.821 and 70.281 ms**. These results tie the slow starts to additional QA queries under SwiftShader. They do not establish which individual read changed the timing.

I scored the isolated tests and kept the query-heavy results as diagnostics. The controls reproduce the difference with either trace setting. All 26 results, including their frame IDs and earlier submissions, are in the JSON. The [previous audit](internal_playtest_v3.json) passed 12/12. Future comparisons should collect GL diagnostics separately from latency.

## Controls, Help and pacing

R1-07 passed all **32/32** counter checkpoints, including reset, level load, campaign start, Endless and tutorial replay. Canvas, bottom rail, open HUD and guide text accepted a drag on both sizes. The sound control and modal backdrops did not start gameplay drags. Both sizes reported zero combat buttons and continuous auto-fire. The untouched player produced shots before any steering.

R5-02 passed. Tab reached only sound, vibration, Play, Endless, Levels and How to Play. Each viewport handled 16 rapid taps, five pause cycles and 25 restarts. Blocking local storage selected memory in each case. All three phone jitter trials crossed on blue for +12 after eight offsets apiece at L2, L5 and L6. R1-05 gate values remained legible. See V3-03 for the separate upgrade label issue.

**V2-01** passed. All 45 phone L9 Pause → Levels trials opened ten buttons and held **43 px** through release. In 25 trials both the Pause click and the paused DOM preceded Levels down by 55–70 ms. Five settled controls and 15 additional intervals also passed.

**R5-04** passed. Each fresh process took a no-input loss. Timing began at trusted Retry down. A separate left drag confirmed steering after each restart. Every trial resumed below 300 ms.

| Input | Loss | Playing DOM, ms | Time advanced, ms | Second frame, ms | Drag moves |
| --- | --- | --- | --- | --- | --- |
| desktop | L3 | 2.6 | 82.7 | 97.6 | 3 |
| desktop | L4 | 2.8 | 10.5 | 56.7 | 3 |
| mobile | L3 | 4.1 | 20.4 | 35.0 | 3 |
| mobile | L4 | 3.8 | 8.1 | 23.9 | 3 |

**R5-03, R6-01 and R7-01** passed. On fresh portrait L1 after simulation second 0.2, I tapped Help then × at (348,171). The band uses actual release-to-release spacing. Resume requires both simulation time and frame count to advance after × release.

| Process | Release gap, ms | Resume, ms | Frame | Skip |
| --- | --- | --- | --- | --- |
| quick6 | 33 | 20.4 | 12 → 13 | deliberate only |
| quick10 | 40 | 85.8 | 12 → 13 | deliberate only |
| quick17 | 38.8 | 38.3 | 12 → 13 | deliberate only |
| quick26 | 31.2 | 50.9 | 14 → 15 | deliberate only |
| quick27 | 34.6 | 31.3 | 14 → 15 | deliberate only |
| quick31 | 34.8 | 51.6 | 13 → 14 | deliberate only |

6/6 qualifying closes resumed below 150 ms. Across 33 sequences, 31 delivered an actual × release, including one- and five-move backdrop swipes. 31/31 actual closes resumed below 150 ms. No accidental Skip occurred. All deliberate Skips worked. I varied the timing of input delivery only. The JSON flags the qualifying trials. Two calibration sequences had no × release to time. Both retained the first guide and accepted a subsequent drag. V3-01, the earlier slow return outside the band, did not recur.

**SwiftShader pacing** passed in three fresh, single-page processes without tracing or captures. All three won 3★. The window uses animation timestamp deltas after simulation second 1 until 50 ms before the result. No layout shifts occurred within 500 ms of a sampled weapon upgrade.

| Run | Frames | Median, ms | p95, ms | Worst, ms | At sim second | Gaps ≥200 ms |
| --- | --- | --- | --- | --- | --- | --- |
| Phone L5 | 385 | 33.3 | 66.7 | 116.7 | 14.222 | 0 |
| Desktop L1 | 235 | 33.4 | 66.6 | 100 | 2.784 | 0 |
| Desktop L40 | 628 | 33.4 | 66.7 | 133.4 | 2.166 | 0 |

## First run, rules and recovery

| Desktop first cue | Portrait first cue |
|---|---|
| ![The left gate shows −3 and a glowing target](v3_desktop_spotlight.png) | ![The hand and slide rail sit below the player](v3_mobile_spotlight.png) |

**OB1 and OB2 passed.** With the JS response held, the splash filled the viewport with the wordmark, robot and +14 / −2 fork. Releasing the unmodified response removed the splash. The first playable fork was −3 / +2. The hand stayed left through the blue +10 pickup. At 1.950 / 1.926 simulation seconds, power rose from 10 to 20 and the escort count went from two to four. The right cue followed the crossing. The barrel broke at 2.750 / 2.876 seconds. Both runs finished 3★ with no rescue objects. The four separate live saves reproduced this with one uninterrupted drag.

The spotlight veil went from 0.28 to zero on engagement. The inner ring cycled from about 0.50 to 1.00 opacity and 0.96× to 1.08× scale. The outer ring reached 1.24×. All 533 desktop and 558 portrait samples kept visible guidance across 11 groups per screen. These covered L1’s three steps and L2, 3, 4, 5, 10, 11, 12 and 21. Minimum hand travel was 138.5 / 116.2 px and minimum dash travel was 27.3 / 28.4 px.

**R1-01 passed.** First idle runs left eight desktop and nine mobile outer cubes with no sweep credit. Idle repeats left nine on each. Two late drags won 3★ in 12.952 / 13.403 simulation seconds. After deliberately missing the original targets, the −2 rescue gate at z=31 and seven-hit barrel at z=50 restored 3★ on both. Missing both rescues left 121 cubes on each. All **1,640/1,640** sampled active boss frames kept 3/3 fully opaque.

**R1-02 passed.** The four SVG cards explained aiming, zero power, gate math, dividers, weapons and the boss deadline. There was no text or card overflow. Full serialized state, time and frame count remained identical for 1,889.7 / 1,828.0 ms. Resume took 13.3 / 21.3 ms. Skip dismissed the guide and Replay Tutorial restored L1 step 1 from Skip, L6 and post-win L2.

| Chapter four | Portrait Help |
|---|---|
| ![Chapter four shows levels 31 through 40, tags and counters](v3_desktop_levels_40.png) | ![Four illustrated cards with Replay Tutorial and Resume](v3_mobile_rules.png) |

## Impact and victory

| L4 HARD | L40 BOSS |
|---|---|
| ![Barrel debris and Triple Spread aimed at the negative gate](v3_desktop_hard_lv4.png) | ![Eight drones and a Laser cutting through Solar Sovereign](v3_desktop_boss_lv40.png) |

The L4 sequence yielded 101 screencast frames and 111 animation samples. The 29 HP barrel flashed, compressed, then scattered blue and gold pieces. Triple Spread hit the −7 gate, which flashed, widened and settled at +16. Both hit timers reached 80 ms and the flip timer reached 550 ms. In the campaign sample, the highest counts were **435/520** debris instances on L17 and **118/240** live shots on L19. Shake reached 0.16 on flip, 0.20 on barrel and 0.38 on victory. L40 produced 1,433 / 1,730 hit flashes in the paired campaign runs.

**OB3 passed.** The game sets a 420 ms clear interval. Across six wins the first observed won frame to card insertion took **426.0–617.2 ms**. All intervening samples had an empty results layer and moving debris. The card appears when rendering next reaches the deadline. The slowest sample came during overlapping functional work.

All four L1 save runs showed S+ BLITZ, 231 max combo, 4,110 points, 216 shattered, NEW BEST and COPY CHALLENGE. Right-lane two-star wins displayed A-RANK, 3,485 points, 216 / 217 max combo and the blue-gate improvement tip. All six copied the matching stats with permission offline. On both screens, a delayed right drag in L3 left one barrel hit. The result said “Gold barrel was only 1 hit short — aim right sooner!” Retry restored 6 power and 17 barrel HP.

## Web Audio and vibration

The first Play unlocked native Web Audio in 44.7 / 1.6 ms. A parallel 32,768-sample analyser observed the master at 44.1 kHz. The graph included a compressor, a 2,049-point waveshaper and 0.68 master gain. The longest poll gap in the two L40 runs was 61.6 ms. The largest logged cue gain in those runs was 0.17.

| L40 | Cues in 2 s | Peak voices | Master peak | Buffers | Tick / break pairs | Repeats | Clipped |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | 72 | 8/16 | 0.36797 | 590 | 45 / 144 | 0 | 0 |
| Portrait | 80 | 9/16 | 0.37667 | 576 | 48 / 148 | 0 | 0 |

The isolated L40 wins used Laser and eight drones. I ranked two-second real-time windows by simultaneous voices and then cue count. The desktop burst included 31 minigun cues, 23 barrel hits, 13 breaks, one evolution and four Laser cues. Portrait included 42 Laser cues, 28 breaks, five barrel hits, four gate ticks and a flip. R1-03 passed with **zero repeats** across 93 adjacent gate and 292 break pairs. Master peaks were below 0.92 with zero full-scale samples.

**R5-01 passed 54/54 windows.** Across 4,042 samples, six ordinary background cuts, 18 synchronous cuts, 24 microtask cuts and six queued L14 losses produced no clock advance or live audio. All recovered. Synthetic blur, hidden and pagehide produced zero background vibration. All six pending fail timers cleared. Muting sound alone preserved 34 foreground pulses. Disabling both settings silenced both outputs.

**R1-04 passed.** The dedicated phone suite matched 267/267 API calls to the bridge. Patterns in ms were tap [10], hit [15], charge [12,24,14], combo [18,22,26], evolve [20,28,34], win [25,45,55] and fail [40,30,40]. Each viewport received 80 rapid sound taps, peaking at seven UI pulses per rolling second. Across the dedicated suite, campaign, seam, phone L5 and phone L40, **1,690/1,690** adjacent in-page pairs left ≥40 ms quiet, minimum 40.4 ms. Intervals subtract the entire prior pattern, including rests.

## Campaign and saves

**80/80 selector launches** matched the HUD. Both screens showed four chapters of ten with eight HARD, four BLITZ and four BOSS badges. All 216 measured text ranges fit. The campaign series produced **31 guided 3★ wins** across 18 desktop and 13 phone levels. The extra L2 near-miss was deliberate. Desktop also covered L12 and L15–18. All paired runs below finished with zero surviving boss cubes. Each pair is desktop / portrait. Shattered includes corridor blocks.

| Level | Boss voxels | Power | Tier | Max combo | Shattered |
| --- | --- | --- | --- | --- | --- |
| 1 | 128 | 20 / 20 | 2 / 2 | 208 / 211 | 193 / 196 |
| 2 | 128 | 32 / 32 | 2 / 2 | 224 / 225 | 208 / 209 |
| 3 | 128 | 14 / 14 | 2 / 2 | 219 / 219 | 203 / 203 |
| 4 HARD | 128 | 45 / 44 | 2 / 2 | 303 / 300 | 244 / 241 |
| 5 BLITZ | 190 | 47 / 47 | 2 / 2 | 464 / 467 | 417 / 419 |
| 6 | 190 | 35 / 35 | 3 / 3 | 425 / 427 | 388 / 390 |
| 10 BOSS | 190 | 62 / 62 | 3 / 3 | 530 / 532 | 453 / 454 |
| 14 HARD | 250 | 135 / 135 | 3 / 3 | 648 / 651 | 595 / 598 |
| 19 HARD | 250 | 117 / 111 | 3 / 3 | 443 / 436 | 531 / 531 |
| 20 BOSS | 250 | 153 / 153 | 3 / 3 | 596 / 601 | 537 / 543 |
| 30 BOSS | 320 | 190 / 190 | 4 / 4 | 651 / 652 | 626 / 627 |
| 39 HARD | 360 | 145 / 150 | 4 / 4 | 355 / 355 | 588 / 593 |
| 40 BOSS | 360 | 157 / 154 | 4 / 3 | 696 / 632 | 617 / 635 |

After the first mobile L40 Minigun win, the metered Laser runs cleared the same 360-voxel boss with 765 / 766 max combo. The result offered Endless Blitz.

**Both packages passed** [preflight](../../../qa/check_bundle.py) with 0 errors and 0 warnings and the shared persistence suite with 6/6 each. The cases covered reload, same-origin isolation and reset, malformed data, sandboxed storage, delayed platform hydration and write, and disabled-module fallback.

| Page | Adapter | L1 score | On reload | Play | Replay tutorial |
| --- | --- | --- | --- | --- | --- |
| desktop | local | 4110 | 3/30 · 3/120 | L2 | L1 step 1 |
| desktop | crazygames | 4110 | 3/30 · 3/120 | L2 | L1 step 1 |
| mobile | local | 4110 | 3/30 · 3/120 | L2 | L1 step 1 |
| mobile | crazygames | 4110 | 3/30 · 3/120 | L2 | L1 step 1 |

The L1 win persisted a leading 3 and 39 zeroes, tutorial completion and current/highest level 2. Mocked platform data matched the local backup. Separate incomplete sweeps left 10–12% of the boss and did not advance the saved level. Endless entered Wave 2 and reloaded with best 4,680 and zero campaign stars.

### Solver rerun

I ran an unchanged copy of the solver and core outside the repository. The regenerated [solver report](solver_report.json) matched all **76,193 bytes**, SHA-256 `bc2c8b16ab300b5172d384b97114937599756fb3d03a3b9996fdec981a65ce88`. A separate decoder replayed the 15 Hz steering changes through the copied simulation.

At **each** of 30, 60 and 120 Hz all 40 solutions won 3★ with matching margins. All 40 idle and 40 bad routes lost at each rate. The L3 gate-only and barrel-only routes lost at all three rates. Minimum replay margin was 14.75% at L19, 120 Hz. Seed 83984403 produced 250 trials per strategy per level, **20,000 runs, zero errors, zero softlocks and 4/4 passing bands**. The rates describe bots.

| Levels | Runs per strategy | Weak wins | Smart wins | Band |
| --- | --- | --- | --- | --- |
| 1–2 | 500 | 98.40% | 100.00% | Pass |
| 3–10 | 2,000 | 33.85% | 98.40% | Pass |
| 11–30 | 5,000 | 13.68% | 93.26% | Pass |
| 31–40 | 2,500 | 6.84% | 84.92% | Pass |

## Regression history

The [first round](internal_playtest_r1.json) blocked release. This table pairs those original issues with the behavior checked after the prior fixes. The sections above cover the later Retry, Help, audio and selector regressions.

| ID | Prior | Issue | Correction checked | V3.1 retest |
| --- | --- | --- | --- | --- |
| R1-01 | P1 | Missed steps earned credit | Explicit rescues and a sustained sweep cue | Idle failed, recovery and two late drags won. All 1,640 boss labels were opaque. |
| R1-02 | P1 | Loss rules missing | Zero-power and boss-arrival diagrams | Both conditions fit on both screens. Pause state stayed identical. |
| R1-03 | P2 | Flat or repeated pitches | Stepped impact pitches | Zero repeats in 385 adjacent L40 pairs. |
| R1-04 | P2 | Overlapping pulses | Spacing after each complete pattern | 1,690 phone intervals passed. |
| R1-05 | P2 | Gate numerals obscured | Gate values remain visible during hits | Digits readable in the captured crossings. A separate distant label issue remains. |
| R1-06 | P2 | Software pacing and first turn | Staged warmup and ready signal | Ten isolated traces and three pacing runs passed. See the GL query caveat. |
| R1-07 | P2 | Missing correction counters | Tracked moves, clamps, reversals and resets | 32/32 exact checkpoints. |

## Five open P2 findings

### V3-03 · P2 · Distant upgrade details can overlap

At 12% of L1 on portrait, FLIPPED! covers part of TRIPLE SHOT. The label clears by 21%. Desktop idle briefly masks the HP badge. The portrait L6 gate can also cover part of a distant upgrade.

Separate reward and target labels. Inspect L1 and L6 on both screens.

### V3.1-01 · P2 · Denied clipboard writes have no visible response

In a fresh default-permission context, COPY CHALLENGE stays unchanged. The same click with permission offline copies the right stars, score and combo.

Show selectable challenge text when copying fails. Test both permission states offline.

### V3.1-02 · P2 · The final sweep prompt appears too early

Miss both backup pickups and hold the far-right edge. The left arrow is useful, but the guide already calls most of a full boss the last cubes.

Use general sweep wording until few cubes remain. Check both a nearly intact crown and one outer column.

### OB2-time · P2 · The one-second Play target remains unproven

The inline artwork fills both screens. The two early-click controls recorded `play-ready` at 4.619 and 4.823 seconds on desktop. The ten-second entry requirement passed in this set.

Profile first paint through enabled Play together with the first visible steering frame. Retest the one-second stretch target without moving work into combat.

## Build integrity and scope

Both `assets/index-BLGXBpmY.js` copies were 682,835 bytes with SHA-256 `86739e88c22e913ff4935373402e4e4461f5751a6224d1ddde50509996c1a5df`. The tested source revision is `9c792c44955e09ce42e8a1b18def8f1eaf8116fc`. The parent of this audit, `f822f87`, only added Open Beta evidence since the pin. No rebuild or source change. The offline package contained 747,316 bytes and CrazyGames 747,393 bytes, three files each. The [1280×720 cover](../cover.jpg), metadata, solver output and Open Beta files were preserved. The six PNGs above are fresh unmodified captures.

The specified shared Playwright drove Chromium 131.0.6778.33 with ANGLE SwiftShader, DPR 1, local ephemeral HTTP ports under `/blitz/`, desktop 1280×720 mouse and keyboard, and emulated portrait 390×844 touch. The gameplay suite used the offline package. Both packages received preflight, persistence and live reload tests. The platform SDK used a sessionStorage-backed mock. No live account, physical speaker, motor or device display was tested.

I adapted earlier QA probes and collected fresh observations for the four personas. Campaign inputs used solver directions, manual timing changes and aim at surviving columns. The bridge entered levels between groups. Functional runs could overlap on the shared host. Retry used fresh processes. The steering, pacing, dedicated L40 audio and rapid Help suites ran serially in fresh processes. Two held-JS capture attempts hit a font wait and were repeated with CDP. An extra mobile Laser capture stopped after the completed campaign win. Only completed sessions contribute to counts.

Across **112 completed page logs and 372 package responses**, I found zero errors, warnings, failed requests or HTTP responses ≥400. This count excludes the standalone SDK suites and intercepted SDK URL. The WebGL probes recorded **6,447 calls on 21 pages** with zero application readbacks and zero monitored creations, shader compiles or program links from Play down onward. This was a bounded playtest with no extended heap soak.
