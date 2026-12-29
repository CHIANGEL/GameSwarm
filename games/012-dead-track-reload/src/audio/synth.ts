import type { SimEvent, SimEventType, WeaponTier } from '../core/types';

export interface AudioLogEntry {
  timeMs: number;
  sound: string;
  freqHz: number;
  combo: number;
  gain: number;
  muted: boolean;
}

type Cue = Exclude<SimEventType, 'tutorial_advance'> | 'ui_click' | 'dry_fire' | 'ammo_pickup';
type Bus = 'gun' | 'impact' | 'cascade' | 'drama';
const MASTER_GAIN = 0.68;
const VOICES = 16;
const LOG_SIZE = 300;
const SAMPLE_RATE = 24000;
const SINE = Float32Array.from({ length: 8192 }, (_, i) => Math.sin(i * Math.PI / 4096));
const PHASE_MASK = SINE.length - 1;
const C5 = 523.25113;
const PENTATONIC = [0, 2, 4, 7, 9];
const COOLDOWN_MS: Partial<Record<Cue, number>> = {
  auto_fire: 42, lane_switch: 75, shifter_hop: 90,
  hit_zombie: 28, hit_brute: 30, hit_boss: 28, gate_charge: 28,
  crate_hit: 32, barrel_hit: 32, crystal_hit: 30, barricade_clank: 35,
  // Preserve every pop when a prism wipes a whole pack in the same frame.
  kill_zombie: 0, kill_brute: 0, crate_break: 0,
};
const SOFT_LIMIT = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(1.25 * (i / 512 - 1)));

function nowMs(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now();
}

/**
 * Render the layers into short mono clips once. This keeps even a three-stage
 * explosion at one native source per trigger. No per-layer nodes or timers
 * need to be created, synced or cleaned up while driving.
 */
class Clip {
  private pcm: Float32Array;
  private buffer?: AudioBuffer;

  constructor(readonly bus: Bus, readonly hz: number, readonly gain: number, duration: number) {
    this.pcm = new Float32Array(Math.ceil(SAMPLE_RATE * duration));
  }

  /** Downward/upward pitch bend with an optional second partial. Times in seconds. */
  tone(from: number, to: number, length: number, level = 1, delay = 0, overtone = 0, attack = .002) {
    const start = Math.round(delay * SAMPLE_RATE), n = Math.round(length * SAMPLE_RATE);
    const speed = SINE.length / SAMPLE_RATE;
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const tail = 1 - i / n;
      const decay = tail * tail;
      phase += speed * (to + (from - to) * decay * decay);
      const env = Math.min(1, i / (attack * SAMPLE_RATE)) * decay;
      this.pcm[start + i] += level * env * (SINE[phase & PHASE_MASK] + overtone * SINE[2 * phase & PHASE_MASK]);
    }
    return this;
  }

  /** Difference of two low-pass filters, for a short band-limited crack or hiss. */
  noise(low: number, high: number, length: number, level = 1, delay = 0) {
    const start = Math.round(delay * SAMPLE_RATE), n = Math.round(length * SAMPLE_RATE);
    const a = 1 - Math.exp(-2 * Math.PI * low / SAMPLE_RATE);
    const b = 1 - Math.exp(-2 * Math.PI * high / SAMPLE_RATE);
    let slow = 0, fast = 0;
    for (let i = 0; i < n; i++) {
      const input = Math.random() * 2 - 1;
      slow += a * (input - slow);
      fast += b * (input - fast);
      const tail = 1 - i / n;
      this.pcm[start + i] += (fast - slow) * level * Math.min(1, i / 18) * tail * tail;
    }
    return this;
  }

  brass(root: number, delay: number, length: number) {
    return this.tone(root * .94, root, length, .78, delay, .42, .012)
      .tone(root * 3.02, root * 3, length * .68, .17, delay, 0, .016);
  }

  booms() {
    for (const [delay, hz, level] of [[0, 110, 1], [.055, 154, .76], [.12, 94, .94]]) {
      this.tone(hz, 34, .27, level, delay, .31)
        .noise(65, 2300, .21, level * 1.65, delay)
        .noise(2500, 8900, .095, level * .68, delay + .016);
    }
    return this;
  }

  // PCM is synthesized at boot. Only materialize a native buffer on first
  // use so the initial input doesn't have to upload the entire sound bank.
  prepare(ctx: AudioContext): AudioBuffer {
    if (this.buffer) return this.buffer;
    const buffer = ctx.createBuffer(1, this.pcm.length, SAMPLE_RATE);
    let peak = 1;
    for (let i = 0; i < this.pcm.length; i++) peak = Math.max(peak, Math.abs(this.pcm[i]));
    const output = buffer.getChannelData(0);
    for (let i = 0; i < output.length; i++) output[i] = this.pcm[i] / peak;
    this.buffer = buffer;
    this.pcm = new Float32Array(0);
    return buffer;
  }
}

