# Firefly Canals · Independent Round 1 H5 playtest

**NEEDS_REWORK · 7.33/10 · 0 P0 · 5 P1 · 11 P2**

28 December 2026 UTC · game/005-firefly-canals · HEAD `d585a2d` at test start

**Withhold `PLAYTEST_CERTIFIED` and `merge_ready`.** All 28 ratings fell below the required 8.5. Five serious issues independently block certification. First fix the lost fast undo, the hint that sends players back into a loss, and the missing campaign resume. On a phone the thumb can hide the answer while a choice is still reversible. Later the game asks players to commit to a charm without showing what it does.

The build was playable to the end. A continuous 390×844 run cleared all 20 Nights with 177 bridge taps, 20 advances including Replay, and four charm picks. There were **zero console errors, page exceptions, failed requests or HTTP errors** across all recorded runs. Those passes establish reachability and stability. The assisted run gives no estimate of a new player's win rate.

## Scorecard

Each persona rates the same seven dimensions on a 1.0–10.0 scale. Averages use equal weights and round once to two decimals. P1–P4 in the first column identify players. Severity appears separately in the findings.

| Persona | Visual & market fit | 3s clarity | Tactile controls | Juice & animation | Audio & telemetry | Haptics & telemetry | Fun & replay | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 · Impatient newcomer | 8.4 | 7.2 | 8.2 | 7.8 | 7.9 | 7.8 | 6.5 | **7.69** |
| P2 · One-handed commuter | 7.8 | 7.0 | 6.3 | 7.4 | 7.6 | 6.6 | 7.1 | **7.11** |
| P3 · Audiovisual enthusiast | 7.8 | 6.8 | 7.3 | 7.1 | 8.0 | 7.9 | 7.2 | **7.44** |
| P4 · Adversarial tester | 7.6 | 6.0 | 8.0 | 7.4 | 7.9 | 6.4 | 6.2 | **7.07** |
| **Mean** | **7.90** | **6.75** | **7.45** | **7.43** | **7.85** | **7.18** | **6.75** | **7.33** |

## What the players encountered

**P1 · Desktop, fresh browser.** The [opening frame](r1_p1_night1_open.png) at about 0.4 s has a readable silhouette, a friendly face, strong bridge colors and a yellow dashed route. I could identify a first move without instructions. The route teaches direction better than the reason to delay multiplication. I clicked the purple ×2 sign at (806,415) as required, then dragged through +2, +2, +3. The lit cottages and checked bridges look successful until the [dizzy otter and 11/13](r1_p1_night1_wrong.png) appear. Undo followed by the only available bridge failed again. Retry and a continuous left-first drag gave [18/13](r1_p1_night1_win.png). Clicking the [preview bubble](r1_p1_night2_preview.png) and four signs gave [28/19](r1_p1_night2_win.png). Dragging three spans then clicking three signs gave [44/29](r1_p1_night3_win.png). The [charm picker](r1_p1_night3_charm.png) was the first screen where I could see where to click and could no longer predict what the click would buy.

**P2 · Portrait, right thumb.** One continuous curved touch per Night cleared 1–6, scoring 18/13, 28/19, 44/29, 82/40, 100/57 and [142/69](r1_p2_mobile_win6.png). I took Clover Compass at the [first choice](r1_p2_mobile_charm.png) and opened the second picker. The [bottom dock](r1_p2_mobile_night1.png) and Undo/Hint at (295,804)/(353,804), radius 24 px, were easy to acquire. Taps at (324,804) and (195,808) correctly did nothing. The drag from y=621 to the top junction near y=215 requires a long reach. The visible number disappeared behind the simulated thumb well before the branch committed. A fast correction often left the boat far from my finger.

