import { WEAPON_SPECS } from '../core/constants';
import type { GameEvent, WeaponTier } from '../core/types';

export interface AudioLogEntry {
  timeMs: number;
  sound: string;
  freqHz?: number;
  combo?: number;
  gain?: number;
  muted: boolean;
  voices?: number;
}

export interface AudioPoolStats {
  activeVoices: number;
  peakConcurrentVoices: number;
  maxVoices: number;
}

const MAX_VOICES = 16;
const LOG_CAPACITY = 400;
const MASTER_GAIN = 0.68;
const SHOT_PITCH = [1, 1.018, 0.989, 1.025, 0.981, 1.009, 0.975];
const SHOTS: Record<WeaponTier, { hz: number; gain: number; gapMs: number }> = {
  1: { hz: 340, gain: 0.105, gapMs: 58 },
  2: { hz: 290, gain: 0.105, gapMs: 52 },
  3: { hz: 220, gain: 0.102, gapMs: 34 },
  4: { hz: 520, gain: 0.085, gapMs: 48 },
};
const MARIMBA = [293.66, 329.63, 369.99, 392, 440, 493.88, 523.25, 587.33];
const BOSS_PITCH = 2 ** (-3 / 12);
enum Priority { Shot, Impact, Reward }

// Climb once from the bottom, then repeat steps 3..top. A new streak can
// start on the same note that ended the previous one, so skip that note.
function pitchStep(combo: number, previous: number, top: number): number {
  const step = combo <= top ? combo : 3 + (combo - 3) % (top - 2);
  if (step !== previous) return step;
  return step === top ? 3 : step + 1;
}

function createMixer(ctx: AudioContext) {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 8;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.12;
  // Bound even transients that slip through the compressor's attack.
  const limiter = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(2 * i / (curve.length - 1) - 1);
  limiter.curve = curve;
  limiter.oversample = 'none';
  const masterGain = ctx.createGain();
  masterGain.gain.value = MASTER_GAIN;
  compressor.connect(limiter);
  limiter.connect(masterGain);
  masterGain.connect(ctx.destination);

  // Reuse one short noise buffer for fizz, whooshes, plastic snaps and crunches.
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const voices = Array.from({ length: MAX_VOICES }, () => new Cue(ctx, compressor, noise));
  return { ctx, masterGain, voices };
}

type Mixer = ReturnType<typeof createMixer>;

interface Layer {
  hz?: number;
  to?: number;
  delay?: number;
  attack?: number;
  level?: number;
}

/** One reusable voice. All layers, including delayed notes, share its release bus. */
class Cue {
  private readonly output: GainNode;
  private readonly sources = new Set<AudioScheduledSourceNode>();
  private start = 0;
  private releaseUntil = 0;
  private gain = 0;
  hz = 0;
  endsAt = 0;
  priority = Priority.Shot;

  constructor(
    private readonly ctx: AudioContext,
    compressor: DynamicsCompressorNode,
    private readonly noise: AudioBuffer,
  ) {
    this.output = ctx.createGain();
    this.output.connect(compressor);
  }

  begin(now: number, hz: number, gain: number, priority: Priority, delay: number): void {
    if (this.endsAt > now) {
      // Repeated steals in one quantum share the same 4 ms release deadline.
      if (now >= this.releaseUntil) {
        this.releaseUntil = now + 0.004;
        const volume = this.output.gain;
        volume.setValueAtTime(1, now);
        volume.linearRampToValueAtTime(0, this.releaseUntil);
        volume.setValueAtTime(1, this.releaseUntil + 1 / this.ctx.sampleRate);
      }
      for (const source of this.sources) source.stop(this.releaseUntil);
    }
    this.start = Math.max(now + delay, this.releaseUntil);
    this.endsAt = this.start;
    this.hz = hz;
    this.gain = gain;
    this.priority = priority;
  }

  silence(now: number): void {
    for (const source of this.sources) source.stop(now);
    this.sources.clear();
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setValueAtTime(1, now);
    this.endsAt = this.releaseUntil = 0;
  }

