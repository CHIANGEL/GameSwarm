import { GameSimulation, skies, themeFor, weapons, talents } from './core/simulation'
import { flightPlan } from './core/flights'
import './map.css'
import { paintSky } from './render/sky'
import bee from './render/bee.svg'
import jelly from './render/jelly.svg'
import lion from './render/lion.svg'
import anchor from './render/anchor.svg'
import king from './render/king.svg'
import slime from './render/slime.svg'

export interface Save {
  tutorial: boolean
  muted: boolean
  haptics: boolean
  medals: number[]
  ratings: number[]
  gold: number
  talents: number[]
  high: number[]
}

export const clock = (t: number) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':')
export const flight = (n: number) =>
  n ? 'Stage ' + n + ' · ' + skies[themeFor(n)] : 'Endless Sky Blitz'
const paths: Record<string, string> = {
  gift: 'M5 25H21V44H5ZM27 25H43V44H27ZM2 14H21V21H2ZM27 14H46V21H27ZM24 14C-8 11 17 -11 24 14C31 -11 56 11 24 14',
  loop: 'M24 24C10 0 -4 22 5 31Q13 40 24 24C38 0 52 22 43 31Q35 40 24 24',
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
  `<svg class="ico" viewBox="-1 -1 50 50" aria-hidden="true"><path d="${paths[name]}" stroke="${fill}" stroke-width="${['loop', 5, 'audio', 'mute'].includes(name) ? 3 : 2.1}" fill="${name === 5 || name === 'loop' ? 'none' : fill}" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const illustration = (src: string, x: number, y: number, size: number) =>
  `<image href="${src}" x="${x}" y="${y}" width="${size}" height="${size}"/>`
const diagrams = [
  `<path d="M13 56Q18 3 99 24" stroke="white" stroke-dasharray="6 5" stroke-width="4" fill="none"/><path fill="white" d="M85 11L109 26 85 33Z"/>${illustration(lion, 8, 15, 63)}${illustration(slime, 132, 14, 55)}<path d="M61 57L130 37 110 53Z" fill="#fff473"/>`,
  `<circle cx="54" cy="39" r="35" stroke="white" fill="#33afea" stroke-width="3" stroke-dasharray="6 4"/><path stroke="#ffda38" stroke-width="4" d="M26 60L54 39"/>${illustration(anchor, 32, 17, 44)}${illustration(lion, 0, 29, 50)}${illustration(anchor, 142, 19, 48)}<path d="M28 25Q92 -10 141 34M123 34L142 35 139 17" stroke="#ffec73" stroke-width="5" fill="none"/><text x="108" y="66" text-anchor="middle" font-size="32" fill="#fff77e">×3</text>`,
  `<path fill="#ffe22e" stroke="#a95b21" stroke-width="2.5" d="${paths.star}" transform="translate(12 15)"/><path d="M69 40H104M90 27L105 40 90 53" stroke="white" stroke-width="6" fill="none"/><rect x="119" y="6" width="53" height="68" rx="9" fill="#37329a" stroke="#ffcb42" stroke-width="4"/><path d="${paths[3]}" fill="#fff357" transform="translate(122 15)"/>`,
  `${illustration(king, 94, 0, 81)}<path fill="#ff5771" stroke="#901950" stroke-width="3" d="${paths.heart}" transform="translate(16 18)"/><path fill="#ff5771" stroke="#901950" stroke-width="3" d="${paths.heart}" transform="translate(47 18)"/>`,
]
export function guidePanel(s: GameSimulation) {
  const shield = s.plan.warmup
    ? 'Stage 3+ · Dash to break shields.'
    : s.plan.chainGate
      ? s.plan.hard
        ? 'HARD · Dash twice to break shields.'
        : 'Link dashes to break tough shields.'
      : 'Dash within 4s to break shields.'
  const rules = [
    [
      'Glide & fire',
      s.plan.warmup
        ? 'Drag anywhere. Auto-fire! Your first launch sweeps up stars.'
        : 'Drag anywhere. Blades fire nonstop. Dodge bubbles and red zones.',
    ],
    ['Link anchors', 'Drag into gold to latch. Lift to dash. Link two in 4s for ×3 damage.'],
    ['Power up', `Collect stars for upgrades. At ${clock(s.plan.evolveAt)}, tier 3 weapons can evolve.`],
    s.endless
      ? ['Endless flight', 'Dash to break shields. Stay alive and beat your best star count!']
      : [
          s.plan.crown ? 'Chapter boss' : 'Beat the boss',
          `${shield} Survive to ${clock(s.plan.bossAt)}, then beat the ${s.bossName}!`,
        ],
  ]
  return `<div class="rules">${rules.map(([title, body], i) => `<article><svg viewBox="0 0 190 80" aria-hidden="true">${diagrams[i]}</svg><h3>${title}</h3><p>${body}</p></article>`).join('')}</div>
 <p class="keys">WASD or arrows to steer · Release to launch</p>
 <div class="buttons"><button data-action="replay" class="blue">Replay Tutorial</button><button data-action="resume" class="gold">Resume</button></div>`
}
export function cards(s: GameSimulation) {
  const maxed = s.weapons.slice(0, s.cap).every((tier) => tier === 4)
  const tip = maxed
    ? 'All weapons evolved! Chain dashes for ×3 damage.'
    : s.choices.some(({ id, tier }) => id < 6 && tier === 4)
      ? s.firstEvo < 0
        ? 'First evolution heals a heart and clears enemies!'
        : 'Pick Evolve to unleash a superweapon!'
      : s.time < s.plan.evolveAt
        ? `Tier 3 weapons can evolve from ${clock(s.plan.evolveAt)}.`
        : 'Upgrade a weapon to tier 3 to unlock Evolve.'
  return `<div class="cards">${s.choices
    .map(({ id, tier }, index) => {
      const evo = tier === 4 && id < 6
      const [base, superName, normal, full] = weapons[id]
      const detail =
        id === 6 ? 'Heal 2 hearts · 4s guard' : tier > 12 ? 'Boost damage for 6s' : evo ? full : normal
      return `<button data-action="choose" data-index="${index}" class="card tone${id} ${evo ? 'super' : ''}">
    <span class="badge">${icon(id)}</span>
    <span class="copy"><em>${evo ? 'EVOLVE' : id === 6 ? 'REPAIR' : tier > 12 ? 'BOOST' : tier === 1 ? 'NEW' : 'TIER ' + tier}</em>
    <b>${evo ? superName : tier > 12 ? 'Tailwind' : base}</b><small>${detail}</small></span>
    <span class="key">${index + 1}</span></button>`
    })
    .join('')}</div><p class="tip">${tip}</p>`
}

// Keep the panoramas out of the HTML and reuse each painted canvas across page turns.
const vistas: HTMLCanvasElement[] = []
if (typeof customElements !== 'undefined' && !customElements.get('sky-atlas')) {
  customElements.define(
    'sky-atlas',
    class extends HTMLElement {
      connectedCallback() {
        const theme = Number(this.dataset.theme)
        if (!vistas[theme]) {
          const canvas = document.createElement('canvas')
          canvas.width = 548
          canvas.height = 154
          paintSky(canvas.getContext('2d')!, canvas.width, canvas.height, theme)
          vistas[theme] = canvas
        }
        this.querySelector('.vista')!.prepend(vistas[theme])

        // Send swipes through the same delegated button actions as taps.
        let start: Touch | undefined
        this.ontouchstart = (e) => {
          start = e.touches.length === 1 ? e.touches[0] : undefined
        }
        this.ontouchcancel = () => {
          start = undefined
        }
        this.ontouchend = (e) => {
          if (!start) return
          const end = e.changedTouches[0]
          const dx = end.clientX - start.clientX
          const dy = end.clientY - start.clientY
          start = undefined
          if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.5) return
          e.preventDefault()
          const page = Number(this.dataset.page) + (dx < 0 ? 1 : -1)
          this.querySelector<HTMLButtonElement>(`[data-action="chapter"][data-index="${page}"]`)?.click()
        }
      }
    },
  )
}
const goldStar = icon('star', '#ffdf36')
const foes = [slime, bee, jelly, king]
function panorama(theme: number, page: number) {
  return `<div class="vista">
    <div><span>CHAPTER 0${page + 1}</span><h2 class="ink">${skies[theme]}</h2></div>
    <svg viewBox="0 0 284 150" aria-hidden="true">
      <path d="M0 147Q112 -17 242 97" stroke="#fffcdb" stroke-width="4" fill="none" stroke-dasharray="8 7"/>
      <path d="M112 90L172 32" stroke="#ffdb36" stroke-width="5"/>
      ${illustration(anchor, 145, 5, 55)}${illustration(foes[theme], 197, 45, 86)}
      ${illustration(lion, 50, 20, 127)}
      ${[0, 1, 2].map((i) => `<path d="${paths.star}" fill="#ffdf36" stroke="#fff8a5" stroke-width="3" transform="translate(${13 + i * 25} ${108 - i * (31 - i * 3)}) scale(.48)"/>`).join('')}
    </svg></div>`
}
export function trophy(s: GameSimulation, record: number) {
  const n = s.maxChain
  const personal = n > record
  const header =
    n < 2
      ? 'Rookie pilot'
      : n < 6
        ? 'Star rider'
        : n < 12
          ? 'Sky ace'
          : n < 20
            ? 'Sun chaser'
            : 'Storm legend'
  const challenge =
    n < 2 ? 'Link two launches in 4s!' : 'Can you hit ' + (Math.max(n, record) + 1) + ' links?'
  return `<div class="trophy">
    <svg viewBox="0 0 200 194" aria-hidden="true">
      <path d="M0 178Q46 91 140 25L129 82Q58 113 0 200" fill="#fffcae" opacity=".55"/>
      <path d="M-10 174Q78 105 184 34" stroke="#ffe43d" stroke-width="8" fill="none"/>
      <path d="M-10 174Q78 105 184 34" stroke="white" stroke-width="3" fill="none"/>
      ${illustration(anchor, 149, 5, 49)}${illustration(lion, 12, 24, 157)}
      ${[0, 1, 2].map((i) => `<path d="${paths.star}" fill="#ffe735" stroke="#964029" stroke-width="3" transform="translate(${8 + i * 25} ${80 - i * 28}) scale(.47)"/>`).join('')}
    </svg>
    <div class="medal ink"><span>${header}</span><strong>${n}<small> ${n === 1 ? 'link' : 'links'}</small></strong>
    <em>${personal ? 'New best!' : 'Best · ' + record}</em></div>
    <div class="rival">${challenge}</div>
    <div class="stamp">Sky Tether Survivors · ${s.stage ? 'Stage ' + s.stage : 'Endless'} · ${clock(s.time)}</div>
  </div>`
}
export function stages(save: Save, page = 0) {
  const first = page * 10 + 1
  const theme = themeFor(first)
  const rating = (n: number) => Math.min(3, Math.max(0, save.ratings?.[n] ?? +save.medals.includes(n)))
  const tabs = skies
    .map((name, i) => {
      const start = i * 10 + 1
      let sum = 0
      for (let n = start; n < start + 10; n++) sum += rating(n)
      return `<button data-action="chapter" data-index="${i}" aria-pressed="${i === page}" aria-label="${name}, stages ${start} to ${start + 9}, ${sum} of 30 stars">
      ${start} – ${start + 9}<span>${goldStar} ${sum}/30</span></button>`
    })
    .join('')
  const levels = Array.from({ length: 10 }, (_, i) => {
    const n = first + i
    const stars = rating(n)
    const { crown: boss, reward: bonus, hard } = flightPlan(n)
    const label = boss ? 'BOSS' : bonus ? 'BONUS' : hard ? 'HARD' : ''
    const badge = label ? `<em>${boss ? icon('gift') : ''}${label}</em>` : ''
    return `<button data-action="level" data-index="${n}" class="sky${theme} ${label}" aria-label="Stage ${n}${label && ' ' + label}${boss ? ' bonus' : ''}, ${stars} of 3 stars">
      ${badge}${n}<span>${[1, 2, 3].map((k) => (k <= stars ? goldStar : icon('star'))).join('')}</span></button>`
  }).join('')
  return `<sky-atlas class="atlas zone${theme}" data-theme="${theme}" data-page="${page}">
    <div class="chapters">${tabs}</div>
    ${panorama(theme, page)}
    <div class="stage-grid">${levels}</div>
    <div class="criteria">${['Clear', '+ Chain', '+ Evolve'].map((goal, i) => `<span>${goldStar.repeat(i + 1)} ${goal}</span>`).join('')}</div>
    <button data-action="level" data-index="0" class="gold full">${icon('loop')} Endless Sky Blitz</button>
    <p>Best star runs · ${save.high.join(' · ') || 'No runs yet'}</p>
  </sky-atlas>`
}
const benefits = ['+1 heart', '+12 speed', '+14 range', '+9% power', 'Longer dash', '+15% coins']
export const cost = (lv: number) => (lv + 1) * 40
export function shop(save: Save) {
  return `<p>${save.talents.every((n) => n >= 3) ? 'All talents mastered!' : 'Spend coins for your next flight.'}</p><div class="talent-grid">${talents
    .map((name, i) => {
      const n = save.talents[i],
        price = cost(n)
      return `<button data-action="buy" data-index="${i}" class="${n >= 3 ? 'mastered' : ''}" ${n >= 3 || save.gold < price ? 'disabled' : ''}><b>${name} · ${n}/3</b><small>${benefits[i]}</small><em>${n >= 3 ? 'MAX' : price + ' coins'}</em></button>`
    })
    .join('')}</div>`
}
