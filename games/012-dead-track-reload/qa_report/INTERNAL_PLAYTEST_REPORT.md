# Dead-Track Reload · v3.0 · Round 3 independent playtest

**PLAYTEST_CERTIFIED** · 2026-12-29 · **28/28 ≥ 8.5** · minimum **8.5** · mean **8.736** · **P0 0 · P1 0 · P2 1**

Both official targets ran the same 722,311-byte `index-BiNFTQyk.js` (SHA-256 `4670b376439c035ab50b0332006da0b54d106c3d533cea9c3a5db200f1a93bd9`). The original launch and replay hitch did not recur in 20 isolated runs. All four Lv21 losses named the actual evolved weapon, power and missed upgrade. Across the game pages there were **0 console errors, 0 page errors, 0 failed requests and 0 HTTP errors**.

[Machine-readable evidence](cert_result.json) includes per-run timings, input paths, screenshots by hash, pitch samples, haptic comparisons and the gate checks.

## Findings and disposition

| ID | Earlier failure and change under test | Round 3 evidence | Status |
|---|---|---|---|
| V3-01 · P1 | Round 1 coach hitches improved, but Round 2 still hitched entering play and replay. This build prepaints the dashboard, rules and moving guide before accepting input. | No stall ≥550 ms or adjacent pair >50.5 ms, including the first unit of travel. Layout stayed flat. See all 20 runs below. | Closed |
| V3-02 · P2 | Portrait gate approach clipped the left ring. The clamp now allows for the cyan inset and peak expansion. | Both mobile runs at z=65–66 showed intact rings. Minimum measured left edge over the entire gate beat was 4.243 px. The full-expansion bound stayed ≥4.010 px. No seam. | Closed |
| V3-03 · P2 | Lv10 reward text used to intersect the boss HUD. Callouts now sit beside or below the bar. | With prism 3, 2× Overdrive and the weak-lane bar live near z=316, desktop caption ink began at x=1010 vs bar right x=973. Portrait ink began at y=206 vs bar bottom y=177.27. Both targets matched. | Closed |
| R2-04 · P2 | Generic gate advice after evolving twice. The coach now uses the actual loadout and gate lane. | Four matching rendered loss tips and four successful retries. See reproduction below. | Closed |
| R1-01 · P1 | Background input could release a system pause. | 12/12 locked with zero play, audio or vibration drift. Foreground required explicit resume. | Closed |
| R3-01 · P2 | On desktop Lv40 around z=190, firing left through the second prism can trigger three callouts together. | The left edge of RICOCHET! comes very close to the score or Overdrive pill. The word remains readable. Leave a little more horizontal space for this stack. [Captured frame](v3_desktop_overdrive_flip.png) | Open, cosmetic |

## Four simulated player perspectives

| Persona | Visual fit | 3 s clarity | Controls | Animation | Audio | Haptics | Replay |
|---|---:|---:|---:|---:|---:|---:|---:|
| New player | 8.8 | 8.9 | 9.1 | 8.9 | 8.7 | 8.6 | 8.7 |
| Mobile commuter | 8.6 | 8.6 | 9.0 | 8.8 | 8.7 | 8.6 | 8.6 |
| Audiovisual veteran | 8.5 | 8.6 | 8.9 | 9.1 | 8.8 | 8.7 | 8.6 |
| Adversarial QA | 8.6 | 8.6 | 8.9 | 8.7 | 8.7 | 8.7 | 8.6 |

- **New player.** The title explicitly says auto-fire is on, and PLAY is the largest control. The lane arrows and moving hand made the first dodge clear even with a crowd in the spotlight. The four beats taught steering, holding, breaking a prism and melting a boss. Lv3 demanded earlier lane choices than the two warmups.
- **Mobile commuter.** One thumb can cross two lanes and reverse without touching the top controls. All four cards fit without scrolling. Distant weapon placards are small at 390 px, and the top information stack takes substantial space. The road and the lower steering area stayed usable. Both mobile Lv21 retries cleared with a hit and one star, leaving a reason to improve.
- **Audiovisual veteran.** The flash, flying casings, branching prism arcs and changing weak lane held up through Lv40. The close-packed Lv40 callouts earn the lowest visual score. The early combo pitch climbs clearly in the audio log. Very high combos settle into a narrower, high register. The control loop stays readable during bursts.
- **Adversarial QA.** Spam, offscreen drags, touch cancellation, storage denial and early focus events left play recoverable. The revised Lv21 diagnosis offers a specific next attempt. The isolated Lv34 outlier below and a denser late-game HUD kept the scores conservative.

Scores are independent judgments of the observed H5 sessions. The mobile profile emulates touch in Chromium. Audio and haptic scores use real Web Audio output samples and the browser vibration API. Hardware vibration strength, loudspeaker quality and long-term retention remain unmeasured.