  layer(wave: OscillatorType | 'noise', duration: number, options: Layer = {}): void {
    const { ctx, noise, sources } = this;
    const { hz = this.hz, to, delay = 0, attack = 0.003, level = 1 } = options;
    const start = this.start + delay;
    const end = start + duration;
    const envelope = ctx.createGain();
    let source: AudioScheduledSourceNode;
    let pitch: AudioParam;
    if (wave === 'noise') {
      const puff = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      puff.buffer = noise;
      puff.connect(filter);
      filter.connect(envelope);
      source = puff;
      pitch = filter.frequency;
    } else {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.connect(envelope);
      source = osc;
      pitch = osc.frequency;
    }
    pitch.setValueAtTime(hz, start);
    if (to) pitch.exponentialRampToValueAtTime(to, start + duration * 0.65);

    const peak = this.gain * level;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(peak, start + attack);
    envelope.gain.exponentialRampToValueAtTime(peak * 0.01, end - 0.002);
    envelope.gain.linearRampToValueAtTime(0, end);
    envelope.connect(this.output);
    this.endsAt = Math.max(this.endsAt, end);
    sources.add(source);
    source.onended = () => sources.delete(source);
    source.start(start);
    source.stop(end);
  }

  chime(hz: number, delay: number, duration: number): void {
    this.layer('sine', duration, { hz, delay });
    this.layer('sine', duration * 0.6, { hz: hz * 2.01, delay, level: 0.23 });
  }

  horn(hz: number, delay: number, duration: number): void {
    this.layer('triangle', duration, { hz, delay, attack: 0.011 });
    this.layer('sine', duration * 0.8, { hz: hz * 1.98, to: hz * 2, delay, level: 0.34 });
  }
}

export class ProceduralAudio {
  private mixer?: Mixer;
  private gestureReceived = false;
  private userMuted = false;
  private autoMuted = false;
  private muteEpoch = 0;
  private readonly log: AudioLogEntry[] = [];
  private logCursor = 0;
  private peakConcurrentVoices = 0;
  private shotIndex = 0;
  private lastShotMs = -Infinity;
  private lastDroneMs = -Infinity;
  private gateTickStreak = 0;
  private lastGateTickAtMs = -Infinity;
  private barrelStreak = 0;
  private lastBarrelMs = -Infinity;
  private voxelBreakStreak = 0;
  private lastVoxelBreakAtMs = -Infinity;
  // Keep the last audible notes across combo resets, including isolated hits.
  private lastGateStep = 0;
  private lastWallStep = 0;
  private lastBossStep = 0;
  private lastBreakHz = 0;

  resetStreaks(): void {
    this.peakConcurrentVoices = 0;
    this.gateTickStreak = this.voxelBreakStreak = this.barrelStreak = 0;
    this.lastGateTickAtMs = this.lastVoxelBreakAtMs = this.lastBarrelMs = -Infinity;
    this.lastShotMs = this.lastDroneMs = -Infinity;
  }

  getPoolStats(): AudioPoolStats {
    const now = this.mixer?.ctx.currentTime ?? 0;
    const activeVoices = this.mixer?.voices.filter(v => v.endsAt > now).length ?? 0;
    return { activeVoices, peakConcurrentVoices: this.peakConcurrentVoices, maxVoices: MAX_VOICES };
  }

  unlock(): void {
    this.gestureReceived = true;
    if (this.isMuted() || typeof window === 'undefined') return;
    try {
      if (!this.mixer || this.mixer.ctx.state === 'closed') {
        const AudioCtx = window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.mixer = createMixer(new AudioCtx());
      }
      const { ctx } = this.mixer;
      if (ctx.state !== 'running') {
        const epoch = ++this.muteEpoch;
        setTimeout(() => {
          if (this.muteEpoch !== epoch || this.isMuted() || !this.mixer || this.mixer.ctx !== ctx) return;
          if (ctx.state !== 'running') {
            void ctx.resume().then(() => {
              if (this.isMuted() && ctx.state === 'running') void ctx.suspend().catch(() => {});
            }).catch(() => {});
          }
        }, 0);
      }
    } catch {
      // A restricted iframe can deny audio. Allow another attempt on the next gesture.
    }
  }

  setUserMuted(muted: boolean): void {
    if (this.userMuted === muted) return;
    this.userMuted = muted;
    if (!this.autoMuted) this.syncMute();
  }

  isUserMuted(): boolean {
    return this.userMuted;
  }

  isMuted(): boolean {
    return this.userMuted || this.autoMuted;
  }

  setAutoMuted(muted: boolean): void {
    if (this.autoMuted === muted) return;
    this.autoMuted = muted;
    if (!this.userMuted) this.syncMute();
  }

