# Worker B Spec: Three.js Cartoon 3D Renderer + Procedural Web Audio + Tiered Haptics

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - You may ONLY create/edit these 3 files:
    1. `games/012-dead-track-reload/src/render/threeRenderer.ts`
    2. `games/012-dead-track-reload/src/audio/synth.ts`
    3. `games/012-dead-track-reload/src/audio/haptics.ts`
  - Read-only references (MUST inspect before coding!):
    - `games/012-dead-track-reload/src/core/types.ts` (LOCKED shared contract)
    - `games/012-dead-track-reload/BRIEF.md`
    - `games/012-dead-track-reload/concept_art/key_art.jpg`
    - `games/012-dead-track-reload/concept_art/mockup_gameplay.jpg`
    - `games/012-dead-track-reload/concept_art/asset_sheet.jpg`
  - DO NOT modify `types.ts`, `core/`, `ui/`, `debug/`, `main.ts`, `index.html`, or any file outside `games/012-dead-track-reload/`.
- **Iron Rules**:
  - 100% procedural Three.js geometry + canvas-generated procedural textures (ZERO external URLs, ZERO CDN, ZERO external image/audio fetches).
  - Tree-shake friendly Three.js imports (`import { ... } from 'three'`, never `import * as THREE` if avoidable or keep bundle small — dist total target `< 1.2 MB`, hard max `2 MB`).
  - Every animation, scroll, recoil, particle, and shake MUST be driven strictly by `dt` (`Math.min(dt, 0.05)`).
  - Must run smoothly and look gorgeous under headless Chromium SwiftShader WebGL 2 at both `1280x720` (landscape) AND `390x844` (portrait mobile)!

---

## 1. Visual North Star Alignment (`src/render/threeRenderer.ts`)

You MUST visually match the exact sunny cartoon desert canyon aesthetic of `concept_art/key_art.jpg`, `concept_art/mockup_gameplay.jpg`, and `concept_art/asset_sheet.jpg`!

### Color Palette & World Atmosphere
- **NO Poki mint green `#83FFE7` anywhere!**
- **Sunny Desert Sky**: Bright warm sky dome / gradient background (`#4AA4E6` zenith → `#9AD5F7` mid → `#FFE4A3` warm golden horizon) with stylized puffy cartoon clouds drifting gently in the distance + warm atmospheric distance fog (`FogExp2` or linear `Fog` in `#F5D6A0`) so far track blends organically into the canyon horizon.
- **Sunlit Terracotta Canyon & Desert Roadside**:
  - Stepped warm terracotta mesas & canyon walls flanking both sides (`#D96B38`, `#E8854B`, `#B84E24`, sunlit ochre tops `#F5B16D`), scrolled seamlessly via recycled chunks (`z` wrapping relative to player `z`) so it feels endlessly rich at high speed!
  - Warm sandy roadside shoulders (`#E4B474`), scattered desert boulders, stylized green saguaro cacti (`#5B9A3A` with arms!), desert grass tufts, and wooden ranch fence posts along the shoulder.
- **3-Lane Desert Highway**:
  - Crisp warm charcoal asphalt (`#51535B`) with procedural canvas-painted subtle road grain, solid white outer boundary lines, and bright white dashed lane dividers separating Lanes 0, 1, 2 (`LANE_WIDTH = 3.1`, road width ~`10.4`).
  - Subtle **aiming sightline / lane highlight strip** ahead of the buggy in its active lane (clean translucent golden-white chevron/track indicator) so the player ALWAYS knows with 100% clarity which lane they are lined up to shoot!
- **Finish / Boss Gantry Arch**:
  - Positioned at `z = state.length`: sturdy industrial steel/timber side towers, checkered racing banner flags, and bold procedural canvas-textured `"FINISH / BOSS"` overhead sign spanning all 3 lanes!

