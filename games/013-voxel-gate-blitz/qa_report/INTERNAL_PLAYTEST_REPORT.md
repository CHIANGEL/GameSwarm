# Voxel Gate Blitz · V2 Round 2 independent certification

**PLAYTEST_CERTIFIED** · 29 December 2026 · **28/28 cells ≥ 8.5** · minimum 8.5 · mean 8.7143 · **0 P0 / 0 P1 / 0 P2 open**

None of the four previously open P2 defects recurred. The slowest qualifying Help return took **69.2 ms**, the slowest Retry took **61.8 ms**, and the slowest ready-event steer reached the display in **33.685 ms**. All 25 rapid Levels taps opened the selector. Both input methods earned three stars on every campaign level across separate sessions.

[Measurements and all level attempts](internal_playtest_v2_r2.json) · [Previous V2 evidence](internal_playtest_v2.json) · [Solver report](solver_report.json) · [Playtest protocol](../../../docs/INTERNAL_PLAYTEST_PROTOCOL.md) · [Difficulty targets](../../../ops/specs/studio_wide_difficulty_and_content_upgrade.md) · [Save guide](../../../docs/SAVE_SYSTEM_GUIDE.md)

## Scorecard

Each cell must reach 8.5 and no P0 or P1 may remain open. Scores are independent judgments for simulated personas.

| Persona | Visual fit | 3s clarity | Controls | Juice | Audio | Haptics | Replay | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 · Impatient newcomer | 8.8 | 9.0 | 8.9 | 8.8 | 8.6 | 8.5 | 8.7 | 8.76 |
| P2 · One-thumb commuter | 8.6 | 8.6 | 8.8 | 8.8 | 8.7 | 9.0 | 8.6 | 8.73 |
| P3 · Audio/visual veteran | 8.7 | 8.5 | 8.7 | 9.1 | 8.9 | 8.7 | 8.6 | 8.74 |
| P4 · Adversarial QA | 8.5 | 8.6 | 8.7 | 8.6 | 8.7 | 8.8 | 8.5 | 8.63 |

- **Newcomer.** The title previews a real gate choice. The sliding hand, moving brackets and first reward at 0.53 s made the first shot easy to understand. Repeating that move on L3 lost power, so the barrel-first cue mattered. The desktop haptics score rests on telemetry.
- **Commuter.** All 64 drags on the guided L1–6 run registered below the captain. The 43 px menu button stayed stable. Charge and upgrade pulses were distinct. Distant barrel labels can crowd the next gate near the horizon, especially on L4. They separated on approach.
- **Veteran.** L1, 6, 12 and 18 showed the progression from a narrow shot to a fan and rapid minigun volleys. The laser on L40 cut through armor with a bright beam and a spray of individual cubes. Dense fire stayed rhythmically varied. The repeated factory props, shared crown silhouettes and generic SODA-BOT label make later encounters less distinctive.
- **Adversarial QA.** Rail clamps, capture loss, blocked storage, rapid resets, menu transitions and background recovery held up. The L40 loss at 1% explained where to aim. Nine out of ten late levels gave the weak strategy no wins, narrowing the appeal for casual replays.

| Title and controls | Chapter 4 with level roles |
|---|---|
| ![Voxel Gate Blitz, Play and a +14 or −2 gate](v2_desktop_title.png) | ![Berry Overdrive, levels 31–40, chapter and campaign stars](v2_desktop_levels_40.png) |

## Build and test conditions

Both `dist/` and `dist-crazygames/` contained the specified **`assets/index-BN215Vrm.js`**, 673,810 bytes, SHA-256 `8da910057c9315ef26952587d81b2cdefa7e00a31fb76468407ee6e5ae029734`. The other files were the 41,533-byte CSS bundle and the 847 / 924-byte HTML entry points. Both used relative assets. Only the platform HTML requested the official v3 SDK. Neither bundle contained the cover. No source edits or rebuilds.

Tested revision `7745a2a0351be393ccf31c4687860fe838a0897b` with the specified shared Playwright, Chromium 131.0.6778.33 and ANGLE SwiftShader on ephemeral loopback HTTP ports under `/blitz/`. Desktop used mouse and keyboard at 1280×720. Portrait used touch at 390×844. Both ran at DPR 1. I adapted the previous temporary probes, collected fresh observations and reviewed the screenshots against all three concept images.