function guns(overdrive: boolean) {
  const clips = [
    new Clip('gun', 190, .29, .079)
      .tone(190, 67, .079, 1, 0, .22).noise(900, 6300, .037, 1.18)
      .tone(1240, 510, .022, .31),
    new Clip('gun', 120, .38, .128)
      .tone(120, 44, .128, 1, 0, .25).noise(360, 4100, .088, 1.5)
      .tone(312, 107, .068, .49, .009).noise(1700, 6900, .035, 1.18, .012),
    new Clip('gun', 285, .27, .097)
      .tone(285, 114, .057, 1, 0, .24).noise(830, 5300, .042, 1.1)
      .tone(1750, 1210, .028, .4).tone(570, 860, .09, .22, .007, .33),
    new Clip('gun', 1390, .26, .105)
      .tone(1390, 235, .085, .8).tone(164, 56, .105, .94)
      .noise(2900, 9500, .065, .83).tone(2640, 630, .049, .18),
  ];
  if (overdrive) {
    for (const clip of clips) {
      clip.tone(clip.hz * 2, clip.hz * 2, .067, .37, .004, .34)
        .tone(2093, 2104, .054, .16, .012);
    }
  }
  return clips;
}

function impact(hz: number, end: number, ring: number, gain: number) {
  return [new Clip('impact', hz, gain, .045).tone(hz, end, .045, .92, 0, .19, .001)
    .noise(680, 5600, .024, 1.03).tone(ring, ring * .95, .039, .32, .003)];
}

function cascade(hz: number, weight: number) {
  // A separate patch per octave keeps the pop full-bodied even at combo 24.
  return Array.from({ length: 5 }, (_, octave) => {
    const chime = C5 / 4 * 2 ** octave;
    return new Clip('cascade', chime, weight, .219)
      .tone(hz, hz * .34, .074, 1, 0, .3).noise(350, 4600, .073, 1.18)
      .tone(chime, chime, .2, .83 - .11 * octave, .019, .27, .004);
  });
}

