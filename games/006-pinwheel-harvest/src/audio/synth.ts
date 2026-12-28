export interface AudioLogEntry {
  timeMs: number;
  sound: string;
  freqHz?: number;
  combo?: number;
  gain?: number;
  muted: boolean;
}

const MASTER_GAIN = 0.78;
const PIG_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
const PEG_NOTES = [330, 392, 440, 520];
const STAR_NOTES = [659.25, 783.99, 1046.5];

// One shared output chain per unlocked game. All scheduling uses the audio clock.
class Instruments {
  private readonly compressor: DynamicsCompressorNode;
  private readonly master: GainNode;
  private readonly voices: AudioScheduledSourceNode[] = [];
  private noise?: AudioBuffer;

  constructor(readonly ctx: AudioContext) {
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.16;
    this.master = ctx.createGain();
    this.master.gain.value = MASTER_GAIN;

    // A soft ceiling catches overlapping rewards even during compressor attack.
    const ceiling = ctx.createWaveShaper();
    const curve = new Float32Array(513);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 256 - 1;
      curve[i] = x - x * x * x / 3;
    }
    ceiling.curve = curve;
    this.compressor.connect(ceiling).connect(this.master).connect(ctx.destination);
  }

  mute(muted: boolean): void {
    this.master.gain.value = muted ? 0 : MASTER_GAIN;
    if (muted) {
      // Suspension freezes currentTime. Cancel even future notes so that an old
      // celebration cannot start playing when the tab regains focus.
      for (const voice of this.voices) {
        voice.stop();
        voice.disconnect();
      }
      this.voices.length = 0;
      void this.ctx.suspend().catch(() => {});
    } else {
      void this.ctx.resume().catch(() => {});
    }
  }

  private strike(source: AudioScheduledSourceNode, output: AudioNode, at: number,
                 duration: number, level: number, attack: number): void {
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    env.gain.linearRampToValueAtTime(0, at + duration + 0.005);
    output.connect(env).connect(this.compressor);
    this.voices.push(source);
    source.onended = () => {
      const index = this.voices.indexOf(source);
      if (index >= 0) this.voices.splice(index, 1);
      env.disconnect();
    };
    source.start(at);
    source.stop(at + duration + 0.006);
  }

  tone(at: number, hz: number, length: number, level: number,
       type: OscillatorType = 'sine', bend?: number[]): void {
    const voice = this.ctx.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(hz, at);
    bend?.forEach((target, i) => {
      voice.frequency.exponentialRampToValueAtTime(target, at + length * 0.55 * (i + 1) / bend.length);
    });
    this.strike(voice, voice, at, length, level, 0.005);
  }

  wood(at: number, hz: number, level: number, length = 0.24): void {
    this.tone(at, hz, length, level * 0.86, 'sine', [hz * 0.985]);
    // The short, nearly fourth-harmonic attack gives a struck marimba bar its bite.
    this.tone(at, hz * 3.96, length * 0.32, level * 0.14, 'triangle');
  }

  bell(at: number, hz: number, level: number, length = 0.55): void {
    this.tone(at, hz, length, level * 0.8);
    this.tone(at, hz * 2.012, length * 0.63, level * 0.2);
  }

  rustle(at: number, hz: number, length: number, level: number): void {
    if (!this.noise) {
      this.noise = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * 0.2), this.ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const wind = this.ctx.createBiquadFilter();
    wind.type = 'bandpass';
    wind.Q.value = 0.85;
    wind.frequency.setValueAtTime(hz, at);
    wind.frequency.exponentialRampToValueAtTime(hz * 2.2, at + length);
    source.connect(wind);
    this.strike(source, wind, at, length, level, length * 0.46);
  }
}

export class ProceduralAudio {
  private instruments?: Instruments;
  private gestureSeen = false;
  private userMuted = false;
  private autoMuted = false;
  private lastMarkMs = -Infinity;
  private readonly log: AudioLogEntry[] = [];

