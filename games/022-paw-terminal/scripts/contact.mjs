// Decode actual WebM timestamps with the Playwright-supplied FFmpeg (PNG only).
// Typeset the frame numbers and encode the bounded-size JPG in Chromium.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { test, hash, js } from './browser.mjs';
import assert from 'node:assert/strict';
const dir = '/tmp/open_beta_022-paw-terminal' + (process.env.PAW_TAKE === '2' ? '/round2' : '');
const ffmpeg = process.env.PLAYWRIGHT_BROWSERS_PATH + '/ffmpeg-1010/ffmpeg-linux';
const audit = JSON.parse(fs.readFileSync('qa_report/open_beta_audit.json', 'utf8'));
assert.equal(hash(js), audit.jsSHA256);
assert.equal(hash('cover.jpg'), audit.coverSHA256);
await test(async (browser, url) => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__GAME_DEBUG__);
  for (const mode of ['desktop', 'mobile']) {
    const file = dir + '/' + audit[mode].filename,
      portrait = mode === 'mobile';
    const w = portrait ? 157 : 360,
      h = portrait ? 340 : 203;
    assert.equal(hash(file), audit[mode].sha256);
    const frames = [];
    for (let t = 0; t <= 15; t++) {
      const out = dir + '/' + mode + t + '.png';
      execFileSync(ffmpeg, [
        '-loglevel',
        'error',
        '-y',
        '-threads',
        '2',
        '-ss',
        String(t),
        '-i',
        file,
        '-frames:v',
        '1',
        '-vf',
        'scale=' + w + ':' + h,
        '-threads',
        '1',
        out,
      ]);
      frames.push('data:image/png;base64,' + fs.readFileSync(out).toString('base64'));
    }
    const jpg = await page.evaluate(
      async ({ frames, w, h, cols }) => {
        const sheet = document.createElement('canvas');
        sheet.width = cols * (w + 5) + 5;
        sheet.height = (16 / cols) * (h + 32) + 5;
        const c = sheet.getContext('2d');
        c.fillStyle = '#103450';
        c.fillRect(0, 0, sheet.width, sheet.height);
        for (const [i, src] of frames.entries()) {
          const img = new Image();
          img.src = src;
          await img.decode();
          const x = (i % cols) * (w + 5) + 5,
            y = Math.floor(i / cols) * (h + 32) + 5;
          c.drawImage(img, x, y);
          c.fillStyle = '#fbe691';
          c.font = '700 18px Fredoka';
          c.fillText('t=' + String(i).padStart(2, '0') + 's', x + 4, y + h + 20);
        }
        for (let q = 0.92; q > 0.3; q -= 0.035) {
          const data = sheet.toDataURL('image/jpeg', q).split(',')[1];
          if ((data.length * 3) / 4 < 398000) return data;
        }
        throw Error('oversized');
      },
      { frames, w, h, cols: portrait ? 8 : 4 },
    );
    fs.writeFileSync('qa_report/open_beta_10s_' + mode + '.jpg', Buffer.from(jpg, 'base64'));
  }
});
