# Voxel Gate Blitz · Independent Open Beta and marketing review

**OPEN_BETA_CERTIFIED** · Round 5 · 29 December 2026 · Build `9c792c4`

**6/6 dimensions passed · P0 0 · P1 0 · P2 2**

The first gate flip registered within 2.3 seconds of navigation on both screens. Following the hand through the gate doubled the escort count. Both cold runs showed Triple Spread and breaking blocks by the five-second tile. Both earned three stars with one drag.

[Desktop timeline](open_beta_10s_desktop.jpg) · [Portrait timeline](open_beta_10s_mobile.jpg) · [Cover](../cover.jpg) · [Audit and file hashes](open_beta_audit.json)

## Section 4 decision

| Official dimension | / 10 | What drove the score |
|---|---:|---|
| First 3 seconds | **8.6** | The purple robot and mismatched gates give me something to decide immediately. The dots linger past one second. |
| First hit within 10 seconds | **9.2** | A bright reversal, two more escorts and a volley through the wall give three distinct payoffs before the boss. |
| Zero-friction flow | **8.9** | One thumb can follow the whole sequence. Auto-fire earns the first flip before the mobile drag moves sideways. |
| One more try | **8.9** | The second boss looks familiar. A higher combo, a one-hit miss and a specific correction make the next attempt attractive. |
| Cover promise delivery | **8.7** | The opening fork, visible bot, gold barrel and four escorts arrive quickly. The first opponent is smaller and yellow. |
| Viral and UA clipability | **8.8** | The gate reversal reads in silence and 255 is a score to challenge. The portrait card covers much of the debris. |

Each dimension clears **8.5**. First hits clear **10,000 ms** on both screens. All original P1 upgrades work in live play. **OB1, OB2 and OB3 are closed.** This decision covers the simulated Open Beta gate only.

## Cold launches

All times below are **ms from browser navigation** unless a row specifies another origin. Interactive means enabled PLAY passed a center hit test after loading. First input is its trusted click. First hit uses the first unmuted `gate_flip` cue. The confirming states showed a 100-point gain, 69 / 67 debris pieces and 0.16 shake. The isolated starter shots did not qualify.

| Milestone | Desktop · 1280×720 | Touch · 390×844 |
|---|---:|---:|
| First paint and FCP | 97.6 | 56.1 |
| Interactive | 1,111.0 | 1,165.6 |
| First input | 1,423.0 | 1,477.0 |
| Canvas press / first lateral move | 2,042.3 / 2,201.9 | 2,130.1 / 2,304.8 |
| **First hit** | **2,204** | **2,262** |
| First +10 sample / positive pass cue | 2,956 / 3,628 | 2,894 / 3,555 |
| Gate consumed and first right cue / right move | 3,676 / 4,062 | 3,594 / 3,957 |
| First wall break / Triple Spread | 4,644 / 4,861 | 4,490 / 4,659 |
| **PLAY to Triple Spread** | **3,438** | **3,182** |
| First boss block / showdown | 7,181 / 7,997 | 6,861 / 7,647 |
| Win / Next ready | 13,816 / 14,272 | 13,335 / 13,796 |
| Next click / Level 2 playing sample | 15,517 / 15,523 | 14,904 / 14,919 |

### What the first 16 seconds look like

Each row begins at a tile measured from first game paint. Counts and peaks cover the following second. Pairs show **desktop / touch**. The [audit](open_beta_audit.json) also includes bins measured from navigation.

