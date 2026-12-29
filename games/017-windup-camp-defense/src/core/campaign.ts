import type { Bug, CoreState, Die } from './types'

export const chapters = ['Sunny Meadow', 'Pine Hollow', 'Ember Ridge', 'Frost Lake', 'Moonwatch']
export const LEVELS = 40
export const chapter = (level: number) => Math.min(4, Math.floor((level - 1) / 10))

// Name, eight formations in arrival order, wave pressure, scouting note.
// J jelly, R charger, A armor, S splitter, T spitter, B king.
const routes: [string, string, number, string][] = [
  ['Tent School', 'JSSRAJAB', 2.15, 'Link the fan and cannon with gold.'],
  ['Buzzing Brook', 'JRJARJRB', 2.94, 'Merge cannons before buying another toy.'],
  ['Dash Bend', 'RRAJRARB', 5.46, 'Speed catches chargers. Crit cracks armor.'],
  ['Twin Trouble', 'SARSRASB', 5.6, 'Pulse hits both halves of split bugs.'],
  ['Honey Picnic', 'JRJASJRB', 5.22, 'Spend your bonus coins on chain merges.'],
  ['Iron Gate', 'AARSRJAB', 5.32, 'Line up crit arrows with big cannons.'],
  ['Skipper Hill', 'RSRSASRB', 5.72, 'Aim pulse at a coil for splash.'],
  ['Steel Parade', 'ARASRASB', 5.75, 'Keep a free square beside your cannon.'],
  ['Forked Path', 'SRARSARB', 5.94, 'Leave space for both diagonal and straight shots.'],
  ['Clover King', 'JARSARAB', 5.68, 'The king pierces shields. Boost your best gun.'],

  ['Needle Rain', 'TRTASRAB', 4.54, 'Spitters fire early. Aim speed at cannons.'],
  ['Pine Patrol', 'RATSARTB', 4.61, 'Frost stalls chargers before the bend.'],
  ['Moss Twins', 'STRSARAB', 4.67, 'Pulse through the twins before armor arrives.'],
  ['Briar Knot', 'ATSRSTAB', 4.7, 'Merge small coils to clear arrow lanes.'],
  ['Acorn Rush', 'JRSJTRSB', 4.71, 'Free coins and magnets fund more cannons.'],
  ['Sap Volley', 'TATRSATB', 4.67, 'Shields absorb the first spitter shots.'],
  ['Redwood Run', 'RSTRTRAB', 4.87, 'Gold links help frost keep up.'],
  ['Bark Brigade', 'ASATARSB', 4.93, 'Crit can strip the armored vanguard.'],
  ['Thorn Maze', 'STASTRAB', 4.96, 'Claim the gaps beside high ranks first.'],
  ['Bramble King', 'JTRSATAB', 4.72, 'Piercing strikes ignore your honey shield.'],

  ['Double Spark', 'RATSRASB', 5.54, 'Link two dice to a rank three.'],
  ['Coal Shuttle', 'ARTASTRB', 5.69, 'Stack speed and crit on a cannon.'],
  ['Lava Buds', 'SASRTSTB', 5.93, 'Use pulse and speed for split swarms.'],
  ['Forge Lock', 'TRASTASB', 6.05, 'Leave two gaps around your strongest cannon.'],
  ['Fire Feast', 'JSRJASTB', 5.71, 'Try free cannon merges and double boosts.'],
  ['Cinder Loop', 'RSTARTRB', 5.72, 'Aim both dice through a corner.'],
  ['Hot Shells', 'ASATRATB', 5.74, 'Crit and speed rip through shells.'],
  ['Furnace Fork', 'SRATSTAB', 5.32, 'Chain coil merges to open a row.'],
  ['Ash Spiral', 'TARSASRB', 6, 'Break formations with pulse and double links.'],
  ['Caldera King', 'JSATRTAB', 5.67, 'Double boost your cannon before the king.'],

  ['Ice Sprint', 'RTSARTRB', 6.2, 'Catch the dash with gold and frost.'],
  ['Snowball Bay', 'STRASATB', 6.12, 'Reserve a diagonal for split waves.'],
  ['Crystal Row', 'ARSTATRB', 6.1, 'Hit multiple cannons with long arrows.'],
  ['Thin Ice', 'TSATRASB', 5.56, 'Resonance beats a pack of small toys.'],
  ['Starfall', 'JRSTJRSB', 6.27, 'Cash in and light up two cannons.'],
  ['Polar March', 'ATRSTARB', 5.93, 'Pierce armor before chargers slip past.'],
  ['Shard Storm', 'STARSSTB', 6.37, 'Let pulse catch the newborn minis.'],
  ['Icebreaker', 'RTASATAB', 5.68, 'Make room to turn your arrows inward.'],
  ['Whiteout', 'TASRSTAB', 5.45, 'Build a double link before every assault.'],
  ['Aurora King', 'JSTARASB', 5.56, 'Save two lanes for the last king.'],
]
export type Tag = 'CAMP' | 'HARD' | 'BONUS' | 'BOSS' | 'NIGHT'
export function mission(level: number) {
  const night = level > LEVELS
  const tag: Tag = night
    ? 'NIGHT'
    : level % 10 === 0
      ? 'BOSS'
      : level % 5 === 4
        ? 'HARD'
        : level % 5 === 0
          ? 'BONUS'
          : 'CAMP'
  const [name, code, pressure, tip] = routes[night ? 30 + ((level * 7) % 10) : level - 1]
  return night
    ? {
        name: 'Watch ' + (level - LEVELS),
        code,
        tag,
        pressure: 5.58 + 1.04 * (1 - Math.exp(-(level - LEVELS) / 15)),
        tip: 'Survive until the next moon rises.',
      }
    : { name, code, tag, pressure, tip }
}
const bug: Record<string, Bug> = { J: 'jelly', R: 'rush', A: 'armor', T: 'spit', S: 'split', B: 'boss' }
export const formation = (level: number, wave: number) => bug[mission(level).code[wave - 1]]
export function counter(s: Pick<CoreState, 'level' | 'upcoming'>): Die['effect'] {
  switch (s.upcoming) {
    case 'armor':
      return 'crit'
    case 'split':
      return 'pulse'
    case 'boss':
      return s.level % 10 === 0 ? 'crit' : 'speed'
    default:
      return 'speed'
  }
}
export const counterPower = (s: CoreState) =>
  s.level === 1 && s.wave > 1 ? 1.5 : s.level < 3 ? 1 : s.level >= 21 ? 2.1 : 1.75
export const dieNames = { speed: 'SPEED', crit: 'CRIT', pulse: 'PULSE' }
// First-camp armor contracts reward a linked CRIT die plus a continuous streak.
export function comboGoal(s: Pick<CoreState, 'level' | 'wave'>) {
  if (s.level !== 1) return 0
  return s.wave === 5 ? 20 : s.wave === 7 ? 24 : 0
}
export const starsEarned = (s: CoreState) => 1 + Number(s.perfect >= 6) + Number(s.counters >= 6)
