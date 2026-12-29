export interface AudioLogEvent {
  timeMs: number;
  sound: string;
  freqHz: number;
  combo: number;
  gain: number;
  muted: boolean;
}

const LOG_CAPACITY = 200;
const OUTPUT_GAIN = 0.82;
const MAX_POLYPHONY = 16;
const STEAL_FADE_SEC = 0.004;
const CUE_TTL_MS = 2500;
const CUE_PRIORITY: Record<string, number> = {
  win: 3, win_crown: 3, dizzy: 3, charm_pick: 3,
  marimba_add: 2, wind_chime_mul: 2, fog_sub: 2, whirlpool_div: 2, threshold_unlock: 2,
};

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

// Night 1 starts in C. Rotate through D, E and F in semitones.
const KEY_OFFSETS = [0, 2, 4, 5];
// One note per bridge, through the longest 12-bridge routes.
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];

interface Voice {
  source: AudioScheduledSourceNode;
  envelope: GainNode;
  start: number;
  end: number;
  priority: number;
  release: () => void;
}

/** All voices are scheduled on the audio clock, including the delayed ones. */
class Instruments {
  private readonly output: GainNode;
  private readonly limiter: WaveShaperNode;
  private compressor: DynamicsCompressorNode;
  private noise?: AudioBuffer;
  private readonly playing = new Set<Voice>();
  peakPolyphony = 0;
  priority = 1;
  peakGain = 0;

  constructor(readonly ctx: AudioContext) {
    this.output = ctx.createGain();
    this.output.gain.value = OUTPUT_GAIN;
    this.output.connect(ctx.destination);
    // Bound even a coherent transient inside the compressor's attack window.
    // The cubic reaches +/-1 with zero slope at both ends.
    this.limiter = ctx.createWaveShaper();
    this.limiter.curve = Float32Array.from({ length: 1025 }, (_, i) => {
      const x = i / 512 - 1;
      return x * (1.5 - 0.5 * x * x);
    });
    this.limiter.connect(this.output);
    this.compressor = this.createBus();
  }

  private createBus(): DynamicsCompressorNode {
    const bus = this.ctx.createDynamicsCompressor();
    bus.threshold.value = -12;
    bus.knee.value = 12;
    bus.ratio.value = 6;
    bus.attack.value = 0.003;
    bus.release.value = 0.12;
    bus.connect(this.limiter);
    return bus;
  }

  get activeVoices(): number {
    const now = this.ctx.currentTime;
    let active = 0;
    for (const v of this.playing) if (v.start <= now && now < v.end) active++;
    return active;
  }

  stopAll(): void {
    if (!this.playing.size) return;
    for (const v of this.playing) {
      v.source.stop();
      v.release();
    }
    // Discard any look-ahead samples still queued inside the compressor.
    this.compressor.disconnect();
    this.compressor = this.createBus();
  }

  mute(muted: boolean): void {
    this.output.gain.value = muted ? 0 : OUTPUT_GAIN;
    if (muted) {
      this.stopAll();
      void this.ctx.suspend().catch(() => {});
    }
  }

  // Overlap can increase only at a note onset. Reserve on the audio timeline
  // so later fanfare notes never crowd out an earlier bridge just by queuing.
  private reserve(start: number, end: number): boolean {
    const onsets = new Set([start]);
    for (const v of this.playing) if (v.start > start && v.start < end) onsets.add(v.start);
    const steals = new Map<Voice, number>();
    let peak = 0;
    for (const time of [...onsets].sort((a, b) => a - b)) {
      let oldest: Voice | undefined;
      let count = 0;
      for (const v of this.playing) {
        if (v.start > time || v.end <= time || steals.has(v)) continue;
        count++;
        if (!oldest || v.priority < oldest.priority ||
            (v.priority === oldest.priority && v.start < oldest.start)) oldest = v;
      }
      if (count >= MAX_POLYPHONY && oldest) {
        if (oldest.priority > this.priority) return false;
        steals.set(oldest, time);
        count--;
      }
      peak = Math.max(peak, count + 1);
    }
    for (const [v, until] of steals) {
      if (v.start >= until) {
        v.source.stop();
        v.release();
      } else {
        const gain = v.envelope.gain;
        if (gain.cancelAndHoldAtTime) {
          gain.cancelAndHoldAtTime(Math.max(v.start, until - STEAL_FADE_SEC));
          gain.linearRampToValueAtTime(0, until);
        }
        v.end = until;
        v.source.stop(until);
      }
    }
    this.peakPolyphony = Math.max(this.peakPolyphony, peak);
    return true;
  }

