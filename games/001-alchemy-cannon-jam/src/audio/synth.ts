export interface AudioLogEntry {
  timeMs: number;
  sound: string;
  freqHz: number;
  combo: number;
  gain: number;
  muted: boolean;
  activeVoices: number;
  timbre?: 'marimba' | 'bell' | 'chime';
  accentHz?: number;
  delaySec?: number;
  count?: number;
}

type SoundDetails = Pick<AudioLogEntry, 'timbre' | 'accentHz' | 'delaySec' | 'count'>;

interface ToneOptions {
  wave?: 'sine' | 'triangle';
  bendHz?: number;
  endHz?: number;
  delay?: number;
  attack?: number;
  hold?: number;
}

const MASTER_LEVEL = 0.72;
const LOG_CAPACITY = 600;
const MAX_VOICES = 14;
const MIN_SPACING_MS = 28;
const NOTES = [523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 24];
const TIMBRES = ['marimba', 'bell', 'chime'] as const;

function shotNote(combo: number): number {
  const index = Math.max(0, Math.floor(combo) - 1);
  const detune = 1 + (Math.random() * 2 - 1) * 0.012;
  return NOTES[0] * 2 ** (STEPS[index % STEPS.length] / 12) * detune;
}

// An impact's attack, partials and delayed after-ring share one logical voice.
// Reuse its source set and ended handler even when stealing a ringing tail.
class Voice {
  readonly sources = new Set<AudioScheduledSourceNode>();
  order = 0;
  impact = false;

  readonly release = (event: Event) => {
    const source = event.target as AudioScheduledSourceNode;
    source.disconnect();
    this.sources.delete(source);
  };

  cancel() {
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
  }
}