Two shell interruptions during overlapping functional runs stopped the desktop campaign after 23 and 25 completed levels. I retained those checkpoints, repeated unfinished tests in new sessions and excluded unsaved intervals from runtime counts. All isolated timing series completed uninterrupted. Timing results describe this browser and shared host. Physical display latency, speaker output, motor feel and live cloud sync remain unmeasured.

## Retesting the four open defects

Timing columns use milliseconds unless labeled otherwise. Each steering trace, Help trial, retry and pacing run used its own fresh Chromium process with one page. These ran serially on a shared host. Separate functional runs could overlap.

### R1-06 · Steering at first Play

All **6/6 immediate and 6/6 held** ready-event traces met the strict 100 ms display limit. Both locator controls also passed. The previous round missed three of six isolated ready-event starts.

I listened for `stage-ready`, pressed Play with no intentional delay or after 3,200 ms, then dragged (640,480) → (510,480) in four steps at the first playing observation. Ready to down measures the actual delivery of Play. All other columns start at the first trusted pressed move. The independent locator can find Play before the stage signal, which explains its negative offset.

| Start | Ready to down | Animation ID / pipeline | Changed X | Submitted | Displayed |
|---|---:|---:|---:|---:|---:|
| Now 1 | 8.1 | `344dfb05fd13c13d / 0x14a` | 5.830 | 16.635 | 33.470 |
| Now 2 | 8.5 | `a7b872549dafcfb0 / 0x13e` | 2.903 | 15.424 | 32.238 |
| Now 3 | 9.1 | `07fd91e92e8c0684 / 0x149` | 4.038 | 16.380 | 33.258 |
| Now 4 | 6.0 | `31679000f811be03 / 0x140` | 3.313 | 6.093 | 21.025 |
| Now 5 | 8.0 | `347717ac4e0ef1ad / 0x146` | 2.672 | 8.326 | 25.229 |
| Now 6 | 8.3 | `a1e6fa020c377977 / 0x152` | 4.617 | 16.559 | 33.506 |
| Hold 1 | 3209.7 | `1e46ade5c6d799db / 0x20e` | 3.458 | 16.724 | 17.707 |
| Hold 2 | 3209.5 | `4b38d990bc45a2a5 / 0x20a` | 2.579 | 16.718 | 33.685 |
| Hold 3 | 3210.3 | `80e1623608a198bf / 0x20b` | 2.649 | 16.734 | 33.534 |
| Hold 4 | 3211.2 | `5073dd8e6db1c1df / 0x215` | 3.721 | 16.744 | 17.633 |
| Hold 5 | 3208.9 | `dfb49bec7fe221ee / 0x202` | 3.484 | 8.190 | 24.794 |
| Hold 6 | 3209.9 | `a1bfa5ca0928064a / 0x206` | 2.568 | 13.815 | 30.599 |
| Locator | -155.7 | `641a577df1ef8516 / 0x143` | 2.815 | 16.749 | 33.787 |
| Locator hold | 3091.5 | `f63ba713b139ab72 / 0x209` | 4.244 | 16.824 | 34.138 |

I recorded the first negative player X in an observer immediately after the game’s animation callback. I matched its renderer animation ID, animation flow end, commit and compositor submission. In every row the submission ended at the same microsecond as `AnimationFrame::Presentation` and `Display::FrameDisplayed`, with `STATE_PRESENTED_ALL`. Earlier displays of previous submissions never counted. This measures Chromium presentation on SwiftShader.

### R5-04 · L3 and L4 first-loss Retry

The previous 314.5 ms desktop L3 miss did not recur. **6/6** met the 300 ms ceiling on all three measures. Every row started from Play, loaded the specified level and lost without steering. Both levels suggested blasting the gold barrel first. The last two rows repeated the first L3 loss in new browsers.

| Fresh launch | Idle cubes left | Playing DOM | Simulation | Second callback | Drag moves | X after drag |
|---|---:|---:|---:|---:|---:|---:|
| Desktop L3 | 94 | 1.7 | 9.3 | 61.8 | 3 | -1.44 |
| Phone L3 | 93 | 2.2 | 17.8 | 34.0 | 3 | -1.80 |
| Desktop L4 | 110 | 2.1 | 43.0 | 47.3 | 3 | -1.62 |
| Phone L4 | 110 | 3.6 | 17.3 | 33.4 | 3 | -1.91 |
| Desktop L3 repeat | 94 | 1.7 | 4.9 | 57.0 | 3 | -1.44 |
| Phone L3 repeat | 93 | 9.2 | 13.9 | 23.6 | 3 | -1.87 |

