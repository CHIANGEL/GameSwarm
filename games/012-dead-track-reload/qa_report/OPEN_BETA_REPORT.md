# Dead Track Reload v3.1 · Final Open Beta Round 3

**OPEN_BETA_CERTIFIED · 6/6 · 8.783/10 · P0 0 · P1 0 · P2 3**

Both openings turned one left swipe into an eight-kill barrel explosion before 4.4 seconds. The right swipe then took the combo from ×33 to ×57 before eight seconds. **Cover delivery is the narrowest pass at 8.5.** The cover compresses several real encounters into one frame. The pictured gold ricochet arrives after the five-second comparison window.

Reviewed on 2026-12-29 UTC against [the Round 3 spec](../specs/open_beta_round3.md) and [the beta protocol](../../../docs/SIMULATED_OPEN_BETA_PROTOCOL.md). One independent non-development reviewer simulated four perspectives. These scores assess the footage. Actual paid traffic, sharing and retention rates remain unmeasured.

| Evidence | Scope |
|---|---|
| [Desktop timeline](open_beta_10s_desktop.jpg) | 1280 × 720 mouse, 18.00 s, 450 decoded frames |
| [Mobile timeline](open_beta_10s_mobile.jpg) | 390 × 844 single-touch emulation, 18.00 s, 450 decoded frames |
| Full round | 390 × 844 touch, 41.68 s, 1,042 decoded frames, PLAY through both victory cards |
| [Cover](../cover.jpg) and [wall-clock audit](open_beta_audit.json) | Includes media hashes, input times, per-second feedback, audio peaks and card values |

All three cold HTTP sessions served `dist/assets/index-BAQlgAHp.js`. The file and all three response bodies had SHA-256 `560df22a44306c4267ce8ea84df20d66da15e928a79fd2df23f3a70ba83a1f09`.

## Scorecard

Each column represents one simulated perspective. Each dimension gets the unweighted mean of its four ratings. The overall mean gives all six dimensions equal weight.

| Dimension | A · Scroller | B · Thumb | C · Regular | D · Growth | Score |
|---|---:|---:|---:|---:|---:|
| First 3 s hook | 8.6 | 8.7 | 8.5 | 8.6 | **8.6** |
| 10 s dopamine | 9.4 | 9.3 | 9.2 | 9.3 | **9.3** |
| Zero-friction flow | 8.9 | 9.1 | 8.8 | 8.8 | **8.9** |
| One-more-try pull | 8.5 | 8.6 | 8.7 | 8.6 | **8.6** |
| CTR promise delivery | 8.5 | 8.5 | 8.5 | 8.5 | **8.5** |
| Viral and UA clipability | 8.8 | 8.7 | 8.7 | 9.0 | **8.8** |

## What happened on the clock

Times run from navigation and include startup, title and PLAY. The first strong hit requires the barrel detonation, the eight-kill jump and matching feedback. An isolated kill earns no credit for this gate.

| Milestone | Desktop | Mobile |
|---|---:|---:|
| Visible, actionable PLAY | 370 ms | 348 ms |
| Effective PLAY click | 1,146 ms | 1,154 ms |
| First kill | 1,466 ms | 1,481 ms |
| First lane change | 2,901 ms | 3,000 ms |
| **First strong hit** | **4,233 ms** | **4,347 ms** |
| Triple Shotgun equipped | 6,266 ms | 6,331 ms |
| **First Overdrive** | **7,916 ms** | **7,932 ms** |
| Shots / kills / combo at 10 s | 147 / 54 / ×60 | 146 / 54 / ×60 |
| Swipes / lane changes / mis-taps through 18 s | 3 / 4 / 0 | 3 / 4 / 0 |

Both openings went from 7 to 15 kills and 2,800 to 9,800 points on the barrel. The prism took 28 kills to 51 and 21,600 points to 41,200. Both registered 40 unmuted game cues in the 7–8 s bin and reached a sampled peak of 0.577 full scale in the 8–9 s bin. Both fired 36 shots per second from 8 to 10 s.

## Four audience reads

| Time | A · TikTok / Poki scroller | B · One-thumb commuter | C · Casual regular | D · Overseas acquisition and growth |
|---|---|---|---|---|
| 0–3 s | The white first frame clears quickly. The truck and crowd sell the game behind one obvious PLAY button. Three kills by 3 s buy my attention. | PLAY sits low. The lit left lane, arrows and moving hand agree. I can steer without reading the small secondary text. | Auto-fire starts immediately. The barricade gives the first move a purpose. | The brand and canyon are legible at feed size. A raw three-second opening ends just as the truck moves left, before the best effect. |
| 3–6 s | The orange blast and blue sweep make the payoff obvious even muted. “BOOM! x8” lasts long enough to read. | Staying left keeps the gun on the gate. The hand switches to HOLD and leaves the road visible. | The gate value climbs as shots land. Staying put feels productive. | The explosion at 4.44 s desktop and 4.52 s mobile gives the opening a strong payoff. The cover's +4 is still charging at 5 s. |
| 6–10 s | The lit prism draws my eye across the road. The gold arcs clear three lanes in one swipe. This is the clip I would replay. | An 84 px drag crosses both lanes. The three floating captions stay below the progress strip. | ×33 to ×57 gives me a target to beat. The cleared stretch immediately after the zap feels quieter. | A continuous 5.60–8.60 s portrait cut shows +4, shotgun, swipe, ricochet and the gold stream. The cause and effect survive sound-off viewing. |
| 10–20 s | The road looks sparse at 12–14 s. The boss bar and large enemy pull my eyes back. | A short return swipe centers the truck. I can hold through the boss and reach NEXT below the score. | The first boss falls without forcing a late dodge. The ×74 card gives me a stronger reason to replay than survival alone. | The explosion and branded challenge work as a closing shot. Two perfect clears give little material for a near-miss ad. |

