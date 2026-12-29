import type { CoreState } from '../core/types';
import type { ThreeRenderer } from '../render/threeRenderer';

const gate = `<svg viewBox="0 0 36 30" aria-hidden="true">
  <path fill="#ff6067" stroke="#b82a41" stroke-width="2" d="M2 5h14v20H2z"/>
  <path fill="#30bdff" stroke="#1359b3" stroke-width="2" d="M19 5h15v20H19z"/>
  <path stroke="white" stroke-width="3" d="M5 15h8m9 0h9m-4.5-4.5v9"/>
</svg>`;
const barrel = `<svg viewBox="0 0 36 30" aria-hidden="true">
  <g transform="rotate(-16 18 15)" fill="#ffcd32" stroke="#985008" stroke-width="1.8">
    <rect x="2" y="4" width="31" height="22" rx="6"/><ellipse cx="28" cy="15" rx="5.5" ry="11" fill="#ff9924"/>
    <path stroke="#474869" stroke-width="3" fill="none" d="M9 4q-6 11 0 22M24 4q-6 11 0 22"/>
    <path d="M16 7l-6 9h4l-1 6 6-9h-4z" fill="white" stroke="none"/>
  </g>
</svg>`;
const sweepIcon = (path: string) => `<svg viewBox="0 0 36 30" aria-hidden="true">
  <path fill="#2196ff" stroke="#113e87" stroke-width="1.8" stroke-linejoin="round"
    d="${path}"/>
</svg>`;
const singleArrow = sweepIcon('M2 11h18V4l14 11-14 11v-7H2z');
const steps = [
  {
    symbol: gate,
    text: 'Slide left/right — shoot the <b>RED</b> gate to flip <strong>BLUE!</strong>',
    retry: 'Missed! Slide over — flip the NEXT <b>RED</b> gate <strong>BLUE!</strong>',
  },
  {
    symbol: barrel,
    text: 'Blast the <em>GOLD</em> barrel to evolve your weapon!',
    retry: 'Missed! Slide &amp; smash the rescue <em>GOLD</em> barrel!',
  },
  {
    symbol: sweepIcon('M1 15 11 5v7h14V5l10 10-10 10v-7H11v7z'),
    text: 'Sweep <strong>LEFT &amp; RIGHT</strong> — blast Soda-Bot<span class="apostrophe">\'</span>s outer arms!',
    retry: 'No upgrade — sweep left &amp; right on Boss arms!',
  },
];

// Later mechanics get a cue on their first campaign appearance.
const tips: Record<number, string> = {
  2: 'Steer through <strong>blue</strong> gates to gain power!',
  3: 'Blast the <em>gold</em> barrel first, then flip <b>red!</b>',
  4: '<b>HARD!</b> Blast <em>gold</em> early to power through armor!',
  5: 'Shoot <strong>blue</strong> to push the divider wider!',
  10: 'Chapter Boss ahead! Charge <strong>blue</strong> for extra firepower!',
  11: 'Stack <strong>+</strong> before <strong>×2</strong>. Dodge <b>÷2!</b>',
  12: 'Track the moving divider. Stay on <strong>blue!</strong>',
  21: 'Blast <em>gold</em> for the armor-piercing Laser Cannon!',
};

export class Onboarding {
  private readonly focus: HTMLElement;
  private readonly cue: HTMLElement;
  private readonly skip: HTMLButtonElement;
  private previous = '';

  constructor(private root: HTMLElement, private renderer: ThreeRenderer) {
    root.innerHTML = `
      <style>
        #guide[data-cue^="boss_sweep"] { transition: none; }
        #hud:has(+ #guide[data-cue="boss_sweep"]) .rail svg,
        #hud:has(+ #guide[data-cue="boss_sweep_left"]) .rail svg:first-of-type,
        #hud:has(+ #guide[data-cue="boss_sweep_right"]) .rail svg:last-of-type {
          color: #fff18c;
          animation: sweep-pulse .65s ease-in-out infinite alternate;
        }
        @keyframes sweep-pulse { to { scale: 1.2; color: #ffca31; } }
        /* Draw the arrows even in WebViews missing the arrow glyphs. */
        .cue .sweep-arrow {
          display: inline-block;
          width: 1.1em;
          height: .85em;
          vertical-align: -.07em;
          overflow: hidden;
          text-indent: -2em;
          background: currentColor;
          clip-path: polygon(0 37%, 55% 37%, 55% 0, 100% 50%, 55% 100%, 55% 63%, 0 63%);
        }
        [data-cue="boss_sweep_left"] .cue :is(svg, .sweep-arrow) { scale: -1 1; }
      </style>
      <div class="hint">
        <span class="cue" aria-live="polite"></span>
        <button data-ui-id="skip" disabled>SKIP</button>
      </div>
      <div class="focus" aria-hidden="true"></div>
      <svg class="hand" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="15" cy="10" r="9" fill="#ffdc44" stroke="white" stroke-width="2"/>
        <path fill="white" stroke="#103a79" stroke-width="2.6" stroke-linejoin="round"
          d="M12 26V10a3.5 3.5 0 0 1 7 0v10q3-5 7 0 4-3 7 2 7-1 7 6v3q0 6-6 12H17L5 30q-4-7 2-7z"/>
        <path fill="#77ceff" d="M15 38h21l-3 4H18z"/>
      </svg>`;
    this.focus = root.querySelector('.focus')!;
    this.cue = root.querySelector('.cue')!;
    this.skip = root.querySelector('button')!;
  }

