import { SaveManager, storageKey, type SaveDebug } from '../../../shared/save-sdk/index.ts';
import { maxLevels } from './core/levels.ts';

const gameId = '015-pinwheel-pack-jam';
const initial = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  tutorialCompleted: false,
  soundEnabled: true,
  hapticsEnabled: true,
};
export type Progress = typeof initial & Record<`stars${number}` | `best${number}`, number>;

// The SDK persists only scalar keys declared in defaults.
const defaults: Progress = { ...initial };
for (let level = 1; level <= maxLevels; level++) {
  defaults[`stars${level}`] = 0;
  defaults[`best${level}`] = 0;
}

function levelNumber(n: number): number {
  return Math.max(1, Math.min(maxLevels, Math.trunc(n)));
}

function points(n: number): number {
  const score = Math.trunc(n);
  return Number.isSafeInteger(score) && score > 0 ? score : 0;
}

function legacyNumber(raw: string | null): number {
  return raw !== null && /^[1-9]\d{0,15}$/.test(raw) ? points(Number(raw)) : 0;
}

export const save = new SaveManager<Progress>({
  gameId,
  schemaVersion: 1,
  defaults,
  legacyMigrate(read) {
    // An empty platform account must not re-import legacy keys after a local migration or reset.
    if (read(storageKey(gameId)) !== null) return null;
    const old: Partial<Progress> = {};
    const mute = read('ppj.mute');
    const haptics = read('ppj.haptics');
    if (mute === '0' || mute === '1') old.soundEnabled = mute === '0';
    if (haptics === '0' || haptics === '1') old.hapticsEnabled = haptics === '1';

    let unlocked = legacyNumber(read('ppj.unlocked'));
    for (let level = 1; level <= maxLevels; level++) {
      const best = legacyNumber(read(`ppj.best${level}`));
      if (!best) continue;
      old[`best${level}`] = best;
      // Only wins wrote a score. The old game awarded 2–3 stars but never saved the exact count.
      old[`stars${level}`] = 2;
      unlocked = Math.max(unlocked, level + 1);
    }
    if (unlocked) {
      old.currentLevel = old.highestUnlockedLevel = levelNumber(unlocked);
      old.tutorialCompleted = unlocked > 1;
    }
    return Object.keys(old).length ? old : null;
  },
  normalize(data) {
    data.currentLevel = levelNumber(data.currentLevel);
    data.highestUnlockedLevel = Math.max(data.currentLevel, levelNumber(data.highestUnlockedLevel));
    data.bestScore = points(data.bestScore);
    for (let level = 1; level <= maxLevels; level++) {
      data[`stars${level}`] = Math.max(0, Math.min(3, Math.trunc(data[`stars${level}`])));
      data[`best${level}`] = points(data[`best${level}`]);
      data.bestScore = Math.max(data.bestScore, data[`best${level}`]);
    }
    return data;
  },
});

function validLevel(level: number): boolean {
  return Number.isInteger(level) && level >= 1 && level <= maxLevels;
}

export function starsAt(level: number): number {
  return validLevel(level) ? save.get()[`stars${level}`] : 0;
}

export function recordWin(level: number, stars: number, score: number): void {
  if (!validLevel(level)) return;
  const previous = save.get();
  // normalize also updates highestUnlockedLevel and bestScore in this patch.
  const changes: Partial<Progress> = {
    currentLevel: Math.min(maxLevels, level + 1),
    tutorialCompleted: previous.tutorialCompleted || level === 1,
  };
  changes[`stars${level}`] = Math.max(previous[`stars${level}`], stars);
  changes[`best${level}`] = Math.max(previous[`best${level}`], points(score));
  save.patch(changes);
}

export function saveDebug(apply: (restart: boolean) => void): SaveDebug<Progress> {
  return {
    get: () => save.get(),
    meta: () => save.meta(),
    jumpToLevel(currentLevel) {
      if (!Number.isFinite(currentLevel)) return;
      save.patch({ currentLevel });
      apply(true);
    },
    patch(changes) {
      const before = save.get().currentLevel;
      if (save.patch(changes)) apply(save.get().currentLevel !== before);
    },
    reset() {
      save.reset();
      apply(true);
    },
    flush: () => save.flush(),
  };
}