/** One gesture-unlocked graph. The game forwards focus and visibility via setAutoMuted. */
export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private whiteNoise!: AudioBuffer;
  private limiter!: WaveShaperNode;
  private readonly voices = Array.from({ length: MAX_VOICES }, () => new Voice());
  private voice = this.voices[0];
  private sequence = 0;
  private userMuted = false;
  private autoMuted = false;
  private resumeFailed = false;
  private readonly log: AudioLogEntry[] = [];
  private next = 0;
  private readonly lastPlayMs = {
    slide: -Infinity, cannon_shot: -Infinity, voxel_shatter: -Infinity,
    block_spawn: -Infinity, cannon_merge: -Infinity,
  };

  getAudioLog(): AudioLogEntry[] {
    return this.log.slice(this.next).concat(this.log.slice(0, this.next)).map(entry => ({ ...entry }));
  }

  clearAudioLog(): void {
    this.next = this.log.length = 0;
  }

  isUnlocked(): boolean {
    return this.ctx?.state === 'running' && !this.resumeFailed;
  }

  get activeVoices(): number {
    let count = 0;
    for (const voice of this.voices) if (voice.sources.size) count++;
    return count;
  }

  // Patches schedule all sources synchronously, including delayed starts.
  // Prefer an old impact tail over interrupting a merge or victory cue.
  private reserveVoice(impact: boolean): void {
    let oldest = this.voices[0];
    for (const v of this.voices) {
      if (!v.sources.size) { oldest = v; break; }
      if (v.impact === oldest.impact ? v.order < oldest.order : v.impact) oldest = v;
    }
    oldest.cancel();
    oldest.order = ++this.sequence;
    oldest.impact = impact;
    this.voice = oldest;
  }

  // Log the nominal post-master gain. The meter excludes nonlinear bus processing.
  private level(sound: string, freqHz: number, peak: number, combo = 0, details?: SoundDetails): number {
    const timeMs = performance.now();
    const muted = this.isMuted();
    // Share each sound's budget across cannons. Keep the shot and shatter
    // independent so a simultaneous hit can still play both layers.
    // Silent wave events are logged without spending the next audible pop.
    const impact = sound === 'cannon_shot' || sound === 'voxel_shatter';
    if (!muted && (sound === 'slide' || impact || sound === 'block_spawn' || sound === 'cannon_merge')) {
      const spacing = sound === 'block_spawn' ? 60 : sound === 'cannon_merge' ? 80 : sound === 'slide' ? 55 : MIN_SPACING_MS;
      if (timeMs - this.lastPlayMs[sound] < spacing) return 0;
      this.lastPlayMs[sound] = timeMs;
    }
    const audible = this.ctx && this.ctx.state !== 'closed' && !muted && !this.resumeFailed;
    if (audible) this.reserveVoice(impact);
    const activeVoices = this.activeVoices + (audible ? 1 : 0);
    const gain = audible ? peak / Math.sqrt(Math.max(1, activeVoices)) : 0;
    this.log[this.next] = { timeMs, sound, freqHz, combo, gain: gain * MASTER_LEVEL, muted, activeVoices, ...details };
    this.next = (this.next + 1) % LOG_CAPACITY;
    return gain;
  }

  unlock(): void {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.cancelSources();
      this.resumeFailed = false;
      try {
        const AudioCtx = window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.isMuted() ? 0 : MASTER_LEVEL;
        // Leave room for the compressor's automatic makeup gain. Put the
        // mute at the output so its look-ahead buffer is silenced too.
        this.limiter = ctx.createWaveShaper();
        const curve = new Float32Array(4097);
        for (let i = 0; i < curve.length; i++) {
          const x = i * 2 / (curve.length - 1) - 1;
          curve[i] = 0.42 * Math.tanh(x / 0.42);
        }
        this.limiter.curve = curve;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 8;
        compressor.ratio.value = 10;
        compressor.attack.value = 0.0015;
        compressor.release.value = 0.10;
        this.limiter.connect(compressor);
        compressor.connect(this.master);
        this.master.connect(ctx.destination);

        // Reuse the same filtered noise source buffer for fizz, sugar and wood.
        this.whiteNoise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = this.whiteNoise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      } catch {
        void this.ctx?.close?.().catch(() => {});
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state !== 'running' || this.resumeFailed || this.isMuted()) void this.syncMute();
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return;
    this.userMuted = muted;
    void this.syncMute();
  }

  toggleMute(): boolean {
    this.setUserMuted(!this.userMuted);
    return this.userMuted;
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted
      || (typeof document !== 'undefined' && (document.hidden || !document.hasFocus()));
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return;
    this.autoMuted = muted;
    void this.syncMute();
  }

  private cancelSources(): void {
    for (const voice of this.voices) voice.cancel();
  }

  private async syncMute(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (this.isMuted()) {
        // Suspension freezes audio time. Cancel queued notes as well as audible ones
        // so no stale barrage plays when the player switches back to this tab.
        this.master.gain.value = 0;
        this.cancelSources();
        await ctx.suspend();
      } else {
        this.resumeFailed = false;
        this.master.gain.value = MASTER_LEVEL;
        await ctx.resume();
      }
    } catch {
      // No audio clock means no ended events. Drop voices until the next gesture.
      if (this.ctx === ctx && ctx.state !== 'running') {
        this.resumeFailed = true;
        this.cancelSources();
      }
    }
  }

  private schedule(source: AudioScheduledSourceNode, start: number, end: number): void {
    source.onended = this.voice.release;
    source.start(start);
    source.stop(end);
    this.voice.sources.add(source);
  }

  private envelope(ctx: AudioContext, start: number, duration: number, volume: number,
                   attack: number, hold = 0): GainNode {
    const node = ctx.createGain();
    const peak = start + attack;
    node.gain.setValueAtTime(0, start);
    node.gain.linearRampToValueAtTime(volume, peak);
    if (hold > 0) node.gain.linearRampToValueAtTime(volume * 0.78, peak + hold);
    node.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    node.connect(this.limiter);
    return node;
  }

  private tone(hz: number, duration: number, volume: number, opts: ToneOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx || !volume) return;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const end = start + duration;
    const osc = ctx.createOscillator();
    osc.type = opts.wave ?? 'sine';
    osc.frequency.setValueAtTime(hz, start);
    if (opts.bendHz) osc.frequency.exponentialRampToValueAtTime(opts.bendHz, start + duration * 0.24);
    if (opts.endHz) osc.frequency.exponentialRampToValueAtTime(opts.endHz, end);
    osc.connect(this.envelope(ctx, start, duration, volume, opts.attack ?? 0.004, opts.hold));
    this.schedule(osc, start, end);
  }

  private noise(fromHz: number, toHz: number, duration: number, volume: number,
                delay = 0, pour = false): void {
    const ctx = this.ctx;
    if (!ctx || !volume) return;
    const start = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = pour ? 0.8 : 1.35;
    filter.frequency.setValueAtTime(fromHz, start);
    filter.frequency.exponentialRampToValueAtTime(toHz, start + duration);
    src.connect(filter);
    filter.connect(this.envelope(ctx, start, duration, volume,
      pour ? duration * 0.1 : 0.002, pour ? duration * 0.65 : 0));
    this.schedule(src, start, start + duration);
  }

  /** Soften the highest mallet strikes by folding the transient down an octave. */
  private mallet(hz: number, gain: number, delay = 0, duration = 0.26, endHz = hz): void {
    this.tone(hz, duration, gain * 0.86, { delay, endHz, hold: 0.018 });
    const partial = hz * 4.01 <= 2350 ? hz * 4.01 : hz * 2 <= 2350 ? hz * 2 : hz;
    this.tone(partial, 0.062, gain * 0.14, { delay, attack: 0.002 });
  }

  private bell(hz: number, gain: number, delay: number): void {
    this.tone(hz, 0.48, gain * 0.82, { delay, attack: 0.008, hold: 0.025 });
    this.tone(hz * 2.01, 0.19, gain * 0.18, { delay });
  }

  private bubble(hz: number, gain: number, delay = 0): void {
    this.tone(hz, 0.105, gain, { bendHz: hz * 1.92, endHz: hz * 2.1, delay, hold: 0.009 });
  }

  playPop(combo = 1): void {
    const hz = shotNote(combo) * 0.5;
    const gain = this.level('pop', hz, 0.19, combo);
    this.bubble(hz, gain);
  }

  playSlide(): void {
    const gain = this.level('slide', 330, 0.26);
    if (!gain) return;
    this.noise(1450, 580, 0.15, gain * 0.29);
    this.tone(330, 0.14, gain * 0.32, { wave: 'triangle', endHz: 196, attack: 0.012 });
    this.bubble(245, gain * 0.39, 0.064);
  }

  playBlockSpawn(cells = 3): void {
    // A heavier piece lands slightly lower. Keep the knock shorter than the note.
    const hz = 300 - 6 * (Math.max(1, Math.min(6, cells)) - 3);
    const gain = this.level('block_spawn', hz, 0.18, 0, { count: cells });
    if (!gain) return;
    this.noise(950, 360, 0.022, gain * 0.14);
    this.tone(hz, 0.07, gain * 0.68, { bendHz: 440, endHz: 460, attack: 0.002, hold: 0.013 });
    this.tone(460, 0.042, gain * 0.18, { wave: 'triangle', delay: 0.026, attack: 0.002 });
  }

  playCannonMerge(addedAmmo = 3): void {
    const gain = this.level('cannon_merge', 560, 0.24, 0, { count: addedAmmo, accentHz: 880 });
    if (!gain) return;
    this.tone(560, 0.11, gain * 0.73, { bendHz: 875, endHz: 880, attack: 0.003, hold: 0.023 });
    this.tone(1120, 0.095, gain * 0.27, { bendHz: 1760, delay: 0.015, hold: 0.012 });
  }

  playSandPour(durationSec = 0.32): void {
    const gain = this.level('sand_pour', NOTES[0], 0.22);
    if (!gain) return;
    const duration = Number.isFinite(durationSec) ? Math.max(0.05, durationSec) : 0.32;
    this.noise(1120, 4100, duration, gain * 0.36, 0, true);
    const drops = Math.min(8, Math.max(2, Math.round(duration * 15)));
    for (let i = 0; i < drops; i++) {
      const delay = duration * i / drops;
      const hz = NOTES[i];
      this.mallet(hz, gain * 0.36, delay, 0.17);
      this.bubble(hz * 0.5, gain * 0.28, delay + 0.015);
    }
  }

  playCannonReady(): void {
    const gain = this.level('cannon_ready', 659.26, 0.27);
    this.tone(659.26, 0.14, gain * 0.45, { bendHz: 988, endHz: 1174.66, hold: 0.029 });
    this.mallet(1046.5, gain * 0.55, 0.069);
  }

  playCannonShot(combo = 1): void {
    const hz = shotNote(combo);
    const phrase = Math.floor(Math.max(0, combo - 1) / STEPS.length);
    const timbre = TIMBRES[phrase % TIMBRES.length];
    const sparkle = timbre === 'chime' || (timbre === 'bell' && combo % 4 === 0);
    const octave = timbre === 'chime' ? combo % 2 === 0 : combo % 8 === 0;
    const accent = hz * (octave ? 2 : 1.5);
    const accentHz = sparkle ? (accent > 2350 ? accent / 2 : accent) : undefined;
    const gain = this.level('cannon_shot', hz, hz > 1100 ? 0.205 : 0.24, combo, { timbre, accentHz });
    if (!gain) return;
    if (timbre === 'marimba') {
      this.mallet(hz, gain * 0.62, 0.009, 0.21);
      this.bubble(hz * 0.38, gain * 0.38);
      return;
    }
    // A short glass attack, then a softer displaced after-ring. Keep the
    // release short in a dense volley and divide the original voice budget.
    const chime = timbre === 'chime';
    this.bubble(hz * 0.38, gain * 0.19);
    this.tone(hz, chime ? 0.245 : 0.32, gain * (sparkle ? 0.46 : 0.64), { attack: 0.002, hold: 0.012 });
    const partial = hz * (chime ? 1.5 : 2);
    this.tone(partial > 2350 ? partial / 2 : partial, 0.105, gain * 0.17, { attack: 0.002 });
    if (accentHz) this.tone(accentHz, 0.19, gain * 0.18, { delay: 0.035, hold: 0.01 });
  }

  playVoxelShatter(combo = 1): void {
    const hz = shotNote(combo) * 0.75;
    const gain = this.level('voxel_shatter', hz, 0.125, combo);
    if (!gain) return;
    this.noise(3700, 1650, 0.057, gain * 0.46);
    this.tone(hz, 0.135, gain * 0.38, { delay: 0.017 });
    this.tone(hz * (hz * 1.5 <= 2350 ? 1.5 : 0.75), 0.105, gain * 0.16, { delay: 0.041 });
  }

  playIceBlocked(): void {
    const gain = this.level('ice_blocked', 1174.66, 0.17);
    this.noise(4100, 2000, 0.051, gain * 0.24);
    this.tone(1174.66, 0.125, gain * 0.54, { attack: 0.002, endHz: 1046.5 });
    this.tone(2093, 0.08, gain * 0.22, { delay: 0.012 });
  }

  playIceMelt(count = 1): void {
    const gain = this.level('ice_melt', 1318.51, 0.18, 0, { count });
    if (!gain) return;
    this.noise(5100, 2100, 0.18, gain * 0.3);
    // More shards lengthen one cascade without multiplying its volume.
    const notes = [1318.51, 1567.98, 1760, 2093, 2349.32];
    const steps = Math.min(count + 1, notes.length);
    for (let i = 0; i < steps; i++) {
      this.tone(notes[i], 0.18, gain * 0.7 / steps, { delay: 0.038 * i, attack: 0.002, hold: 0.012 });
    }
  }

  playKeyUnlock(delaySec = 0): void {
    const gain = this.level('gate_unlock', 783.99, 0.24, 0, { delaySec });
    this.bell(783.99, gain * 0.48, delaySec);
    this.bell(1046.5, gain * 0.5, delaySec + 0.085);
    this.bell(1567.98, gain * 0.48, delaySec + 0.18);
  }

  playSlotWarn(): void {
    const gain = this.level('slot_warn', 392, 0.15);
    this.tone(392, 0.22, gain, { wave: 'triangle', bendHz: 523.25, endHz: 293.66, hold: 0.055 });
    this.tone(330, 0.26, gain * 0.85,
      { wave: 'triangle', delay: 0.158, bendHz: 440, endHz: 261.63, hold: 0.065 });
  }

  playToolUse(): void {
    const gain = this.level('tool_use', 587.33, 0.25);
    this.bell(587.33, gain * 0.53, 0);
    this.bell(880, gain * 0.29, 0.052);
    this.bell(1174.66, gain * 0.18, 0.096);
  }

  playWin(isBoss = false): void {
    const fifth = NOTES[3] / 2;
    const gain = this.level('win', NOTES[0], 0.31, 0, isBoss ? { accentHz: fifth } : undefined);
    if (!gain) return;
    [0, 2, 3, 4, 5, 7].forEach((index, i) => {
      const delay = i * 0.084 + (i === 5 ? 0.065 : 0);
      this.mallet(NOTES[index], gain * 0.57, delay, i === 5 ? 0.52 : 0.34);
      if (i % 2) this.bell(NOTES[index] * 2, gain * 0.22, delay + 0.012);
    });
    const landing = 0.485;
    this.mallet(NOTES[0], gain * 0.34, landing, 0.5);
    if (isBoss) {
      // Let a soft low C and a bell fifth bloom under the final E.
      this.tone(NOTES[0] / 2, 0.62, gain * 0.24, { delay: landing, attack: 0.019, hold: 0.08 });
      this.bell(fifth, gain * 0.23, landing + 0.025);
    }
  }

  playLose(): void {
    const gain = this.level('lose', 523.25, 0.21);
    this.mallet(523.25, gain, 0, 0.38, 392);
    this.mallet(392, gain * 0.9, 0.15, 0.4, 330);
    this.mallet(330, gain * 0.78, 0.32, 0.54, 261.63);
  }
}
