import type { CoreState, InteractiveTarget } from '../core/types';

export interface GameDebugBridge {
  version: string;
  getState: () => Readonly<CoreState>;
  getInteractiveTargets: () => InteractiveTarget[];
  loadLevel: (level: number) => void;
  resetLevel: () => void;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge;
}