**P3 · Desktop and portrait.** Each profile lost N1 on purpose, undid, reset, and won N1/6/12/18 at 18/13, 94/69, 153/104 and 258/165. Each used 45 trusted inputs, including three picker choices. Against the [key art](../concept_art/key_art.jpg), the scarf, lamp and golden wake read immediately, though the small otter and bright flat lawn lose the dusk lighting and water reflections. The [asset sheet](../concept_art/asset_sheet.jpg) translates well into different bridge shapes, lit cottages and four visible otter moods. The [gameplay mockup](../concept_art/mockup_gameplay.jpg) leaves clean space around each decision. Compare [desktop N6](r1_p3_night6.png) with [portrait N6](r1_p2_mobile_night6.png), [N12 in motion](r1_p3_night12_mid.png) and [N18](r1_p3_night18.png). In the densest scenes I watched digits collide. The launch, wake and house lights build anticipation. The last multiplier competes with the scorecard for attention. For the precise timing and character reactions I would expect from a game like Cut the Rope or Happy Glass, the otter needs a moment in the spotlight. The unexplained second multiplication in an Echo Bell run also weakens the kind of score buildup that makes Balatro satisfying.

**P4 · Stress and recovery.** The 68/69 and 78/79 finishes feel close enough to try again. The dead-end panel correctly says STUCK. The same undo and hint flow then obscures where to make a different decision. A quick retry and reliable normal-speed pointer capture kept these failures recoverable. The stress matrix and isolated frame run follow the defect list.

## Defects and Round 2 checks

**P0 · None observed.** All required levels remained playable. No unrecoverable freeze, crash or progression block reproduced. All items below are open. Causes are hypotheses informed by the live traces and a read-only implementation check after the visual pass.

### P1 · Serious experience defects

**R1-01 · P1, P2 · Refresh loses the playable campaign.** Clear N1–3, choose Twin Windmill, reach [N4](r1_p1_night4.png), then reload the same origin with storage enabled. [The opening board returns](r1_p1_reload.png). The [replay log](r1_p1_replay.json) shows `firefly-canals:night=4` and three 3-star records on both sides of the reload. Equipped charms go from one to zero. The game writes the furthest Night but starts a fresh simulation with no visible resume action. Save a versioned checkpoint with Night, equipped charms and any pending choice. Resume it or offer Continue. Retest reload both before and after a choice and preserve the storage-denied fallback.

**R1-02 · P1, P4 · Hint gives a restart route from the wrong dock.** Lose N1 right-first, [undo once](r1_p1_night1_undo.png) to 8 and [tap Hint](r1_p1_night1_hint.png). It draws e1,e2,e3 with e2/e3 already used. The only available e1 takes you straight back to 11/13. In **8/8** N6/N8 cases below, even the first recommended edge was unavailable. See [68/69](r1_p4_night6_score_short.png) → [hint](r1_p4_night6_hint.png) and [dead end](r1_p4_night8_dead_end.png) → [hint](r1_p4_night8_hint.png). The solver falls back to a fresh route and the renderer treats it as a continuation. Return an explicit rewind/retry state. Highlight the last viable choice and offer a single action to return there. Require the next displayed arrow to be legal, unused and on a winning continuation.

**R1-03 · P2 · Fast reverse drags leave one or two committed bridges.** On N1 touch A (195,621) → B (69,415) → A and release in 137 ms. The return arrived 52 ms after commit. **5/5** fast trials [left 5 and e1](r1_p2_failed_reverse.png). A → B → C (195,215) → B → A in 267 ms [left 7 and e1,e2](r1_p2_two_steps_reverse.png) in both two-span trials. With a 240 ms pause at B, [2 and an empty route](r1_p2_back_at_start.png) returned. See `speed.inputs` and `coverage.points` in the [touch trace](r1_p2_evidence.json). The 180 ms same-edge lock suppresses deliberate travel back to the dock. Release the lock on confirmed reverse distance or a snap to the previous dock, with a small dead band around the midpoint. Repeat the fast sequences, midpoint jitter and the 24 slow cycles. Expect exactly one undo per returned span.

**R1-04 · P2 · The active result sits under the finger.** Hold a [normal drag](r1_p2_mobile_drag.png) at 34% progress, before commit. A 48 CSS px radius disk obscures **53%** of the active preview rectangle in both N1 directions, including the [left result 5](r1_p2_thumb_n1.png) or [right ×2](r1_p2_thumb_right.png). On N6 it covers [73% on the outside](r1_p2_thumb_n6.png) and [90% on the inner +3](r1_p2_thumb_up.png). The latter touch is (174,557) and the bubble center is (156,564). The fixed bubble placement ignores pointer proximity. Move the active expression outside the disk with at least 8 px clearance, or mirror it above the board. Check the operator, operand and answer throughout 10–46% travel on all four N6 branches.

