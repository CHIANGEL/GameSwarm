import type { SaveDebug } from '../../../../shared/save-sdk';
import type { Progress } from '../main';
import type { HapticsLogEntry } from '../audio/haptics';
import type { AudioLogEntry } from '../audio/synth';
import { slotForColor } from '../core/rules';
import { type GameSimulation, railTemporarilyFull } from '../core/simulation';
import type { CoreState, InteractiveTarget, Voxel3DStats } from '../core/types';
import type { CanvasRenderer, TutorialView } from '../render/canvasRenderer';

export interface GameTelemetry {
  p50FrameMs: number;
  p95FrameMs: number;
  sampleCount: number;
  fpsEstimate: number;
  dragAttempts: number;
  dragSuccesses: number;
  dragMissteps: number;
  undoCount: number;
  totalActions: number;
  firstRewardSec: number | null;
  webglActive: boolean;
  shakePx: number;
  audioUnlocked: boolean;
  hapticsEnabled: boolean;
  muted: boolean;
}

interface Diagnostics {
  save: SaveDebug<Progress>;
  openRulesModal: () => void;
  closeRulesModal: () => void;
  getTutorialState: () => {
    active: boolean; step: TutorialView['step']; stepId: 'done' | 'load' | 'front_fire' | 'rotate_3d';
    completed: boolean; skipped: boolean; mechanicToast: string | null;
  };
  getHapticsLog: () => HapticsLogEntry[];
  getAudioLog: () => AudioLogEntry[];
  getTelemetry: () => GameTelemetry;
  setHapticsEnabled: (enabled: boolean) => void;
  setTurntableAngle: (rad: number, pauseAutoSec?: number) => void;
  setAutoRotate: (enabled: boolean) => void;
}

export interface GameDebugBridge extends Diagnostics {
  version: '1.0';
  getTutorialState: () => ReturnType<Diagnostics['getTutorialState']> & ReturnType<CanvasRenderer['getTutorialVisuals']>;
  isRulesOpen: () => boolean;
  getLayoutMetrics: CanvasRenderer['getLayoutMetrics'];
  getSlideAnimTelemetry: CanvasRenderer['getSlideAnimTelemetry'];
  getWaveQueueState: GameSimulation['getWaveQueueState'];
  getState: () => Readonly<CoreState>;
  getInteractiveTargets: () => InteractiveTarget[];
  getControls: () => InteractiveTarget[];
  loadLevel: (level: number) => void;
  resetLevel: () => void;
  getTurntableAngle: () => number;
  get3DVoxelStats: () => Voxel3DStats;
  getStageRect: () => { x: number; y: number; w: number; h: number };
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

function targets(sim: GameSimulation, renderer: CanvasRenderer) {
  const state = sim.getState();
  const controls = renderer.getControls();
  if (renderer.rulesOpen) return controls;
  if (renderer.selecting) return controls.filter(b => b.id.startsWith('level:'));
  if (state.status !== 'playing') {
    const finale = state.level === state.maxLevels || renderer.justCompletedAll;
    const primary = state.status === 'lost' ? 'ui:retry' : finale ? 'ui:levels' : 'ui:next';
    return controls.filter(b => b.id === 'ui:skip' || b.id === primary);
  }

  const ready: InteractiveTarget[] = [], turn: InteractiveTarget[] = [];
  const drains: InteractiveTarget[] = [], slides: InteractiveTarget[] = [];
  for (const b of state.blocks) {
    if (b.iceCount || b.draining || !renderer.isBlockInteractable(b.id)) continue;
    const path = sim.findDrainPath(b.id);
    if (path && slotForColor(state, b.color) >= 0) {
      const group = state.frontFacingColorCounts[b.color] ? ready : state.exposedColorCounts[b.color] ? turn : drains;
      group.push(renderer.blockTarget(b));
    } else if (path && railTemporarilyFull(state, b.color)) {
      // Only a deliberate drag can reposition this piece. A tap would just warn.
      continue;
    } else if (sim.getReachablePositions(b.id).length > 1) {
      slides.push(renderer.blockTarget(b));
    }
  }
  const moves = [...ready, ...turn, ...drains, ...slides];
  if (moves.length) return moves;
  if (!state.blocks.length) return controls.filter(b => b.id === 'ui:fast');
  return controls.filter(b => (b.id === 'tool:undo' && state.canUndo)
    || (b.id === 'tool:melt' && state.tools.melt > 0 && (state.gates.some(g => g.locked) || state.blocks.some(p => p.iceCount))));
}

export function attachDebugBridge(sim: GameSimulation, renderer: CanvasRenderer,
                                  canvas: HTMLCanvasElement, loadLevel: (level: number) => void,
                                  diagnostics: Diagnostics) {
  const onScreen = (items: InteractiveTarget[]) => {
    const { left, top } = canvas.getBoundingClientRect();
    return items.map(t => ({ ...t, x: t.x + left, y: t.y + top }));
  };
  window.__GAME_DEBUG__ = {
    ...diagnostics,
    version: '1.0',
    getTutorialState: () => {
      const { left, top } = canvas.getBoundingClientRect();
      const { targetRect, handX, handY, ...pulse } = renderer.getTutorialVisuals();
      return {
        ...diagnostics.getTutorialState(), ...pulse,
        handX: handX === null ? null : handX + left, handY: handY === null ? null : handY + top,
        targetRect: targetRect && { ...targetRect, x: targetRect.x + left, y: targetRect.y + top },
      };
    },
    isRulesOpen: () => renderer.rulesOpen,
    getLayoutMetrics: () => renderer.getLayoutMetrics(),
    getSlideAnimTelemetry: () => renderer.getSlideAnimTelemetry(),
    getWaveQueueState: () => sim.getWaveQueueState(),
    getState: () => sim.getState(),
    getInteractiveTargets: () => onScreen(targets(sim, renderer)),
    getControls: () => onScreen(renderer.getControls()),
    loadLevel,
    resetLevel: () => loadLevel(sim.getState().level),
    getTurntableAngle: () => sim.getTurntableAngle(),
    get3DVoxelStats: () => sim.get3DVoxelStats(),
    getStageRect: () => {
      const { left, top } = canvas.getBoundingClientRect();
      const { x, y, w, h } = renderer.stageRect;
      return { x: x + left, y: y + top, w, h };
    },
  };
}
