import type { SaveDebug } from '../../../../shared/save-sdk';
import type { Progress } from '../progress';
import type { HapticEvent } from '../audio/haptics';
import type { AudioLogEvent } from '../audio/synth';
import type { OnboardingSpotlight } from '../tutorial';
import type { CoreActionResult, CoreState, DragTrackingTelemetry, InteractiveTarget, Point2D } from '../core/types';

export interface GameTelemetry {
  coreActionButtons: 0;
  oneFingerCompleteLoop: true;
  onboardingSpotlight: OnboardingSpotlight;
  impactJuice: {
    activeParticles: number;
    activeShockwaves: number;
    shakeIntensity: number;
    hudPop: number;
    recentBridgeBounces: number;
    bridgeImpacts: { edgeId: string; popScale: number; flashAlpha: number }[];
    totalImpactBursts: number;
    audioActiveVoices: number;
    audioPeakPolyphony: number;
    audioCompressorEnabled: boolean;
  };
  rulesOpen: boolean;
  levelsOpen: boolean;
  tutorialActive: boolean;
  tutorialStep: number;
  frameCount: number;
  p50FrameMs: number;
  p95FrameMs: number;
  avgFrameMs: number;
  undoCount: number;
  dragBackUndoCount: number;
  misclickCount: number;
  firstRewardSec: number | null;
  hapticsEnabled: boolean;
  audioMuted: boolean;
  userMuted: boolean;
  autoMuted: boolean;
}

export interface OptimalRoute {
  edgeIds: string[];
  score: number;
  edgeMidpoints: Array<Point2D & { edgeId: string }>;
  nodePositions: Record<string, Point2D>;
}

export interface GameDebugBridge {
  version: '1.0';
  save: SaveDebug<Progress> & {
    getState(): Readonly<Progress>;
    isDirty(): boolean;
    getLastSavedAt(): number | null;
  };
  getState(): Readonly<CoreState>;
  getInteractiveTargets(): InteractiveTarget[];
  loadLevel(level: number): void;
  resetLevel(): void;
  applyAction(actionId: string): CoreActionResult;
  getOptimalRoute(): OptimalRoute;
  getHapticsLog(): ReadonlyArray<HapticEvent>;
  getAudioLog(): ReadonlyArray<AudioLogEvent>;
  getTelemetry(): GameTelemetry;
  getDragTrackingTelemetry(): DragTrackingTelemetry & { minCommitT: number | null };
  setHapticsEnabled(enabled: boolean): void;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge;
}
