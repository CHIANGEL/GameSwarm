import { PLAYER_MAX_X, PLAYER_MIN_X, WEAPON_SPECS } from '../core/constants';
import { CAMPAIGN_LEVELS } from '../core/levels';
import type { CoreState, GameEvent, LevelTag, WeaponTier } from '../core/types';

export const tagLabels: Record<LevelTag, string> = {
  normal: '', hard: 'HARD', boss: 'BOSS', relief: 'BLITZ',
};

// One coordinate system for the embossed button faces and in-game badges.
const paths = {
  help: '<path d="M8 8a4.25 4.25 0 1 1 6.6 3.6Q12 13 12 15M12 19v.1" fill="none" stroke="currentColor" stroke-width="3.3"/>',
  sound: '<path d="M2 9h4l6-5v16l-6-5H2z"/><path d="M16 8q4 4 0 8m3-11q6 7 0 14" stroke="currentColor" stroke-width="2.1" fill="none"/>',
  haptics: '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="6.7" y="3" width="10.6" height="18" rx="2"/><path d="M11 18h2M3 7l-1 3 1 3-1 3m19-9 1 3-1 3 1 3"/></g>',
  pause: '<rect x="5" y="4" width="5.5" height="16" rx="1.7"/><rect x="14" y="4" width="5.5" height="16" rx="1.7"/>',
  restart: '<path d="M20 9a8 8 0 1 0-1 8" fill="none" stroke="currentColor" stroke-width="3.4"/><path d="M12 10l10-9v9z"/>',
  bolt: '<path fill="#ffdc32" stroke="#55330d" stroke-width="1.5" d="M13 1 3 14h7l-2 9L21 9h-8l3-8z"/><path d="m13 3-6 9h3z" fill="#fffbb0"/>',
  bot: '<g stroke="#142e5b" stroke-width="1.4"><path fill="#ffc52c" d="M11 3h2v5h-2zM1 9h22v8H1z"/><rect x="3.5" y="6" width="17" height="15" rx="3" fill="#ff5855"/><path d="M5 10h14v7H5z" fill="#162e52"/><circle cx="12" cy="3" r="2" fill="#ff8530"/></g><path fill="#73faff" d="M7 12h3v3H7zm7 0h3v3h-3z"/><path fill="#ffdc52" d="M8 18h8v2H8z"/>',
  play: '<path d="M5 3Q5 1 7 2l15 9q1 1 0 2L7 22q-2 1-2-1z"/>',
  endless: '<path d="M12 12C7 3 2 7 2 12s5 9 10 0 10-5 10 0-5 9-10 0Z" fill="none" stroke="currentColor" stroke-width="3.2"/>',
  levels: '<path d="M2 2h9v9H2zm11 0h9v9h-9zM2 13h9v9H2zm11 0h9v9h-9z" stroke="currentColor" stroke-width=".1"/>',
  close: '<path d="m6 6 12 12M6 18 18 6" fill="none" stroke="currentColor" stroke-width="3.8"/>',
  next: '<path d="m8 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="4"/>',
  star: '<path d="m12 1 3.6 6.8 7.3 1.3-5.3 5.4 1.2 7.6-6.8-3.5-6.8 3.5 1.2-7.6L1 9.1l7.3-1.3Z" fill="#ffd323" stroke="#ba610b" stroke-width="1.5"/><path d="m12 4-2.5 5.6L5 10l6 2z" fill="#fff9bd"/>',
};

export function icon(name: keyof typeof paths): string {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
}

const weapons = {
  1: '<path fill="#208aff" d="M5 11h30v12H5z"/><path fill="#ffc52b" d="M1 13h6v8H1zm14-7h15v6H15z"/><path fill="#75eaff" d="M18 5h10v7H18z"/><path d="M10 15h7m10 2h5" stroke="white"/>',
  2: '<path fill="#ff535a" d="M7 8h26v14H7z"/><path fill="#ffc52b" d="M16 8h5v14h-5z"/><path fill="#c32b45" d="M2 6h10v6H2zM0 13h10v6H0zm4 7h10v6H4z"/><path d="M27 5h7v4h-7" fill="#accfee"/>',
  3: '<path fill="#556b97" d="M3 8h24v14H3z"/><path stroke="#b5d3fa" d="M4 11h21M4 15h21M4 19h21"/><path fill="#ffcd31" d="M9 7h5v16H9zm14 0h12v16H23z"/><ellipse cx="4" cy="15" rx="3" ry="7" fill="#354367"/>',
  4: '<path fill="#8c57ec" d="M10 9h23v13H10z"/><path fill="#54f0ff" d="m0 15 9-5h6v10H9zm22-3h8v7h-8z"/><path fill="#ffdc59" d="M14 7h5v16h-5zm17 0h5v16h-5z"/>',
};

