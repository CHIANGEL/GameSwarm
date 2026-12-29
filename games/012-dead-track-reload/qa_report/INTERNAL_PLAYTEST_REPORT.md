# Dead-Track Reload · v3.1 final internal playtest
**PLAYTEST_CERTIFIED** · 28/28 at or above 8.5 · min 8.5 · mean 8.789 · P0 0 · P1 0 · P2 1

29 December 2026 · Independent Chromium playtest of both official packages. This verdict covers the WebGL SwiftShader profile recorded below. It does not certify Open Beta or physical device behavior.

The cold title was visible in **332.6–409.4 ms** across 20 fresh boots. The final timing matrix cleared **12/12** spotlight windows after a shared-host retest. Portrait reward stacks cleared the progress strip by **at least 22.226 CSS px**. The initial timing outliers and one alternate-compositor risk are recorded below.

## Four simulated players

| Persona | Visual fit | 3s clarity | Controls | Impact | Audio | Haptics | Replay |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Newcomer | 8.8 | 9.1 | 9.0 | 9.0 | 8.7 | 8.6 | 8.8 |
| One-thumb commuter | 8.6 | 8.8 | 9.2 | 8.9 | 8.7 | 8.8 | 8.8 |
| Arcade veteran | 8.6 | 8.7 | 9.0 | 9.2 | 8.9 | 8.7 | 8.6 |
| Destructive QA | 8.5 | 8.6 | 8.9 | 8.6 | 8.7 | 8.6 | 8.7 |

- **Newcomer.** PLAY was the first target on every title. The opening auto-fire reward arrived at 0.30 s of game time. Seeing the dimming disappear after a correct swipe made holding the blue gate legible. The red gate demands a different decision in the very next run.
- **Commuter.** A single thumb could reverse across the full road without lifting. The bottom coach leaves the car and the boss exposed. Four dense rule cards fit in portrait, though their secondary lines reward a deliberate pause.
- **Veteran.** The barrel blast, rising kill tones and the bright prism volley form distinct beats. The move from red rock to dark cliffs helps targets stand out. At software resolution distant gate lettering and the compressed sky text soften first.
- **Destructive QA.** Spam and pointer cancellation recovered cleanly. The failed minigun route gave a specific recovery plan and retry was fast. Scores account for the launch sensitivity, occasional long single frames and evidence limits of emulated vibration.

## Test setup and build integrity

- **OD / OM** mean offline desktop / mobile. **CD / CM** mean CrazyGames desktop / mobile. Both used a localhost static server, Playwright Chromium **131.0.6778.33**, ANGLE Vulkan 1.3.0 SwiftShader Device (Subzero), DPR 1. Desktop was 1280×720. Portrait was 390×844 with both hasTouch and isMobile enabled. Chromium ran with `--use-angle=swiftshader-webgl --enable-unsafe-swiftshader`.
- Both HTML entries loaded `index-BAQlgAHp.js` (726,912 bytes, SHA-256 `560df22a44306c4267ce8ea84df20d66da15e928a79fd2df23f3a70ba83a1f09`). The bridge still reports version 3.0. The bundle hash identifies the v3.1 build. The cover is a 1280×720 JPEG, 170,363 bytes.
- Both bundle checks returned **0 errors / 0 warnings**. Both persistence suites passed **6/6** including isolation, malformed saves, restricted storage, delayed cloud read/write and disabled data fallback.
- `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` returned **0**. Steering alone cleared 40/40 with three stars and no collisions. All 280 replays agreed across 20/30/60/90/120/144/165 Hz. No deadlocks, 12 Endless waves, 4/4 policy bands and 20,000 trials. Weak vs planning win rates were 91.6% vs 100% for Lv1–2, 43.55% vs 99.95% for Lv3–10, 21.26% vs 89.72% for Lv11–30 and 16.08% vs 75.76% for Lv31–40.

## OB1-01 · Title and save order