The origin was the trusted Retry pointerdown. A mutation observer detected the playing DOM. The first positive elapsed time established simulation readiness. The second animation callback after the click retained the earlier visual proxy. Each immediate follow-up drag produced three moves and negative X.

### R7-01 · First return from Help on phone

On fresh L1 after 0.2 simulation seconds, I tapped ? then × at (348,171). Gap measures delivered release to release. First advance starts at × release and requires **both** elapsed time and frame count to increase. The previous build stalled for 788–884 ms. Here **6/6** in the requested 30–50 ms band resumed in 17.7–69.2 ms, below 150 ms.

| Process | Gap | Elapsed seconds | Frame count | First advance | Close / unwanted Skip / manual Skip |
|---|---:|---:|---:|---:|---:|
| quick2 | 46.3 | 0.2691 → 0.2841 | 17 → 18 | 24.7 | yes / no / yes |
| quick5 | 49.2 | 0.2774 → 0.3087 | 17 → 18 | 44.4 | yes / no / yes |
| quick9 | 46.4 | 0.2647 → 0.2800 | 16 → 17 | 17.7 | yes / no / yes |
| quick12 | 47.5 | 0.2970 → 0.3287 | 17 → 18 | 49.7 | yes / no / yes |
| quick14 | 40.7 | 0.2636 → 0.3136 | 16 → 17 | 69.2 | yes / no / yes |
| quick15 | 38.5 | 0.2600 → 0.2957 | 16 → 17 | 47.4 | yes / no / yes |
| swipe1 | 177.9 | 0.2732 → 0.2871 | 17 → 18 | 16.2 | yes / no / yes |
| swipe5 | 262.4 | 0.2994 → 0.3144 | 17 → 18 | 17.7 | yes / no / yes |

Swipe rows inserted a one- or five-move touch on the backdrop before ×. All 17 trials closed on the first attempt, kept Skip false, accepted another drag and honored a deliberate Skip. The JSON includes 9 extra out-of-range trials with delivered gaps of 18.4–146.6 ms. They do not count toward the six required trials. A synthesized click could still target Skip under the closed dialog. The game canceled it before it affected guidance.

### V2-01 · Rapid Pause → Levels

I opened L9 through the selector, tapped Pause, then tapped the measured center of Levels with one finger. I checked its geometry from panel entry through touch release, the trusted click recipient and the ten-button grid. The rapid group requires both Pause click → Levels down and paused DOM → Levels down to fall within 55–70 ms. The former 30.1 px entry height and lost tap did not recur.

| Qualified taps | All gaps from DOM, ms | Range from click | Height, px | Opened |
|---|---:|---:|---:|---:|
| 1–5 | 58.9, 59.3, 58.4, 58.6, 58.8 | 60.8–61.5 | 43 | 5/5 |
| 6–10 | 57.2, 58.9, 59.8, 58.3, 58.0 | 59.8–61.9 | 43 | 5/5 |
| 11–15 | 59.1, 59.0, 59.4, 59.4, 58.6 | 61.1–61.9 | 43 | 5/5 |
| 16–20 | 56.8, 60.9, 57.5, 56.5, 60.8 | 59.6–63.3 | 43 | 5/5 |
| 21–25 | 58.1, 58.4, 59.2, 59.2, 58.7 | 60.8–61.7 | 43 | 5/5 |
| Settled | 342.4, 342.3, 341.1, 341.5, 343.5 | 343.7–345.4 | 43 | 5/5 |

The five settled controls used a 335 ms delay. All 37 attempts kept the 43 px height and opened the grid, including 7 additional timing samples outside the band. The JSON preserves per-tap event targets and measured intervals.

## First visit and tutorial recovery

I knew the audit goals. For the initial desktop pass I used the visible prompts without steering data. Left, right and repeated sweeps gave **2★ on L1 and 3★ on L2**. L1 saved 3,610 points and resumed L2 via Play. On L3 this pattern missed gold and ended with zero power. On the planned route the first right barrel broke at 1.56 s, the left gate flipped by 3.79 s and power rose from 6 to 14. Returning right breached the 180-voxel wall.