  private syncMute(): void {
    if (!this.mixer || this.mixer.ctx.state === 'closed') {
      // The first pointerdown may precede the click that turns sound back on.
      if (this.gestureReceived && !this.isMuted()) this.unlock();
      return;
    }
    const { ctx, masterGain, voices } = this.mixer;
    const now = ctx.currentTime;
    const muted = this.isMuted();
    const gain = masterGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(muted ? 0 : MASTER_GAIN, now + 0.005);
    const epoch = ++this.muteEpoch;
    if (muted) {
      // Suspension freezes the audio clock. Cancel future notes before they can replay on focus.
      for (const voice of voices) voice.silence(now);
      void ctx.suspend().then(() => {
        if (!this.isMuted()) return;
        // The clock can stop before the fade finishes. Pin the suspended output to zero.
        gain.cancelScheduledValues(ctx.currentTime);
        gain.value = 0;
      }).catch(() => {});
    } else {
      // Defer resume to the next macrotask so synchronous and microtask-queued
      // mute/background transitions in the same frame never start the muted clock.
      setTimeout(() => {
        if (this.muteEpoch !== epoch || this.isMuted() || !this.mixer || this.mixer.ctx !== ctx) return;
        void ctx.resume().then(() => {
          if (this.isMuted() && ctx.state === 'running') void ctx.suspend().catch(() => {});
        }).catch(() => {});
      }, 0);
    }
  }

  getAudioLog(): ReadonlyArray<AudioLogEntry> {
    return this.log.slice(this.logCursor).concat(this.log.slice(0, this.logCursor));
  }

  private cue(
    sound: string, freqHz: number, gain: number, priority = Priority.Impact, combo?: number, delay = 0,
  ): Cue | undefined {
    if (this.isMuted() || !this.mixer || this.mixer.ctx.state === 'closed') return;
    const { ctx, voices } = this.mixer;
    const now = ctx.currentTime;
    // Ordered oldest first. Use an idle slot, otherwise the first lowest-priority voice.
    let index = 0;
    let active = 0;
    for (let i = 0; i < voices.length; i++) {
      if (voices[i].endsAt <= now) index = i;
      else {
        active++;
        if (voices[index].endsAt > now && voices[i].priority < voices[index].priority) index = i;
      }
    }
    const voice = voices[index];
    voices.splice(index, 1);
    voices.push(voice);
    voice.begin(now, freqHz, gain, priority, delay);
    const count = Math.min(active + 1, MAX_VOICES);
    this.peakConcurrentVoices = Math.max(this.peakConcurrentVoices, count);
    this.log[this.logCursor] = {
      timeMs: Math.round(performance.now()), sound, freqHz, combo, gain, muted: false, voices: count,
    };
    this.logCursor = (this.logCursor + 1) % LOG_CAPACITY;
    return voice;
  }

  playWeaponShot(tier: WeaponTier, fromDrone = false): void {
    const now = performance.now();
    const shot = SHOTS[tier];
    if (fromDrone ? now - this.lastDroneMs < 78 : now - this.lastShotMs < shot.gapMs) return;
    const pitch = SHOT_PITCH[this.shotIndex];
    const gain = shot.gain * (fromDrone ? 0.5 : 1);
    const cue = this.cue(WEAPON_SPECS[tier].id, shot.hz * pitch, gain, Priority.Shot, undefined, fromDrone ? 0.012 : 0);
    if (!cue) return;
    if (fromDrone) this.lastDroneMs = now;
    else this.lastShotMs = now;
    this.shotIndex = (this.shotIndex + 1) % SHOT_PITCH.length;
    const brightness = 0.8 + 2.5 * (pitch - 1);

    switch (tier) {
      case 1:
        cue.layer('sine', 0.055, { to: 560 * pitch });
        cue.layer('triangle', 0.035, { hz: cue.hz * 2, to: 1120 * pitch, level: 0.22 * brightness });
        break;
      case 2:
        cue.layer('triangle', 0.065, { to: 480 * pitch });
        cue.layer('triangle', 0.05, { delay: 0.009, hz: cue.hz * 1.03, to: 495 * pitch, level: 0.52 });
        cue.layer('triangle', 0.045, { delay: 0.018, hz: cue.hz * 0.97, to: 465 * pitch, level: 0.42 });
        cue.layer('noise', 0.058, { hz: 2100, to: 3700, level: 0.44 * brightness });
        break;
      case 3:
        cue.layer('triangle', 0.04, { to: 380 * pitch, attack: 0.0015 });
        cue.layer('sine', 0.012, { hz: 1540 * pitch, to: 820, attack: 0.001, level: 0.21 * brightness });
        break;
      case 4:
        cue.layer('sine', 0.11, { to: 590 * pitch, attack: 0.009 });
        cue.layer('triangle', 0.105, {
          hz: 780 * pitch, to: 889 * pitch, attack: 0.012, level: 0.5 * brightness,
        });
        break;
    }
  }

