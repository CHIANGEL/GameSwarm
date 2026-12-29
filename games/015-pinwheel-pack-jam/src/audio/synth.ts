// Fundamental (Hz), duration (ms), peak level before the shared soft limiter.
const cues = {
  tap: [360, 76, 0.16],
  pick: [432, 200, 0.26],
  shake: [295, 310, 0.22],
  ready: [884, 315, 0.23],
  drop: [198, 220, 0.3],
  fly: [592, 222, 0.25],
  pack: [154, 415, 0.43],
  unlock: [740, 300, 0.24],
  win: [780, 760, 0.38],
  fail: [140, 430, 0.26],
  undo: [328, 205, 0.18],
  blocked: [185, 120, 0.19],
} as const;

export type Sound = keyof typeof cues;

export interface AudioLogEntry {
  timeMs: number;
  sound: Sound;
  freqHz: number;
  combo: number;
  gain: number;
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
    case 'pick':
      wood(0, f, 1);
      tone(5, 190, f * 2.01, 0.24, f * 1.92, 5);
      break;
    case 'shake':
      noise(0, 270, 1.3, 2300, 41);
      wood(0, f, 0.8);
      wood(35, 472, 0.52);
      wood(92, 356, 0.67);
      wood(164, 527, 0.35);
      break;
    case 'ready':
      tone(0, 112, f / 2, 0.7, 250);
      tone(18, 292, f, 0.88, f * 0.98, 5);
      tone(22, 160, f * 2.03, 0.27);
      break;
    case 'drop':
      wood(0, f, 1);
      tone(0, 210, f * 0.64, 0.73, 238);
      wood(66, 318, 0.28);
      break;
    case 'fly':
      noise(0, 112, 0.63, 3300, 54);
      tone(0, 107, f * 1.32, 0.45, f * 0.43, 45);
      wood(74, f, 1);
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
  private buffers = new Map<Sound, AudioBuffer>();
  private voices = new Set<AudioBufferSourceNode>();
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
        const ctx = new AudioCtx({ latencyHint: 'interactive' });
        const mix = ctx.createGain();
        const limiter = ctx.createWaveShaper();
        // Allow eight simultaneous impacts to fit inside the shaper's [-1, 1]
        // input range. Undo the attenuation in the curve, with zero lookahead.
        mix.gain.value = 0.25;
        const curve = new Float32Array(2049);
        for (let i = 0; i < curve.length; i++) {
          curve[i] = 0.8 * Math.tanh((4 * (i / 1024 - 1)) / 0.8);
        }
        limiter.curve = curve;
        mix.connect(limiter).connect(ctx.destination);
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

  private silence(): void {
    // Suspending the context alone would replay paused tails on focus.
    for (const voice of this.voices) {
      voice.stop();
      voice.disconnect();
    }
    this.voices.clear();
  }

  play(sound: Sound, combo = 0): void {
    combo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 0;
    const [base, , level] = cues[sound];
    const lift = 1 - 0.85 ** combo;
    const rate = 1 + lift * (sound === 'pick' || sound === 'fly' ? 1.5 : sound === 'pack' ? 0.18 : 0);
    const timeMs = Math.round(typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.unlock();
    let gain = 0;
    if (!this.isMuted() && this.ctx && this.mix) {
      const ctx = this.ctx;
      let buffer = this.buffers.get(sound);
      if (!buffer) {
        buffer = synthesize(ctx, sound);
        this.buffers.set(sound, buffer);
      }
      // Prefer retiring an old copy of the same effect during a cascade.
      const active = [...this.voices];
      const copies = active.filter((source) => source.buffer === buffer);
      const retire = copies.length >= 3 ? copies[0] : active.length >= 8 ? active[0] : undefined;
      if (retire) {
        retire.stop();
        this.voices.delete(retire);
      }
      const voice = ctx.createBufferSource();
      const volume = ctx.createGain();
      gain = level / Math.sqrt(1 + this.voices.size * 0.25 + copies.length * 0.65);
      volume.gain.value = gain;
      voice.buffer = buffer;
      voice.playbackRate.value = rate;
      voice.connect(volume).connect(this.mix);
      voice.onended = () => {
        this.voices.delete(voice);
        volume.disconnect();
      };
      this.voices.add(voice);
      voice.start();
    }
    this.log.push({ timeMs, sound, freqHz: Math.round(base * rate), combo, gain, muted: gain === 0 });
    if (this.log.length > 200) this.log.shift();
  }

  getLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.map((event) => ({ ...event }));
  }
}
