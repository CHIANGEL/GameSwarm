import { LEVELS } from '../core/levels';
import { bossTarget, finishingShot } from '../core/simulation';
import { CHAPTERS, WEAPON_BADGE_LABELS, type CoreState, type InteractiveTarget, type LevelFlowTag } from '../core/types';
import type { Progress } from '../main';
import type { ThreeGameRenderer } from '../render/threeRenderer';

// Compact sign lettering. Some embedded browsers have no system fonts at all.
// A shared set of outlines keeps the cap height and touch layouts deterministic.
const glyphs: Record<string, [number, string]> = {
  A: [12, 'M0 16 3 0H9L12 16H8L7.5 13H4.5L4 16ZM5 10H7L6 3Z'],
  B: [11, 'M0 0H7Q11 0 10.7 5Q10.7 7 9 7.7Q11 8 11 11Q11 16 7 16H0ZM4 3V6.5H5.3Q7 6.5 7 4.7T5 3ZM4 9.3V13H5Q7 13 7 11.2T5 9.3Z'],
  C: [11, 'M11 6H7V4.5Q7 3 5.5 3T4 4.5V11.5Q4 13 5.5 13T7 11.5V10H11V12Q11 16 6 16H5Q0 16 0 11V5Q0 0 5 0H6Q11 0 11 4Z'],
  D: [11, 'M0 0H6Q11 0 11 5V11Q11 16 6 16H0ZM4 3.2V12.8H5Q7 12.8 7 11V5Q7 3.2 5 3.2Z'],
  E: [10, 'M0 0H10V3.4H4V6.2H9V9.6H4V12.6H10V16H0Z'],
  F: [10, 'M0 0H10V3.5H4V6.5H9V10H4V16H0Z'],
  G: [11, 'M11 5.5H7V4.5Q7 3 5.5 3T4 4.5V11Q4 13 5.5 13T7 11V10H5.5V7H11V16H8.5L8 14.7Q7 16 4.5 16Q0 16 0 11V5Q0 0 5 0H6Q11 0 11 4Z'],
  H: [11, 'M0 0H4V6H7V0H11V16H7V9.5H4V16H0Z'],
  I: [4, 'M0 0H4V16H0Z'],
  J: [10, 'M6 0H10V11Q10 16 5 16T0 11V9H3.5V11Q3.5 13 4.8 13T6 11Z'],
  K: [12, 'M0 0H4V6L7.5 0H12L7.6 7 12 16H7.5L5 10 4 11.5V16H0Z'],
  L: [9, 'M0 0H4V12.5H9V16H0Z'],
  M: [14, 'M0 0H5L7 8 9 0H14V16H10.5V6L8.4 16H5.6L3.5 6V16H0Z'],
  N: [11, 'M0 0H4L7.5 8.6V0H11V16H7L3.5 7.6V16H0Z'],
  O: [11, 'M0 5Q0 0 5 0H6Q11 0 11 5V11Q11 16 6 16H5Q0 16 0 11ZM4 5V11Q4 13 5.5 13T7 11V5Q7 3 5.5 3T4 5Z'],
  P: [11, 'M0 0H6Q11 0 11 5T6 10H4V16H0ZM4 3V7H5Q7 7 7 5T5 3Z'],
  Q: [12, 'M0 5Q0 0 5.5 0T11 5V11Q11 12 10.5 13L12 14.5 10 17 8 15.6Q7 16 5.5 16Q0 16 0 11ZM4 5V11Q4 13 6 13L5 11.8 6.6 10 7.2 10.6V5Q7.2 3 5.6 3T4 5Z'],
  R: [11, 'M0 0H6Q11 0 11 5Q11 8 8.6 9.2L11.4 16H7L5 10H4V16H0ZM4 3V7H5Q7 7 7 5T5 3Z'],
  S: [11, 'M11 5H7.2Q7.2 3 5.5 3Q4 3 4 4.2Q4 5.3 7 6.5Q11 8 11 11.3Q11 16 5.5 16T0 10.7H3.9Q4 13 5.6 13Q7 13 7 11.7Q7 10.5 4.3 9.4Q0 7.7 0 4.5Q0 0 5.5 0T11 5Z'],
  T: [11, 'M0 0H11V3.5H7.5V16H3.5V3.5H0Z'],
  U: [11, 'M0 0H4V11Q4 13 5.5 13T7 11V0H11V11Q11 16 5.5 16T0 11Z'],
  V: [12, 'M0 0H4L6 11.5 8 0H12L9 16H3Z'],
  W: [16, 'M0 0H4L5 10 6.5 0H9.5L11 10 12 0H16L13.6 16H9.3L8 8 6.7 16H2.4Z'],
  X: [12, 'M0 0H4.3L6 4.7 7.7 0H12L8.4 8 12 16H7.6L6 11.5 4.4 16H0L3.6 8Z'],
  Y: [12, 'M0 0H4L6 6 8 0H12L8 10V16H4V10Z'],
  Z: [10, 'M0 0H10V3L4.4 12.5H10V16H0V13L5.7 3.5H0Z'],
  '0': [11, 'M0 5Q0 0 5.5 0T11 5V11Q11 16 5.5 16T0 11ZM4 5V11Q4 13 5.5 13T7 11V5Q7 3 5.5 3T4 5Z'],
  '1': [8, 'M0 2 4 0H7V16H3V5L0 6Z'],
  '2': [11, 'M0 5Q0 0 5.5 0T11 4.5Q11 7 8 9.4L4.6 12.6H11V16H0V13Q0 11 4 8Q7 5.5 7 4.5Q7 3 5.5 3T4 5.5H0Z'],
  '3': [11, 'M0 5Q0 0 5.5 0T11 4.4Q11 7 8.5 7.8Q11 8.6 11 11.3Q11 16 5.5 16T0 10.9H4Q4 13 5.5 13T7 11Q7 9.3 5 9.3H3.5V6.4H5Q7 6.4 7 4.6Q7 3 5.5 3T4 5Z'],
  '4': [12, 'M0 10 5 0H10V9H12V12H10V16H6V12H0ZM3.6 9H6.4V3.5Z'],
  '5': [11, 'M.5 0H10.5V3.5H4V6Q5 5 7 5Q11 5 11 10.5T5.5 16T0 11H4Q4 13 5.5 13T7 10.5Q7 8 5.6 8Q4 8 4 9.4H0Z'],
  '6': [11, 'M11 4.5H7Q7 3 5.5 3T4 5V7Q5 5.7 7 5.7Q11 5.7 11 10.5Q11 16 5.5 16T0 11V5Q0 0 5.5 0T11 4.5ZM4 11Q4 13 5.5 13T7 11T5.5 9T4 11Z'],
  '7': [10, 'M0 0H10V3L5 16H.5L6 3.4H0Z'],
  '8': [11, 'M0 4Q0 0 5.5 0T11 4Q11 7 9 7.8Q11 8.8 11 11.6Q11 16 5.5 16T0 11.6Q0 9 2 7.8Q0 6.8 0 4ZM4 4.6Q4 6.4 5.5 6.4T7 4.6T5.5 2.8T4 4.6ZM4 11.2Q4 13.2 5.5 13.2T7 11.2T5.5 9.2T4 11.2Z'],
  '9': [11, 'M0 11.5H4Q4 13 5.5 13T7 11V9Q6 10.3 4 10.3Q0 10.3 0 5.5Q0 0 5.5 0T11 5V11Q11 16 5.5 16T0 11.5ZM4 5Q4 7 5.5 7T7 5T5.5 3T4 5Z'],
  '&': [13, 'M12.7 7 11 12 13 14 10 16.5 8.5 15Q7 16 4.5 16Q0 16 0 12Q0 9 3 7Q1 5 1 3.6Q1 0 5.6 0T10 3.5Q10 5.5 7 7.5L8.6 9.4 9.5 7ZM5.1 10Q2 13 5.2 13L6.6 12.5ZM5.2 5.3Q8 2.6 5.6 2.6Q3.9 2.6 5.2 5.3Z'],
  '!': [4, 'M0 0H4L3.6 11H.4ZM0 12.4H4V16H0Z'],
  '?': [10, 'M0 5Q0 0 5 0T10 4Q10 6.5 7.5 8.3Q6.5 9 6.5 11H3Q3 8 4.6 6.8Q6.5 5 6.5 4.3Q6.5 3 5 3T3.6 5Z M3 12.5H7V16H3Z'],
  '/': [8, 'M0 17 5 -1H8L3 17Z'],
  '+': [11, 'M0 6.5H4V2.5H7V6.5H11V9.5H7V13.5H4V9.5H0Z'],
  '=': [11, 'M0 4H11V7H0ZM0 9H11V12H0Z'],
  '-': [8, 'M0 6H8V9.5H0Z'],
  '—': [13, 'M0 7H13V9.5H0Z'],
  '.': [4, 'M0 12H4V16H0Z'],
  ',': [4, 'M0 11H4V15L1 17H0L1 15H0Z'],
  '(': [6, 'M6 0Q1 8 6 16H2Q-2 8 2 0Z'],
  ')': [6, 'M0 0Q5 8 0 16H4Q8 8 4 0Z'],
  '·': [4, 'M0 6H4V10H0Z'],
  '•': [5, 'M0 5.5H5V10.5H0Z'],
  '←': [14, 'M0 8 7 1V6H14V10H7V15Z'],
  '→': [14, 'M14 8 7 1V6H0V10H7V15Z'],
};

