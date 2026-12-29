import './map.css'

export const chapters = ['Sunfish Bay', 'Coral Keys', 'Jade Isles', 'Frost Fjord', 'Ember Strait']
const skies = ['#269fee', '#ff8374', '#13bda9', '#8786e9', '#ed4857']
const seas = ['#0985cc', '#3764bf', '#008d91', '#4169bb', '#763886']

const badges = ['', '', '', 'HARD', 'BONUS', '', '', '', 'HARD', 'BOSS']

const harbor = `<svg viewBox="0 0 640 170" preserveAspectRatio="none" aria-hidden="true">
<defs>
 <path id="atlas-star" d="M10 1l3 6 6 1-5 5 1.5 6L10 16l-5.5 3L6 13 1 8l6-1z" stroke-linejoin="round"/>
 <linearGradient id="atlas-sea" x2="0" y2="1"><stop stop-color="#85f8ff"/><stop offset="1" stop-color="var(--sea)"/></linearGradient>
</defs>
<path fill="#fff" opacity=".85" d="M0 60q19-5 22 10 26-9 37 14h118q2-12 21-9 8-25 40 4l52 9H0M407 76l39-5q16-19 36-7 6-26 36-18 17-43 59-13l63 3v45"/>
<path fill="var(--sea)" opacity=".48" d="M0 64l106 32 42-32 37 30 36-18 63 30h134l47-21 34 6 57-38 27 17 57-41v94H0"/>
<path fill="var(--sea)" opacity=".42" d="M0 90l118 7 26-12 44 17 32-8 50 10H0m400 0 76-10 35 7 48-15 28 13 53-33v39"/>
<path fill="url(#atlas-sea)" d="M0 104h640v66H0z"/>
<path fill="none" stroke="#fff" opacity=".75" stroke-width="3" stroke-linecap="round" d="M70 110h115m22 0h29m192 0h85m90 0h24M104 149h55m22-17h33m224-10h31m-83 38h49m34-17h128m-91 9h28m33-25h28"/>
<g stroke="#743737" stroke-width="3" stroke-linejoin="round">
 <path fill="#fff6de" d="M56 115l9-65h29l9 65Z"/>
 <path fill="#fc5342" stroke="none" d="M64 65h31l2 16H62m-2 15h39l2 17H58"/>
 <path fill="#ffcc68" d="M68 51V31h23v20"/>
 <path fill="#f94039" d="M59 32l21-16 20 16ZM60 47h39v8H60z"/>
 <path fill="#8c4436" d="M80 18v13h16m-17 25v51h21l-7-51" opacity=".23" stroke="none"/>
 <path d="M79 35v9m0 26v7m0 10v6" stroke-width="5"/>
</g>
<path fill="#946245" d="M0 74l18 8 17 24 29-1 68 9 16 17-44 6H0"/>
<path fill="#219569" stroke="#a2df49" stroke-width="6" d="M-6 91Q5 68 24 91q23-7 25 12 22-6 45 4 26-19 37 7L0 123"/>
<path fill="#ffdf96" d="M0 126l79 5 50-5 35 7-55 6H0"/>
<g transform="translate(-7 6)">
<ellipse cx="536" cy="137" rx="58" ry="6" fill="var(--sea)" opacity=".7"/>
<g stroke="#813534" stroke-width="3" stroke-linejoin="round">
 <path fill="#f85239" d="M537 124V41l37 6-37 8"/>
 <path fill="#fffce3" d="M531 58q-8 28-50 58l50-5zM544 66l4 45 34 4q-6-23-38-49z"/>
 <path fill="#ffc06b" stroke="none" d="M493 110q20-13 33-36l-9 32zM553 82l4 25 18 3z"/>
 <path fill="#a54727" d="M478 120h107l-16 16h-74z"/>
 <path stroke="#ffb537" stroke-width="5" d="M486 125h92"/>
</g>
<path stroke="#fff" stroke-width="5" fill="none" d="M469 135q12-4 22 2h82l26-6"/>
</g>
<path fill="#fff" d="M43 145l2 6 7 2-7 2-2 6-2-6-7-2 7-2zm413-35 2 6 7 2-7 2-2 6-2-6-7-2 7-2zm151 33 1 5 5 1-5 1-1 5-1-5-5-1 5-1z"/>
<path stroke="#165582" stroke-width="3" fill="none" d="M121 32q9-4 14 5 0-9 10-11m-2 18q7-3 10 3 1-6 8-8m283-4q10-5 14 5 6-10 16-7"/>
</svg>`

const star = (lit = true) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true"><use href="#atlas-star" fill="${lit ? '#ffdc32' : '#124b80'}" stroke="${lit ? '#92450d' : '#93d7fb'}"/></svg>`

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
  const tabs = chapters.map((name, i) =>
    `<button id="atlas-ch-${i + 1}" value="${i}" aria-label="Chapter ${i + 1}, ${name}">${10 * i + 1}–${10 * i + 10}</button>`,
  )
  map.innerHTML = `<article>
    <header>
      ${harbor}<div aria-live="polite"></div>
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
    map.style.setProperty('--sea', seas[page])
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
        <div>${[1, 2, 3].map(k => star(k <= score)).join('')}</div></button>`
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
  map.oncancel = e => {
    e.preventDefault()
    finish()
  }
  // A swipe can also generate a click on the button it started on.
  let down = 0
  let swiped = false
  map.onpointerdown = e => {
    down = e.clientX
    swiped = false
  }
  map.onpointerup = e => {
    const dx = down - e.clientX
    if (e.pointerType === 'touch' && Math.abs(dx) > 45) {
      swiped = true
      show(page + Math.sign(dx))
    }
  }
  map.onclick = e => {
    if (swiped && e.detail) return
    const b = (e.target as Element).closest('button')
    if (e.target === map || b?.id === 'atlas-close') finish()
    else if (b && grid.contains(b)) finish(+b.value)
    else if (b) show(b.value ? +b.value : page + (b.id === 'atlas-prev' ? -1 : 1))
  }
  map.onkeydown = e => {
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
