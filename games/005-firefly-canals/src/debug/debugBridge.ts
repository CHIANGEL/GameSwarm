import type { CoreActionResult, CoreState, InteractiveTarget, Point2D } from '../core/types';

export interface OptimalRoute {
  edgeIds: string[];
  score: number;
  edgeMidpoints: Array<Point2D & { edgeId: string }>;
  nodePositions: Record<string, Point2D>;
}

export interface GameDebugBridge {
  version: '1.0';
  getState(): Readonly<CoreState>;
  getInteractiveTargets(): InteractiveTarget[];
  loadLevel(level: number): void;
  resetLevel(): void;
  applyAction(actionId: string): CoreActionResult;
  getOptimalRoute(): OptimalRoute;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge;
}