| L1 test | Desktop result | Phone result | Opaque boss frames, desktop / phone |
|---|---:|---:|---:|
| No movement | lost · 6 left | lost · 6 left | 167 / 167 |
| Two late drags | won · 0 left | won · 0 left | 98 / 103 |
| Miss both rescues | lost · 126 left | lost · 126 left | 167 / 167 |
| Take both, stay at rail | lost · 110 left | lost · 112 left | 167 / 169 |
| Take both, aim at boss | won · 0 left | won · 0 left | 69 / 83 |

All **1,357/1,357** sampled active L1 boss frames showed a visible 3/3 at opacity 1. No idle frame earned `bossSwept`. With six outer cubes remaining, the first drag to −2.4 broke three and earned no sweep credit. Dragging right to +2.4 finished in 14.18 s desktop and 14.46 s phone. Missing the first gate and barrel offered a −2 gate at z=35 and a seven-hit barrel at z=56. Taking both restored the upgrade. Resuming aim then won in 12.75 and 13.15 s.

| Rulebook check | Desktop | Phone |
|---|---:|---:|
| Fitting SVG cards / overflow | 4 / 0 | 4 / 0 |
| Identical serialized state, ms | 1,880.0 | 1,858.2 |
| Frozen elapsed seconds / frame | 0.3797 / 16 | 0.4461 / 18 |
| Resume to advance, ms | 14.4 | 18.1 |
| Replay from skipped tutorial and L6 | L1 step 1 | L1 step 1 |

The cards illustrate aiming and zero-power loss, changing dividers and arithmetic, weapon upgrades, and clearing all cubes before the boss arrives. Replay cleared Skip. The L5 split moved from −1.10 to +2.282 and awarded +12. Eight offsets up to ±0.08 near each of the L2, L5 and L6 seams kept the blue side. The near gate values stayed readable at either rail. The L6 minigun upgrade kept +5 and −6 visible.

| Portrait rulebook | BLITZ crossing |
|---|---|
| ![Four SVG rules cards with both loss conditions and Replay Tutorial](v2_mobile_rules.png) | ![Blue +12 expanded across the track, with values above the player](v2_mobile_crossing.png) |

## Campaign and difficulty

The selector launched **80/80** requested levels. Each viewport showed four chapters of ten with eight HARD, four BLITZ and four BOSS badges, matching HUD tags, and counters out of 30 and 120. All 216 checked text ranges fit. The title Tab cycle reached only sound, haptics, Play, Endless, Levels and How to Play.

The main desktop series used nine sessions and trusted mouse movement following the solver's 15 Hz target changes. I used the debug bridge for level entry between groups, Next for sequential wins, a sustained left hold through L19's last moving multiplier and live aiming at remaining boss columns. The phone campaign used reactive touch at y=739 or 780 on L1–6, then route-guided drags at y=762. All 40 levels earned 3★ on both viewports. These results combine multiple saves.

**45 recorded phone attempts** include repeats of L4 and L6. Phone losses occurred on L10, L20 and L31. The first L10 and L20 approaches reached zero power with a tier-1 gun. Both retries reached tier 3 and won. L31 recovered from a tier-1 loss with a tier-4 win. Separate veteran play on L40 finished with 118 power and five cubes remaining at tier 3. The 0.9774% remaining health rounded to a useful 1% hint. Tier 4 cleared all 360 on desktop and phone, with 155 and 163 power in the campaign series.

| Chapter | Encounter | Voxels | Size in game units | Stars |
|---|---:|---:|---:|---:|
| Citrus Skyway | L10 · Citrus Crusher | 190 | 6.24 × 6.72 × 1.44 | 3★ |
| Sunset Foundry | L20 · Foundry Enforcer | 250 | 6.90 × 7.36 × 1.38 | 3★ |
| Tangerine Reactor | L30 · Reactor Goliath | 320 | 7.05 × 8.46 × 1.41 | 3★ |
| Berry Overdrive | L40 · Solar Sovereign | 360 | 7.14 × 8.40 × 1.26 | 3★ |

The next table shows selected desktop wins. Broken counts include corridor targets. All levels and phone attempts are in the JSON.