**R1-05 · P1, P2, P3 · Charm effects make the arithmetic look wrong.** [Hover for 2.6 s](r1_p1_charm_hover.png) on `1st ×+1` in N3. It enlarges and supplies no worked example. `1st +2` omits what counts as first, `++ → +3` omits the two-bridge condition, and [`4th 2×`](r1_campaign_echo_choice.png) can mean double the score. Pick the Jar after a fresh N6, tap N7 +4 at (169,527) and compare [3 before](r1_p3_focus_mobile_jar_before.png) with [8 after](r1_p3_focus_mobile_jar_after.png). The popup reads +4⚡. At [N20](r1_campaign_n20_last.png) the same symbol stands for **677 × 3 × 3 = 6093**. Charm effects collapse into one bolt and reuse ordinary feedback. Preview an example on each plaque before commitment, identify the firing charm, and animate each operation separately. Use `3 + 4 + 1 = 8` and a two-beat `×3 → ×3` as regression cases.

### P2 · Localized defects and polish

| ID · players | Reproduction and evidence | Likely cause and fix to verify |
|---|---|---|
| **R1-06** · P2, P3 | On the [portrait N6 picker](r1_p3_badge_mobile_option.png), tap the last digit at (165,439), (332,442), (247,606). [All three](r1_p3_badge.json) stay in the picker with no sound or pulse. Misclicks remain zero. The same Jar plaque at (195,604) selects immediately. | A 75.27 px circular target excludes the caption corners and modal misses escape counting. Include the entire rounded caption rectangle in hit testing. Retest its corners and count genuine modal misses. |
| **R1-07** · P2, P4 | On N1 call `setHapticsEnabled(false)`, [mute](r1_p2_silent.png), unmute, tap Hint. The log grows 14→15. Both [stress profiles](r1_p4.json) also issue a charge on the next +2. No independent player-facing vibration switch was visible. | Unmuting overwrites the explicit preference. Add a visible vibration toggle and derive output from that preference plus user/auto-mute. Keep an opt-out through sound changes and reload. |
| **R1-08** · P2, P4 | Trace N1 using only four junction samples. e1→e2 at 6306→6355 ms leaves 49 ms. The mash sequence below even logs combo and Hint at the same 2436 ms on mobile. [Touch](r1_p2_evidence.json) and [stress](r1_p4.json) logs contain most of the 48 intervals below 50 ms. | A tap-only debounce allows other events to interrupt a pattern. Coalesce low-priority signals across kinds, reserve win/fail, and check both 50 ms spacing and active waveform duration. Preserve the fast input itself. |
| **R1-09** · P2, P3 | On N1 tap +3, undo, tap ×2. Compare the [checks log](r1_p2_evidence.json) and [non-finishing ×3](r1_p3_focus_mobile_mul3.png) with the protocol. Charge is 12/22/14 and both multiplier pulses are longer than the specified short hit. | Patterns vary by bridge type and multiplier value. Use 12/24/14 for charge and grade short hits from 16 to 22 ms with the combo. Verify pattern arrays, ordering and spacing on the same routes. |
| **R1-10** · P3, P4 | From each fresh start press N17 e10, N18 e1, N19 e2, N20 e11 against the current. At N20 use [desktop](r1_p4_night20.png) (640,439) or [portrait](r1_p4_mobile_night20.png) (195,511). [8/8 presses](r1_p4_extra.json) add a misclick, no movement, sound or haptic. | Wrong-way taps fall through to empty canvas. Small moving chevrons resemble hints. Add a persistent one-way mark on the sign, pulse the valid direction on rejection and issue a rate-limited blocked cue when enabled. |
| **R1-11** · P2, P3, P4 | Compare [N6 portrait](r1_p3_mobile_night6.png) and [N16](r1_p4_mobile_night16.png). The +5 overlaps the windmill, then five adjacent decks touch in each row. Tap eight bridges on [N20](r1_p4_mobile_night20_mid.png) and the fading +4 crosses the ×2 → 96 bubble. | Art scales with insufficient lane separation and particles share the number layer. Stagger decks along the curves, shrink only the illustration, retain hit radii and draw previews above floating deltas. Verify at 390 px. |
| **R1-12** · P3 | On N18 finish e4,e5,e11 after eight steps. [The trace](r1_p3.json) shows 1568 Hz for +3, ×2 and ×3. Every one of 36 bridge taps per profile adds a 620 Hz splash, including rapid repetitions. | The pitch ladder saturates at combo 9 and splash repeats on pointer-down. Vary the attack or rhythm after step 9, accent ×3 separately, and thin closely spaced splashes. Recheck gain and the sampled mix. |
| **R1-13** · P1, P3 | Compare [×2](r1_p3_night18_mul10.png), [the early ×3 finish](r1_p3_night18_win_early.png) and [fireworks](r1_p3_win_fireworks.png). The lavender callout repeats, the modal is already competing with ×3, and [portrait sparks](r1_p3_mobile_win_fireworks.png) sit at the edges. | Win and final bridge start together. Give ×3 a distinct lighthouse flash, lantern reflection and larger otter reaction, then reveal stars about 200–300 ms later. Keep Next responsive and particles inside the safe area. |
| **R1-14** · P2, P3 | Pick Clover, Windmill, Bell and Jar at N3/6/9/12. Follow the [campaign routes](r1_campaign.json). The three-star threshold is reached by move 4/9 on N10–12. [N20 ends at 6093/235](r1_campaign_n20_win.png), versus [291/235 without charms](r1_p4_mobile_night20_win.png) on a different route. | Fixed star targets lose meaning when repeated multipliers stack. Preserve base wins and display a stretch score for the equipped set or an efficiency medal. Compare identical routes, e.g. N15 at 171 versus [1149](r1_campaign_n15_win.png). Avoid tuning only from optimal runs. |
| **R1-15** · P3, P4 | Play [N15](r1_p4_night15.png) through [N20](r1_p4_night20.png) at 1280×720. [Isolated software rendering](r1_p4_solo.json) still takes 33.3 ms median per frame, with one N15 gap of 100.1 ms. | Profile the full canvas paint cost. Cache static scenery and measure the moving lights/particles separately. Compare the same trace on target hardware before assigning a device-level regression. |
| **R1-16** · P1 | Start left and follow the sole unused exit each time on [N1](r1_p1_night1_open.png), [N2](r1_p1_night2_open.png) and [N3](r1_p1_night3_open.png). That produces three straight 3-star wins. On N2 both opening previews even show 4. | The same side wins three loops and hides the lesson. Mirror N2 or N3, preview both final totals after a failed loop and animate the gain from a late multiplier. Check whether a fresh player changes side without Hint. |

