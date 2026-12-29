import { SaveManager } from '../../../shared/save-sdk'
import { LEVELS } from './core/simulation'

const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  // One digit per stage. Store no transient combat or replay state.
  stars: '0'.repeat(LEVELS),
}
export type Progress = typeof defaults
const bound = (v: number, max = LEVELS) => Math.min(max, Math.max(1, Math.trunc(v) || 1))
export const save = new SaveManager<Progress>({
  gameId: '019-kite-harbor-clash',
  schemaVersion: 1,
  defaults,
  normalize(d) {
    d.currentLevel = bound(d.currentLevel)
    d.highestUnlockedLevel = Math.max(d.currentLevel, bound(d.highestUnlockedLevel))
    d.bestScore = Math.max(0, Math.trunc(d.bestScore))
    d.stars = d.stars
      .slice(0, LEVELS)
      .replace(/[^0-3]/g, '0')
      .padEnd(LEVELS, '0')
    return d
  },
  legacyMigrate(read) {
    const old = read('khc-stage'),
      sound = read('khc-muted'),
      motor = read('khc-haptics')
    const stars = Array.from({ length: 20 }, (_, i) => read('khc-stars' + (i + 1)))
    if (old === null && sound === null && motor === null && stars.every((v) => v === null)) return null
    const currentLevel = bound(Number(old), 20)
    const digits = stars.map((v) => (v && /^[123]$/.test(v) ? v : '0')).join('')
    const highestUnlockedLevel = digits.replace(/0+$/, '').length + 1
    return {
      currentLevel,
      highestUnlockedLevel,
      soundEnabled: sound !== '1',
      hapticsEnabled: motor !== '0',
      tutorialCompleted: currentLevel > 1 || digits[0] !== '0',
      stars: digits,
    }
  },
})

export function recordWin(level: number, stars: number, score: number) {
  const p = save.get(),
    digits = p.stars.split('')
  digits[level - 1] = String(Math.max(stars, Number(digits[level - 1])))
  save.patch({
    stars: digits.join(''),
    bestScore: Math.max(score, p.bestScore),
    highestUnlockedLevel: Math.max(p.highestUnlockedLevel, level + 1),
    tutorialCompleted: p.tutorialCompleted || level === 1,
  })
}