const art = (id: string, x = 0, y = 0, scale = 1) =>
  `<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;
const icon = (name: string, box = 48) =>
  `<svg class="icon" viewBox="0 0 ${box} ${box}" aria-hidden="true">${art(name)}</svg>`;

function lettering(text: string) {
  let width = 0;
  let paths = '';
  for (const char of text.toUpperCase()) {
    const glyph = glyphs[char];
    if (glyph) paths += `<use x="${width}" href="#char${char.charCodeAt(0)}"/>`;
    width += glyph ? glyph[0] + 1.5 : 4.8;
  }
  return { paths, width: width - 1.5 };
}

function label(text: string) {
  const { width, paths } = lettering(text);
  const drawing = `<svg aria-hidden="true" viewBox="-1 -1 ${width + 2} 18" style="width:${(width + 2) / 16}em">${paths}</svg>`;
  return `<span class="copy"><span class="sr">${text.replaceAll('&', '&amp;')}</span>${drawing}</span>`;
}

// The same labels fit on two lines when the top row shares space with the controls.
function badge(text: string) {
  return `<span class="badge">${text.split(' ').map(label).join(' ')}</span>`;
}

const flowNames: Record<LevelFlowTag, string> = {
  intro: '', standard: '', hard: 'HARD', relief: 'BONUS', boss: 'BOSS',
};

function flowBadge(tag: LevelFlowTag) {
  const name = flowNames[tag];
  return name ? `<span class="flow-tag ${tag}">${tag === 'boss' ? icon('crown') : ''}${label(name)}</span>` : '';
}

function sign(text: string, x: number, y: number, w: number, h: number, fill: string, stroke = 'none', line = 0) {
  const { width, paths } = lettering(text);
  return `<g transform="translate(${x - w / 2} ${y}) scale(${w / width} ${h / 16})"
    fill="${fill}" stroke="${stroke}" stroke-linejoin="round" stroke-width="${line}">${paths}</g>`;
}

const letters = Object.entries(glyphs).map(([c, [, d]]) =>
  `<path id="char${c.charCodeAt(0)}" fill-rule="evenodd" d="${d}"/>`).join('');

const ink = '#2f1d12';
const symbols = `<svg width="0" height="0" class="library" aria-hidden="true"><defs>
  ${letters}
  <linearGradient id="sun" x2="0" y2="1">
    <stop stop-color="#ffffcf"/><stop offset=".4" stop-color="#ffe264"/>
    <stop offset=".52" stop-color="#ffc126"/><stop offset="1" stop-color="#f6790d"/>
  </linearGradient>
  <linearGradient id="steel" x2="0" y2="1">
    <stop stop-color="#fff"/><stop offset=".4" stop-color="#acc5d6"/>
    <stop offset=".6" stop-color="#647490"/><stop offset="1" stop-color="#384565"/>
  </linearGradient>
  <linearGradient id="brass">
    <stop stop-color="#d76d1b"/><stop offset=".25" stop-color="#ffce53"/><stop offset=".4" stop-color="#fffca5"/>
    <stop offset=".6" stop-color="#ffcf37"/><stop offset=".94" stop-color="#d97015"/><stop offset="1" stop-color="#ffc142"/>
  </linearGradient>
  <linearGradient id="blue" x2="0" y2="1">
    <stop stop-color="#baf6ff"/><stop offset=".4" stop-color="#3aaeff"/><stop offset="1" stop-color="#1248b1"/>
  </linearGradient>
  <radialGradient id="emerald">
    <stop stop-color="#bdff9c"/><stop offset=".65" stop-color="#50ef95" stop-opacity=".8"/>
    <stop offset="1" stop-color="#24d181" stop-opacity="0"/>
  </radialGradient>
  <g stroke="${ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <path id="crown" fill="currentColor" d="M2 11 14 20 24 4 34 20 46 11 41 34H7ZM7 37H41V43H7Z"/>
    <g id="gold-star" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round">
      <path fill="url(#sun)" d="M24 3 31 16 46 18 35 29 37 44 24 37 11 44 13 29 2 18 17 16Z"/>
      <path fill="none" stroke="#fffbc6" d="M10 21 19 19 24 10 29 19"/>
    </g>
    <g id="shell" stroke="#622f0c" stroke-width="1.2">
      <rect x="2" y="2" width="16" height="32" rx="4" fill="url(#brass)"/>
      <ellipse cx="10" cy="4" rx="7.7" ry="3.2" fill="#ffdc66"/>
      <ellipse cx="9" cy="3.5" rx="5.5" ry="1.6" stroke="none" fill="#fffac3"/>
      <path d="M2 27Q10 30 18 27V30Q10 33 2 30Z" fill="#cc7311"/>
      <rect x="1" y="31" width="18" height="4" rx="1.7" fill="url(#brass)"/>
      <path d="M6 10V24" stroke="#fffdc0" stroke-width="2"/>
    </g>
    <g id="shield" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round">
      <path d="M24 2Q34 9 44 9Q44 35 24 46Q4 36 4 9Q15 9 24 2Z" fill="url(#sun)"/>
      <path d="M24 9 38 14Q37 30 24 39Q11 30 10 14Z" fill="url(#blue)" stroke-width="1.7"/>
      <path d="M25 12 17 26H23L21 35 31 21H25Z" fill="#fff6bd" stroke="none"/>
    </g>
    <g id="broken" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round">
      <path fill="#a78b71" d="M23 3 19 19 25 21 17 41Q5 31 4 9ZM32 6 44 9Q43 34 24 45L33 17 27 15Z"/>
    </g>
    <g id="pistol" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round" transform="rotate(-21 24 24)">
      <path fill="#be662c" d="M12 20Q9 28 0 34L7 40Q17 36 19 26H28V19Z"/>
      <path fill="url(#steel)" d="M9 11H15L16 15H40V12H46V23H30L28 27H11L8 24 4 23V17L10 16Z"/>
      <rect x="14" y="12" width="14" height="15" rx="4" fill="url(#brass)"/>
      <path stroke-width="2" d="M18 16V22M24 16V22M32 19H42"/>
    </g>
    <g id="shotgun" stroke="${ink}" stroke-width="2.1" stroke-linejoin="round" transform="rotate(-26 24 24)">
      <path fill="#be662c" d="M10 19 0 26 2 36 16 29 28 30 26 21Z"/>
      <rect x="14" y="12" width="34" height="9" rx="3" fill="url(#steel)"/>
      <rect x="16" y="21" width="32" height="9" rx="3" fill="url(#steel)"/>
      <path fill="url(#sun)" d="M12 13H25V30H12ZM36 12H41V30H36Z"/>
      <circle cx="17" cy="21" r="2" fill="#fdf0cd"/>
    </g>
    <g id="saw" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round">
      <path fill="url(#steel)" d="M14 27 8 20 14 18 12 10 20 11 23 3 28 8 36 4 37 11 46 12 42 20 47 25 39 28 40 35 32 34 26 41 23 33 14 35Z"/>
      <circle cx="27" cy="21" r="9" fill="url(#brass)"/>
      <path fill="url(#steel)" d="M1 33 25 17Q34 16 31 25L8 44H2Z"/>
      <path fill="none" stroke="#ffcc36" stroke-width="3" d="M8 34 12 37M14 30 18 33M20 26 24 29"/>
    </g>
    <g id="laser" stroke="${ink}" stroke-width="2" stroke-linejoin="round" transform="rotate(-24 24 24)">
      <path fill="url(#brass)" d="M8 26H19L25 40H7Z"/>
      <rect x="3" y="14" width="43" height="15" rx="6" fill="#64faff"/>
      <rect x="2" y="9" width="16" height="25" rx="6" fill="url(#steel)"/>
      <path fill="url(#brass)" d="M20 11H25V32H20ZM29 11H34V32H29ZM38 12H42V31H38Z"/>
      <circle cx="10" cy="21" r="5" fill="#64faff"/>
    </g>
    <g id="buggy" stroke="#212334" stroke-width="2" stroke-linejoin="round">
      <path fill="#262b3b" d="M4 20H15V37H4ZM33 20H44V37H33Z"/>
      <path fill="#f9fdff" d="M1 19 9 17 17 10H32L38 20 46 21 45 30H3Z"/>
      <path fill="url(#blue)" d="M12 18 18 12H23V19ZM26 12H31L35 19H26Z"/>
      <path fill="#4271bd" d="M12 24 39 25 36 30H11Z"/>
      <circle cx="11" cy="31" r="6.7" fill="#fff"/><circle cx="37" cy="31" r="6.7" fill="#fff"/>
      <path stroke-width="5.8" stroke-linecap="round" d="M11 31h.1M37 31h.1"/>
    </g>
    <g id="flag" stroke="#222330" stroke-width="2.4" stroke-linejoin="round" transform="rotate(15 24 24)">
      <path fill="#fff" d="M8 3H13V44H8ZM13 6Q20 2 29 5T45 5V28Q37 31 29 28T13 29Z"/>
      <path stroke="none" fill="#222330" d="M13 6L21 4V12L13 14ZM29 5L37 6V14L29 13ZM21 12L29 13V20L21 19ZM37 14L45 13V21L37 22ZM13 21L21 19V27L13 29ZM29 20L37 22V29L29 28Z"/>
    </g>
    <g id="zombie" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round">
      <path fill="#98c93c" d="M5 23Q4 7 24 7T43 23L40 36 35 37 34 44H14L13 38 7 36Z"/>
      <circle cx="15.5" cy="25" r="7" fill="#fffab7"/><circle cx="32.5" cy="24" r="7" fill="#fffab7"/>
      <path d="M17 24h.2M30 25h.2" stroke-width="5" stroke-linecap="round"/>
      <path fill="#742e24" d="M17 35H30L28 41 16 39Z"/>
      <path d="M20 35V38M26 38V40" stroke="#fffbe4"/>
      <path fill="#bf6637" d="M3 10 11 12 14 3 32 2 36 10 45 8Q43 19 23 17T3 10Z"/>
      <path fill="#ffd348" d="M21 12 24 8 27 12 24 15Z"/>
    </g>
    <g id="gate" stroke="#1d324f" stroke-width="3" stroke-linejoin="round">
      <path fill="url(#blue)" d="M2 45V11L10 3H38L46 11V45H38V15L34 11H14L10 15V45Z"/>
      <path stroke="#a5fbff" stroke-width="3" fill="none" d="M6 38V15M42 38V15M15 7H33M16 25L24 18 32 25M16 35L24 28 32 35"/>
    </g>
    <g id="weapon-chest" stroke="#45220f" stroke-width="1.8" stroke-linejoin="round">
      <g stroke="none">
        <ellipse cx="24" cy="20" rx="25" ry="20" fill="url(#emerald)"/>
        <path fill="#7affab" d="M5 30Q-1 25 3 18T6 7Q11 12 8 18T12 26ZM35 19Q43 16 40 5Q47 9 45 16T45 26Z"/>
        <path fill="#caffb7" d="M13 15Q10 10 16 5L16 1Q21 6 18 10L20 16ZM31 14Q28 10 33 3Q32 9 36 10L35 17Z"/>
      </g>
      <path fill="#9f4c22" d="M5 18H43V43H5Z"/>
      <path fill="#da8435" d="M3 19 9 11H39L45 19V26H3Z"/>
      <path fill="none" d="M4 19H44M5 33H43M16 11 13 19M32 11 35 19"/>
      <path fill="url(#sun)" d="M3 20 9 11H15L10 20V26H3ZM45 20 39 11H33L38 20V26H45ZM4 36H11V44H4ZM37 36H44V44H37Z"/>
      <path fill="url(#sun)" d="M17 21H31V33L28 37H20L17 33Z"/>
      <circle cx="24" cy="27" r="2.6" stroke="none" fill="#412015"/>
      <path stroke="#412015" stroke-width="3" d="M24 27V33"/>
    </g>
    <g id="crate" stroke="#193122" stroke-width="2.5" stroke-linejoin="round">
      <path fill="#64e843" d="M2 11 11 3H37L46 11V44H2Z"/>
      <rect x="7" y="14" width="34" height="25" fill="#217e37"/>
      <path d="M2 11H46M13 3 35 11M35 3 13 11"/>
      <path stroke="#fffad0" stroke-width="4" d="M16 23V33M24 19V33M32 23V33"/>
    </g>
  </g>
  <g fill="none" stroke="currentColor" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round">
    <path id="help" stroke="currentColor" stroke-linecap="round" stroke-width="7.2" fill="none" d="M12.5 15C13 2 36 2 35 15 35 23 24 22 24 30M24 41v.1"/>
    <g id="sound" stroke="currentColor" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round" fill="none">
      <path fill="currentColor" d="M4 17H11L23 7V41L11 31H4Z"/><path d="M31 16Q38 24 31 32M37 9Q50 24 37 39"/>
    </g>
    <g id="phone" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round" fill="none" stroke-linecap="round" transform="rotate(12 24 24)">
      <rect x="13" y="5" width="22" height="38" rx="4"/><path d="M16 34H32M24 38.5h.3M7 13 3 18 7 23 3 28 7 33M41 13 45 18 41 23 45 28 41 33"/>
    </g>
    <path id="pause" fill="currentColor" stroke="currentColor" stroke-linejoin="round" stroke-width="4" d="M10 8H17V40H10ZM31 8H38V40H31Z"/>
    <path id="play" fill="currentColor" stroke="currentColor" stroke-linejoin="round" stroke-width="5" d="M10 6 41 24 10 42Z"/>
    <path id="cross" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M10 10 38 38M38 10 10 38"/>
    <path id="left" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" d="M31 8 14 24 31 40"/>
    <path id="infinite" stroke="currentColor" fill="none" stroke-width="5.8" stroke-linejoin="round" d="M24 24C-3 -12 -3 60 24 24S51 60 24 24"/>
    <path id="grid" fill="currentColor" d="M5 5H21V21H5ZM27 5H43V21H27ZM5 27H21V43H5ZM27 27H43V43H27Z"/>
    <path id="lock" fill="currentColor" fill-rule="evenodd" d="M10 20V15A14 14 0 0 1 38 15V20H43V45H5V20ZM16 20H32V15A8 8 0 0 0 16 15ZM21 28V37H27V28Z"/>
    <path id="reset" fill="currentColor" d="M44 6V23H26L32 16A12 12 0 1 0 36 27H44A20 20 0 1 1 38 10Z"/>
    <g id="aim" stroke="currentColor" fill="none" stroke-width="4" stroke-linecap="round">
      <circle cx="24" cy="24" r="16"/><path d="M2 24H13M35 24H46M24 2V13M24 35V46M24 24h.1"/>
    </g>
  </g>
