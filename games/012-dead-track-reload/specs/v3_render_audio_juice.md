# Worker V3-B Spec: 3D Flashing Onboarding Runways + Bullet-Storm VFX + Polyphonic Layered Audio & Continuous Haptics

## Mission (Owner Direct Critique Overhaul)
The owner explicitly criticized v2.0 for:
1. Sparse onboarding with almost no flashing highlights / glowing visual cues guiding the player through lanes.
2. Weak hit feel & sparse sound effects (needed continuous rapid bullet-storm feedback and rich **layered overlapping audio** where gunshots, hit ticks, gate charge chimes, horde pops, and explosions stack together into an exhilarating symphony!).

Upgrade the 3D renderer, Web Audio synthesizer, and haptics engine to deliver **unmistakable flashing 3D visual guidance + continuous bullet-storm VFX + polyphonic layered audio**, while **preserving 55–60 FPS SwiftShader performance (zero mid-run DOM allocations, zero frame spikes)**!

## Strict File Ownership
You may ONLY modify these 3 files inside `games/012-dead-track-reload/`:
- `src/render/threeRenderer.ts`
- `src/audio/synth.ts`
- `src/audio/haptics.ts`

Read `src/core/types.ts` (already updated and locked by Lead) before coding. DO NOT touch `src/core/*`, `src/ui/*`, `src/main.ts`, `index.html`, or anything outside `games/012-dead-track-reload/`.

## 1. 3D Flashing Visual Guidance & Bullet-Storm VFX (`src/render/threeRenderer.ts`)
Keep our existing 4-chapter canyon visual style, zero-allocation static batching, WebGL-native pre-warmed sky callouts, and zero `#83FFE7` palette discipline — and add:
1. **Pulsing Neon-Gold Target Lane Carpet & Scrolling Chevrons (`tutorial.highlightLane`)**:
   - Whenever `state.tutorial.active && state.tutorial.highlightLane !== null`, illuminate that entire lane ahead of the buggy (`z + 2` to `z + 52`) with a **bright pulsing golden-emerald glowing runway strip** + **6–8 animated forward-scrolling glowing chevron arrows (`>>>`)** pulsing at ~4 Hz!
   - Whenever `state.tutorial.dangerLanes.length > 0`, flash those danger lanes with **pulsing crimson-orange hazard stripes** (`z + 4` to `z + 44`) so GO HERE vs AVOID HERE is legible in 0.2 seconds with zero reading!
