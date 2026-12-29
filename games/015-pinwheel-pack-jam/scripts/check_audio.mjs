// Run from the game directory with the shared Node/Playwright environment.
// Bundle only the two audio modules in memory. No game server or dist required.
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

const bundle = buildSync({
  stdin: {
    contents: "export * from './src/audio/synth'; export * from './src/audio/haptics';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'iife',
  globalName: 'ppj',
  write: false,
}).outputFiles[0].text;

function checkMix(metrics, rate) {
  assert.equal(metrics.sampleRate, rate);
  assert.equal(metrics.voiceLimit, 16);
  assert.equal(metrics.maxVoices, 16);
  assert.ok(metrics.sampleCount > 0 && metrics.stolen > 0);
  assert.ok(metrics.busPeak > 0.25 && metrics.busPeak < 0.92, JSON.stringify(metrics));
}

// Count cycles in the settled part of each wooden impact, after its attack.
async function checkPitch(page, rate) {
  const readings = await page.evaluate(async (rate) => {
    const rows = [];
    for (const sound of ['pick', 'fly', 'land']) {
      for (const combo of [1, 2, 3, 12]) {
        const ctx = new OfflineAudioContext(1, Math.ceil(0.3 * rate), rate);
        ctx.resume = async () => {};
        window.AudioContext = function () { return ctx; };
        const audio = new ppj.ProceduralAudio();
        audio.play(sound, combo);
        const [e] = audio.getLog();
        const pcm = (await ctx.startRendering()).getChannelData(0);
        const offset = sound === 'fly' ? 0.074 : 0;
        const frame = (s) => Math.round(((offset + s) * rate) / e.playbackRate);
        const crossings = [];
        for (let i = frame(0.028); i < frame(0.093); i++) {
          if (pcm[i - 1] < 0 && pcm[i] >= 0) crossings.push(i);
        }
        const measured = ((crossings.length - 1) * rate) / (crossings.at(-1) - crossings[0]);
        rows.push({ sound, combo, pitch: e.pitch, measured });
      }
    }
    return rows;
  }, rate);
  for (const row of readings) assert.ok(Math.abs(row.measured / row.pitch - 1) < 0.025, JSON.stringify(row));
  console.log('Measured Hz at combo 1, 2, 3, 12', readings.map((e) => Math.round(e.measured)));
}

// Independently scan every destination sample, including peaks between RAFs.
async function offline(page, rate) {
  const result = await page.evaluate(async (rate) => {
    const ctx = new OfflineAudioContext(1, rate * 3, rate);
    const resume = ctx.resume.bind(ctx);
    ctx.resume = async () => {}; // advance only at the explicit render fences below
    window.AudioContext = function () { return ctx; };
    const audio = new ppj.ProceduralAudio();
    const cues = ['stir', 'pick', 'ready', 'fly', 'land', 'pack', 'drop', 'unlock'];
    // Force the worst-case coherent sum, then restore real per-source detuning.
    const random = Math.random;
    Math.random = () => 0.5;
    for (let i = 0; i < 16; i++) audio.play('pack');
    Math.random = random;
    const fences = Array.from({ length: 40 }, (_, i) => ctx.suspend((i + 1) * 0.065));
    const render = ctx.startRendering();
    for (const [i, fence] of fences.entries()) {
      await fence;
      audio.sample();
      if (i < 30) {
        if (i === 2) {
          for (let k = 0; k < 256; k++) audio.play(cues[k % cues.length], k % 13);
        }
        const n = (i % 3) + 1;
        audio.play('stir', i % 6);
        audio.play('pick', n);
        if (n === 3) audio.play('ready', n);
        if (n === 1) audio.play('fly', i % 5);
        audio.play('land', n);
        if (n === 3) audio.play('pack', i % 5);
      }
      if (i === 30) audio.play('win');
      if (i === 31) {
        audio.setAutoMuted(true);
        audio.play('pack');
      }
      if (i === 33) audio.setAutoMuted(false);
      await resume();
    }
    const data = (await render).getChannelData(0);
    let peak = 0, tail = 0;
    for (let i = 0; i < data.length; i++) {
      peak = Math.max(peak, Math.abs(data[i]));
      if (i > rate * 2.09) tail = Math.max(tail, Math.abs(data[i]));
    }
    return { peak, tail, log: audio.getLog(), metrics: audio.getMetrics() };
  }, rate);
  const { metrics, peak, tail, log } = result;
  checkMix(metrics, rate);
  assert.equal(metrics.played, 16 + 256 + 30 * 4 + 1);
  assert.equal(metrics.activeVoices, 0);
  assert.equal(metrics.currentPeak, 0);
  assert.equal(log.length, 200);
  assert.ok(log.at(-1).muted && log.at(-1).gain === 0);
  assert.equal(tail, 0);
  assert.ok(peak < 0.92 && peak > 0.8 && Math.abs(metrics.busPeak - peak) < 1e-5, JSON.stringify(result.metrics));
  for (const e of log.slice(0, -1)) {
    assert.ok(e.voices > 0 && e.voices <= 16 && e.gain > 0 && e.gain <= 0.85 && !e.muted);
    assert.equal(e.freqHz, Math.round(e.pitch));
    assert.ok(Math.abs(1200 * Math.log2(e.pitch / e.baseHz) - 100 * e.combo) < 4.01);
  }
  for (const cue of ['pick', 'land']) {
    // Use the last three complete triplets after the overflow burst.
    const hits = log.filter((e) => e.sound === cue).slice(-9);
    assert.ok(hits[0].pitch < hits[1].pitch && hits[1].pitch < hits[2].pitch);
    assert.ok(new Set(hits.filter((e) => e.combo === 1).map((e) => e.pitch)).size > 1);
  }
  console.log('Offline PCM', { rate, peak, tail, metrics });
}

async function realtime(page, rate, mobile) {
  await page.evaluate((rate) => {
    window.AudioContext = class extends AudioContext {
      constructor(options) {
        super({ ...options, sampleRate: rate });
        window.ctx = this;
      }
    };
    window.a = new ppj.ProceduralAudio();
    window.h = new ppj.HapticsController();
    window.pulses = [];
    Object.defineProperty(navigator, 'vibrate', { value: (p) => { pulses.push(p); return true; } });
    const pause = (off) => { a.setAutoMuted(off); h.setAutoMuted(off); };
    addEventListener('blur', () => pause(true));
    addEventListener('focus', () => pause(false));
    document.addEventListener('visibilitychange', () => pause(document.hidden || !document.hasFocus()));
    document.onpointerdown = () => {
      h.trigger('tap');
      a.play('pick', 1);
      const start = performance.now();
      let i = 0;
      function tick() {
        a.sample();
        while (i < 31 && performance.now() - start >= i * 65) {
          a.play('stir', i % 6);
          a.play('land', (i % 3) + 1);
          if (i % 3 === 0) a.play('fly', i % 5);
          if (i === 10) {
            for (let j = 0; j < 32; j++) a.play('pack', j % 5);
          }
          i++;
        }
        if (i === 31) {
          window.burst = a.getMetrics();
          a.play('win');
          h.trigger('win');
        } else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    };
  }, rate);
  if (mobile) await page.touchscreen.tap(100, 100);
  else await page.mouse.click(100, 100);
  await page.waitForFunction(() => window.burst, null, { timeout: 7000 });
  const burst = await page.evaluate(() => {
    dispatchEvent(new Event('blur'));
    a.play('land');
    h.trigger('combo');
    return { metrics: burst, muted: a.getMetrics(), pulses };
  });
  checkMix(burst.metrics, rate);
  assert.equal(burst.metrics.played, 106);
  assert.deepEqual(burst.pulses, [[10], [25, 45, 55], 0]);
  assert.ok(burst.muted.muted && !burst.muted.activeVoices && !burst.muted.currentPeak);
  await page.waitForTimeout(120);
  const frozen = await page.evaluate(() => { a.sample(); return a.getMetrics(); });
  assert.deepEqual(frozen, burst.muted);
  await page.evaluate(() => {
    a.setUserMuted(true);
    h.setEnabled(false);
    dispatchEvent(new Event('focus'));
    a.play('pack');
    h.trigger('hit');
    a.setUserMuted(false);
    h.setEnabled(true);
  });
  await page.waitForTimeout(100);
  assert.ok(await page.evaluate(() =>
    a.sample() === 0 && a.getLog().slice(-2).every((e) => e.muted && !e.voices && !e.gain) &&
    h.getLog().length === 2 && pulses.length === 3));
  await page.evaluate(() => ctx.close());
  console.log(mobile ? 'Touch' : 'Mouse', burst.metrics);
}

async function haptics(page) {
  const result = await page.evaluate(() => {
    const h = new ppj.HapticsController();
    let now = 0;
    const clock = performance.now;
    performance.now = () => now;
    for (let i = 0; i < 32; i++) {
      now = i * 37;
      h.trigger('fail');
      if (i % 4 === 0) h.trigger('tap');
    }
    const spam = h.getLog();
    for (let i = 0; i < 150; i++) {
      now += 100;
      h.trigger('hit');
      h.trigger('hit');
    }
    const log = h.getLog();
    now += 600;
    for (const k of ['tap', 'charge', 'hit', 'combo', 'win', 'fail']) h.trigger(k);
    performance.now = clock;
    return { spam, log, tiers: h.getLog().slice(-6).map((e) => e.pattern) };
  });
  assert.deepEqual(result.tiers, [[10], [12, 24, 14], [16], [22], [25, 45, 55], [40, 30, 40]]);
  const errors = result.spam.filter((e) => e.kind === 'fail').map((e) => e.timeMs);
  assert.deepEqual(errors, [0, 481, 962]);
  assert.equal(result.spam.length, 11);
  assert.equal(result.log.length, 120);
  assert.equal(result.log.at(-1).timeMs - result.log[0].timeMs, 11900);
  console.log('32 wrong picks, 8 interleaved taps, fail times (ms)', errors);
}

const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
const errors = [];
try {
  for (const rate of [44100, 48000]) {
    const mobile = rate === 48000;
    const page = await browser.newPage({ isMobile: mobile, hasTouch: mobile });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => { if (e.type() === 'error') errors.push(e.text()); });
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><button>Start</button>');
    await page.addScriptTag({ content: bundle });
    await realtime(page, rate, mobile);
    await haptics(page);
    await checkPitch(page, rate);
    await offline(page, rate);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
}