</defs></svg>`;

const weapons = ['pistol', 'shotgun', 'saw', 'laser'];


// The wings and cartridges mirror around the center of the enamel road sign.
const wing = `<g stroke="${ink}" stroke-width="5" stroke-linejoin="round">
  <path fill="url(#steel)" d="M103 53 5 42 20 67 34 67 44 88 54 88 66 110 120 110Z"/>
  <path d="M20 66 93 72M42 87 93 90" fill="none"/>
  <path d="M17 50 74 56" stroke="#fff" stroke-width="3"/>
  <path fill="url(#sun)" d="M66 95 104 99 97 144 67 145 54 121Z"/>
  <circle cx="72" cy="120" r="6" fill="url(#steel)" stroke-width="3"/>
  <g transform="rotate(-24 110 136)">${art('shell', 84, 108, 1.35)}${art('shell', 112, 100, 1.65)}</g>
</g>`;
const logo = `<svg class="emblem" viewBox="0 0 540 218" aria-hidden="true">
  ${wing}<g transform="translate(540) scale(-1 1)">${wing}</g>
  <path fill="url(#sun)" stroke="${ink}" stroke-width="6" stroke-linejoin="round"
    d="M60 45 96 23 222 23 270 6 318 23 444 23 480 45 460 123 423 158 270 181 117 158 80 123Z"/>
  <path fill="#853922" stroke="${ink}" stroke-width="5" d="M73 51 99 33H441L467 51 450 111H90Z"/>
  <path fill="#403047" d="M82 55 103 39H437L458 55 449 86H91Z"/>
  ${art('gold-star', 248, 1, .92)}
  ${sign('DEAD-TRACK', 270, 51, 341, 42, ink, ink, 3)}
  ${sign('DEAD-TRACK', 270, 47, 341, 42, '#fff9d8')}
  ${sign('RELOAD', 270, 107, 287, 62, '#a73c18', ink, 3.6)}
  ${sign('RELOAD', 270, 100, 287, 62, 'url(#sun)', ink, 1.9)}
  ${sign('RELOAD', 270, 100, 287, 62, 'url(#sun)')}
  <path fill="#542b1c" stroke="${ink}" stroke-width="4" stroke-linejoin="round" d="M11 179H529L520 196 529 213H11L20 196Z"/>
  <path stroke="#eba241" stroke-width="2" d="M29 183H511M29 209H511"/>
  ${sign('Dodge to save ammo', 131, 188, 201, 16, '#fff0c5')}
  ${art('gold-star', 239, 184, .48)}
  ${sign('Shoot crystals to reload!', 386, 188, 241, 16, '#ffd752')}
