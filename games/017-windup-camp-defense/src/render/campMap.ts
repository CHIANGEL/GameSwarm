import { chapters, mission } from '../core/campaign'
import './campMap.css'

const svg = (body: string, box = '0 0 24 24', attr = '') =>
  `<svg aria-hidden="true" viewBox="${box}" ${attr}>${body}</svg>`
const key = svg(`<g transform="rotate(-26 12 12)" fill="#ffbf26" stroke-width="1.5">
  <path d="M10 10v10h4V10M8 19h8v3H8z"/>
  <path fill-rule="evenodd" d="M12 5C-2-6-2 22 12 11 26 22 26-6 12 5M9 8a2 2 0 1 0-4 0 2 2 0 1 0 4 0M19 8a2 2 0 1 0-4 0 2 2 0 1 0 4 0"/>
  <path d="M3 6Q6 1 11 6M14 5q4-3 6 0M11.5 13v4" fill="none" stroke="#fff699"/></g>`)
const star = (earned = true) =>
  svg(`<path fill="${earned ? '#ffce19' : '#ab7854'}" stroke-width="1.8"
  d="M12 1l3.4 6.8L23 9l-5.5 5.5 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6L1 9l7.6-1.2Z"/>
  ${earned ? '<path stroke="#fffca2" stroke-width="2" fill="none" d="M6 10l4-.5 2-4"/>' : ''}`)
const arrow = svg('<path d="M9 5l7 7-7 7" fill="none" stroke-width="5"/>')
const moon = svg(
  '<path fill="#ffe064" d="M14 2a10 10 0 1 0 8 13A9 9 0 0 1 14 2" stroke="#301d42" stroke-width="1.5"/><path fill="white" stroke="none" d="M19 2l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>',
)
const wood = `<svg aria-hidden="true" class="wood" width="100%" height="100%">
  <pattern id="map-grain" width="244" height="78" patternUnits="userSpaceOnUse" stroke-width="1.6" fill="none">
    <path d="M0 5C96 2 87 17 155 8T244 5M0 39Q94 36 140 46T244 39M0 66Q63 61 103 70T244 66M32 20q47 5 81 0t89 2M125 59q55 2 78-6"/>
    <ellipse cx="60" cy="30" rx="29" ry="6"/><ellipse cx="57" cy="30" rx="15" ry="3"/>
  </pattern>
  <rect width="100%" height="100%" fill="url(#map-grain)" stroke="none"/>
</svg>`

