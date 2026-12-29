import { CHAPTER_NAMES, MAX_CAMPAIGN_LEVELS } from '../core/constants';
import { CAMPAIGN_LEVELS } from '../core/levels';
import type { CoreState } from '../core/types';
import type { Progress } from '../main';
import { icon, tagLabels } from './hud';

// Block lettering keeps the wordmark identical across system font stacks.
const letters: Record<string, string> = {
  V: 'M0 0H2V5H4V0H6V6H5V7H4V8H2V7H1V6H0Z',
  O: 'M1 0H5V1H6V7H5V8H1V7H0V1H1ZM2 2V6H4V2Z',
  X: 'M0 0H2V2H4V0H6V3H5V5H6V8H4V6H2V8H0V5H1V3H0Z',
  E: 'M0 0H6V2H2V3H5V5H2V6H6V8H0Z',
  L: 'M0 0H2V6H6V8H0Z',
  G: 'M1 0H6V2H2V6H4V5H3V3H6V8H1V7H0V1H1Z',
  A: 'M1 0H5V1H6V8H4V6H2V8H0V1H1ZM2 2V4H4V2Z',
  T: 'M0 0H6V2H4V8H2V2H0Z',
  B: 'M0 0H5V1H6V3.5H5V4.5H6V7H5V8H0ZM2 1.7V3.2H4V1.7ZM2 4.8V6.3H4V4.8Z',
  I: 'M.5 0H5.5V2H4V6H5.5V8H.5V6H2V2H.5Z',
  Z: 'M0 0H6V3H5V4H4V5H3V6H6V8H0V5H1V4H2V3H3V2H0Z',
};

function word(name: string, transform: string, top: string, mid: string, base: string): string {
  const glyphs = [...name].map((letter, i) =>
    `<path transform="translate(${i * 7} 0)" d="${letters[letter]}"/>`).join('');
  return `<g transform="${transform}" stroke-linejoin="round" fill-rule="evenodd">
    <defs>
      <linearGradient id="color-${name}" x2="0" y2="1">
        <stop stop-color="white"/><stop offset=".1" stop-color="${top}"/>
        <stop offset=".49" stop-color="${mid}"/><stop offset=".5" stop-color="${base}"/>
        <stop offset="1" stop-color="${mid}"/>
      </linearGradient>
      <g id="word-${name}">${glyphs}</g>
    </defs>
    <g stroke="#112d58" stroke-width="1.15" fill="#112d58">
      <use href="#word-${name}" y="1"/><use href="#word-${name}"/>
    </g>
    <use href="#word-${name}" y=".83" fill="${base}"/>
    <use href="#word-${name}" y=".33" stroke="#153465" stroke-width=".4" fill="#153465"/>
    <use href="#word-${name}" fill="url(#color-${name})" stroke="white" stroke-opacity=".65" stroke-width=".16"/>
  </g>`;
}

const logo = `<h1 aria-label="Voxel Gate Blitz">
  <svg viewBox="-2 -2 69 30" aria-hidden="true">
    ${word('VOXEL', 'translate(3 0) scale(1.72 1.63)', '#b2ffff', '#44d9ff', '#1483ea')}
    ${word('GATE', 'translate(0 15.5) scale(1 1.12)', '#fff992', '#ffd338', '#ff8b11')}
    ${word('BLITZ', 'translate(30 15.5) scale(1 1.12)', '#ffbb8c', '#ff6968', '#ea2546')}
    <path fill="white" d="M6 -2l.5 2.4L9 1 6.5 1.5 6 4l-.5-2.5L3 1 5.5.4zm45 15 .5 2.2 2 .4-2 .5L51 18l-.4-1.9-2-.5 2-.5z"/>
  </svg>
</h1>`;

function button(id: string, label: string, color: string, glyph?: Parameters<typeof icon>[0]): string {
  return `<button class="toy ${color}" data-ui-id="${id}">${glyph ? icon(glyph) : ''}${label}</button>`;
}