</svg>`;

const road = `<path fill="#a85432" d="M0 0H300V96H0Z"/>
  <path fill="#e5a758" d="M0 0H300V96H0Z"/>
  <path fill="#75605a" stroke="#fff1c7" stroke-width="4" d="M46 -5H254L320 102H-20Z"/>
  <path stroke="#ffdfaa" stroke-width="3" stroke-dasharray="16 10" d="M112 -3 94 102M188 -3 206 102"/>`;
const truck = `<g stroke="#21233b" stroke-width="3" stroke-linejoin="round">
  <ellipse cx="36" cy="47" rx="38" ry="7" fill="#31262d" opacity=".4"/>
  <path fill="#2a2c3e" d="M0 25H14V49H0ZM57 25H71V49H57Z"/>
  <path fill="url(#blue)" d="M4 21 12 5H60L67 21V42H4Z"/>
  <path fill="#314360" d="M12 22 17 9H54L60 22Z"/>
  <path stroke="#b5deff" d="M22 19 25 13M30 19 33 13"/>
  <rect x="17" y="24" width="38" height="18" fill="#242330" rx="3"/>
  ${[20, 28, 36, 44].map(x => art('shell', x, 26, .38)).join('')}
  <path stroke="#ff623d" stroke-width="6" d="M10 27V37M61 27V37"/>
  <path stroke="#acbbd3" stroke-width="4" d="M18 45H53"/>
