import type { AudioLogEntry } from '../debug/debugBridge';

type Source = OscillatorNode | AudioBufferSourceNode;
export class ProceduralAudio {
  private ctx?: AudioContext;
  private mix?: GainNode;
  private air?: AudioBuffer;
  private pool: { source: Source; end: number }[] = [];
  private log: AudioLogEntry[] = [];
  muted = false;
  unlock() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext());
        this.mix = c.createGain();
        this.mix.gain.value = 0.68;
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.knee.value = 7;
        limiter.ratio.value = 15;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.13;
        this.mix.connect(limiter).connect(c.destination);
        this.air = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const air = this.air.getChannelData(0);
        for (let i = 0; i < air.length; i++) air[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch {
      this.muted = true;
    }
  }
  mute(value: boolean) {
    this.muted = value;
    const c = this.ctx;
    if (!c || !this.mix) return;
    this.mix.gain.value = value ? 0 : 0.68;
    if (value) {
      this.pool.forEach((v) => v.source.stop());
      this.pool = [];
      void c.suspend().catch(() => {});
    } else void c.resume().catch(() => {});
  }
  getLog() {
    return [...this.log];
  }
  private voice(
    sound: string,
    combo: number,
    hz: number,
    to: number,
    gain: number,
    duration: number,
    delay = 0,
    wave: OscillatorType | 'air' = 'sine',
  ) {
    const c = this.ctx;
    if (!c || this.muted || !this.mix) return;
    const now = c.currentTime,
      t = now + delay;
    this.pool = this.pool.filter((v) => v.end > now);
    if (this.pool.length >= 16) this.pool.shift()!.source.stop();
    const amp = c.createGain();
    let source: Source;
    if (wave === 'air') {
      const node = c.createBufferSource(),
        filter = c.createBiquadFilter();
      node.buffer = this.air!;
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(hz, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + duration);
      node.connect(filter).connect(amp);
      source = node;
    } else {
      const node = c.createOscillator();
      node.type = wave;
      node.frequency.setValueAtTime(hz, t);
      node.frequency.exponentialRampToValueAtTime(to, t + duration * 0.79);
      node.connect(amp);
      source = node;
    }
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + (wave === 'air' ? duration * 0.32 : 0.007));
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    amp.connect(this.mix);
    source.start(t);
    source.stop(t + duration);
    this.pool.push({ source, end: t + duration });
    this.log.push({
      timeMs: Math.round(performance.now() + delay * 1000),
      sound,
      combo,
      freqHz: Math.round(hz),
      gain,
      muted: false,
    });
    if (this.log.length > 1200) this.log.shift();
  }
  play(
    sound: 'taxi' | 'seat' | 'run' | 'dock' | 'launch' | 'vip' | 'win' | 'blocked' | 'click',
    combo = 0,
  ) {
    const tone = (f: number, end: number, g: number, d: number, delay = 0, w?: OscillatorType | 'air') =>
      this.voice(sound, combo, f, end, g, d, delay, w);
    switch (sound) {
      case 'taxi':
        tone(220, 660, 0.16, 0.16);
        tone(290, 1900, 0.24, 0.32, 0, 'air');
        break;
      case 'dock':
        tone(720, 718, 0.1, 0.25);
        tone(548, 545, 0.08, 0.26, 0.08);
        break;
      case 'seat': {
        const f = 340 * 1.087 ** Math.min(combo, 13);
        tone(f, f * 1.56, 0.14, 0.155);
        tone(f * 2, f * 2.2, 0.043, 0.13, 0.012, 'triangle');
        break;
      }
      case 'run':
        tone(155, 83, 0.085, 0.079, 0, 'triangle');
        tone(198, 90, 0.063, 0.08, 0.068);
        break;
      case 'vip':
        tone(988, 1274, 0.107, 0.24);
        tone(1320, 1450, 0.09, 0.3, 0.065);
        break;
      case 'launch': {
        const f = 375 * 1.037 ** Math.min(14, combo);
        tone(285, 3200, 0.37, 0.69, 0, 'air');
        tone(130, 560, 0.091, 0.48, 0.01, 'triangle');
        tone(f, f * 1.5, 0.14, 0.32);
        tone(f * 2, f * 2, 0.12, 0.39, 0.112);
        break;
      }
      case 'win':
        [523, 659, 784, 1046, 1568].forEach((f, i) => tone(f, f, 0.14, 0.48, i * 0.084));
        break;
      case 'blocked':
        tone(193, 120, 0.1, 0.12);
        break;
      case 'click':
        tone(580, 873, 0.1, 0.12);
    }
  }
}