const levels = button('levels', 'LEVELS', 'milk', 'levels');
const help = button('how-to-play', 'HOW TO PLAY', 'milk', 'help');
const home = button('home', 'MAIN MENU', 'milk');
const infinite = button('endless', 'ENDLESS BLITZ', 'blue', 'endless');
const chapters = Object.values(CHAPTER_NAMES);
const perChapter = MAX_CAMPAIGN_LEVELS / chapters.length;
const choose = `<section class="panel selector" aria-label="Level select">
  <header><h2>LEVELS</h2><span class="star-count" aria-label="Campaign stars"></span></header>
  <div class="chapters" role="group" aria-label="Chapters">
    ${chapters.map((name, index) => {
      // The bundled font only has an em dash for the visible range.
      const range = `${index * perChapter + 1}–${(index + 1) * perChapter}`;
      const label = `Ch.${index + 1} · ${name} (${range})`;
      return `<button data-ui-id="chapter-${index + 1}" aria-label="${label}" title="${label}">
        Ch.${index + 1}<span>${range.replace('–', '—')}</span></button>`;
    }).join('')}
  </div>
  <div class="chapter-banner" aria-live="polite">
    ${icon('bot')}<h3></h3><span class="star-count" aria-label="Chapter stars"></span>
  </div>
  <div class="numbers"></div>
  ${button('back', 'BACK', 'milk', 'next')}
</section>`;

function starCount(stars: string): string {
  const total = [...stars].reduce((sum, star) => sum + Number(star), 0);
  return `${icon('star')}${total} / ${stars.length * 3}`;
}

export function drawLevelSelect(root: HTMLElement, progress: Readonly<Progress>,
                                chapter = Math.ceil(progress.currentLevel / perChapter)): void {
  // Retain the buttons and keyboard focus when paging through chapters.
  if (!root.querySelector('.selector')) root.innerHTML = choose;
  const start = (chapter - 1) * perChapter;
  const { currentLevel, highestUnlockedLevel, starsCompact } = progress;
  root.querySelectorAll('.chapters button').forEach((tab, i) => {
    tab.setAttribute('aria-pressed', String(i === chapter - 1));
  });
  const banner = root.querySelector<HTMLElement>('.chapter-banner')!;
  banner.dataset.chapter = String(chapter);
  banner.querySelector('h3')!.textContent = chapters[chapter - 1];
  banner.querySelector('.star-count')!.innerHTML = starCount(starsCompact.slice(start, start + perChapter));
  root.querySelector('header .star-count')!.innerHTML = starCount(starsCompact);
  root.querySelector('.numbers')!.innerHTML = CAMPAIGN_LEVELS.slice(start, start + perChapter)
    .map(({ level, tag }) => {
      const count = Number(starsCompact[level - 1]);
      const current = level === currentLevel;
      const reached = count > 0 || level <= highestUnlockedLevel;
      const color = current ? 'gold' : reached ? 'blue' : 'milk';
      const badge = tagLabels[tag];
      return `<button class="toy ${color}" data-ui-id="level-${level}" aria-current="${current ? 'step' : 'false'}"
          aria-label="Level ${level} ${badge}, ${count} of 3 stars">
        ${badge ? `<b class="level-tag" data-tag="${tag}">${badge}</b>` : ''}
        ${level}
        <span class="mini-stars" aria-hidden="true">${'<i class="earned">★</i>'.repeat(count)}${'<i></i>'.repeat(3 - count)}</span>
      </button>`;
    }).join('');
}

function defeatHint(s: Readonly<CoreState>): string {
  const hits = s.missedBarrelHpLeft;
  if (hits !== null && hits <= 5 && s.weaponTier === 1) {
    return `Gold barrel was only ${hits} hit${hits === 1 ? '' : 's'} short — aim ${s.missedBarrelSide ?? 'there'} sooner!`;
  }
  if (s.lossReason === 'power_depleted') {
    if (s.lastPowerLossSource === 'gate') {
      return 'Power hit <span class="bolt">⚡</span>0 on a RED gate! Flip red gates blue or take blue first!';
    }
    if (s.lastPowerLossSource === 'wall') {
      return 'Armored wall drained your power to <span class="bolt">⚡</span>0! Upgrade weapon &amp; target weak lanes!';
    }
    return 'Squad power hit <span class="bolt">⚡</span>0! Flip red gates blue &amp; clear armored walls!';
  }
  // The core awards three stars for finishing with at least 18 power.
  if (s.level >= 11 && s.power < 18 && s.gateRows.some(row => row.panels.some(p => p.op !== 'add'))) {
    return 'Stack + gates before ×2 &amp; dodge ÷2 to melt the Boss!';
  }
  if (s.barrelsDestroyed === 0 && s.weaponTier === 1) {
    return 'Blast the gold barrel first to evolve your blaster!';
  }
  if (s.gatesFlipped === 0) {
    return 'Flip red gates blue to boost squad power &amp; drones!';
  }
  const pct = Math.ceil(s.bossRemainingPct);
  if (pct > 25) {
    return `Soda-Bot had ${pct}% left! Prioritize barrels, flip gates &amp; sweep arms!`;
  }
  return `So close — ${pct}% left! Sweep left &amp; right across Soda-Bot<span class="apostrophe">'</span>s outer arms!`;
}

