import { LEVELS } from '../core/levels';
import { bossTarget } from '../core/simulation';
import { CHAPTERS, WEAPON_BADGE_LABELS, type CoreState, type InteractiveTarget, type LevelFlowTag } from '../core/types';
import type { TutorialSpotlight } from '../debug/debugBridge';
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
  '×': [12, 'M0 4 2 2 6 6 10 2 12 4 8 8 12 12 10 14 6 10 2 14 0 12 4 8Z'],
  ':': [4, 'M0 3H4V7H0ZM0 10H4V14H0Z'],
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

// Keep the coach's footprint fixed across lesson changes, including on phones
// without system fonts. Paint the same outlines as the SVG signs only on change.
const glyphPaths = new Map(Object.entries(glyphs).map(([letter, [, d]]) => [letter, new Path2D(d)]));
const lessonCaptions = new Map<string, HTMLCanvasElement>();
function caption(id: string, text: string, color: string, prime = false) {
  const slot = byId(id) as HTMLCanvasElement;
  const key = id + ':' + text;
  const cached = lessonCaptions.get(key);
  if (prime) {
    if (cached) return;
  } else {
    if (slot.getAttribute('aria-label') === text) return;
    slot.textContent = text;
    slot.setAttribute('aria-label', text);
  }
  const canvas = prime ? slot.cloneNode(false) as HTMLCanvasElement : slot;
  // These small captions change only at lesson/phase boundaries. Rasterize
  // their Path2D glyphs locally instead of flushing a GPU canvas per line.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (cached) {
    ctx.drawImage(cached, 0, 0);
    return;
  }
  if (prime) lessonCaptions.set(key, canvas);
  let width = -1.5;
  for (const char of text.toUpperCase()) width += glyphs[char] ? glyphs[char][0] + 1.5 : 4.8;
  const scale = Math.min(canvas.width / width, canvas.height / 18);
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate((canvas.width - width * scale) / 2, canvas.height / 18);
  ctx.scale(scale, canvas.height / 18);
  for (const char of text.toUpperCase()) {
    const path = glyphPaths.get(char);
    if (path) ctx.fill(path, 'evenodd');
    ctx.translate(path ? glyphs[char][0] + 1.5 : 4.8, 0);
  }
  ctx.restore();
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
  <g id="digits">${Array.from({ length: 10 }, (_, n) => art('char' + (48 + n), n === 1 ? 2 : 0, n * 18 + 1)).join('')}</g>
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
    <g id="finger" stroke="#281d29" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <path fill="#ffc35e" d="M18 53 4 36C0 29 7 25 12 29L17 33V9C17 1 28 1 28 9V21C30 16 38 17 39 23Q47 18 49 26Q58 24 58 34L56 44 51 54Z"/>
      <path fill="#fff9df" stroke="none" d="M21 49 6 34Q5 30 10 31L20 40V10Q20 5 25 7L26 26 32 22 38 26 43 24 48 30 52 28Q57 34 48 49Z"/>
      <path fill="none" d="M17 31 17 36M28 20V29M39 22V31M49 26V34"/>
      <rect x="16" y="49" width="38" height="12" rx="5" fill="url(#blue)"/>
      <path stroke="#b7feff" d="M21 53H43"/>
    </g>
    <g id="smg" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round" transform="rotate(-21 24 24)">
      <path fill="url(#steel)" d="M4 10H27V13H46V19H28V22H46V28H27L24 31H18L15 40H6L9 29H3Z"/>
      <path fill="url(#sun)" d="M3 13H24V27H3ZM35 11H40V30H35Z"/>
      <path d="M10 17V23M17 17V23M19 30L21 38H28L26 30"/>
    </g>
    <g id="shotgun" stroke="${ink}" stroke-width="2.1" stroke-linejoin="round" transform="rotate(-26 24 24)">
      <path fill="#be662c" d="M10 19 0 26 2 36 16 29 28 30 26 21Z"/>
      <rect x="14" y="12" width="34" height="9" rx="3" fill="url(#steel)"/>
      <rect x="16" y="21" width="32" height="9" rx="3" fill="url(#steel)"/>
      <path fill="url(#sun)" d="M12 13H25V30H12ZM36 12H41V30H36Z"/>
      <circle cx="17" cy="21" r="2" fill="#fdf0cd"/>
    </g>
    <g id="minigun" stroke="${ink}" stroke-width="2" stroke-linejoin="round" transform="rotate(-24 24 24)">
      <rect x="10" y="13" width="35" height="21" rx="3" fill="url(#steel)"/>
      <path d="M14 20H43M14 27H43"/>
      <path fill="url(#brass)" d="M2 9H18V38H2ZM32 11H39V36H32Z"/>
      <circle cx="10" cy="23" r="5" fill="#fc6836"/>
    </g>
    <g id="gatling" stroke="${ink}" stroke-width="2" stroke-linejoin="round" transform="rotate(-24 24 24)">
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
  </g>
