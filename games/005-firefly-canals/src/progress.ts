import { localAdapter, SaveManager, storageKey } from '../../../shared/save-sdk';
import { LEVELS, previousCircuit, previousV3Circuit } from './core/levels';
import { GameSimulation } from './core/simulation';
import type { CampaignCheckpoint, LevelDef } from './core/types';

export interface Progress {
  currentLevel: number;
  highestUnlockedLevel: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  tutorialCompleted: boolean;
  tutorialSkipped: boolean;
  checkpointJson: string;
}

const GAME_ID = '005-firefly-canals';
const SAVE_KEY = storageKey(GAME_ID);
const MIGRATED_KEY = SAVE_KEY + ':migrated';

const DEFAULT_PROGRESS: Progress = {
  currentLevel: 1, highestUnlockedLevel: 1, soundEnabled: true, hapticsEnabled: true,
  tutorialCompleted: false, tutorialSkipped: false, checkpointJson: '',
};

export function clampLevel(level: number) {
  return Math.max(1, Math.min(LEVELS.length, Math.trunc(level) || 1));
}

function withinLimit(raw: string) {
  return raw.length < 200_000 && new TextEncoder().encode(raw).byteLength < 200_000;
}

let revisedBoard: LevelDef | undefined;

export function useCurrentBoard() {
  if (!revisedBoard) return;
  LEVELS[revisedBoard.level - 1] = revisedBoard;
  revisedBoard = undefined;
}

// A saved victory or pending deal can belong to an earlier puzzle. Replay
// it on the original board until Retry or Next, using the same strict checks.
function restore(sim: GameSimulation, raw: string) {
  if (!raw || !withinLimit(raw)) return false;
  try {
    const checkpoint: CampaignCheckpoint = JSON.parse(raw);
    if (sim.restoreCheckpoint(checkpoint)) return true;
    if (!checkpoint?.completedState) return false;
    const { level, completedState } = checkpoint;
    for (const circuit of [previousV3Circuit, previousCircuit]) {
      const previous = circuit(level, completedState.steps);
      if (!previous) continue;
      const index = previous.level - 1;
      revisedBoard = LEVELS[index];
      LEVELS[index] = previous;
      if (sim.restoreCheckpoint(checkpoint)) return true;
      useCurrentBoard();
    }
  } catch {
    // Ignore corrupt JSON or invalid legacy step records.
  }
  useCurrentBoard();
  return false;
}

export function loadCampaign(p: Readonly<Progress>, followCheckpoint = false) {
  useCurrentBoard();
  const sim = new GameSimulation(p.currentLevel);
  restore(sim, p.checkpointJson);
  if (!followCheckpoint && sim.getState().level !== p.currentLevel) {
    useCurrentBoard();
    sim.reset(p.currentLevel);
  }
  if (sim.getState().maxUnlockedLevel < p.highestUnlockedLevel) {
    sim.restoreCheckpoint({ ...sim.getCheckpoint(), maxUnlockedLevel: p.highestUnlockedLevel });
  }
  return sim;
}

export function campaignFields(sim: GameSimulation) {
  const { level, maxUnlockedLevel } = sim.getState();
  return { currentLevel: level, highestUnlockedLevel: maxUnlockedLevel, checkpointJson: JSON.stringify(sim.getCheckpoint()) };
}

function legacyMigrate(readLocal: (key: string) => string | null): Partial<Progress> | null {
  // A healthy empty account must stay empty even when the old local keys remain.
  if (readLocal(SAVE_KEY) !== null || readLocal(MIGRATED_KEY) !== null) return null;
  const raw = readLocal('firefly-canals:checkpoint:v1');
  const haptics = readLocal('firefly-canals:haptics');
  const tutorial = readLocal('firefly-canals:tutorial:v1');
  const night = readLocal('firefly-canals:night');
  const stars = LEVELS.map(({ level }) => readLocal('firefly-canals:stars:' + level));
  if ([raw, haptics, tutorial, night, ...stars].every(v => v === null)) return null;

  const p = { ...DEFAULT_PROGRESS, hapticsEnabled: haptics !== 'false' };
  try {
    const flags = JSON.parse(tutorial ?? 'null');
    p.tutorialCompleted = flags?.tutorialCompleted === true;
    p.tutorialSkipped = flags?.tutorialSkipped === true;
  } catch {
    // A broken tutorial preference should not discard a campaign.
  }

  // Old "night" was the furthest unlocked Night, even after a replay.
  const sim = new GameSimulation(clampLevel(Number(night)));
  const restored = restore(sim, raw ?? '');
  const checkpoint = sim.getCheckpoint();
  useCurrentBoard();
  let highest = Math.max(sim.getState().maxUnlockedLevel, clampLevel(Number(night)));
  const best = checkpoint.bestStarsByLevel ?? {};
  stars.forEach((value, i) => {
    const n = Number(value);
    if (Number.isInteger(n) && n > 0 && n <= 3) {
      best[i + 1] = Math.max(best[i + 1] ?? 0, n);
      highest = Math.max(highest, clampLevel(i + 2));
    }
  });
  p.currentLevel = restored ? checkpoint.level : highest;
  p.highestUnlockedLevel = highest;
  if (restored || Object.keys(best).length) {
    p.checkpointJson = JSON.stringify({
      ...checkpoint, level: p.currentLevel, maxUnlockedLevel: highest, bestStarsByLevel: best,
    });
  }
  return p;
}

class ProgressSave extends SaveManager<Progress> {
  private lastSavedAt: number | null = null;

  getLastSavedAt() {
    return this.lastSavedAt;
  }

  // The SDK routes debounce, page exit, reset and explicit writes through flush.
  override flush() {
    const dirty = this.meta().pending;
    super.flush();
    if (!dirty || this.meta().pending) return;
    this.lastSavedAt = Date.now();
    // Keep the migration guard even if the hot backup is later removed.
    try {
      const local = localAdapter();
      if (local.getItem(MIGRATED_KEY) === null) local.setItem(MIGRATED_KEY, '1');
    } catch {
      // Local storage may be blocked independently of the active adapter.
    }
  }

  override reset() {
    super.reset();
    if (this.meta().hydrated) this.lastSavedAt = Date.now();
  }
}

export const save = new ProgressSave({
  gameId: GAME_ID,
  schemaVersion: 1,
  defaults: DEFAULT_PROGRESS,
  legacyMigrate,
  normalize(p) {
    p.currentLevel = clampLevel(p.currentLevel);
    p.highestUnlockedLevel = Math.max(p.currentLevel, clampLevel(p.highestUnlockedLevel));
    if (!withinLimit(p.checkpointJson)) p.checkpointJson = '';
    return p;
  },
});
