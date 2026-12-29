# Voxel Gate Blitz · Independent v3.0 playtest

**PLAYTEST_CERTIFIED** · 29 December 2026 · **28/28 cells ≥ 8.5** · minimum 8.5 · mean 8.7607 · **0 P0 / 0 P1 / 3 P2 open**

One finger cleared every sampled encounter. The three-step guide stayed visible through the final outer-arm sweep. On both screens the L40 Laser reached eight simultaneous voices during a two-second burst. The largest measured master peak across all audio tests was 0.3839 against a 0.92 ceiling.

The six first Help closes in the V2 rapid band all resumed below 150 ms. **Two of 42 wider-interval controls exceeded that limit.** I applied the prior 30–50 ms release spacing to R7-01 and retained the wider-interval delays as an open P2. The two other P2 findings cover near-miss advice and label overlap. This verdict applies to the pinned builds in the browser conditions below.

[Structured evidence](internal_playtest_v3.json) · [V2 certified baseline](internal_playtest_v2_r2.json) · [Playtest protocol](../../../docs/INTERNAL_PLAYTEST_PROTOCOL.md) · [Difficulty targets](../../../ops/specs/studio_wide_difficulty_and_content_upgrade.md) · [Save guide](../../../docs/SAVE_SYSTEM_GUIDE.md)

## Scorecard

Each cell must reach 8.5/10. Any open P0 or P1 blocks certification. Audio and haptic scores reflect output measurements and cue timing. The other judgments combine direct input, observed outcomes and frame review.

| Persona | Visual fit | 3s clarity | Controls | Juice | Audio | Haptics | Replay |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Impatient newcomer | 8.9 | 9.1 | 8.8 | 8.9 | 8.7 | 8.6 | 8.6 |
| One-thumb commuter | 8.6 | 8.8 | 8.7 | 9.0 | 8.8 | 9.0 | 8.7 |
| Audiovisual veteran | 8.7 | 8.7 | 8.8 | 9.2 | 8.9 | 8.8 | 8.6 |
| Adversarial QA | 8.6 | 8.5 | 8.5 | 8.7 | 8.7 | 8.9 | 8.5 |

**Impatient newcomer** — The hand showed which way to steer before the first upgrade. The first prompt-only run left 4% and the retry won 3★ with 4,080 points. Paired L1 wins paid the first reward at 0.535 and 0.542 simulation seconds. L2 gave poor advice on a close loss. L3 still had 79 cubes after I upgraded and flipped once but stopped sweeping.

**One-thumb commuter** — One continuous drag per level below the captain carried L1–6. The crossing reward briefly crowded the next target. Steering from the lower rail left the action visible. Combo and upgrade pulses had distinct rhythms. L10 gave me a reason to try again.

**Audiovisual veteran** — L1, 6, 12 and 18 changed the firing pattern from a narrow stream through spread and minigun volleys. At L40 a moving Laser cut individual columns out of the crown. The rising break notes and vibration accents marked the hits. Familiar factory props, repeated crowns and the generic SODA-BOT label cost some replay appeal.

**Adversarial QA** — I could recover from repeated out-of-bounds input, blocked storage and deliberately bad routes. L15–20 rewarded taking the barrel at the right time. Fast retries and clean background suppression helped. Two wider-interval Help returns exceeded 150 ms. The overlaid label and generic near-miss tip also lowered the score.

## Build identity and scope

I tested the compiled output at revision `4b64f5bac0d2a2b6c5bd3467db9dfa5cdb6985b7`. Both copies of `assets/index-BMKWvQWf.js` were 679,200 bytes and matched SHA-256 `5895a842be4191992621ec19e8925f7351cca711b85865b480cc76d9d5a81601` before and after testing. No rebuilds or changes to source, packaging, artwork, metadata or solver output.

| Target | Bytes | Files | HTML / CSS bytes | Preflight errors / warnings | Save SDK |
|---|---:|---:|---:|---:|---:|
| Offline | 724,849 | 3 | 847 / 44,802 | 0 / 0 | 6/6 |
| CrazyGames | 724,926 | 3 | 924 / 44,802 | 0 / 0 | 6/6 |

