import { icon } from './hud';

// Lit top, front and shaded side of each toy.
const colors = {
  coral: ['#ffb098', '#ff505b', '#b3244a'],
  blue: ['#83ecff', '#2196ff', '#2053b9'],
  gold: ['#fff782', '#ffbe17', '#e27b0a'],
  violet: ['#e2baff', '#a15bf3', '#6332b4'],
  aqua: ['#abfffb', '#25d8ec', '#048abe'],
}
type Color = keyof typeof colors

const sky = `
  <rect width="240" height="108" rx="12" fill="#def4ff" stroke="none"/>
  <path fill="#fff" stroke="none" d="M0 34h10V23h21v8h13v10H0zm240-16h-11V9h-18v12h-14v9h43z"/>
  <path fill="#c6e6fb" stroke="none" d="M0 68l240-9v37q0 12-12 12H12Q0 108 0 96"/>`

function post(x: number, color: Color): string {
  const [light, front, side] = colors[color]
  return `<g transform="translate(${x} 0)" fill="${front}">
    <path d="M-5-24H5v48H-5z"/>
    <path fill="${side}" stroke="none" d="M1-23h3v46H1z"/>
    <path stroke="${light}" d="M-2-20v39"/>
    ${[-25, 24].map(y => `<g transform="translate(0 ${y})">
      <path d="M-8-3l5-3H8v9L3 6H-8z"/>
      <path fill="${light}" stroke="none" d="M-7-3l4-2H7L3-2H-7z"/>
      <path fill="${side}" stroke="none" d="M3-2l4-2v7L3 5z"/>
    </g>`).join('')}
  </g>`
}

function pane(width: number, color: Color): string {
  const [light, front, side] = colors[color]
  return `<g stroke="none">
    <rect y="-23" width="${width}" height="46" fill="${front}" stroke="${side}"/>
    <path fill="${light}" d="M0-22h${width}v5H0zM0 18h${width}v4H0z"/>
    <path fill="#fff" opacity=".24" d="M0-20h${width}v7L0 2zM0 17l21-36h9L8 17z"/>
    <path stroke="#fff" d="M0-20h${width}M0 20h${width}"/>
  </g>`
}

const arrow = `<g fill="#ffc119">
  <path d="M-20-7H-3v-10L20 0-3 17V7h-17z" stroke-width="3"/>
  <path fill="#fff699" stroke="none" d="M-18-5h17v-8L15-1 0-7v6h-18z"/>
  <path fill="#fa810e" stroke="none" d="M-18 2H0v6l15-8L-1 13V5h-17z"/>
</g>`

const hit = `<path fill="#fffbd2" stroke="#ffad00" d="M0-14l3 9 9-4-5 8 9 4-11 1-2 10-5-9-11 5 6-10-7-6 11 2z"/>`

// Draw the numerals as strokes so even a fontless WebView gets the same signs.
const digits = [
  'M-4-3L1-6V6M-4 6H5',
  'M-4-3C-3-8 5-7 4-2Q4 0-4 6H5',
  'M-4-5Q4-8 4-3Q4 0-1 0Q4 0 4 3Q4 8-4 5',
  'M1-6L-5 2H5M3-6V6',
]

function sign(label: string, strokes: string): string {
  return `<g fill="none">
    <title>${label}</title>
    <path d="${strokes}" stroke-width="10"/>
    <path d="${strokes}" stroke="white" stroke-width="5.5"/>
  </g>`
}

