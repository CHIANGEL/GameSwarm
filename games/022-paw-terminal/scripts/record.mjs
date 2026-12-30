import { test, routeFor, desktop, mobile, press, js, hash } from './browser.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir = '/tmp/open_beta_022-paw-terminal';
fs.mkdirSync(dir, { recursive: true });
const audit = {
  jsSHA256: hash(js),
  coverSHA256: hash('cover.jpg'),
  recordedAt: new Date().toISOString(),
  clock: 'navigation start, performance.now() ms; unmodified 1x simulation',
  audio:
    'Output analyser samples after limiter; WebM itself is silent. eventsPerSecond counts simulation feedback plus scheduled voices.',
  firstHit: 'first fully occupied aircraft, launch event',
};
function meter() {
  window.peaks = [];
  const native = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (node, ...args) {
    const result = native.call(this, node, ...args);
    if (node === this.context.destination) {
      const analyser = this.context.createAnalyser();
      analyser.fftSize = 2048;
      native.call(this, analyser);
      const samples = new Float32Array(analyser.fftSize);
      function peak() {
        analyser.getFloatTimeDomainData(samples);
        const i = Math.floor(performance.now() / 1000);
        let v = window.peaks[i] ?? 0;
        for (const n of samples) v = Math.max(v, Math.abs(n));
        window.peaks[i] = v;
        requestAnimationFrame(peak);
      }
      peak();
    }
    return result;
  };
}
await test(async (browser, url) => {
  for (const key of ['desktop', 'mobile', 'climax']) {
    const touch = key === 'mobile',
      full = key === 'climax';
    const viewport = touch ? mobile : desktop;
    const context = await browser.newContext({
      viewport,
      hasTouch: touch,
      isMobile: touch,
      recordVideo: { dir, size: viewport },
    });
    await context.addInitScript(meter);
    const p = await context.newPage();
    const video = p.video(),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.goto(url);
    await p.waitForFunction(() => window.__GAME_DEBUG__);
    if (full) await p.evaluate(() => window.__GAME_DEBUG__.loadLevel(30));
    await p.waitForTimeout(touch ? 1130 : 965);
    let steps = 0;
    const path = routeFor(full ? 30 : 1);
    const cadence = [990, 780, 830, 620, 1030, 730, 920];
    while (true) {
      const { won, ms } = await p.evaluate(() => ({
        won: window.__GAME_DEBUG__.getState().status === 'won',
        ms: performance.now(),
      }));
      assert(ms < 70000);
      if (!full && ms >= 19000) break;
      if (won) break;
      const ok = await press(p, undefined, touch, path[steps]);
      await p.waitForTimeout(ok ? cadence[steps++ % cadence.length] : 150);
    }
    const data = await p.evaluate(() => {
      const d = window.__GAME_DEBUG__,
        { events, ...times } = d.getTelemetry(),
        s = d.getState(),
        voices = d.getAudioLog();
      const bins = Array.from({ length: Math.ceil(performance.now() / 1000) }, () => 0);
      for (const a of [...events, ...voices]) {
        const sec = Math.floor(a.timeMs / 1000);
        if (sec < bins.length) bins[sec]++;
      }
      return {
        ...times,
        level: s.level,
        pets: s.boarded,
        flights: s.flights,
        streak: s.best,
        won: s.status === 'won',
        roundMs: Math.round(s.seconds * 1000),
        eventsPerSecond: bins,
        audioPeakPerSecond: bins.map((_, i) => +(window.peaks[i] || 0).toFixed(4)),
        takeoffsMs: events.filter((x) => x.kind === 'launch').map((x) => x.timeMs),
        inputsMs: events.filter((x) => x.kind === 'taxi').map((x) => x.timeMs),
        voices: voices.length,
      };
    });
    assert(data.timeToFirstDopamineHitMs > 0 && data.timeToFirstDopamineHitMs <= 10000);
    assert(Math.max(...data.audioPeakPerSecond) > 0);
    if (!full) assert(data.timeToFirstDopamineHitMs < 4000);
    if (full) {
      assert(data.won);
      await p.waitForTimeout(2700);
      await press(p, 'next');
      await p.waitForTimeout(610);
      await press(p);
      await p.waitForTimeout(1880);
    } else {
      const now = await p.evaluate(() => performance.now());
      if (now < 19000) await p.waitForTimeout(19000 - now);
    }
    const recordingMs = Math.round(await p.evaluate(() => performance.now()));
    await context.close();
    const filename = full ? 'full_round_climax.webm' : 'first_15s_' + key + '.webm';
    const file = dir + '/' + filename;
    fs.renameSync(await video.path(), file);
    assert.deepEqual(errors, []);
    audit[key] = { filename, sha256: hash(file), viewport, recordingMs, errors, ...data };
    console.log(key, recordingMs, data.timeToFirstDopamineHitMs, data.p95FrameMs, data.flights);
    fs.writeFileSync('qa_report/open_beta_audit.json', JSON.stringify(audit, null, 2) + '\n');
  }
});