## Stress matrix and level evidence

D denotes 1280×720 desktop. M denotes 390×844 mobile with `isMobile` and `hasTouch` true. N denotes Night. IDs such as e7 are bridge IDs in the live debug bridge. For each loss below, start without charms, tap the listed midpoints in order, Undo, Hint, repeat the last bridge, then Retry. Results matched on D and M.

| Night / loss | Ordered edges, omitting the e prefix | Score | Legal after Undo | Hint after Undo | Undo / Retry, D ms | Undo / Retry, M ms |
|---|---|---:|---|---|---:|---:|
| 6 · `score_short` | 5 6 4 3 1 2 8 7 | 68/69 | 7 | 1 2 6 | 32.5 / 35.8 | 27.8 / 26.4 |
| 6 · `dead_end` | 3 4 6 5 7 8 | 37/69 | 8 | 1 2 6 | 34.7 / 30.8 | 22.4 / 28.5 |
| 8 · `score_short` | 9 4 3 7 1 2 8 5 6 | 78/79 | 6 | 1 2 7 | 35.5 / 38.4 | 26.8 / 26.7 |
| 8 · `dead_end` | 7 3 4 8 | 20/79 | 5 8 9 | 1 2 7 | 39.8 / 34.9 | 35.5 / 26.5 |

