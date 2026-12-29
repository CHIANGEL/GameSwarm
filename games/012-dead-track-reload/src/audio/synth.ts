import type { SimEvent, WeaponTier } from '../core/types';

export interface AudioLogEntry {
  timeMs: number;
  sound: string;
  freqHz?: number;
  combo?: number;
  gain?: number;
  muted: boolean;
}

const MASTER_GAIN = 0.65;
const COOLDOWN_MS: Readonly<Record<string, number>> = {
  lane_switch: 75,
  shifter_hop: 90,
  dry_fire: 110,
  barricade_clank: 80,
};
const BURST_MS = 25;
const CHIME_DELAY = 0.032; // Let the whole burst set the pitch before this note starts.

function nowMs(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now();
}

interface Burst {
  timeMs: number;
  entry: AudioLogEntry;
  chimeAt: number;
  pitch?: AudioParam;
}

const PENTATONIC = [0, 2, 4, 7, 9];
const WEAPONS = {
  1: { name: 'fire_pistol', hz: 210, gain: 0.38 },
  2: { name: 'fire_shotgun', hz: 155, gain: 0.44 },
  3: { name: 'fire_saw', hz: 290, gain: 0.26 },
  4: { name: 'fire_laser', hz: 1400, gain: 0.24 },
};

/** All layers of one effect share a sample clock and a peak envelope level. */
class Sound {
  readonly start: number;

  constructor(
    private readonly ctx: AudioContext,
    private readonly output: AudioNode,
    private readonly noiseBuffer: AudioBuffer,
    private readonly gain: number,
  ) {
    this.start = ctx.currentTime;
  }

  private envelope(start: number, length: number, level: number, attack: number): GainNode {
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(this.gain * level, start + attack);
    // Keep the pitch sweep audible, then soften the tail before stopping.
    env.gain.exponentialRampToValueAtTime(this.gain * level * 0.19, start + length * 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    env.connect(this.output);
    return env;
  }

  tone(type: OscillatorType, from: number, to: number, length: number,
       level = 1, delay = 0, attack = 0.003): AudioParam {
    const t = this.start + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length * 0.45);
    osc.connect(this.envelope(t, length, level, attack));
    osc.start(t);
    osc.stop(t + length);
    return osc.frequency;
  }

  noise(type: BiquadFilterType, from: number, to: number, length: number,
        level = 1, delay = 0, attack = 0.002): void {
    const t = this.start + delay;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length * 0.45);
    noise.connect(filter).connect(this.envelope(t, length, level, attack));
    noise.start(t, Math.random() * (this.noiseBuffer.duration - length), length);
  }

  shell(delay: number): void {
    this.noise('highpass', 3200, 1700, 0.04, 0.46, delay);
    this.tone('sine', 1930, 1680, 0.08, 0.35, delay);
    this.tone('triangle', 1120, 1060, 0.09, 0.48, delay + 0.026);
  }

  brass(hz: number, delay: number, length: number): void {
    this.tone('triangle', hz * 0.97, hz, length, 1, delay, 0.012);
    this.tone('sine', hz * 2.01, hz * 2, length * 0.72, 0.33, delay, 0.016);
  }
}

export class ProceduralAudio {
  private ctx?: AudioContext;
  private compressor?: DynamicsCompressorNode;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private userMuted = false;
  private autoMuted = false;
  private batchTime?: number;
  private readonly lastPlayed = new Map<string, number>();
  private burst?: Burst;
  private readonly log: AudioLogEntry[] = [];