// Both the trail and its buttons share these coordinates, including after rotation.
const wide = [
  [11, 30],
  [30, 22],
  [50, 30],
  [70, 22],
  [89, 30],
  [89, 74],
  [70, 67],
  [50, 76],
  [30, 67],
  [11, 76],
]
const tall = [
  [18, 14],
  [50, 11],
  [82, 14],
  [66, 37],
  [32, 37],
  [18, 61],
  [50, 59],
  [82, 61],
  [66, 85],
  [32, 85],
]
function trail(points: number[][], w: number, h: number, name: string) {
  const d = 'M' + points.map(([x, y]) => x * w + ' ' + y * h).join('L')
  return svg(
    `<g fill="none"><path d="${d}" stroke="#87491c85" stroke-width="26"/>
    <path d="${d}" stroke="#fcd791" stroke-width="22"/>
    <path d="${d}" stroke="#bf844b" stroke-width="4" stroke-dasharray="4 9"/></g>`,
    `0 0 ${w * 100} ${h * 100}`,
    `class="${name}" preserveAspectRatio="none"`,
  )
}
const trees = Array.from({ length: 18 }, (_, i) => {
  const x = i < 12 ? (i % 2 ? 98 - (i % 3) : 2 + (i % 3)) : (i - 11.5) * 17
  const y = i < 12 ? 28 + Math.floor(i / 2) * 14 + (i % 2) * 5 : 101
  return `<use href="#map-pine" x="${x}%" y="${y}%" transform="translate(-16 -55)"/>`
}).join('')
const flowers = Array.from(
  { length: 36 },
  (_, i) => `<use href="#map-flower" x="${6 + ((i * 27) % 89)}%" y="${32 + ((i * 31) % 65)}%"/>`,
).join('')
const scenery =
  svg(
    `<path fill="var(--hill)" d="M0 32L70 6l95 24 91-18 66 22 105-30 73 27V90H0Z"/>
  <path fill="#fff9e5" d="M43 16L70 6l39 10-24-1-9 3-11-5Z M380 17l47-13 38 14-30-4-8 5-18-6Z"/>
  <path fill="var(--grass)" d="M0 25Q110 42 219 30T500 27V200H0Z"/>
  <path fill="var(--light)" d="M0 67Q230 16 500 55V154Q250 222 0 146Z"/>
  <path fill="var(--grass)" d="M0 150Q270 200 500 131V200H0Z"/>`,
    '0 0 500 200',
    'class="hills" preserveAspectRatio="none"',
  ) +
  `<svg class="forest" aria-hidden="true"><defs><g id="map-pine" stroke-width="1.6" stroke="var(--edge)">
  <ellipse cx="16" cy="53" rx="19" ry="6" fill="#44202b33" stroke="none"/>
  <path fill="#b46c38" d="M12 40v13h8V40"/>
  <path fill="var(--pine)" d="M16 1L5 25l4-1L0 44q16 6 32 0l-9-20 4 1Z"/>
  <path fill="var(--grass)" d="M16 1L5 24q9 4 22 0Z"/>
  <path fill="#fff" opacity=".16" stroke="none" d="M16 6L4 42l15-3Z"/>
  <path fill="var(--light)" stroke="none" d="M16 4L9 22l7-6Z"/></g>
  <g id="map-flower" stroke="none">
    <path fill="var(--edge)" opacity=".28" d="M-4 4l-5-6 6 4 1-5 2 7M4 4l4-5 3 1Z"/>
    <path fill="#fffcd4" d="M0-2q-4-5-3 0-5 1 0 3 0 5 3 1 4 4 3-1 4-3 0-3 1-5-3 0"/>
    <circle r="1.8" fill="#f7b325"/>
  </g></defs>${flowers}${trees}</svg>`

export class CampMap {
  readonly dialog = document.createElement('dialog')
  private stars: number[] = []
  private page = 0
  private selected = 1
  private active = false

  private get(id: string) {
    return this.dialog.querySelector<HTMLButtonElement>('#map-' + id)!
  }