Times span trusted pointer-down to the second animation-frame callback, a proxy for a paint opportunity. All 16 recoveries returned to play within 40 ms, well inside 500 ms. See [desktop and touch results](r1_p4.json), [portrait shortfall](r1_p4_mobile_night6_score_short.png) and [portrait dead end](r1_p4_mobile_night8_dead_end.png).

| Other P4 tests | Observed outcome |
|---|---|
| Mash e1, Undo, e4, Hint, Reset six times | D 30 trusted downs in 812.3 ms. Sequential M taps took 1809 ms, so a separate CDP touch burst delivered 30 in 290.1 ms. Input recovered on both. See R1-08 for pulse overlap. |
| Drag from A to (−50,−50) and (2000,2000) and release | Both profiles received the exact outside coordinates and released capture. Score 2, route empty, next +3 gave 5 in all four cases. |
| 12 continuous A→B→A cycles per profile with 200 ms dwell | 24/24 forward states at B, 5, [e1]. All 24 returns at A, 2, empty, moves and combo zero. Fast returns fail separately in R1-03. |
| Resize during a partial stroke | D→M→1024×600 and M→D→M→1024×600. At each transition the active drag cancelled, subsequent movement and release left 2, and the newly positioned e1 gave 5. |
| Deny storage reads and writes | Both profiles threw injected `SecurityError` on two reads and two writes each. N1 still won 18/13 and Next opened N2. Zero uncaught errors. |
| Blur, hidden document, restored focus and visibility | Both profiles suspended Web Audio and suppressed haptics. Fresh-context cue timings appear below. |
| Late-game midpoint and label accuracy | Loaded each N15–20 independently. Per profile, 67/67 midpoint taps and 67/67 [separate label taps](r1_p4_extra.json) selected the intended edge. Both profiles completed all six. N20 Replay returned to N1. |

| Night | No charms D and M | Campaign M with charms | First move meeting goal / total | D p50/p95 ms | M p50/p95 ms |
|---|---:|---:|---:|---:|---:|
| 15 | 171/127 | 1149 | 8/11 | 33.3/33.4 | 16.7/33.4 |
| 16 | 168/133 | 1146 | 8/11 | 33.3/33.4 | 16.7/33.4 |
| 17 | 194/150 | 460 | 7/10 | 33.3/33.4 | 16.7/33.4 |
| 18 | 258/165 | 1688 | 8/11 | 33.3/33.4 | 16.7/33.4 |
| 19 | 254/204 | 4257 | 4/12 | 33.3/33.4 | 16.7/33.4 |
| 20 | 291/235 | 6093 | 8/12 | 33.3/49.9 | 16.7/33.4 |

Frame columns use the charm-free end-of-Night snapshots. The game still requires every bridge after crossing the target. The charm-free and equipped runs followed identical routes on N15–17. N18–20 used different routes. [Full campaign](r1_campaign.json) and [isolated late levels](r1_p4.json) are separate samples of the same JS bundle.

## Raw telemetry and interpretation

### Audio

`getAudioLog()` retained **2,017** cue records, including 15 muted entries. The mobile P4 stress log reached its 200-entry capacity. Counts below are retained records, a lower bound on all events. The continuous campaign exported each Night before older events rolled off. Each row uses disjoint sessions. Peak reported cue gain across all rows was **0.184**, below 0.85.