function cube(x: number, y: number, size: number, color: Color, angle = 0): string {
  const [light, front, side] = colors[color]
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size / 16})" stroke-width="1.6">
    <path fill="${front}" d="M-8-5l5-4L8-7V5L3 9-8 7z"/>
    <path fill="${light}" stroke="none" d="M-7-5l4-3 10 2-4 3z"/>
    <path fill="${side}" stroke="none" d="M3-3l4-3V5L3 8z"/>
    <path fill="none" stroke="#fff" stroke-width="1.2" d="M-6 0v-4l7 1"/>
  </g>`
}

const hazard = `<rect x="2" y="81" width="236" height="25" rx="12.5" fill="#e83148" stroke="#a91c39"/>`
const bolt = `<path fill="#ffef64" d="M9 0h6l-5 8h6L3 21l3-9H0z"/>`

function ruleCards(): string {
  return `<article>
    <svg viewBox="0 0 240 108" role="img" aria-label="Shoot -8 to flip it to +12. Red drains power. Zero power means defeat." stroke="#153457" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      ${sky}
      <path stroke="#94bfe4" stroke-width="6" d="M12 66l75 5m66 0 75-5"/>
      <g transform="translate(14 37) skewY(4)">
        ${pane(73, 'coral')}
        ${post(0, 'coral')}${post(73, 'coral')}
        ${sign('-8', 'M18 0H29M46 0C36 0 36-12 46-12S56 0 46 0C35 0 35 12 46 12S57 0 46 0Z')}
      </g>
      <g transform="translate(120 40)">${arrow}</g>
      <g transform="translate(153 42) skewY(-4)">
        ${pane(73, 'blue')}
        ${post(0, 'blue')}${post(73, 'blue')}
        ${sign('+12', 'M12 0H25M18.5-6.5V6.5M32-6L38-10V10M33 10H43M49-5C51-14 64-11 62-4Q62-1 49 10H63')}
      </g>
      <path stroke="#168dff" stroke-width="6" d="M18 75l13-15"/>
      <path stroke="#fff" stroke-width="3" d="M18 75l13-15"/>
      <g transform="translate(32 57) scale(.87)">${hit}</g>
      <path fill="white" stroke="#20c7ff" d="M211 4l3 10 9 3-9 3-3 10-3-10-9-3 9-3zM167 52l2 6 7 2-7 2-2 7-2-7-6-2 6-2z"/>
      ${hazard}
      <g fill="white" stroke="none" font-size="17" font-weight="950">
        <title>RED = -⚡ · ⚡0 = LOSE!</title>
        <text x="13" y="100" textLength="40" lengthAdjust="spacingAndGlyphs">RED</text>
        <path stroke="white" stroke-width="2.8" d="M59 92h11m-11 5h11m7-2.5h6M151 92h11m-11 5h11"/>
        <g transform="translate(85 83)">${bolt}</g>
        <circle cx="109" cy="94" r="2.5"/>
        <g transform="translate(117 83)">${bolt}</g>
        <text x="134" y="100">0</text>
        <text x="168" y="100" textLength="59" lengthAdjust="spacingAndGlyphs">LOSE!</text>
      </g>
    </svg>
    <h3>Flip Red — Don<span class="apostrophe">'</span>t Hit <span class="bolt">⚡</span>0!</h3>
    <p>Drag to aim. Auto-fire flips red to blue! Red drains <span class="bolt">⚡</span>. At 0 you lose!</p>
  </article>
  <article>
    <svg viewBox="0 0 240 108" role="img" aria-label="Push the divider toward red. Choose ×2 over ÷2." stroke="#153457" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      ${sky}
      <path stroke="#94bfe4" stroke-width="6" d="M11 91h121m29 9h66"/>
      <g transform="translate(13 52) scale(1 1.24)">
        ${pane(88, 'blue')}
        <g transform="translate(88 0)">${pane(31, 'coral')}</g>
        ${post(0, 'blue')}${post(119, 'coral')}
        <path stroke="#fff" stroke-width="3" stroke-dasharray="4 6" d="M50-25v50"/>
        <path stroke-width="11" d="M16 0h20M26-10v20M98 0h11"/>
        <path stroke="#fff" stroke-width="6" d="M16 0h20M26-10v20M98 0h11"/>
        ${post(88, 'gold')}
        <g transform="translate(71 0)">${arrow}</g>
      </g>
      <path stroke="#168dff" stroke-width="6" d="M28 101l8-19"/>
      <path stroke="#fff" stroke-width="3" d="M28 101l8-19"/>
      <g transform="translate(38 78) scale(.85)">${hit}</g>
      <g transform="translate(159 30) skewY(-4) scale(1 .74)">
        ${pane(67, 'violet')}
        ${post(0, 'violet')}${post(67, 'gold')}
        ${sign('×2', 'M14-7L28 7M14 7L28-7M38-6C40-15 56-13 53-4Q52 0 38 11H54')}
      </g>
      <g transform="translate(159 83) skewY(-4) scale(1 .74)">
        ${pane(67, 'coral')}
        ${post(0, 'coral')}${post(67, 'coral')}
        ${sign('÷2', 'M14 0H28M21-10v.1M21 10v.1M38-6C40-15 56-13 53-4Q52 0 38 11H54')}
      </g>
    </svg>
    <h3>Dynamic Split &amp; ×2</h3>
    <p>Shoot blue to push the divider. Stack + before ×2. Dodge ÷2!</p>
  </article>
  <article>
    <svg viewBox="0 -14 240 108" role="img" aria-label="Gold barrels upgrade your weapon through four tiers." stroke="#153457" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <rect y="-14" width="240" height="108" rx="12" fill="#fff4d9" stroke="none"/>
      <path fill="#ffdb66" stroke="none" d="M9 42L1 21l17 5L16 5l15 14L43 1l2 20 21-9-10 21 13 8-14 6 7 22-19-9-9 17-7-16-23 8 9-17L0 49z"/>
      <ellipse cx="33" cy="64" rx="26" ry="5" fill="#eeb253" stroke="none"/>
      <g transform="translate(32 39) rotate(-12)">
        <path fill="#ffbb13" d="M-19-19h36l9 10v19l-9 10h-36l-8-10V-9z"/>
        <path fill="#ffec76" stroke="none" d="M-24-9l6-8h31l-5 8z"/>
        <path fill="#eb7c08" stroke="none" d="M-25 8L8 9l6 9h-32z"/>
        <path fill="#457ccb" d="M-21-11l7-9h6l-7 10v20l7 10h-6l-7-9zM6-11l7-9h6l-7 10v20l7 10h-6l-7-9z"/>
        <path fill="#ffe451" d="M12-10l7-9 8 9v20l-8 9-7-9z"/>
        <path stroke="#c36a05" stroke-width="4" d="M19-8V8"/>
        <path fill="#fff9c9" stroke="#97440a" stroke-width="1.6" d="M-5-11l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/>
      </g>
      <g transform="translate(49 18) scale(.7)">${hit}</g>
      <g transform="translate(88 27) rotate(-13)">
        <path fill="#2452a1" d="M-13 3H-2l-2 15h-12z"/>
        <rect x="-17" y="-13" width="24" height="13" rx="6" fill="#87edff"/>
        <path stroke="#ffae00" stroke-width="5" d="M-12-8h10"/>
        <path fill="#259fff" d="M-18-6H9l5 4v9h-32z"/>
        <path stroke="#aefaff" d="M-14-3H7"/>
        <rect x="11" y="-6" width="8" height="15" rx="2" fill="#ffbe17"/>
        <path stroke-width="4" d="M18-1v5"/>
      </g>
      <g transform="translate(130 27) rotate(-13)">
        <path fill="#b92e46" d="M-15 0h10v16h-12z"/>
        <path fill="#fe5354" d="M-18-9l6-5H4V8h-22z"/>
        <path stroke="#ffb19d" d="M-15-8H-3"/>
        <path fill="#ffca20" d="M-16-3h8v8h-8z"/>
        ${[-1, 0, 1].map(i => `<g transform="translate(0 ${i * 10})">
          <path fill="#7692b5" d="M-3-3H9v6H-3z"/>
          <rect x="8" y="-5" width="10" height="10" rx="2" fill="#ff655c"/>
          <path stroke-width="4" d="M14-1v2"/>
        </g>`).join('')}
      </g>
      <g transform="translate(174 27) rotate(-13)">
        <path fill="#9a5eef" d="M-19-10h14V9h-14zM-16-10v-6h9v6"/>
        <path fill="#ffbf22" d="M-18 3h8v12h-8z"/>
        <path stroke="#324b76" stroke-width="5" d="M-6-8h20M-6 0h20M-6 8h20"/>
        <path stroke="#bae5ff" d="M-6-9h20M-6-1h20M-6 7h20"/>
        <rect x="-7" y="-13" width="7" height="26" rx="3" fill="#c780ff"/>
        <ellipse cx="13" rx="7" ry="13" fill="#9051e8"/>
        <path stroke-width="5" d="M14-7h.1M11 0h.1M14 7h.1"/>
      </g>
      <g transform="translate(215 27) rotate(-13)">
        <path fill="#2354c3" d="M-19-10H0V9h-9v8h-9z"/>
        <path fill="#ffbf1c" d="M-15-10l4-6H0v6zM-5-11H2v22h-7z"/>
        <path fill="#3ceaff" d="M-15-5h6V5h-6zM2-6h11l9 6-9 6H2z"/>
        <path fill="#ae5ce8" d="M2-8h5V8H2z"/>
        <path stroke="#fff" d="M10-2h4l3 2"/>
      </g>
      <path stroke-width="7" d="M88 63h129"/>
      <path stroke="#ffc526" stroke-width="3" d="M88 63h129"/>
      ${[88, 130, 174, 217].map((x, i) => `<g transform="translate(${x} 63)">
        <circle r="12" fill="#fff"/>
        <path d="${digits[i]}" fill="none" stroke-width="3.5"/>
      </g>`).join('')}
    </svg>
    <h3>Blast Barrels &amp; Evolve</h3>
    <p>Blast gold barrels for guns or drones. Laser Cannon pierces armor!</p>
  </article>
  <article>
    <svg viewBox="0 0 240 108" role="img" aria-label="Sweep both arms. If Soda-Bot reaches you, you lose." stroke="#153457" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      ${sky}
      <path fill="#ffcf26" stroke="#ff8b16" d="M3 30l30-7L21 4l29 13 9-15 8 14 33-12-9 16 31 11-32 4 12 17-31-9-20 10 1-11-34 8 16-15z"/>
      ${cube(12, 13, 14, 'blue', -23)}
      ${cube(14, 45, 12, 'violet', 24)}
      ${cube(29, 27, 17, 'coral', 21)}
      ${cube(39, 9, 10, 'gold', 11)}
      ${cube(107, 11, 12, 'aqua', -13)}
      ${cube(108, 45, 15, 'blue', 24)}
      <ellipse cx="64" cy="52" rx="25" ry="3" stroke="none" fill="#96bee1"/>
      <g transform="translate(64 30) rotate(7) scale(.75)">
        <path fill="#2063bb" d="M-15 12h11v18h-17v-7h6zM4 12h11v11h6v7H4z"/>
        <path stroke="#ffcb26" stroke-width="4" d="M-13 21h5m16 0h5"/>
        <path fill="#ef424b" d="M-17-6h34v18l-5 5h-24l-5-5z"/>
        <path fill="#ffce28" d="M-10 4h20v8h-20z"/>
        <path stroke-width="3" d="M-5 7v2m5-2v2m5-2v2"/>
        <path stroke-width="3" d="M-9-21l-3-11m21 11 3-11"/>
        <g fill="#ff5152"><circle cx="-12" cy="-32" r="3.5"/><circle cx="12" cy="-32" r="3.5"/></g>
        <path fill="#ff5b51" d="M-21-20l6-5h31l6 5V-2l-6 4h-37z"/>
        <path fill="#ffac79" stroke="none" d="M-18-20l4-4h29l4 4z"/>
        <path fill="#c32d46" d="M16-16l6-4v18l-6 4z"/>
        <rect x="-18" y="-17" width="31" height="16" rx="3" fill="#113457" stroke="#ffca27" stroke-width="3"/>
        <path stroke="#7cffff" stroke-width="5" d="M-10-11v4m14-4v4"/>
        <path fill="#ff524f" d="M17 4l7-9 8 4-2 13-8 1z"/>
        <path fill="#2666be" d="M28-4l-2-9 5-6h6v7h4v-7l6 3v11l-6 5H31z"/>
        <path fill="#ffcb28" d="M25-6l11 4-2 7-11-4z"/>
      </g>
      ${cube(39, 42, 15, 'gold', -19)}
      <g fill="#1596ff">
        <title>← SWEEP →</title>
        <path d="M4 67l14-10v6h12v8H18v6zM128 67l-14-10v6h-12v8h12v6z"/>
        <text x="34" y="73" textLength="64" lengthAdjust="spacingAndGlyphs" font-size="17" font-weight="950" fill="#103a79" stroke="none">SWEEP</text>
      </g>
      <g fill="#ff4857" stroke="#ab1e3d">
        <path d="M121 21h5v18h-5zm10 0h7v18h-7zm12 0h17V11l24 19-24 19V39h-17z"/>
        <path stroke="#ffc3aa" stroke-width="3" d="M146 25h18v-6l12 10"/>
      </g>
      <g transform="translate(211 30)">
        <path fill="#207eef" d="M-15 1h30v20H-15zM-20 3v-16l8-8h24l8 8V3z"/>
        <path stroke="#78e2ff" stroke-width="3" d="M-16-10l7-7H9"/>
        <path fill="#ffcf29" d="M-4-21h8V-9h-8zM-16 15h32v6h-32z"/>
        <rect x="-21" y="-8" width="42" height="17" rx="6" fill="#143564"/>
        <path stroke="#9dfbff" stroke-width="5" d="M-9-2v4M6-2v4"/>
        <text y="43" text-anchor="middle" font-size="17" font-weight="950" fill="#103a79" stroke="none">YOU</text>
      </g>
      ${hazard}
      <g fill="white" stroke="none" font-size="17" font-weight="950">
        <title>REACHES YOU = LOSE!</title>
        <text x="13" y="100" textLength="132" lengthAdjust="spacingAndGlyphs">REACHES YOU</text>
        <path stroke="white" stroke-width="2.8" d="M151 92h11m-11 5h11"/>
        <text x="168" y="100" textLength="59" lengthAdjust="spacingAndGlyphs">LOSE!</text>
      </g>
    </svg>
    <h3>Sweep Before Boss Arrives!</h3>
    <p>Sweep left &amp; right! Shatter every Boss cube before it reaches you!</p>
  </article>`
}

export function createRulesModal(dialog: HTMLDialogElement, close: () => void) {
  // Software rendering keeps the closed book laid out for its next opening.
  dialog.inert = true;
  dialog.innerHTML = `<section class="rulebook">
    <header>
      <h2 id="rules-heading">HOW TO PLAY</h2>
      <button class="toy tool coral" aria-label="Close rules" data-ui-id="close-rules">${icon('close')}</button>
    </header>
    <div class="cards" tabindex="0">${ruleCards()}</div>
    <footer>
      <button class="toy blue" data-ui-id="replay-tutorial">REPLAY TUTORIAL</button>
      <button class="toy gold primary" data-ui-id="rules-play"></button>
    </footer>
  </section>`;
  const primary = dialog.querySelector<HTMLButtonElement>('.primary')!;
  const closeBtn = dialog.querySelector<HTMLButtonElement>('[data-ui-id=close-rules]')!;
  const cards = dialog.querySelector<HTMLElement>('.cards')!;
  let pressed: { button: HTMLButtonElement; id: number } | null = null;
  let swallowGhostClickUntil = 0;
  document.addEventListener('pointerdown', () => {
    swallowGhostClickUntil = 0;
  }, true);
  document.addEventListener('click', event => {
    if (swallowGhostClickUntil && performance.now() < swallowGhostClickUntil) {
      swallowGhostClickUntil = 0;
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }, true);
  // After a backdrop swipe Chromium can deliver both touch pointer events
  // but omit the click. Complete that tap here and consume any later click
  // that would otherwise land on the game underneath the closed dialog.
  for (const button of dialog.querySelectorAll('button')) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || (button !== closeBtn && event.pointerType !== 'touch')) return;
      pressed = { button, id: event.pointerId };
    });
    button.addEventListener('pointerup', event => {
      if (pressed?.id !== event.pointerId || pressed.button !== button) return;
      pressed = null;
      const r = button.getBoundingClientRect();
      const pad = button === closeBtn ? 12 : 0;
      if (event.clientX < r.left - pad || event.clientX > r.right + pad ||
          event.clientY < r.top - pad || event.clientY > r.bottom + pad) return;
      event.preventDefault();
      event.stopPropagation();
      if (button === closeBtn) close();
      else button.click();
      swallowGhostClickUntil = performance.now() + 450;
    });
    button.addEventListener('pointercancel', () => { pressed = null; });
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
  return (label: string) => {
    pressed = null;
    primary.textContent = label;
    dialog.inert = false;
    dialog.showModal();
    // A sandboxed portal blocks declarative autofocus when the rules are pre-painted.
    primary.focus({ preventScroll: true });
    cards.scrollTop = 0;
  };
}