// Draw the combo flame even on WebViews without emoji fonts.
const flame = `<svg aria-hidden="true" viewBox="0 0 24 28"><title>🔥</title>
  <path fill="#ff6430" stroke="#ffd333" stroke-linejoin="round" stroke-width="1.6"
    d="M11 1Q18 5 17 13L20 9Q27 26 12 27Q-4 25 5 9L8 14Q12 9 11 1Z"/>
  <path fill="#ffeb61" d="M13 12Q13 15 8 20Q5 26 12 27Q22 26 13 12Z"/>
</svg>`;

function victory(s: Readonly<CoreState>, previousBest: number): string {
  const rank = s.stars === 3 ? (s.maxCombo >= 200 ? 'S+ BLITZ' : 'S-RANK')
    : s.stars === 2 ? 'A-RANK' : 'B-RANK';
  const delta = s.score - previousBest;
  const next = s.level < s.maxLevels
    ? button('next', 'NEXT LEVEL', 'gold primary', 'next')
    : button('endless', 'ENDLESS BLITZ', 'gold primary', 'endless');
  return `<header>
      <small>${icon('bot')}VOXEL GATE BLITZ · LEVEL ${s.level}</small>
      <h2>VICTORY!<span class="stars" aria-label="${s.stars} stars">${icon('star').repeat(s.stars)}</span></h2>
      <div class="badges">
        <b>${rank}</b>
        ${delta > 0 ? `<b class="record">NEW BEST! +${delta}</b>` : ''}
      </div>
    </header>
    <dl>
      <div class="combo"><dt>MAX COMBO</dt><dd>${flame}${s.maxCombo}</dd></div>
      <div><dt>Score</dt><dd>${s.score}</dd></div>
      <div><dt>Voxels Shattered</dt><dd>${s.voxelsShattered}</dd></div>
      <div><dt>Gates Flipped</dt><dd>${s.gatesFlipped}</dd></div>
    </dl>
    ${next}
    ${s.stars < 3 ? `<p>Collect flipped BLUE gates &amp; clear faster for <span class="mini-stars">${'<i class="earned">★</i>'.repeat(3)}</span>!</p>` : ''}
    <div class="challenge">
      <strong>BEAT MY ${s.maxCombo} COMBO!</strong>
      ${button('share-challenge', 'COPY CHALLENGE', 'blue')}
    </div>
    <footer>${button('replay', 'REPLAY', 'blue', 'restart')}${levels}${home}</footer>`;
}

function panel(s: Readonly<CoreState>): string {
  const stage = s.mode === 'endless' ? `WAVE ${s.endlessWave}` : `LEVEL ${s.level}`;
  const tag = `<small>${stage}</small>`;
  if (s.status === 'paused') return `${tag}<h2>PAUSED</h2>
    ${button('resume', 'RESUME', 'gold primary', 'play')}
    ${button('reset', 'RESTART', 'blue', 'restart')}
    <div class="pair">${levels}${help}</div>${home}`;
  return `${tag}<h2>GO AGAIN!</h2>
    <p>${defeatHint(s)}</p>
    <strong class="score">SCORE · ${s.score}</strong>
    ${button('retry', 'RETRY', 'gold primary', 'restart')}
    <div class="pair">${levels}${help}</div>${home}`;
}

export function drawScreen(root: HTMLElement, s: Readonly<CoreState>, previousBest: number): void {
  if (s.status === 'title') {
    root.innerHTML = `<section class="title">
      <div class="brand">${logo}<p>Flip gates. Blast Soda-Bot!</p></div>
      <div class="launch">
        ${button('play', 'PLAY', 'gold primary', 'play')}
        ${infinite}
        <div class="pair">${levels}${help}</div>
      </div>
    </section>`;
  } else if (s.status === 'playing') {
    root.replaceChildren();
  } else if (s.status === 'won') {
    root.innerHTML = `<section class="panel victory">${victory(s, previousBest)}</section>`;
  } else {
    root.innerHTML = `<section class="panel">${panel(s)}</section>`;
  }
}