Each cold case used a new browser and context with network cache disabled. The times below use the first composited CDP frame containing the canyon, buggy, gate, logo and PLAY relative to navigation time origin. All first frames were visually checked. The boot capture ran separately from timing. CrazyGames used the unmodified live SDK URL, 10/10 HTTP 200 with SDK present.

| Build | Run 1 | Run 2 | Run 3 | Run 4 | Run 5 | <600 ms |
| --- | --- | --- | --- | --- | --- | --- |
| OD | 391.1 | 409.4 | 356.4 | 347.9 | 350.7 | 5/5 |
| OM | 374.2 | 377.9 | 342.8 | 336.3 | 339.5 | 5/5 |
| CD | 351.1 | 363.7 | 364.1 | 369 | 345 | 5/5 |
| CM | 336.7 | 342.8 | 332.6 | 361.3 | 376 | 5/5 |

The async SDK tag allowed the title to draw before the SDK finished. One CM scene arrived at 336.7 ms with the SDK completing near 473 ms. A separate controlled SDK held initialization and supplied a Lv7 save. In **8/8** early PLAY or swipe tests the title stayed visible, no bridge or local write appeared before release, and the queued input entered Lv7 in the correct lane after hydration. A preference change wrote back to Lv7. The platform build also exercised a 1.7 s delayed script. These controlled cases are excluded from live cold timings.

**QA31-02 · P2, environment sensitivity.** With `--use-gl=angle --use-angle=swiftshader` forcing the full Chromium compositor, exploratory OD and CM scene captures took 1,681.7 and 1,682.3 ms, and a further OD probe took 1,713.8 ms. First contentful paint also exceeded 1 s. This configuration fails the 600 ms objective. Keep it as a separate stress profile. The 20-run cold gate uses SwiftShader for WebGL with the regular headless compositor. The sub-600 ms result applies only to that measured profile.

## V3-01 · Frame pacing

Each timed run opened one fresh browser with one page, no tracing, captures, analyser or synthetic clock. PLAY and the Lv3 help → tutorial path used real clicks/taps. Level setup and repeatable steering used the debug bridge. The measurements use consecutive rAF timestamps through the run, including entry. CDP LayoutCount was sampled after the driving screen settled through the final live-driving sample, before the result panel. The dedicated window ends at z ≥ 86. Columns use milliseconds. “Slow” counts individual frames above 50.5 ms.

| ID | Case | Frames | p50 / p95 | Max | z≤1 max | Slow | z15–75 n / max | Δ layout | Shots |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OD | play | 1120 | 16.7 / 16.8 | 83.3 | 83.3 | 1 | 357 / 16.8 | 0 | 348 |
| OD | 34 | 1740 | 16.7 / 16.7 | 66.7 | 66.7 | 1 | — | 0 | 834 |
| OD | 40 | 1864 | 16.7 / 16.8 | 83.3 | 83.3 | 1 | — | 0 | 888 |
| OD | replay | 1120 | 16.7 / 16.8 | 33.3 | 33.3 | 0 | 356 / 33.3 | 0 | 348 |
| OD | window | 512 | 16.7 / 16.8 | 83.3 | 83.3 | 1 | 356 / 33.3 | 0 | 129 |
| OM | play | 1121 | 16.7 / 16.7 | 33.4 | 33.4 | 0 | 357 / 16.8 | 0 | 348 |
| OM | 34 | 1738 | 16.7 / 16.7 | 66.7 | 66.7 | 1 | — | 0 | 834 |
| OM | 40 | 1861 | 16.7 / 16.7 | 66.7 | 66.7 | 1 | — | 0 | 888 |
| OM | replay | 1122 | 16.7 / 16.7 | 33.4 | 33.4 | 0 | 357 / 16.8 | 0 | 348 |
| OM | window | 512 | 16.7 / 16.8 | 50.1 | 50.1 | 0 | 357 / 16.8 | 0 | 129 |
| CD | play | 1121 | 16.7 / 16.8 | 83.4 | 83.4 | 1 | 357 / 16.8 | 0 | 348 |
| CD | 34 | 1739 | 16.7 / 16.8 | 66.7 | 66.7 | 1 | — | 0 | 834 |
| CD | 40 | 1864 | 16.7 / 16.7 | 50 | 49.9 | 0 | — | 0 | 888 |
| CD | replay | 1063 | 16.7 / 33.3 | 50 | 50 | 0 | 309 / 33.4 | 0 | 348 |
| CD | window | 512 | 16.7 / 16.8 | 66.6 | 66.6 | 1 | 357 / 16.8 | 0 | 129 |
| CM | play | 1121 | 16.7 / 16.7 | 50 | 50 | 0 | 357 / 16.8 | 0 | 348 |
| CM | 34 | 1737 | 16.7 / 16.8 | 50 | 50 | 0 | — | 0 | 834 |
| CM | 40 | 1866 | 16.7 / 16.7 | 66.7 | 66.7 | 1 | — | 0 | 888 |
| CM | replay | 1122 | 16.7 / 16.7 | 33.4 | 33.4 | 0 | 357 / 16.8 | 0 | 348 |
| CM | window | 507 | 16.7 / 16.8 | 83.3 | 83.3 | 1 | 357 / 16.8 | 0 | 129 |