</defs></svg>`;

const weapons = ['smg', 'shotgun', 'minigun', 'gatling'];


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
  ${sign('Slide to steer', 131, 188, 201, 16, '#fff0c5')}
  ${art('gold-star', 239, 184, .48)}
  ${sign('Auto-fire is on!', 386, 188, 241, 16, '#ffd752')}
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

const steeringCard = `${road}
  <path stroke="#ff972a" stroke-width="11" stroke-dasharray="10 5" stroke-linecap="round" d="M66 47V-4M88 44V-7"/>
  <path stroke="#fffeb4" stroke-width="5" stroke-dasharray="8 7" stroke-linecap="round" d="M66 46V-5M88 43V-8"/>
  <path fill="#fff589" stroke="#f77611" stroke-width="2" d="M56 41 51 25 66 36 76 23 83 39 103 23 98 46Z"/>
  <g transform="translate(41 40)">${truck}</g>
  <path fill="#8ffaff" stroke="#1d263a" stroke-width="4" stroke-linejoin="round" d="M132 45 159 21V35H263V21L290 45 263 69V55H159V69Z"/>
  <circle cx="205" cy="26" r="20" stroke="#fff8ad" stroke-width="5" fill="#ffb32c"/>
  ${art('finger', 179, 14, 1.23)}`;

const gateCard = `<path fill="#153968" d="M0 0H300V96H0Z"/>
  <path fill="#71242b" d="M0 48H156L129 96H0Z"/>
  ${art('gate', 8, 1, .93)}${sign('+1 → +3', 100, 14, 85, 20, '#9dffff')}
  ${['shotgun','minigun','gatling'].map((id, i) =>
    art(id, 154 + i * 48, 0, .87) + sign('T' + (i+2), 164 + i * 48, 30, 17, 12, '#fff598')).join('')}
  <path fill="#ff5e46" stroke="#ffbd8b" stroke-width="2" d="M12 91V61L20 53H44L52 61V91H45V64L41 60H23L18 64V91Z"/>
  ${sign('-2', 81, 62, 40, 22, '#ffdbb2')}${sign('→', 145, 61, 39, 25, '#fff495')}
  ${art('gate', 175, 49, .94)}${sign('+1 BLUE!', 257, 63, 74, 18, '#9dffff')}`;

const bossCard = `${road}
  <path fill="none" stroke="#213446" stroke-width="18" d="M150 68Q130 47 91 56T55 31"/>
  <path fill="none" stroke="#55eafa" stroke-width="10" d="M150 68Q130 47 91 56T55 31"/>
  <path fill="#55eafa" stroke="#213446" stroke-width="3" stroke-linejoin="round" d="M37 32 55 9 73 32Z"/>
  <g stroke="#302238" stroke-width="3" stroke-linejoin="round">
    <path fill="#ae6b43" d="M125 9H132V42H125ZM168 9H175V42H168Z"/>
    <path fill="#ffcf28" d="M117 13H183V34H117Z"/>
    <path fill="#302238" stroke="none" d="M118 13H128L138 34H128ZM138 13H148L158 34H148ZM158 13H168L178 34H168Z"/>
    <circle cx="128" cy="8" r="5" fill="#ff652e"/><circle cx="171" cy="8" r="5" fill="#ff652e"/>
  </g>
  <g transform="translate(113 43) rotate(-9 36 25)">${truck}</g>
  <path fill="#ffcb26" opacity=".7" d="M208 0H258L300 96H213Z"/>
  ${art('zombie', 210, 1, 1.38)}
  <path fill="url(#steel)" stroke="#272339" stroke-width="3" d="M213 28Q213 3 243 3T273 28H263L244 22 224 28Z"/>
  <path fill="#fff3b4" stroke="#272339" stroke-width="2" d="M225 14 207 4 216 22ZM260 14 277 4 270 22Z"/>
  <rect x="210" y="65" width="79" height="26" rx="10" fill="#4d2313" stroke="#ffe540" stroke-width="3"/>
  ${sign('2× DPS', 250, 70, 63, 16, '#ffec62')}`;

const bolt = 'M267 57 49 67 189 33 64 20';
const crystalCard = `${road}${art('zombie', 76, 0, .8)}${art('zombie', 143, 13, .88)}
  <path fill="none" stroke="#ff8f11" stroke-width="11" stroke-linejoin="round" d="${bolt}"/>
  <path fill="none" stroke="#fff68b" stroke-width="5" stroke-linejoin="round" d="${bolt}"/>
  <g stroke="#fffbd4" stroke-width="2.3" stroke-linejoin="round">
    <path fill="url(#sun)" d="M217 34 236 6 255 34 249 75 236 88 222 75Z"/>
    <path fill="#fff590" d="M217 34 236 6 229 37Z"/><path fill="#ffc21c" d="M229 37 236 6 244 37 236 88Z"/>
    <path fill="none" d="M217 34 229 37H244L255 34M229 37 236 88"/>
    <path stroke="#ffdc23" fill="#fff" d="M49 51 52 63 65 67 52 71 49 83 46 71 33 67 46 63Z"/>
  </g>
  <rect x="94" y="61" width="110" height="29" rx="14" fill="#643017" stroke="#ffdb4c" stroke-width="3"/>
  ${sign('2×', 149, 66, 46, 19, '#fff394')}
  <path fill="#fff381" d="M15 23 37 32 49 9 61 28 84 17 75 41 94 55 73 60 78 81 53 70 31 88 29 65 9 64 26 45Z"/>
  <g stroke="#58201b" stroke-width="2.6">
    <rect x="33" y="22" width="36" height="52" rx="6" fill="#ef4934"/>
    <path fill="#fc3" d="M31 37H71V59H31Z"/>
    <ellipse cx="51" cy="22" rx="17.5" ry="4" fill="#ff7551"/>
    <path fill="#7f2618" d="M50 41 57 54H44Z"/>
  </g>`;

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
    <span class="sr">SLIDE TO STEER • AUTO-FIRE IS ON!</span>
  </h1>
  <div class="launch">
    ${button('play', 'PLAY', 'play', 'primary')}
    ${button('endless', 'ENDLESS', 'infinite')}
    ${button('levels', 'LEVELS', 'grid')}
  </div>
</section>`;