## Test setup and preflight

Playwright ran Chromium **131.0.6778.33**, ANGLE / Vulkan SwiftShader (Subzero), DPR 1. **offline** denotes `dist/`, **crazy** denotes `dist-crazygames/`, **D** is 1280×720 mouse and **M** is 390×844 with both isMobile and hasTouch. The live tests served the existing builds over loopback HTTP. The CrazyGames SDK script was fulfilled locally with empty JavaScript for gameplay. The official persistence suite separately exercised its SDK mocks. No live CrazyGames account was used.

| Check | Offline | CrazyGames |
|---|---:|---:|
| check_bundle.py | 0 errors, 0 warnings | 0 errors, 0 warnings |
| test_persistence.mjs | 6/6 | 6/6 |
| HTML + JavaScript, bytes | 758,047 | 758,122 |

The cover is 1280×720. `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` exited 0 with pipefail. The [solver report](solver_report.json) records 40/40 collision-free three-star routes, zero deadlocks, 280 multi-rate replays including 30/60/120 Hz, 12 Endless waves and 20,000 policy runs. All four bands passed.

| Levels | Weak win rate | Smart win rate |
|---|---:|---:|
| Lv 1-2 | 90.60% | 100.00% |
| Lv 3-10 | 43.55% | 99.95% |
| Lv 11-30 | 21.26% | 89.72% |
| Lv 31-40 | 16.08% | 75.76% |

## V3-01 launch and live frame pacing

Each row comes from a new Chromium process, a fresh profile and one page. The runs were serial. No screenshots, tracing, analyser or extra browser workload from this audit ran during timing. Playwright used real PLAY or Replay Tutorial input. Direct level selection used the debug bridge, followed by trusted mouse clicks or taps. For Replay I loaded Lv3, drove beyond z=5, opened the rules, then pressed Replay Tutorial. The independent z86 run started from cold PLAY and ended at the first z ≥ 86 sample.

The observer ran before activation. The first interval spans the prior rAF to the first active rAF, including zero-distance frames. Entry and spotlight columns show sample count / maximum interval in ms at z=0–1 and z=15–75. The latter applies to the Lv1 coach. Stalls count intervals ≥550 ms. Chains count adjacent pairs both >50.5 ms. Layout deltas use CDP Performance.LayoutCount, beginning on the second live rAF and sampled again near z=1, z=75 and 98.5% progress or z=85. Result panels are excluded.

| Build | Route | Frames | Entry | Spotlight | p50 / p95 / max ms | Stalls / chains | Δ layout | Shots |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| offline-D | z86 | 513 | 14 / 33.4 | 330 / 16.8 | 16.7 / 16.8 / 33.4 | 0 / 0 | 0 | 104 (partial) |
| offline-D | cold | 1100 | 14 / 33.4 | 329 / 33.4 | 16.7 / 16.7 / 33.4 | 0 / 0 | 0 | 332 |
| offline-D | replay | 1101 | 15 / 16.7 | 329 / 33.4 | 16.7 / 16.7 / 33.4 | 0 / 0 | 0 | 332 |
| offline-D | 34 | 1738 | 2 / 33.3 | — | 16.7 / 16.8 / 33.3 | 0 / 0 | 0 | 834 |
| offline-D | 40 | 1866 | 4 / 16.7 | — | 16.7 / 16.7 / 33.3 | 0 / 0 | 0 | 888 |
| offline-M | z86 | 516 | 15 / 16.8 | 331 / 16.8 | 16.7 / 16.8 / 16.8 | 0 / 0 | 0 | 104 (partial) |
| offline-M | cold | 1103 | 15 / 16.8 | 330 / 33.3 | 16.7 / 16.7 / 33.3 | 0 / 0 | 0 | 333 |
| offline-M | replay | 1104 | 15 / 16.8 | 331 / 16.8 | 16.7 / 16.8 / 16.8 | 0 / 0 | 0 | 333 |
| offline-M | 34 | 1739 | 4 / 16.7 | — | 16.7 / 16.7 / 16.8 | 0 / 0 | 0 | 832 |
| offline-M | 40 | 1866 | 3 / 33.2 | — | 16.7 / 16.8 / 33.4 | 0 / 0 | 0 | 888 |
| crazy-D | z86 | 510 | 13 / 33.3 | 330 / 16.8 | 16.7 / 16.8 / 33.4 | 0 / 0 | 0 | 104 (partial) |
| crazy-D | cold | 1101 | 14 / 33.3 | 330 / 16.8 | 16.7 / 16.8 / 33.3 | 0 / 0 | 0 | 332 |
| crazy-D | replay | 1102 | 15 / 16.8 | 330 / 16.8 | 16.7 / 16.8 / 16.8 | 0 / 0 | 0 | 332 |
| crazy-D | 34 | 1736 | 3 / 33.3 | — | 16.7 / 16.8 / 66.6 | 0 / 0 | 0 | 834 |
| crazy-D | 40 | 1866 | 3 / 33.3 | — | 16.7 / 16.7 / 33.4 | 0 / 0 | 0 | 888 |
| crazy-M | z86 | 516 | 16 / 16.7 | 331 / 16.8 | 16.7 / 16.8 / 16.8 | 0 / 0 | 0 | 103 (partial) |
| crazy-M | cold | 1104 | 16 / 16.7 | 331 / 16.8 | 16.7 / 16.7 / 16.8 | 0 / 0 | 0 | 333 |
| crazy-M | replay | 1104 | 15 / 16.7 | 331 / 16.8 | 16.7 / 16.7 / 16.8 | 0 / 0 | 0 | 333 |
| crazy-M | 34 | 1738 | 4 / 16.7 | — | 16.7 / 16.8 / 33.4 | 0 / 0 | 0 | 832 |
| crazy-M | 40 | 1868 | 4 / 16.7 | — | 16.7 / 16.8 / 33.3 | 0 / 0 | 0 | 888 |