| Level | Role | Barrels / flips | Tier | Power | Broken | Stars |
|---|---:|---:|---:|---:|---:|---:|
| L1 · First Fizz | NORMAL | 1 / 1 | 2 | 15 | 205 | 3 |
| L2 · Cherry Fork | NORMAL | 1 / 0 | 2 | 32 | 208 | 3 |
| L3 · Gold Rush | NORMAL | 1 / 1 | 2 | 14 | 202 | 3 |
| L4 · Lemon Lock | HARD | 2 / 2 | 2 | 45 | 241 | 3 |
| L5 · Rainbow Rush | BLITZ | 2 / 2 | 2 | 47 | 418 | 3 |
| L6 · Sunset Squeeze | NORMAL | 1 / 1 | 3 | 35 | 388 | 3 |
| L10 · Citrus Citadel | BOSS | 2 / 2 | 3 | 62 | 456 | 3 |
| L12 · Swing Shift | NORMAL | 2 / 1 | 2 | 66 | 475 | 3 |
| L14 · Half and Half | HARD | 2 / 3 | 3 | 135 | 594 | 3 |
| L15 · Furnace Party | BLITZ | 2 / 2 | 3 | 93 | 469 | 3 |
| L16 · Hammer Time | NORMAL | 2 / 2 | 3 | 114 | 592 | 3 |
| L17 · Twin Rivets | NORMAL | 1 / 1 | 3 | 63 | 489 | 3 |
| L18 · Skyline Shuffle | NORMAL | 3 / 2 | 3 | 101 | 548 | 3 |
| L19 · Overpressure | HARD | 3 / 2 | 3 | 117 | 531 | 3 |
| L20 · Iron Works | BOSS | 3 / 3 | 3 | 156 | 538 | 3 |
| L24 · Beam Splitter | HARD | 2 / 2 | 4 | 118 | 546 | 3 |
| L29 · Critical Mass | HARD | 3 / 2 | 4 | 105 | 542 | 3 |
| L30 · Reactor Core | BOSS | 4 / 1 | 4 | 190 | 619 | 3 |
| L34 · Violet Vise | HARD | 3 / 3 | 4 | 105 | 578 | 3 |
| L39 · Eclipse Engine | HARD | 3 / 4 | 4 | 150 | 589 | 3 |
| L40 · Throne of the Sun | BOSS | 3 / 4 | 4 | 155 | 683 | 3 |

| L4 · Lemon Lock | L40 · Solar Sovereign |
|---|---|
| ![Gold first, then a +2 and −7 gate](v2_desktop_hard_lv4.png) | ![Crowned boss, laser, drones and breaking blocks under a violet sky](v2_desktop_boss_lv40.png) |

### Independent solver audit

An unchanged copy of `scripts/solve_levels.mjs` and `src/core/` ran outside the repository. The 76,193-byte report matched the checked-in file byte for byte, SHA-256 `4f9660638f52f3959bf62279ed79d2785608e31942bc97c94e4c37ec3fa4355d`. A separate decoder replayed the target changes in fresh simulations. All 120 solutions won 3★ and matched the reported margins. The smallest was 14.75% on L19.

| Hz | Replay wins | Idle losses | Authored bad-path losses | L3 barrel-only / gate-only |
|---|---:|---:|---:|---|
| 30 | 40/40 | 40/40 | 40/40 | lost / lost |
| 60 | 40/40 | 40/40 | 40/40 | lost / lost |
| 120 | 40/40 | 40/40 | 40/40 | lost / lost |

**20,000 simulations**, 250 per strategy per level, seed 83984403, **zero errors and zero softlocks**. These rates describe bots with different planning, steering noise and reaction times. Human completion rates remain unknown.

| Band | Runs per strategy | Weak / target | Smart / target | Result |
|---|---:|---:|---:|---|
| L1–2 | 500 | 98.20% / ≥70% | 100% / 100% | Pass |
| L3–10 | 2,000 | 33.85% / 25–55% | 98.40% / 85–100% | Pass |
| L11–30 | 5,000 | 13.68% / 10–35% | 93.26% / 75–95% | Pass |
| L31–40 | 2,500 | 6.84% / <20% | 84.92% / 65–90% | Pass |

L3 split at 34.4% versus 100%. L4 HARD dropped to 0% versus 94.8% and L5 BLITZ gave both strategies 100%. All 171 late weak wins came on L35. Smart play bottomed out at 67.2% on L39. Outside warmups and BLITZ, the highest weak rate was 55.2% on L6.

