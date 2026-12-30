// From games/024-bolt-drop after building dist/:
// source ../../scripts/env.sh && node scripts/record_beta.mjs
import { GameSimulation, targets } from '../src/core/simulation.ts';
import { plan } from '../src/core/plan.ts';
import reportData from '../qa_report/solver_report.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = dirname(import.meta.dirname);
process.env.FONTCONFIG_FILE ??= join(root, 'scripts/fonts.conf');
const dist = join(root, 'dist');
const report = join(root, 'qa_report');
const tmp = '/tmp/open_beta_024-bolt-drop';
const ffmpeg =
  '/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sheetLimit = 400_000;

// Serve one immutable snapshot, even if a new build starts during recording.
async function snapshot() {
  const files = new Map();
  for (const entry of await readdir(dist, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files.set(relative(dist, path), await readFile(path));
  }
  const html = files.get('index.html')?.toString();
  const build = html?.match(/<script\b[^>]*\bsrc=["'](?:\.\/|\/)?([^"']+\.js)(?:\?[^"']*)?["']/i)?.[1];
  assert(build && files.has(build), 'Missing Vite entry script in dist/index.html');
  const jsSha256 = Object.fromEntries(
    [...files].filter(([name]) => /\.m?js$/.test(name)).map(([name, bytes]) => [name, sha256(bytes)]),
  );
  return { files, build, sha256: jsSha256[build], jsSha256 };
}

function serve(files) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.wasm': 'application/wasm',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
  };
  return createServer((req, res) => {
    let name;
    try {
      name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname.slice(1)) || 'index.html';
    } catch {
      return res.writeHead(400).end();
    }
    const bytes = files.get(name);
    if (!bytes) return res.writeHead(404).end();
    res
      .writeHead(200, {
        'Content-Type': types[extname(name)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      .end(bytes);
  });
}

// Playwright 1.49 encodes at least one 40 ms frame per incoming frame. At 60 Hz
// this stretches the film. Sample cumulative Chromium capture timestamps on the
// encoder's 25 Hz clock in this process only. Leave page time and startup intact.
const require = createRequire(import.meta.url);
const playwrightVersion = require('playwright/package.json').version;
function alignRecorder() {
  if (!playwrightVersion.startsWith('1.49.')) return () => {};
  const dir = dirname(require.resolve('playwright-core/package.json'));
  const { VideoRecorder } = require(join(dir, 'lib/server/chromium/videoRecorder.js'));
  const original = VideoRecorder.prototype.writeFrame;
  const clocks = new WeakMap();
  VideoRecorder.prototype.writeFrame = function (frame, stamp) {
    if (!frame.length) return original.call(this, frame, stamp); // recorder flush
    if (!clocks.has(this)) clocks.set(this, { origin: stamp, tick: -1 });
    const clock = clocks.get(this);
    const tick = Math.round((stamp - clock.origin) * 25);
    if (tick <= clock.tick) return;
    clock.tick = tick;
    return original.call(this, frame, clock.origin + tick / 25);
  };
  return () => {
    VideoRecorder.prototype.writeFrame = original;
  };
}

// Observe actual browser input separately from the game's effective-input metric.
function observePresses() {
  window.__betaPresses = [];
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.isTrusted)
        window.__betaPresses.push({
          ms: Math.round(performance.now()),
          type: event.pointerType,
          x: event.clientX,
          y: event.clientY,
        });
    },
    { capture: true, passive: true },
  );
}

