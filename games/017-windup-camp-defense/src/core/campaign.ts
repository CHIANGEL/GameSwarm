import type { Bug, CoreState, Die } from './types'

export const chapters = ['Sunny Meadow', 'Pine Hollow', 'Ember Ridge', 'Frost Lake', 'Moonwatch']
export const LEVELS = 40
export const chapter = (level: number) => Math.min(4, Math.floor((level - 1) / 10))

// Name, eight formations in arrival order, wave pressure, scouting note.
// J jelly, R charger, A armor, S splitter, T spitter, B king.
const routes: [string, string, number, string][] = [
  ['Tent School', 'JJJRJAJB', 2, 'Link the fan and cannon with gold.'],
  ['Buzzing Brook', 'JRJARJRB', 2.55, 'Merge cannons before buying another toy.'],
  ['Dash Bend', 'RRAJRARB', 5.04, 'Speed catches chargers. Crit cracks armor.'],
  ['Twin Trouble', 'SARSRASB', 4.72, 'Pulse hits both halves of split bugs.'],
  ['Honey Picnic', 'JRJASJRB', 4.08, 'Spend your bonus coins on chain merges.'],
  ['Iron Gate', 'AARSRJAB', 4.59, 'Line up crit arrows with big cannons.'],
  ['Skipper Hill', 'RSRSASRB', 4.45, 'Aim pulse at a coil for splash.'],
  ['Steel Parade', 'ARASRASB', 4.69, 'Keep a free square beside your cannon.'],
  ['Forked Path', 'SRARSARB', 4.96, 'Leave space for both diagonal and straight shots.'],
  ['Clover King', 'JARSARAB', 4.62, 'The king pierces shields. Boost your best gun.'],

  ['Needle Rain', 'TRTASRAB', 3.71, 'Spitters fire early. Aim speed at cannons.'],
  ['Pine Patrol', 'RATSARTB', 3.67, 'Frost stalls chargers before the bend.'],
  ['Moss Twins', 'STRSARAB', 3.81, 'Pulse through the twins before armor arrives.'],
  ['Briar Knot', 'ATSRSTAB', 4.01, 'Merge small coils to clear arrow lanes.'],
  ['Acorn Rush', 'JRSJTRSB', 3.8, 'Free coins and magnets fund more cannons.'],
  ['Sap Volley', 'TATRSATB', 3.88, 'Shields absorb the first spitter shots.'],
  ['Redwood Run', 'RSTRTRAB', 4.16, 'Gold links help frost keep up.'],
  ['Bark Brigade', 'ASATARSB', 3.93, 'Crit can strip the armored vanguard.'],
  ['Thorn Maze', 'STASTRAB', 4.24, 'Claim the gaps beside high ranks first.'],
  ['Bramble King', 'JTRSATAB', 3.61, 'Piercing strikes ignore your honey shield.'],

  ['Double Spark', 'RATSRASB', 4.58, 'Link two dice to a rank three.'],
  ['Coal Shuttle', 'ARTASTRB', 4.73, 'Stack speed and crit on a cannon.'],
  ['Lava Buds', 'SASRTSTB', 4.98, 'Use pulse and speed for split swarms.'],
  ['Forge Lock', 'TRASTASB', 5.18, 'Leave two gaps around your strongest cannon.'],
  ['Fire Feast', 'JSRJASTB', 4.79, 'Try free cannon merges and double boosts.'],
  ['Cinder Loop', 'RSTARTRB', 4.84, 'Aim both dice through a corner.'],
  ['Hot Shells', 'ASATRATB', 4.85, 'Crit and speed rip through shells.'],
  ['Furnace Fork', 'SRATSTAB', 4.49, 'Chain coil merges to open a row.'],
  ['Ash Spiral', 'TARSASRB', 5.07, 'Break formations with pulse and double links.'],
  ['Caldera King', 'JSATRTAB', 4.74, 'Double boost your cannon before the king.'],

  ['Ice Sprint', 'RTSARTRB', 5.24, 'Catch the dash with gold and frost.'],
  ['Snowball Bay', 'STRASATB', 5.28, 'Reserve a diagonal for split waves.'],
  ['Crystal Row', 'ARSTATRB', 5.32, 'Hit multiple cannons with long arrows.'],
  ['Thin Ice', 'TSATRASB', 4.43, 'Resonance beats a pack of small toys.'],
  ['Starfall', 'JRSTJRSB', 5.28, 'Cash in and light up two cannons.'],
  ['Polar March', 'ATRSTARB', 5.05, 'Pierce armor before chargers slip past.'],
  ['Shard Storm', 'STARSSTB', 5.62, 'Let pulse catch the newborn minis.'],
  ['Icebreaker', 'RTASATAB', 4.9, 'Make room to turn your arrows inward.'],
  ['Whiteout', 'TASRSTAB', 4.82, 'Build a double link before every assault.'],
  ['Aurora King', 'JSTARASB', 4.53, 'Save two lanes for the last king.'],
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
        pressure: 4.86 + 0.96 * (1 - Math.exp(-(level - LEVELS) / 15)),
        tip: 'Survive until the next moon rises.',
      }
    : { name, code, tag, pressure, tip }
}
const bug: Record<string, Bug> = { J: 'jelly', R: 'rush', A: 'armor', T: 'spit', S: 'split', B: 'boss' }
export const formation = (level: number, wave: number) => bug[mission(level).code[wave - 1]]
export function counter(s: CoreState): Die['effect'] {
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
export const counterPower = (s: CoreState) => (s.level < 3 ? 1 : s.level >= 21 ? 2 : 1.75)
export const dieNames = { speed: 'SPEED', crit: 'CRIT', pulse: 'PULSE' }
export const starsEarned = (s: CoreState) => 1 + Number(s.perfect >= 6) + Number(s.counters >= 6)