Across **25,362 frames** there were **0 stalls ≥550 ms**, **0 adjacent pairs >50.5 ms** and **0 driving layouts**. All **4,234** spotlight frames met 33.4 ms. Full guided PLAY and replay each fired 348 shots. The largest observed Lv1 shot-counter interval was 0.150 s. Level 34 and 40 produced 834 and 888 shots.

**Retest history.** The first sweep had 25,040 frames and 0 stalls, pairs or layout changes. It passed **10/12** windows. OD dedicated had four exceptions and OM PLAY three, peaking at 50 ms. Multiple other Chromium processes and CPU pressure were observed on the shared host. I repeated all 12 cases identified as exposed to concurrent workloads, including ten passing cases, once each. The final table uses these 12 repeats and eight unaffected original rows. OD dedicated and OM PLAY then peaked at 33.3 and 16.8 ms in the window. No exclusive host was available. These results do not establish a cause for the first outliers. The JSON retains the original rows and both summaries.

## Regression ledger

| Gate | Risk and retest | Result |
| --- | --- | --- |
| OB1-01 | Blocking SDK startup → title first, queued actions after save hydration | Closed on WebGL SwiftShader, 20/20 plus 8/8 delayed |
| V3-01 | Entry and prism hitches → single-page cold, full, replay and late-game timing | Closed on retest, 12/12 windows |
| QA31-01 | Portrait reward stack touched progress → check live two-row and deliberate three-row stacks | Closed, 0 overlaps in 1,210 projected quads |
| V3-02 | Left-edge ring clipping → check full cyan pulse expansion and four matching veil edges | Closed, ≥4.010 px theoretical inset, 0 seam mismatches |
| V3-03 | Lv10 boss bar covered rewards → stack with boss and weak-lane coach active | Closed, ≥37 px horizontal on desktop and ≥32.959 px vertical in portrait |
| R3-01 | Lv40 left HUD crowding → inspect high callouts during gate flip and prism | Closed, min x = 544 in both desktop runs, 288 high quads each |
| R2-04 | Generic gate advice after evolving → force Lv21 boss_ram at Hyper Minigun, PWR ×6 | Closed, all four identify the missed right LV.4 gate and prism 2× Overdrive |
| R1-01 | Resume commands released system pause → launch 12 background challenges per configuration | Closed, 48/48 with zero state, audio or haptic leaks |

### QA31-01 · Portrait clearance