  /** Called from a user gesture. No context creation during page load. */
  unlock(): void {
    if (this.autoMuted || typeof window === 'undefined') return;
    if (!this.ctx || this.ctx.state === 'closed') {
      const Context = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      try {
        this.ctx = new Context();
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        this.syncOutput();
      } catch {
        // Some embedded browsers expose Web Audio but disallow context creation.
        void this.ctx?.close().catch(() => {});
        this.ctx = undefined;
      }
    } else if (!this.isMuted() && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return;
    this.userMuted = muted;
    this.syncOutput();
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return;
    this.autoMuted = muted;
    this.syncOutput();
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  private syncOutput(): void {
    // Never retune a detached oscillator or let muted input suppress the next live sound.
    this.burst = undefined;
    this.lastPlayed.clear();
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (this.isMuted()) {
      if (this.master) this.master.gain.value = 0;
      // Detach pending chimes and compressor lookahead before freezing the clock.
      // Restoring focus must not replay the tail of the previous explosion.
      this.compressor?.disconnect();
      this.master?.disconnect();
      this.master = this.compressor = undefined;
      void ctx.suspend().catch(() => {});
      return;
    }

    const compressor = this.compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 10;
    compressor.ratio.value = 10;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.13;
    // Bound transients even while the compressor is still attacking.
    const limiter = ctx.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(1.3 * (i / 512 - 1)));
    this.master = ctx.createGain();
    this.master.gain.value = MASTER_GAIN;
    compressor.connect(limiter).connect(this.master).connect(ctx.destination);
    // Queue a resume even if the preceding suspend has not resolved yet.
    void ctx.resume().catch(() => {});
  }

  getAudioLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.map(entry => ({ ...entry }));
  }

  clearAudioLog(): void {
    this.log.length = 0;
  }

  private sound(sound: string, freqHz: number, gain: number, combo?: number): Sound | undefined {
    const now = this.batchTime ?? nowMs();
    const last = this.lastPlayed.get(sound);
    if (last !== undefined && now - last < (COOLDOWN_MS[sound] ?? BURST_MS)) return;
    this.lastPlayed.set(sound, now);
    return this.startSound(now, sound, freqHz, gain, combo).voice;
  }

  private startSound(now: number, sound: string, freqHz: number, gain: number, combo?: number) {
    const { ctx, compressor, noise } = this;
    const muted = this.isMuted() || !ctx || !compressor || !noise || ctx.state === 'closed';
    const entry = { timeMs: Math.round(now), sound, freqHz, gain: muted ? 0 : gain, combo, muted };
    this.log.push(entry);
    if (this.log.length > 200) this.log.shift();
    return { entry, voice: muted ? undefined : new Sound(ctx, compressor, noise, gain) };
  }

  playLaneSwitch(): void {
    const s = this.sound('lane_switch', 240, 0.15);
    if (!s) return;
    s.tone('triangle', 240, 420, 0.115);
    s.noise('bandpass', 620, 2300, 0.16, 0.92, 0, 0.023);
    s.tone('sawtooth', 83, 123, 0.19, 0.27, 0, 0.024);
  }

  playFire(tier: WeaponTier): void {
    const { name, hz, gain } = WEAPONS[tier];
    const s = this.sound(name, hz, gain);
    if (!s) return;
    switch (tier) {
      case 1:
        s.noise('bandpass', 3400, 780, 0.074, 0.96);
        s.tone('triangle', hz, 67, 0.125);
        s.tone('sine', 1230, 480, 0.034, 0.34);
        break;
      case 2:
        s.tone('sine', hz, 43, 0.29);
        s.tone('triangle', 124, 56, 0.22, 0.85, 0.028);
        s.noise('lowpass', 4500, 280, 0.24);
        s.noise('bandpass', 1840, 310, 0.17, 0.86, 0.028);
        s.shell(0.142);
        break;
      case 3:
        s.tone('sawtooth', hz, 1180, 0.24, 0.74, 0, 0.016);
        s.noise('bandpass', 880, 4600, 0.23, 0.64, 0, 0.028);
        s.tone('sine', 1620, 1810, 0.185, 0.39, 0.052);
        break;
      case 4:
        s.tone('sine', hz, 260, 0.245, 1, 0, 0.008);
        s.tone('triangle', hz * 2, 520, 0.19, 0.41, 0, 0.006);
        s.tone('sine', 158, 53, 0.21, 0.82);
        break;
    }
  }

  playDryFire(): void {
    const s = this.sound('dry_fire', 180, 0.17);
    s?.tone('triangle', 180, 120, 0.047);
    s?.noise('bandpass', 2400, 1900, 0.028, 0.88);
  }