  private strike(source: AudioScheduledSourceNode, at: number, volume: number,
                 length: number, attack: number, filter?: BiquadFilterNode): void {
    const end = at + length;
    const stop = end + 0.006;
    if (!this.reserve(at, stop)) return;
    // Track the loudest scheduled voice in this cue, including delayed notes.
    this.peakGain = Math.max(this.peakGain, volume * OUTPUT_GAIN);
    const envelope = this.ctx.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(volume, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.gain.linearRampToValueAtTime(0, end + 0.005);
    if (filter) source.connect(filter).connect(envelope);
    else source.connect(envelope);
    envelope.connect(this.compressor);
    const release = () => {
      this.playing.delete(voice);
      source.onended = null;
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
    };
    const voice: Voice = { source, envelope, start: at, end: stop, priority: this.priority, release };
    this.playing.add(voice);
    source.onended = release;
    source.start(at);
    source.stop(stop);
  }

  tone(at: number, hz: number, volume: number, length: number,
       type: OscillatorType = 'sine', attack = 0.004): AudioParam {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    this.strike(osc, at, volume, length, attack);
    return osc.frequency;
  }

  wood(at: number, hz: number, volume: number, length = 0.4): void {
    this.tone(at, hz, volume, length);
    this.tone(at, hz * 4, volume * 0.24, Math.min(0.085, length / 2), 'sine', 0.002);
  }

  bridgeStrike(at: number, hz: number, volume: number, combo: number): void {
    this.wood(at, hz, volume);
    if (combo >= 10) {
      // Give the high notes a lower octave body and a delayed glint.
      this.wood(at + 0.018, hz / 2, 0.085, 0.3);
      this.tone(at + 0.074, hz * 2, 0.036, 0.24);
    }
  }

  chime(at: number, hz: number, volume: number): void {
    this.tone(at, hz, volume, 0.82, 'triangle', 0.009);
    this.tone(at + 0.032, hz * 1.5, volume * 0.58, 0.71);
    this.tone(at + 0.068, hz * 2.005, volume * 0.42, 0.64);
  }

  crownBell(at: number, hz: number): void {
    // A quick, slightly sharp partial over a longer ringing fundamental.
    this.tone(at, hz, 0.085, 0.54, 'sine', 0.002);
    this.tone(at, hz * 2.013, 0.024, 0.13, 'sine', 0.001);
  }

  rush(at: number, from: number, to: number, volume: number, length: number): void {
    // Reuse the same noise buffer for all short water and mist sweeps.
    if (!this.noise) {
      this.noise = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * 0.5), this.ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.85;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    this.strike(source, at, volume, length, length * 0.16, filter);
  }
}

export class ProceduralAudio {
  private instruments?: Instruments;
  private pendingCue?: { timeMs: number; priority: number; run: () => void };
  private readonly log: AudioLogEvent[] = [];
  private nextLogIndex = 0;
  private lastSplashMs = -Infinity;
  private nextGlideMs = 0;
  private transposition = 1;
  private userMuted = false;
  private autoMuted = false;
  private readonly onBlur = () => this.setAutoMuted(true);
  private readonly onFocus = () => this.setAutoMuted(document.hidden);
  private readonly onVisibility = () => this.setAutoMuted(document.hidden || !document.hasFocus());

  setLevelKey(level: number): void {
    const semitones = KEY_OFFSETS[(level - 1) % KEY_OFFSETS.length];
    this.transposition = 2 ** (semitones / 12);
  }

  private pitch(combo: number): number {
    const index = Math.min(PENTATONIC.length - 1, Math.max(0, Math.floor(combo) - 1));
    return 523.25 * this.transposition * 2 ** (PENTATONIC[index] / 12);
  }

  private bridgePitch(combo: number): number {
    // Detune the entire chord together to keep its internal intervals clean.
    return this.pitch(combo) * (1 + (Math.random() - 0.5) * 0.007);
  }