  constructor(
    onChoose: (level: number) => void,
    private onClose: () => void,
  ) {
    const d = this.dialog
    d.id = 'camp-map'
    d.setAttribute('aria-labelledby', 'map-title')
    d.innerHTML = `${wood}
      <div id="map-title">${key}Camp Map</div>
      <button id="map-endless"></button>
      <div class="total">${star()}<span id="map-total"></span></div>
      <button id="map-close" aria-label="Close map">${svg('<path d="M6 6l12 12M6 18L18 6" stroke-width="4"/>')}</button>
      <div id="map-land">
        ${scenery}
        <div class="chapter">
          <button id="map-prev" aria-label="Previous chapter">${arrow}</button>
          <div aria-live="polite"><div id="map-count"></div><div id="map-name"></div></div>
          <button id="map-next" aria-label="Next chapter">${arrow}</button>
        </div>
        <div class="route">${trail(wide, 5, 2, 'wide')}${trail(tall, 3, 4, 'tall')}<div id="map-stops"></div></div>
      </div>
      <div class="brief">
        <div aria-live="polite"><div id="map-mission"></div><p id="map-tip"></p></div>
        <button id="map-start">Start ${svg('<path fill="currentColor" stroke="none" d="M5 2l16 10L5 22Z"/>')}</button>
      </div>`
    document.body.append(d)
    const turn = (delta: number) => this.showPage((this.page + delta + 4) % 4, delta)
    this.get('prev').onclick = () => turn(-1)
    this.get('next').onclick = () => turn(1)
    this.get('endless').onclick = () => this.select(41)
    this.get('close').onclick = () => this.close()
    this.get('start').onclick = () => {
      if (!d.open) return
      const level = this.selected
      this.close()
      onChoose(level)
    }
    d.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    d.onclose = () => {
      if (!d.open) this.finish()
    }
    d.onpointerdown = (e) => {
      if (e.target !== d) return
      const r = d.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.close()
    }
    d.onkeydown = (e) => {
      e.stopPropagation()
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        turn(e.key === 'ArrowLeft' ? -1 : 1)
        this.get('level-' + this.selected).focus()
      }
    }
    const land = this.get('land')
    let start: PointerEvent | undefined
    land.onpointerdown = (e) => {
      start = e
    }
    land.onpointerup = (e) => {
      if (start?.pointerId !== e.pointerId) return
      const dx = e.clientX - start.clientX
      if (Math.abs(dx) > Math.max(45, Math.abs(e.clientY - start.clientY) * 1.5)) {
        turn(dx < 0 ? 1 : -1)
        // A swipe can remove the focused stop. Keep keyboard paging in the dialog.
        this.get('level-' + this.selected).focus({ preventScroll: true })
      }
      start = undefined
    }
  }

  open(level: number, stars: number[]) {
    if (!this.dialog.open) this.finish()
    this.stars = Array.from({ length: 41 }, (_, i) => (i ? Math.max(0, Math.min(3, stars[i] || 0)) : 0))
    this.get('total').textContent = this.stars.reduce((a, b) => a + b) + '/120'
    const night = this.get('endless')
    night.disabled = !this.stars[40]
    night.innerHTML = moon + 'Endless' + (night.disabled ? '<span>Clear Lv 40</span>' : ' Watch')
    const n = Math.min(night.disabled ? 40 : 41, Math.max(1, level))
    this.showPage(Math.min(3, Math.floor((n - 1) / 10)), 0, n)
    this.active = true
    if (!this.dialog.open) this.dialog.showModal()
    this.get(n === 41 ? 'endless' : 'level-' + n).focus({ preventScroll: true })
  }

  close() {
    this.dialog.close()
    this.finish()
  }

  // Native close events are queued. Settle once even on an immediate reopen.
  private finish() {
    if (!this.active) return
    this.active = false
    this.onClose()
  }

  private showPage(page: number, direction: number, level = page * 10 + 1) {
    this.page = page
    const first = page * 10 + 1
    const count = this.stars.slice(first, first + 10).reduce((a, b) => a + b)
    this.get('land').dataset.page = String(page)
    this.get('name').textContent = chapters[page]
    this.get('count').innerHTML = `CHAPTER ${page + 1} / 4 ${star()}${count}/30`
    const stops = this.get('stops')
    stops.replaceChildren()
    wide.forEach(([x, y], i) => {
      const n = first + i,
        best = this.stars[n],
        { tag } = mission(n)
      const btn = document.createElement('button')
      btn.id = 'map-level-' + n
      btn.style.cssText = `--x:${x}%;--y:${y}%;--tx:${tall[i][0]}%;--ty:${tall[i][1]}%`
      btn.setAttribute('aria-label', `Level ${n}, ${tag}, ${best} of 3 stars`)
      btn.innerHTML = `${n}<span class="stars">${[1, 2, 3].map((k) => star(k <= best)).join('')}</span>`
      if (tag !== 'CAMP') btn.innerHTML += `<span class="badge ${tag}">${tag}</span>`
      btn.onclick = () => this.select(n)
      stops.append(btn)
    })
    this.select(level)
    if (direction && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stops.getAnimations().forEach((a) => a.cancel())
      stops.animate(
        [
          { transform: `translateX(${direction * 5}%)`, opacity: 0.35 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 190, easing: 'ease-out' },
      )
    }
  }

  private select(n: number) {
    this.selected = n
    const { name, tip } = mission(n)
    this.get('mission').textContent = (n === 41 ? '' : `Lv ${n} · `) + name
    this.get('tip').textContent = tip
    this.dialog
      .querySelectorAll('#map-stops button, #map-endless')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String(b.id === (n === 41 ? 'map-endless' : 'map-level-' + n))),
      )
  }
}
