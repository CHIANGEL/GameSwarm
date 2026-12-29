import { oval, path, sprite, v } from './render/art'
import './map.css'

export const chapters = ['Sunfish Bay', 'Coral Keys', 'Jade Isles', 'Frost Fjord', 'Ember Strait']
const skies = ['#269fee', '#ff8374', '#13bda9', '#8786e9', '#ed4857']
const seas = ['#0985cc', '#3764bf', '#008d91', '#4169bb', '#763886']

const badges = ['', '', '', 'HARD', 'BONUS', '', '', '', 'HARD', 'BOSS']

// Keep Skia on the game's CPU raster path. On a cold software GPU the
// original inline SVG banner and 32 individual stars could stall compositing
// twice (opening the dialog, then changing theme). Only the art is cached.
// Navigation, scrolling, labels, focus and the buttons remain native.
const banners: HTMLCanvasElement[] = []
function harbor(page: number) {
  if (banners[page]) return banners[page]
  const sea = seas[page]
  const banner = sprite(640, 170, 2, (c) => {
    c.globalAlpha = 0.85
    path(
      c,
      'M0 60q19-5 22 10 26-9 37 14h118q2-12 21-9 8-25 40 4l52 9H0M407 76l39-5q16-19 36-7 6-26 36-18 17-43 59-13l63 3v45',
      '#fff',
    )
    c.globalAlpha = 0.48
    path(c, 'M0 64l106 32 42-32 37 30 36-18 63 30h134l47-21 34 6 57-38 27 17 57-41v94H0', sea)
    c.globalAlpha = 0.42
    path(c, 'M0 90l118 7 26-12 44 17 32-8 50 10H0m400 0 76-10 35 7 48-15 28 13 53-33v39', sea)
    c.globalAlpha = 1
    path(c, 'M0 104h640v66H0z', v(c, 104, 170, '#85f8ff', sea))
    c.globalAlpha = 0.75
    path(
      c,
      'M70 110h115m22 0h29m192 0h85m90 0h24M104 149h55m22-17h33m224-10h31m-83 38h49m34-17h128m-91 9h28m33-25h28',
      undefined,
      '#fff',
      3,
    )
    c.globalAlpha = 1
    path(c, 'M56 115l9-65h29l9 65Z', '#fff6de', '#743737', 3)
    path(c, 'M64 65h31l2 16H62m-2 15h39l2 17H58', '#fc5342')
    path(c, 'M68 51V31h23v20', '#ffcc68', '#743737', 3)
    path(c, 'M59 32l21-16 20 16ZM60 47h39v8H60z', '#f94039', '#743737', 3)
    c.globalAlpha = 0.23
    path(c, 'M80 18v13h16m-17 25v51h21l-7-51', '#8c4436')
    c.globalAlpha = 1
    path(c, 'M79 35v9m0 26v7m0 10v6', '#000', '#743737', 5)
    path(c, 'M0 74l18 8 17 24 29-1 68 9 16 17-44 6H0', '#946245')
    path(c, 'M-6 91Q5 68 24 91q23-7 25 12 22-6 45 4 26-19 37 7L0 123', '#219569', '#a2df49', 6)
    path(c, 'M0 126l79 5 50-5 35 7-55 6H0', '#ffdf96')
    c.save()
    c.translate(-7, 6)
    c.globalAlpha = 0.7
    oval(c, 536, 137, 58, 6, sea)
    c.globalAlpha = 1
    path(c, 'M537 124V41l37 6-37 8', '#f85239', '#813534', 3)
    path(c, 'M531 58q-8 28-50 58l50-5zM544 66l4 45 34 4q-6-23-38-49z', '#fffce3', '#813534', 3)
    path(c, 'M493 110q20-13 33-36l-9 32zM553 82l4 25 18 3z', '#ffc06b')
    path(c, 'M478 120h107l-16 16h-74z', '#a54727', '#813534', 3)
    path(c, 'M486 125h92', '#000', '#ffb537', 5)
    path(c, 'M469 135q12-4 22 2h82l26-6', undefined, '#fff', 5)
    c.restore()
    path(
      c,
      'M43 145l2 6 7 2-7 2-2 6-2-6-7-2 7-2zm413-35 2 6 7 2-7 2-2 6-2-6-7-2 7-2zm151 33 1 5 5 1-5 1-1 5-1-5-5-1 5-1z',
      '#fff',
    )
    path(
      c,
      'M121 32q9-4 14 5 0-9 10-11m-2 18q7-3 10 3 1-6 8-8m283-4q10-5 14 5 6-10 16-7',
      undefined,
      '#165582',
      3,
    )
  })
  banner.setAttribute('aria-hidden', 'true')
  banners[page] = banner
  return banner
}