### Hero Buggy & Physical Rear Ammo Rack (100% WYSIWYG!)
- **Cobalt Blue Cartoon Off-Road Buggy** (`#2563EB` body, `#3B82F6` sunlit hood/fenders, `#1E3A8A` dark shadow trim, `#1F2937` chunky knobby tires with hubcaps that rotate proportionally to `speed * dt`, metallic roll-cage bars, glowing crimson tail lights, dual chrome exhaust pipes emitting tiny cartoon puffs, driver silhouette with cap & orange goggles inside the cab!).
- **CRITICAL SIGNATURE FEATURE — Physical Rear Ammo Rack**:
  - Mounted directly across the rear tailgate facing the camera!
  - Displays `state.maxAmmo` (8 or 10) dark metallic recessed slots with **bright gleaming 3D golden bullet shells** (`#FACC15` brass casing + `#FDE047` tip + subtle emissive glow) standing upright in slots `0 .. state.ammo - 1`!
  - When a bullet fires, the rightmost filled shell visibly pops/shrinks with a quick glint and the turret recoils! When ammo is reloaded (`+2`, `+4`), shells pop back up with a golden flash!
  - When `hp < maxHp` (bumper damaged), show subtle smoke wisps + amber warning glint on front bumper; during `invulnTimer > 0`, rhythmic white/amber flash!
- **4-Tier Morphing Roof Turret** (visibly swaps/morphs in 3D with a bright golden scale-pop & shockwave ring on evolution!):
  - **Tier 1 (`PISTOL`)**: Compact chrome/gunmetal revolver on brass swivel mount with wood grip.
  - **Tier 2 (`SHOTGUN`)**: Beefy twin-barrel brass-and-steel shotgun with side ammo drum & dual muzzle tips.
  - **Tier 3 (`SAW`)**: Industrial rail launcher with continuously spinning metallic circular sawblade + hazard stripes!
  - **Tier 4 (`LASER`)**: Sleek sci-fi brass & gunmetal orbital cannon with glowing electric-cyan/gold energy coil rings and pulsing muzzle core!

### Distinct High-Readability 3D Entities (Strict Silhouette + Color Separation)
- **`zombie` (Lime Zombie)**: Stylized chunky cartoon zombie (`#76B83C` bright lime skin, tattered brown vest, dark blue pants, expressive wide white/yellow eyes, outstretched arms swaying + bouncy walk cycle!). Clearly readable even from `45` units away!
- **`brute` (Armored Brute Zombie)**: 1.45× wider & taller hulking olive-green brute (`#5C8F2E`) with riveted steel dome helmet, iron spiked shoulder pauldron, and a clean floating mini HP bar (`2` segments) when damaged!
- **`boss` (Stage Heavy Armored Boss)**: Massive 2.4× intimidating cartoon zombie juggernaut standing in front of the Finish Arch with horned steel helmet, spiked shoulder armor, glowing eyes, angry stomp animation, and a prominent floating red/gold HP bar above its head!
- **`barrel` (Explosive Fuel Barrel)**: Vibrant crimson-red (`#DC2626`) ribbed metal drum with bright yellow central hazard band & procedural flame warning triangle texture, gentle idle shimmer so players spot it instantly.
- **`crystal` (Golden Crystal Ricochet Pillar — Star Visual!)**: Tall multi-faceted glowing golden-amber crystal spire (`#FBBF24` / `#FEF08A`, strong warm emissive glow) seated on a beveled golden hexagonal pedestal, flanked by small crystal shards and subtle orbiting golden sparks + floating crisp `"RICOCHET +2"` badge/glint when close!
- **`ammo_crate` (Emerald Ammo Crate)**: Glowing emerald-green (`#22C55E` / `#4ADE80`) reinforced wooden/metal crate with painted white triple-bullet emblem on its front face, gentle bobbing hover, and rising translucent emerald cartoon smoke puffs!
- **`weapon_crate` (Weapon Evolution Crate)**: Warm timber-and-gold chest with glowing emerald aura smoke and floating weapon-up icon!
- **`evo_gate` (Electric Blue Holographic Evo Gate)**: Wide glowing archway (`#38BDF8` / `#0284C7`) spanning the lane with electric-blue translucent energy curtain, animated upward chevrons, and crisp procedural canvas header plate reading `"TIER 2 · SHOTGUN"` / `"TIER 3 · SAW"` / `"TIER 4 · LASER"`!
- **`barricade` (Hazard Roadblock)**: Unmistakable diagonal yellow-and-black striped timber roadblock (`#FACC15` / `#18181B`) with red warning reflectors on top — instant `"DODGE ME!"` silhouette!

### High-Juice VFX & Camera Polish
- **Weapon Projectiles & Muzzle Flashes**:
  - T1: Bright golden tracer bolt + crisp orange-yellow muzzle star.
  - T2: Twin wide fiery shotgun blasts + brass shell ejection + wider flash.
  - T3: Spinning glowing silver-gold circular sawblade + electric spark ricochet beam to adjacent lane!
  - T4: Blazing thick cyan-gold orbital laser beam stretching down the full lane with radial glow rings!