The opening clips stop at 18 s. The continuous portrait run supplies the first settlement and the rest of the 15–60 s assessment through 41.68 s.

### B · Portrait clearance

At 390 × 844 the progress strip ends at y = 126.25 CSS px. At 8.00, 8.20, 8.48 and 8.68 s the top dark outline of RICOCHET! was at y = 153–154 px. The three-line stack left roughly 27 px clear at its closest sampled point. The distance, score and combo stayed readable. The separate full run also cleared the strip at 23.24 s (FLIPPED!), 26.72 s (BOOM! x16) and 31.56 s (RICOCHET! / OVERDRIVE!). No overlap appeared in these samples.

### C · One continuous run

| Elapsed | What the footage and telemetry show |
|---|---|
| 15.844–19.427 s | Boss guidance, 2 HP visible on the boss at 18.44 s, defeat at 18.577 s, then the first win. |
| 20.24 s | DEAD-TRACK RELOAD · LV.1, three stars, S+ PERFECT, **×74**, 58,550 points, 340 shots, ZERO HITS. The red ribbon challenges the viewer to beat ×74. |
| 21.022–21.033 s | NEXT click to Level 2 playing took **11 ms**. The complete win-to-Level-2 interval was **1,606 ms**, including 1,595 ms on the result. |
| 21.56–24.12 s | Red −2 became −1, flipped at 23.027 s, then appeared blue +1 and +3. This gives the second run a new goal within two seconds of starting. |
| 26.577–31.311 s | Left barrel, center shotgun at 30.443 s, then right prism and Overdrive. The second prism raised the combo from ×33 to ×49. |
| 38.293–41.68 s | Boss shattered, Level 2 won at 39.193 s. At 39.68 and 41.16 s the branded three-star S+ PERFECT card showed **×63**, 47,800 points, 355 shots, ZERO HITS and a matching challenge. |

The red gate reversal is the strongest reason to press NEXT. Two full-health wins also make the limitation clear. For the first two levels the motivation to repeat comes mainly from beating the combo.

### D · Cover and advertising judgment

The [cover](../cover.jpg) promises a blue truck, canyon, cowboy zombies, two gate colors, a barrel and gold ricochets. The 1 s title frame already shows that cast and a blue +2 opposite red −2. By 5 s both live runs have delivered 33 shots, 15 kills, the left dodge, the barrel sweep and a charging shotgun gate. These are enough to substantiate the steering and auto-fire promise.

The cover packs the crowd closer and shows +4 and lightning together. The playable gate is around +2 at 5 s, reaches +4 around 6 s and the ricochet lands around 8 s. The playable red flip belongs to Level 2. This timing gap costs the cover dimension its margin above the pass line. I would use the real prism sequence for the ad and keep the branded combo card as the challenge.

## Three growth experiments

All three are **P2**. No P0 or P1 issue remains open in this review.

1. **Match the first five seconds.** Test a cover using the real +2 gate and barrel sweep against the present +4 ricochet composition. Compare the share of impressions reaching the barrel burst and 10 s retention alongside CTR. This catches clicks lost to a mismatch.
2. **Give the shotgun another target.** Both openings fired 35 shots with zero kills from 12 to 14 s. Test a small breakable formation on the return to center. Measure boss reach and Level 2 starts per PLAY, with first-level damage as a guardrail.
3. **Make the challenge portable.** Test a secondary share action for the branded ×74 or ×63 card with a same-level challenge link. Keep NEXT in place. Measure accepted challenges per 100 wins and check for a drop in NEXT taps.

## Capture and verification

Playwright 1.49.1 recorded fresh Chromium contexts over local HTTP with trusted mouse or single-touch actions. The scripted player followed the prompts and road milestones at human pace. No level loads, skips, game clock changes or debug actions were used. Portrait findings apply to Chromium touch emulation.

A discarded desktop trial revealed drift from the recorder rounding each frame interval. For the three reviewed runs an in-memory recorder adapter selected frames on cumulative 40 ms ticks from Chromium wall timestamps. All three WebMs decoded fully at 25 fps. The initial white frames are retained. Built-in FFmpeg extracted t=00s through t=15s. Browser canvas added stamps and the 4×4 layout because this FFmpeg build lacks text and tile filters.

Interactive time uses the later of PLAY hit-test readiness and first contentful paint. The audit records both timestamps. State changes use the first observed animation frame. The silent WebMs are paired with live Web Audio cue logs and a passive analyser of the final gain. The audit distinguishes cue counts, simulation events and measured waveform peaks. Raw recordings and working frames are temporary under the protocol.