function buildBank(): Record<Cue, Clip[]> {
  const crystal = new Clip('drama', 1046.5, .31, .48)
    .tone(2180, 305, .095, .76).tone(310, 2050, .058, .5, .046)
    .noise(2200, 8500, .08, .77);
  const overdrive = new Clip('drama', C5, .37, .56)
    .noise(410, 4300, .34, 1).tone(155, 1046, .26, .56, 0, .22, .052);
  const evolve = new Clip('drama', C5 / 2, .33, .55).noise(460, 3200, .25, .83);
  const finale = new Clip('drama', 392, .57, .74).booms().noise(1100, 9500, .21, 1.46);
  const win = new Clip('drama', 392, .34, .78);
  [1, 1.25, 1.5, 2].forEach((ratio, i) => {
    const hz = C5 * ratio;
    crystal.tone(hz * 2, hz * 2, .27, .92 - i * .12, .035 + i * .054, .21, .004);
    overdrive.brass(hz, i * .058, .35);
    evolve.brass(hz / 2, i * .066, i === 3 ? .34 : .19);
    finale.brass(392 * ratio, .155 + i * .04, .46);
  });
  [392, C5, 659.25, 784, 1046.5].forEach((hz, i) => win.brass(hz, i * .082, i === 4 ? .43 : .22));
  return {
    auto_fire: [...guns(false), ...guns(true)],
    hit_zombie: impact(345, 108, 810, .25),
    hit_brute: impact(177, 64, 1130, .31),
    hit_boss: impact(145, 49, 713, .34),
    barrel_hit: impact(238, 90, 630, .26),
    crate_hit: impact(440, 135, 1290, .24),
    crystal_hit: impact(1320, 1060, 2210, .21),
    barricade_clank: impact(920, 620, 1620, .23),
    gate_charge: [C5, C5 * 2].map(hz => new Clip('impact', hz, .28, .19)
      .noise(1900, 7300, .021, .72).tone(hz, hz, .19, .85, 0, .27)
      .tone(hz * 2.72, hz * 2.71, .043, .28)),
    gate_flip: [new Clip('impact', C5, .32, .35)
      .tone(C5, C5, .18, .96, 0, .26).tone(659.25, 659.25, .2, .92, .05, .23)
      .tone(784, 784, .24, .9, .1, .22).tone(3136, 3150, .16, .32, .145)
      .noise(3900, 10500, .14, .55, .13)],
    gate_claim_blue: [new Clip('impact', 784, .27, .26)
      .tone(784, 784, .14, 1, 0, .18).tone(1175, 1175, .19, .84, .065, .22)],
    gate_hit_red: [new Clip('impact', 310, .32, .21)
      .tone(310, 120, .21, 1, 0, .5).noise(410, 2600, .08, 1.12)],
    kill_zombie: cascade(320, .29),
    kill_brute: cascade(165, .37),
    crate_break: cascade(510, .34),
    barrel_explode: [new Clip('drama', 110, .54, .4).booms()],
    crystal_ricochet: [crystal],
    overdrive_start: [overdrive.brass(C5 / 2, .04, .49)],
    overdrive_end: [new Clip('drama', 784, .16, .17).tone(784, 392, .17)],
    weapon_evolve: [evolve],
    boss_phase_shift: [new Clip('drama', 165, .43, .52)
      .noise(1400, 9600, .15, 1.55).tone(1840, 1420, .21, .48)
      .tone(124, 39, .28).brass(165, .018, .46).brass(247, .035, .44)],
    kill_boss: [finale],
    level_won: [win.brass(C5, .328, .4).tone(C5 / 2, C5 / 2, .44, .87, .328)],
    level_failed: [new Clip('drama', 347, .28, .29)
      .tone(347, 245, .135, 1, 0, .23).tone(246, 114, .175, 1, .107, .18)
      .tone(123, 57, .175, .68, .107)],
    player_hit: [new Clip('drama', 310, .42, .29)
      .noise(140, 3100, .18, 1.5).tone(136, 47, .19).tone(310, 134, .23, .55, .056, .34)],
    lane_switch: [new Clip('impact', 240, .18, .22)
      .tone(240, 420, .115, 1, 0, .21).noise(620, 3100, .16, 1.28, .022)
      .tone(83, 123, .19, .33, .024)],
    shifter_hop: [new Clip('impact', 380, .17, .115).tone(380, 640, .105, 1, 0, .32)],
    ui_click: [new Clip('impact', 640, .16, .065).tone(640, 395, .062).tone(1310, 1130, .044, .36)],
    dry_fire: [new Clip('impact', 180, .17, .047).tone(180, 120, .047).noise(1700, 4800, .028)],
    ammo_pickup: [new Clip('impact', 587, .21, .29).tone(587, 587, .135).tone(880, 880, .2, .082, .31)],
  };
}

interface Voice {
  level: GainNode;
  source?: AudioBufferSourceNode;
  bus?: Bus;
  end: number;
}

