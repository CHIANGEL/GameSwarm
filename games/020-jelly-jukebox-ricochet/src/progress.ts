import { SaveManager } from '../../../shared/save-sdk'
import { LIMIT } from './core/levels'

const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  stars: '0'.repeat(LIMIT),
  topRuns: '',
}
export type Progress = typeof defaults
const level = (value: number) => Math.max(1, Math.min(LIMIT, Math.trunc(value)))
export const scores = (values: number[]) =>
  values
    .filter((v) => Number.isSafeInteger(v) && v > 0)
    .sort((a, b) => b - a)
    .slice(0, 5)
export const readScores = (raw: string) => scores(raw.split(',').map(Number))
export const save = new SaveManager<Progress>({
  gameId: '020-jelly-jukebox-ricochet',
  defaults,
  schemaVersion: 1,
  normalize(d) {
    d.currentLevel = level(d.currentLevel)
    d.highestUnlockedLevel = Math.max(d.currentLevel, level(d.highestUnlockedLevel))
    d.stars = d.stars
      .slice(0, LIMIT)
      .replace(/[^0-3]/g, '0')
      .padEnd(LIMIT, '0')
    d.topRuns = readScores(d.topRuns).join(',')
    d.bestScore = Math.max(0, Math.trunc(d.bestScore), ...readScores(d.topRuns))
    return d
  },
  legacyMigrate(read) {
    const old = JSON.parse(read('jelly-jukebox-v1') || 'null')
    if (!old || typeof old !== 'object') return null
    const bits = Number.isInteger(old.completed) ? old.completed & 0xfffff : 0
    // The demo recorded completion only. Preserve each clear at the minimum rating.
    const stars = Array.from({ length: LIMIT }, (_, i) => (i < 20 && bits & (1 << i) ? 1 : 0))
    const next = stars.lastIndexOf(1) + 2
    return {
      soundEnabled: old.mute !== true,
      hapticsEnabled: old.vibrate !== false,
      currentLevel: next,
      highestUnlockedLevel: next,
      tutorialCompleted: !!stars[0],
      stars: stars.join(''),
      topRuns: Array.isArray(old.scores) ? scores(old.scores).join(',') : '',
    }
  },
})
