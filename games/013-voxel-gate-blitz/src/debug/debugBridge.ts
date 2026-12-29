import type { SaveDebug } from '../../../../shared/save-sdk';
import type { HapticEvent } from '../audio/haptics';
import type { AudioLogEntry, AudioPoolStats } from '../audio/synth';
import type { CoreState, InteractiveTarget } from '../core/types';
import type { Progress } from '../main';
import type { OnboardingTelemetry } from '../ui/onboarding';

export interface GameDebugBridge {
  version: '1.0';
  save: SaveDebug<Progress>;
  getState(): Readonly<CoreState>;
  getInteractiveTargets(): InteractiveTarget[];
  loadLevel(level: number): void;
  resetLevel(): void;
  startCampaign(level?: number): void;
  startEndless(): void;
  setPlayerX(x: number): void;
  setTargetX(x: number): void;
  openRulesModal(): void;
  closeRulesModal(): void;
  skipTutorial(): void;
  replayTutorial(): void;
  getAudioLog(): ReadonlyArray<AudioLogEntry>;
  getHapticsLog(): ReadonlyArray<HapticEvent>;
  getTelemetry(): {
    p50FrameMs: number;
    p95FrameMs: number;
    fpsEstimate: number;
    frameCount: number;
    firstRewardSec: number | null;
    dragStarts: number;
    dragMoves: number;
    dragCancels: number;
    edgeClamps: number;
    directionReversals: number;
    telemetryResetBoundary: 'level_start_or_reset';
    pixelRatio?: number;
    isSoftwareWebGL?: boolean;
    autoMuted: boolean;
    userMuted: boolean;
    hapticsEnabled: boolean;
    combatActionButtons: 0;
    autoFireEnabled: true;
    onboarding: OnboardingTelemetry;
    juice: {
      activeDebris: number;
      peakDebris: number;
      debrisCapacity: number;
      activeShots: number;
      shotCapacity: number;
      hitFlashes: number;
      shakeMagnitude: number;
    };
    audioPool: AudioPoolStats;
  };
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

export function buttonTargets(root: HTMLElement): InteractiveTarget[] {
  const targets: InteractiveTarget[] = [];
  for (const el of root.querySelectorAll<HTMLButtonElement>('button[data-ui-id]')) {
    const { left, top, width, height } = el.getBoundingClientRect();
    if (el.disabled || !width || !height) continue;
    const x = left + width / 2;
    const y = top + height / 2;
    if (!el.contains(document.elementFromPoint(x, y))) continue;
    const id = el.dataset.uiId!;
    const target = { id, label: el.getAttribute('aria-label') || el.textContent?.trim() || id, x, y, radius: Math.min(width, height) / 2 };
    if (el.classList.contains('primary')) targets.unshift(target);
    else targets.push(target);
  }
  return targets;
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge;
}