  private createContext(): AudioContext | undefined {
    if (typeof window === 'undefined') return;
    const Audio = window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try {
      if (Audio) return new Audio();
    } catch {
      // Some embedded browsers require a trusted gesture even to create it.
    }
  }

  unlock(): void {
    // Creating a context before the first trusted gesture also trips
    // Chromium's autoplay policy. A touch press alone may not qualify.
    if (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === false) return;
    if (!this.instruments) {
      const ctx = this.createContext();
      if (!ctx) return;
      try {
        this.instruments = new Instruments(ctx);
      } catch {
        void ctx.close().catch(() => {});
        return;
      }
      window.addEventListener('blur', this.onBlur);
      window.addEventListener('pagehide', this.onBlur);
      window.addEventListener('focus', this.onFocus);
      window.addEventListener('pageshow', this.onVisibility);
      document.addEventListener('visibilitychange', this.onVisibility);
      this.autoMuted ||= document.hidden;
    }
    this.syncPlayback();
  }

  clearPending(): void {
    this.pendingCue = undefined;
    // NEXT can be pressed before the last scheduled notes of the fanfare.
    this.instruments?.stopAll();
  }

  private flushPending(): void {
    const cue = this.pendingCue;
    if (!cue || this.instruments?.ctx.state !== 'running') return;
    this.pendingCue = undefined;
    if (!this.isMuted() && nowMs() - cue.timeMs <= CUE_TTL_MS) cue.run();
  }

  private syncPlayback(): void {
    const muted = this.isMuted();
    if (muted) this.pendingCue = undefined;
    const s = this.instruments;
    if (!s) return;
    s.mute(muted);
    if (muted) return;
    if (s.ctx.state === 'running') this.flushPending();
    else {
      void s.ctx.resume().then(() => this.flushPending()).catch(() => {});
    }
  }

  dispose(): void {
    this.clearPending();
    if (!this.instruments) return;
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pagehide', this.onBlur);
    window.removeEventListener('focus', this.onFocus);
    window.removeEventListener('pageshow', this.onVisibility);
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.instruments.ctx.close().catch(() => {});
    this.instruments = undefined;
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return;
    this.userMuted = muted;
    this.syncPlayback();
  }

