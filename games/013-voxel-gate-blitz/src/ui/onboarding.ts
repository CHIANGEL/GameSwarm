import type { CoreState, GatePanel, VoxelStructure, WeaponBarrel } from '../core/types';
import type { ThreeRenderer } from '../render/threeRenderer';

export interface OnboardingTelemetry {
  active: boolean;
  step: CoreState['onboardingStep'];
  cue: CoreState['onboardingCue'];
  spotlightActive: boolean;
  pulseVisible: boolean;
  handVisible: boolean;
  trailVisible: boolean;
}

const gate = `<svg viewBox="0 0 36 30" aria-hidden="true">
  <path fill="#ff6067" stroke="#b82a41" stroke-width="2" d="M2 5h14v20H2z"/>
  <path fill="#30bdff" stroke="#1359b3" stroke-width="2" d="M19 5h15v20H19z"/>
  <path stroke="white" stroke-width="3" d="M5 15h8m9 0h9m-4.5-4.5v9"/>
</svg>`;
// Flat facets avoid a cold rotated ellipse/rounded-rect raster pass on the
// same frame as the first gate flip on software WebGL.
const barrel = `<svg viewBox="0 0 36 30" aria-hidden="true" stroke-linejoin="round">
  <path d="M2 12 6 7 25 2 31 5 35 17 31 23 11 28 6 25z" fill="#ffcd32" stroke="#985008" stroke-width="2"/>
  <path d="M3 12 6 8 25 3 28 6z" fill="#fff692"/>
  <path d="M26 3 31 6 34 17 31 22 26 18 23 8z" fill="#ff9924" stroke="#985008" stroke-width="1.5"/>
  <path d="M8 7 6 12 10 24 13 27M21 4 19 9 23 21 26 24" fill="none" stroke="#474869" stroke-width="2.8"/>
  <path d="M16 8l-5 10 4-1v6l5-11-4 1z" fill="white"/>
</svg>`;
const sweepIcon = (path: string) => `<svg viewBox="0 0 36 30" aria-hidden="true">
  <path fill="#2196ff" stroke="#113e87" stroke-width="1.8" stroke-linejoin="round"
    d="${path}"/>
</svg>`;
const singleArrow = sweepIcon('M2 11h18V4l14 11-14 11v-7H2z');
const steps = [
  {
    symbol: gate,
    text: 'Slide LEFT — auto-fire flips the <b>RED</b> gate <strong>BLUE!</strong>',
    retry: 'Missed! Slide over — flip the NEXT <b>RED</b> gate <strong>BLUE!</strong>',
  },
  {
    symbol: barrel,
    text: 'Slide RIGHT — blast <em>GOLD</em> barrel!',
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
  private subject?: GatePanel | WeaponBarrel | VoxelStructure;
  private introducedAt = 0;
  private startX = 0;

  constructor(private root: HTMLElement, private renderer: ThreeRenderer) {
    root.innerHTML = `
      <div class="focus" aria-hidden="true">
        <div class="spotlight"><i></i><i></i><i></i><i></i></div>
        <div class="focus-ring"></div>
      </div>
      <div class="gesture" aria-hidden="true">
        <svg class="trail" viewBox="0 0 160 24" preserveAspectRatio="none" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M150 12H11" stroke="#103a79" stroke-width="10"/>
          <path d="M150 12H11" stroke="currentColor" stroke-width="7"/>
          <path class="dashes" d="M150 12H11" stroke="#fff" stroke-width="4" stroke-dasharray="6 10"/>
          <path class="arrow" d="M14 4 4 12l10 8"/>
          <path class="arrow return" d="m146 4 10 8-10 8"/>
        </svg>
        <svg class="hand" viewBox="0 0 48 48">
          <circle cx="15" cy="10" r="9" fill="#ffdc44" stroke="#103a79" stroke-width="2"/>
          <path fill="white" stroke="#103a79" stroke-width="2.6" stroke-linejoin="round"
            d="M12 26V10a3.5 3.5 0 0 1 7 0v10q3-5 7 0 4-3 7 2 7-1 7 6v3q0 6-6 12H17L5 30q-4-7 2-7z"/>
          <path fill="#77ceff" d="M15 38h21l-3 4H18z"/>
        </svg>
      </div>
      <div class="hint">
        <span class="cue" aria-live="polite"></span>
        <button data-ui-id="skip" disabled>SKIP</button>
      </div>`;
    this.focus = root.querySelector('.focus')!;
    this.cue = root.querySelector('.cue')!;
    this.skip = root.querySelector('button')!;
    // Render the other cue shapes in the title's existing HUD pre-paint.
    // This keeps their first rasterization off the flip and upgrade frames.
    const app = root.parentElement;
    if (app?.classList.contains('software')) {
      const icons = document.createElement('span');
      icons.className = 'cue cue-warmup';
      icons.setAttribute('aria-hidden', 'true');
      icons.innerHTML = barrel + steps[2].symbol + singleArrow;
      root.appendChild(icons);
      app.addEventListener('play-ready', () => icons.remove(), { once: true });
    }
  }

  getTelemetry(s: Readonly<CoreState>): OnboardingTelemetry {
    // Menus and Help can suspend painting without a guide update.
    const active = s.status === 'playing' && !s.rulesModalOpen && !s.onboardingSkipped &&
      this.root.classList.contains('active');
    const spotlightActive = active && !this.focus.hidden;
    return {
      active, step: s.onboardingStep, cue: s.onboardingCue,
      spotlightActive, pulseVisible: spotlightActive, handVisible: active, trailVisible: active,
    };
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
    if (!active && !this.previous) return;
    // Keep the same lane through the flip. The other panel starts blue.
    const panel = first ? row?.panels[0] : red ?? row?.panels.find(p => p.isPositive) ?? row?.panels[0];
    const b = upgrade ?? s.barrels.find(barrel => !barrel.destroyed && !barrel.passed);
    const x = target === 1 ? b?.x ?? 0 : panel ? (panel.minX + panel.maxX) / 2 : 0;
    const tone = target === 1 ? 'gold' : target === 0 && !panel?.isPositive ? 'red' : 'blue';
    const direction = target !== 2 ? (x < 0 ? 'left' : 'right') :
      s.onboardingCue === 'boss_sweep_left' ? 'left' : s.onboardingCue === 'boss_sweep_right' ? 'right' : 'sweep';
    const key = active ? `${s.level}-${target}-${s.onboardingCue}-${tone}-${direction}` : '';
    if (key !== this.previous) {
      const retry = first && s.onboardingCue === (step === 0 ? 'missed_gate_retry' : 'missed_barrel_retry');
      this.root.dataset.cue = active ? s.onboardingCue : 'default';
      this.previous = key;
      this.root.classList.toggle('active', !!key);
      this.root.classList.toggle('tutorial', first);
      this.root.classList.toggle('retry', retry);
      this.skip.disabled = !key;
      this.root.inert = !key;
      if (active) {
        this.root.dataset.tone = tone;
        this.root.dataset.direction = direction;
        this.root.classList.toggle('tip', !first);
        let symbol = steps[target].symbol;
        let text = first ? steps[step][retry ? 'retry' : 'text'] : tip;
        if (s.onboardingCue === 'collect_flipped_gate') {
          symbol = singleArrow;
          text = 'Hold <strong>LEFT</strong> — collect <strong>BLUE +<span class="bolt">⚡</span>!</strong>';
        } else if (s.onboardingCue === 'boss_sweep_left' || s.onboardingCue === 'boss_sweep_right') {
          const left = s.onboardingCue === 'boss_sweep_left';
          symbol = singleArrow;
          const arrow = `<span class="sweep-arrow">${left ? '←' : '→'}</span>`;
          text = `Slide <strong>${left ? 'LEFT' : 'RIGHT'} ${arrow}</strong> to smash the last Boss cubes!`;
        }
        this.cue.innerHTML = `<small>${first ? (step + 1) + '/3' : 'TIP'}</small>${symbol}<span>${text}</span>`;
      }
    }
    if (!active) return;
    if (target === 0 && row && panel) {
      this.updateDim(s, panel, x);
      this.highlight(s, x, row.z, panel.maxX - panel.minX, 2.3);
    } else if (target === 1 && b) {
      this.updateDim(s, b, b.x);
      // Include the floating HP and reward badge at its actual camera scale.
      const scale = this.renderer.barrelBadgeScale(b.z - s.playerZ);
      this.highlight(s, b.x, b.z, Math.max(1.9, 1.5 * scale), b.radius * 2 + .1 + scale);
    } else if (target === 2 && s.boss) {
      const structure = s.walls.find(w => !w.passed && w.aliveCount && w.z > s.playerZ + 2) ?? s.boss;
      // Wall, Boss and final arm brackets are one continuous sweep lesson.
      this.updateDim(s, s.boss, undefined, structure.hitFlashTimer > 0 || s.boss.remainingHp < s.boss.maxHp);
      this.highlight(s, structure.centerX, structure.z, structure.width, structure.height);
    } else this.focus.hidden = true;
  }

  private updateDim(s: Readonly<CoreState>, subject: GatePanel | WeaponBarrel | VoxelStructure,
                    x?: number, hit = subject.hitFlashTimer > 0): void {
    // Object identity resets the cutout on retries/replays, never on a color
    // change or a last-cube arrow reversal. The game clock pauses in Help.
    if (subject !== this.subject) {
      this.subject = subject;
      this.introducedAt = s.elapsedSec;
      this.startX = s.playerX;
      this.root.classList.remove('engaged');
    }
    if (this.root.classList.contains('engaged')) return;
    const movement = x === undefined ? Math.abs(s.playerX - this.startX) :
      Math.abs(this.startX - x) - Math.abs(s.playerX - x);
    if (hit || movement > .1 || s.elapsedSec - this.introducedAt >= .75) {
      this.root.classList.add('engaged');
    }
  }

  private highlight(s: Readonly<CoreState>, x: number, z: number, w: number, h: number): void {
    const a = this.renderer.worldToScreen(x - w / 2, h, z, s.playerZ);
    const b = this.renderer.worldToScreen(x + w / 2, 0, z, s.playerZ);
    this.focus.hidden = !a.visible && !b.visible;
    if (this.focus.hidden || this.focus.hasAttribute('data-outer')) return;
    // Pixel-aligned edges keep the four backdrop tiles touching as the camera moves.
    this.focus.style.transform = `translate(${Math.round(a.x) - 10}px,${Math.round(a.y) - 10}px)`;
    this.focus.style.width = `${Math.round(b.x - a.x) + 20}px`;
    this.focus.style.height = `${Math.round(b.y - a.y) + 20}px`;
  }
}