| Sessions | water_splash | marimba_add | wind_chime_mul | fog_sub | undo | click | dizzy | win | charm_pick | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 visual pass | 13 | 15 | 5 | 0 | 1 | 4 | 2 | 3 | 1 | 44 |
| P1 timed replay | 13 | 15 | 5 | 0 | 1 | 5 | 2 | 3 | 1 | 45 |
| P2 four runs | 40 | 75 | 20 | 0 | 7 | 43 | 1 | 12 | 1 | 199 |
| P3 D | 36 | 24 | 9 | 3 | 1 | 5 | 1 | 4 | 3 | 86 |
| P3 M | 36 | 24 | 9 | 3 | 1 | 5 | 1 | 4 | 3 | 86 |
| P3 Jar and caption probes | 19 | 14 | 5 | 0 | 1 | 2 | 0 | 2 | 2 | 45 |
| P4 main and extra | 404 | 270 | 99 | 48 | 55 | 55 | 16 | 26 | 0 | 973 |
| P4 isolated D | 67 | 39 | 16 | 12 | 0 | 1 | 0 | 6 | 0 | 141 |
| Continuous M | 177 | 120 | 42 | 15 | 0 | 20 | 0 | 20 | 4 | 398 |
| **Retained** | **805** | **596** | **210** | **81** | **67** | **140** | **23** | **80** | **15** | **2017** |

On the [first P3 gesture](r1_p3.json) splash and multiplication logged `muted=false` at 602/608 ms D and 537/541 ms M. Each ran an AudioContext at 44.1 kHz and scheduled 350 sources. A 32,768-sample analyser branching from the output, polled every 150 ms, saw maximum absolute samples **0.294 D / 0.290 M**. No clipping appeared in those samples. This mix check is separate from individual cue gain. The [focused run](r1_p3_focus.json) and main run showed distinct layering, with 8 sources for a tapped ×2 and 11 for ×3 including splash. The winning ×3 triggered 33 sources including the celebration.

| P3 sequence | Observed cue frequencies in Hz, D and M | Interpretation |
|---|---|---|
| N1 winning +3, +2, +2, ×2 | 523, 587, 659, 784 | Three ascending additions, then a separate chime |
| N6 +4, +6, +5, +2, +3 | 523, 587, 659, 784, 880 | Five rising pentatonic steps |
| N6 ×2, +3, ×2 | 1047, 1175, 1319 | Pitch follows crossing count |
| N18 +3, ×2, ×3, win | 1568, 1568, 1568, 1047 | The last three crossings share a pitch despite the jump from 43 to 86 to 258 |
| Other distinct cues | fog_sub 196, charm_pick 392, undo 784, dizzy 810 | All present on both profiles |

**Auto-mute passed in the tested event sequences.** [Fresh logs](r1_p4_extra.json) avoid the mobile stress log cap. Blur then Undo at 526/446 ms D/M and hidden=true plus visibilitychange then Undo at 894/798 ms gave suspended contexts, `muted=true`, gain 0, and zero vibration calls or log entries. Focus then +3 at 720/612 ms and visible then +3 at 1093/962 ms gave running contexts, unmuted marimba gain 0.184 and one charge each. These were dispatched lifecycle events and a temporary hidden-property override in Chromium.

### Haptics

All **1,145/1,145** logged patterns matched the ordered `navigator.vibrate` spy calls. The wrappers forwarded to Chromium, which returned true. Gaps below are calculated within each document from the rounded `timeMs` field. No gaps span sessions.

| Sessions | tap | charge | hit | combo | win | fail | Calls | Min / median ms | Gaps <50 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 visual | 8 | 13 | 1 | 2 | 3 | 2 | 29 | 346 / 818 | 0 |
| P1 timed | 9 | 13 | 1 | 2 | 3 | 2 | 30 | 325 / 622 | 0 |
| P2 four runs | 78 | 72 | 7 | 9 | 12 | 1 | 179 | 49 / 260 | 1 |
| P3 D | 8 | 23 | 4 | 5 | 4 | 1 | 45 | 330 / 394 | 0 |
| P3 M | 8 | 23 | 4 | 5 | 4 | 1 | 45 | 350 / 418 | 0 |
| P3 Jar probe | 2 | 8 | 1 | 2 | 1 | 0 | 14 | 426 / 446 | 0 |
| P3 caption probe | 2 | 6 | 0 | 1 | 1 | 0 | 10 | 412 / 432 | 0 |
| P4 main and extra | 53 | 263 | 94 | 72 | 26 | 16 | 524 | 0 / 166 | 47 |
| P4 isolated D | 1 | 39 | 11 | 11 | 6 | 0 | 68 | 444 / 461 | 0 |
| Continuous M | 24 | 115 | 12 | 30 | 20 | 0 | 201 | 254 / 303 | 0 |
| **Combined** | **193** | **575** | **135** | **139** | **80** | **23** | **1145** | **0 / 284** | **48** |