  playKill(combo: number, isBrute: boolean): void {
    this.playBurst(isBrute ? 'kill_brute' : 'kill_zombie', combo);
  }

  private playBurst(kind: 'kill_zombie' | 'kill_brute' | 'barrel_explode', combo: number): void {
    const now = this.batchTime ?? nowMs();
    const step = Math.min(15, Math.max(0, Math.floor(combo) - 1));
    const hz = 196 * 2 ** (Math.floor(step / 5) + PENTATONIC[step % 5] / 12);
    // Keep the first impact immediate. Later kills in the chain replace the
    // frequency at the same sample time, without starting any more sources.
    const prev = this.burst;
    if (prev && now - prev.timeMs <= BURST_MS) {
      if (combo > (prev.entry.combo ?? 0)) {
        prev.entry.combo = combo;
        prev.entry.freqHz = hz;
        prev.pitch?.setValueAtTime(hz, prev.chimeAt);
      }
      return;
    }

    const gain = kind === 'barrel_explode' ? 0.58 : 0.22;
    const { entry, voice: s } = this.startSound(now, kind, hz, gain, combo);
    const burst: Burst = { timeMs: now, entry, chimeAt: (s?.start ?? 0) + CHIME_DELAY };
    this.burst = burst;
    if (!s) return;
    if (kind === 'barrel_explode') {
      s.tone('sine', 110, 32, 0.495);
      s.tone('triangle', 235, 66, 0.153, 0.57);
      s.noise('lowpass', 3100, 155, 0.47);
      s.noise('bandpass', 1140, 240, 0.24, 0.6, 0.073);
    } else {
      const isBrute = kind === 'kill_brute';
      s.tone('triangle', isBrute ? 165 : 320, isBrute ? 64 : 112, 0.088);
      if (isBrute) s.noise('bandpass', 1250, 420, 0.115, 0.86);
    }
    const level = (0.84 - step * 0.021) * 0.22 / gain;
    burst.pitch = s.tone('sine', hz, hz, 0.21, level, CHIME_DELAY, 0.006);
  }

  playPop(combo = 1): void {
    this.playKill(combo, false);
  }

  playCrystalRicochet(combo: number): void {
    const s = this.sound('crystal_ricochet', 1046.5, 0.23, combo);
    if (!s) return;
    s.tone('triangle', 2050, 310, 0.11, 0.76);
    s.noise('highpass', 1800, 4400, 0.075, 0.52);
    [1046.5, 1318.51, 1567.98, 2093].forEach((hz, i) => {
      s.tone('sine', hz, hz, 0.27, 1 - i * 0.13, 0.035 + i * 0.054, 0.006);
    });
    s.shell(0.224);
  }

  playBarrelExplosion(combo = 1): void {
    this.playBurst('barrel_explode', combo);
  }

  playAmmoPickup(): void {
    const s = this.sound('ammo_pickup', 587, 0.21);
    s?.shell(0);
    s?.tone('triangle', 587, 587, 0.135, 1, 0.016);
    s?.tone('sine', 880, 880, 0.2, 0.86, 0.082);
    s?.tone('sine', 1760, 1760, 0.126, 0.3, 0.092);
  }

  playWeaponEvolve(tier: WeaponTier): void {
    const root = [0, 261.63, 293.66, 329.63, 392][tier];
    const s = this.sound('weapon_evolve', root, 0.24);
    if (!s) return;
    s.noise('bandpass', 450, 3100, 0.245, 0.82, 0, 0.094);
    [1, 1.25, 1.5, 2].forEach((ratio, i) => s.brass(root * ratio, i * 0.066, i === 3 ? 0.34 : 0.19));
    s.tone('sine', root, root, 0.32, 0.67, 0.198);
  }

  playBarricadeClank(): void {
    const s = this.sound('barricade_clank', 920, 0.22);
    s?.tone('triangle', 920, 620, 0.21);
    s?.tone('sine', 1620, 1270, 0.14, 0.49);
    s?.noise('bandpass', 2500, 730, 0.082);
  }