</g>`;

const dodgeCard = `${road}
  <path fill="none" stroke="#213446" stroke-width="18" d="M150 68Q130 47 91 56T55 31"/>
  <path fill="none" stroke="#55eafa" stroke-width="10" d="M150 68Q130 47 91 56T55 31"/>
  <path fill="#55eafa" stroke="#213446" stroke-width="3" stroke-linejoin="round" d="M37 32 55 9 73 32Z"/>
  <g stroke="#302238" stroke-width="3" stroke-linejoin="round">
    <path fill="#ae6b43" d="M125 9H132V42H125ZM168 9H175V42H168Z"/>
    <path fill="#ffcf28" d="M117 13H183V34H117Z"/>
    <path fill="#302238" stroke="none" d="M118 13H128L138 34H128ZM138 13H148L158 34H148ZM158 13H168L178 34H168Z"/>
    <circle cx="128" cy="8" r="5" fill="#ff652e"/><circle cx="171" cy="8" r="5" fill="#ff652e"/>
  </g>
  ${art('zombie', 222, 17, 1.16)}
  <path fill="#ff9331" stroke="#4c1b23" stroke-width="3" stroke-linejoin="round"
    d="M181 50 201 31V42H223V58H201V69Z"/>
  <g transform="translate(113 43) rotate(-9 36 25)">${truck}</g>`;

const bolt = 'M267 57 49 67 189 33 64 20';
const crystalCard = `${road}${art('zombie', 43, 0, .8)}${art('zombie', 143, 13, .88)}
  <path fill="none" stroke="#ff8f11" stroke-width="11" stroke-linejoin="round" d="${bolt}"/>
  <path fill="none" stroke="#fff68b" stroke-width="5" stroke-linejoin="round" d="${bolt}"/>
  <g stroke="#fffbd4" stroke-width="2.3" stroke-linejoin="round">
    <path fill="url(#sun)" d="M217 34 236 6 255 34 249 75 236 88 222 75Z"/>
    <path fill="#fff590" d="M217 34 236 6 229 37Z"/><path fill="#ffc21c" d="M229 37 236 6 244 37 236 88Z"/>
    <path fill="none" d="M217 34 229 37H244L255 34M229 37 236 88"/>
    <path stroke="#ffdc23" fill="#fff" d="M49 51 52 63 65 67 52 71 49 83 46 71 33 67 46 63Z"/>
  </g>
  <rect x="94" y="61" width="110" height="29" rx="14" fill="#643017" stroke="#ffdb4c" stroke-width="3"/>
  ${sign('+2 AMMO', 149, 67, 84, 17, '#fff394')}`;

const evolutionCard = `
  <path fill="#ffe4a5" d="M0 0H300V96H0Z"/>
  <path fill="#fff3ce" d="M54 70H300V96H54Z"/>
  <path fill="#67341e" d="M0 0H300V21H54V96H0Z"/>
  <path stroke="#f0b14c" stroke-width="2" d="M54 0V96M5 47H14M40 47H49"/>
  ${art('gate', 7, 1, .84)}${sign('OR', 27, 42, 18, 10, '#fff4bf')}
  ${art('weapon-chest', 5, 52, .92)}
  ${weapons.map((weapon, index) => {
    const x = 85 + index * 61;
    return `${sign('T' + (index + 1), x, 4, 20, 13, '#fff6ce')}
      <circle cx="${x}" cy="46" r="22" fill="#fff9dd" stroke="#955c27" stroke-width="2.5"/>
      ${art(weapon, x - 22, 24, .92)}
      ${index < 3 ? sign('→', x + 30.5, 37, 12, 18, '#783a19') : ''}
      ${sign(weapon, x, 76, [48, 57, 33, 46][index], 14, ink)}`;
  }).join('')}`;

const bossCard = `<path fill="#f4c781" d="M0 0H300V96H0Z"/>
  <path fill="#ff9d28" stroke="#e06326" stroke-dasharray="6 4" stroke-width="3"
    d="M51 4A44 44 0 1 0 51 92A44 44 0 1 0 51 4"/>
  <path fill="#fff381" d="M15 23 37 32 49 9 61 28 84 17 75 41 94 55 73 60 78 81 53 70 31 88 29 65 9 64 26 45Z"/>
  <g stroke="#58201b" stroke-width="2.6">
    <rect x="33" y="22" width="36" height="52" rx="6" fill="#ef4934"/>
    <path fill="#fc3" d="M31 37H71V59H31Z"/>
    <ellipse cx="51" cy="22" rx="17.5" ry="4" fill="#ff7551"/>
    <path fill="#7f2618" d="M50 41 57 54H44Z"/>
  </g>
  ${art('crate', 116, 7, 1.31)}
  ${sign('+4 AMMO', 147, 70, 74, 15, '#165034')}
  <path fill="url(#steel)" stroke="#3f2920" stroke-width="3" d="M195 87V9H291V87H282V31H204V87Z"/>
  <path fill="#b23722" d="M196 10H290V30H196Z"/>
  ${sign('FINISH', 243, 14, 53, 12, '#fff3b4')}
  ${art('zombie', 211, 31, 1.3)}
  <path fill="url(#steel)" stroke="#272339" stroke-width="3" d="M214 56Q214 29 243 29T272 56H263L244 50 224 56Z"/>
  <path fill="#fff3b4" stroke="#272339" stroke-width="2" d="M225 40 209 30 216 48ZM260 40 277 30 270 48Z"/>
  <path stroke="#32231c" stroke-width="4" d="M222 52 239 59M248 59 265 52"/>`;

function rule(num: number, title: string, picture: string, caption: string, details: string[], description = title) {
  return `<article class="rule-card">
    <h3><b>${label(String(num))}</b>${label(title)}</h3>
    <svg role="img" aria-label="${description}" class="illustration" viewBox="0 0 300 96">${picture}</svg>
    <div class="caption">${label(caption)}</div>
    <div class="detail">${details.map(label).join(' ')}</div>
  </article>`;
}


function round(id: string, name: string, picture: string) {
  return `<button class="coin" id="btn-${id}" aria-label="${name}" title="${name}">${icon(picture)}</button>`;
}

function button(id: string, name: string, picture = '', style = '') {
  return `<button class="action ${style}" id="btn-${id}">${picture ? icon(picture) : ''}${label(name)}</button>`;
}

const title = `<section id="title" hidden>
  <h1><span class="sr">DEAD-TRACK RELOAD</span>${logo}
    <span class="sr">DODGE TO SAVE AMMO • SHOOT CRYSTALS TO RELOAD!</span>
  </h1>
  <div class="launch">
    ${button('play', 'PLAY', 'play', 'primary')}
    ${button('endless', 'ENDLESS', 'infinite')}
    ${button('levels', 'LEVELS', 'grid')}
  </div>
</section>`;

const guide = `<div id="coach" class="pill" hidden>
  <span id="step"></span>
  <svg id="hand" aria-hidden="true" viewBox="0 0 72 48">
    <path fill="#a84b19" d="M0 20 12 9V16H60V9L72 20 60 31V24H12V31Z"/>
    <path class="finger" fill="#fffbe3" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round"
      d="M28 44 16 29Q14 21 21 24L27 28V7Q31 1 35 7V18Q39 14 43 19Q47 16 50 22Q57 20 57 28L52 44Z"/>
  </svg>
  <span id="instruction" role="status"></span>
  ${button('skip-tutorial', 'SKIP')}
</div>
<div id="spotlight" hidden aria-hidden="true">
  <svg viewBox="0 0 100 100" class="reticle" fill="none" stroke="#fff595" stroke-width="4" stroke-linecap="round">
    <circle cx="50" cy="50" r="40" stroke-dasharray="48 15" transform="rotate(12 50 50)"/>
    <path d="M50 3V19M50 81V97M3 50H19M81 50H97"/>
  </svg>
  <svg viewBox="0 0 60 66" class="marker" stroke="${ink}" stroke-width="3" fill="url(#sun)" stroke-linejoin="round">
    <path d="M6 4 30 19 54 4V18L30 34 6 18ZM6 29 30 44 54 29V43L30 60 6 43Z"/>
  </svg>
</div>
<div id="boss" class="pill" role="status" hidden>
  ${icon('zombie')}<span id="boss-phase" hidden></span>
  <span id="boss-call"><span id="boss-prompt"></span><span id="boss-aim" hidden></span></span>
  <div><i></i></div><b></b>