Both entry points use relative assets. Only the platform entry requests the official SDK v3. The 128,329-byte [cover](../cover.jpg) is a separate 1280×720 JPEG. [GAME_META.json](../GAME_META.json) points to it and lists 40 levels. Its certification field predates this audit. I compared the cover, asset sheet, key art and gameplay mockup with the live game. The portal image accurately previews the tiled skyway, blue captain, bright arithmetic gates and crowned robot. The actual game favors chunkier silhouettes and fewer surface details.

I used the specified shared Playwright with Chromium 131.0.6778.33, ANGLE SwiftShader and ephemeral loopback HTTP servers under `/blitz/`. Desktop used 1280×720 mouse and keyboard. Portrait used 390×844 touch emulation and trusted CDP touch input. Both ran at DPR 1. Gameplay was on the offline build. Both packages received preflight, SDK and live reload checks. The CrazyGames route used a sessionStorage-backed data mock. No physical display, speaker, vibration motor or live cloud account was tested.

I scored the four personas from simulated play and adapted the V2 browser probes to collect fresh results on this pin. I read the required brief and previous results before play. Prompt-only runs used visible prompts and HUD progress. The reproducible campaign series used solver directions, manual route adjustments and aiming at surviving boss columns. I used the bridge to enter levels between groups. I sent steering through browser input. First campaign batches, an Endless attempt and one audio batch were interrupted by SIGTERM. I kept completed checkpoints, reran unfinished work and excluded unsaved intervals from counts. Functional tests could overlap. I ran the timing series serially in fresh single-page processes on a shared host.

## One-finger controls

The only visible L1 buttons were Help, sound, vibration, Pause, Restart and Skip. The bridge returned `combatActionButtons=0` and `autoFireEnabled=true`. Live projectiles and impact events appeared before any steering. An untouched L1 fired through the wall and left only six boss cubes.

| Test | Mouse | Touch |
|---|---:|---:|
| Accepted starts on canvas, rail, open HUD and guide text | 4/4 | 4/4 |
| Absolute target displacement from a centered player for ~11.5% width | 1.480 units | 1.611 units |
| Starts from sound control, paused backdrop and rules backdrop | 0 | 0 |
| Exact counter checkpoints | 16/16 | 16/16 |
| Rapid taps / pause cycles / restarts | 16 / 5 / 25 | 16 / 5 / 25 |
| Blocked storage fallback | memory | memory |

The center → 86% → 14% → center gesture produced one start, three moves, two clamps and two reversals. Lost capture or touch cancellation, blur and both obstructed drags brought cancellations to four. Out-of-bounds steering clamped at both edges. Restart, load, reset, campaign start, Endless and replay cleared counters. A → Right → Left → D produced three reversals. Four desktop clicks on the track and rail aimed to the correct side. No HUD buttons clipped at 1920×810 or after returning to 1280×720. Tab reached the six visible title controls. Repeated starts did not show a stuck pointer or accumulating WebGL allocations. I did not perform a long-duration heap profile.

## Spotlight, pulse and gesture

| L1 desktop | L1 portrait |
|---|---|
| ![Red gate inside the double ring and animated lower rail](v3_desktop_spotlight.png) | ![A thumb can slide below the captain while the target stays visible](v3_mobile_spotlight.png) |

I sampled the computed styles and bounding boxes of both rings, mask, SVG hand and dashed path on live animation frames. All **631 desktop and 668 portrait** active samples had visible geometry and all five active/visibility flags. The bridge also reported the live step and cue. The JSON records extrema and screenshot intervals. Capture IDs identify temporary observations. Only the six linked PNGs are archived. The fixed backdrop opacity was 0.38 for L1 and 0.22 for later tips. The inner ring cycled between 0.50 and 1.00 opacity and 0.96× and 1.08× scale. The outer ripple reached about 1.24×. Across the 11 groups per viewport, the smallest observed hand travel was 138 px desktop and 116 px phone. Dash offset changed by at least 26 px in every group.

| Live prompt | Focus and gesture | Desktop / phone frames |
|---|---|---:|
| L1 step 1 | Red gate, left | 17 / 22 |
| L1 step 2 | Gold barrel, right, then rescue if missed | 119 / 125 |
| L1 step 3 | Blue sweep, then surviving outer arm | 148 / 162 |
| L2 | Positive gate | 29 / 29 |
| L3 | Gold first | 29 / 30 |
| L4 HARD | Gold, then red once upgraded | 29 / 33 |
| L5 BLITZ | Widen blue | 28 / 28 |
| L10 BOSS | Charge blue | 27 / 28 |
| L11 | Add before ×2 and dodge ÷2 | 92 / 96 |
| L12 | Moving divider | 27 / 27 |
| L21 | Blue, then gold Laser upgrade | 86 / 88 |