  update(s: Readonly<CoreState>): void {
    const step = s.onboardingStep;
    const first = s.level === 1 && step < 3;
    const row = s.gateRows.find(g => !g.consumed);
    const invest = s.level === 3 || s.level === 4;
    const upgrade = s.level === 21 ? s.barrels.find(b => b.reward === 'weapon_tier_4') :
      invest ? s.barrels[0] : undefined;
    // Only steer toward the expensive flip after the barrel actually paid out.
    const red = invest && s.barrelsDestroyed > 0 && row === s.gateRows[0]
      ? row?.panels.find(p => !p.isPositive) : undefined;
    let target = first ? step : 0;
    let tip = '';
    if (s.level === 10 && s.phase === 'boss_fight') {
      target = 2;
      tip = 'Sweep <strong>both arms</strong> to finish the Chapter Boss!';
    } else if (red) {
      tip = 'Switch lanes! Flip <b>red</b> for more power!';
    } else if (s.level === 21 && row === s.gateRows[0]) {
      tip = 'Take <strong>blue</strong>, then blast <em>gold</em> for the Laser Cannon!';
    } else if (upgrade) {
      target = 1;
      if (!upgrade.destroyed && !upgrade.passed) tip = tips[s.level];
    } else if (row === s.gateRows[0] || (s.level === 11 && row?.panels.some(p => p.op === 'mul'))) {
      tip = tips[s.level];
    }
    const active = s.mode === 'campaign' && !s.onboardingSkipped && (first || !!tip);
    const key = active ? `${s.level}-${target}-${s.onboardingCue}` : '';
    if (key !== this.previous) {
      const retry = first && s.onboardingCue === (step === 0 ? 'missed_gate_retry' : 'missed_barrel_retry');
      this.root.dataset.cue = active ? s.onboardingCue : 'default';
      this.previous = key;
      this.root.classList.toggle('active', !!key);
      this.root.classList.toggle('slide', active && (!first || step === 0));
      this.root.classList.toggle('retry', retry);
      this.skip.disabled = !key;
      this.root.inert = !key;
      if (active) {
        let symbol = steps[target].symbol;
        let text = first ? steps[step][retry ? 'retry' : 'text'] : tip;
        if (s.onboardingCue === 'boss_sweep_left' || s.onboardingCue === 'boss_sweep_right') {
          const left = s.onboardingCue === 'boss_sweep_left';
          symbol = singleArrow;
          const arrow = `<span class="sweep-arrow">${left ? '←' : '→'}</span>`;
          text = `Slide <strong>${left ? 'LEFT' : 'RIGHT'} ${arrow}</strong> to smash the last Boss cubes!`;
        }
        this.cue.innerHTML = `<small>${first ? (step + 1) + '/3' : 'TIP'}</small>${symbol}<span>${text}</span>`;
      }
    }
    if (!active) return;
    const panel = red ?? row?.panels.find(p => p.isPositive) ?? row?.panels[0];
    const b = upgrade ?? s.barrels.find(barrel => !barrel.destroyed && !barrel.passed);
    const structure = s.walls.find(w => !w.passed && w.aliveCount) ?? s.boss;
    if (target === 0 && row && panel) this.highlight(s, (panel.minX + panel.maxX) / 2, 1, row.z, panel.maxX - panel.minX, 2.3);
    else if (target === 1 && b) this.highlight(s, b.x, .8, b.z, 1.9, 1.7);
    else if (target === 2 && structure) this.highlight(s, structure.centerX, structure.height / 2, structure.z, structure.width, structure.height);
    else this.focus.hidden = true;
  }

  private highlight(s: Readonly<CoreState>, x: number, y: number, z: number, w: number, h: number): void {
    // Bracket the projected outline, leaving the number and shots unobstructed.
    this.focus.hidden = z < s.playerZ + 2;
    if (this.focus.hidden) return;
    const a = this.renderer.worldToScreen(x - w / 2, y + h / 2, z, s.playerZ);
    const b = this.renderer.worldToScreen(x + w / 2, y - h / 2, z, s.playerZ);
    this.focus.style.transform = `translate(${a.x - 8}px,${a.y - 8}px)`;
    this.focus.style.width = `${b.x - a.x + 16}px`;
    this.focus.style.height = `${b.y - a.y + 16}px`;
  }
}