- **Crystal Ricochet Z-Lightning (`M015` Highlight!)**:
  - On `'crystal_ricochet'`, render a dazzling multi-segment **jagged golden Z-shaped lightning arc** zipping across all 3 lanes + golden burst particles + radial shockwave ring + bold floating world-space sprite callout **`"RICOCHET +2 AMMO!"`**!
- **Barrel Explosion**: Layered cartoon fireball spheres (white core → bright yellow → warm orange → dark smoke puffs) + flying debris chunks + juicy camera trauma shake!
- **Floating World Callouts (Canvas-Sprite Pool)**: Crisp outlined cartoon callouts (`"+4 AMMO"`, `"RICOCHET +2 AMMO!"`, `"TIER 2 SHOTGUN!"`, `"BOOM! x3"`, `"NICE DODGE!"`, `"BOSS SHATTERED!"`) rising and fading smoothly.
- **Tire Dust Trails**: Continuous sandy cartoon dust puffs kicking up behind both rear tires, intensifying during lane switches!
- **Responsive Dual-Viewport Camera Framing**:
  - **Desktop (`1280×720`, aspect ~1.78)**: Third-person chase camera slightly above & behind buggy (`y ≈ 5.8`, `z ≈ playerZ - 9.8`, looking at `playerZ + 18`), FOV `52°` — matching `mockup_gameplay.jpg` framing where buggy sits cleanly in lower-center third with full 3-lane depth visibility ahead!
  - **Mobile Portrait (`390×844`, aspect ~0.46)**: Automatically adjusts FOV (`64°–68°`) and camera offset (`y ≈ 7.2`, `z ≈ playerZ - 12.6`, lookAt `playerZ + 16`) so ALL 3 LANES + roadside canyon walls + buggy rear ammo rack fit comfortably inside the portrait viewport with zero horizontal clipping!
  - Subtle dynamic FOV kick + recoil kick on firing/explosions + lane-switch camera follow easing.

### Required Exported API of `src/render/threeRenderer.ts`
```ts
export class ThreeGameRenderer {
  constructor(canvas: HTMLCanvasElement);
  resize(): void;
  /** Feed newly drained SimEvents to spawn VFX, floating text, shakes, lightning arcs */
  handleEvents(events: ReadonlyArray<SimEvent>, state: Readonly<CoreState>): void;
  /** Advance visual effects and render one frame */
  render(state: Readonly<CoreState>, dt: number): void;
  /** Project a world track position (lane, z) to screen CSS pixels (for tutorial spotlight / debug targets) */
  projectTrackToScreen(lane: number, z: number, heightOffset?: number): { x: number; y: number; visible: boolean };
  /** Return clickable screen targets for the active 3D scene if needed */
  getLaneScreenCenters(playerZ: number): Array<{ lane: 0 | 1 | 2; x: number; y: number }>;
  dispose(): void;
}
```
- Also implement a safe WebGL context fallback / clean error-free initialization so SwiftShader WebGL 2 renders cleanly at 0 console errors! Use `antialias: true`, `powerPreference: 'high-performance'`, pixelRatio clamped to `Math.min(window.devicePixelRatio || 1, 2)`, and **no shadowMap bloat if costly on SwiftShader** (instead use crisp grounded dark circular contact shadow decals beneath buggy, zombies, barrels, crates, and crystals — looks super crisp & cartoonish AND runs blazingly fast on SwiftShader and low-end mobile!).

---

## 2. Procedural Web Audio Engine (`src/audio/synth.ts`)

Upgrade `ProceduralAudio` with rich, crisp, non-fatiguing cartoon sound design AND mandatory telemetry (`getAudioLog()`):
- Export `AudioLogEntry` matching `src/debug/debugBridge.ts` (`{ timeMs, sound, freqHz?, combo?, gain?, muted }`).
- **Master Safety Limiter / DynamicsCompressor** so even huge chain explosions never clip (`gain <= 0.80` enforced!).
- **Auto-Mute Iron Rule**:
  - `setAutoMuted(muted: boolean)` immediately zeroes master gain & suspends `AudioContext`.
  - When muted (user or auto), NEVER emit sound; still optionally log `{ muted: true }` or skip audio output cleanly, and record `muted: true` if called while muted so QA telemetry can prove `0` unmuted audio plays while backgrounded!