| t | Sound cues | Master peak | What changes |
|---:|---:|---:|---|
| 00 | 0 / 0 | 0.000 / 0.000 | The wordmark and purple bot frame the +14 / −2 choice. |
| 01 | 4 / 4 | 0.135 / 0.135 | The dots persist at the tile. PLAY appears and the first volley starts. |
| 02 | 14 / 14 | 0.306 / 0.318 | The −3 left lane flashes blue. The bot is visible above the fork. |
| 03 | 7 / 8 | 0.308 / 0.318 | Both show +10. Holding left collects it before the cue changes. |
| 04 | 14 / 14 | 0.341 / 0.360 | Power is 20. The hand points right. Shots hit the wall and the gold barrel bursts. |
| 05 | 16 / 18 | 0.314 / 0.274 | Both show the red gun and Triple Spread in full light. |
| 06 | 14 / 13 | 0.296 / 0.324 | The wall opens along the path of the sweep. |
| 07 | 17 / 17 | 0.349 / 0.343 | The bracket moves to the bot. Both volleys chip away its armor. |
| 08 | 13 / 12 | 0.361 / 0.332 | The boss meter replaces the approach bar. |
| 09 | 15 / 14 | 0.319 / 0.331 | The bullet stream cuts into the torso. |
| 10 | 14 / 14 | 0.279 / 0.275 | Sky shows through the body as the volley changes sides. |
| 11 | 14 / 14 | 0.265 / 0.279 | The bot separates into strips. The target bracket remains bright. |
| 12 | 13 / 13 | 0.291 / 0.331 | The last rows shrink to scattered cubes. |
| 13 | 10 / 4 | 0.342 / 0.364 | Touch has one cube left at the tile. Both trigger the final burst during this second. |
| 14 | 0 / 2 | 0.332 / 0.132 | Desktop shows flying cubes. Touch shows 231 combo and advances during the interval. |
| 15 | 5 / 10 | 0.135 / 0.202 | Desktop shows the same peak and advances. Touch already faces −6 / +4. |

## Rechecking the three findings

### OB1 · Closed · Collect before turning

“Hold LEFT” stayed visible through the final samples before pickup at 3,627 / 3,554 ms. The first “Slide RIGHT” samples already showed the consumed left +10, power **10 → 20** and escorts **2 → 4**. The player moved right another 386 / 363 ms later. No Skip, cancellation or rescue was needed.

Shots reached the wall before the barrel broke. The upgrade registered at track position 31.89 / 31.55, before the original barrel at 38 and the wall at 55. Both cold runs finished Level 1 with **4,110 points, 231 combo, 216 voxels and three stars**.

### OB2 · Closed · First paint and the first five playable seconds

The first painted page shows the wordmark, horned bot and +14 / −2 gates on both screens. The 3D title resembles the cover closely. Play opens with a more interesting choice. The left lane starts at −3 against +2, and two escorts become the pictured four by collecting the flipped gate. The yellow bot is visible beyond the gold barrel from the first fork.

| Visible frame from sheet zero | Desktop | Touch |
|---|---:|---:|
| Startup art | 0.00 s | 0.00 s |
| Loading dots still visible | 1.00 s | 1.00 s |
| First visible PLAY | 1.08 s | 1.16 s |
| First blue left panel | 2.24 s | 2.28 s |
| First visible Triple Spread | 4.84 s | 4.68 s |
| Level 1 voxels broken by +5 s, sampled | 19 | 23 |

The spotlight starts at 0.28. The first zero readings for gate, barrel and sweep were **2,153 / 4,127 / 4,913 ms** on desktop and **2,176 / 4,184 / 4,704 ms** on touch. It briefly dims the new target, then lifts. The bracket remains visible in full light throughout boss damage.

**Timing limitation.** Both scored recordings missed Round 4’s +1.00 s PLAY target. The final brief defines OB2 by recognizable first paint and delivery within five playable seconds. Section 4 sets the ten-second first-hit deadline. I kept the one-second miss as a P2. In the slower continuous run Triple Spread appeared at raw 5.76 s, with upgrade onset **4,238.1 ms after PLAY**. Sub-second readiness remains unproven.

Two short, unrecorded repeats reached interactive PLAY at 1,054.9 / 1,025.2 ms from navigation. A separate clipboard check that overlapped frame extraction had a 2,919.3 ms FCP and 3,983 ms interactive time. These checks show variability on the shared host. The scores use the original cold recordings.

### OB3 · Closed · Burst, challenge and defeat tip

| Continuous desktop recording | Level 1 | Level 2 |
|---|---:|---:|
| First and last unobscured burst frames | 15.20–15.64 s | 33.08–33.48 s |
| First card fade | 15.68 s | 33.52 s |
| Clear frames / duration | 12 / 480 ms | 11 / 440 ms |
| Win cue to hit-testable Next | 453 ms | 442 ms |
| Rank / stars | S+ BLITZ / 3 | S+ BLITZ / 3 |
| Score / best gain | 4,110 / +4,110 | 4,190 / +80 |
| Voxels / gates flipped | 216 / 1 | 232 / 1 |
| Observed peak / advertised combo | 231 / 231 | 255 / 255 |
| One Next click to playing sample | 11 ms | 9 ms |

At raw **34.32 s** the card says “BEAT MY 255 COMBO!” At **34.76 s** it shows “COPIED!” With clipboard access granted, the text read back exactly as “⚡ Voxel Gate Blitz · LVL 2 ★★★ · 4190 PTS · 255 COMBO — Beat my run!”

