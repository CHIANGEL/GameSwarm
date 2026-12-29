import { CHAPTERS, badge as waveBadge } from './core/levels'

export function renderAlbum(level: number, stars: number[], onPick: (level: number) => void): void {
  const waves = document.getElementById('waves')!
  const chapters = waves.querySelector('#chapters')!
  const grid = waves.querySelector('#grid')!
  const size = 10

  function show(page: number) {
    const offset = page * size
    const total = stars.slice(offset, offset + size).reduce((sum, n) => sum + n, 0)
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === page)))
    waves.querySelector('#chapter')!.textContent = `Ch. ${page + 1} · ${CHAPTERS[page]}`
    const earned = waves.querySelector('#chapter-stars')!
    earned.setAttribute('aria-label', `${total} of ${size * 3} stars`)
    earned.textContent = `${total} / ${size * 3}`

    grid.replaceChildren()
    for (let i = 1; i <= size; i++) {
      const n = offset + i
      const count = stars[n - 1] ?? 0
      const badge = waveBadge(n)
      const button = document.createElement('button')
      button.dataset.level = String(n)
      button.classList.toggle('done', count > 0)
      button.classList.toggle('active', level === n)
      if (level === n) button.setAttribute('aria-current', 'step')
      button.setAttribute('aria-label', `Wave ${n}${badge ? ', ' + badge : ''}, ${count} of 3 stars`)
      button.textContent = String(n)
      if (badge) {
        button.dataset.badge = badge
        const tag = document.createElement('span')
        tag.className = 'badge'
        tag.textContent = badge
        button.append(tag)
      }
      const rating = document.createElement('span')
      rating.className = 'rating'
      for (let j = 0; j < 3; j++) {
        const star = document.createElement('i')
        if (j >= count) star.className = 'empty'
        rating.append(star)
      }
      button.append(rating)
      button.onclick = () => onPick(n)
      grid.append(button)
    }
  }

  const tabs = CHAPTERS.map((title, page) => {
    const tab = document.createElement('button')
    tab.dataset.chapter = String(page + 1)
    tab.textContent = `${page * size + 1}–${(page + 1) * size}`
    tab.setAttribute('aria-label', `Chapter ${page + 1}, ${title}, waves ${tab.textContent}`)
    tab.onclick = () => show(page)
    return tab
  })
  chapters.replaceChildren(...tabs)
  show(Math.max(0, Math.min(tabs.length - 1, Math.floor((level - 1) / size))))
}
