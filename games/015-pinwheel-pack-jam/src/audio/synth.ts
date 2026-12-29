// Fundamental (Hz), duration (ms), peak level before the shared soft limiter.
const cues = {
  tap: [360, 76, 0.16],
  stir: [286, 106, 0.19],
  pick: [432, 202, 0.34],
  shake: [295, 310, 0.22],
  ready: [884, 328, 0.32],
  drop: [198, 220, 0.3],
  fly: [592, 248, 0.29],
  land: [708, 162, 0.35],
  pack: [154, 458, 0.5],
  unlock: [740, 300, 0.24],
  win: [780, 760, 0.38],
  fail: [140, 430, 0.26],
  undo: [328, 205, 0.18],
  blocked: [185, 120, 0.19],
} as const;

const VOICE_LIMIT = 16;
const CEILING = 0.88;

export type Sound = keyof typeof cues;

export interface AudioLogEntry {
  timeMs: number;
  sound: Sound;
  baseHz: number;
  pitch: number;
  freqHz: number;
  playbackRate: number;
  combo: number;
  gain: number;
  voices: number;
  muted: boolean;
}

// Render each toy once. Keeping the whole gesture in a single voice lets mute
// cancel even the delayed stamp, latch and confetti without any JS timers.
function synthesize(ctx: AudioContext, sound: Sound): AudioBuffer {
  const [f, duration] = cues[sound];
  const rate = ctx.sampleRate;
  const samples = (ms: number) => Math.round((ms * rate) / 1000);
  const buffer = ctx.createBuffer(1, samples(duration), rate);
  const data = buffer.getChannelData(0);
  const fade = samples(3);

  // A fast attack and damped release, with a short fade to exact silence.
  function layer(at: number, length: number, volume: number, attack: number, next: () => number) {
    const start = samples(at);
    const count = Math.min(samples(length), data.length - start);
    const rise = Math.max(1, samples(attack));
    const decay = Math.exp(-5 / Math.max(1, count - rise));
    for (let i = 0; i < count; i++) {
      if (i >= rise) volume *= decay;
      data[start + i] += next() * volume * Math.min(i / rise, 1, (count - 1 - i) / fade);
    }
  }

  // A resonant mode with an optional pitch bend that settles into the body.
  function tone(at: number, length: number, hz: number, volume: number, from = hz, attack = 1.4) {
    const step = (2 * Math.PI) / rate;
    const glide = Math.exp(-8 / samples(length));
    let bend = from - hz;
    let phase = 0;
    layer(at, length, volume, attack, () => {
      phase += step * (hz + bend);
      bend *= glide;
      return Math.sin(phase);
    });
  }

  // Band-limited rattles, brushed air and the crack of the cardboard lid.
  let seed = f;
  function noise(at: number, length: number, volume: number, cutoff: number, attack = 0.6) {
    const smoothing = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
    let low = 0,
      body = 0;
    layer(at, length, volume, attack, () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      low += smoothing * (seed / 2147483648 - 1 - low);
      body += smoothing * 0.24 * (low - body);
      return low - body;
    });
  }

  function wood(at: number, hz: number, level: number) {
    tone(at, 146, hz, level, hz * 1.08);
    tone(at, 58, hz * 3.94, level * 0.32);
    noise(at, 23, level * 0.72, 4800);
  }

  switch (sound) {
    case 'tap':
      tone(0, 74, f, 1, 550);
      noise(0, 22, 0.8, 3900);
      break;
    case 'stir':
      // Soft, overlapping puffs under the brighter pick and tray latch.
      noise(0, 91, 0.98, 2600, 9);
      tone(0, 96, f, 0.95, f * 1.76, 2);
      tone(7, 52, f * 2.2, 0.28, f * 1.5);
      noise(30, 72, 0.48, 4900, 10);
      break;
    case 'pick':
      wood(0, f, 1);
      tone(0, 43, f * 0.48, 0.72, f * 1.26);
      tone(5, 196, f * 2.01, 0.27, f * 1.92, 5);
      noise(7, 21, 0.6, 3700, 4);
      break;
    case 'shake':
      noise(0, 270, 1.3, 2300, 41);
      wood(0, f, 0.8);
      wood(35, 472, 0.52);
      wood(92, 356, 0.67);
      wood(164, 527, 0.35);
      break;
    case 'ready':
      // The scoop springs shut just behind the third pick.
      noise(0, 34, 0.88, 5400);
      tone(0, 112, f / 2, 0.7, 250);
      tone(18, 304, f, 0.95, f * 0.98, 4);
      tone(22, 160, f * 2.03, 0.32);
      tone(60, 260, f * 1.5, 0.47, f * 1.38, 3);
      noise(60, 24, 0.62, 4600);
      break;
    case 'drop':
      wood(0, f, 1);
      tone(0, 210, f * 0.64, 0.73, 238);
      wood(66, 318, 0.28);
      break;
    case 'fly':
      noise(0, 100, 0.94, 3300, 43);
      tone(0, 100, f * 1.32, 0.58, f * 0.43, 40);
      tone(14, 82, f * 2.64, 0.18, f * 0.86, 36);
      wood(74, f, 1);
      tone(80, 168, f * 2.01, 0.23, f * 1.9);
      break;
    case 'land':
      // Sharp rim, hollow socket and a short detent click for each arrival.
      wood(0, f, 1);
      tone(0, 76, f * 0.5, 0.7, f * 0.91);
      noise(12, 26, 1.05, 6200);
      tone(12, 147, f * 2.02, 0.31, f * 2.16);
      break;
    case 'pack':
      // Snap the rim shut, then seat the stamp with a drum thump and glint.
      noise(0, 79, 1.75, 6700);
      wood(0, 382, 0.72);
      tone(4, 135, 218, 0.9, 410);
      noise(63, 56, 1.3, 4100);
      tone(63, 266, f, 1.44, 285);
      tone(64, 134, f * 2.16, 0.74);
      tone(85, 325, 1040, 0.42, 965, 6);
      tone(88, 215, 2100, 0.17);
      tone(133, 320, 1560, 0.37, 1480, 4);
      for (let i = 0; i < 5; i++) {
        const at = 105 + 19 * i + 5 * i * i;
        noise(at, 32, 0.66 - i * 0.08, 5600);
        tone(at, 108, 1140 + i * 278, 0.2 - i * 0.022);
      }
      break;
    case 'unlock':
      noise(0, 39, 1, 5800);
      tone(0, 68, 480, 0.8, 710);
      tone(42, 254, f, 0.83, 428);
      tone(44, 164, f * 2.07, 0.32);
      break;
    case 'win':
      // Party popper, swelling pinwheel whistle, scattered confetti.
      tone(0, 252, 170, 1.1, 400);
      noise(0, 154, 1.65, 6200);
      tone(11, 540, f, 0.76, 359, 78);
      tone(58, 561, f * 2.02, 0.31, 1160, 54);
      noise(65, 680, 0.83, 4600, 136);
      for (let i = 0; i < 7; i++) {
        const at = 106 + 31 * i + 6 * i * i;
        noise(at, 45, 0.52, 7200);
        tone(at, 235, 1210 + ((i * 607) % 984), 0.24 - 0.02 * i);
      }
      break;
    case 'fail':
      tone(0, 405, f, 0.87, 363, 8);
      tone(0, 312, f * 2.04, 0.37, 700, 5);
      wood(251, 172, 0.43);
      break;
    case 'undo':
      noise(0, 170, 0.74, 2100, 68);
      tone(0, 184, f, 0.97, 892, 38);
      tone(92, 110, f * 1.97, 0.42);
      break;
    case 'blocked':
      tone(0, 113, f, 1, 269);
      tone(0, 91, f * 1.14, 0.62, 297);
      noise(0, 32, 0.6, 2100);
      break;
  }

  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  for (let i = 0; i < data.length; i++) data[i] /= peak;
  return buffer;
}