| Kind | Actual durations in ms | Check |
|---|---|---|
| tap | [10] | Matches |
| charge | [12,22,14] | Middle gap 2 ms below [12,24,14] |
| hit | [16] | Short hit on undo and subtraction |
| combo | [18,20,28] ×121 and [18,18,34] ×18 | Tiered by multiplier with longer double pulses than the specified [16]/[22] |
| win | [25,45,55] | Matches |
| fail | [40,30,40] | Matches on loss, absent on wrong-way taps |

For the [P2 campaign](r1_p2_evidence.json), 50 matched calls included 13 taps, 26 charges, 5 combos and 6 wins. Minimum/median were 306/769 ms. N1 gave tap at 528 ms, charges at 1714, 2487 and 3195 ms, then win at 3887 ms. The finish takes priority over its bridge pulse. In the separate checks run, reverse hits at 2045/2560 ms, combo at 4276 ms and fail at 5256 ms verified the remaining kinds. User mute held both counters at 13 through a move and Hint. Unmuting and undoing took both to 14. Across P2, the spy measured 48.7/259.9 ms minimum/median. The 47 short P4 intervals split into 21 desktop stress, 24 mobile stress and two desktop label-test intervals.

### Frames, interactions and errors

`getTelemetry()` reports a rolling window of up to 240 frame deltas. Each row gives the final snapshot of that run before closing or reloading. U/B/M are `undoCount`, `dragBackUndoCount` and `misclickCount`. Backtracks are included in Undo. The last column counts console errors / page errors / HTTP errors.

| Run | Frames | p50FrameMs | p95FrameMs | firstRewardSec | U/B/M | Errors |
|---|---:|---:|---:|---:|---:|---:|
| [P1 visual](r1_p1_blind.json) | 3725 | 33.3 | 50.0 | 6.964 | 1/0/0 | 0/0/0 |
| [P1 replay](r1_p1_replay.json) | 1017 | 33.3 | 33.4 | 1.630 | 1/0/0 | 0/0/0 |
| [P2 N1–6](r1_p2_evidence.json) | 2039 | 16.7 | 33.4 | 1.679 | 0/0/0 | 0/0/0 |
| P2 checks | 435 | 16.7 | 16.8 | 0.796 | 4/2/2 | 0/0/0 |
| P2 speed | 704 | 16.7 | 16.7 | 0.267 | 2/2/0 | 0/0/0 |
| P2 branch coverage | 600 | 16.7 | 16.8 | 0.315 | 1/1/0 | 0/0/0 |
| [P3 D](r1_p3.json) | 1039 | 33.3 | 50.0 | 0.572 | 1/0/0 | 0/0/0 |
| P3 M | 1460 | 16.7 | 33.4 | 0.515 | 1/0/0 | 0/0/0 |
| [P3 M Jar](r1_p3_focus.json) | 459 | 16.7 | 33.4 | 0.997 | 1/0/0 | 0/0/0 |
| [P3 M caption](r1_p3_badge.json) | 338 | 16.7 | 33.4 | 0.986 | 0/0/0 | 0/0/0 |
| [P4 D stress](r1_p4.json) | 1056 | 16.8 | 33.4 | 0.334 | 24/12/0 | 0/0/0 |
| P4 M stress | 1398 | 16.7 | 16.8 | 0.219 | 30/12/0 | 0/0/0 |
| P4 D storage denied | 40 | 16.7 | 33.4 | 0.215 | 0/0/0 | 0/0/0 |
| P4 M storage denied | 57 | 16.7 | 33.3 | 0.176 | 0/0/0 | 0/0/0 |
| P4 D late | 635 | 33.3 | 50.0 | 1.007 | 0/0/0 | 0/0/0 |
| P4 M late | 1114 | 16.7 | 33.4 | 0.894 | 0/0/0 | 0/0/0 |
| [P4 D extra](r1_p4_extra.json) | 268 | 33.3 | 50.0 | 0.315 | 2/0/4 | 0/0/0 |
| P4 M extra | 493 | 16.7 | 33.4 | 0.228 | 2/0/4 | 0/0/0 |
| [P4 D isolated](r1_p4_solo.json) | 1327 | 33.3 | 33.4 | 0.660 | 0/0/0 | 0/0/0 |
| [Continuous M](r1_campaign.json) | 3578 | 16.7 | 33.4 | 0.922 | 0/0/0 | 0/0/0 |