The L4 frame count covers the initial gold cue. A separate sequence captured the switch to red. The red, gold and blue glows measured `#ff8061`, `#ffe444` and `#39faff`. The hand reverses with the target. The dark mask leaves the selected object legible. On desktop the finger runs close to the lower edge. On phone it sits above the thumb rail.

| L1 route | Desktop | Portrait | Opaque 3/3 boss frames |
|---|---|---|---:|
| Idle | Lost, 6 left | Lost, 6 left | 167/167 and 173/173 |
| Two late drags | Won 3★ | Won 3★ | 98/98 and 112/112 |
| Miss both rescues | Lost, 126 left | Lost, 126 left | 167/167 and 167/167 |
| Recover both and aim | Won at 12.76 s | Won at 13.30 s | 69/69 and 81/81 |

The extra −2 gate appeared at z=35 and the seven-hit barrel at z=56. Idle never earned `bossSwept`. Moving left with six cubes left removed three and switched the hint to the right. The return drag cleared the other three and earned credit. All 1,034 sampled active boss frames kept the 3/3 label at opacity 1.

The four SVG cards show steering, power loss, arithmetic and moving dividers, equipment, boss sweeps and the arrival deadline. All fit without overflow. The serialized simulation state, elapsed time and frame count stayed identical for 2,374.4 ms desktop and 1,923.0 ms portrait. Resume advanced in 14.8 and 18.6 ms. One deliberate Skip dismissed the guide on each viewport. Replay restored L1 step 1 from Skip and L6. After a completed L1 and reload into L2, Help → Replay restored the full spotlight even with the tutorial already marked complete.

| Chapter selector | Portrait rules |
|---|---|
| ![Four chapter tabs and the final ten levels with badges](v3_desktop_levels_40.png) | ![Four rules diagrams with replay and resume controls](v3_mobile_rules.png) |

## Sustained fire, impact and haptics

| L4 HARD | L40 Solar Sovereign |
|---|---|
| ![Barrel fragments on the left and a live red gate target on the right](v3_desktop_hard_lv4.png) | ![Laser beam, all eight drones and a disintegrating armored boss](v3_desktop_boss_lv40.png) |

The L4 screencast yielded 99 frames alongside 107 animation samples. The captain hit the 29 HP barrel, switched to Triple Spread and moved across to the −7 gate. The barrel flashed white and compressed, then scattered blue and gold chunks. The gate flashed on successive hits, tilted, widened and settled after flipping. Its value reached +16. Both hit timers reached 80 ms and the flip timer reset to 550 ms. Independent L40 captures showed falling fragments, bright impact points and a moving laser as the HUD fell through 297, 240, 199 and 111 cubes. The gallery preserves one original frame per scene.

| Winning run | Debris peak / 520 | Maximum sampled shots / 240 | Hit flashes | Shake on flip / barrel / finish |
|---|---:|---:|---:|---|
| Desktop L5 | 414 | 63 | 484 | 0.16 / 0.20 / 0.38 |
| Portrait L5 | 419 | 60 | 487 | 0.16 / 0.20 / 0.38 |
| Desktop L40 Laser | 396 | 107 | 1,482 | 0.16 / 0.20 / 0.38 |
| Portrait L40 Laser | 390 | 113 | 1,480 | 0.16 / 0.20 / 0.38 |

The hurt reaction during sustained boss fire reached 0.09. Both Laser wins ended with eight drones and 160 power. Shots are active render instances. The isolated L5 pacing pass reached 421 debris. Across all 37 campaign attempts, the largest debris count was 426/520 on phone L39 and the most sampled live shots were 120/240 on phone L19. Damage numbers remain readable up close. On the small screen the FLIPPED! reward briefly overlays the next barrel’s distant label.

### Web Audio and vibration

The first Play unlocked a native context in 43.8 ms desktop and 103.5 ms phone in the feedback suite. An analyser branched from the master in parallel with the destination. At 44.1 kHz each 32,768-sample window covered 743 ms. Maximum polling gap was 158.9 ms including the loss controls. **7,024 guided windows plus 254 loss windows** peaked at **0.3839**, with zero samples reaching full scale. Maximum logged cue gain was 0.22. The native graph included a compressor, a 2,049-point waveshaper and a 0.68 master.