Separate right-lane wins produced B-RANK with one star and A-RANK with two. Both showed the blue-gate improvement tip and copied the correct stats offline with permission. Chromium denied default writes online and offline. The button stayed at COPY CHALLENGE with no explanation. Granting permission offline produced COPIED! and matching text. This silent denial remains a P2.

At raw **38.80–38.88 s** the right barrel reads **1**. Power drops from 6 to 3, then the −3 gate drains it. At **42.96 s** the loss card reads “Gold barrel was only 1 hit short — aim right sooner!” One Retry click restored power 6 and barrel 17 in the next playing sample, **6 ms** later. The restored track is visible at **44.24 s**.

## Four review perspectives

**A · TikTok / Poki scroller.** The dots are the only stretch I would cut from the opening. The change from a red penalty to a blue +10 makes me want to stay in that lane. By ten seconds from paint, 156 / 162 blocks are gone. The burst and the next fork land before either cold recording ends.

**B · One-thumb commuter.** PLAY sits low at (195, 667). The first drag fits x 167–271 and y 676–682, clear of the gate. The flip precedes the first sideways move by 42.8 ms. Collecting the bonus feels more deliberate. The 336 × 61 px Next button sits about 200 px above the drag. The portrait card is readable but obscures most of the burst once it appears.

**C · Core retention player.** The second fork shows +12 beside −7 at raw 25.12 s. Power rises 8 → 16 → 28 and the squad grows 1 → 3 → 6. The higher peak and +80 best gain reward the second sweep. The strongest reason to replay is the visible one-hit miss. I know which direction to move earlier.

**D · Viral UA and growth director.** A 3–8 s clip sells destruction but misses the flip. Raw mobile **1.96–6.96 s** makes the penalty, reward and wall collapse legible without audio. For Shorts, the full run offers **32.96–34.76 s** from last hit to copied challenge, or **38.80–43.80 s** for a near miss that invites corrections.

## Top three growth tests

1. **P2 · Lead with the red gate.** Compare the uninterrupted mobile 1.96–6.96 s clip with a title-led cut. Keep the yellow boss and actual gate values in the thumbnail. Compare three-second holds and starts reaching the first pickup.
2. **P2 · Keep the challenge usable when copying fails.** On denied write, expose selectable challenge text without moving Next. Test at 390 px offline and compare successful shares and Next taps.
3. **P2 · Shorten the wait behind the dots.** Profile first paint to visible PLAY across repeated cold launches under varying load. Defer nonessential menu work and track the 90th percentile alongside first-drag response.

## Evidence and limits

- Both builds match `assets/index-BLGXBpmY.js` SHA-256 `86739e88c22e913ff4935373402e4e4461f5751a6224d1ddde50509996c1a5df`. The served HTML matches the pinned source after Vite entry substitutions. I played `dist/` and verified CrazyGames on disk. No rebuild.
- Playwright recorded fresh Chromium 131 sessions over no-store local HTTP. The first two videos are the original cold takes. An earlier full attempt broke the barrel and lost at the wall. I recorded the requested miss from a fresh launch. All retained takes are continuous, with trusted inputs, no game-state writes, no skipped screens and no game-clock changes.
- Raw files in `/tmp/open_beta_013-voxel-gate-blitz/` are `first_15s_desktop.webm` (19.40 s), `first_15s_mobile.webm` (19.56 s) and `full_round_climax.webm` (45.92 s). An in-memory Playwright recorder adjustment maps browser swaps to elapsed 40 ms ticks. Encoded lengths differed from elapsed time by at most 69 ms.
- Both initial white swaps preceded first paint. Artwork swaps at navigation 97.48 / 56.17 ms correspond to the FCP entries. FFmpeg 1010 sequential decode confirmed the first game frame at raw 0.04 s. The sheets use frames `1 + 25 × second`. Canvas added labels outside each image and encoded the JPEGs. I inspected both final sheets (387,055 / 391,610 bytes), the cover, opening sequences, cold tails, full-run overview and close frames around both bursts, copy, miss, defeat and retry.
- The videos are silent. A passive master tap measured Web Audio at 44.1 kHz with zero dropped samples. Same-sound voices within 8 ms count as one cue. Decay can cross into a second without a new cue. These are simulated sessions on software WebGL with emulated touch. They cannot establish physical handset comfort, speaker quality, live ad performance or population retention.