Across 25,291 live intervals, 177 were in the first unit of the Lv1 launches and 3963 were in their spotlight windows. The longest spotlight interval was 33.4 ms. The highest wall-clock callback gap was 69.5 ms with 0 consecutive pairs. crazy-D Lv34 recorded 66.6 ms at z=323.624.

The eight complete guided runs fired 332–333 rounds, with first reward at 0.2833 s of simulation. The largest measured interval between shot-count advances was 0.1333 s. No active rAF reported auto-fire disabled. These are route-specific counts. Steering early or skipping the time-slowing coach changes the total. The solver's separate uncoached Lv1 route logged 315 shots and its instant-response tutorial logged 317.

## Controls, coaching and independent playthroughs

The separate instrumented sessions ran configurations in parallel. Real pointer and touch input steered the vehicle. The debug bridge selected nonadjacent tracks and exposed state. Guided Lv1 used drags in response to coach prompts. Later levels used lane taps timed from solver routes. I moved the Lv12 center input from tick 200 to 196 and deliberately shortened the Lv21 route for the loss test. Browser clears measure executable routes and input response. The solver separately measures decision quality.

Each configuration cleared **1–6, 10, 11, 21, 30, 34, 39 and 40** and reached **Endless Wave 4** from the Lv40 result. Both offline sizes also cleared 12 and 18. CrazyGames desktop cleared 15–17 and mobile cleared 19–20. The main run used PLAY and NEXT through Lv6. No combat buttons, fire commands, forced state edits or clock shortcuts were used. Both desktop profiles also passed D, Right, A and Left. Lane-third taps landed 0→1→2→1→0. Continuous forward and reverse drags traversed the same lane sequence. There were zero reported mis-taps and zero wrong landing lanes.

**R2-04 reproduction.** Enter Lv21. At 20 Hz ticks 48, 80, 88, 128, 176, 224 and 240 steer left, right, left, center, right, left and center, then stay centered. This misses the right LV.4 gate at z=285. The boss ram occurred after 551 shots with T3, power 6, one prism and 88 boss HP left. On all four pages the visible fail panel and debug state agreed.

> Boss armor held at HYPER MINIGUN (PWR ×6)! Pump the right LV.4 gate for PWR and shatter prisms for 2× Overdrive!

On RETRY, take the right gate, shatter three prisms and finish with T4 PLASMA GATLING. Latency runs from issuing the real click or tap to observing playing on the next rAF. The last two columns cover the main instrumented session for each configuration.

| Profile | Retry ms | T4 power / prisms | Lv21 stars | Wave | Gate ring left min px | Rich 2 s events | Native pulses |
|---|---:|---:|---:|---:|---:|---:|---:|
| offline-D | 25.797 | 10 / 3 | 3 | 4 | 255.646 | 78 | 2801 |
| offline-M | 58.433 | 10 / 3 | 1 | 4 | 4.791 | 84 | 2820 |
| crazy-D | 21.646 | 9 / 3 | 3 | 4 | 241.268 | 80 | 2794 |
| crazy-M | 60.642 | 10 / 3 | 1 | 4 | 4.243 | 84 | 2834 |

**Coach and rules.** Across all four Lv1 beats the dark mask was rgba(8,12,22,0.56), with gold and cyan rings changing opacity and scale. In the offline mobile first beat the hand moved 117 px horizontally and the dashed strip shifted about 20 px. The hold gesture pressed in place. Captures about 200 ms apart showed the moving hand, lane chevrons, flashes, debris and the expanding Overdrive ring. During the portrait gate approach the four veil rectangles met the cutout with 0 px edge discrepancy. Neither edge capture had bright cyan or gold in the first four columns. Full-expansion clearance used the measured center and radius with the cyan inset and maximum 1.15 scale.

