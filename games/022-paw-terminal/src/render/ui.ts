import { colorNames } from '../core/levels';
import type { Review } from '../core/boarding';
import { Pen, ink, white, jet, pal, spectrum, paints } from './art';
import { Layout } from './airport';
import type { CoreState } from '../core/types';
import { chapters } from '../core/simulation';
export interface UI {
  sound: boolean;
  haptics: boolean;
  fast: boolean;
  help: boolean;
  guide: boolean;
  guideStart: number;
  retryTip?: Review;
  seconds: number;
  celebration: number;
  toast: string;
  best: number;
}
export type Action =
  'speed' | 'reset' | 'sound' | 'haptics' | 'help' | 'skip' | 'tutorial' | 'next' | 'save' | 'retry';
export interface Button {
  id: Action;
  x: number;
  y: number;
  w: number;
  h: number;
}
export function logo(g: Pen, x: number, y: number, k: number) {
  g.at(x, y, k, () => {
    g.at(
      -111,
      0,
      1,
      () => {
        for (const a of [-1, 1])
          g.at(
            0,
            0,
            a,
            () => g.path('M12 -10 L40 -14Q38 0 15 0L32 0Q26 12 8 11', white, '#2e70a6', 2),
            0,
            1,
          );
        g.dot(0, 0, 23, '#f79b22', 23, white, 4);
        g.dot(0, -2, 20, g.grad(-22, 38, '#ffe96a', '#ffb128'));
        g.paw(0, 0, 15, white);
      },
      -0.18,
    );
    for (const [str, dx, c] of [
      ['Paw', -31, '#ff633f'],
      ['Terminal!', 91, '#1471c6'],
    ] as const) {
      g.text(str, dx, 4, 40, '#1e5682', '#1e5682', 10);
      g.text(str, dx, 0, 40, c, white, 9);
    }
  });
}
export function hud(g: Pen, l: Layout, s: CoreState, u: UI, buttons: Button[], hint: string) {
  const small = l.portrait,
    mid = l.w / 2;
  const chapter = Math.floor((s.level - 1) / 10);
  const y = l.top + (small ? 28 : 41);
  const k = small ? 0.51 : Math.min(1, (l.w - 575) / 380);
  logo(g, k * 158 + 8, y, k);
  const b = small ? 44 : Math.min(53, l.w / 18);
  const actions: Action[] = ['reset', 'haptics', 'sound', 'speed', 'help'];
  actions.forEach((id, i) => {
    const x = l.w - b * (4.63 - i);
    const on = id === 'speed' ? u.fast : id === 'haptics' ? u.haptics : id === 'sound' ? u.sound : true;
    const color = id === 'speed' && u.fast ? '#db6c14' : ink;
    buttons.push({ id, x, y, w: b, h: b });
    g.at(x, y, b / 54, () => {
      g.dot(0, 4, 22, '#317cae', 22, '#317cae', 2);
      g.dot(
        0,
        0,
        22,
        g.grad(-22, 44, white, id === 'speed' && u.fast ? '#ffd451' : '#d4f4ff'),
        22,
        white,
        2,
      );
      if (id === 'help') g.text('?', 0, 1, 32, color);
      if (id === 'speed') g.text(u.fast ? '2×' : '1×', 0, 1, 23, color);
      if (id === 'reset') g.path('M-10 -3 A11 11 0 1 1 -9 6 M-11 -12 L-11 -2 L-2 -3', '', color, 3.6);
      if (id === 'sound') {
        g.path('M-13 -5L-7 -5L0 -12V12L-7 5H-13Z', color);
        g.path('M5 -5Q10 0 5 5M10 -9Q18 0 10 9', '', color, 3);
      }
      if (id === 'haptics') {
        g.box(-6, -11, 12, 22, 3, '', color, 3);
        g.dot(0, 7, 1.6, color);
        g.path('M-11 -6Q-15 0 -11 6 M11 -6Q15 0 11 6', '', color, 2.7);
      }
      if (!on && id !== 'speed') g.path('M-12 12L12 -12', '', '#ff655e', 4);
    });
  });
  const barY = small ? l.top + 80 : y;
  const barW = small ? Math.min(386, l.w - 36) : Math.min(396, l.w - 5 * b - 325);
  g.at(mid, barY, Math.min(1, barW / 365), () => {
    g.box(-183, -21, 366, 48, 24, '#3278a7');
    g.box(-183, -24, 366, 47, 24, white);
    g.box(-179, -20, 127, 39, 21, '#19558d');
    g.text('LEVEL ' + s.level, -115, 1, 22, white);
    g.box(-42, -14, 207, 28, 14, '#bfe6f4');
    if (s.boarded)
      g.box(
        -42,
        -14,
        Math.max(25, (207 * s.boarded) / s.total),
        28,
        14,
        g.grad(-14, 28, '#b7f76c', '#33d891'),
      );
    g.paw(-20, 0, 12, '#1778a0');
    g.text(s.boarded + ' / ' + s.total, 62, 1, 22, ink);
    g.star(145, 0, 12, '#fff');
  });
  const skip = u.guide && !u.help;
  const showHats = s.level > 1 && s.queue.length > 0 && s.status === 'playing';
  const labels = { intro: '', peaked: 'Tight gates', threshold: 'Match hats', breather: 'Clear skies' };
  const message =
    u.toast ||
    hint ||
    (showHats
      ? s.start < 0
        ? labels[s.waveTier]
        : 5 - s.apron.length + ' gates open'
      : chapters[chapter]);
  const max = l.width - (skip ? 86 : 20);
  const left = mid - max / 2 - (skip ? 36 : 0);
  const alert = showHats && s.apron.length === 4;
  g.box(left, l.strip - 17, max, 32, 15, alert ? '#a94723' : '#235780');
  let used = 0;
  if (showHats) {
    const counts = new Map<number, number>();
    for (const pet of s.queue.slice(0, 10)) counts.set(pet.color, (counts.get(pet.color) ?? 0) + 1);
    const spacing = Math.min(small ? 36 : 47, (max - 125) / counts.size);
    for (const [color, n] of counts) {
      const x = left + 10 + used + spacing / 2;
      g.dot(
        x,
        l.strip - 1,
        Math.min(spacing * 0.41, 13),
        color < 0 ? '#26325a' : paints[color][1],
        12,
        white,
        1.6,
      );
      if (color < 0) g.star(x - 8, l.strip - 7, 6, '#ffe23a');
      g.text(String(n), x, l.strip, color < 0 ? 15 : 17, color < 0 ? white : '#092646');
      used += spacing;
    }
    used += 10;
  }
  g.text(
    message,
    left + used + (max - used) / 2,
    l.strip,
    small ? 19 : 23,
    white,
    '',
    1,
    max - used - 12,
  );
  if (skip) {
    const x = l.left + l.width - 36;
    g.box(x - 33, l.strip - 15, 66, 28, 14, '#ffffff');
    g.text('SKIP', x, l.strip, 16, ink);
    buttons.push({ id: 'skip', x, y: l.strip, w: 73, h: 42 });
  }
}
export function card(g: Pen, s: CoreState, u: UI) {
  g.box(-191, -245, 382, 495, 36, '#174477');
  g.box(-191, -250, 382, 490, 36, '#fffdf3', white, 5);
  g.box(-182, -240, 364, 243, 29, g.grad(-240, 255, '#50c9ff', '#c9faff'));
  for (let i = 0; i < 7; i++) g.dot(0, -21, 146 - i * 10, '', 146 - i * 10, spectrum[i], 11);
  for (const a of [-1, 1]) {
    for (let i = 0; i < 3; i++) g.dot(a * (110 + i * 19), -24, 25 + i * 3, white);
    g.star(a * 136, -154, 15, white);
    g.star(a * 155, -124, 8, '#fff69e');
  }
  logo(g, -3, -204, 0.87);
  pal(g, 2, 1, -90, -65, 75);
  pal(g, 4, 4, 90, -65, 75);
  pal(g, 0, -1, 0, -107, 115);
  jet(g, 0, 4, 0, -42, 148);
  g.box(-182, -14, 364, 157, 12, '#fffdf3');
  g.text(
    s.level === 30 ? 'World tour complete!' : 'All paws aboard!',
    0,
    -6,
    37,
    '#164a7c',
    white,
    8,
    345,
  );
  g.text(
    'LEVEL ' + s.level + '   /   ' + chapters[Math.floor((s.level - 1) / 10)],
    0,
    32,
    19,
    '#41769e',
  );
  const stats = [
    [s.boarded, 'PETS'],
    ['×' + s.best, 'STREAK'],
    [u.seconds.toFixed(1) + 's', 'TIME'],
  ];
  stats.forEach(([n, label], i) => {
    const x = (i - 1) * 116;
    g.box(x - 53, 56, 106, 76, 16, ['#caefff', '#ffe795', '#cef7dc'][i]);
    g.text(String(n), x, 83, 32, ink, '', 1, 103);
    g.text(String(label), x, 114, 15);
  });
  g.text(s.best === s.fleet ? 'PERFECT STREAK!' : 'BEST STREAK  ×' + u.best, 0, 162, 25, '#ef6536');
  g.text('Can you beat my time?', 0, 198, 23);
  g.text(s.vip + ' VIP PUPS    •    ' + s.flights + ' FLIGHTS', 0, 224, 14, '#387293');
}
export function overlay(g: Pen, l: Layout, s: CoreState, u: UI, buttons: Button[]) {
  buttons.length = 0;
  const win = s.status === 'won';
  const mid = l.w / 2,
    y = l.h / 2;
  const k = Math.min((l.w - 22) / 390, (l.h - 24) / (win ? 610 : 530), 1.13);
  g.box(0, 0, l.w, l.h, 0, '#072e5b8c');
  if (win && u.celebration < 4) {
    const t = u.celebration;
    g.fade(Math.min(1, 4 - t), () => {
      for (let i = 0; i < 96; i++) {
        const q = (i * 0.61803399) % 1;
        const x = l.w * q + 24 * Math.sin(t * 3 + i);
        const y = ((t * (0.36 + (i % 7) * 0.044) + i * 0.473) % 1) * (l.h + 50) - 25;
        const r = 4 + (i % 5);
        if (i % 4 === 0) g.star(x, y, r * 1.7, white);
        else g.at(x, y, 1, () => g.box(-r * 0.6, -r, r * 1.2, r * 2, 2, spectrum[i % 7]), t * 4 + i);
      }
    });
  }
  function btn(id: Action, label: string, x: number, dy: number, w: number, primary = false) {
    buttons.push({ id, x: mid + x * k, y: y + dy * k, w: w * k, h: 54 * k });
    g.box(x - w / 2, dy - 21, w, 51, 22, primary ? '#138566' : '#2e73b2');
    g.box(x - w / 2, dy - 26, w, 49, 22, primary ? '#21c98d' : '#369def', white, 3);
    g.text(label, x, dy, primary ? 24 : 19, white, '', 1, w - 10);
  }
  g.at(mid, y, k, () => {
    if (win) {
      const t = u.celebration;
      const scale = 1 - 0.065 * Math.exp(-t * 9) * Math.cos(t * 17);
      g.at(0, -45, scale, () => {
        card(g, s, u);
        for (const a of [-1, 1]) {
          g.star(a * 134, -152, 15 + Math.sin(6 * t + a) * 6, white);
          g.star(a * 154, -113, 9 + Math.cos(9 * t) * 4, '#fffa95');
        }
      });
      btn('save', 'Save PNG', -134, 250, 116);
      btn('retry', 'Retry', -24, 250, 91);
      btn('next', s.level === 30 ? 'Fly again' : 'Next flight', 112, 250, 159, true);
      return;
    }
    if (s.review) {
      const { pick, before, instead, unlock, hats } = s.review;
      const t = u.celebration;
      const bounce = 1 - 0.06 * Math.exp(-t * 8) * Math.cos(t * 16);
      g.at(0, -25, bounce, () => {
        g.box(-189, -168, 378, 345, 33, '#154982');
        g.box(-189, -175, 378, 342, 33, '#fffdf4', white, 5);
        g.box(-180, -166, 360, 92, 25, g.grad(-166, 94, '#a6e4ff', '#dff6ff'));
        pal(g, 0, -1, -134, -176, 77);
        g.text('Gates full!', 0, -132, 35, ink, white, 6);
        g.text('No matching hats at any gate.', 0, -96, 19, ink);
        g.text('PICK ' + pick + '    •    TRY THIS SWITCH', 0, -47, 18, '#3273a0');
        const pair = [before, instead];
        pair.forEach((plane, i) => {
          const x = i ? 89 : -89;
          g.box(x - 73, -27, 146, 120, 20, i ? '#cdf7e1' : '#ffe4d5');
          jet(g, plane.color, plane.capacity, x, 16, 114);
          g.dot(x + 51, -8, 15, i ? '#0ba977' : '#f36a4c', 15, white, 2);
          g.at(x + 51, -8, 1, () =>
            g.path(i ? 'M-7 0L-2 6L8 -6' : 'M-5 -5L5 5M-5 5L5 -5', '', white, 4),
          );
          g.text('Lane ' + (plane.lane + 1), x, 74, 20);
        });
        g.path('M-16 23H14M4 13L14 23L4 33', '', ink, 6);
        const lane = instead.lane + 1;
        const text =
          hats >= instead.capacity
            ? hats + ' ' + colorNames[instead.color] + ' hats can fill lane ' + lane + '!'
            : unlock
              ? 'Send lane ' + lane + ' to uncover ' + colorNames[unlock.color] + '!'
              : 'On pick ' + pick + ', try the ' + instead.capacity + '-seater in lane ' + lane + '.';
        g.text(text, 0, 127, 21, ink, '', 1, 346);
      });
      btn('retry', 'Try again', 0, 186, 240, true);
      return;
    }
    g.box(-193, -260, 386, 520, 32, '#f5fcff', white, 5);
    g.text('How to play', -28, -221, 33);
    btn('help', '×', 149, -220, 50);
    const info = [
      ['Tap a front plane', 'Wing number = seats.', 'Fill every plane to win!'],
      ['Match hat colors', 'Lv 2+ • Only shown pets board.', 'Five stuck gates? Retry!'],
      ['Look ahead', 'Uncover planes behind.', 'VIP pups fit any color!'],
    ];
    info.forEach(([title, line1, line2], i) => {
      const cy = -121 + i * 120;
      g.box(-180, cy - 55, 360, 110, 19, ['#dbf2ff', '#dcf7e7', '#ffefc5'][i]);
      if (!i) {
        jet(g, 1, 4, -122, cy, 102);
        g.path('M-99 -3V-35M-109 -25L-99 -35L-89 -25', '', ink, 4);
      } else {
        pal(g, i === 1 ? 2 : 0, i === 1 ? 0 : -1, -128, cy - 9, 69);
        if (i === 1) jet(g, 0, 4, -114, cy + 21, 66);
        else g.text('VIP', -125, cy + 33, 21, '#e17f00');
      }
      g.text(title, 42, cy - 28, 22);
      g.text(line1, 42, cy + 3, 17, '#32658a', '', 1, 236);
      g.text(line2, 42, cy + 27, 17, '#32658a', '', 1, 236);
    });
    btn('tutorial', 'Replay guide', -89, 211, 165);
    btn('help', 'Resume', 90, 211, 166, true);
  });
}
