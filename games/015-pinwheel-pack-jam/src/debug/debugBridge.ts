import type { HapticEvent } from '../audio/haptics';
import type { AudioLogEntry } from '../audio/synth';
import type { Board, InteractiveTarget, Move } from '../core/types';

interface GameDebugBridge {
  version: string;
  getState: () => Board & { elapsedSec: number; paused: boolean };
  getInteractiveTargets: () => InteractiveTarget[];
  loadLevel: (level: number) => void;
  resetLevel: () => void;
  getAudioLog: () => readonly AudioLogEntry[];
  getHapticsLog: () => readonly HapticEvent[];
  getTelemetry: () => Record<string, unknown>;
  getHint: () => Move | undefined;
}
declare global {
  interface Window {
    __GAME_DEBUG__: GameDebugBridge;
  }
}
export function attachDebugBridge(bridge: GameDebugBridge) {
  window.__GAME_DEBUG__ = bridge;
}