function weaponIcon(tier: WeaponTier): string {
  return `<svg aria-hidden="true" viewBox="-1 -1 41 34"><g transform="rotate(-22 20 16)" stroke="#102f61" stroke-width="1.7" stroke-linejoin="round">
    <path fill="#2353a0" d="M20 18h9l3 13h-7z"/>${weapons[tier]}</g></svg>`;
}

function tool(id: 'help' | 'sound' | 'haptics' | 'pause' | 'restart', label: string, color: string): string {
  return `<button class="toy tool ${color}" data-ui-id="${id}" aria-label="${label}" title="${label}">${icon(id)}</button>`;
}

const TOAST_SECONDS = 1.4;

export class Hud {
  private readonly power: HTMLElement;
  private readonly powerPill: HTMLElement;
  private readonly level: HTMLElement;
  private readonly levelTag: HTMLElement;
  private readonly badges: NodeListOf<HTMLElement>;
  private readonly meter: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly thumb: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly rewards: NodeListOf<HTMLElement>;
  private readonly wave: HTMLElement;
  private readonly sound: HTMLButtonElement;
  private readonly haptics: HTMLButtonElement;
  private readonly playTools: NodeListOf<HTMLButtonElement>;
  private readonly playInfo: NodeListOf<HTMLElement>;
  private tier?: WeaponTier;
  private lastPower: number | null = null;
  private toastTime = 0;
  private powerPulse = 0;

  constructor(root: HTMLElement) {
    const tiers = Object.values(WEAPON_SPECS);
    root.innerHTML = `
      <div class="stats">
        <div class="pill level"><span></span><b class="level-tag"></b></div>
        <div class="pill power" aria-label="Power">${icon('bolt')}<span></span></div>
        <div class="pill weapon">
          ${tiers.map(({ tier, label, shortLabel }) =>
            `<span data-tier="${tier}">${weaponIcon(tier)}<span>${label}<b>${shortLabel}</b></span></span>`).join('')}
        </div>
      </div>
      <div class="meter">
        <span></span>
        <div class="track"><i></i>${icon('bot')}</div>
      </div>
      <div class="tools">
        ${tool('help', 'How to play', 'blue')}
        ${tool('sound', 'Sound', 'cyan')}
        ${tool('haptics', 'Haptics', 'purple')}
        ${tool('pause', 'Pause', 'gold')}
        ${tool('restart', 'Restart', 'coral')}
      </div>
      <div class="rail" data-ui-id="rail">
        ${icon('next')}<strong>SLIDE TO MOVE</strong>${icon('next')}
        <div class="rail-groove"><i></i></div>
      </div>
      <div class="toast" aria-live="polite">
        ${tiers.map(({ tier, label }) =>
          `<span data-reward="${tier}">${weaponIcon(tier)}${tier === 3 ? 'ROTARY MINIGUN' : label}!</span>`).join('')}
        <span data-reward="boss">${icon('bot')}BOSS SHOWDOWN!</span>
        <span data-reward="wave">${icon('star')}<span></span></span>
      </div>`;
    this.level = root.querySelector('.level span')!;
    this.levelTag = root.querySelector('.level-tag')!;
    this.powerPill = root.querySelector('.power')!;
    this.power = root.querySelector('.power span')!;
    this.badges = root.querySelectorAll('.weapon [data-tier]');
    this.meter = root.querySelector('.meter')!;
    this.caption = root.querySelector('.meter span')!;
    this.fill = root.querySelector('.track i')!;
    this.thumb = root.querySelector('.rail-groove i')!;
    this.sound = root.querySelector('[data-ui-id=sound]')!;
    this.haptics = root.querySelector('[data-ui-id=haptics]')!;
    this.playTools = root.querySelectorAll('.tools :is([data-ui-id=help], [data-ui-id=pause], [data-ui-id=restart])');
    this.playInfo = root.querySelectorAll('.stats, .meter, .rail');
    this.setPlaying(false);
    this.toast = root.querySelector('.toast')!;
    this.rewards = this.toast.querySelectorAll('[data-reward]');
    this.wave = this.toast.querySelector('[data-reward=wave] span')!;

    const app = root.parentElement;
    if (app?.classList.contains('software')) {
      // Paint the initial text, weapon and meter in the same pass as the title.
      this.level.textContent = 'LVL 1';
      this.power.textContent = String(CAMPAIGN_LEVELS[0].startPower);
      this.badges[0].classList.add('active');
      this.caption.textContent = '0%';
      this.fill.style.transform = 'scaleX(.01)';
      queueMicrotask(() => this.prepareTitle(app));
    }
  }

