interface ToneOptions {
  wave?: 'sine' | 'triangle';
  endHz?: number;
  delay?: number;
  attack?: number;
  fm?: boolean;
}

const MASTER_LEVEL = 0.72;

/** One gesture-unlocked graph. The game forwards focus and visibility via setAutoMuted. */
export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private whiteNoise!: AudioBuffer;
  private readonly active = new Set<AudioScheduledSourceNode>();
  private userMuted = false;
  private autoMuted = false;
  private resumeFailed = false;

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
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 10;
        compressor.ratio.value = 8;
        compressor.attack.value = 0.002;
        compressor.release.value = 0.12;
        this.master.connect(compressor);
        compressor.connect(ctx.destination);

        // Share the noise samples across clicks, hisses and fractures.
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
    return this.userMuted || this.autoMuted;
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return;
    this.autoMuted = muted;
    void this.syncMute();
  }

  private cancelSources(): void {
    for (const source of this.active) {
      source.stop();
      source.disconnect();
    }
    this.active.clear();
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

  private readonly release = (event: Event): void => {
    const source = event.target as AudioScheduledSourceNode;
    source.disconnect();
    this.active.delete(source);
  };

  private schedule(source: AudioScheduledSourceNode, start: number, end: number): void {
    source.onended = this.release;
    source.start(start);
    source.stop(end);
    this.active.add(source);
  }

  private envelope(ctx: AudioContext, start: number, duration: number, volume: number,
                   attack: number, hold = 0): GainNode {
    const node = ctx.createGain();
    const peak = start + attack;
    node.gain.setValueAtTime(0, start);
    node.gain.linearRampToValueAtTime(volume, peak);
    if (hold > 0) node.gain.linearRampToValueAtTime(volume * 0.78, peak + hold);
    node.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    node.connect(this.master);
    return node;
  }

  private tone(hz: number, duration: number, volume: number, opts: ToneOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx || this.isMuted() || this.resumeFailed) return;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const end = start + duration;
    const osc = ctx.createOscillator();
    osc.type = opts.wave ?? 'sine';
    osc.frequency.setValueAtTime(hz, start);
    if (opts.endHz) osc.frequency.exponentialRampToValueAtTime(opts.endHz, end);
    if (opts.fm) {
      // The short inharmonic attack decays before the clear bell fundamental.
      const mod = ctx.createOscillator();
      const depth = ctx.createGain();
      mod.frequency.value = hz * 1.43;
      depth.gain.setValueAtTime(hz * 0.85, start);
      depth.gain.exponentialRampToValueAtTime(0.01, start + duration * 0.45);
      mod.connect(depth);
      depth.connect(osc.frequency);
      this.schedule(mod, start, end);
    }
    osc.connect(this.envelope(ctx, start, duration, volume, opts.attack ?? 0.003));
    this.schedule(osc, start, end);
  }

  private noise(fromHz: number, toHz: number, duration: number, volume: number,
                delay = 0, pour = false): void {
    const ctx = this.ctx;
    if (!ctx || this.isMuted() || this.resumeFailed) return;
    const start = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const filter = ctx.createBiquadFilter();
    filter.type = pour ? 'highpass' : 'bandpass';
    filter.Q.value = pour ? 0.5 : 1.2;
    filter.frequency.setValueAtTime(fromHz, start);
    filter.frequency.exponentialRampToValueAtTime(toHz, start + duration);
    src.connect(filter);
    filter.connect(this.envelope(ctx, start, duration, volume,
      pour ? duration * 0.1 : 0.002, pour ? duration * 0.65 : 0));
    this.schedule(src, start, start + duration);
  }

  playPop(combo = 1): void {
    const hz = 320 * Math.pow(1.06, Math.min(combo, 16));
    this.tone(hz, 0.12, 0.18, { wave: 'triangle', endHz: hz * 1.45, attack: 0.008 });
  }

  playSlide(): void {
    this.noise(2100, 580, 0.12, 0.16);
    this.tone(310, 0.08, 0.14, { wave: 'triangle', endHz: 125, delay: 0.043 });
    this.noise(3900, 1500, 0.026, 0.12, 0.043);
  }

  playSandPour(durationSec = 0.32): void {
    const duration = Number.isFinite(durationSec) ? Math.max(0.05, durationSec) : 0.32;
    this.noise(1900, 6500, duration, 0.064, 0, true);
    const grains = Math.min(16, Math.max(2, Math.round(duration * 19)));
    for (let i = 0; i < grains; i++) {
      const t = i / (grains - 1);
      this.tone(930 * Math.pow(2.5, t), 0.105, 0.027 + t * 0.02,
        { delay: t * duration, fm: i % 2 === 0 });
    }
  }

  playCannonReady(): void {
    this.noise(4200, 720, 0.09, 0.23);
    this.tone(450, 0.06, 0.19, { wave: 'triangle', endHz: 155, delay: 0.028 });
    this.tone(1175, 0.29, 0.105, { delay: 0.05, fm: true });
    this.tone(2350, 0.18, 0.044, { delay: 0.052 });
  }

  playCannonShot(combo = 1): void {
    const pitch = Math.pow(1.045, Math.min(combo, 20));
    this.noise(4600, 800, 0.045, 0.25);
    this.tone(215 * pitch, 0.088, 0.34, { wave: 'triangle', endHz: 60 * pitch, attack: 0.001 });
    this.tone(940 * pitch, 0.132, 0.115, { endHz: 116 * pitch, delay: 0.004 });
  }

  playVoxelShatter(combo = 1): void {
    const hz = 1410 * Math.pow(1.024, Math.min(combo, 20));
    this.noise(5700, 2300, 0.054, 0.145);
    this.tone(hz, 0.115, 0.073, { fm: true, wave: 'triangle' });
    this.tone(hz * 1.51, 0.085, 0.03, { delay: 0.019 });
  }

  playIceMelt(): void {
    for (let i = 0; i < 5; i++) {
      const delay = i * (0.023 + i * 0.004);
      this.noise(7200, 3200, 0.042, 0.135, delay);
      this.tone(2200 + Math.random() * 1400, 0.094, 0.046, { delay, fm: true });
    }
  }

  playKeyUnlock(): void {
    this.noise(2800, 880, 0.048, 0.22);
    this.tone(660, 0.06, 0.13, { wave: 'triangle', endHz: 240, delay: 0.03 });
    this.tone(880, 0.31, 0.14, { delay: 0.053, fm: true });
    this.tone(1320, 0.4, 0.12, { delay: 0.148, fm: true });
  }

  playSlotWarn(): void {
    for (let i = 0; i < 2; i++) {
      this.tone(196, 0.22, 0.155, { wave: 'triangle', endHz: 174, attack: 0.024, delay: i * 0.18 });
    }
  }

  playToolUse(): void {
    this.tone(587, 0.29, 0.13, { attack: 0.012 });
    this.tone(880, 0.33, 0.08, { delay: 0.05, fm: true });
    this.tone(1174, 0.28, 0.052, { delay: 0.1 });
  }

  playWin(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      this.tone(hz, 0.34, 0.155, { attack: 0.01, delay: i * 0.075, fm: i === 3 });
    });
  }

  playLose(): void {
    [392, 311.13, 261.63, 196].forEach((hz, i) => {
      this.tone(hz, 0.48, 0.155, { wave: 'triangle', attack: 0.028, delay: i * 0.135 });
      this.tone(hz * 0.5, 0.42, 0.085, { attack: 0.03, delay: i * 0.135 });
    });
  }
}