export class ProceduralAudio {
  private ctx?: AudioContext;
  private mix?: GainNode;
  private meter?: AnalyserNode;
  private waveform = new Float32Array(4096);
  private meterStart = 0;
  private sampling = false;
  private sampleCount = 0;
  private currentPeak = 0;
  private busPeak = 0;
  private buffers = new Map<Sound, AudioBuffer>();
  // Sources are single-use. Their gain strips are pooled and stay connected.
  private voices = new Map<AudioBufferSourceNode, GainNode>();
  private free: GainNode[] = [];
  private maxVoices = 0;
  private played = 0;
  private stolen = 0;
  private userMuted = false;
  private autoMuted = false;
  private log: AudioLogEntry[] = [];

  unlock(): void {
    if (this.isMuted() || typeof window === 'undefined') return;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.silence();
        this.buffers.clear();
        this.free = [];
        const ctx = new AudioCtx({ latencyHint: 'interactive' });
        const mix = ctx.createGain();
        const limiter = ctx.createWaveShaper();
        // Even 16 perfectly aligned, normalized buffers fit the shaper input.
        // Restore unity small-signal gain inside the zero-lookahead soft knee.
        const headroom = VOICE_LIMIT * Math.max(...Object.values(cues).map((cue) => cue[2]));
        mix.gain.value = 1 / headroom;
        const curve = new Float32Array(4097);
        for (let i = 0; i < curve.length; i++) {
          const x = (2 * i) / (curve.length - 1) - 1;
          curve[i] = CEILING * Math.tanh((headroom * x) / CEILING);
        }
        limiter.curve = curve;
        const meter = ctx.createAnalyser();
        meter.fftSize = this.waveform.length;
        mix.connect(limiter).connect(meter).connect(ctx.destination);
        this.meter = meter;
        this.mix = mix;
        this.ctx = ctx;
      }
      // Schedule the first source in this same gesture even if resume is pending.
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      // Audio may be unavailable in a restricted frame. Retry on a later gesture.
    }
  }

  setUserMuted(muted: boolean): void {
    this.userMuted = muted;
    if (muted) this.silence();
  }

  setAutoMuted(muted: boolean): void {
    this.autoMuted = muted;
    if (muted) this.silence();
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  private release(voice: AudioBufferSourceNode): void {
    const strip = this.voices.get(voice);
    if (!strip) return;
    voice.onended = null;
    voice.disconnect();
    this.voices.delete(voice);
    this.free.push(strip);
  }

  private silence(): void {
    // Suspending the context alone would replay paused tails on focus.
    for (const voice of this.voices.keys()) {
      voice.stop();
      this.release(voice);
    }
    this.sampling = false;
    this.currentPeak = 0;
  }

  play(sound: Sound, combo = 0): void {
    // Two octaves of travel, with +/- 4 cents of variation per impact.
    combo = Number.isFinite(combo) ? Math.min(24, Math.max(0, Math.floor(combo))) : 0;
    const [baseHz, , level] = cues[sound];
    const rate = Math.fround(2 ** ((combo + (Math.random() - 0.5) * 0.08) / 12));
    const pitch = baseHz * rate;
    const timeMs = Math.round(typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.unlock();
    let gain = 0;
    if (!this.isMuted() && this.ctx && this.ctx.state !== 'closed' && this.mix) {
      const ctx = this.ctx;
      let buffer = this.buffers.get(sound);
      if (!buffer) {
        buffer = synthesize(ctx, sound);
        this.buffers.set(sound, buffer);
      }
      let copies = 0;
      let oldestCopy: AudioBufferSourceNode | undefined;
      for (const source of this.voices.keys()) {
        if (source.buffer === buffer) {
          oldestCopy ??= source;
          copies++;
        }
      }
      if (this.voices.size === VOICE_LIMIT) {
        const retire = oldestCopy ?? this.voices.keys().next().value!;
        retire.stop();
        this.release(retire);
        if (oldestCopy) copies--;
        this.stolen++;
      }
      const voice = ctx.createBufferSource();
      let strip = this.free.pop();
      if (!strip) {
        strip = ctx.createGain();
        strip.connect(this.mix);
      }
      gain = Math.fround(level / (Math.sqrt(1 + this.voices.size * 0.14) * (1 + copies * 0.3)));
      strip.gain.value = gain;
      voice.buffer = buffer;
      voice.playbackRate.value = rate;
      voice.connect(strip);
      voice.onended = () => this.release(voice);
      this.voices.set(voice, strip);
      if (!this.sampling) this.meterStart = ctx.currentTime;
      this.sampling = true;
      voice.start();
      this.played++;
      this.maxVoices = Math.max(this.maxVoices, this.voices.size);
    }
    this.log.push({
      timeMs,
      sound,
      baseHz,
      pitch,
      freqHz: Math.round(pitch),
      playbackRate: rate,
      combo,
      gain,
      voices: this.voices.size,
      muted: gain === 0,
    });
    if (this.log.length > 200) this.log.shift();
  }

  // Post-limiter time-domain window (85 ms at 48 kHz). Ignore pre-mute
  // samples still in the analyser's history when a new gesture starts.
  sample(): number {
    if (!this.sampling || !this.ctx || !this.meter) return 0;
    const elapsed = Math.round((this.ctx.currentTime - this.meterStart) * this.ctx.sampleRate);
    if (elapsed <= 0) return 0;
    const data = this.waveform;
    this.meter.getFloatTimeDomainData(data);
    let peak = 0;
    for (let i = Math.max(0, data.length - elapsed); i < data.length; i++) {
      peak = Math.max(peak, Math.abs(data[i]));
    }
    this.sampleCount++;
    this.currentPeak = peak;
    this.busPeak = Math.max(this.busPeak, peak);
    if (!this.voices.size && peak === 0) this.sampling = false;
    return peak;
  }

  getMetrics() {
    return {
      voiceLimit: VOICE_LIMIT,
      activeVoices: this.voices.size,
      maxVoices: this.maxVoices,
      played: this.played,
      stolen: this.stolen,
      sampleRate: this.ctx?.sampleRate ?? 0,
      sampleCount: this.sampleCount,
      currentPeak: this.currentPeak,
      busPeak: this.busPeak,
      muted: this.isMuted(),
    };
  }

  getLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.map((event) => ({ ...event }));
  }
}