  private prepareTitle(app: HTMLElement): void {
    const play = app.querySelector<HTMLButtonElement>('.launch [data-ui-id=play]');
    if (!play) return;
    const loading = document.createElement('div');
    loading.className = play.className;
    loading.setAttribute('role', 'status');
    loading.textContent = 'LOADING...';
    play.replaceWith(loading);
    app.addEventListener('play-ready', () => {
      loading.replaceWith(play);
    }, { once: true });
  }

  settings(sound: boolean, haptics: boolean): void {
    this.sound.ariaPressed = String(sound);
    this.haptics.ariaPressed = String(haptics);
    this.sound.title = sound ? 'Mute sound' : 'Enable sound';
    this.haptics.title = haptics ? 'Disable haptics' : 'Enable haptics';
  }

  setPlaying(active: boolean): void {
    // These have no focusable children. Inert would invalidate the paint
    // of every nested icon and progress layer when opening a menu.
    this.playInfo.forEach(el => { el.ariaHidden = String(!active); });
    this.playTools.forEach(btn => {
      btn.disabled = !active;
      btn.tabIndex = active ? 0 : -1;
      btn.setAttribute('aria-hidden', String(!active));
    });
  }

  reset(): void {
    this.toastTime = 0;
    this.powerPulse = 0;
    this.lastPower = null;
    this.powerPill.style.transform = '';
    this.toast.style.opacity = '0';
  }

  update(s: Readonly<CoreState>, events: GameEvent[], dt: number): void {
    const label = s.mode === 'campaign' ? `LVL ${s.level}` : `WAVE ${s.endlessWave}`;
    if (this.level.textContent !== label) {
      this.level.parentElement!.toggleAttribute('data-endless', s.mode === 'endless');
      this.level.textContent = label;
    }
    if (this.levelTag.dataset.tag !== s.levelTag) {
      this.levelTag.dataset.tag = s.levelTag;
      this.levelTag.textContent = tagLabels[s.levelTag];
      this.level.classList.toggle('special', s.levelTag !== 'normal');
    }
    const powerText = String(s.power);
    if (this.lastPower !== null && this.lastPower !== s.power) {
      this.powerPulse = 0.28;
    }
    this.lastPower = s.power;
    if (this.power.textContent !== powerText) {
      this.power.textContent = powerText;
    }
    if (this.powerPulse > 0) {
      this.powerPulse = Math.max(0, this.powerPulse - dt);
      const t = 1 - this.powerPulse / 0.28;
      const scale = 1 + Math.sin(t * Math.PI) * 0.16;
      this.powerPill.style.transform = this.powerPulse > 0 ? `scale(${scale.toFixed(3)})` : '';
    }
    if (this.tier !== s.weaponTier) {
      this.tier = s.weaponTier;
      const tier = String(this.tier);
      this.badges.forEach(badge => badge.classList.toggle('active', badge.dataset.tier === tier));
    }
    const boss = s.phase === 'boss_fight' && s.boss;
    this.meter.classList.toggle('showdown', !!boss);
    const fraction = boss ? boss.aliveCount / boss.totalCount : s.progress;
    const caption = boss ? `SODA-BOT · ${boss.aliveCount}` : `${Math.floor(s.progress * 100)}%`;
    if (this.caption.textContent !== caption) this.caption.textContent = caption;
    this.fill.style.transform = `scaleX(${fraction})`;
    const position = (s.playerX - PLAYER_MIN_X) / (PLAYER_MAX_X - PLAYER_MIN_X);
    this.thumb.style.transform = `translate3d(${position * 100}%, 0, 0)`;

    for (const e of events) {
      if (e.type === 'weapon_evolved') this.celebrate(e.tier);
      if (e.type === 'boss_phase_started') this.celebrate('boss');
      if (e.type === 'endless_wave_cleared') {
        this.wave.textContent = `WAVE ${e.wave} CLEAR!`;
        this.celebrate('wave');
      }
    }
    if (this.toastTime > 0) {
      this.toastTime = Math.max(0, this.toastTime - dt);
      const enter = Math.min(1, (TOAST_SECONDS - this.toastTime) / .16);
      const exit = Math.min(1, this.toastTime / .28);
      this.toast.style.opacity = String(enter * exit);
      this.toast.style.transform = `translate3d(-50%, ${6 * (exit - enter)}px, 0)`;
    }
  }

  private celebrate(reward: WeaponTier | 'boss' | 'wave'): void {
    const key = String(reward);
    this.rewards.forEach(row => row.classList.toggle('active', row.dataset.reward === key));
    this.toastTime = TOAST_SECONDS;
  }
}
