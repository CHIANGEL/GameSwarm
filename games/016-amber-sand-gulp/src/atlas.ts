const chapters = ['Sunny Shoals', 'Pinwheel Cape', 'Prism Cove', 'Ember Cliffs', 'Moonrise Bay']
const perPage = 10
const chapterOf = (level: number) => Math.floor((level - 1) / perPage)
const byId = (id: string) => document.getElementById(id)!
const icon = (name: string) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`

// Both the HUD and the map use the same level markers. Bosses also pay a bonus.
function marker(level: number) {
  switch (level % perPage) {
    case 4:
    case 9:
      return { label: 'Hard', html: `<span class="tag hard">${icon('flame')}HARD</span>` }
    case 5:
      return { label: 'Bonus', html: `<span class="tag bonus">${icon('gift')}BONUS</span>` }
    case 0:
      return {
        label: 'Boss + bonus',
        html: `<span class="tag boss">${icon('crown')}BOSS${icon('gift')}</span>`,
      }
    default:
      return { label: '', html: '' }
  }
}

export function updateBadge(level: number): void {
  const button = byId('levels')
  if (button.dataset.current === String(level)) return
  button.dataset.current = String(level)
  const chapter = chapterOf(level) + 1
  const { label, html } = marker(level)
  byId('hud-chapter').textContent = 'CH. ' + chapter
  byId('badge').innerHTML = html
  button.setAttribute('aria-label', `Select level. Chapter ${chapter}, level ${level} ${label}`.trim())
}

export function drawAtlas(
  level: number,
  stars: number[],
  unlocked: number,
  choose: (level: number) => void,
): void {
  const dialog = byId('atlas')
  const map = byId('map')
  const prev = byId('prev-page') as HTMLButtonElement
  const next = byId('next-page') as HTMLButtonElement
  let page = chapterOf(level)

  function draw() {
    const start = page * perPage
    const total = stars.slice(start, start + perPage).reduce((sum, n) => sum + n, 0)
    dialog.dataset.chapter = String(page + 1)
    byId('chapter-index').textContent = `Chapter ${page + 1} / ${chapters.length}`
    byId('chapter-name').textContent = chapters[page]
    byId('chapter-stars').textContent = `${total} / ${perPage * 3}`
    prev.disabled = page === 0
    next.disabled = page === chapters.length - 1

    const buttons = Array.from({ length: perPage }, (_, i) => {
      const n = start + i + 1
      const earned = stars[n - 1] || 0
      const { label, html } = marker(n)
      const b = document.createElement('button')
      b.dataset.level = String(n)
      b.disabled = n > unlocked
      if (n === level) {
        b.className = 'active'
        b.setAttribute('aria-current', 'step')
      }
      const status = b.disabled ? 'Locked' : `${earned} of 3 stars`
      b.setAttribute('aria-label', [`Level ${n}`, label, status].filter(Boolean).join(', '))
      const rating = b.disabled
        ? icon('lock')
        : icon('sun').repeat(earned) + icon('star-slot').repeat(3 - earned)
      b.innerHTML = `${html}${n}<span class="rating">${rating}</span>`
      b.onclick = () => choose(n)
      return b
    })
    map.replaceChildren(...buttons)
  }

  function turn(delta: number) {
    const target = page + delta
    if (target < 0 || target >= chapters.length) return
    page = target
    draw()
  }
  prev.onclick = () => turn(-1)
  next.onclick = () => turn(1)
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      turn(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }
  draw()
}