  unlock(): void {
    if (this.autoMuted || typeof window === 'undefined') return;
    this.gestureSeen = true;
    if (this.userMuted) return;
    if (!this.instruments) {
      const AudioCtx = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.instruments = new Instruments(new AudioCtx());
      } catch {
        // Some embedded browsers deny audio. Keep the game and telemetry usable.
        return;
      }
    }
    if (this.instruments.ctx.state !== 'running') this.instruments.mute(false);
  }

  setUserMuted(muted: boolean): void {
    const wasMuted = this.isMuted();
    this.userMuted = muted;
    this.syncMute(wasMuted);
  }

  isUserMuted(): boolean {
    return this.userMuted;
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  setAutoMuted(muted: boolean): void {
    const wasMuted = this.isMuted();
    this.autoMuted = muted;
    this.syncMute(wasMuted);
  }

  private syncMute(wasMuted: boolean): void {
    const muted = this.isMuted();
    if (wasMuted === muted) return;
    if (this.instruments) this.instruments.mute(muted);
    // A saved mute preference may make the unmute button the first gesture.
    else if (!muted && this.gestureSeen) this.unlock();
  }

  getAudioLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.map(entry => ({ ...entry }));
  }

  clearAudioLog(): void {
    this.log.length = 0;
  }

  private play(sound: string, freqHz: number, gain: number, combo: number,
               schedule: (bank: Instruments, at: number) => void): void {
    const timeMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const muted = this.isMuted();
    const peg = sound === 'mark' || sound === 'unmark';
    // Log every drag step. A zero gain identifies a step skipped by the rate limit.
    if (peg && combo > 0 && timeMs - this.lastMarkMs < 55) gain = 0;
    this.log.push({ timeMs, sound, freqHz, combo, gain, muted });
    if (this.log.length > 256) this.log.shift();
    if (muted || !this.instruments || !gain) return;
    if (peg) this.lastMarkMs = timeMs;
    schedule(this.instruments, this.instruments.ctx.currentTime);
  }

  playTap(): void {
    this.play('tap', 420, 0.18, 0, (s, at) => s.wood(at, 420, 0.18, 0.1));
  }

  playMark(added: boolean, dragStep = 0): void {
    const hz = added ? PEG_NOTES[Math.max(0, Math.floor(dragStep)) % PEG_NOTES.length] : 260;
    const gain = added ? 0.17 : 0.14;
    this.play(added ? 'mark' : 'unmark', hz, gain, dragStep, (s, at) => s.wood(at, hz, gain, 0.14));
  }

  playPigPlace(combo: number, newlyExcludedCount: number): void {
    const hz = PIG_NOTES[Math.max(0, Math.min(PIG_NOTES.length - 1, Math.floor(combo) - 1))];
    this.play('pig_place', hz, 0.29, combo, (s, at) => {
      s.wood(at, hz, 0.29, 0.36);
      s.tone(at + 0.034, 620, 0.18, 0.068, 'sine', [980, 1220, 910]);
      for (let i = 0; i < Math.min(newlyExcludedCount, 6); i++) {
        const t = at + 0.065 + i * 0.028;
        s.rustle(t, 1650 + i * 110, 0.055, 0.048);
        s.tone(t, PIG_NOTES[i] * 2, 0.125, 0.029);
      }
    });
  }

  playPinwheelDouble(combo: number): void {
    const pitch = 1 + Math.max(0, Math.min(combo - 1, 8)) * 0.012;
    this.play('pinwheel_double', 784 * pitch, 0.3, combo, (s, at) => {
      s.rustle(at, 480, 0.16, 0.25);
      s.bell(at + 0.04, 392 * pitch, 0.3, 0.83);
      [784, 987.77, 1174.66, 1568].forEach((hz, i) => {
        s.bell(at + 0.07 + i * 0.062, hz * pitch, 0.15 + i * 0.01);
      });
    });
  }

  playGoldenGrain(): void {
    this.play('golden_grain', 1318.5, 0.16, 0, (s, at) => {
      s.bell(at, 1318.5, 0.16, 0.36);
      s.bell(at + 0.065, 1760, 0.12, 0.48);
    });
  }

  playConflict(): void {
    this.play('conflict', 240, 0.22, 0, (s, at) => {
      s.tone(at, 240, 0.39, 0.22, 'triangle', [165, 195]);
      s.wood(at, 120, 0.11, 0.23);
    });
  }

  playUndo(): void {
    this.play('undo', 440, 0.16, 0, (s, at) => {
      s.wood(at, 440, 0.16, 0.15);
      s.wood(at + 0.068, 330, 0.14, 0.2);
    });
  }

  playHint(stage: 1 | 2): void {
    const notes = stage === 1 ? [523.25, 784] : [523.25, 659.25, 1046.5];
    this.play('hint', notes[0], 0.17, stage, (s, at) => {
      notes.forEach((hz, i) => s.bell(at + i * 0.105, hz, 0.17));
    });
  }

  playStar(starIndex: 1 | 2 | 3): void {
    const hz = STAR_NOTES[starIndex - 1];
    this.play('star', hz, 0.21, starIndex, (s, at) => {
      s.wood(at, hz, 0.21);
      s.bell(at + 0.025, hz * 2, 0.12);
    });
  }

  playWin(stars: 1 | 2 | 3): void {
    this.play('win', 523.25, 0.26, stars, (s, at) => {
      const chords = [[523.25, 659.25, 784], [440, 587.33, 880], [392, 659.25, 1046.5]];
      chords.forEach(([bass, middle, top], i) => {
        const t = at + i * 0.175;
        s.wood(t, bass, 0.26, 0.45);
        s.bell(t + 0.025, middle, 0.12);
        s.bell(t + 0.05, top, 0.18, 0.72);
      });
      if (stars === 3) {
        [784, 1046.5, 1318.5, 1568, 2093].forEach((hz, i) => {
          s.bell(at + 0.55 + i * 0.06, hz, 0.14, 0.62);
        });
      }
    });
  }
}