2. **3D Pulsing Target Halo Ring, Bouncing Beacon & Screen Projection Helper (`tutorial.targetEntityId`)**:
   - Around the exact entity matching `tutorial.targetEntityId` (Blue Evo Gate, Red→Blue Flip Gate, Prism Crystal, Fuel Barrel, Boss), render a **large glowing animated pulsing dual ring + bright bouncing down-arrow (`▼`) hovering above it** so the player's eyes lock on immediately!
   - **REQUIRED Public Method on `ThreeGameRenderer` (used by Worker V3-C's dark spotlight cutout!)**:
     ```ts
     getTutorialSpotlightScreen(state: Readonly<CoreState>): { x: number; y: number; radius: number; visible: boolean } | null
     ```
     Projects the exact screen coordinates (`0..canvasCssWidth`, `0..canvasCssHeight`) of `state.tutorial.targetEntityId` (falling back to `(highlightLane, state.z + 20)` if no entity id) using the live Three.js camera so the HUD dark spotlight dim mask & dual glowing pulse rings lock dead-center onto the 3D target on both 1280×720 and 390×844!
3. **New v3.0 Entity Visuals**:
   - **Staggered Zombie Horde Packs (`entity.subX`)**: Render each `zombie` at `laneX + (entity.subX ?? 0)` so packs visibly form wide surging squads that pop one by one under bullet fire!
   - **Shootable Blue Evo Gate (`evo_gate`)**: Crisp glowing blue portal showing live pumped value (`+2`, `+3`, `LV.2 SHOTGUN`) that **pulses & scales briefly (`hitFlash`) every time bullets tick its number upward**, with a crisp charge fill bar along the bottom edge!
   - **Shootable RED→BLUE Flip Gate (`penalty_gate`)**:
     - When `entity.value < 0`: Bold **glowing CRIMSON-RED portal** showing `-2`, `-3`, etc. with a flashing charge bar as bullets hammer it!
     - The instant `entity.value >= 1`: **Flips dynamically to electric CYAN-BLUE** showing `+1`, `+2` with a burst of cyan/gold flip sparks!
   - **Gold Supply Crate (`supply_crate`)**: Chunky gold-banded crate with HP crack flash & `+POWER` badge.
   - **Keep Boss HP bar SINGLE (HUD-only)** and keep Brute 3-segment HP bars cleanly separated from gate plaques (preserve V2-03 clearance!).
4. **Continuous Bullet-Storm VFX (Zero Allocation / Pooled Instanced Meshes!)**:
   - Support up to **96+ simultaneous visible glowing tracer projectiles** using `projectile.barrelOffset` so Twin SMG / Triple Shotgun / Hyper Minigun / Plasma Gatling fire visually lush multi-barrel streams!
   - During `state.overdriveActive`: turn tracers **blazing gold-white**, add golden turret aura + subtle high-speed edge streaks on the canyon sides!
   - Rapid **alternating dual/triple muzzle flash bursts**, **spinning brass shell casing particles**, **dense hit-sparks** on every bullet impact, **popping voxel debris chunks** on zombie/brute/crate/barrel kills, and **micro camera punch + turret recoil**!
   - CRITICAL PERF RULE: Pre-allocate ALL particle/shell/chevron/halo/projectile instanced buffers & textures at init time (`0` mid-run `new Mesh`, `0` mid-run `CanvasTexture`, `0` DOM insertions) so desktop 1280×720 SwiftShader holds **>= 50–60 FPS with 0 consecutive long frames (> 50.5 ms)**!

## 2. 4-Bus Polyphonic Layered Web Audio Engine (`src/audio/synth.ts`)
Directly solve the owner's critique ("缺少频繁的打击音效和碰撞反馈……不同音效叠加在一起才会很爽、有叠加感"):
- **Polyphonic 4-Bus Mixing Architecture** routed into a soft `DynamicsCompressorNode` (`threshold: -14, knee: 18, ratio: 6, attack: 0.003, release: 0.08`) → `masterGain` (`0.68`):
  1. **Rapid Gunfire Bus (`auto_fire`)**:
     - Allow crisp rapid firing up to **~18–22 triggers/sec** (cooldown only `42ms`, NOT 110ms!) with subtle ±5% pitch jitter so continuous auto-fire sounds organic, punchy, and tactile — NEVER harsh or muddy!
     - Distinct weapon timbres:
       - `T1 TWIN SMG`: snappy percussive *tuk-tuk-tuk* (190Hz punch + crisp filtered transient)
       - `T2 TRIPLE SHOTGUN`: fat layered boom-crack (120Hz low thump + midrange crunch)
       - `T3 HYPER MINIGUN`: tight metallic rotary *brrrt-tik-tik* + spinning whine harmonic
       - `T4 PLASMA GATLING`: bright sci-fi zap-thump + sizzling high sheen
       - `overdrive === true`: adds a bright golden octave harmonic shimmer on top!
  2. **Tactile Impact & Gate-Pump Bus (`hit_zombie`, `hit_brute`, `hit_boss`, `gate_charge`, `crate_hit`, `barrel_hit`, `crystal_hit`, `barricade_clank`)**:
     - Short 20–45ms transient *tik / thud / clink* layered RIGHT ON TOP of gunfire (short cooldown `28–35ms` per subtype so impacts fire rapidly and stack audibly with gunfire!).
     - **`gate_charge` (HUGE DOPAMINE SIGNATURE)**: Every bullet tick that pumps a Blue or Red Gate plays a **rising pentatonic metallic bell chime** (`C5 → D5 → E5 → G5 → A5 → C6 → D6`, keyed to `gateValue`)!
     - **`gate_flip`**: Celebratory **3-note bright major arpeggio + sparkle shimmer** when a Red Gate flips to Blue!
  3. **Kill Cascade & Combo Harmony Bus (`kill_zombie`, `kill_brute`, `crate_break`)**:
     - Crunchy popping burst + **24-step climbing pentatonic harmonic chime** so mowing down a 5-zombie horde produces a thrilling *pop-ping-pop-pong-pop-DING!* musical cascade!
  4. **Chain Explosion, Overdrive & Boss Drama Bus (`barrel_explode`, `crystal_ricochet`, `overdrive_start`, `weapon_evolve`, `boss_phase_shift`, `kill_boss`)**:
     - **`barrel_explode`**: **Staggered 3-stage multi-boom** (`0ms, 55ms, 120ms`) with sub-bass punch + crackle debris!
     - **`crystal_ricochet` + `overdrive_start`**: Crystalline harp arpeggio + electric Z-zap + uplifting brass/synth overdrive surge!
     - **`boss_phase_shift` / `kill_boss`**: Heavy armor shatter + triumphant multi-explosion finale!
- **Safety & Telemetry Rules (MUST KEEP — Global Iron Rule #11)**:
  - **8–16 Concurrent Polyphonic Voice Pool**: Support 8–16 simultaneous short overlapping voices (gunfire + hit ticks + gate chimes + horde pops + chain blasts) through `DynamicsCompressorNode` soft-limiter so master bus peak stays strictly `< 0.92` (and per-event `gain <= 0.62`, zero clipping!).
  - **Pitch-Climbing Progression**: Combo/gate/kill voices climb cleanly along `pitch = base * 2^(step/12)` (or pentatonic degree) with ±4% organic jitter so 2-second burst windows show dense frequency-climbing layered events in `getAudioLog()`!
  - Keep `getAudioLog()` returning the latest 300 entries (`AudioLogEntry`) with exact `sound`, `freqHz`, `combo`, `gain`, `muted`.
  - Keep `setUserMuted` / `setAutoMuted` strict: **0 unmuted audio events when muted or backgrounded!**
  - Keep `playEvents(events: ReadonlyArray<SimEvent>)` AND `playEvent(ev: SimEvent)` public APIs cleanly working.

## 3. Continuous Rhythmic Haptics Engine (`src/audio/haptics.ts`)
- Upgrade `HapticsEngine` for v3.0 events (`auto_fire`, `hit_zombie`, `hit_boss`, `gate_charge`, `gate_flip`, `gate_claim_blue`, `gate_hit_red`, `weapon_evolve`, `crate_break`, `barrel_explode`, `crystal_ricochet`, `overdrive_start`, `boss_phase_shift`, `kill_boss`, `player_hit`, `level_won`, `level_failed`, `lane_switch`):
  - During active continuous hitting (`hit_zombie` / `hit_boss` / `gate_charge`), emit subtle rhythmic micro-pulses (`[9]` or `[11]`, throttled cleanly at `>= 80ms` gap) so mobile players FEEL the continuous bullet stream in their thumb!
  - Strong layered patterns for big moments: `gate_flip` `[14, 18, 26]`, `weapon_evolve` `[18, 20, 32]`, `overdrive_start` `[14, 16, 24, 16, 30]`, `barrel_explode` `[22, 18, 30]`, `boss_phase_shift` `[24, 22, 34]`, `kill_boss` `[30, 20, 45]`.
  - Strict merge/throttle guarantee: **0 pairs of native `navigator.vibrate` calls within `<= 5ms`** (minimum gap `>= 65ms` with event batch merging in `playEvents()`), and **0 vibration leaks when backgrounded or disabled!**

## Verification Before Reporting
1. `source ../../scripts/env.sh && npx tsc --noEmit` (or check your 3 files cleanly against `src/core/types.ts`).
2. Verify zero external URLs/CDNs and zero forbidden `#83FFE7` pixels.
3. Report results cleanly via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3-B] 3D Flashing Guides + Bullet-Storm VFX + Layered Audio Complete' --body '<summary>' --json`