The eight guided runs covered L1, 6, 18 and 40 on both screens. Their 3,863 cues included 1,616 minigun, 266 laser, 136 barrel hits and 16 gate flips. In an L18 desktop two-second interval the log recorded 24 minigun shots including drones, 12 boss breaks and a phase cue. In an L40 desktop boss interval it recorded 18 laser-family shots and 12 breaks. The short voice lifetimes make delivery cadence important. During overlapping functional work, the L40 desktop run took 81.7 real seconds for 25.1 simulation seconds. This series peaked at 5/16 desktop and 7/16 phone. The following serial measurements show how the pool behaved with a single browser active.

| Family | Events | Adjacent pairs | Rises | Register / fresh streak / wrap | Repeats / unexplained drops |
|---|---:|---:|---:|---:|---:|
| Gate ticks | 231 | 223 | 204 | 3 / 12 / 4 | 0 / 0 |
| Wall and boss breaks | 758 | 750 | 624 | 13 / 6 / 107 | 0 / 0 |

All **54/54** suppression windows held native audio time, produced no unmuted cues and recovered with fresh cues. The probes sampled 3,598 observations plus 453 during six queued L14 losses. Simulated blur, hidden and pagehide produced **zero background vibrations**. All six pending fail timers cleared. Fourteen foreground vibrations occurred with only sound disabled. Disabling both settings suppressed both outputs.

| Cut | Windows | Clock advances | Live cues | Recovered |
|---|---:|---:|---:|---:|
| Background while firing | 6 | 0 | 0 | 6 |
| Synchronous user mute | 12 | 0 | 0 | 12 |
| Synchronous background | 6 | 0 | 0 | 6 |
| Microtask user mute | 12 | 0 | 0 | 12 |
| Microtask background | 12 | 0 | 0 | 12 |
| Queued loss | 6 | 0 | 0 | 6 |

All 599 mobile vibration calls matched the bridge in the dedicated suite. All 595 adjacent pairs left at least 40 ms after the previous pattern, including rests. Minimum quiet gap was 40.8 ms. An additional 2,013 mobile campaign intervals had a 40.3 ms minimum. Eighty trusted rapid sound taps per viewport peaked at six UI pulses per rolling second. The seven patterns in milliseconds were tap [10], hit [15], charge [12,24,14], combo [18,22,26], evolve [20,28,34], win [25,45,55] and fail [40,30,40].

### Two-second bursts under isolated load

Both additional L40 runs won 3★ with a Laser and eight drones. I retained each log entry once, searched two-second real-time windows by highest simultaneous voice count and then cue count, and checked against the bridge high-water mark. The strongest overlap happened just as the stream hit a wall while gate and barrel effects were still playing.

| L40 | Burst start in page clock | Laser / breaks / barrel / gate | Voices / capacity | Master peak | Windows over full run | Full-scale samples |
|---|---:|---:|---:|---:|---:|---:|
| Desktop | 18,857 ms | 39 / 30 / 5 / 2 | 8 / 16 | 0.3717 | 612 | 0 |
| Portrait | 19,283 ms | 35 / 25 / 4 / 2 | 8 / 16 | 0.3664 | 605 | 0 |

Each burst included one gate tick and one flip. The independent 48 ms polls saw up to seven active voices in those windows. Both the per-cue log and the pool telemetry captured the eighth. A separate unmetered L40 pacing run reached nine. The cap is reported by the pool. No run saturated all 16 slots. The busiest boss intervals reached seven voices, 61 cues desktop and 64 portrait. Both full runs together yielded 1,468 cues with zero adjacent pitch repeats in another 93 tick and 277 break comparisons. The largest gap between master taps was 78 ms.

On the serial phone run, all 124 additional API patterns matched the bridge. All 123 intervals passed with a 45.7 ms minimum. Including the dedicated suite, campaign, L5 pacing and this L40 run, **2,798/2,798** measured phone intervals left at least 40 ms of quiet.

## V2 campaign, solver and saves

