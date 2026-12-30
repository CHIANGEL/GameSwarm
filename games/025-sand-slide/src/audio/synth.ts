import type { AudioLogEntry } from '../debug/debugBridge';

type Voice = { node: AudioScheduledSourceNode; gain: GainNode };
export class ProceduralAudio {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private noise?: AudioBuffer;
  private voices = new Set<Voice>();
  private log: AudioLogEntry[] = [];
  private muted = false;
  private lastSlide = -500;
  private analyser?: AnalyserNode;
  private samples = new Float32Array(1024);
  peaks: number[] = [];
  unlock() {
    if (this.muted || !window.AudioContext) return;
    if (!this.ctx) {
      try {
        const c = (this.ctx = new AudioContext());
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 8;
        limiter.ratio.value = 14;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.085;
        this.bus = c.createGain();
        this.bus.gain.value = 0.76;
        this.analyser = c.createAnalyser();
        this.analyser.fftSize = 1024;
        this.bus.connect(limiter).connect(this.analyser).connect(c.destination);
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }
  setMuted(muted: boolean) {
    if (muted === this.muted) return;
    this.muted = muted;
    if (this.bus && this.ctx) {
      this.bus.gain.value = muted ? 0 : 0.76;
      if (muted) {
        for (const v of this.voices) v.node.stop();
        this.voices.clear();
        void this.ctx.suspend().catch(() => {});
      } else this.unlock();
    }
  }
  status() {
    return { muted: this.muted, context: this.ctx?.state ?? 'locked', voices: this.voices.size };
  }
  getLog() {
    return this.log.slice();
  }
  sample() {
    const second = Math.floor(performance.now() / 1000);
    if (!this.analyser || this.muted || second > 240) return;
    this.analyser.getFloatTimeDomainData(this.samples);
    let peak = this.peaks[second] ?? 0;
    for (const x of this.samples) peak = Math.max(peak, Math.abs(x));
    this.peaks[second] = Math.round(peak * 10000) / 10000;
  }
  private voice(
    sound: string,
    freqHz: number,
    gain: number,
    duration: number,
    combo = 0,
    delay = 0,
    end?: number,
    noise = false,
  ) {
    const c = this.ctx;
    if (!c || this.muted || !this.bus || !this.noise) return;
    const time = c.currentTime + delay;
    if (this.voices.size >= 16) {
      const old = this.voices.values().next().value!;
      old.gain.gain.cancelScheduledValues(c.currentTime);
      old.gain.gain.setTargetAtTime(0, c.currentTime, 0.002);
      old.node.stop(c.currentTime + 0.008);
      this.voices.delete(old);
    }
    const env = c.createGain();
    const node = noise ? c.createBufferSource() : c.createOscillator();
    if (node instanceof AudioBufferSourceNode) {
      node.buffer = this.noise;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.83;
      filter.frequency.setValueAtTime(freqHz, time);
      filter.frequency.exponentialRampToValueAtTime(end ?? freqHz, time + duration);
      node.connect(filter).connect(env);
    } else {
      node.type = 'sine';
      node.frequency.setValueAtTime(freqHz, time);
      node.frequency.exponentialRampToValueAtTime(end ?? freqHz, time + duration);
      node.connect(env);
    }
    env.connect(this.bus);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + (noise ? 0.015 : 0.004));
    if (noise) env.gain.linearRampToValueAtTime(gain * 0.75, time + duration * 0.67);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    const v = { node, gain: env };
    this.voices.add(v);
    node.onended = () => {
      this.voices.delete(v);
      node.disconnect();
      env.disconnect();
    };
    if (node instanceof AudioBufferSourceNode) node.start(time, Math.random() * 0.43);
    else node.start(time);
    node.stop(time + duration + 0.01);
    this.log.push({
      timeMs: Math.round(performance.now() + delay * 1000),
      sound,
      freqHz: Math.round(freqHz),
      combo,
      gain,
      muted: this.muted,
    });
    if (this.log.length > 720) this.log.shift();
  }
  tap() {
    this.voice('wood', 430, 0.125, 0.099, 0, 0, 235);
    this.voice('touch', 1460, 0.07, 0.055, 0, 0, 700, true);
  }
  slide() {
    const now = performance.now();
    if (now - this.lastSlide < 75) return;
    this.lastSlide = now;
    this.voice('glide', 620 + Math.random() * 90, 0.069, 0.105, 0, 0, 1210, true);
  }
  blocked() {
    this.voice('soft stop', 179, 0.12, 0.14, 0, 0, 92);
  }
  pour(n: number, speed: number) {
    const f = 330 * 2 ** (Math.min(n - 1, 17) / 12),
      d = (n >= 3 ? 0.305 : 0.35) / speed;
    this.voice('sand', 4900, 0.245, d * 1.15, n, 0, 860, true);
    this.voice('rush', 810, 0.14, d, n, 0.023, 3300, true);
    this.voice('drop', f, 0.162, 0.32, n, 0, f * 1.035);
    this.voice('shine', f * 1.5, 0.074, 0.33, n, d * 0.32);
    this.voice('glint', f * 2, 0.048, 0.25, n, d * 0.62);
    for (let j = 0; j < 6; j++)
      this.voice('grain', 2600 + Math.random() * 3100, 0.08, 0.042, n, (d * (j + 0.4)) / 7, 1590, true);
  }
  win() {
    [523, 659, 784, 1047].forEach((freq, i) => this.voice('clear', freq, 0.134, 0.56, 0, 0.06 * i));
  }
}
