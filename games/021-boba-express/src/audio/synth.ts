/**
 * Zero-asset Web Audio API procedural sound synthesizer.
 * Automatically unlocks on first user gesture and mutes on tab blur/background.
 */
export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private userMuted = false;
  private autoMuted = false;

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setUserMuted(muted: boolean): void {
    this.userMuted = muted;
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  setAutoMuted(muted: boolean): void {
    this.autoMuted = muted;
    if (this.ctx) {
      if (muted && this.ctx.state === 'running') {
        void this.ctx.suspend();
      } else if (!muted && !this.userMuted && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }
  }

  /** Crisp ascending pop/chime for satisfying combo juice */
  playPop(combo = 1): void {
    if (this.isMuted() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 320 * Math.pow(1.06, Math.min(combo, 16));

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.08);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playWin(): void {
    if (this.isMuted() || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }
}