## Saves and portal packaging

| Bundle | Raw bytes / files | Errors / warnings | SDK | Live adapter | L1 score, desktop / phone | Reload → Play |
|---|---:|---:|---:|---:|---:|---:|
| `dist/` | 716,190 / 3 | 0 / 0 | 6/6 | local | 4045 / 4040 | L2 / L2 |
| `dist-crazygames/` | 716,267 / 3 | 0 / 0 | 6/6 | crazygames | 4045 / 4040 | L2 / L2 |

I ran `python3 qa/check_bundle.py` in offline and CrazyGames modes and the shared `qa/test_persistence.mjs --dir` on each bundle. The six checks covered level and preference reload, origin isolation and reset, malformed JSON, sandboxed storage failure, delayed cloud hydration and write, and disabled data fallback.

Each three-star save test wrote a leading 3 and 39 zeros to `starsCompact`, set both current and highest unlocked level to 2 and marked the tutorial complete. All four reloads kept the same save, Chapter 1 at 3/30, the other chapters at 0/30 and campaign at 3/120. Back → Play entered L2. A Playwright route supplied the v3 SDK with a sessionStorage-backed data mock. Platform data matched the local backup. Endless separately carried 4,670 points into Wave 2. Reload retained `endlessBest=4670` with zero campaign stars.

[GAME_META.json](../GAME_META.json) names 40 levels and the correct [cover](../cover.jpg). The 1280×720 JPEG weighs 128,329 bytes. The cover and actual opening screen share the voxel captain, gold barrel, luminous boss and +14/−2 choice. The title hugs the left edge of the cover, so a tight portal crop could trim it. The metadata retains its pre-audit pending status under the QA-only scope.

## Audio and haptics

First Play unlocked the native context in 44.7 ms on desktop and 28.6 ms on phone. Twelve guided runs produced 2,712 cues across all four weapons. The output tap sampled overlapping 32,768-sample windows at 44.1 kHz. Peak amplitude was **0.3803** across 5,287 guided windows and 0.3655 across another 195 windows for three L14 losses. Longest poll gaps of 227.2 and 304.6 ms stayed below the 743 ms window. No full-scale samples were detected. Peak cue gain was 0.22 and maximum logged root was 1,046.5 Hz.

| Family | Events | Pairs | Rises | Register changes | Fresh streaks | Wraps | Repeats / unexplained drops |
|---|---:|---:|---:|---:|---:|---:|---:|
| Gate ticks | 221 | 209 | 191 | 3 | 12 | 3 | 0 / 0 |
| Wall and boss breaks | 781 | 769 | 669 | 18 | 4 | 78 | 0 / 0 |

**54/54 suppression windows passed.** I checked the native audio clock and unmuted log entries during active fire, synchronous and microtask mute sequences, and injected blur, hidden and pagehide events. The probes sampled 3,613 observations plus 453 during the six queued L14 losses. All six pending timers cleared. All windows recovered with fresh cues. The only vibrations during cuts were 14 foreground pulses with sound alone muted.

| Suppression | Windows | Shortest, ms | Clock changes | Live cues | Pulses | Recovered |
|---|---:|---:|---:|---:|---:|---:|
| Background during fire | 6 | 912.2 | 0 | 0 | 0 | 6 |
| Sync user mute | 12 | 360.1 | 0 | 0 | 4 | 12 |
| Sync background | 6 | 360.3 | 0 | 0 | 0 | 6 |
| Microtask user mute | 12 | 360.3 | 0 | 0 | 10 | 12 |
| Microtask background | 12 | 360.3 | 0 | 0 | 0 | 12 |
| Queued L14 loss | 6 | 727.6 | 0 | 0 | 0 | 6 |

| Vibration sample | API calls matched | Pairs ≥40 ms | Minimum quiet gap | Peak UI pulses in 1 s |
|---|---:|---:|---:|---:|
| Phone, feedback suite | 436/436 | 432/432 | 50.0 ms | 7 |
| All seven feedback pages, including phone | 966/966 | 959/959 | 40.9 ms | 7 |
| Additional phone campaign and pacing probes | API only | 2,638/2,638 | 40.8 ms | — |