// Score, combo and HP can change every few frames. Move a fixed strip of
// vector digits behind each slot instead of rebuilding text or measuring it.
function counter(id: string, places: number) {
  const digit = `<svg aria-hidden="true" viewBox="0 0 12 180">${art('digits')}</svg>`;
  return `<span class="counter" role="img" id="${id}">${digit.repeat(places)}</span>`;
}

function count(id: string, value: number) {
  const node = byId(id);
  const text = String(Math.round(value));
  node.setAttribute('aria-label', text);
  const start = node.children.length - text.length;
  for (let i = 0; i < node.children.length; i++) {
    const digit = i < start ? 10 : Number(text[i - start]);
    (node.children[i] as SVGElement).style.transform = `translateY(-${digit * 10}%)`;
  }
}

const chevrons = `<svg viewBox="0 0 70 64" aria-hidden="true" class="chevrons">
  <path d="M4 4H22L42 32 22 60H4L23 32ZM30 4H48L68 32 48 60H30L49 32Z"
    stroke="#ffbf00" stroke-width="8" stroke-opacity=".55" stroke-linejoin="round" fill="none"/>
  <path d="M4 4H22L42 32 22 60H4L23 32ZM30 4H48L68 32 48 60H30L49 32Z"
    stroke="#492301" stroke-width="4" stroke-linejoin="round" fill="url(#sun)"/>
</svg>`;