</div>
<div id="crate-hint" class="pill" role="status" hidden>${icon('weapon-chest')}${label('GOLD CRATE = WEAPON UPGRADE!')}</div>`;

const driving = `<section id="driving" hidden>
  <div id="dash">
    <button id="btn-select" class="pill" aria-label="Select level">
      <i>${icon('gold-star')}</i><span id="level"></span><span id="flow-badge" hidden></span><span class="caret"></span>
    </button>
    <div id="weapon" class="pill">${weapons.map((w, idx) =>
      `<span class="weapon-tier" data-tier="${idx + 1}"${idx ? ' hidden' : ''}><i>${icon(w)}</i>${badge(WEAPON_BADGE_LABELS[(idx + 1) as 1 | 2 | 3 | 4])}</span>`
    ).join('')}</div>
    <div id="armor" class="pill" role="img"></div>
    <div id="progress" class="pill" role="progressbar" aria-label="Track progress">
      <div class="track"><div id="distance"></div><div id="track-car">${icon('buggy')}</div>${icon('flag')}</div>
    </div>
    <div id="score" class="pill"><div>${label('SCORE')}<span id="points"></span></div><b id="combo" hidden></b></div>
  </div>
  ${guide}
  <div id="lanes" aria-hidden="true">
    ${[0, 1, 2].map(i => `<div id="lane-${i}">${icon('left')}</div>`).join('')}
  </div>
  <div class="deck">
    ${round('left', 'Shift left', 'left')}
    <div id="tray">
      <div id="rounds">${`<svg viewBox="0 0 20 36" aria-hidden="true">${art('shell')}</svg>`.repeat(10)}</div>
      <span id="ammo"></span>
      <b id="empty" hidden>${label('DODGE OR GRAB CRATE!')}</b>
    </div>
    ${round('right', 'Shift right', 'left')}
  </div>
  <button id="btn-fire" class="coin primary">${icon('aim')}${label('FIRE')}</button>
</section>`;

const panels = `<section id="curtain" hidden>
  <div class="parchment" id="menu" hidden>
    <h2 id="menu-title"></h2>
    <div class="actions">
      ${button('resume', 'RESUME', 'play', 'primary')}
      ${button('restart', 'RESTART', 'reset')}
    </div>
    <div id="chapter-tabs" role="tablist" aria-label="Chapters">
      ${CHAPTERS.map(({ id }) => `<button role="tab" data-chapter="${id}" id="chapter-${id}" aria-controls="level-grid">
        ${label('CH ' + id)}<span class="chapter-stars">${icon('gold-star')}<span id="chapter-score-${id}"></span></span>
      </button>`).join('')}
    </div>
    <h3 class="divider" id="chapter-title"></h3>
    <div id="level-grid" role="tabpanel"></div>
    <div class="actions">
      ${button('menu-rules', 'HOW TO PLAY', 'help')}
      ${button('menu-endless', 'ENDLESS MODE', 'infinite')}
    </div>
  </div>
  <div class="parchment result" id="won" hidden>
    <h2>${label('TRACK CLEARED!')}</h2>
    <div id="rating" role="img"></div>
    <div id="badges"></div>
    <div class="actions">
      ${button('next', 'NEXT LEVEL', 'play', 'primary')}
      ${button('replay', 'REPLAY', 'reset')}
    </div>
    ${button('try-endless', 'TRY ENDLESS', 'infinite')}
  </div>
  <div class="parchment result" id="failed" hidden>
    <h2>${label('BUGGY WRECKED!')}</h2>
    <div id="tip"></div>
    <div class="actions">
      ${button('retry', 'RETRY', 'reset', 'primary')}
      ${button('fail-levels', 'LEVELS', 'grid')}
    </div>
  </div>
</section>`;

const rules = `<dialog id="rules-modal" aria-labelledby="rules-title" class="parchment">
  <header>
    <h2 id="rules-title">${icon('gold-star')}${label('HOW TO PLAY')}${icon('gold-star')}</h2>
    ${round('dismiss', 'Close rules', 'cross')}
  </header>
  <div class="rules-grid">
    ${rule(1, 'DODGE & SAVE AMMO', dodgeCard, 'A/D · ←/→ · SWIPE',
      ['Dodge striped barricades. Two hits wreck you!', 'Stalker arrows show where they hop.'])}
    ${rule(2, 'SHOOT CRYSTALS = +2 AMMO!', crystalCard, 'SPACE · TAP · FIRE', ['Line up and shoot to clear all 3 lanes.'])}
    ${rule(3, 'EVOLVE 4 WEAPONS', evolutionCard, 'DRIVE THROUGH BLUE GATES', ['OR GRAB GOLD WEAPON CRATES!'],
      'T1 PISTOL → T2 SHOTGUN → T3 SAW → T4 LASER')}
    ${rule(4, 'BARRELS, CRATES & BOSS', bossCard, '4 CHAPTERS · 40 LEVELS',
      ['Blast barrels. Grab ammo. Beat every boss!', 'Multi-phase bosses · Weak lane +1 DMG'])}
  </div>
  <footer class="actions">
    ${button('replay-tutorial', 'REPLAY TUTORIAL', 'reset')}
    ${button('close-rules', 'GOT IT!', 'play', 'primary')}
  </footer>