  playBossHit(): void {
    const s = this.sound('hit_boss', 145, 0.39);
    s?.tone('triangle', 145, 42, 0.195);
    s?.noise('lowpass', 2200, 260, 0.14);
    s?.tone('sine', 713, 610, 0.16, 0.31);
  }

  playBossKill(): void {
    const s = this.sound('kill_boss', 392, 0.39);
    if (!s) return;
    s.tone('sine', 120, 34, 0.51);
    s.noise('lowpass', 4000, 160, 0.41);
    s.noise('highpass', 2700, 4500, 0.31, 0.48, 0.048);
    [392, 493.88, 587.33, 784].forEach((hz, i) => {
      s.tone('triangle', hz, hz, 0.54, 0.47, 0.072 + i * 0.021, 0.008);
    });
  }

  playPlayerHit(): void {
    const s = this.sound('player_hit', 310, 0.42);
    s?.noise('lowpass', 3100, 240, 0.18);
    s?.tone('triangle', 136, 47, 0.19);
    s?.tone('sawtooth', 310, 134, 0.23, 0.46, 0.056);
  }

  playWin(): void {
    const s = this.sound('level_won', 392, 0.24);
    if (!s) return;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      s.brass(hz, i * 0.082, i === 4 ? 0.43 : 0.22);
    });
    s.brass(523.25, 0.328, 0.4);
    s.tone('sine', 261.63, 261.63, 0.44, 0.88, 0.328);
  }

  playFail(): void {
    const s = this.sound('level_failed', 347, 0.24);
    s?.tone('triangle', 347, 245, 0.135, 1, 0, 0.012);
    s?.tone('triangle', 246, 114, 0.175, 1, 0.107, 0.013);
    s?.tone('sine', 123, 57, 0.175, 0.68, 0.107, 0.013);
  }

  playUiClick(): void {
    const s = this.sound('ui_click', 640, 0.14);
    s?.tone('triangle', 640, 395, 0.062);
    s?.tone('sine', 1310, 1130, 0.044, 0.36);
  }

  playEvents(events: ReadonlyArray<SimEvent>): void {
    if (!events.length) return;
    this.batchTime = nowMs();
    try {
      for (const ev of events) this.playEvent(ev);
    } finally {
      this.batchTime = undefined;
    }
  }

  playEvent(ev: SimEvent): void {
    switch (ev.type) {
      case 'lane_switch': return this.playLaneSwitch();
      case 'shifter_hop':
        this.sound(ev.type, 380, 0.15)?.tone('triangle', 380, 640, 0.105);
        return;
      case 'fire': return this.playFire(ev.tier ?? 1);
      case 'dry_fire': return this.playDryFire();
      case 'hit_zombie':
      case 'hit_brute': {
        const hz = ev.type === 'hit_brute' ? 177 : 261;
        this.sound(ev.type, hz, 0.17)?.tone('triangle', hz, 88, 0.079);
        return;
      }
      case 'kill_zombie':
      case 'kill_brute': return this.playKill(ev.combo ?? 1, ev.type === 'kill_brute');
      case 'barrel_explode': return this.playBarrelExplosion(ev.combo);
      case 'crystal_ricochet': return this.playCrystalRicochet(ev.combo ?? 1);
      case 'ammo_pickup': return this.playAmmoPickup();
      case 'weapon_evolve': return this.playWeaponEvolve(ev.tier ?? 2);
      case 'barricade_clank': return this.playBarricadeClank();
      case 'hit_boss': return this.playBossHit();
      case 'boss_phase_shift': {
        const s = this.sound(ev.type, 165, 0.36);
        if (!s) return;
        // A short metal strike precedes the sustained horn attack.
        s.noise('highpass', 4100, 1300, 0.09, 0.65);
        s.tone('sine', 1840, 1420, 0.25, 0.48);
        for (const hz of [165, 247, 330]) s.brass(hz, 0.018, 0.46);
        return;
      }
      case 'kill_boss': return this.playBossKill();
      case 'player_hit': return this.playPlayerHit();
      case 'level_won': return this.playWin();
      case 'level_failed': return this.playFail();
      case 'tutorial_advance': return; // The corresponding action is already audible.
    }
  }
}