async function play(page, mobile, climax) {
  const firstLevel = climax ? 26 : 1;
  const gaps = climax
    ? [520, 560, 490, 580, 510, 520]
    : [740, 860, 690, 940, 770, 820, 660, 900, 710, 800, 970, 730];
  const inputs = [];
  const round = { firstLevel };
  await page.waitForFunction(() => window.__GAME_DEBUG__?.getState?.().status === 'playing', null, {
    timeout: 12_000,
  });
  if (climax) {
    await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(26));
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().level === 26, null, { timeout: 5000 });
  }
  const start = await page.evaluate(() => performance.now());
  let due = climax ? start + 900 : 1050;
  const deadline = climax ? start + 60_000 : 19_400;
  let bolts = 0;

  // Use fresh CSS coordinates at press time, including after the results hold.
  // If a target appears late, keep a human gap instead of catching up in a burst.
  while (true) {
    const { ms, level, status, point } = await page.evaluate(
      (id) => {
        const game = window.__GAME_DEBUG__;
        const { level, status, readyToAdvance, nextButton } = game.getState();
        const target =
          status === 'playing'
            ? game.getInteractiveTargets().find((t) => id == null || t.id === id)
            : status === 'won' && readyToAdvance
              ? nextButton
              : null;
        return { ms: performance.now(), level, status, point: target && { x: target.x, y: target.y } };
      },
      climax ? reportData.levels[25].deterministicSolution[bolts] : null,
    );
    if (level === firstLevel + 1 && round.nextPressMs != null && status === 'playing') {
      round.advancedMs ??= Math.round(ms);
      if (climax) {
        await sleep(1500);
        break;
      }
    }
    if (round.advancedMs != null && ms >= 18_300) break;
    if (ms >= deadline) {
      throw new Error(`Recording timed out at level ${level} (${status}), ${bolts} bolt presses`);
    }
    assert(level === firstLevel || level === firstLevel + 1, `Unexpected level ${level}`);
    const next = status === 'won';
    if (next && level === firstLevel) {
      round.wonMs ??= Math.round(ms);
      if (point && round.readyMs == null) {
        round.readyMs = Math.round(ms);
        due = ms + (climax ? 1800 : 950);
      }
    }
    if (!point || ms < due || (round.nextPressMs != null && (level === firstLevel || next))) {
      await sleep(Math.min(70, Math.max(12, due - ms)));
      continue;
    }
    const { x, y } = point;
    const { width, height } = page.viewportSize();
    assert(
      Number.isFinite(x) && x >= 0 && x < width && Number.isFinite(y) && y >= 0 && y < height,
      `Offscreen target at (${x}, ${y}) in level ${level}`,
    );
    if (mobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y, { delay: 55 });
    const handle = await page.waitForFunction((i) => window.__betaPresses[i], inputs.length, {
      timeout: 1500,
    });
    const press = await handle.jsonValue();
    await handle.dispose();
    assert.equal(press.type, mobile ? 'touch' : 'mouse', 'Unexpected pointer type');
    inputs.push({ ...press, level, action: next ? 'next' : 'bolt' });
    if (next) {
      round.nextPressMs = press.ms;
      due = press.ms + 850;
    } else {
      due = !climax && bolts === 0 ? Math.max(1840, press.ms + 650) : press.ms + gaps[bolts % gaps.length];
      bolts++;
    }
  }
  const { durationMs, lastLevel, telemetry } = await page.evaluate(() => ({
    durationMs: Math.round(performance.now()),
    lastLevel: window.__GAME_DEBUG__.getState().level,
    telemetry: window.__GAME_DEBUG__.getTelemetry(),
  }));
  assert.equal(lastLevel, firstLevel + 1);
  const { timeToInteractiveMs, timeToFirstInputMs, timeToFirstDopamineHitMs, p50, p95 } = telemetry;
  const buckets = (key) => {
    const values = telemetry[key];
    assert(Array.isArray(values), `Expected getTelemetry().${key} array`);
    return Array.from({ length: climax ? Math.max(16, values.length) : 16 }, (_, i) => values[i] ?? 0);
  };
  return {
    durationMs,
    lastLevel,
    round,
    inputs,
    timeToInteractiveMs: timeToInteractiveMs ?? null,
    timeToFirstInputMs: timeToFirstInputMs ?? null,
    timeToFirstDopamineHitMs: timeToFirstDopamineHitMs ?? null,
    eventsPerSecond: buckets('eventsPerSecond'),
    audioPeakPerSecond: buckets('audioPeakPerSecond'),
    p50: p50 ?? null,
    p95: p95 ?? null,
  };
}