const starsArt = new Map<string, string>()
function star(lit = true, current = false) {
  const key = String(lit) + current
  let src = starsArt.get(key)
  if (!src) {
    src = sprite(20, 20, 3, (c) =>
      path(
        c,
        'M10 1l3 6 6 1-5 5 1.5 6L10 16l-5.5 3L6 13 1 8l6-1z',
        lit ? '#ffdc32' : '#124b80',
        lit ? '#92450d' : '#93d7fb',
        current ? 2.4 : 1,
      ),
    ).toDataURL()
    starsArt.set(key, src)
  }
  return `<img alt="" draggable="false" src="${src}">`
}

export function openMap(
  level: number,
  stars: number[],
  pick: (stage: number) => void,
  resume: () => void,
): HTMLDialogElement {
  const old = document.querySelector<HTMLDialogElement>('#atlas')
  if (old?.open) return old
  old?.remove()
  const map = document.createElement('dialog')
  map.id = 'atlas'
  map.setAttribute('aria-label', 'Choose a stage')
  const home = Math.floor((level - 1) / 10)
  let page = home
  const sum = (from = 0, count = 50) => stars.slice(from, from + count).reduce((a, b) => a + b, 0)
  const tabs = chapters.map(
    (name, i) =>
      `<button id="atlas-ch-${i + 1}" value="${i}" aria-label="Chapter ${i + 1}, ${name}">${10 * i + 1}–${10 * i + 10}</button>`,
  )
  map.innerHTML = `<article>
    <header>
      <div aria-live="polite"></div>
      <button class="close" id="atlas-close" aria-label="Close and resume">×</button>
    </header>
    <nav aria-label="Chapters">
      <button class="secondary" id="atlas-prev" aria-label="Previous chapter"></button>
      ${tabs.join('')}
      <button class="secondary" id="atlas-next" aria-label="Next chapter"></button>
    </nav>
    <section></section>
    <p><span></span><span>Total ${star()} ${sum()}/150</span></p>
  </article>`
  const grid = map.querySelector('section')!
  const tabsRow = map.querySelectorAll<HTMLButtonElement>('nav [value]')
  const hint = map.querySelector('p span')!
  function show(next: number) {
    const direction = next - page
    page = (next + 5) % 5
    const start = 10 * page
    hint.textContent = page === home ? `Tap ${level} to resume` : 'Tap any stage to play'
    map.style.setProperty('--sky', skies[page])
    const header = map.querySelector('header')!
    header.querySelector('canvas')?.remove()
    header.prepend(harbor(page))
    map.querySelector('header div')!.innerHTML =
      `CHAPTER ${page + 1}<h1>${chapters[page]}</h1><span>${star()} ${sum(start, 10)}/30</span>`
    tabsRow.forEach((tab, i) => tab.setAttribute('aria-pressed', String(page === i)))
    grid.innerHTML = Array.from({ length: 10 }, (_, i) => {
      const n = start + i + 1
      const type = badges[i]
      const score = stars[n - 1] || 0
      return `<button id="stage-${n}" value="${n}" ${level === n ? 'aria-current="step"' : ''}
        aria-label="Stage ${n}${type && ' ' + type}, ${score} of 3 stars${level === n ? ', resume' : ''}">
        ${type ? `<small class="${type}">${type}</small>` : ''}${n}
        <div>${[1, 2, 3].map((k) => star(k <= score, level === n)).join('')}</div></button>`
    }).join('')
    if (direction && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      grid.animate([{ opacity: 0.3, transform: `translateX(${Math.sign(direction) * 5}%)` }, {}], 190)
    }
  }
  // close() queues a second, asynchronous close event.
  function finish(n = level) {
    if (!map.isConnected) return
    map.close()
    map.remove()
    if (n === level) resume()
    else pick(n)
  }
  map.onclose = () => finish()
  map.oncancel = (e) => {
    e.preventDefault()
    finish()
  }
  // A swipe can also generate a click on the button it started on.
  let down = 0
  let swiped = false
  map.onpointerdown = (e) => {
    down = e.clientX
    swiped = false
  }
  map.onpointerup = (e) => {
    const dx = down - e.clientX
    if (e.pointerType === 'touch' && Math.abs(dx) > 45) {
      swiped = true
      show(page + Math.sign(dx))
    }
  }
  map.onclick = (e) => {
    if (swiped && e.detail) return
    const b = (e.target as Element).closest('button')
    if (e.target === map || b?.id === 'atlas-close') finish()
    else if (b && grid.contains(b)) finish(+b.value)
    else if (b) show(b.value ? +b.value : page + (b.id === 'atlas-prev' ? -1 : 1))
  }
  map.onkeydown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      show(page + (e.key === 'ArrowRight' ? 1 : -1))
      tabsRow[page].focus()
    }
  }
  show(page)
  document.body.append(map)
  map.showModal()
  return map
}