class Mixer {
  private readonly voices: Voice[];
  private readonly buses: Record<Bus, GainNode>;
  private readonly master: GainNode;
  private nextPop = 0;

  constructor(private readonly ctx: AudioContext) {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = .003;
    compressor.release.value = .08;
    // Bound even the first attack samples, before the compressor settles.
    const limiter = ctx.createWaveShaper();
    limiter.curve = SOFT_LIMIT;
    this.master = ctx.createGain();
    this.master.gain.value = MASTER_GAIN;
    compressor.connect(limiter).connect(this.master).connect(ctx.destination);

    function bus(gain: number) {
      const node = ctx.createGain();
      node.gain.value = gain;
      node.connect(compressor);
      return node;
    }
    this.buses = { gun: bus(.82), impact: bus(.95), cascade: bus(.96), drama: bus(1) };
    this.voices = Array.from({ length: VOICES }, () => ({ level: ctx.createGain(), end: 0 }));
  }

  play(clip: Clip, rate: number) {
    const now = this.ctx.currentTime;
    let voice = this.voices[0];
    for (const slot of this.voices) {
      if (slot.end <= now) {
        voice = slot;
        break;
      }
      if (slot.end < voice.end) voice = slot;
    }
    // Under overload replace the shortest remaining tail. Each slot owns
    // exactly one single-use Web Audio source, including delayed cascade notes.
    if (voice.end > now) voice.source?.stop();
    voice.source?.disconnect();
    if (voice.bus !== clip.bus) {
      voice.level.disconnect();
      voice.level.connect(this.buses[clip.bus]);
      voice.bus = clip.bus;
    }
    voice.level.gain.value = clip.gain;
    let start = now;
    if (clip.bus === 'cascade') {
      start = Math.max(now, Math.min(this.nextPop, now + .15));
      this.nextPop = start + .03;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = clip.prepare(this.ctx);
    source.playbackRate.value = rate;
    source.connect(voice.level);
    source.start(start);
    voice.source = source;
    voice.end = start + source.buffer.duration / source.playbackRate.value;
    return source.playbackRate.value;
  }

  silence() {
    this.master.gain.value = 0;
    this.master.disconnect();
    for (const voice of this.voices) {
      if (voice.end > this.ctx.currentTime) voice.source?.stop();
      voice.source?.disconnect();
    }
  }
}

export class ProceduralAudio {
  private readonly bank = buildBank();
  private ctx?: AudioContext;
  private mixer?: Mixer;
  private userMuted = false;
  private autoMuted = false;
  private batchTime?: number;
  private readonly lastPlayed = new Map<Cue, number>();
  private readonly log: AudioLogEntry[] = [];
  private cursor = 0;