The measurements project the complete WebGL overlay quads against the DOM progress pill. Its bottom was 126.25 CSS px. Each row below gives the smallest separation across all stacks and the minimum for three simultaneous notices. Full-plane measurement includes transparent texture padding. Lv1 and Lv2 required extra lane changes to trigger NICE DODGE! alongside the prism rewards.

| ID | Level | Quads | All stacks (px) | Three rows (px) | Overlap |
| --- | --- | --- | --- | --- | --- |
| OM | 1 | 153 | 23.124 | 23.124 | 0 |
| OM | 2 | 136 | 22.226 | 23.043 | 0 |
| OM | 34 | 296 | 22.445 | 22.445 | 0 |
| CM | 1 | 171 | 23.121 | 23.121 | 0 |
| CM | 2 | 158 | 22.226 | 23.039 | 0 |
| CM | 34 | 296 | 22.445 | 22.445 | 0 |

### Steering, onboarding and clears

- **No combat buttons.** A 23 px horizontal title drag stayed on title. At 24 px it entered Lv1 and steered, then reversed through center without lifting. Lane-third inputs gave 0→1→2→0. One continuous drag from the left gave 1→2→1→0. A/D and right/left arrows gave 0→1→2→1. The campaign registered 269 lane taps and two swipes per configuration with zero mis-taps.
- **Four beats.** Dodge, hold for the blue gate, prism and boss were all illuminated. Gold and cyan opacity cycled from about 0.16 to 1. The pointing hand moved 204.8 px on desktop and 117 px on mobile. The dashed trail had 54–64 distinct transforms during dodge. Correct alignment removed blocking and the veil while retaining the ring and runway. The worst left-lane approach now occurs near z=47.3. At z=65.28 the prompt already targeted the right prism. No clipped ring pixels were visible at x=0. SKIP and post-clear help → replay worked on every target.
- **First encounters.** Both Lv2 cues, the Lv10 weak lane, Lv11 stalker and Lv21 brute pulsed without blocking. In real-time runs the left barrel killed eight at 3.38–3.40 s. The bright LV.2 Shotgun appeared at 5.32–5.33 s, then the prism triggered Overdrive around 7.23–7.35 s. Lv1 and Lv2 fired 344 and 355 shots respectively. Combo held from 71 to 72 and 62 to 63 through boss shatter with no drops. Timed steering used a different reaction delay.
- **80/80 three-star clears.** All four configurations cleared Lv1–6, 10–12, 15–21, 30, 34, 39 and 40. This includes 52/52 required samples. Lv1 and Lv2 used regular time and native mouse or single touch. Later levels used debug selection, actual pointer or touch input and solver routes at controlled 50 ms rAF steps in the shipped browser simulation. The timing matrix used real time throughout. Two interrupted CrazyGames sessions were replaced with complete fresh runs.
- **Results.** The Lv1 card showed DEAD-TRACK RELOAD · LV.1, S+ PERFECT, MAX COMBO ×72, ZERO HITS and CAN YOU BEAT ×72?. One NEXT tap opened Lv2. A two-star run displayed A RANK ×42. The final card opened Endless. All four reached Wave 6 and showed the actual loss card. Wave completion continues directly, so a WAVE 3 win card and S RANK with one hit were checked separately by calling the shipped HUD result method with display fixtures. Neither is claimed as a natural win. The four configurations × eight card checks showed no outside glyphs, clipping or horizontal/vertical scroll overflow.

## Audio and native vibration

A parallel 4,096-sample analyser monitored the master at 44.1 kHz. The mixer exposed 16 distinct voice gains and reached 16 overlapping scheduled clips in each real-time introduction. The master gain was 0.68, the largest audible event gain 0.57 and the highest sampled absolute output 0.57683. Zero sampled values reached 0.92. Burst columns count audible events in 2 s windows centered on the named event. The vibration columns cover each full campaign session, including its real-time introduction.

