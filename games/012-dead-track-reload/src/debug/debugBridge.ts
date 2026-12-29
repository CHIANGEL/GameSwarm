import type { SaveDebug } from '../../../../shared/save-sdk';
import type { Progress } from '../main';
import type { HapticEvent } from '../audio/haptics';
import type { AudioLogEntry } from '../audio/synth';
import type { CoreState, FireResult, InteractiveTarget, LaneIndex, LaneResult } from '../core/types';

export interface TutorialSpotlight {
  active: boolean;
  blocking: boolean;
  stepId: CoreState['tutorial']['stepId'];
  highlightLane: LaneIndex | null;
  dragDirection: CoreState['tutorial']['dragDirection'];
  x: number;
  y: number;
  radius: number;
}

export interface Telemetry {
  frameCount: number;
  p50FrameMs: number;
  p95FrameMs: number;
  avgFps: number;
  firstRewardSec: number | null;
  misTapCount: number;
  swipeCount: number;
  dragSteerCount: number;
  tapLaneCount: number;
  autoFireShots: number;
  tutorialSpotlight: TutorialSpotlight;
  rulesModalOpen: boolean;
  systemPaused: boolean;
  manualPaused: boolean;
  backgrounded: boolean;
  autoMuted: boolean;
  userMuted: boolean;
  hapticsEnabled: boolean;
  storageAvailable: boolean;
}

export interface GameDebugBridge {
  version: '3.0';
  save: SaveDebug<Progress>;
  getState(): Readonly<CoreState>;
  getInteractiveTargets(): InteractiveTarget[];
  loadLevel(level: number): void;
  loadEndless(): void;
  resetLevel(): void;
  setLane(lane: LaneIndex): LaneResult;
  fire(): FireResult;
  setPaused(paused: boolean): void;
  skipTutorial(): void;
  openRulesModal(): void;
  closeRulesModal(): void;
  getAudioLog(): ReadonlyArray<AudioLogEntry>;
  getHapticsLog(): ReadonlyArray<HapticEvent>;
  getTelemetry(): Telemetry;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge;
}

// Sample real RAF intervals. Compute nearest-rank percentiles only when queried.
export class FrameStats {
  private readonly samples = new Float64Array(240);
  private count = 0;

  record(ms: number) {
    if (ms > 0) this.samples[this.count++ % this.samples.length] = ms;
  }

  read() {
    const sorted = this.samples.slice(0, this.count).sort();
    const n = sorted.length;
    const total = sorted.reduce((sum, ms) => sum + ms, 0);
    return {
      frameCount: this.count,
      p50FrameMs: sorted[Math.ceil(n * .5) - 1] ?? 0,
      p95FrameMs: sorted[Math.ceil(n * .95) - 1] ?? 0,
      avgFps: total ? n * 1000 / total : 0,
    };
  }
}