const guide = `<div id="tutorial" aria-hidden="true">
  <div class="veil-layer" aria-hidden="true">
    <div id="veil-top" class="veil-bar"></div>
    <div id="veil-bottom" class="veil-bar"></div>
    <div id="veil-left" class="veil-bar"></div>
    <div id="veil-right" class="veil-bar"></div>
  </div>
  <div id="spotlight" class="tutorial-spotlight" aria-hidden="true">
    <i class="spotlight-corners"></i>
    <i class="pulse-ring gold"></i><i class="pulse-ring cyan"></i>
  </div>
  <div class="lane-edge" aria-hidden="true">${chevrons}</div>
  <div class="gesture-coach" aria-hidden="true">
    <div class="trail"><i></i></div>${chevrons}
    <span class="hold">${label('HOLD!')}</span>
    <svg class="coach-hand" viewBox="0 0 64 64">${art('finger')}</svg>
  </div>
  <div id="coach" role="status">
    <span id="step"><canvas id="step-count" width="108" height="54"></canvas></span>
    <div class="coach-copy">
      <canvas id="instruction" width="1056" height="54"></canvas>
      <canvas id="sub-hint" width="1056" height="54"></canvas>
    </div>
    ${button('skip-tutorial', 'SKIP')}
  </div>
</div>`;

const driving = `<section id="driving" inert>
  <div id="fever-glow" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  ${guide}
  <div id="dash">
    <button id="btn-select" class="pill" aria-label="Select level">
      <span id="level"></span><span id="flow-badge" hidden></span><span class="caret"></span>
    </button>
    <div id="armor" class="pill" role="img"></div>
    <div id="progress" class="pill" role="progressbar" aria-label="Track progress">
      <div class="track"><div id="distance"></div><div id="track-car">${icon('buggy')}</div>${icon('flag')}</div>
    </div>
    <div id="score" class="pill" role="group" aria-label="Score">${counter('points', 8)}<b id="combo">${label('COMBO ×')}${counter('combo-count', 4)}</b></div>
    <div id="loadout">
      <div id="weapon" class="pill">${weapons.map((w, idx) =>
        `<span class="weapon-tier" data-tier="${idx + 1}"><i>${icon(w)}</i>${label(WEAPON_BADGE_LABELS[(idx + 1) as 1 | 2 | 3 | 4])}</span>`
      ).join('')}</div>
      <div id="power" class="pill">${label('PWR ×')}${counter('firepower', 2)}</div>
      <div id="drive" role="meter" aria-label="Overdrive" aria-valuemin="0" aria-valuemax="100">
        <div class="drive-label">${label('AUTO')}${label('2× OVERDRIVE!')}</div>
        <div class="gauge"><i id="charge"></i></div>
      </div>
    </div>
  </div>
  <div id="boss" role="status">
    ${icon('zombie')}
    <span id="boss-phase">${[1, 2, 3].map(n => `<em>${label('P' + n)}</em>`).join('')}</span>
    <div id="boss-health"><div><i></i></div><canvas id="boss-aim" width="825" height="54"></canvas></div>
    ${counter('boss-hp', 4)}
  </div>
  <div id="crate-hint" role="status">${icon('weapon-chest')}${label('BLAST GOLD CRATES FOR POWER!')}</div>
  <div id="slide-rail" aria-hidden="true">
    <div>${icon('left')}${label('SLIDE TO STEER · AUTO-FIRE ON')}${icon('left')}</div>
    <div class="slide-track"><i id="puck"></i></div>
  </div>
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
    <div id="win-stamp"></div>
    <div class="podium">
      <div id="rating" role="img"></div>
      <div id="rank"></div>
    </div>
    <h2 id="win-combo">${label('MAX COMBO')} <span id="streak"></span></h2>
    <div id="badges"></div>
    <div id="challenge"></div>
    <div class="actions">
      ${button('next', 'NEXT', 'play', 'primary')}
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

const rules = `<dialog inert id="rules-modal" role="dialog" aria-modal="true" aria-labelledby="rules-title" class="parchment">
  <header>
    <h2 id="rules-title">${icon('gold-star')}${label('HOW TO PLAY')}${icon('gold-star')}</h2>
    ${round('dismiss', 'Close rules', 'cross')}
  </header>
  <div class="rules-grid">
    ${rule(1, '1-FINGER STEER + AUTO-FIRE', steeringCard, 'DRAG OR TAP LANES',
      ['Your gun fires non-stop!'])}
    ${rule(2, 'SHOOT GATES TO UPGRADE', gateCard, 'FIRE AT RED UNTIL IT TURNS BLUE!',
      ['Drive through blue to claim the boost.'])}
    ${rule(3, 'PRISM OVERDRIVE & BARRELS', crystalCard, 'SHATTER PRISMS FOR 2× GOLDEN OVERDRIVE!',
      ['Prisms zap 3 lanes. Blast barrels to clear hordes.'])}
    ${rule(4, 'DODGE BARRICADES & MELT BOSS', bossCard, 'DODGE STRIPES. WATCH STALKER ARROWS!',
      ['Aim down the glowing weak lane for 2× damage.'])}
  </div>
  <footer class="actions">
    ${button('replay-tutorial', 'REPLAY TUTORIAL', 'reset')}
    ${button('close-rules', 'RESUME', 'play', 'primary')}
  </footer>
