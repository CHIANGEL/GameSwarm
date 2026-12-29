import './panel.css';
import { ProceduralAudio } from './audio/synth';
import { HapticsController } from './audio/haptics';
import { selectToys } from './render/spotlight';
import type { Piece } from './core/pile';
import { GameSimulation } from './core/simulation';
import { maxLevels, names, open, order } from './core/board';
import type { Board, InteractiveTarget, Point, Move } from './core/types';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';
import { dist, point } from './render/layout';
import { panel, type Panel } from './panels';
import type { Guide } from './render/hud';

import { save, saveDebug, recordWin } from './progress';
import { chapters, chapter, badge } from './core/levels';

async function startGame() {
  await save.init();
  const progress = save.get();
  const canvas = document.querySelector('canvas')!;
  const dialog = document.querySelector('dialog')!;
  const view = new CanvasRenderer(canvas);
  const audio = new ProceduralAudio();
  const haptics = new HapticsController();
  let muted = !progress.soundEnabled;
  audio.setUserMuted(muted);
  haptics.setEnabled(progress.hapticsEnabled);
  let unlocked = progress.highestUnlockedLevel;
  let sim = new GameSimulation(progress.currentLevel);
  let browsing = chapter(sim.board.level);
  let page: Panel | undefined,
    away = document.hidden;
  let fontsReady = false;
  let last = performance.now();
  let start = last;
  // Wall time in the foreground, independent of the physics catch-up limit.
  let runSeconds = 0;
  let idle = 0,
    skipped = progress.currentLevel === 1 && progress.tutorialCompleted,
    stirred = false,
    ended = false;
  let notice = '',
    noticeUntil = 0,
    lastBlocked = -Infinity,
    lastShake = -10;
  let firstRewardSec: number | null = null;
  const frames: number[] = [];
  const stats = { picks: 0, drops: 0, stirs: 0, shakes: 0, misses: 0, dragReverts: 0, undos: 0 };
  interface Press {
    id: number;
    action: string;
    start: Point;
    last: Point;
    moved: boolean;
    touch: boolean;
    toy?: Piece;
    pops: number;
    lastPop: number;
    distance: number;
  }
  let press: Press | undefined,
    hover = -1,
    drag: Point | undefined;
  function cancel() {
    press = undefined;
    drag = undefined;
    hover = -1;
  }
  const paused = () => !!page || away;
  function sync() {
    cancel();
    last = performance.now();
    audio.setAutoMuted(paused());
    haptics.setAutoMuted(paused());
  }
  function focus(off: boolean) {
    away = off || document.hidden;
    sync();
  }
  window.addEventListener('pagehide', () => focus(true));
  window.addEventListener('pageshow', () => focus(document.hidden));
  window.addEventListener('blur', () => focus(true));
  window.addEventListener('focus', () => focus(false));
  document.addEventListener('visibilitychange', () => focus(document.hidden || !document.hasFocus()));
  window.addEventListener('resize', () => {
    cancel();
    view.resize();
    draw();
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  // A replay has its own simulation. The live round, including a mid-flight
  // resolution and its undo stack, remains untouched until the player returns.
  let saved:
    | {
        game: GameSimulation;
        effects: typeof view.effects;
        skipped: boolean;
        stirred: boolean;
        idle: number;
        start: number;
        runSeconds: number;
        since: number;
        reward: number | null;
      }
    | undefined;
  function replayTutorial() {
    const resume =
      sim.board.level > 1
        ? {
            game: sim,
            effects: view.effects,
            skipped,
            stirred,
            idle,
            start,
            runSeconds,
            since: performance.now(),
            reward: firstRewardSec,
          }
        : saved;
    reset(1);
    saved = resume;
  }
  function returnFromTutorial() {
    if (!saved) return;
    show();
    sim = saved.game;
    view.effects = saved.effects;
    skipped = saved.skipped;
    stirred = saved.stirred;
    idle = saved.idle;
    start = saved.start + performance.now() - saved.since;
    runSeconds = saved.runSeconds;
    firstRewardSec = saved.reward;
    saved = undefined;
    ended = false;
    noticeUntil = 0;
    lastBlocked = -Infinity;
    lastShake = -10;
    previous = [];
    cachedBoard = undefined;
    draw();
  }
  function show(next?: Panel) {
    if (next === 'levels' && page !== 'levels') browsing = chapter(sim.board.level);
    page = next;
    sync();
    if (!next) {
      if (dialog.open) dialog.close();
      return;
    }
    dialog.dataset.page = next;
    dialog.innerHTML = panel(next, sim, unlocked, saved?.game.board.level, browsing);
    if (!dialog.open) dialog.showModal();
  }
  function reset(n: number, remember = false) {
    if (!Number.isFinite(n)) return;
    show();
    saved = undefined;
    sim = new GameSimulation(Math.max(1, Math.min(maxLevels, Math.floor(n))));
    if (remember) save.patch({ currentLevel: sim.board.level });
    view.effects = [];
    start = performance.now();
    runSeconds = 0;
    firstRewardSec = null;
    previous = [];
    cachedBoard = undefined;
    skipped = stirred = ended = false;
    noticeUntil = idle = 0;
    lastBlocked = -Infinity;
    lastShake = -10;
    draw();
  }
  function undo() {
    if (!sim.undo()) {
      message('Nothing to undo');
      return;
    }
    stats.undos++;
    ended = false;
    noticeUntil = 0;
    view.effects = [];
    audio.play('undo');
    haptics.trigger('tap');
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (page === 'help' || page === 'levels') show();
  });
  // A mobile browser can synthesize a click over a newly opened dialog
  // after the original canvas pointerup. Accept only gestures begun inside it.
  let panelPress = false;
  dialog.addEventListener('pointerdown', () => {
    panelPress = true;
  });
  dialog.addEventListener('pointercancel', () => {
    panelPress = false;
  });
  dialog.addEventListener('click', (e) => {
    if (e.detail && !panelPress) return;
    panelPress = false;
    const id = (e.target as HTMLElement).closest('button')?.dataset.id;
    if (!id || away) return;
    if (id === 'close' || id === 'resume') return show();
    if (id === 'back') {
      show();
      undo();
      return;
    }
    if (id === 'return') return returnFromTutorial();
    if (id.startsWith('chapter-')) {
      browsing = Number(id.slice(8));
      show('levels');
      return;
    }
    if (id === 'retry') saved ? replayTutorial() : reset(sim.board.level, true);
    if (id === 'next') reset((sim.board.level % maxLevels) + 1, true);
    if (id === 'tutorial') replayTutorial();
    if (id.startsWith('level-')) reset(+id.slice(6), true);
    audio.play('tap');
    haptics.trigger('tap');
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || paused()) return;
    if (e.key === '?' || e.key.toLowerCase() === 'h') show('help');
    if (e.key.toLowerCase() === 'z') undo();
  });
  function message(text: string) {
    notice = text;
    noticeUntil = sim.time + 1.25;
  }
  let cachedBoard: Board | undefined,
    cachedKey = '',
    cachedHint: Move | undefined;
  function hint() {
    const key = sim.hand.join(',');
    if (sim.board !== cachedBoard || key !== cachedKey) {
      cachedHint = sim.active ? sim.hint() : undefined;
      cachedBoard = sim.board;
      cachedKey = key;
    }
    return cachedHint;
  }
  const firstMechanic: Record<number, string> = {
    1: 'Tap the three glowing stars',
    2: 'Swipe to stir. Tap three alike',
    3: 'Free a spot touching all three NEXT toys',
    5: 'One scoop can ship three boxes!',
    6: 'Ship beside ribbons to unlock trays',
    9: 'Tap the glass bubbles first',
    10: 'Clear the table for the next wave',
    11: 'Featured toys double points. Chain up to ×5!',
    21: 'Ship beside lids to reveal toys',
    31: 'Pop bubbles before opening hidden trays',
    40: 'Pop bubbles first. Save room for mixed scoops',
    41: 'Pop bubbles first. Watch the next two turns',
  };
  let previous: number[] = [];
  const features: Record<number, Guide['feature']> = {
    3: 'forecast',
    6: 'ribbon',
    10: 'wave',
    11: 'bonus',
    21: 'lid',
  };
  function guide(): Guide {
    const b = sim.board,
      n = sim.picked.length;
    if (b.status !== 'playing')
      return { phrase: b.status === 'won' ? 'All gifts shipped!' : 'Try another route', skip: false };
    if (!sim.active) {
      const e = sim.settling?.stage;
      if (e?.type === 'refill') return { phrase: 'Wave ' + b.wave + '! New trays arrive', skip: false };
      return {
        phrase:
          e?.type === 'pack'
            ? 'Six alike ship a box!'
            : e?.type === 'unlock'
              ? 'New tray unlocked!'
              : e?.type === 'fly'
                ? 'Matching toys jump to neighbors!'
                : 'Packing…',
        skip: b.level === 1 && !skipped,
      };
    }
    const newWave = b.wave > 1 && b.waveStart === b.moves;
    const intro =
      !skipped &&
      (b.level <= 2 || (!!firstMechanic[b.level] && b.moves === 0 && sim.time < 1.95));
    const g: Guide = { phrase: 'Tap 3 matching toys', skip: intro };
    if (n === 3) {
      const assist = (intro && b.level <= 2) || sim.time - idle > 9;
      if (!assist) {
        g.phrase =
          b.level === 3 && !b.moves
            ? 'Which tray connects all three NEXT toys?'
            : 'Drag to preview, release to pack';
        if (sim.time < noticeUntil) g.phrase = notice;
        return g;
      }
      const move = hint();
      if (move) g.cell = move.cell;
      const count = g.cell == null ? 0 : sim.preview(g.cell)!.next.packed - b.packed;
      g.phrase =
        count >= 3
          ? 'Drop here for three boxes!'
          : count > 1
            ? 'Drop here to ship two boxes!'
            : count === 1
              ? 'Drag or tap beside a match'
              : 'Drag to an empty tray';
    } else {
      const forced = order(b);
      const recipe = sim.recipe();
      const teachToys = intro && (b.level <= 2 || !!forced || !features[b.level]);
      const prompt = teachToys || sim.time - idle > (b.level <= 2 ? 5 : 10) || sim.glass;
      const need = recipe[n] ?? (prompt ? hint()?.hand[0] : undefined);
      if (!n && !forced && b.level >= 3) {
        if (order(b, 1)) g.phrase = 'Make room for the NEXT scoop';
        else if (order(b, 2)) g.phrase = 'Two drops until the mixed scoop';
        else if (b.hidden.length) g.phrase = 'Ship beside a lid to open it';
        else if (b.waves > b.wave) g.phrase = 'Clear every tray for the next wave';
        else g.phrase = 'Match three beside a half-full tray';
      }
      const matching = need == null ? '' : names[need].toLowerCase();
      if (sim.glass) g.phrase = 'Tap the glass bubbles first';
      else if (forced) g.phrase = 'Match the pictures in your scoop';
      else if (n) g.phrase = 'Tap ' + (3 - n) + ' more ' + matching + (n === 1 ? 's' : '');
      if (intro && !n && !b.moves) {
        if (!stirred && sim.time < 1.95) {
          g.phrase = firstMechanic[b.level];
          g.feature = features[b.level];
          if (b.level === 2) g.swipe = true;
        } else if (b.level === 1) g.phrase = 'Tap three glowing stars';
      }
      if (intro && b.level === 2 && forced && !n) g.phrase = 'Tap one of each glowing toy!';
      if (!n && newWave && sim.glass) g.phrase = 'New wave! Pick bubbles first';
      if (prompt && !g.feature && need != null) {
        const wanted = intro ? (recipe.length ? recipe.slice(n) : [need, need, need]) : [need];
        g.targets = selectToys(sim, wanted, previous);
        previous = g.targets;
        g.target = g.targets[0];
        if (!g.targets.length) g.phrase = 'Swipe to uncover more toys';
      }
    }
    if (sim.time < noticeUntil) g.phrase = notice;
    return g;
  }
  function blocked(p: Point, phrase: string) {
    stats.misses++;
    message(phrase);
    // Keep the corrective hint immediate. Merge repeated rejection sounds
    // and rings independently of real losses and successful pickups.
    if (performance.now() - lastBlocked < 180) return;
    audio.play('blocked');
    lastBlocked = performance.now();
    haptics.trigger('fail');
    view.fx('blocked', p, sim.time);
  }
  function reward() {
    if (firstRewardSec == null) firstRewardSec = (performance.now() - start) / 1000;
  }
  function shake() {
    if (!sim.active || sim.time - lastShake < 0.4) return;
    if (sim.hand.length === 3) return message('Drop your scoop on an empty tray');
    lastShake = sim.time;
    sim.pile.shake(sim.recipe()[sim.hand.length] ?? hint()?.hand[0] ?? 0);
    audio.play('shake');
    haptics.trigger('charge');
    stirred = true;
    stats.shakes++;
    reward();
  }
  function button(id: string) {
    switch (id) {
      case 'help':
        show('help');
        return;
      case 'levels':
        show('levels');
        return;
      case 'undo':
        undo();
        return;
      case 'skip':
        if (saved) return returnFromTutorial();
        skipped = true;
        if (sim.board.level === 1) save.patch({ tutorialCompleted: true });
        break;
      case 'sound':
        muted = !muted;
        audio.setUserMuted(muted);
        save.patch({ soundEnabled: !muted });
        message(muted ? 'Sound off' : 'Sound on');
        break;
      case 'haptics':
        haptics.setEnabled(!haptics.isEnabled());
        save.patch({ hapticsEnabled: haptics.isEnabled() });
        message(haptics.isEnabled() ? 'Vibration on' : 'Vibration off');
        break;
      case 'shake':
        shake();
        return;
    }
    audio.play('tap');
    haptics.trigger('tap');
  }
  function tapPile(at: Point, p?: Piece) {
    const l = view.layout;
    // A second tap can land in the hole left by the first toy. Never
    // move the remaining targets out from under a stationary finger.
    if (!p) {
      blocked(at, 'Tap a toy or swipe to stir');
      return;
    }
    if (!sim.pick(p)) {
      blocked(
        at,
        sim.glass
          ? 'Pick glass bubbles first'
          : order(sim.board)
            ? 'Follow the pictures in your scoop'
            : sim.hand.length
              ? 'Match your first toy or undo'
              : 'Fewer than three left. Try another!',
      );
      return;
    }
    const n = sim.hand.length;
    if (!skipped && !stirred && sim.board.level === 1 && !sim.board.moves && p.kind === 0) {
      sim.pile.part(p, previous);
      audio.play('stir', n);
    }
    reward();
    audio.play('pick', n);
    if (n === 3) audio.play('ready');
    haptics.trigger(n === 3 ? 'charge' : 'tap');
    view.fx('pick', l.piece(p), sim.time, p.kind, n - 1);
    view.fx('burst', l.piece(p), sim.time);
    stats.picks++;
  }
  function hitButton(p: Point) {
    const l = view.layout;
    return l.buttons.find((b) => {
      if (b.id === 'skip' && (Math.abs(b.x - p.x) > 34 || !guide().skip)) return false;
      if (b.id === 'levels' || b.id === 'skip')
        return Math.abs(b.x - p.x) < b.radius * 1.16 && Math.abs(b.y - p.y) < b.radius * 0.67;
      return dist(b, p) <= b.radius + 3;
    });
  }
  const local = (e: PointerEvent) => view.layout.local(e.clientX, e.clientY);
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || press || paused() || e.button !== 0) return;
    panelPress = false;
    const l = view.layout,
      p = local(e);
    const control = hitButton(p);
    if (!sim.active && !control) return;
    audio.unlock();
    canvas.setPointerCapture(e.pointerId);
    const action = control?.id ?? (sim.picked.length === 3 ? 'drop' : l.inside(p, l.pool) ? 'pile' : 'other');
    const touch = e.pointerType === 'touch';
    let toy: Piece | undefined;
    if (action === 'pile') {
      const g = guide();
      // The introductory stars are drawn in front of the heap, larger
      // than their normal size. Pick their visible face first.
      if (g.skip && sim.board.level === 1 && !sim.board.moves) {
        toy = sim.pile.pieces.find(
          (item) => g.targets?.includes(item.id) && dist(l.piece(item), p) <= 32 * l.unit,
        );
      }
      toy ??= sim.pile.aim(l.world(p), touch ? 7 : 5, (piece) => sim.canPick(piece), g.targets);
    }
    press = {
      action,
      id: e.pointerId,
      start: p,
      last: p,
      moved: false,
      touch,
      toy,
      pops: 0,
      lastPop: -1,
      distance: 0,
    };
    if (action === 'drop') hover = l.closest(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (paused()) return;
    const p = local(e),
      l = view.layout;
    if (!press) {
      if (e.pointerType === 'mouse') {
        hover = sim.hand.length === 3 ? l.closest(p) : -1;
        canvas.style.cursor =
          hitButton(p) || l.inside(p, l.pool) || hover >= 0
            ? 'pointer'
            : l.inside(p, l.basket)
              ? 'grab'
              : 'default';
      }
      return;
    }
    if (press.id !== e.pointerId) return;
    if (!press.moved && dist(press.start, p) * l.scale < (press.touch ? 11 : 6)) return;
    if (press.action === 'pile' && l.inside(p, l.pool, 8)) {
      if (!press.moved) {
        audio.play('shake');
        haptics.trigger('charge');
        reward();
        stirred = true;
        stats.stirs++;
      }
      const a = l.world(press.last),
        z = l.world(p);
      sim.pile.stir(z, point(z.x - a.x, z.y - a.y));
      press.distance += dist(z, a);
      if (press.distance >= 5 && sim.time - press.lastPop >= 0.065) {
        press.lastPop = sim.time;
        press.distance = 0;
        audio.play('stir', 1 + (press.pops % 7));
        view.fx('stir', p, sim.time);
        if (++press.pops % 4 === 0) haptics.trigger('tap');
      }
    }
    if (press.action === 'drop') {
      drag = point(p.x, p.y - (press.touch ? l.diameter * 0.64 : 18));
      hover = l.closest(p);
    }
    press.moved = true;
    press.last = p;
  });
  function interrupted(e: PointerEvent) {
    if (press?.id === e.pointerId) cancel();
  }
  canvas.addEventListener('pointercancel', interrupted);
  canvas.addEventListener('lostpointercapture', interrupted);
  canvas.addEventListener('pointerup', (e) => {
    if (!press || press.id !== e.pointerId || paused()) return;
    const l = view.layout,
      p = local(e),
      { action, moved, start, toy, touch } = press;
    cancel();
    idle = sim.time;
    noticeUntil = 0;
    if (action === 'pile') {
      if (!moved && dist(start, p) * l.scale < (touch ? 15 : 10)) tapPile(start, toy);
    } else if (action === 'drop') {
      const cell = l.closest(p);
      if (!sim.place(cell)) {
        if (moved) stats.dragReverts++;
        const lock = sim.board.locks.includes(cell) || sim.board.hidden.includes(cell);
        blocked(p, lock ? 'Ship a neighboring box to unlock' : 'Choose an empty tray');
      } else {
        stats.drops++;
        reward();
        processEvents();
      }
    } else if (action === 'other') {
      if (!moved && (l.inside(p, l.board) || l.inside(p, l.basket)))
        message('Fill your scoop with three toys');
    } else if (hitButton(p)?.id === action) button(action);
    // Input and sound are immediate. The animation loop paints the latest
    // state once per frame, even when several releases arrive together.
  });
  function processEvents() {
    for (const e of sim.events) {
      if (e.type === 'land') {
        audio.play('land', e.pitch);
        view.fx('land', view.layout.hole(e.cell, e.slot), sim.time);
      } else if (e.type === 'pack') {
        const firstGift = sim.board.level === 1 && !sim.board.packed && e.cell === 3;
        view.fx('box', view.layout.cell(e.cell), sim.time, e.kind, sim.combo, firstGift);
        audio.play('pack', sim.combo);
        haptics.trigger(sim.combo > 1 ? 'combo' : 'hit');
      } else if (e.type === 'refill') {
        sim.board.cells.forEach((cell, i) => {
          if (cell.length) view.fx('burst', view.layout.cell(i), sim.time);
        });
        audio.play('unlock', sim.combo);
        haptics.trigger('charge');
      } else if (e.type === 'fly') {
        audio.play('fly', sim.comboTime ? sim.combo + 1 : 1);
        haptics.trigger('charge');
      } else {
        view.fx('burst', view.layout.cell(e.cell), sim.time);
        audio.play(e.type);
        haptics.trigger('hit');
      }
    }
    sim.events = [];
    if (!ended && sim.board.status !== 'playing') {
      ended = true;
      const win = sim.board.status === 'won';
      audio.play(win ? 'win' : 'fail');
      haptics.trigger(win ? 'win' : 'fail');
      if (win && !saved) {
        recordWin(sim.board.level, sim.stars, sim.score);
        unlocked = save.get().highestUnlockedLevel;
      }
      page = sim.board.status;
      cancel();
      dialog.dataset.page = page;
      dialog.innerHTML = panel(page, sim, unlocked, saved?.game.board.level, browsing, runSeconds);
      dialog.showModal();
      if (win) partyTime = 0;
    }
  }
  let partyTime = 0;
  function draw() {
    if (!fontsReady) return;
    view.render(sim, {
      guide: guide(),
      press: press?.action ?? '',
      drag,
      hover,
      muted,
      vibe: haptics.isEnabled(),
    });
    if (page === 'won') view.showWin(dialog, sim, partyTime);
  }
  function targets(): InteractiveTarget[] {
    if (page)
      return Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:enabled'), (b) => {
        const r = b.getBoundingClientRect();
        return {
          id: b.dataset.id!,
          label: b.getAttribute('aria-label') || b.innerText,
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
          radius: r.height / 2,
        };
      });
    const l = view.layout,
      g = guide();
    const items: InteractiveTarget[] = [];
    if (sim.active && sim.hand.length < 3) {
      for (const p of sim.pile.visible()) {
        if (sim.canPick(p))
          items.push({
            id: 'toy-' + p.id,
            label: names[p.kind],
            kind: p.kind,
            ...l.piece(p),
            radius: 20 * l.unit,
          });
      }
      const wanted =
        g.target ?? sim.pile.visible().find((p) => p.kind === hint()?.hand[0] && sim.canPick(p))?.id;
      items.sort((a, b) => Number(b.id === 'toy-' + wanted) - Number(a.id === 'toy-' + wanted));
    }
    if (sim.active && sim.hand.length === 3) {
      for (let i = 0; i < 9; i++) {
        const o = sim.preview(i);
        items.push({
          id: 'cell-' + i,
          label: 'Tray ' + (i + 1),
          ...l.cell(i),
          radius: l.diameter * 0.45,
          legal: !!o,
          packs: o ? o.next.packed - sim.board.packed : 0,
        });
      }
      items.sort(
        (a, b) =>
          Number(b.id === 'cell-' + g.cell) - Number(a.id === 'cell-' + g.cell) ||
          Number(b.legal) - Number(a.legal),
      );
    }
    items.push({ id: 'scoop', label: 'Drag scoop', ...l.hand, radius: l.basket.h / 2 });
    items.push(...l.buttons.filter((b) => b.id !== 'skip' || g.skip));
    return items.map((b) => ({ ...b, ...l.px(b), radius: b.radius * l.scale }));
  }
  attachDebugBridge({
    version: '3.1.0',
    save: saveDebug((restart) => {
      const data = save.get();
      muted = !data.soundEnabled;
      audio.setUserMuted(muted);
      haptics.setEnabled(data.hapticsEnabled);
      unlocked = data.highestUnlockedLevel;
      if (restart) {
        reset(data.currentLevel);
        skipped = data.currentLevel === 1 && data.tutorialCompleted;
      }
      draw();
    }),
    getState: () =>
      JSON.parse(
        JSON.stringify({
          ...sim.board,
          maxLevels,
          chapter: chapters[chapter(sim.board.level)],
          badge: badge(sim.board.level),
          unlocked,
          nextOrder: order(sim.board, 1),
          elapsedSec: sim.elapsedSec,
          score: sim.score,
          combo: sim.combo,
          comboTime: sim.comboTime,
          hand: sim.hand,
          order: sim.recipe(),
          tutorial: { ...guide(), spotlight: view.light },
          paused: paused(),
          panel: page ?? null,
          busy: !!sim.settling,
          stage: sim.settling?.stage,
          hover,
          preview: sim.preview(hover)?.events,
          muted: audio.isMuted(),
          haptics: haptics.isEnabled() && !paused(),
          pile: sim.pile.pieces.map((p) => ({
            ...p,
            ...view.layout.px(view.layout.piece(p)),
            legal: sim.canPick(p),
          })),
          trays: sim.board.cells.map((toys, i) => ({
            ...view.layout.px(view.layout.cell(i)),
            toys,
            open: open(sim.board, i),
          })),
        }),
      ),
    getInteractiveTargets: targets,
    loadLevel: (level) => reset(level),
    resetLevel: () => reset(sim.board.level),
    getHint: () => {
      const m = hint();
      return m && { cell: m.cell, hand: m.hand.slice() };
    },
    getAudioLog: () => audio.getLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: () => {
      const sorted = frames.slice().sort((a, b) => a - b);
      const p = (fraction: number) => +(sorted[Math.floor(sorted.length * fraction)] ?? 0).toFixed(2);
      return {
        ...stats,
        firstRewardSec,
        frameMs: { p50: p(0.5), p95: p(0.95) },
        samples: frames.length,
        audio: audio.getMetrics(),
        impact: view.impact,
        requiredActionButtons: 0,
        muted: audio.isMuted(),
        hapticsEnabled: haptics.isEnabled(),
        paused: paused(),
      };
    },
  });
  function loop(now: number) {
    const raw = Math.max(0, now - last);
    last = now;
    if (!away && page === 'won') {
      partyTime += Math.min(0.05, raw / 1000);
      view.celebrate?.(partyTime);
    }
    if (!paused() || (!away && (page === 'won' || page === 'lost'))) audio.sample();
    if (!paused()) {
      if (raw > 0) {
        frames.push(raw);
        if (frames.length > 600) frames.shift();
      }
      runSeconds += raw / 1000;
      const settling = sim.settling;
      sim.tick(Math.min(raw / 1000, 0.05));
      if (settling && sim.active) {
        idle = sim.time;
        const prev = sim.history.at(-1)!.board;
        const count = sim.board.packed - prev.packed;
        if (count === 0) message('No box shipped. Undo this drop?');
        else if (count < new Set(order(prev)).size) message('Missed a split. Try Undo');
      }
      processEvents();
      draw();
    }
    requestAnimationFrame(loop);
  }
  sync();
  // Wait for the bundled faces before the first text measurement (also in fontless iframes).
  Promise.allSettled([document.fonts.load('16px "Lilita One"'), document.fonts.load('900 16px Nunito')]).then(
    () => {
      fontsReady = true;
      last = performance.now();
      requestAnimationFrame(loop);
    },
  );
}
void startGame();