// Extra continuous phone session for the wave review. Exercise a real tray
// overflow, act on that exact correction, and progress without another jump.
async function playWave(page) {
  const inputs = [],
    rounds = [];
  await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().status === 'playing');
  await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(2));
  const press = async (level, action, id) => {
    const t = await page.evaluate(
      ({ action, id }) => {
        const d = window.__GAME_DEBUG__,
          s = d.getState();
        return action === 'bolt'
          ? d.getInteractiveTargets().find((t) => t.id === id)
          : action === 'next'
            ? s.nextButton
            : s.retryButton;
      },
      { action, id },
    );
    assert(t && t.x > 0 && t.y > 0);
    await page.touchscreen.tap(t.x, t.y);
    const tap = await page.evaluate((i) => window.__betaPresses[i], inputs.length);
    assert(tap?.type === 'touch');
    inputs.push({ ...tap, level, action, id });
  };
  async function playMoves(level, moves, outcome) {
    const startMs = Math.round(await page.evaluate(() => performance.now()));
    for (const [i, id] of moves.entries()) {
      await press(level, 'bolt', id);
      await sleep([536, 585, 442, 478, 563, 407, 498][i % 7]);
    }
    const result = await page.evaluate(() => {
      const s = window.__GAME_DEBUG__.getState();
      return {
        level: s.level,
        removed: s.removed,
        packed: s.packed,
        drops: s.drops,
        status: s.status,
        tip: s.retryTip?.pick.id,
        endMs: Math.round(performance.now()),
      };
    });
    assert.equal(result.level, level);
    assert.equal(result.status, outcome);
    rounds.push({ startMs, ...result });
  }
  for (let n = 2; n <= 5; n++) {
    await page.waitForFunction((n) => window.__GAME_DEBUG__.getState().level === n, n);
    await sleep(n === 2 ? 1550 : 1100);
    const r = reportData.levels[n - 1];
    let moves = r.deterministicSolution;
    if (n === 3) {
      const { taps, step, takeInstead } = r.fullShelfExample;
      await playMoves(n, taps, 'full');
      await sleep(2240);
      await press(n, 'retry');
      await sleep(1000);
      const game = new GameSimulation(n);
      moves = taps.slice(0, step - 1);
      for (const id of moves) game.tap(id);
      while (game.state.status === 'playing') {
        const id = plan(game.state, targets(game.state)).id;
        moves.push(id);
        game.tap(id);
      }
      assert.equal(moves[step - 1], takeInstead);
    }
    await playMoves(n, moves, 'won');
    await page.waitForSelector('#next');
    await sleep(1130);
    await press(n, 'next');
  }
  await page.waitForFunction(() => window.__GAME_DEBUG__.getState().level === 6);
  await sleep(750);
  const { durationMs, telemetry } = await page.evaluate(() => ({
    durationMs: Math.round(performance.now()),
    telemetry: window.__GAME_DEBUG__.getTelemetry(),
  }));
  return { durationMs, round: { firstLevel: 2 }, lastLevel: 6, inputs, rounds, telemetry };
}

function videoDuration(path, size) {
  // The bundled toolchain has no ffprobe. With no output argument ffmpeg
  // prints the container info to stderr, then exits with a nonzero status.
  const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', path], { encoding: 'utf8' });
  if (probe.error) throw probe.error;
  const match = probe.stderr.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  assert(match && probe.stderr.includes(`${size.width}x${size.height}`), probe.stderr);
  return Math.round((Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000);
}

async function record(browser, url, dir, mode) {
  const wave = mode === 'wave';
  const mobile = mode === 'mobile' || wave;
  const climax = mode === 'climax';
  const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
  const file = wave ? 'wave_2_to_5.webm' : climax ? 'full_round_climax.webm' : `first_15s_${mode}.webm`;
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 1,
    hasTouch: mobile,
    isMobile: mobile,
    recordVideo: { dir, size },
  });
  let video, data;
  const pageErrors = [];
  try {
    await context.addInitScript(observePresses);
    const page = await context.newPage();
    video = page.video();
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(url, { waitUntil: 'commit' });
    data = wave ? await playWave(page) : await play(page, mobile, climax);
  } finally {
    await context.close(); // flush the WebM before inspecting it
  }
  const path = join(dir, file);
  await rename(await video.path(), path);
  const videoMs = videoDuration(path, size);
  const driftMs = videoMs - data.durationMs;
  assert(Math.abs(driftMs) < 600, `${file}: video and page clocks differ by ${driftMs} ms`);
  assert(wave || climax || (videoMs >= 15_000 && videoMs <= 20_000), `${file}: ${videoMs} ms`);
  const bytes = await readFile(path);
  console.log(
    `${file}  ${videoMs} ms, page ${data.durationMs} ms, level ${data.round.firstLevel} → ${data.lastLevel}`,
  );
  return { file, ...size, videoMs, driftMs, bytes: bytes.length, sha256: sha256(bytes), ...data, pageErrors };
}

async function extractFrames(dir, clip, width) {
  const frames = [];
  const png = join(dir, 'frame.png');
  for (let second = 0; second <= 15; second++) {
    // Zero is the first encoded frame, even when the game has not painted yet.
    execFileSync(ffmpeg, [
      '-nostdin',
      '-loglevel',
      'error',
      '-xerror',
      '-abort_on',
      'empty_output',
      ...(second === 0 ? [] : ['-ss', String(second), '-accurate_seek']),
      '-i',
      join(dir, clip.file),
      '-frames:v',
      '1',
      '-fps_mode',
      'passthrough',
      '-vf',
      `scale=${width}:-1:flags=lanczos`,
      '-threads',
      '1',
      '-c:v',
      'png',
      '-f',
      'image2',
      '-update',
      '1',
      '-y',
      png,
    ]);
    frames.push(await readFile(png, 'base64'));
  }
  return frames;
}