  playGateTick(combo: number, isPositive: boolean, delay = 0): void {
    const now = performance.now();
    const gap = now - this.lastGateTickAtMs;
    if (gap < 26) return;
    const streak = gap > 950 ? 1 : this.gateTickStreak + 1;
    const effectiveCombo = Math.max(combo, streak);
    const step = pitchStep(effectiveCombo, this.lastGateStep, isPositive ? 13 : 11);
    const hz = (isPositive ? 380 : 250) * 2 ** ((step - 1) / 12);
    const cue = this.cue('gate_tick', hz, 0.13, Priority.Impact, effectiveCombo, delay);
    if (!cue) return;
    this.gateTickStreak = effectiveCombo;
    this.lastGateStep = step;
    this.lastGateTickAtMs = now;
    if (isPositive) {
      cue.chime(hz, 0, 0.135);
      cue.layer('sine', 0.072, { hz: hz * 3, delay: 0.008, level: 0.1 });
    } else {
      cue.layer('triangle', 0.075, { to: hz * 1.38, attack: 0.0015 });
      cue.layer('sine', 0.04, { hz: hz * 3, to: hz * 4.14, level: 0.18 });
    }
  }

  playGateFlip(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const cue = this.cue('gate_flip', notes[0], 0.16, Priority.Reward);
    if (!cue) return;
    notes.forEach((hz, i) => cue.chime(hz, i * 0.044, 0.19));
    cue.layer('sine', 0.28, { hz: 2093, to: 2110, delay: 0.14, level: 0.24 });
  }

  playGatePass(isPositive: boolean): void {
    if (!isPositive) {
      const cue = this.cue('gate_pass_negative', 210, 0.19);
      cue?.layer('sine', 0.23, { to: 115, attack: 0.012 });
      cue?.layer('triangle', 0.15, { hz: 420, to: 230, level: 0.26 });
      return;
    }
    const cue = this.cue('gate_pass_positive', 392, 0.13);
    if (!cue) return;
    cue.layer('noise', 0.18, { hz: 380, to: 3800, attack: 0.05, level: 0.8 });
    [392, 493.88, 587.33].forEach((hz, i) => {
      cue.layer('sine', 0.25, { hz, to: hz * 1.12, delay: i * 0.012, attack: 0.015 });
    });
  }

  playBarrelHit(delay = 0): void {
    const now = performance.now();
    const gap = now - this.lastBarrelMs;
    if (gap < 36) return;
    const step = gap > 650 ? 1 : pitchStep(this.barrelStreak + 1, this.barrelStreak, 12);
    const hz = 190 * 2 ** ((step - 1) / 12);
    const cue = this.cue('barrel_hit', hz, 0.16, Priority.Impact, step, delay);
    if (!cue) return;
    this.barrelStreak = step;
    this.lastBarrelMs = now;
    cue.layer('triangle', 0.105, { to: hz * 0.56, attack: 0.002 });
    cue.layer('sine', 0.115, { hz: hz * 4.41, to: hz * 4.2, attack: 0.001, level: 0.34 });
    cue.layer('sine', 0.042, { hz: hz * 7.2, attack: 0.001, level: 0.15 });
  }

  playWeaponEvolve(tier: WeaponTier): void {
    const root = 329.63 * 2 ** ((tier - 1) / 6);
    const cue = this.cue('weapon_evolve', root, 0.17, Priority.Reward);
    if (!cue) return;
    [1, 1.25, 1.5, 2].forEach((ratio, i) => cue.horn(root * ratio, i * 0.066, i === 3 ? 0.31 : 0.14));
    cue.chime(root * 3, 0.216, 0.24);
  }

