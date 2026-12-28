// One-based combo steps, capped so even a long route stays in the same register.
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
function pitch(combo: number): number {
  return PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, Math.floor(combo) - 1))];
}

/** All voices are scheduled on the audio clock, including the delayed ones. */
class Instruments {
  private readonly output: GainNode;
  private readonly noise: AudioBuffer;
  private readonly playing = new Set<AudioScheduledSourceNode>();

  constructor(readonly ctx: AudioContext) {
    this.output = ctx.createGain();
    this.output.gain.value = 0.8;
    this.output.connect(ctx.destination);

    // Reuse one short noise buffer. Only the filter sweep changes per strike.
    this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  mute(muted: boolean): void {
    const { ctx } = this;
    this.output.gain.value = muted ? 0 : 0.8;
    if (muted) {
      // Suspending freezes the audio clock. Drop pending notes to avoid a stale
      // fanfare or click playing when the tab returns.
      for (const source of this.playing) source.stop();
      this.playing.clear();
      void ctx.suspend().catch(() => {});
    } else if (ctx.state !== 'running') {
      // A browser may still require a new gesture. unlock() retries on input.
      void ctx.resume().catch(() => {});
    }
  }

  private strike(source: AudioScheduledSourceNode, at: number, volume: number,
                 length: number, attack: number, filter?: BiquadFilterNode): void {
    const envelope = this.ctx.createGain();
    const end = at + length;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(volume, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.gain.linearRampToValueAtTime(0, end + 0.005);
    if (filter) source.connect(filter).connect(envelope);
    else source.connect(envelope);
    envelope.connect(this.output);
    this.playing.add(source);
    source.onended = () => {
      this.playing.delete(source);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
    };
    source.start(at);
    source.stop(end + 0.006);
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

  chime(at: number, hz: number, volume: number): void {
    this.tone(at, hz, volume, 0.82, 'triangle', 0.009);
    this.tone(at + 0.032, hz * 1.5, volume * 0.58, 0.71);
    this.tone(at + 0.068, hz * 2.005, volume * 0.42, 0.64);
  }

  rush(at: number, from: number, to: number, volume: number, length: number): void {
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
  private userMuted = false;
  private autoMuted = false;
  private readonly onBlur = () => this.setAutoMuted(true);
  private readonly onFocus = () => this.setAutoMuted(document.hidden);
  private readonly onVisibility = () => this.setAutoMuted(document.hidden || !document.hasFocus());

  /** Called on a user gesture. Browsers without Web Audio can still play. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.instruments) {
      const Audio = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      try {
        this.instruments = new Instruments(new Audio());
      } catch {
        return;
      }
      window.addEventListener('blur', this.onBlur);
      window.addEventListener('pagehide', this.onBlur);
      window.addEventListener('focus', this.onFocus);
      window.addEventListener('pageshow', this.onVisibility);
      document.addEventListener('visibilitychange', this.onVisibility);
      this.autoMuted ||= document.hidden;
    }
    this.instruments.mute(this.isMuted());
  }

  dispose(): void {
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
    this.instruments?.mute(this.isMuted());
  }

  toggleUserMuted(): boolean {
    this.setUserMuted(!this.userMuted);
    return this.userMuted;
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return;
    this.autoMuted = muted;
    this.instruments?.mute(this.isMuted());
  }

  private get sound(): Instruments | undefined {
    return this.isMuted() ? undefined : this.instruments;
  }

  playMarimbaAdd(combo = 1): void {
    const s = this.sound;
    if (s) s.wood(s.ctx.currentTime, pitch(combo), 0.23);
  }

  playPop(combo = 1): void {
    this.playMarimbaAdd(combo);
  }

  playWindChimeMul(multiplier: number, combo: number): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    const root = pitch(combo);
    s.wood(now, root, 0.15);
    s.chime(now + 0.012, root * 1.5, 0.095);
    if (multiplier >= 3) s.chime(now + 0.095, root * 2, 0.092);
  }

  playFogSub(): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    s.wood(now, 196, 0.18, 0.23);
    s.tone(now, 137, 0.08, 0.16).exponentialRampToValueAtTime(98, now + 0.11);
    s.rush(now, 1150, 330, 0.19, 0.46);
  }

  playUndo(): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    s.wood(now, 783.99, 0.14, 0.145);
    s.wood(now + 0.059, 523.25, 0.16, 0.18);
  }

  playWaterSplash(): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    s.rush(now, 1900, 620, 0.13, 0.21);
    s.rush(now + 0.055, 900, 2500, 0.08, 0.16);
    s.tone(now + 0.046, 430, 0.03, 0.082).exponentialRampToValueAtTime(730, now + 0.115);
  }

  playDizzy(): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    const slide = s.tone(now, 810, 0.14, 0.48, 'triangle', 0.035);
    slide.exponentialRampToValueAtTime(195, now + 0.24);
    const boing = s.tone(now + 0.21, 155, 0.16, 0.47, 'sine', 0.018);
    [310, 169, 249, 182, 210, 184].forEach((hz, i) =>
      boing.exponentialRampToValueAtTime(hz, now + 0.245 + i * 0.047));
  }

  playWin(): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    [0, 2, 3, 4, 5].forEach((step, i) => s.wood(now + i * 0.09, PENTATONIC[step], 0.19));
    s.chime(now + 0.36, 1046.5, 0.1);
    s.chime(now + 0.48, 1318.51, 0.08);
    for (const offset of [0.56, 0.78, 0.91]) {
      s.rush(now + offset, 2800, 650, 0.135, 0.11);
      s.tone(now + offset + 0.025, 2100 + offset * 920, 0.04, 0.18);
    }
  }

  playCharmPick(): void {
    const s = this.sound;
    if (!s) return;
    const now = s.ctx.currentTime;
    [392, 523.25, 659.25].forEach((hz, i) => s.wood(now + i * 0.025, hz, 0.13));
    s.chime(now + 0.09, 1046.5, 0.085);
  }

  playClick(): void {
    const s = this.sound;
    if (s) s.wood(s.ctx.currentTime, 690, 0.125, 0.085);
  }
}
