import type { GameSimulation } from './core/simulation';
import { choices, maxLevels, names, order, route } from './core/board';
import { chapter, chapters, badge } from './core/levels';
import { starsAt } from './progress';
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
    'Tap three alike or match your scoop. Swipe to stir. Pick bubbles first.',
  ],
  [
    tray(30, 3) + tray(96, 3) + arrow,
    '2. Drop beside a match',
    'Drag or tap an empty tray. Toys jump along gold lines to matching neighbors. Plan for NEXT.',
  ],
  [
    tray(31, 6) +
      arrow +
      '<rect x="82" y="20" width="35" height="33" rx="4" fill="#f74a51" stroke="#9e3433" stroke-width="2"/><path d="M80 28H120 M100 19V53 M100 19 C72 17 94 -6 100 19 C130 17 104 -6 100 19" stroke="#ffce32" stroke-width="7" fill="none"/>',
    '3. Ship all your gifts',
    'Six alike ship a box. Clear each wave before turns or space run out. Undo a bad drop.',
  ],
  [
    '<circle cx="21" cy="32" r="18" fill="#b3ecff" stroke="#37aeeb" stroke-width="2"/>' +
      star(21, 32, 12) +
      '<rect x="47" y="14" width="32" height="36" rx="9" fill="#f49a42"/><path d="M48 31H79 M63 15V50" stroke="#ec3451" stroke-width="8"/><circle cx="104" cy="32" r="18" fill="#6550a9"/><text x="104" y="41" text-anchor="middle" fill="white" font-size="26">?</text>',
    '4. Special deliveries',
    'Ship beside a lock or lid to open it. Featured toys pay double. Chain within 8s for up to ×5.',
  ],
];
function button(id: string, label: string, cls = '') {
  return `<button data-id="${id}" class="${cls}">${label}</button>`;
}
const close = '<button class="close" data-id="close" aria-label="Close">×</button>';
function review(s: GameSimulation) {
  const positions = [
    'top left',
    'top center',
    'top right',
    'middle left',
    'center',
    'middle right',
    'bottom left',
    'bottom center',
    'bottom right',
  ];
  // Point back to the first missed shipment rather than the final symptom.
  for (const [i, turn] of s.history.entries()) {
    const b = turn.board,
      after = s.history[i + 1]?.board ?? s.board;
    const mixed = new Set(order(b)).size;
    const gain = after.packed - b.packed;
    if (gain >= Math.max(mixed, 1) && (i + 1 === s.history.length || route(after))) continue;
    const fix = route(b);
    if (!fix) continue;
    const kind = names[fix.move.hand[0]].toLowerCase();
    const what = mixed > 1 ? 'the mix' : 'three ' + kind + 's';
    return 'On turn ' + (i + 1) + ', drop ' + what + ' at ' + positions[fix.move.cell] + '.';
  }
  if (s.board.hidden.length) return 'Ship next to a purple lid to uncover its toys.';
  if (s.board.locks.length) return 'Ship next to a ribbon to open another space.';
  return 'Save a shared edge for the next mixed scoop.';
}
export function panel(
  page: Panel,
  s: GameSimulation,
  unlocked: number,
  resumeLevel?: number,
  browsing = chapter(s.board.level),
  runSeconds = 0,
) {
  const b = s.board;
  const title = (word: string) => '<h1 id="heading">' + word + '</h1>';
  if (page === 'help') {
    return (
      title('How to Play') +
      '<div class="ruleTags">5 chapters · 50 levels <b class="HARD">HARD</b> <b class="BONUS">BONUS</b> <b class="BOSS">BOSS</b></div>' +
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
    const numbers = Array.from({ length: 10 }, (_, i) => browsing * 10 + i + 1);
    const total = numbers.reduce((sum, n) => sum + starsAt(n), 0);
    const tabs = chapters
      .map(
        (name, i) =>
          `<button aria-label="Chapter ${i + 1} · ${name}" data-id="chapter-${i}" class="${browsing === i ? 'ok' : ''}">${i + 1}</button>`,
      )
      .join('');
    const tiles = numbers
      .map((n) => {
        const mark = badge(n);
        const score = starsAt(n);
        const stars = [0, 1, 2]
          .map((i) => star(10 + i * 18, 10, 8, i < score ? '#ffe13f' : '#d2c5b5'))
          .join('');
        return `<button aria-label="Level ${n} ${mark} · ${score} stars" data-id="level-${n}" class="${n === b.level ? 'ok' : ''}" ${n > unlocked ? 'disabled' : ''}>
        ${mark ? '<b class="' + mark + '">' + mark + '</b>' : ''}
        ${n}<svg viewBox="0 0 56 20">${stars}</svg></button>`;
      })
      .join('');
    return (
      title('Parade Map') +
      close +
      '<div class="tabs">' +
      tabs +
      '</div><section>' +
      '<h2>' +
      chapters[browsing] +
      '</h2><span><svg viewBox="0 0 22 22">' +
      star(11, 11, 10, '#ffdb24') +
      '</svg>' +
      total +
      ' / 30</span></section>' +
      '<div class="levels">' +
      tiles +
      '</div><nav>' +
      button('retry', 'Restart Level') +
      button('resume', 'Resume', 'ok') +
      '</nav>'
    );
  }
  if (page === 'won') {
    const peak = s.bestDrop.shipments.length;
    const medals = [0, 1, 2]
      .map(
        (i) => '<svg viewBox="0 0 46 52">' + star(23, 24, 21, i < s.stars ? '#ffda30' : '#d5bea5') + '</svg>',
      )
      .join('');
    return (
      '<div class="brand">PINWHEEL PACK JAM  ·  LV ' + b.level + '</div>' +
      title(
        b.level === maxLevels
          ? 'Parade Complete!'
          : badge(b.level) === 'BOSS'
            ? 'Chapter Complete!'
            : badge(b.level) === 'HARD'
              ? 'Hard Level Cleared!'
              : peak >= 3 ? 'Triple Drop!' : peak === 2 ? 'Double Drop!' : 'Packed & Sent!',
      ) +
      '<div class="medals">' +
      medals +
      '</div>' +
      '<div class="result"><div class="route"></div><div class="record">' +
      `<div class="best">${peak} ${peak === 1 ? 'box' : 'boxes'} in 1 drop</div>` +
      `<div class="challenge">Beat my ${runSeconds.toFixed(1)}s!</div>` +
      `<div class="tally">${b.packed} boxes · ${b.moves} ${b.moves === 1 ? 'drop' : 'drops'} · ${s.score} pts</div>` +
      '</div></div>' +
      (s.stars < 3 ? '<p>For three stars, save a turn or finish with a combo.</p>' : '') +
      '<nav>' +
      button('retry', 'Replay') +
      (resumeLevel
        ? button('return', 'Resume Level ' + resumeLevel, 'ok')
        : button(
            'next',
            b.level === maxLevels ? 'Play Again' : badge(b.level) === 'BOSS' ? 'Next Chapter'
              : b.level === 1 ? 'Next · Go Triple!' : b.level === 2 ? 'Next · 4 Turns' : 'Next Level',
            'ok',
          )) +
      '</nav>'
    );
  }
  return (
    title(
      b.limit && b.moves === b.limit
        ? 'Out of Turns!'
        : !choices(b).length
          ? 'Out of Matches!'
          : 'No Space Left!',
    ) +
    `<p class="score">${b.packed} of ${b.goal} boxes shipped</p><p>${review(s)}</p><nav>` +
    button('back', 'Undo Drop') +
    (resumeLevel
      ? button('return', 'Resume Level ' + resumeLevel, 'ok')
      : button('retry', 'Try Again', 'ok')) +
    '</nav>'
  );
}