**80/80** selector launches matched. Each viewport showed four chapters of ten, eight HARD, four BLITZ and four BOSS tags with matching HUD labels. All 216 inspected text ranges fit. On the phone, 8, 8 and 7 small offsets at the L2, L5 and L6 seams respectively still crossed on blue. The L5 divider went from −1.10 to +2.282 and awarded +12. The L6 gate reached −6 / +12.

The 37 guided attempts produced 32 three-star wins and five losses. These cover 18 distinct desktop wins and 13 distinct phone wins, plus a second phone L40 win. The phone completed L1–6 in order at y=762. Desktop also completed the veteran sequence L1 → 6 → 12 → 18 and every level from 15 to 20 across sessions. The table shows paired wins. Shattered counts include corridor blocks. All attempts remain in the JSON.

| Level | Encounter | Initial boss cubes | Tier | Power desktop / phone | Shattered desktop / phone |
|---|---|---:|---:|---:|---:|
| 1 | First Fizz | 128 | 2 | 15 / 15 | 204 / 206 |
| 2 | Cherry Fork | 128 | 2 | 32 / 32 | 208 / 211 |
| 3 | Gold Rush | 128 | 2 | 14 / 14 | 201 / 204 |
| 4 HARD | Lemon Lock | 128 | 2 | 38 / 38 | 237 / 244 |
| 5 BLITZ | Rainbow Rush | 190 | 2 | 47 / 47 | 417 / 420 |
| 6 | Sunset Squeeze | 190 | 3 | 35 / 35 | 388 / 390 |
| 10 BOSS | Citrus Crusher | 190 | 3 | 62 / 62 | 455 / 454 |
| 14 HARD | Half and Half | 250 | 3 | 135 / 135 | 595 / 612 |
| 19 HARD | Overpressure | 250 | 3 | 117 / 111 | 532 / 526 |
| 20 BOSS | Foundry Enforcer | 250 | 3 | 156 / 153 | 537 / 544 |
| 30 BOSS | Reactor Goliath | 320 | 4 | 190 / 190 | 623 / 627 |
| 39 HARD | Eclipse Engine | 360 | 4 | 147 / 145 | 580 / 589 |
| 40 BOSS | Solar Sovereign | 360 | 4 | 160 / 160 | 668 / 669 |

The phone lost power once at L10 and three times at L20 with tier 1. Shifting toward the first L20 barrel earlier and holding it longer led to the tier 3 win. The screenshot-heavy L40 desktop pass left 47 cubes, triggered the 13% sweep hint and won on retry. Phone L40 also won at tier 3 before a longer hold on the Laser upgrade produced the paired tier 4 result.

### Independent solver rerun

The unmodified solver and core ran in a temporary directory. The 76,193-byte [solver report](solver_report.json) matched byte for byte, SHA-256 `4f9660638f52f3959bf62279ed79d2785608e31942bc97c94e4c37ec3fa4355d`. A separate decoder replayed 15 Hz steering changes. At each of 30, 60 and 120 Hz, all 40 routes won three stars with matching margins, all 40 idle and all 40 bad routes lost. L3 failed with either the barrel or gate alone. The tightest margin was 14.75% at L19 and 120 Hz.

The seeded run used 250 trials per strategy per level, **20,000 total, zero errors, zero softlocks**. All four aggregate targets and per-level limits passed. These are bot rates. They do not predict human retention.

| Band | Trials per strategy | Weak | Smart | HQ bands |
|---|---:|---:|---:|---|
| L1–2 | 500 | 98.20% | 100% | Pass |
| L3–10 | 2,000 | 33.85% | 98.40% | Pass |
| L11–30 | 5,000 | 13.68% | 93.26% | Pass |
| L31–40 | 2,500 | 6.84% | 84.92% | Pass |

### Save SDK

Both `check_bundle.py` modes and both shared `test_persistence.mjs --dir` suites ran on the pinned directories. The six cases covered reload, origin isolation and reset, malformed data, sandboxed storage, delayed cloud hydration and write, and disabled-module fallback.

| Adapter | L1 3★ score desktop / phone | Reloaded chapter / campaign | Back → Play |
|---|---:|---|---|
| Local | 4,045 / 4,040 | 3/30 and 3/120 | L2 on both |
| Mocked CrazyGames | 4,045 / 4,035 | 3/30 and 3/120 | L2 on both |

All four reloads retained a leading 3 followed by 39 zeros, tutorial completion and current/highest level 2. Mocked platform data matched local backup. Endless entered Wave 2 with 4,680 points and reloaded with that best and no campaign stars.