  toggleUserMuted(): boolean {
    this.setUserMuted(!this.userMuted);
    return this.userMuted;
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  isUserMuted(): boolean {
    return this.userMuted;
  }

  isAutoMuted(): boolean {
    return this.autoMuted;
  }

  getImpactTelemetry() {
    return {
      audioActiveVoices: this.instruments?.activeVoices ?? 0,
      audioPeakPolyphony: this.instruments?.peakPolyphony ?? 0,
      audioCompressorEnabled: !!this.instruments,
    };
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return;
    this.autoMuted = muted;
    this.syncPlayback();
  }

  getAudioLog(): ReadonlyArray<AudioLogEvent> {
    const start = this.log.length === LOG_CAPACITY ? this.nextLogIndex : 0;
    return this.log.map((_, i) => ({ ...this.log[(start + i) % LOG_CAPACITY] }));
  }

  clearAudioLog(): void {
    this.log.length = 0;
    this.nextLogIndex = 0;
  }

  private playCue(sound: string, freqHz: number, combo: number,
                  schedule: (s: Instruments, now: number) => void): number | undefined {
    if (this.isMuted()) return;
    const timeMs = nowMs();
    const s = this.instruments;
    if (s?.ctx.state !== 'running') {
      // Touch activation may only arrive on release. Keep the outcome of
      // the stroke off the frozen audio clock until that gesture succeeds.
      const priority = CUE_PRIORITY[sound] ?? 1;
      const old = this.pendingCue;
      if (!old || timeMs - old.timeMs > CUE_TTL_MS || priority >= old.priority) {
        this.pendingCue = { timeMs, priority, run: () => this.playCue(sound, freqHz, combo, schedule) };
      }
      return;
    }
    s.priority = CUE_PRIORITY[sound] ?? 1;
    s.peakGain = 0;
    const start = s.ctx.currentTime + STEAL_FADE_SEC;
    schedule(s, start);
    if (!s.peakGain) return;
    this.log[this.nextLogIndex] = {
      timeMs: Math.round(timeMs), sound, freqHz: Math.round(freqHz), combo, gain: s.peakGain, muted: false,
    };
    this.nextLogIndex = (this.nextLogIndex + 1) % LOG_CAPACITY;
    return start;
  }

  playMarimbaAdd(combo = 1) {
    const root = this.bridgePitch(combo);
    return this.playCue('marimba_add', root, combo, (s, now) => {
      s.bridgeStrike(now, root, 0.22, combo);
      s.tone(now + 0.014, root * 2.008, 0.052, 0.49, 'sine', 0.008);
      s.rush(now, 3650, 970, 0.093, 0.074);
    });
  }

  playPop(combo = 1): void {
    this.playMarimbaAdd(combo);
  }

  playWindChimeMul(multiplier: number, combo: number) {
    const root = this.bridgePitch(combo);
    return this.playCue('wind_chime_mul', root, combo, (s, now) => {
      s.bridgeStrike(now, root, 0.17, combo);
      s.tone(now, root * 1.25, 0.063, 0.34);
      s.tone(now, root * 1.5, 0.069, 0.41);
      s.chime(now + 0.024, root * 1.5, 0.095);
      if (multiplier >= 3) {
        const bass = root / (combo >= 6 ? 16 : 8);
        s.tone(now, bass * 2.4, 0.18, 0.2, 'sine', 0.002)
          .exponentialRampToValueAtTime(bass, now + 0.076);
        s.chime(now + 0.13, root * 2, 0.085);
      }
    });
  }

  playFogSub(combo = 0) {
    const root = combo ? this.bridgePitch(combo) : 196;
    const bass = combo ? root / (combo >= 6 ? 8 : 4) : root;
    return this.playCue('fog_sub', root, combo, (s, now) => {
      s.wood(now, bass, 0.19, 0.24);
      s.tone(now, root, 0.065, 0.11, 'triangle', 0.002);
      s.tone(now, bass * 0.7, 0.094, 0.16).exponentialRampToValueAtTime(bass / 2, now + 0.11);
      s.rush(now, 1320, 280, 0.19, 0.46);
    });
  }

  playWhirlpoolDiv(combo = 0) {
    const root = combo ? this.bridgePitch(combo) : 620;
    return this.playCue('whirlpool_div', root, combo, (s, now) => {
      // Each drop chirps upward briefly as the whole cascade descends.
      [root, root * 2 / 3, root / 2].forEach((hz, i) => {
        const at = now + i * 0.068;
        s.tone(at, hz, 0.145 - i * 0.012, 0.29, 'sine', 0.006)
          .exponentialRampToValueAtTime(hz * 1.12, at + 0.04);
        s.tone(at, hz * 2.013, 0.041, 0.16);
      });
      s.rush(now, 2150, 310, 0.16, 0.38);
      s.tone(now + 0.146, root / 4, 0.114, 0.144, 'sine', 0.002)
        .exponentialRampToValueAtTime(root * 0.56, now + 0.198);
    });
  }

  playThresholdUnlock(): void {
    const root = this.pitch(6);
    this.playCue('threshold_unlock', root, 0, (s, now) => {
      s.tone(now, root / 3, 0.106, 0.086, 'triangle', 0.002)
        .exponentialRampToValueAtTime(root, now + 0.032);
      s.crownBell(now + 0.024, root);
      s.crownBell(now + 0.098, root * 1.5);
    });
  }

  playUndo(): void {
    this.playCue('undo', 784, 0, (s, now) => {
      s.wood(now, 783.99, 0.14, 0.145);
      s.wood(now + 0.059, 523.25, 0.16, 0.18);
    });
  }

  playWaterSplash(): void {
    const time = nowMs();
    if (time - this.lastSplashMs < 220) return;
    this.lastSplashMs = time;
    this.playCue('water_splash', 620, 0, (s, now) => {
      s.rush(now, 1900, 620, 0.13, 0.21);
      s.rush(now + 0.055, 900, 2500, 0.08, 0.16);
      s.tone(now + 0.046, 430, 0.03, 0.082).exponentialRampToValueAtTime(730, now + 0.115);
    });
  }

  playWaterGlide(speedNorm: number): void {
    if (!Number.isFinite(speedNorm) || speedNorm <= 0 || nowMs() < this.nextGlideMs) return;
    const speed = Math.min(1, speedNorm);
    const hz = 240 + speed * 120;
    this.playCue('water_glide', hz, 0, (s, now) => {
      s.rush(now, 540 + speed * 520, 310, 0.052 + speed * 0.048, 0.32);
      s.tone(now + 0.035, hz, 0.014 + speed * 0.018, 0.16, 'sine', 0.012)
        .exponentialRampToValueAtTime(Math.min(360, hz + 32), now + 0.1);
    });
    // Pointer events may arrive in a batch. Leave space for the paddle's tail.
    this.nextGlideMs = nowMs() + 130 + (1 - speed) * 70;
  }

  playDizzy(): void {
    this.playCue('dizzy', 810, 0, (s, now) => {
      const slide = s.tone(now, 810, 0.14, 0.48, 'triangle', 0.035);
      slide.exponentialRampToValueAtTime(195, now + 0.24);
      const boing = s.tone(now + 0.21, 155, 0.16, 0.47, 'sine', 0.018);
      [310, 169, 249, 182, 210, 184].forEach((hz, i) =>
        boing.exponentialRampToValueAtTime(hz, now + 0.245 + i * 0.047));
    });
  }

  playWin(isCrown = false, finalCombo = 0): void {
    // Use the upper fifth when the final bridge already played the upper third.
    const finale = this.pitch(finalCombo === 8 ? 9 : 8);
    this.playCue(isCrown ? 'win_crown' : 'win', finale, 0, (s, now) => {
      if (isCrown) {
        // Strike the third and fifth under the high tonic on beat one.
        // The whole ascent sounds before the Next button becomes active.
        s.tone(now, this.pitch(8), 0.065, 0.44, 'triangle');
        s.tone(now, this.pitch(9), 0.06, 0.48);
        for (const [ms, step] of [[0, 6], [55, 7], [110, 8], [175, 9], [245, 11]]) {
          s.crownBell(now + ms / 1000, this.pitch(step) * 2);
        }
      }
      // Let the last bridge speak before the rising major arpeggio.
      [1, 3, 4, 6].forEach((step, i) => s.wood(now + 0.06 + i * 0.08, this.pitch(step), 0.19));
      s.wood(now + 0.4, finale, 0.23);
      s.chime(now + 0.41, finale, 0.1);
      s.chime(now + 0.48, this.pitch(6), 0.08);
      for (const offset of [0.56, 0.78, 0.91]) {
        s.rush(now + offset, 2800, 650, 0.135, 0.11);
        s.tone(now + offset + 0.025, 2100 + offset * 920, 0.04, 0.18);
      }
      if (isCrown) {
        // Roll the upper triad as the last star rises, then let two slightly
        // detuned tones shimmer together above the bells.
        [6, 8, 9].forEach((step, i) => s.chime(now + 0.53 + i * 0.1, this.pitch(step) * 2, 0.075));
        const sparkle = this.pitch(6) * 4;
        s.tone(now + 0.83, sparkle, 0.042, 0.48);
        s.tone(now + 0.84, sparkle * 1.003, 0.028, 0.42);
      }
    });
  }

  playCharmPick(): void {
    this.playCue('charm_pick', 392, 0, (s, now) => {
      [392, 523.25, 659.25].forEach((hz, i) => s.wood(now + i * 0.025, hz, 0.13));
      s.chime(now + 0.09, 1046.5, 0.085);
    });
  }

  playCharmProc(count = 1, bridgeStart?: number): void {
    // One pair per payout. Stacked charms raise the pitch without adding voices.
    const [low, high] = count > 1 ? [1568, 2093] : [1319, 1760];
    this.playCue('charm_proc', low, 0, (s, now) => {
      // Reuse the crossing's audio clock even if setting up its voices took a frame.
      const beat = (bridgeStart ?? now) + 0.11;
      s.tone(beat, low, 0.2, 0.26, 'sine', 0.002);
      s.tone(beat + 0.09, high, 0.2, 0.42, 'sine', 0.002);
    });
  }

  playClick(): void {
    this.playCue('click', 690, 0, (s, now) => s.wood(now, 690, 0.125, 0.085));
  }
}