</dialog>`;

const byId = (id: string) => document.getElementById(id)!;
const write = (id: string, text: string) => { byId(id).innerHTML = label(text); };
const show = (id: string, visible: boolean) => { byId(id).toggleAttribute('hidden', !visible); };

const idleSpotlight: TutorialSpotlight = {
  active: false, blocking: false, stepId: null, highlightLane: null,
  dragDirection: null, x: 0, y: 0, radius: 0,
};
const lanes = ['Left', 'Center', 'Right'];

// Keep the cause on one line, then balance the advice at a word boundary.
function failCoach(tip: string) {
  const split = tip.search(/[!.] /) + 1;
  const cause = split ? tip.slice(0, split) : 'BUGGY DOWN!';
  const advice = tip.slice(split).trim();
  const middle = advice.length / 2;
  const before = advice.lastIndexOf(' ', middle);
  const after = advice.indexOf(' ', middle);
  const cut = before >= 0 && (after < 0 || middle - before < after - middle) ? before : after;
  const lines = cut > 0 ? [advice.slice(0, cut), advice.slice(cut + 1)] : [advice];
  return `<div id="fail-tip" role="status">${label(cause)} ${lines.map(label).join(' ')}</div>`;
}

export class GameHud {
  levelsOpen = false;
  private readonly dialog: HTMLDialogElement;
  private previous?: Readonly<CoreState>;
  private displayedPercent = -1;
  private displayedLevel = 0;
  tutorialSpotlight: TutorialSpotlight = idleSpotlight;
  private laneChanges = 0;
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
    if (this.screen === 'menu' || (this.screen === 'title' && this.displayedLevel !== p.currentLevel)) this.screen = '';
  }

  beginRun() {
    this.levelsOpen = false;
    this.setRules(false);
    this.resetTrack();
  }

  resetTrack() {
    this.laneChanges = 0;
    byId('slide-rail').classList.remove('subtle');
    this.crateHintUntil = 0;
    this.previous = undefined;
  }

  get rulesOpen() { return this.dialog.open; }
  setRules(open: boolean) {
    if (open === this.rulesOpen) return;
    this.dialog.inert = !open;
    if (open) {
      const action = this.previous?.phase === 'playing' ? 'RESUME' : 'GOT IT!';
      const close = byId('btn-close-rules');
      if (close.textContent !== action) close.innerHTML = icon('play') + label(action);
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
    if (s.phase !== 'won') {
      byId('tip').innerHTML = `<div class="stats">${label('SCORE ' + s.score)}${label('BEST COMBO X' + s.maxCombo)}</div>`
        + failCoach(s.failTip);
      return;
    }
    const track = s.mode === 'endless' ? 'WAVE ' + s.endlessWave : 'LV.' + s.level;
    write('win-stamp', 'DEAD-TRACK RELOAD · ' + track);
    byId('rating').setAttribute('aria-label', `${s.starsEarned} of 3 stars`);
    byId('rating').innerHTML = [1, 2, 3].map(i =>
      `<span class="${i <= s.starsEarned ? 'earned' : ''}">${icon('gold-star')}</span>`).join('');
    write('rank', s.starsEarned < 3 ? 'A RANK' : s.hitsTaken ? 'S RANK' : 'S+ PERFECT');
    const combo = '×' + s.maxCombo;
    const width = Math.min(236, combo.length * 54);
    byId('streak').innerHTML = `<span class="sr">${combo}</span>
      <svg viewBox="0 0 260 90" aria-hidden="true">
        ${sign(combo, 130, 14, width, 66, '#bf4516', '#100f25', 3)}
        ${sign(combo, 130, 7, width, 66, 'url(#sun)', '#100f25', 1.6)}
        ${sign(combo, 130, 7, width, 66, 'url(#sun)')}
      </svg>`;
    byId('badges').innerHTML = label('SCORE ' + s.score) + label('SHOTS ' + s.shotsFired)
      + label(s.hitsTaken ? 'HITS ' + s.hitsTaken : 'ZERO HITS');
    write('challenge', 'CAN YOU BEAT ' + (s.maxCombo >= 10 ? combo : s.score) + '?');
    const last = s.level === s.totalLevels;
    byId('btn-next').innerHTML = icon('play') + label(last ? 'PLAY AGAIN' : 'NEXT');
    show('btn-try-endless', last);
  }

  private changeScreen(s: Readonly<CoreState>, screen: string) {
    if (screen === 'menu' && this.screen !== 'rules' && this.screen !== '') {
      this.chapter = s.mode === 'endless' ? LEVELS[this.currentLevel - 1].chapter : s.chapter;
    }
    this.screen = screen;
    this.root.dataset.screen = screen;
    show('title', screen === 'title');
    // Keep the dashboard mounted between runs. A display:none round trip
    // discards its raster tiles and every SVG glyph has to be painted again.
    // showModal() already makes the rest of the page inert. Toggling
    // dashboard inertness again would stop and rebuild every coach animation.
    if (screen !== 'rules') byId('driving').inert = screen !== 'playing';
    if (screen === 'title') this.dashboard(s);
    show('curtain', ['menu', 'failed', 'won'].includes(screen));
    for (const id of ['menu', 'failed', 'won']) show(id, screen === id);
    const pause = byId('btn-pause');
    const action = screen === 'menu' ? (s.phase === 'paused' ? 'Resume' : 'Back') : 'Pause';
    if (pause.title !== action) {
      pause.innerHTML = icon(screen === 'menu' ? 'play' : 'pause');
      pause.setAttribute('aria-label', action);
      pause.title = action;
    }
    if (screen === 'menu') this.menu(s);
    if (screen === 'won' || screen === 'failed') this.result(s);
  }

  private dashboard(s: Readonly<CoreState>) {
    const old = this.previous;
    // Reuse the primed SVG label across Play and Resume.
    const level = s.mode === 'campaign' ? s.level : -s.endlessWave;
    if (level !== this.displayedLevel) {
      this.displayedLevel = level;
      write('level', s.mode === 'campaign' ? `CH ${s.chapter} · LV ${s.level}` : 'ENDLESS W' + s.endlessWave);
      const flow = flowBadge(s.flowTag);
      byId('flow-badge').innerHTML = flow;
      show('flow-badge', !!flow);
      byId('btn-select').classList.toggle('special', !!flow);
      byId('btn-select').setAttribute('aria-label', `Select level, ${s.levelName} ${flowNames[s.flowTag]}`);
    }
    if (s.weaponTier !== old?.weaponTier) {
      const weapon = byId('weapon');
      for (const node of weapon.children) {
        const tier = Number((node as HTMLElement).dataset.tier);
        node.classList.toggle('current', tier === s.weaponTier);
        node.setAttribute('aria-hidden', String(tier !== s.weaponTier));
      }
      weapon.classList.toggle('evolved', !!old && s.weaponTier > old.weaponTier);
    }
    if (s.hp !== old?.hp) {
      const armor = byId('armor');
      if (armor.children.length !== s.maxHp) {
        armor.innerHTML = `<span>${icon('shield')}${icon('broken')}</span>`.repeat(s.maxHp);
      }
      for (let i = 0; i < s.maxHp; i++) armor.children[i].classList.toggle('lost', i >= s.hp);
      armor.setAttribute('aria-label', `Armor ${s.hp} of ${s.maxHp}`);
    }
    if (s.score !== old?.score) count('points', s.score);
    if (s.combo !== old?.combo) {
      byId('combo').classList.toggle('live', s.combo >= 2);
      if (s.combo >= 2) count('combo-count', s.combo);
    }
    if (s.firepower !== old?.firepower) count('firepower', s.firepower);
    if (s.overdriveActive !== old?.overdriveActive) {
      byId('driving').classList.toggle('fever', s.overdriveActive);
    }
    if (!old || s.overdriveCharge !== old.overdriveCharge || s.overdriveTimer !== old.overdriveTimer ||
        s.overdriveActive !== old.overdriveActive) {
      const fraction = s.overdriveActive ? s.overdriveTimer / s.overdriveMax : s.overdriveCharge / 100;
      byId('charge').style.transform = `scaleX(${fraction})`;
      byId('drive').setAttribute('aria-valuenow', String(Math.round(100 * fraction)));
    }
    if (!old || old.tutorial.active !== s.tutorial.active) {
      byId('slide-rail').classList.toggle('live', s.tutorial.active || (s.mode === 'campaign' && s.level <= 3));
    }
    if (s.lane !== old?.lane) {
      byId('tutorial').dataset.lane = String(s.lane);
      byId('puck').style.transform = `translateX(${(s.lane - 1) * 100}%)`;
      if (old && ++this.laneChanges === 3) byId('slide-rail').classList.add('subtle');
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
    const boss = !!bossTarget(s);
    const canHint = s.phase === 'playing' && !s.tutorial.active && !boss;
    if (!this.crateHintSeen && canHint && s.entities.some(e =>
      e.alive && e.kind === 'supply_crate' && e.z >= s.z + 6 && e.z <= s.z + 44)) {
      this.crateHintSeen = true;
      this.crateHintUntil = s.elapsedTime + 2.2;
      this.onCrateHint();
    }
    byId('crate-hint').classList.toggle('live', canHint && s.elapsedTime < this.crateHintUntil);
    const previousBoss = old && !!bossTarget(old);
    if (boss !== previousBoss) byId('driving').classList.toggle('boss-live', boss);
    if (!boss) return;

    if (!previousBoss || s.bossPhase !== old.bossPhase || s.bossWeakLane !== old.bossWeakLane) {
      const multi = s.bossMaxPhases >= 2;
      for (const [i, pip] of [...byId('boss-phase').children].entries()) {
        pip.classList.toggle('lit', i < s.bossPhase);
        pip.classList.toggle('unused', !multi || i >= s.bossMaxPhases);
      }
      const weak = s.bossWeakLane;
      byId('boss').classList.toggle('weak', multi && weak !== null);
      if (multi && weak !== null) {
        caption('boss-aim', 'WEAK LANE: ' + lanes[weak].toUpperCase() + ' · 2× DPS!', '#fff175');
      }
    }
    if (!previousBoss || s.bossHp !== old.bossHp || s.bossMaxHp !== old.bossMaxHp) {
      byId('boss-health').querySelector('i')!.style.transform = `scaleX(${s.bossHp / s.bossMaxHp})`;
      count('boss-hp', Math.ceil(s.bossHp));
    }
  }

  // Prepare Replay under the modal while the dashboard is inert. Closing
  // normally restores the paused track from state on the next update.
  prepareGuide(s: Readonly<CoreState>, renderer: ThreeGameRenderer) {
    if (this.rulesOpen) this.dashboard(s);
    byId('tutorial').classList.add('live');
    this.paintGuide(s, renderer);
  }

  guideCaptions(t: CoreState['tutorial'], prime = false) {
    caption('step-count', `${t.stepIndex + 1}/${t.totalSteps}`, '#341927', prime);
    caption('instruction', t.prompt, '#fff28a', prime);
    caption('sub-hint', t.subHint, '#ffffff', prime);
  }

  private paintGuide(s: Readonly<CoreState>, renderer: ThreeGameRenderer): TutorialSpotlight {
    const t = s.tutorial;
    const old = this.previous?.tutorial;
    const tutorial = byId('tutorial');
    if (!old?.active || old.stepId !== t.stepId || old.prompt !== t.prompt || old.subHint !== t.subHint) {
      this.guideCaptions(t);
    }
    if (!old?.active || old.dragDirection !== t.dragDirection) tutorial.dataset.direction = t.dragDirection ?? 'hold';
    if (!old?.active || old.blocking !== t.blocking) tutorial.classList.toggle('blocking', t.blocking);

    const p = renderer.getTutorialSpotlightScreen(s);
    const { x, y, radius } = p?.visible ? p : {
      x: ((t.highlightLane ?? s.lane) + .5) * innerWidth / 3, y: innerHeight * .55,
      radius: Math.min(92, Math.max(42, innerWidth * .15)),
    };
    // The cyan border extends 9px beyond the 64px base radius. Its
    // entire 1.15x pulse scales with the parent, including that inset.
    const pulseScale = (64 + 9) / 64 * 1.15;
    const vw = innerWidth, vh = innerHeight;
    const margin = Math.min(Math.floor(Math.min(vw, vh) / 2), 4 + Math.ceil(24 * pulseScale));
    const cx = Math.max(margin, Math.min(vw - margin, Math.round(x)));
    const cy = Math.max(margin, Math.min(vh - margin, Math.round(y)));
    const room = Math.min(cx, cy, vw - cx, vh - cy) - 4;
    const cr = Math.max(1, Math.min(Math.round(radius), Math.floor(room / pulseScale)));
    // All five pieces share integer edges, including the last approach frame.
    const topY = cy - cr, botY = cy + cr;
    const leftX = cx - cr, rightX = cx + cr;
    byId('spotlight').style.transform = `translate3d(${cx}px,${cy}px,0) scale(${cr / 64})`;
    byId('veil-top').style.transform = `translate3d(0,0,0) scale(${vw},${topY})`;
    byId('veil-bottom').style.transform = `translate3d(0,${botY}px,0) scale(${vw},${vh - botY})`;
    byId('veil-left').style.transform = `translate3d(0,${topY}px,0) scale(${leftX},${cr * 2})`;
    byId('veil-right').style.transform = `translate3d(${rightX}px,${topY}px,0) scale(${vw - rightX},${cr * 2})`;
    return {
      active: true, blocking: t.blocking, stepId: t.stepId, highlightLane: t.highlightLane,
      dragDirection: t.dragDirection, x: cx, y: cy, radius: cr,
    };
  }

  update(s: Readonly<CoreState>, renderer: ThreeGameRenderer) {
    const screen = this.rulesOpen ? 'rules' : this.levelsOpen || s.phase === 'paused' ? 'menu' : s.phase;
    if (screen !== this.screen) this.changeScreen(s, screen);
    if (screen === 'playing') {
      this.dashboard(s);
      const active = s.tutorial.active;
      if (active !== this.previous?.tutorial.active) {
        const tutorial = byId('tutorial');
        tutorial.setAttribute('aria-hidden', String(!active));
        tutorial.classList.toggle('live', active);
      }
      this.tutorialSpotlight = active ? this.paintGuide(s, renderer) : idleSpotlight;
      this.previous = s;
    } else {
      this.tutorialSpotlight = idleSpotlight;
      this.previous = undefined;
    }
  }

  primaryButton(s: Readonly<CoreState>) {
    const id = this.rulesOpen ? 'close-rules' : this.levelsOpen || s.phase === 'paused' ? 'resume'
      : s.phase === 'title' ? 'play' : s.phase === 'won' ? 'next' : s.phase === 'failed' ? 'retry' : 'rules';
    return byId('btn-' + id) as HTMLButtonElement;
  }

  targets(s: Readonly<CoreState>): InteractiveTarget[] {
    const button = this.primaryButton(s);
    const { left, top, width, height } = button.getBoundingClientRect();
    const primary = {
      id: button.id, label: button.getAttribute('aria-label') || button.textContent!.trim(),
      x: left + width / 2, y: top + height / 2, radius: Math.min(width, height) / 2,
    };
    if (s.phase !== 'playing' || this.rulesOpen || this.levelsOpen) return [primary];
    const zones = lanes.map((name, lane) => ({
      id: 'lane-' + lane, label: name + ' lane', x: (lane + .5) * innerWidth / 3, y: innerHeight * .68,
      radius: Math.min(48, innerWidth * .12, innerHeight * .08),
    }));
    return [...zones, primary];
  }
}
