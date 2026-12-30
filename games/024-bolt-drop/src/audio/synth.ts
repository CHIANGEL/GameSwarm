import type { AudioLogEntry } from '../debug/debugBridge';
type Sound = 'turn' | 'pop' | 'land' | 'seal' | 'impact' | 'win' | 'blocked';
type Voice = { osc: OscillatorNode; env: GainNode; end: number };
export class ProceduralAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private meter?: AnalyserNode;
  private buffer = new Float32Array(2048);
  measure() {
    if (!this.meter || this.isMuted()) return;
    const sec = Math.floor(performance.now() / 1000);
    if (sec >= 120) return;
    this.meter.getFloatTimeDomainData(this.buffer);
    let peak = this.peaks[sec] ?? 0;
    for (const sample of this.buffer) peak = Math.max(peak, Math.abs(sample));
    this.peaks[sec] = Math.round(peak * 10000) / 10000;
  }
  private voices: Voice[] = [];
  private log: AudioLogEntry[] = [];
  private muted = false;
  private background = false;
  readonly peaks: number[] = [];
  readonly counts: number[] = [];
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      try {
        const ctx: AudioContext = (this.ctx = new AC());
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.ratio.value = 14;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;
        this.master = ctx.createGain();
        this.master.gain.value = this.isMuted() ? 0 : 0.71;
        this.meter = ctx.createAnalyser();
        limiter.connect(this.master);
        this.master.connect(this.meter);
        this.meter.connect(ctx.destination);
        for (let i = 0; i < 16; i++) {
          const osc = ctx.createOscillator(),
            env = ctx.createGain();
          env.gain.value = 0;
          osc.connect(env);
          env.connect(limiter);
          osc.start();
          this.voices.push({ osc, env, end: 0 });
        }
      } catch {
        return;
      }
    }
    if (!this.isMuted() && this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {});
  }
  setUserMuted(v: boolean) {
    this.muted = v;
    this.update();
  }
  setAutoMuted(v: boolean) {
    this.background = v;
    this.update();
  }
  isMuted() {
    return this.background || this.muted;
  }
  private update() {
    if (!this.ctx || !this.master) return;
    this.master.gain.value = this.isMuted() ? 0 : 0.71;
    if (this.isMuted()) {
      for (const v of this.voices) {
        v.env.gain.cancelScheduledValues(0);
        v.env.gain.value = 0;
        v.end = 0;
      }
      void this.ctx.suspend().catch(() => {});
    } else void this.ctx.resume().catch(() => {});
  }
  getLog() {
    return this.log.slice(-400);
  }
  play(sound: Sound, combo = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.voices.length || this.isMuted()) return;
    const now = ctx.currentTime;
    const k = 2 ** (Math.min(16, combo - 1) * 0.045);
    const tone = (
      hz: number,
      to: number,
      amp: number,
      dur: number,
      delay = 0,
      type: OscillatorType = 'sine',
    ) => {
      const v = this.voices.reduce((a, b) => (a.end <= b.end ? a : b)),
        t = now + delay;
      const gain = v.env.gain,
        f = v.osc.frequency;
      gain.cancelScheduledValues(now);
      f.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, 0.001);
      v.osc.type = type;
      f.setValueAtTime(hz, t + 0.002);
      f.exponentialRampToValueAtTime(to, t + dur * 0.76);
      gain.setValueAtTime(0.0001, t + 0.002);
      gain.linearRampToValueAtTime(amp, t + 0.007);
      gain.exponentialRampToValueAtTime(0.0001, t + dur);
      gain.setValueAtTime(0, t + dur + 0.002);
      v.end = t + dur + 0.003;
      const timeMs = Math.round(performance.now() + delay * 1000);
      const sec = Math.floor(timeMs / 1000);
      if (sec < 120) {
        this.counts[sec] = (this.counts[sec] ?? 0) + 1;
      }
      this.log.push({ timeMs, sound, freqHz: Math.round(hz), combo, gain: amp, muted: false });
      if (this.log.length > 512) this.log.shift();
    };
    if (sound === 'turn') {
      tone(275 * k, 880 * k, 0.095, 0.134, 0, 'triangle');
      if (combo > 0 && combo % 10 === 0) tone(910 + 6 * combo, 1270, 0.079, 0.24, 0.087);
      for (let i = 0; i < 3; i++) tone((1140 + 180 * i) * k, 510 * k, 0.042, 0.046, 0.029 * i, 'triangle');
    }
    if (sound === 'pop') {
      tone(380 * k, 730 * k, 0.19, 0.162, 0.084);
      tone(760 * k, 1330 * k, 0.058, 0.12, 0.085);
    }
    if (sound === 'land' || sound === 'seal') {
      tone(392 * k, 148 * k, 0.22, 0.13, 0, 'triangle');
      tone(813 * k, 784 * k, 0.094, 0.17);
      if (sound === 'seal') {
        tone(1470, 1420, 0.125, 0.36, 0.042);
        tone(236, 93, 0.24, 0.18, 0.064, 'triangle');
      }
    }
    if (sound === 'impact') {
      tone(172, 56, 0.21, 0.27, 0, 'triangle');
      for (const [i, hz] of [1020, 1554, 2231, 2780, 1283].entries())
        tone(hz * k * 0.81, hz * k * 0.807, 0.126 / (1 + i * 0.55), 0.66 - i * 0.056, i * 0.023);
    }
    if (sound === 'blocked') tone(192, 91, 0.12, 0.12, 0, 'triangle');
    if (sound === 'win')
      for (let i = 0; i < 5; i++)
        tone([604, 904, 1208, 1510, 1812][i], [604, 904, 1208, 1510, 1812][i], 0.13, 0.66, i * 0.052);
  }
}
