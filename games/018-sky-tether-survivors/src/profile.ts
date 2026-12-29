import { SaveManager, type SaveDebug } from '../../../shared/save-sdk'
import { MAX_STAGE } from './core/simulation'
import type { Save } from './panels'

// One digit per level (or talent). Stage zero is Endless and uses the podium.
const defaults = {
  currentLevel: 1,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  coins: 0,
  bestScore: 0,
  ratings: '0'.repeat(MAX_STAGE),
  talents: '000000',
  podium: '',
  chains: Array(MAX_STAGE + 1).fill(0).join(','),
}
type Profile = typeof defaults
const integer = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0)
const top = (values: unknown[]) =>
  values
    .map(integer)
    .filter(Boolean)
    .sort((a, b) => b - a)
    .slice(0, 3)
const digits = (value: string, length: number) =>
  value
    .slice(0, length)
    .replace(/[^0-3]/g, '0')
    .padEnd(length, '0')

// Stage zero tracks Endless. Empty entries from older saves start at zero.
function parseRecords(value: string) {
  const entries = value.split(',', MAX_STAGE + 1)
  return Array.from({ length: MAX_STAGE + 1 }, (_, i) => integer(Number(entries[i])))
}
export function chainRecord(stage: number) {
  return parseRecords(save.get().chains)[stage]
}

export const save = new SaveManager<Profile>({
  gameId: '018-sky-tether-survivors',
  schemaVersion: 1,
  defaults,
  normalize(p) {
    p.currentLevel = Math.max(0, Math.min(MAX_STAGE, Math.trunc(p.currentLevel)))
    p.coins = integer(p.coins)
    p.bestScore = integer(p.bestScore)
    p.ratings = digits(p.ratings, MAX_STAGE)
    p.talents = digits(p.talents, 6)
    p.podium = top(p.podium.slice(0, 54).split(',').map(Number)).join(',')
    p.chains = parseRecords(p.chains).join(',')
    return p
  },
  legacyMigrate(read) {
    const old = JSON.parse(read('daystar-flights-v1') || 'null')
    if (!old || typeof old !== 'object' || Array.isArray(old)) return null
    const ratings = Array.from(defaults.ratings)
    if (Array.isArray(old.medals)) {
      for (const n of old.medals) if (integer(n) > 0 && n <= 20) ratings[n - 1] = '1'
    }
    return {
      currentLevel: ratings.indexOf('0') + 1,
      ratings: ratings.join(''),
      talents: Array.isArray(old.talents)
        ? old.talents
            .slice(0, 6)
            .map((v: unknown) => Math.min(3, integer(v)))
            .join('')
        : defaults.talents,
      coins: integer(old.gold),
      soundEnabled: old.muted !== true,
      hapticsEnabled: old.haptics !== false,
      tutorialCompleted: old.tutorial === true,
      podium: Array.isArray(old.high) ? top(old.high).join(',') : '',
    }
  },
})
export function readProfile(): Save {
  const data = save.get()
  const ratings = [0, ...Array.from(data.ratings, Number)]
  return {
    ratings,
    medals: ratings.flatMap((v, i) => (v ? [i] : [])),
    talents: Array.from(data.talents, Number),
    gold: data.coins,
    muted: !data.soundEnabled,
    haptics: data.hapticsEnabled,
    tutorial: data.tutorialCompleted,
    high: data.podium ? data.podium.split(',').map(Number) : [],
  }
}
export function persistProfile(p: Save, level: number, score: number, finishedChain = 0) {
  const records = parseRecords(save.get().chains)
  records[level] = Math.max(records[level], finishedChain)
  save.patch({
    chains: records.join(','),
    currentLevel: level,
    bestScore: Math.max(save.get().bestScore, score),
    ratings: p.ratings.slice(1).join(''),
    talents: p.talents.join(''),
    coins: p.gold,
    tutorialCompleted: p.tutorial,
    soundEnabled: !p.muted,
    hapticsEnabled: p.haptics,
    podium: p.high.join(','),
  })
}
export function saveBridge(apply: (restart: boolean) => void): SaveDebug<Profile> {
  return {
    get: () => save.get(),
    meta: () => save.meta(),
    patch(changes) {
      if (save.patch(changes))
        apply(
          changes.currentLevel !== undefined ||
            changes.talents !== undefined ||
            changes.tutorialCompleted !== undefined,
        )
    },
    jumpToLevel(currentLevel) {
      save.patch({ currentLevel })
      apply(true)
    },
    reset() {
      save.reset()
      apply(true)
    },
    flush: () => save.flush(),
  }
}
