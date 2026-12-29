import type { GameSimulation } from './core/simulation';
import { maxLevels } from './core/board';
export type Panel = 'help' | 'levels' | 'won' | 'lost';
const star = (x: number, y: number, r: number, color = '#ff4d55') =>
  `<g transform="translate(${x} ${y}) scale(${r / 20})">
    <path d="M0 -19 Q2 -20 7 -10 L19 -7 Q22 -5 13 5 L13 17 Q12 20 0 14 L-12 18 Q-15 18 -13 5 L-20 -5 Q-21 -8 -7 -10Z" fill="${color}" stroke="#b56423" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-12 -6 L-5 -8 0 -16" fill="none" stroke="#fff6ce" stroke-width="2" stroke-linecap="round"/>
    <path d="M-4 -3h.01 M4 -3h.01 M-4 4h.01 M4 4h.01" stroke="#9e3c19" stroke-linecap="round" stroke-width="4"/>
  </g>`;
function tray(x: number, n: number) {
  return (
    `<circle cx="${x}" cy="31" r="25" fill="#ffca86" stroke="#af5f24" stroke-width="3"/>` +
    Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3,
        u = x + 14 * Math.sin(a),
        v = 31 - 14 * Math.cos(a);
      return i < n ? star(u, v, 7) : `<circle cx="${u}" cy="${v}" r="5" fill="#aa5723"/>`;
    }).join('')
  );
}
const arrow =
  '<path d="M48 32 Q64 4 78 28 L73 20 M78 28 L67 28" fill="none" stroke="#267dd9" stroke-width="4" stroke-linecap="round"/>';
const rules = [
  [
    star(26, 33, 16) +
      star(63, 22, 17) +
      star(100, 33, 16) +
      '<path d="M28 51 Q62 64 96 51 L84 49 M96 51 L90 59" fill="none" stroke="#3388e2" stroke-width="4" stroke-linecap="round"/>',
    '1. Find three',
    'Swipe or shake to uncover toys. Tap three alike, or match the pictures in your scoop.',
  ],
  [
    tray(30, 3) + tray(96, 3) + arrow,
    '2. Drop beside a match',
    'Drag the scoop or tap an empty tray. Matching toys jump across shared edges. Gold lines show where.',
  ],
  [
    tray(31, 6) +
      arrow +
      '<rect x="82" y="20" width="35" height="33" rx="4" fill="#f74a51" stroke="#9e3433" stroke-width="2"/><path d="M80 28H120 M100 19V53 M100 19 C72 17 94 -6 100 19 C130 17 104 -6 100 19" stroke="#ffce32" stroke-width="7" fill="none"/>',
    '3. Ship all your gifts',
    'Six alike ship a box. Reach the gift target before space or turns run out. Undo rescues a bad drop.',
  ],
  [
    '<circle cx="21" cy="32" r="18" fill="#b3ecff" stroke="#37aeeb" stroke-width="2"/>' +
      star(21, 32, 12) +
      '<rect x="47" y="14" width="32" height="36" rx="9" fill="#f49a42"/><path d="M48 31H79 M63 15V50" stroke="#ec3451" stroke-width="8"/><circle cx="104" cy="32" r="18" fill="#6550a9"/><text x="104" y="41" text-anchor="middle" fill="white" font-size="26">?</text>',
    '4. Special deliveries',
    'Pick bubbles first. Ship beside locks or lids. Featured toys score double. Levels 18–20 refill on a clear table.',
  ],
];
function button(id: string, label: string, cls = '') {
  return `<button data-id="${id}" class="${cls}">${label}</button>`;
}
const close = '<button class="close" data-id="close" aria-label="Close">×</button>';
export function panel(page: Panel, s: GameSimulation, unlocked: number, resumeLevel?: number) {
  const b = s.board;
  const title = (word: string) => '<h1 id="heading">' + word + '</h1>';
  if (page === 'help') {
    return (
      title('How to Play') +
      close +
      '<div class="cards">' +
      rules
        .map(
          ([drawing, label, caption]) =>
            `<article><svg viewBox="0 0 126 64" aria-hidden="true">${drawing}</svg><h2>${label}</h2><p>${caption}</p></article>`,
        )
        .join('') +
      '</div><nav>' +
      (resumeLevel
        ? button('return', 'Back to Level ' + resumeLevel)
        : button('tutorial', 'Replay Tutorial')) +
      button('resume', 'Resume', 'ok') +
      '</nav>' +
      (b.level > 1
        ? '<p class="note">Skip or finish the tutorial to resume Level ' + b.level + '.</p>'
        : resumeLevel
          ? ''
          : '<p class="note">Replaying restarts Level 1.</p>')
    );
  }
  if (page === 'levels') {
    return (
      title('Choose a Level') +
      close +
      '<div class="levels">' +
      Array.from(
        { length: maxLevels },
        (_, i) =>
          `<button data-id="level-${i + 1}" class="${i + 1 === b.level ? 'ok' : ''}" ${i >= unlocked ? 'disabled' : ''}>${i + 1}</button>`,
      ).join('') +
      '</div><nav>' +
      button('retry', 'Restart Level') +
      button('resume', 'Resume', 'ok') +
      '</nav>'
    );
  }
  if (page === 'won') {
    const medals = [0, 1, 2]
      .map(
        (i) =>
          '<svg viewBox="0 0 46 52">' + star(23, 24, 21, i < s.stars ? '#ffda30' : '#d5bea5') + '</svg>',
      )
      .join('');
    return (
      title(b.level === maxLevels ? 'Parade Complete!' : 'Packed & Sent!') +
      '<div class="medals">' +
      medals +
      '</div>' +
      `<p class="score">Level ${b.level} · ${b.packed} boxes · ${s.score} pts</p><nav>` +
      button('retry', 'Replay') +
      (resumeLevel
        ? button('return', 'Resume Level ' + resumeLevel, 'ok')
        : button('next', b.level === maxLevels ? 'Play Again' : 'Next Level', 'ok')) +
      '</nav>'
    );
  }
  return (
    title(
      b.limit && b.moves === b.limit
        ? 'Out of Turns!'
        : b.stock.every((n) => n < 3)
          ? 'Out of Matches!'
          : 'No Space Left!',
    ) +
    `<p class="score">${b.packed} of ${b.goal} boxes shipped</p><p>Drop next to a matching tray.<br>Look for the gold line.</p><nav>` +
    button('back', 'Undo Drop') +
    (resumeLevel
      ? button('return', 'Resume Level ' + resumeLevel, 'ok')
      : button('retry', 'Try Again', 'ok')) +
    '</nav>'
  );
}