| ID | Peak voices | Flip | Overdrive | Boss kill | Bus peak | Native pulses | Min ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OD | 16 | 22 | 74 | 55 | 0.57683 | 631 | 80.0 |
| OM | 16 | 22 | 75 | 51 | 0.57683 | 644 | 80.1 |
| CD | 16 | 22 | 78 | 54 | 0.57683 | 596 | 80.0 |
| CM | 16 | 22 | 77 | 55 | 0.57683 | 601 | 80.0 |

The Lv2 flip combined 17 shots, four gate notes and a flip. On OM the gate rose 642→781→865→1,008 Hz and the first six combo tones rose from 135 to 267 Hz. The OM prism burst included 35 gun sounds and 27 kill pops. Impact flashes, recoil, lightning, debris, lane rings and gate text changed across consecutive captures.

All **2,472 campaign pulses** matched the game log in order and waveform. No call was refused and no pair was ≤5 ms or below 65 ms. Recoil used [6], flip [14,18,26], evolution [18,20,32], Overdrive [14,16,24,16,30], victory [25,45,55] and failure [40,30,40]. User mute plus haptics off and a separate blur both suspended the context, zeroed the master and prevented new sources and pulses. Foreground audio resumed. This measures Chromium API calls and digital samples. Physical vibration strength and speaker quality remain device-dependent.

## Destructive testing and evidence limits

| ID | Lockouts / 12 | Retry ms | Mis-taps | Storage denied | DOM elements | Listeners |
| --- | --- | --- | --- | --- | --- | --- |
| OD | 12 | 25.9 | 0 | memory | 1830 | 59 |
| OM | 12 | 28.7 | 0 | memory | 1830 | 59 |
| CD | 12 | 25.5 | 0 | memory | 1834 | 59 |
| CM | 12 | 23.7 | 0 | memory | 1834 | 59 |

At Lv3 around z=24 the test dispatched blur, hidden, pagehide and early focus while hidden. Each received Space after one second, key repeats with other shortcuts, and RESUME plus road and bridge input. Distance, elapsed time, HP, lane, score, shots and event ID stayed fixed. Returning to visibility left pause latched until explicit resume. The four illustrated rules cards fit both viewports, kept Tab focus inside, froze all seven values, restored focus on Escape and preserved a pre-existing pause. Retry measures pointerdown to the second rAF after a deliberate Lv34 crash. Out-of-bounds drags, touch cancellation, spam and denied localStorage recovered.

After 36 resets per configuration, DOM nodes, listeners and tracked GL objects were stable. Extended runs covered 168 resets on OD and CM plus 600 on OD. One texture appeared during initial warm-up, then counts stayed flat. In the 600-reset run, post-GC heap grew from 6.18 to 6.83 MB. Heap snapshots at resets 180 and 600 attributed 275,940 bytes of growth to compiled code. No retained DOM or WebGL resource growth was observed. This bounded test cannot rule out every long-duration leak.

Across 76 completed instrumented browser sessions there were **0 console errors, 0 page errors, 0 failed requests and 0 HTTP errors**. All 221 responses were 200. Scanned 238 raw screenshots (148,248,000 pixels), with **0 exact #83FFE7**. Six unchanged browser captures are retained. The JSON contains individual timing rows, superseded samples, pitch sequences, card bounds, projected clearances, resource counts and screenshot hashes.

## Selected captures

| Desktop | Portrait |
| --- | --- |
| ![Offline first steering cue](v3_desktop_lv1_spotlight.png) | ![Offline portrait first steering cue](v3_mobile_lv1_spotlight.png) |
| ![Offline Lv40 flip during Overdrive](v3_desktop_overdrive_flip.png) | ![CrazyGames Lv34 three stacked rewards above prism storm](v3_mobile_gameplay_storm.png) |
| ![CrazyGames chapter four phase three](v3_desktop_ch4_boss.png) | ![CrazyGames four illustrated rules cards](v3_mobile_rules_modal.png) |