The gap starts after the entire previous pattern including rests. Recorded patterns in ms were tap [10], charge [12,24,14], hit [15], combo [18,22,26], evolve [20,28,34], win [25,45,55] and fail [40,30,40]. Each viewport received 80 trusted rapid sound taps. With both settings disabled, there were no cues or pulses. Both resumed when enabled.

## Controls and frame pacing

Blocked local storage fell back to memory on both screens. All 32 checkpoints matched. A drag from center to 86%, then 14% and back to center counted one drag, three moves, two clamps and two reversals. Lost capture or touch cancellation, blur and two blocked drags counted four cancellations. Restart, load, reset, campaign, Endless and tutorial replay cleared the counters. A → Right → Left → D produced three reversals. Each viewport handled 16 rapid taps, five pause cycles and 25 restarts. A desktop resize to 1920×810 and back left the HUD intact. In the separate feedback suite, one extra L6 desktop drag landed on the result screen 8.4 ms after the win cue. All 19 prior drags registered.

| Run | Frames | p50 / p95 | Worst gap | At sim second | Tier changes | Nearby shifts | Stars |
|---|---:|---:|---:|---:|---:|---:|---:|
| Phone L5 | 489 | 33.3 / 50.0 | 116.7 | 3.07 | 1 | 0 | 3 |
| Desktop L1 | 381 | 33.3 / 33.4 | 83.3 | 1.13 | 1 | 0 | 3 |
| Desktop L40 | 879 | 16.7 / 50.0 | 83.4 | 12.30 | 2 | 0 | 3 |

No screenshot or tracing work ran in these three pacing tests. Worst gaps use browser animation timestamps from simulation second 1 until 50 ms before the finish. The bridge supplied trailing p50/p95 values. Layout shifts were checked within ±500 ms of tier changes. All three worst gaps stayed below 200 ms.

The 32 monitored WebGL pages recorded **zero** `readPixels` or `getBufferSubData` calls and **zero** monitored creations, shader compiles or links after Play. This covers calls at the WebGL interface. Across 85 recorded page sessions and 273 counted HTTP responses there were **zero** console errors, warnings, page errors or HTTP responses ≥400. Counts exclude the shared persistence suite and the intercepted SDK URL.

## Regression register

The [previous V2 audit](internal_playtest_v2.json) rejected the earlier build with 25/28 passing cells and four P2 findings. Controls now clear the floor for all four personas. This round used the supplied compiled output without changing the game.

| ID | Severity | V2 R1 → R2 | Retest |
|---|---:|---:|---:|
| R1-01 | P1 | Closed → Closed | Missed targets recovered. Fully opaque 3/3, no free idle credit, two late wins. |
| R1-02 | P1 | Closed → Closed | Both losses illustrated. Four SVG cards, full freeze, resume and replay. |
| R1-03 | P2 | Closed → Closed | Zero adjacent repeats in 209 tick and 769 break comparisons. |
| R1-04 | P2 | Closed → Closed | 432/432 phone intervals passed in the dedicated feedback suite. |
| R1-05 | P2 | Closed → Closed | Near gate values cleared both rails and the L6 minigun upgrade. |
| R1-06 | P2 | Open → Closed | 12/12 event displays and 2/2 locator controls below 100 ms. Three pacing runs passed. |
| R1-07 | P2 | Closed → Closed | 32/32 gesture checkpoints and reset boundaries matched. |
| R5-01 | P2 | Closed → Closed | 54/54 native clock holds and recoveries, including six queued losses. |
| R5-02 | P2 | Closed → Closed | Only the six visible title buttons took focus. |
| R5-03 | P2 | Closed → Closed | 17/17 first closes, including both backdrop swipes. |
| R5-04 | P2 | Open → Closed | 6/6 isolated retries under 300 ms. All six follow-up drags steered. |
| R6-01 | P1 | Closed → Closed | Zero accidental Skips and 17 intentional Skips. |
| R7-01 | P2 | Open → Closed | 6/6 qualifying first closes resumed under 150 ms. |
| V2-01 | P2 | Open → Closed | 25/25 rapid and 5/5 settled. Stable 43 px height. |

The original findings and intermediate retests remain in the archived V1 records for [round 1](internal_playtest_r1.json), [2](internal_playtest_r2.json), [3](internal_playtest_r3.json), [4](internal_playtest_r4.json), [5](internal_playtest_r5.json), [6](internal_playtest_r6.json) and [7](internal_playtest_r7.json).