## Timing and runtime regressions

### R1-06 · First desktop steering

Each fresh process took Play coordinates at the ready event. Six clicked immediately and six waited 3.2 s. After entry, I pressed at (640,480) and moved to (510,480) over four steps. Chrome traces link the first trusted pressed move, the first negative player X after the game update, animation ID and flow, compositor submission, presentation and the exact matching `Display::FrameDisplayed`. Earlier frames still showing the old position were excluded. All 12 matched `STATE_PRESENTED_ALL`.

| Play delay | Six matched display times in ms | Under 100 ms |
|---|---|---:|
| 5.4–9.9 ms | 24.736, 21.197, 50.441, 26.415, 30.714, 31.266 | 6/6 |
| 3,208.2–3,210.8 ms | 26.505, 54.294, 31.905, 23.898, 25.336, 33.115 | 6/6 |

### V2-01 · Rapid Pause → Levels

From L9 I tapped Pause and the measured center of Levels. **25/25** rapid trials met both timing criteria of 55–70 ms. Pause click to Levels down ranged from 58.1 to 69.8 ms, paused DOM to down from 55.9 to 66.8 ms. All 25, five settled taps and 44 timing controls kept the button at 43 px through release and opened the ten-level grid.

### R5-04 · Fresh Retry

After an untouched L3 or L4 defeat, I timed from trusted Retry down through the playing state, the first positive simulation time and the second animation callback. All six runs were below 300 ms. A leftward drag worked immediately after each restart.

| Fresh process | Playing DOM, ms | Positive elapsed, ms | Second frame, ms |
|---|---:|---:|---:|
| Desktop L3 | 3.1 | 91.2 | 95.4 |
| Desktop L4 | 2.6 | 7.2 | 57.2 |
| Desktop L3 repeat | 1.8 | 11.8 | 60.0 |
| Phone L3 | 4.6 | 63.0 | 67.1 |
| Phone L4 | 3.0 | 64.4 | 67.9 |
| Phone L3 repeat | 2.3 | 42.5 | 49.8 |

### SwiftShader pacing

Each run used a fresh Chromium process with one page, no screenshots and no trace. The interval covers browser animation timestamps after simulation second 1 until 50 ms before the result. All three won 3★. No layout shifts occurred within 500 ms either side of the observed weapon upgrades, including the phone L5 transition at 3.73 s.

| Run | Samples | Median / p95, ms | Worst gap, ms | At simulation second | ≥200 ms |
|---|---:|---:|---:|---:|---:|
| Phone L5 | 346 | 33.4 / 83.3 | 133.4 | 3.167 | 0 |
| Desktop L1 | 259 | 49.9 / 66.8 | 133.3 | 3.923 | 0 |
| Desktop L40 | 685 | 33.3 / 66.7 | 100.0 | 2.434 | 0 |

The 15 steering and pacing processes reached stage-ready in 4.14–5.00 s. Shared load mattered. Two of seven overlapping campaign pages took longer than ten seconds to become ready (10.59 s desktop, 10.53 s portrait). During the first prompt-only run, the bridge reported a 166.7 ms p95. The serial runs pass the 200 ms limit with visible frame variation on software rendering.

The WebGL2 probes recorded 6,754 monitored calls across 22 pages. There were zero `readPixels` or `getBufferSubData` calls, and zero monitored creations, shader compilations or program links from the first Play pointerdown onward. Across 122 completed page logs and 384 counted package responses there were zero console errors or warnings, uncaught page errors or HTTP responses ≥400. This tally excludes the separate persistence suites and intercepted SDK URL.

### R7-01 · First Help close on portrait

On fresh L1 after 0.2 s I tapped Help, then × at (348,171). The gap measures delivered pointerup to pointerup. Resume starts at × release and requires both simulation time and frame count to advance. The first six rows below are the qualifying 30–50 ms trials. The last two show every miss from the controls.

