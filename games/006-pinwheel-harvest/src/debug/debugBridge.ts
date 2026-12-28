import type { HapticsController } from '../audio/haptics';
import type { ProceduralAudio } from '../audio/synth';
import type { GameSimulation } from '../core/simulation';
import { boardCells, hasCell } from '../core/solver';
import type { ActionResult, HintInfo, InputMode, InteractiveTarget } from '../core/types';
import { onboardingState, previewLabel, type CanvasRenderer, type Modal, type View } from '../render/canvasRenderer';

export class Telemetry {
  private readonly start = performance.now();
  private readonly timings: number[] = [];
  private frames = 0;
  private firstRewardSec: number | null = null;
  private moves = 0;
  private undoCount = 0;
  private redoCount = 0;
  private conflictsTriggered = 0;
  private dragStrokes = 0;
  private dragMisclicks = 0;

  frame(ms: number) {
    // Keep real frame timings, independent of the simulation's capped delta.
    this.timings[this.frames++ % 600] = ms;
  }

  action(result: ActionResult, dragStep: number) {
    const { kind, deltaHarvest } = result.event;
    if (kind === 'undo') this.undoCount++;
    else if (kind === 'redo') this.redoCount++;
    else if (dragStep <= 1) this.moves++;
    if (kind === 'pig_conflict') this.conflictsTriggered++;
    if ((deltaHarvest ?? 0) > 0) this.firstRewardSec ??= (performance.now() - this.start) / 1000;
  }

  stroke(before: number, after: number) {
    this.dragStrokes++;
    if (before !== after) this.dragMisclicks++;
  }

  read(modal: Modal) {
    const samples = [...this.timings].sort((a, b) => a - b);
    const percentile = (p: number) => samples[Math.ceil(samples.length * p) - 1] ?? 0;
    return {
      frameCount: this.frames,
      p50FrameMs: percentile(0.5), p95FrameMs: percentile(0.95),
      avgFrameMs: samples.reduce((sum, v) => sum + v, 0) / Math.max(1, samples.length),
      firstRewardSec: this.firstRewardSec, moves: this.moves, undoCount: this.undoCount, redoCount: this.redoCount,
      dragStrokes: this.dragStrokes, dragMisclicks: this.dragMisclicks,
      conflictsTriggered: this.conflictsTriggered, modal,
    };
  }
}

interface Actions {
  openRules(): void;
  closeRules(): void;
  skipOnboarding(): void;
  replayTutorial(): void;
  loadLevel(level: number): void;
  loadDaily(dateStr?: string): void;
  resetLevel(): void;
  placePig(r: number, c: number): ActionResult;
  removePig(r: number, c: number): ActionResult;
  toggleMark(r: number, c: number, forceValue?: boolean): ActionResult;
  setInputMode(mode: InputMode): void;
  setAutoX(enabled: boolean): void;
  undo(): ActionResult;
  redo(): ActionResult;
  hint(): HintInfo | null;
}

function createBridge(sim: GameSimulation, renderer: CanvasRenderer, view: View, actions: Actions,
                      audio: ProceduralAudio, haptics: HapticsController, telemetry: Telemetry, syncLayout: () => void) {
  function getInteractiveTargets(): InteractiveTarget[] {
    syncLayout();
    const s = sim.getState();
    const controls = renderer.getControlRects(s, view);
    if (view.modal !== 'none') {
      return Object.entries(controls).map(([id, b]) => ({ ...b, id, kind: 'overlay' }));
    }
    const targets: InteractiveTarget[] = [];
    const open = boardCells(s.regions).filter(p => !hasCell(s.pigs, p) &&
      (s.inputMode === 'mark' || sim.previewPlacement(p.r, p.c).canPlace));
    const cells = [
      ...s.optimalOrder.filter(p => hasCell(open, p)),
      ...open.filter(p => !hasCell(s.optimalOrder, p)),
      ...s.conflicts.slice().reverse(),
    ];
    for (const { r, c } of cells) {
      const { x, y, size } = renderer.getCellCenter(r, c, s.size)!;
      targets.push({ id: 'cell-' + r + '-' + c, kind: 'cell', r, c, x, y, radius: size * 0.46 });
    }
    for (const id of ['undo', 'mode', 'autox', 'hint', 'restart', 'audio', 'haptics', 'levels', 'pig', 'cycle',
      'help', 'skip_onboarding', 'dismiss_lv6']) {
      if (controls[id]) targets.push({ ...controls[id], id, kind: 'control' });
    }
    return targets;
  }

  return {
    version: '1.0.0',
    ...actions,
    getState() {
      const s = sim.getState();
      return {
        ...s, modal: view.modal, dailyStreak: view.dailyStreak, onboarding: onboardingState(s, view),
        savedStars: Object.fromEntries(Object.entries(view.progress).map(([id, best]) => [id, best.stars])),
        muted: audio.isMuted(), userMuted: audio.isUserMuted(), hapticsEnabled: view.haptics,
        preview: view.preview && { ...view.preview, kind: view.previewKind, label: previewLabel(view.preview) },
      };
    },
    getInteractiveTargets,
    previewPlacement: (r: number, c: number) => sim.previewPlacement(r, c),
    getOptimalOrder: () => sim.getOptimalOrder(),
    getCellCenter(r: number, c: number) {
      syncLayout();
      return renderer.getCellCenter(r, c, sim.getState().size);
    },
    getControlRects() {
      syncLayout();
      return structuredClone(renderer.getControlRects(sim.getState(), view));
    },
    getHintBadgeRect() {
      syncLayout();
      return structuredClone(renderer.getHintBadgeRect(sim.getState(), view));
    },
    getAudioLog: () => audio.getAudioLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: () => telemetry.read(view.modal),
  };
}

declare global {
  interface Window {
    __GAME_DEBUG__?: ReturnType<typeof createBridge>;
  }
}

export function attachDebugBridge(...args: Parameters<typeof createBridge>) {
  window.__GAME_DEBUG__ = createBridge(...args);
}