  playVoxelBreak(_combo: number, isBoss: boolean, delay = 0): void {
    const now = performance.now();
    const gap = now - this.lastVoxelBreakAtMs;
    if (gap < 32) return;
    // Advance once per audible pop, even if a volley destroyed a whole column.
    const previous = gap > 750 ? 0 : this.voxelBreakStreak;
    const last = isBoss ? this.lastBossStep : this.lastWallStep;
    const scale = isBoss ? BOSS_PITCH : 1;
    let streak = pitchStep(previous + 1, last, MARIMBA.length);
    // A transposed boss note can coincide with the preceding wall note.
    if (Math.round(MARIMBA[streak - 1] * scale) === this.lastBreakHz) {
      streak = pitchStep(streak + 1, last, MARIMBA.length);
    }
    const hz = MARIMBA[streak - 1] * scale;
    const cue = this.cue(isBoss ? 'boss_voxel_break' : 'voxel_break', hz, isBoss ? 0.14 : 0.12,
      Priority.Impact, streak, delay);
    if (!cue) return;
    this.voxelBreakStreak = streak;
    this.lastBreakHz = Math.round(hz);
    if (isBoss) this.lastBossStep = streak;
    else this.lastWallStep = streak;
    this.lastVoxelBreakAtMs = now;
    if (isBoss) cue.layer('sine', 0.085, { hz: 155, to: 68, level: 0.58 });
    cue.layer('noise', 0.03, { hz: isBoss ? 2750 : 2050, to: 1100, attack: 0.001, level: 0.95 });
    cue.layer('sine', 0.13, { delay: 0.004, attack: 0.002 });
    cue.layer('sine', 0.055, { hz: hz * 2, delay: 0.008, level: 0.27 });
  }

  playWallImpact(): void {
    const cue = this.cue('wall_impact', 130, 0.22);
    cue?.layer('sine', 0.21, { to: 70 });
    cue?.layer('noise', 0.085, { hz: 1600, to: 360, level: 0.95 });
  }

  playBossPhase(): void {
    const cue = this.cue('boss_phase', 392, 0.17, Priority.Reward);
    if (!cue) return;
    [392, 493.88, 587.33].forEach((hz, i) => cue.horn(hz, i * 0.105, 0.24));
  }

  playWin(): void {
    const cue = this.cue('win', 523.25, 0.17, Priority.Reward);
    if (!cue) return;
    [523.25, 783.99, 659.25, 880, 1046.5].forEach((hz, i) => {
      cue.horn(hz, i * 0.09, i === 4 ? 0.45 : 0.19);
    });
    [1318.51, 1567.98, 2093].forEach((hz, i) => cue.chime(hz, 0.43 + i * 0.055, 0.27));
  }

  playFail(): void {
    const cue = this.cue('fail', 392, 0.135, Priority.Reward);
    if (!cue) return;
    [392, 329.63, 261.63].forEach((hz, i) => {
      cue.layer('sine', 0.28, { hz, to: hz * 0.98, delay: i * 0.105, attack: 0.015 });
    });
  }

  playUiTap(): void {
    this.cue('ui_tap', 640, 0.1)?.layer('sine', 0.03);
  }

  playPop(combo = 1): void {
    this.playGateTick(combo, true);
  }

  handleEvents(events: GameEvent[], combo: number): void {
    if (!events.length) return;
    // Each run and Endless wave starts with a captain volley at the origin,
    // including when the player restarts with sound off.
    const first = events[0];
    if (first.type === 'shot_fired' && !first.fromDrone && first.z === 0) this.resetStreaks();
    if (this.isMuted() || !this.mixer) return;
    // Stagger up to three distinct impacts. A volley can hit dozens of cubes.
    let impacts = 0;
    let ticked = false;
    let hitBarrel = false;
    let brokeVoxel = false;
    let droneFired = false;
    let won = false;
    for (const event of events) {
      switch (event.type) {
        case 'shot_fired':
          if (event.fromDrone && droneFired) break;
          this.playWeaponShot(event.tier, event.fromDrone);
          if (event.fromDrone) droneFired = true;
          break;
        case 'gate_tick':
          // Count the whole volley as one audible tick. The run-wide combo
          // includes every wall cube and would skip notes on later gates.
          if (!ticked) this.playGateTick(1, event.isPositive, impacts++ * 0.008);
          ticked = true;
          break;
        case 'gate_flipped': this.playGateFlip(); break;
        case 'gate_passed': this.playGatePass(event.isPositive); break;
        case 'barrel_hit':
        case 'barrel_destroyed':
          if (!hitBarrel) this.playBarrelHit(impacts++ * 0.008);
          hitBarrel = true;
          break;
        case 'weapon_evolved': this.playWeaponEvolve(event.tier); break;
        case 'voxel_hit': break; // Reserve the clack for actual breaks.
        case 'voxel_destroyed':
          if (!brokeVoxel) this.playVoxelBreak(combo, event.isBoss, impacts++ * 0.008);
          brokeVoxel = true;
          break;
        case 'wall_impact': this.playWallImpact(); break;
        case 'boss_phase_started': this.playBossPhase(); break;
        case 'boss_defeated':
        case 'endless_wave_cleared':
          if (!won) this.playWin();
          won = true;
          break;
        case 'player_lost': this.playFail(); break;
      }
    }
  }
}
