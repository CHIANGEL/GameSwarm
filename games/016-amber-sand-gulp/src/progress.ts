import { SaveManager } from '../../../shared/save-sdk'
import { LEVELS } from './core/levels'
import { clamp } from './core/types'

const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  stars: '0'.repeat(LEVELS),
  // Per-level three-star times in centiseconds, indexed like stars.
  bestTimes: '',
}
export type Progress = typeof defaults
const bound = (n: number) => clamp(Math.trunc(n) || 1, 1, LEVELS)

export const save = new SaveManager<Progress>({
  gameId: '016-amber-sand-gulp',
  schemaVersion: 1,
  defaults,
  normalize(data) {
    data.stars = data.stars
      .slice(0, LEVELS)
      .replace(/[^0-3]/g, '0')
      .padEnd(LEVELS, '0')
    data.bestTimes = data.bestTimes
      .split(',', LEVELS)
      .map((t) => (/^[1-9][0-9]{0,8}$/.test(t) ? t : ''))
      .join(',')
    data.currentLevel = bound(data.currentLevel)
    data.highestUnlockedLevel = Math.max(
      bound(data.highestUnlockedLevel),
      data.currentLevel,
      data.stars.indexOf('0') < 0 ? LEVELS : data.stars.indexOf('0') + 1,
    )
    data.bestScore = Math.max(0, Math.trunc(data.bestScore))
    return data
  },
  legacyMigrate(read) {
    const old = (key: string) => read('amber-bay-' + key)
    const raw = old('level'),
      mute = old('mute'),
      haptic = old('haptic')
    const stars = Array.from({ length: 20 }, (_, i) => {
      const n = Number(old('stars-' + i))
      return Number.isInteger(n) && n >= 1 && n <= 3 ? n : 0
    })
    if (!raw && !mute && !haptic && !stars.some(Boolean)) return null
    const last = Number(raw)
    return {
      currentLevel: Number.isInteger(last) && last > 0 && last <= 20 ? last : 1,
      tutorialCompleted: !!stars[0],
      stars: stars.join(''),
      soundEnabled: mute !== '1',
      hapticsEnabled: haptic !== '0',
    }
  },
})