</dialog>`;

const byId = (id: string) => document.getElementById(id)!;
const write = (id: string, text: string) => { byId(id).innerHTML = label(text); };
const show = (id: string, visible: boolean) => { byId(id).toggleAttribute('hidden', !visible); };

function bossPrompt(s: Readonly<CoreState>) {
  const target = bossTarget(s);
  // A lethal shell is already on its way. Acknowledge it immediately so
  // players don't keep tapping during the last shot's flight.
  return target === 'shoot' && finishingShot(s) ? 'finishing' : target;
}

// Keep the cause on one line, then balance the advice at a word boundary.
function failCoach(tip: string) {
  const split = tip.indexOf('!') + 1;
  const advice = tip.slice(split).trim();
  const middle = advice.length / 2;
  const before = advice.lastIndexOf(' ', middle);
  const after = advice.indexOf(' ', middle);
  const cut = before >= 0 && (after < 0 || middle - before < after - middle) ? before : after;
  const lines = cut > 0 ? [advice.slice(0, cut), advice.slice(cut + 1)] : [advice];
  return `<div id="fail-tip" role="status">${label(tip.slice(0, split))} ${lines.map(label).join(' ')}</div>`;
}

export class GameHud {
  levelsOpen = false;
  private readonly dialog: HTMLDialogElement;
  private previous?: Readonly<CoreState>;
  private displayedPercent = -1;
  private screen = '';
  private crateHintSeen = false;
  private crateHintUntil = 0;
  private stars: number[] = [];
  private highestUnlockedLevel = 1;
  private currentLevel = 1;
  private chapter = 1;

  constructor(private readonly root: HTMLElement, private readonly onCrateHint: () => void) {
    root.innerHTML = `${symbols}${title}${driving}${panels}
      <nav aria-label="Game controls">
        ${round('rules', 'How to Play', 'help')}${round('audio', 'Sound', 'sound')}
        ${round('haptics', 'Haptics', 'phone')}${round('pause', 'Pause', 'pause')}
      </nav>${rules}`;
    this.dialog = root.querySelector('dialog')!;
  }

  setProgress(p: Readonly<Progress>) {
    this.stars = Array.from(p.levelStars, Number);
    this.highestUnlockedLevel = p.highestUnlockedLevel;
    if (this.currentLevel !== p.currentLevel) this.chapter = LEVELS[p.currentLevel - 1].chapter;
    this.currentLevel = p.currentLevel;
    this.crateHintSeen = p.crateHintSeen;
    if (!this.crateHintSeen) this.crateHintUntil = 0;
    if (this.screen === 'menu') this.screen = '';
  }

  beginRun() {
    this.levelsOpen = false;
    this.setRules(false);
    this.resetTrack();
  }

  resetTrack() {
    this.crateHintUntil = 0;
    this.previous = undefined;
  }

  get rulesOpen() { return this.dialog.open; }
  setRules(open: boolean) {
    if (open === this.rulesOpen) return;
    if (open) {
      const playing = this.previous?.phase === 'playing';
      byId('btn-close-rules').innerHTML = icon('play') + label(playing ? 'RESUME' : 'GOT IT!');
      this.dialog.showModal();
      this.dialog.scrollTop = 0;
      this.dialog.querySelector('.rules-grid')!.scrollTop = 0;
    } else this.dialog.close();
  }

  setPreferences(muted: boolean, haptics: boolean) {
    byId('btn-audio').setAttribute('aria-pressed', String(!muted));
    byId('btn-haptics').setAttribute('aria-pressed', String(haptics));
  }

  private menu(s: Readonly<CoreState>) {
    const paused = s.phase === 'paused';
    write('menu-title', paused ? 'PAUSED' : 'SELECT LEVEL');
    byId('btn-resume').innerHTML = icon(paused ? 'play' : 'left') + label(paused ? 'RESUME' : 'BACK');
    show('btn-restart', paused);
    for (const { id, name, startLevel, endLevel } of CHAPTERS) {
      const sum = this.stars.slice(startLevel - 1, endLevel).reduce((a, b) => a + b, 0);
      const total = (endLevel - startLevel + 1) * 3;
      write('chapter-score-' + id, sum + '/' + total);
      byId('chapter-' + id).setAttribute('aria-label', `Chapter ${id}, ${name}, ${sum} of ${total} stars`);
    }
    this.selectChapter(this.chapter, s);
  }

  selectChapter(id: number, s: Readonly<CoreState>) {
    const chapter = CHAPTERS.find(c => c.id === id);
    if (!chapter) return;
    this.chapter = id;
    for (const c of CHAPTERS) {
      const tab = byId('chapter-' + c.id);
      tab.setAttribute('aria-selected', String(c.id === id));
      tab.tabIndex = c.id === id ? 0 : -1;
    }
    const { startLevel, endLevel, name } = chapter;
    write('chapter-title', `${name} · ${startLevel}—${endLevel}`);
    const grid = byId('level-grid');
    grid.setAttribute('aria-labelledby', 'chapter-' + id);
    grid.innerHTML = LEVELS.slice(startLevel - 1, endLevel).map(({ level, flowTag }) => {
      const count = this.stars[level - 1];
      const locked = level > this.highestUnlockedLevel;
      const active = level === (s.mode === 'endless' ? this.currentLevel : s.level);
      const rating = [1, 2, 3].map(i => `<i class="${count >= i ? 'earned' : ''}">${icon('gold-star')}</i>`).join('');
      const tag = flowNames[flowTag];
      return `<button data-level="${level}" aria-label="Level ${level}${tag ? ', ' + tag : ''}, ${locked ? 'locked' : count + ' stars'}"
        aria-current="${active}" ${locked ? 'disabled' : ''}>
        <span class="tile-number">${locked ? icon('lock') : ''}${label(String(level))}</span>
        <span class="tile-stars">${rating}</span>${flowBadge(flowTag)}
      </button>`;
    }).join('');
  }

  private result(s: Readonly<CoreState>) {
    const won = s.phase === 'won';
    const anchor = byId(won ? 'badges' : 'tip');
    anchor.innerHTML = `<div class="stats">${label('SCORE ' + s.score)}${label('BEST COMBO X' + s.maxCombo)}</div>`;
    if (won) {
      byId('rating').setAttribute('aria-label', `${s.starsEarned} of 3 stars`);
      byId('rating').innerHTML = [1, 2, 3].map(i =>
        `<span class="${i <= s.starsEarned ? 'earned' : ''}">${icon('gold-star')}</span>`).join('');
      anchor.innerHTML += `<div class="awards">
        ${s.bossDefeated ? label('BOSS DEFEATED') : ''}${!s.hitsTaken ? label('ZERO HITS') : ''}</div>`;
      const last = s.level === s.totalLevels;
      byId('btn-next').innerHTML = icon('play') + label(last ? 'PLAY AGAIN' : 'NEXT LEVEL');
      show('btn-try-endless', last);
    } else {
      anchor.innerHTML += failCoach(s.failTip);
    }
  }

  private changeScreen(s: Readonly<CoreState>, screen: string) {
    if (screen === 'menu' && this.screen !== 'rules' && this.screen !== '') {
      this.chapter = s.mode === 'endless' ? LEVELS[this.currentLevel - 1].chapter : s.chapter;
    }
    this.screen = screen;
    this.root.dataset.screen = screen;
    show('title', screen === 'title');
    show('driving', screen === 'playing');
    show('curtain', ['menu', 'failed', 'won'].includes(screen));
    for (const id of ['menu', 'failed', 'won']) show(id, screen === id);
    byId('btn-pause').innerHTML = icon(screen === 'menu' ? 'play' : 'pause');
    const action = screen === 'menu' ? (s.phase === 'paused' ? 'Resume' : 'Back') : 'Pause';
    byId('btn-pause').setAttribute('aria-label', action);
    byId('btn-pause').title = action;
    if (screen === 'menu') this.menu(s);
    if (screen === 'won' || screen === 'failed') this.result(s);
  }

  private dashboard(s: Readonly<CoreState>, software: boolean) {
    const old = this.previous;
    if (!old || s.mode !== old.mode || s.level !== old.level || s.endlessWave !== old.endlessWave) {
      byId('level').innerHTML = badge(s.mode === 'campaign' ? 'LVL ' + s.level : 'ENDLESS W' + s.endlessWave);
      byId('btn-select').classList.toggle('endless', s.mode === 'endless');
      const flow = flowBadge(s.flowTag);
      byId('flow-badge').innerHTML = flow;
      show('flow-badge', !!flow);
      byId('btn-select').classList.toggle('special', !!flow);
      byId('btn-select').setAttribute('aria-label', `Select level, ${s.levelName} ${flowNames[s.flowTag]}`);
    }
    if (s.weaponTier !== old?.weaponTier) {
      const weapon = byId('weapon');
      const evolved = !!old && s.weaponTier > old.weaponTier;
      for (const node of weapon.children) {
        const tier = Number((node as HTMLElement).dataset.tier);
        node.toggleAttribute('hidden', tier !== s.weaponTier);
      }
      weapon.classList.toggle('evolved', evolved);
    }
    if (s.hp !== old?.hp) {
      const armor = byId('armor');
      armor.innerHTML = icon('shield').repeat(s.hp) + icon('broken').repeat(s.maxHp - s.hp);
      armor.setAttribute('aria-label', `Armor ${s.hp} of ${s.maxHp}`);
    }
    if (s.score !== old?.score) write('points', String(s.score));
    if (s.combo !== old?.combo) {
      show('combo', s.combo >= 2);
      if (s.combo >= 2) write('combo', 'x' + s.combo + ' COMBO!');
    }
    const percent = Math.min(100, Math.max(0, 100 * s.progress));
    // The fill and the car both span the track. Translating the second layer
    // keeps the car at its original size, even after a viewport change.
    if (!old || Math.abs(percent - this.displayedPercent) >= .15 ||
        (percent !== this.displayedPercent && (percent === 0 || percent === 100))) {
      byId('distance').style.transform = `scaleX(${percent / 100})`;
      byId('track-car').style.transform = `translateX(${percent - 100}%)`;
      this.displayedPercent = percent;
    }
    if (!old || Math.round(percent) !== Math.round(old.progress * 100)) {
      byId('progress').setAttribute('aria-valuenow', String(Math.round(percent)));
    }
    if (s.maxAmmo !== old?.maxAmmo || s.ammo !== old?.ammo) {
      const slots = byId('rounds').children;
      for (let i = 0; i < slots.length; i++) {
        if (s.maxAmmo !== old?.maxAmmo) slots[i].toggleAttribute('hidden', i >= s.maxAmmo);
        if (!old || (i < old.ammo) !== (i < s.ammo)) slots[i].classList.toggle('loaded', i < s.ammo);
      }
      write('ammo', s.ammo + '/' + s.maxAmmo);
      show('empty', s.ammo === 0);
      byId('tray').classList.toggle('dry', s.ammo === 0);
    }
    const boss = bossPrompt(s);
    show('boss', !!boss);
    const canHint = !s.tutorial.active && !boss;
    if (!this.crateHintSeen && canHint && s.entities.some(e =>
      e.alive && e.kind === 'weapon_crate' && e.z >= s.z + 6 && e.z <= s.z + 44)) {
      this.crateHintSeen = true;
      this.crateHintUntil = s.elapsedTime + 2.2;
      this.onCrateHint();
    }
    show('crate-hint', canHint && s.elapsedTime < this.crateHintUntil);
    if (boss) {
      const banner = byId('boss');
      const previous = old && bossPrompt(old);
      if (!previous || s.bossPhase !== old?.bossPhase || s.bossWeakLane !== old.bossWeakLane) {
        const multi = s.bossMaxPhases >= 2;
        show('boss-phase', multi);
        show('boss-aim', multi && s.bossWeakLane !== null);
        if (multi) {
          const pips = Array.from({ length: s.bossMaxPhases }, (_, i) =>
            `<em class="${i < s.bossPhase ? 'lit' : ''}"></em>`).join('');
          byId('boss-phase').innerHTML = label(`P${s.bossPhase}/${s.bossMaxPhases}`) + `<span>${pips}</span>`;
        } else byId('boss-phase').replaceChildren();
        if (multi && s.bossWeakLane !== null) {
          write('boss-aim', 'AIM ' + ['LEFT', 'CENTER', 'RIGHT'][s.bossWeakLane] + '!');
        } else byId('boss-aim').replaceChildren();
      }
      if (previous !== boss) {
        const ahead = boss === 'ahead';
        write('boss-prompt', ahead ? 'BOSS AHEAD!' : boss === 'finishing' ? 'FINAL SHOT!' : 'SHOOT THE BOSS!');
        banner.style.background = ahead ? 'linear-gradient(#ffe79b, #ffb229)' : 'linear-gradient(#c71c36, #8b071e)';
        banner.style.color = ahead ? '#512507' : '#fff18b';
        banner.style.borderColor = ahead ? ink : '#ffce43';
      }
      if (!previous || old?.bossHp !== s.bossHp || old.bossMaxHp !== s.bossMaxHp) {
        banner.querySelector('i')!.style.transform = `scaleX(${s.bossHp / s.bossMaxHp})`;
        banner.querySelector('b')!.innerHTML = label(String(s.bossHp));
      }
    }
  }

  private guide(s: Readonly<CoreState>, renderer: ThreeGameRenderer) {
    const t = s.tutorial;
    show('coach', t.active);
    if (t.active && t.stepId !== this.previous?.tutorial.stepId) {
      write('step', (t.stepIndex + 1) + '/3');
      byId('instruction').innerHTML = t.prompt.split(' — ').map(label).join(' <i>' + label('—') + '</i> ');
      show('hand', t.stepId === 'dodge');
    }
    const aligned = t.highlightLane === s.lane;
    byId('btn-fire').classList.toggle('hint', t.highlightFire && aligned);
    byId('btn-left').classList.toggle('hint', t.active && (t.highlightLane ?? 0) < s.lane);
    byId('btn-right').classList.toggle('hint', t.active && (t.highlightLane ?? 2) > s.lane);
    const target = t.stepId === 'ricochet' ? 'crystal' : t.stepId === 'evolve' ? 'evo_gate' : 'barricade';
    const entity = t.active && s.entities.find(e => e.kind === target && e.alive && e.z >= s.z && e.z - s.z < 40);
    const spot = byId('spotlight');
    if (!entity) show('spotlight', false);
    if (entity) {
      const p = renderer.projectTrackToScreen(entity.lane, entity.z, target === 'crystal' ? 1.8 : target === 'evo_gate' ? 4 : 1);
      show('spotlight', p.visible);
      if (spot.dataset.target !== target) spot.dataset.target = target;
      spot.style.transform = `translate(${p.x}px,${p.y}px)`;
    }
    for (const zone of renderer.getLaneScreenCenters(s.z)) {
      const marker = byId('lane-' + zone.lane);
      marker.toggleAttribute('hidden', zone.lane === s.lane);
      if (zone.lane === s.lane) continue;
      marker.classList.toggle('guide', t.active && (t.highlightLane === null || zone.lane === t.highlightLane));
      marker.style.transform = `translate(${zone.x}px,${zone.y}px) scaleX(${zone.lane < s.lane ? 1 : -1})`;
    }
  }

  update(s: Readonly<CoreState>, renderer: ThreeGameRenderer) {
    const screen = this.rulesOpen ? 'rules' : this.levelsOpen || s.phase === 'paused' ? 'menu' : s.phase;
    if (screen !== this.screen) this.changeScreen(s, screen);
    if (screen === 'playing') {
      this.dashboard(s, renderer.isSoftwareGL);
      this.guide(s, renderer);
      this.previous = s;
    } else this.previous = undefined;
  }

  laneZones(s: Readonly<CoreState>, renderer: ThreeGameRenderer) {
    const names = ['Left', 'Center', 'Right'];
    return renderer.getLaneScreenCenters(s.z).map(({ lane, x, y }) => ({
      id: 'lane-' + lane, lane, label: names[lane] + ' lane', x, y,
      radius: Math.min(32, innerWidth * .075, innerHeight * .06),
    }));
  }

  primaryButton(s: Readonly<CoreState>) {
    const id = this.rulesOpen ? 'close-rules' : this.levelsOpen || s.phase === 'paused' ? 'resume'
      : s.phase === 'title' ? 'play' : s.phase === 'won' ? 'next' : s.phase === 'failed' ? 'retry' : 'fire';
    return byId('btn-' + id) as HTMLButtonElement;
  }

  targets(s: Readonly<CoreState>, renderer: ThreeGameRenderer): InteractiveTarget[] {
    const button = this.primaryButton(s);
    const { left, top, width, height } = button.getBoundingClientRect();
    const primary = {
      id: button.id, label: button.textContent!.trim(),
      x: left + width / 2, y: top + height / 2, radius: Math.min(width, height) / 2,
    };
    return s.phase === 'playing' ? [primary, ...this.laneZones(s, renderer)] : [primary];
  }
}