- **Distinct Synthesized Sounds** (wire up via a convenient `playEvent(ev: SimEvent)` helper AND individual public methods!):
  1. `playLaneSwitch()` — snappy tire-chirp / airy whoosh (`240→420 Hz`)
  2. `playFire(tier: WeaponTier)` — 4 totally distinct weapon signatures:
     - T1 Pistol: crisp percussive crack + punchy low pop
     - T2 Twin Shotgun: heavy double-layered low-end boom + filtered noise burst
     - T3 Ricochet Saw: metallic rising sawtooth whizz + bright high ring
     - T4 Orbital Laser: futuristic harmonic dual-oscillator zap sweep (`1400→260 Hz`)
  3. `playDryFire()` — short metallic click (`180 Hz` tiny tick)
  4. `playKill(combo: number, isBrute: boolean)` — crisp cartoon pop + ascending pentatonic combo chime (`combo` smoothly raises pitch up to 16 steps without piercing highs!)
  5. `playCrystalRicochet(combo: number)` — **Signature Highlight Sound**: sparkling electric zap + bright golden 4-note crystal arpeggio (`C6-E6-G6-C7`) + crisp metallic ammo-reload clink!
  6. `playBarrelExplosion()` — deep punchy cartoon boom (`110→32 Hz` sub drop + warm low-passed crackle noise)
  7. `playAmmoPickup()` — upbeat dual-tone brass shell reload clink + sparkle (`587→880 Hz`)
  8. `playWeaponEvolve(tier: WeaponTier)` — heroic rising power-up fanfare scaled by tier!
  9. `playBarricadeClank()` — metallic ricochet ping (`920→620 Hz`)
  10. `playBossHit()` / `playBossKill()` — heavy armored thud / triumphant mega-shatter chord!
  11. `playPlayerHit()` — crunchy bumper impact thump + downward warning tone
  12. `playWin()` — celebratory bright desert-brass victory arpeggio
  13. `playFail()` — snappy playful wah-wah descent (short, doesn't delay instant restart)
  14. `playUiClick()` — soft clean tactile wood/gold button tap
- Keep `getAudioLog(): ReadonlyArray<AudioLogEntry>` capped at last 200 entries, plus `clearAudioLog()`.

---

## 3. Tiered Haptics Controller (`src/audio/haptics.ts`)

Upgrade `HapticsController` while preserving backwards compatibility with `HapticEvent`:
- Support rich kinds: `'tap' | 'lane' | 'fire' | 'charge' | 'hit' | 'combo' | 'ricochet' | 'explosion' | 'evolve' | 'win' | 'fail'`.
- Distinct crisp vibration waveforms (not overwhelming/buzzy!):
  - `tap`: `[10]`
  - `lane`: `[8]`
  - `fire`: `[12]` (or `[16]` for shotgun/laser)
  - `charge`: `[12, 22, 14]`
  - `hit`: `[16]`
  - `combo`: `[16, 18, 22]`
  - `ricochet`: `[14, 18, 22, 18, 28]`
  - `explosion`: `[32, 24, 20]`
  - `evolve`: `[18, 24, 32]`
  - `win`: `[25, 45, 55]`
  - `fail`: `[40, 30, 40]`
- **Auto-Mute / Background Suppression**: add `setAutoMuted(muted: boolean)` so when the tab is hidden/blurred, **ZERO haptics fire AND zero unmuted vibration calls happen**!
- **Anti-Buzz Throttle**: Minimum `40ms` cooldown between minor `tap`/`lane`/`hit` pulses (critical events like `explosion`/`ricochet`/`win`/`fail` always fire) so rapid combo kills feel crisp and never numb the player's thumb!
- Provide `playEvent(ev: SimEvent)` helper mapping core events to exact haptic pulses.

---

## 4. Verification & Reporting

Before reporting done:
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — verify your 3 files have ZERO TypeScript errors (note: `main.ts` may still reference old template code until Worker C runs, so verify `threeRenderer.ts`, `synth.ts`, `haptics.ts` compile cleanly with zero errors via `npx tsc --noEmit` inspecting output!).
2. Verify zero external URLs/CDNs in your 3 files.
3. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Worker B] Three.js 3D Renderer + Audio + Haptics Complete" \
  --body "<summary of 3D assets, WYSIWYG ammo rack, 4-tier weapons, crystal Z-lightning, audio & haptics telemetry>" \
  --json
```
