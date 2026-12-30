import { serve, desktop, mobile, targets, state, finger, sleep } from './browser.mjs';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
function captureLength(file) {
  const tool = process.env.PLAYWRIGHT_BROWSERS_PATH + '/ffmpeg-1010/ffmpeg-linux';
  const { stderr } = spawnSync(tool, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const duration = stderr.match(/Duration: (\d+):(\d+):([\d.]+)/);
  assert(duration);
  return Math.round((Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3])) * 1000);
}
const dir = '/tmp/open_beta_025-sand-slide';
mkdirSync(dir, { recursive: true });
const js = 'dist/assets/' + readdirSync('dist/assets').find((n) => n.endsWith('.js'));
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const audit = {
  js,
  sha256: sha(js),
  source:
    'Playwright recordVideo, fresh context per run, real pointer/CDP touch. Times from navigation start. Events count Web Audio source starts and haptic cues. Peaks are post-compressor PCM absolute maxima sampled via AnalyserNode on animation frames.',
};
const traceOnly = process.argv.includes('--trace-wave');
const resume = traceOnly ? 'wave' : ['wave', 'climax'].find((name) => process.argv.includes('--' + name));
if (resume) {
  const old = JSON.parse(readFileSync('qa_report/open_beta_audit.json'));
  assert.equal(old.sha256, audit.sha256);
  Object.assign(audit, old);
}
const s = await serve();
try {
  for (const [name, viewport, file] of [
    ['desktop', desktop, 'first_15s_desktop'],
    ['mobile', mobile, 'first_15s_mobile'],
    ['climax', desktop, 'full_round_climax'],
    ['wave', desktop, 'wave_levels_2_6'],
  ]) {
    const touch = name === 'mobile',
      wave = name === 'wave',
      full = name === 'climax' || wave;
    if (resume && resume !== name) continue;
    const ctx = await s.browser.newContext({
      viewport,
      recordVideo: traceOnly ? undefined : { dir, size: viewport },
      hasTouch: touch,
      isMobile: touch,
    });
    const p = await ctx.newPage(),
      v = p.video(),
      errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const wall = performance.now();
    await p.goto(s.url);
    await p.waitForFunction(() => window.__GAME_DEBUG__);
    if (full) await p.evaluate((n) => __GAME_DEBUG__.loadLevel(n), wave ? 2 : 26);
    // Observe overlapping snapshots in the page. The debug bridge returns
    // shallow slices of bounded logs. Object identity preserves simultaneous
    // voices and avoids counting the same entry twice across snapshots.
    const log = await p.evaluateHandle(() => {
      const audio = new Set(),
        buzz = new Set();
      return {
        audio,
        buzz,
        collect() {
          for (const e of __GAME_DEBUG__.getAudioLog()) audio.add(e);
          for (const e of __GAME_DEBUG__.getHapticsLog()) buzz.add(e);
        },
      };
    });
    const drag = await finger(p, touch);
    const time = () => p.evaluate(() => performance.now());
    const waitUntil = async (t) => sleep(Math.max(0, t - (await time())));
    const clears = [],
      blocks = [];
    let next = (await time()) + (full ? 800 : 1140);
    while (true) {
      if (!full && next > 15500) break;
      await waitUntil(next);
      const list = await targets(p);
      if (!list.length) {
        await p.waitForSelector('#win[open]', { timeout: 2600 });
        await sleep(full ? 1240 : 550);
        await p.click('#next');
        if (full && (!wave || (await state(p)).level === 7)) {
          await sleep(1600);
          break;
        }
        next = (await time()) + 650;
        if (!full && next > 15500) break;
        continue;
      }
      if (!full && (await time()) > 15500) break;
      assert(clears.length < 110);
      const park = list[0].park;
      if (wave && park && !blocks.length && (await state(p)).level === 3) {
        // Try to raise the T before making room, then follow the actual rebound cue.
        const tee = list.find((t) => t.color === 1 && t.id === 2);
        assert(tee);
        await drag({ path: [tee, { x: tee.x, y: tee.y - tee.radius * 2.4 }] }, 322);
        await sleep(260);
        const response = await p.evaluate(() => ({
          ms: Math.round(performance.now()),
          rebounds: __GAME_DEBUG__.getTelemetry().rebounds,
          hint: document.querySelector('#tip span').innerText,
        }));
        assert(response.rebounds && response.hint);
        blocks.push({ level: 3, ...response });
        await sleep(900);
      }
      if (park && full) await sleep(920);
      const start = await time();
      // A practiced player on the big tray swipes through turns more quickly.
      await drag(list[0], wave ? 254 : full ? 203 : 369);
      const after = await state(p);
      assert.equal(after.pieces.length, list.length - (park ? 0 : 1));
      clears.push({
        level: after.level,
        action: park ? 'park' : 'drain',
        pieceId: list[0].id,
        remaining: after.pieces.length,
        startMs: Math.round(start),
        wallAtReleaseMs: Math.round(performance.now() - wall),
        ms: Math.round(await time()),
        combo: after.combo,
      });
      if (clears.length % 5 === 0) await log.evaluate((l) => l.collect());
      next = start + (full ? 1250 : 1540) + Math.sin(clears.length * 3.8) * 140;
      next = Math.max(next, (await time()) + 450);
    }
    if (!full) await waitUntil(16100);
    const data = await log.evaluate((l) => {
      l.collect();
      const d = __GAME_DEBUG__,
        t = d.getTelemetry(),
        a = [...l.audio],
        h = [...l.buzz];
      const n = Math.max(16, Math.floor(performance.now() / 1000) + 1);
      const bins = (fn) => Array.from({ length: n }, (_, i) => fn(i));
      const eventsPerSecond = bins(
        (i) => [...a, ...h].filter((e) => Math.floor(e.timeMs / 1000) === i).length,
      );
      const audioPeakPerSecond = bins((i) => (i > 240 ? null : (t.audioPeakPerSecond[i] ?? 0)));
      return {
        ...t,
        eventsPerSecond,
        audioPeakPerSecond,
        durationMs: Math.round(performance.now()),
        audioVoices: a.length,
        hapticEvents: h.length,
        drainHapticsMs: h.filter((e) => e.kind === 'hit' || e.kind === 'combo').map((e) => e.timeMs),
        pourOnsetsMs: a.filter((e) => e.sound === 'sand').map((e) => e.timeMs),
      };
    });
    data.wallBeforeCloseMs = Math.round(performance.now() - wall);
    const count = clears.filter((m) => m.action === 'drain').length;
    assert.equal(data.pourOnsetsMs.length, count);
    assert.equal(data.drainHapticsMs.length, count);
    if (traceOnly) {
      await ctx.close();
      assert.deepEqual(errors, []);
      const moves = (ms) => ms.map(({ level, pieceId, action }) => [level, pieceId, action]);
      assert.deepEqual(moves(clears), moves(audit.wave.moves));
      const report = {
        sha256: audit.sha256,
        source:
          'Separate real-time replay of the same Lv2–6 moves, without video. Sampled every five drags. Times belong only to this replay. Peak capture stops after second 240. Haptics count requests.',
        moveCount: clears.length,
        matchedVideoMoveOrder: true,
        drains: count,
        blocks,
        ...data,
      };
      writeFileSync('qa_report/wave_feedback.json', JSON.stringify(report, null, 2) + '\n');
      console.log(
        'Wave feedback:',
        clears.length,
        count,
        data.pourOnsetsMs.length,
        data.drainHapticsMs.length,
        data.durationMs,
      );
      continue;
    }
    const tmp = await v.path();
    await ctx.close();
    renameSync(tmp, dir + '/' + file + '.webm');
    assert.deepEqual(errors, []);
    assert(data.timeToFirstDopamineHitMs > 0 && data.timeToFirstDopamineHitMs <= (full ? 10000 : 3500));
    const videoDurationMs = captureLength(dir + '/' + file + '.webm');
    if (!full) assert(videoDurationMs >= 15000 && videoDurationMs <= 20000);
    audit[name] = {
      videoDurationMs,
      file: file + '.webm',
      videoSha256: sha(dir + '/' + file + '.webm'),
      viewport,
      ...data,
      moves: clears,
      blocks,
    };
    writeFileSync('qa_report/open_beta_audit.json', JSON.stringify(audit, null, 2) + '\n');
    console.log(name, data.durationMs, data.timeToFirstDopamineHitMs, clears.length, data.frameMs);
  }
} finally {
  await s.close();
}