One tap skipped the guide. The four illustrated cards fit both viewports with zero scroll overflow. Opening the rules moved focus to Close and froze z, time, HP and shots. Escape returned focus to the question mark. Resume restored play, and Replay Tutorial restored the first dodge from Lv3. The red gate, barrel chain, weak lane, Stalker and Brute cues all flashed while the car advanced. No first-encounter cue blocked steering.

**Background and storage.** Each profile received blur, hidden followed by early focus, and pagehide followed by early focus. While backgrounded I sent Space, Enter, Escape, D, a Resume click or tap and lane input. All twelve cases had zero change in distance, clock, HP, lane, shots, sound starts and positive vibrations. Sound suspended and the master disconnected. Foregrounding alone kept play paused. Sound-off generated zero audible starts, and haptics-off generated zero vibration calls. Play recovered after each toggle. Injecting a localStorage SecurityError on reload selected memory storage and allowed PLAY in all four profiles.

## Fire, feedback and stability

**Continuous fire.** Lv1 began at 8.5 rounds/s and reached 35.88 rounds/s. The separate drag runs fired 342–344 rounds each, with a maximum observed gap of 0.150 simulation seconds including capture overhead. Lv40 produced 888 shots and three boss phases in all four instrumented clears. The gold prism barrage gave way to cyan Gatling tracers and a moving weak lane. The paired shots showed hit flashes, lateral camera movement, casing ejection and debris. The camera shake amplitude was not separately calibrated.

**Web Audio.** The first gesture unlocked a running context on each page. A parallel analyser on the master sampled 16,384 values every 100 ms. I observed native buffer source connections and starts, and drained the rolling log every 550 ms. Across the instrumented passes there were 44,029 source starts and 18,060 analyser reads. All four main sessions used **16 distinct voice gains** and reached 16 concurrent voices. The maximum logged event gain was **0.57**. The observed absolute master peak was **0.576833**, below 0.92, with no sampled clipping.

- In each Lv3 two-second burst, 75 events included 33 automatic shots, three gate charges, a flip, 21 kills, ricochet and Overdrive. In offline portrait, charge notes rose 771 → 866 → 1,035 Hz and combo 10–13 kills rose 451 → 536 → 602 → 669 Hz.
- In Endless the selected two-second windows held 78–84 events, including 32–35 automatic shots, five gate charges, one flip, 16 zombie kills, two barrel explosions and two Overdrive starts. The densest two seconds of any type held 95 events. Full counts, frequencies and timestamps are in the JSON.

**Haptics.** The observer passed each call through to the native API. 13,380 positive calls matched 13,380 log entries in order and waveform, with zero mismatches and zero rejected calls. Minimum inter-call gap was **80.0 ms**. No pair was ≤5 ms or below 65 ms. Twelve event classes included recoil [6], flip [14,18,26], evolution [18,20,32], Overdrive [14,16,24,16,30], boss explosion [30,20,45], win [25,45,55] and failure [40,30,40]. Durations are in ms.

**Resource checks.** Separate desktop offline and portrait CrazyGames loops covered 24 level and rules switches with real Escape input, then 180 rendered cycles using the debug bridge. One supplemental portrait stress run received SIGTERM and was rerun to completion. The completed cycles held one document, 59 listeners, five canvases and stable DOM counts per page. No lost WebGL context was observed. Post-GC heap usage rose modestly. Further portrait tests ran 720 offline switches and 960 CrazyGames switches in batches. Between 240 and 960 switches on CrazyGames, used heap rose 6,424,696 → 6,656,452 bytes. The code category grew by 216,852 bytes, while object count held at 24,445, closures at 6,210 and DOM nodes at 5,425. The sample shows no accumulating game objects. It cannot exclude every long-session leak.

## Captures

The pixel scan found **0 exact #83FFE7 pixels in 128 full-resolution captures**. The six retained images match the frame hashes in [cert_result.json](cert_result.json). The transient comparison frames were held in memory. A capture's recorded z is the request position and the compositor can finish on a later frame.

| Desktop | Portrait |
|---|---|
| ![First dodge, mouse](v3_desktop_lv1_spotlight.png) | ![First dodge, touch](v3_mobile_lv1_spotlight.png) |
| ![Lv40 three simultaneous rewards](v3_desktop_overdrive_flip.png) | ![Lv40 prism and Gatling](v3_mobile_gameplay_storm.png) |
| ![Lv40 third boss phase](v3_desktop_ch4_boss.png) | ![CrazyGames four-card rule book](v3_mobile_rules_modal.png) |