| Process | Gap, ms | Elapsed seconds | Frame | Resume, ms |
| --- | --- | --- | --- | --- |
| quick35 | 46.3 | 0.3328 → 0.3602 | 14 → 15 | 31.3 |
| quick36 | 46.4 | 0.2940 → 0.3021 | 14 → 15 | 20.3 |
| quick40 | 37.0 | 0.2606 → 0.2690 | 13 → 14 | 18.1 |
| quick44 | 37.6 | 0.3282 → 0.3718 | 14 → 15 | 56.3 |
| quick47 | 35.7 | 0.3449 → 0.3708 | 14 → 15 | 37.3 |
| quick48 | 33.4 | 0.3355 → 0.3577 | 13 → 14 | 27.1 |
| quick8 | 162.3 | 0.3499 → 0.3999 | 13 → 14 | 150.7 |
| quick18 | 255.6 | 0.2976 → 0.3476 | 10 → 11 | 180.4 |

**6/6 qualifying, 46/48 overall below 150 ms.** All 48 actual closes worked on the first try, including one- and five-move backdrop swipes. In the two slow cases the dialog was gone at the zero-delay check. The next animation callback arrived at 149.7 and 179.9 ms. CPU pressure was elevated on the shared host, but these observations cannot isolate the cause. Ten follow-ups at gaps of 108.6–263.0 ms resumed in 14.4–49.9 ms.

There were 60 fresh sequences in all. In 12 calibration attempts the second contact began on the underlying Skip control before the dialog opened. There was no × release to time. Those rows have null timings in the JSON. Across the full 60, the guide survived with **zero unintended Skips**, another drag steered left, and one intentional Skip worked. Timer calibration changed the input spacing only. The game clock ran normally.

## V2 regression register

All 14 entries were closed in the [second V2 audit](internal_playtest_v2_r2.json). The [first V2 audit](internal_playtest_v2.json) records the prior failures. The entries below describe the observed behavior on this build.

| ID | Prior severity | V3 | Retest |
| --- | --- | --- | --- |
| R1-01 | P1 | Pass | Both rescue objects, all 1,034 opaque boss samples, two six-cube idle losses and two late wins. |
| R1-02 | P1 | Pass | Four SVG cards, both loss rules, exact pause, resume and replay on both sizes. |
| R1-03 | P2 | Pass | Zero adjacent repeats in 316 tick and 1,027 break comparisons including serial L40. |
| R1-04 | P2 | Pass | All 2,798 sampled phone gaps passed across the four stated groups. |
| R1-05 | P2 | Pass | Gate values clear at both rails and during the L6 upgrade. See V3-03 for the separate barrel label. |
| R1-06 | P2 | Pass | 12/12 trace matches below 100 ms and all three untraced pacing runs below 200 ms. |
| R1-07 | P2 | Pass | 32/32 gesture checkpoints including cancellation and reset boundaries. |
| R5-01 | P2 | Pass | 54/54 clock holds and clean recoveries including six queued failures. |
| R5-02 | P2 | Pass | Only the six visible title controls took focus. |
| R5-03 | P2 | Pass | 48/48 actual first closes worked, including one- and five-move backdrop swipes. |
| R5-04 | P2 | Pass | 6/6 fresh Retry trials below 300 ms with immediate steering. |
| R6-01 | P1 | Pass | Zero accidental Skips, all 60 deliberate Skips worked. |
| R7-01 | P2 | Pass in V2 band | 6/6 in the V2 rapid band under 150 ms. Wider-interval misses remain open as V3-01. |
| V2-01 | P2 | Pass | 25 rapid, five settled and 44 extra touches opened the selector at 43 px. |

## Open findings and retest plan

### V3-01 · P2 · Fresh Help return under load

On portrait L1 tap Help then ×. At gaps of 162.3 and 255.6 ms, the first advancing frames took 150.7 and 180.4 ms. Both dialogs had already closed. These two cases fell outside the V2 rapid band.

Profile the first resumed frame under CPU contention. Repeat both the 30–50 ms case and the wider intervals with frame and input traces. Keep the advancing frame below 150 ms without releasing a click onto Skip.

### V3-02 · P2 · L2 near-miss advice

Reach the L2 boss with one barrel, no flips and seven cubes left. The result recommends flipping gates. The three-star blue route also had zero flips.

Prefer an outer-arm sweep hint on a near-clear. Retest the seven-cube loss and a low-power gate loss separately.

### V3-03 · P2 · Portrait label overlap

Watch the first L1 flip on a 390×844 screen. FLIPPED! briefly overlaps the next distant barrel label. The HP separates before the player needs to aim.

Move the reward off the projected HP label during overlap. Verify both text boxes during the flip and the approach to gold.