// Executed on a separate, unrecorded page. Keep labels outside each image
// and use the game's local font even on hosts without system fonts.
async function composeSheet({ frames, columns, font, limit }) {
  const face = new FontFace('Stamp', `url(data:font/woff2;base64,${font})`, { weight: '100 1000' });
  document.fonts.add(await face.load());
  const images = await Promise.all(
    frames.map(async (frame) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + frame;
      await image.decode();
      return image;
    }),
  );
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const gap = 6,
    bar = 32;
  for (let scale = 1; scale >= 0.45; scale *= 0.9) {
    const w = Math.round(images[0].width * scale);
    const h = Math.round((images[0].height * w) / images[0].width);
    canvas.width = columns * (w + gap) + gap;
    canvas.height = (images.length / columns) * (h + gap + bar) + gap;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#0b192c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '900 21px Stamp';
    ctx.textAlign = 'center';
    images.forEach((img, index) => {
      const x = gap + (index % columns) * (w + gap);
      const y = gap + Math.floor(index / columns) * (h + gap + bar);
      ctx.drawImage(img, x, y, w, h);
      ctx.fillStyle = '#1b334b';
      ctx.fillRect(x, y + h, w, bar);
      ctx.fillStyle = '#ffde84';
      ctx.fillText(`t=${String(index).padStart(2, '0')}s`, x + w / 2, y + h + 23);
    });
    for (let quality = 94; quality >= 74; quality -= 2) {
      const jpeg = canvas.toDataURL('image/jpeg', quality / 100).split(',')[1];
      if (atob(jpeg).length <= limit) return { jpeg, width: canvas.width, height: canvas.height, quality };
    }
  }
  throw new Error('Could not fit the timeline in 400 KB');
}

async function run(browser, url, dir, build) {
  const font = await readFile(
    join(root, 'node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2'),
    'base64',
  );
  const audit = {
    ...build,
    recordedAt: new Date().toISOString(),
    playwrightVersion,
    videoDirectory: tmp,
    clock:
      'Uncut recordVideo from fresh contexts. Page ms start at navigation and include boot. Video begins at page creation. driftMs = videoMs - durationMs.',
    capture: playwrightVersion.startsWith('1.49.')
      ? 'Cumulative 25 Hz capture timestamps'
      : 'Native Playwright timestamps',
    method:
      'Trusted pointerdown log from mouse.click or touchscreen.tap. Climax uses loadLevel(26) for setup and replays the planned route. Extra mobile wave starts at level 2. Replays a filled rack in level 3, retries from the review, takes the suggested move, then clears levels 4 and 5. All next actions use the results button.',
    telemetry:
      'getTelemetry() in page time. Index i covers [i,i+1) seconds from navigation, with empty bins shown as 0. WebM is silent. Audio peaks come from the game.',
  };
  for (const mode of ['desktop', 'mobile', 'climax', 'wave']) {
    audit[mode] = await record(browser, url, dir, mode);
  }
  const page = await browser.newPage();
  const sheets = new Map();
  for (const mode of ['desktop', 'mobile']) {
    const columns = mode === 'desktop' ? 4 : 8;
    const frames = await extractFrames(dir, audit[mode], 1920 / columns);
    const { jpeg, ...dimensions } = await page.evaluate(composeSheet, {
      frames,
      columns,
      font,
      limit: sheetLimit,
    });
    const bytes = Buffer.from(jpeg, 'base64');
    assert(bytes.length <= sheetLimit);
    const file = `open_beta_10s_${mode}.jpg`;
    sheets.set(file, bytes);
    audit[mode].sheet = { file, ...dimensions, bytes: bytes.length, sha256: sha256(bytes) };
  }
  await page.close();

  // Publish only once all four recordings and both sheets are available.
  await mkdir(report, { recursive: true });
  for (const { file } of [audit.desktop, audit.mobile, audit.climax, audit.wave]) {
    await rename(join(dir, file), join(tmp, file));
  }
  for (const [file, bytes] of sheets) await writeFile(join(report, file), bytes);
  await writeFile(join(report, 'open_beta_audit.json'), JSON.stringify(audit, null, 2) + '\n');
  console.log(`Videos in ${tmp}\nTimeline JPEGs and open_beta_audit.json in ${report}`);
}

const { files, ...build } = await snapshot();
const server = serve(files);
await mkdir(tmp, { recursive: true });
const dir = await mkdtemp(join(tmp, 'capture-'));
const restoreRecorder = alignRecorder();
let browser;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  browser = await chromium.launch({ headless: true });
  await run(browser, `http://127.0.0.1:${server.address().port}/`, dir, build);
} finally {
  server.close();
  await browser?.close();
  restoreRecorder();
  await rm(dir, { recursive: true, force: true });
}
