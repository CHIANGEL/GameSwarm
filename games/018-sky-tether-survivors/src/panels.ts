import { GameSimulation, skies, themeFor, weapons, talents, MAX_STAGE } from './core/simulation'
import lion from './render/lion.svg'
import anchor from './render/anchor.svg'
import king from './render/king.svg'
import slime from './render/slime.svg'

export interface Save {
  tutorial: boolean
  muted: boolean
  haptics: boolean
  medals: number[]
  gold: number
  talents: number[]
  high: number[]
}

export const clock = (t: number) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':')
export const flight = (n: number) =>
  n ? 'Stage ' + n + ' · ' + skies[themeFor(n)] : 'Endless Sky Blitz'
const paths: Record<string, string> = {
  heart: 'M24 43C-18 16 13 -4 24 11C35 -4 66 16 24 43',
  star: 'M24 2L31 16 47 19 35 30 38 46 24 38 10 46 13 30 1 19 17 16Z',
  audio: 'M5 17H14L25 7V41L14 31H5Z M32 16Q40 24 32 32 M38 9Q51 24 38 39',
  mute: 'M5 17H14L25 7V41L14 31H5Z M32 17L44 31 M44 17L32 31',
  pause: 'M10 7H19V41H10Z M29 7H38V41H29Z',
  '0': 'M12 43Q-5 11 26 3Q14 10 18 22Q24 7 44 16Q30 15 27 23Q40 22 43 38Q37 29 26 32Q21 46 38 43Q16 50 14 31Q10 33 12 43Z',
  '1': 'M26 3L32 13 45 16 36 25 38 37 26 31 14 37 16 25 7 16 20 13Z M3 41L11 33 M19 45L23 39',
  '2': 'M4 12L11 5 41 16 44 21 23 45 16 41 30 22Z',
  '3': 'M23 3H36L27 19H40L16 46 20 27H8Z',
  '4': 'M2 40L25 15 22 6 46 2 38 23 31 21 9 46Z',
  '5': 'M24 3V45 M6 14L42 34 M6 34L42 14 M16 6L24 14 32 6 M16 42L24 34 32 42 M5 23L13 18 12 10 M36 38L35 30 43 25',
  '6': 'M24 3L42 9Q43 34 24 45Q5 34 6 9Z',
  '7': 'M8 6L25 13 21 23 32 34Q44 35 42 42H20L9 31 13 21Z M3 17L9 22 M2 26L7 29 M4 36L13 39',
  '8': 'M10 14L18 22Q9 35 21 38Q26 39 34 30L41 38C17 60 -10 36 10 14Z M13 10L18 5 26 13 21 18Z M38 26L43 21 48 29 43 34Z M30 6V14 M36 15L42 9',
}
export const icon = (name: string | number, fill = 'currentColor') =>
  `<svg class="ico" viewBox="-1 -1 50 50" aria-hidden="true"><path d="${paths[name]}" stroke="${fill}" stroke-width="${[5, 'audio', 'mute'].includes(name) ? 3 : 2.1}" fill="${name === 5 ? 'none' : fill}" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const illustration = (src: string, x: number, y: number, size: number) =>
  `<image href="${src}" x="${x}" y="${y}" width="${size}" height="${size}"/>`
const diagrams = [
  `<path d="M18 62Q16 6 94 29" stroke="white" stroke-dasharray="6 5" stroke-width="4" fill="none"/><path fill="white" d="M80 17L105 29 82 39Z"/>${illustration(lion, 9, 20, 55)}${illustration(slime, 130, 16, 51)}<path d="M62 54L127 39 111 52Z" fill="#ffe039"/>`,
  `<circle cx="103" cy="36" r="33" stroke="white" fill="#33afea" stroke-width="3" stroke-dasharray="6 4"/><path stroke="#ffda38" stroke-width="4" d="M48 49L100 39"/>${illustration(anchor, 82, 15, 42)}${illustration(lion, 12, 23, 55)}<path d="M20 19Q134 -8 167 36M150 34L170 40 168 20" stroke="#ffec73" stroke-width="5" fill="none"/>`,
  `<path fill="#ffe22e" stroke="#a95b21" stroke-width="2.5" d="${paths.star}" transform="translate(17 15)"/><path d="M72 40H108M94 27L109 40 94 53" stroke="white" stroke-width="6" fill="none"/><rect x="123" y="9" width="48" height="61" rx="8" fill="#37329a" stroke="#ffcb42" stroke-width="4"/><path d="${paths[3]}" fill="#fff357" transform="translate(123 15)"/>`,
  `${illustration(king, 96, 1, 82)}<path fill="#ff5771" stroke="#901950" stroke-width="3" d="${paths.heart}" transform="translate(14 19)"/><path fill="#ff5771" stroke="#901950" stroke-width="3" d="${paths.heart}" transform="translate(47 19)"/>`,
]
const rules = [
  ['Glide & fire', 'Drag anywhere or use WASD. Blades fire automatically.'],
  ['Hook & release', 'Hold inside a ring. Release or press Space to dash. Chain for ×3!'],
  ['Power up', 'Sweep up stars. Pick one of three. Evolve tier 3 after 1:12.'],
  ['Outlast the swarm', 'Dodge bubbles and red zones. Beat the King at 3:00.'],
]
export function guidePanel() {
  return `<div class="rules">${rules.map(([title, body], i) => `<article><svg viewBox="0 0 190 80">${diagrams[i]}</svg><h3>${title}</h3><p>${body}</p></article>`).join('')}</div>
 <div class="buttons"><button data-action="replay" class="blue">Replay Tutorial</button><button data-action="resume" class="gold">Resume</button></div>`
}
export function cards(s: GameSimulation) {
  return `<div class="cards">${s.choices
    .map(({ id, tier }, index) => {
      const evo = tier === 4 && id < 6
      const [base, superName, normal, full] = weapons[id]
      const detail =
        id === 6 ? 'Heal & guard for 4s' : tier > 12 ? 'Double damage for 6s' : evo ? full : normal
      return `<button data-action="choose" data-index="${index}" class="card tone${id} ${evo ? 'super' : ''}">
    <span class="badge">${icon(id)}</span>
    <span class="copy"><em>${evo ? 'EVOLVE' : id === 6 ? 'REPAIR' : tier > 12 ? 'BOOST' : tier === 1 ? 'NEW' : 'TIER ' + tier}</em>
    <b>${evo ? superName : base}</b><small>${detail}</small></span>
    <span class="key">${index + 1}</span></button>`
    })
    .join('')}</div><p class="tip">Tier 3 weapons can evolve after 1:12.</p>`
}
export function stages(save: Save) {
  return `<div class="stage-grid">${Array.from({ length: MAX_STAGE }, (_, i) => `<button data-action="level" data-index="${i + 1}" class="sky${themeFor(i + 1)}">${i + 1}${save.medals.includes(i + 1) ? icon('star', '#ffec35') : ''}</button>`).join('')}</div>
 <button data-action="level" data-index="0" class="gold full">Endless Sky Blitz</button>
 <p>Best star runs · ${save.high.join(' · ') || 'No runs yet'}</p>`
}
const benefits = ['+1 heart', '+12 speed', '+14 range', '+9% power', 'Longer dash', '+15% coins']
export const cost = (lv: number) => (lv + 1) * 40
export function shop(save: Save) {
  return `<p>Spend coins for your next flight.</p><div class="talent-grid">${talents
    .map((name, i) => {
      const n = save.talents[i],
        price = cost(n)
      return `<button data-action="buy" data-index="${i}" ${n >= 3 || save.gold < price ? 'disabled' : ''}><b>${name} · ${n}/3</b><small>${benefits[i]}</small><em>${n >= 3 ? 'MAX' : price + ' coins'}</em></button>`
    })
    .join('')}</div>`
}