  /** Called from a user gesture. No context creation during page load. */
  unlock(): void {
    if (this.autoMuted || typeof window === 'undefined') return;
    if (!this.ctx || this.ctx.state === 'closed') {
      const Context = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      try {
        this.ctx = new Context();
        this.syncOutput();
      } catch {
        // Embedded browsers may expose Web Audio but disallow context creation.
        void this.ctx?.close().catch(() => {});
        this.ctx = this.mixer = undefined;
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
    this.lastPlayed.clear();
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (this.isMuted()) {
      // Discard delayed pops and compressor lookahead before freezing the clock.
      this.mixer?.silence();
      this.mixer = undefined;
      void ctx.suspend().catch(() => {});
      return;
    }
    this.mixer ??= new Mixer(ctx);
    void ctx.resume().catch(() => {});
  }

  getAudioLog(): ReadonlyArray<AudioLogEntry> {
    const oldest = this.log.length === LOG_SIZE ? this.cursor : 0;
    return Array.from({ length: this.log.length }, (_, i) => ({ ...this.log[(oldest + i) % LOG_SIZE] }));
  }

  clearAudioLog(): void {
    this.cursor = this.log.length = 0;
  }

  private trigger(sound: Cue, combo = 0, variant = 0, rate = 1) {
    const now = this.batchTime ?? nowMs();
    const last = this.lastPlayed.get(sound);
    if (last !== undefined && now - last < (COOLDOWN_MS[sound] ?? 35)) return;
    this.lastPlayed.set(sound, now);
    const clip = this.bank[sound][variant];
    const muted = this.isMuted() || !this.mixer || this.ctx?.state === 'closed' ||
      (typeof document !== 'undefined' && document.hidden);
    const jitter = sound === 'auto_fire' ? .05 :
      clip.bus === 'cascade' || sound === 'gate_charge' || sound === 'gate_claim_blue' ? .04 : 0;
    if (jitter) rate *= 1 + jitter * (Math.random() * 2 - 1);
    if (!muted) rate = this.mixer!.play(clip, rate);
    const entry = this.log[this.cursor] ??= {} as AudioLogEntry;
    entry.timeMs = Math.round(now);
    entry.sound = sound;
    entry.freqHz = clip.hz * rate;
    entry.combo = combo;
    entry.gain = muted ? 0 : clip.gain;
    entry.muted = muted;
    this.cursor = (this.cursor + 1) % LOG_SIZE;
  }

  private pentatonic(sound: 'gate_charge' | 'kill_zombie' | 'kill_brute' | 'crate_break',
                     combo: number, step: number) {
    const octave = Math.floor(step / 5);
    this.trigger(sound, combo, octave, 2 ** (PENTATONIC[step % 5] / 12));
  }

  playFire(tier: WeaponTier, overdrive = false, combo = 0): void {
    this.trigger('auto_fire', combo, tier - 1 + (overdrive ? 4 : 0));
  }

  playKill(combo: number, isBrute: boolean): void {
    this.pentatonic(isBrute ? 'kill_brute' : 'kill_zombie', combo, Math.min(23, Math.max(0, Math.floor(combo) - 1)));
  }

  playWeaponEvolve(tier: WeaponTier, combo = 0): void {
    this.trigger('weapon_evolve', combo, 0, 2 ** ([0, 0, 2, 4, 7][tier] / 12));
  }

  playLaneSwitch(): void { this.trigger('lane_switch'); }
  playDryFire(): void { this.trigger('dry_fire'); }
  playPop(combo = 1): void { this.playKill(combo, false); }
  playCrystalRicochet(combo: number): void { this.trigger('crystal_ricochet', combo); }
  playBarrelExplosion(combo = 1): void { this.trigger('barrel_explode', combo); }
  playAmmoPickup(): void { this.trigger('ammo_pickup'); }
  playBarricadeClank(): void { this.trigger('barricade_clank'); }
  playBossHit(): void { this.trigger('hit_boss'); }
  playBossKill(): void { this.trigger('kill_boss'); }
  playPlayerHit(): void { this.trigger('player_hit'); }
  playWin(): void { this.trigger('level_won'); }
  playFail(): void { this.trigger('level_failed'); }
  playUiClick(): void { this.trigger('ui_click'); }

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
      case 'auto_fire': return this.playFire(ev.tier ?? 1, ev.overdrive, ev.combo);
      case 'weapon_evolve': return this.playWeaponEvolve(ev.tier ?? 2, ev.combo);
      case 'gate_charge': {
        // -3, -2, -1, +1, +2 ... skip zero, so the flip never drops a degree.
        const value = ev.gateValue ?? 1;
        const step = Math.max(0, Math.min(9, value + (value < 0 ? 3 : 2)));
        return this.pentatonic(ev.type, ev.combo ?? 0, step);
      }
      case 'kill_zombie':
      case 'kill_brute':
      case 'crate_break': {
        const combo = ev.combo ?? 1;
        return this.pentatonic(ev.type, combo, Math.max(0, Math.min(23, Math.floor(combo) - 1)));
      }
      case 'hit_boss': return this.trigger(ev.type, ev.combo, 0, ev.weakHit ? 1.35 : 1);
      case 'tutorial_advance': return; // The corresponding action already has its own cue.
      default: return this.trigger(ev.type, ev.combo);
    }
  }
}