**Timing caveat.** The P1 first reward includes time spent inspecting the opening screenshot. The first trusted pointer-down was at 6958.3 ms and the multiplier cue at 6995 ms, about 37 ms apart. The second run waited 1550 ms after load before clicking. Its down and multiplier cue were 39 ms apart. The 1.630 s result measures a scripted replay. Neither run establishes a human three-second comprehension rate.

**Drag precision.** P2 produced 932 trusted touch pointer samples across four sessions, 556 in the six-Night campaign. The forward commit occurred between 45.9% and 46.1% of quadratic curve progress, reverse between 44.9% and 45.1%. All 12 N6 branch tests at 0 and ±12 px horizontal offsets were correct. Three fast full loops (488–507 ms) and three sparse loops (267–297 ms) all won N1. Midpoint jitter ended at 2 with no extra move. The reproducible loss of intent was fast reversal.

## Scope and reproducibility

- Followed the shared `INTERNAL_PLAYTEST_PROTOCOL.md` and `specs/playtester_round1.md`. Served the existing `dist/` files on ephemeral `127.0.0.1:0` ports. No rebuild or game-file edits. The JavaScript was `assets/index-DE1k7B0_.js`, SHA-256 `18f1cdf26615fecd024882fe07f7b0d85142b7711106c754493f4c746d9166c9`. The served HTML hash was `417565dd37d8bb118fbc71d19d5f9b1e5444da1db01e35fb323041884fd5e2d7`.
- Real headless Chromium 131.0.6778.33 via Playwright from `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules/playwright/index.mjs` with `--no-sandbox --disable-setuid-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`. Each page installed its vibration spy before navigation. The original P1 path used screen coordinates only, with the wrong first choice supplied by the task. The timed replay added Hint and state inspection. Other runs used the debug bridge for geometry, telemetry, selected level starts or suggested routes. Moves, retries, choices and wins used real pointer or touch inputs.
- The four personas are simulated. Scores express audit judgment. The mobile viewport uses CSS pixels at scale 1. The thumb screenshots add a translucent 48 px radius disk over the live game. A 201×201 grid estimates coverage of the bubble rectangle, independent of glyph shape. The audio and haptics conclusions cover generated signals and browser calls. Physical motor strength, speaker response, hand reach and actual player retention remain unmeasured.
- P3 captured successive live frames around multiplier and win inputs. Screenshot intervals include capture overhead. The N18 desktop early frame was acquired within 105–539 ms and the later celebration within 854–1271 ms after the last press. Other test pages could share the host. A separate desktop replay ran with no other audit browsers, 415 ms between taps and no screenshots. Its per-Night rAF samples and game telemetry both gave 33.3/33.4 ms p50/p95 on N15–20.
- The scripts below reproduce the automated checks from the game directory. They write their own Round 1 evidence names. Preserve this snapshot in Git before rerunning against a new bundle. The original interactive first-look timing is archived separately.

```bash
source ../../scripts/env.sh
node qa_report/r1_p1.mjs
node qa_report/r1_p2.mjs
node qa_report/r1_p2.mjs --summarize
node qa_report/r1_p3.mjs
node qa_report/r1_p3.mjs --focus
node qa_report/r1_p3.mjs --badge
node qa_report/r1_p4.mjs
node qa_report/r1_p4.mjs --extra
node qa_report/r1_campaign.mjs
node qa_report/r1_p4.mjs --solo
```

**Round 2 decision rule.** Rebuild after remediation, rerun both profiles and the four personas, and compare the same recovery, thumb, charm and late-game frames. Certification requires every rating and persona mean at least 8.5, zero open P0/P1 issues and the protocol's consolidated retest archive.
