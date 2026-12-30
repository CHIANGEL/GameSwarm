import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from './browser.mjs';
import assert from 'node:assert/strict';
const dir = '/tmp/open_beta_025-sand-slide';
const bin = process.env.PLAYWRIGHT_BROWSERS_PATH + '/ffmpeg-1010/ffmpeg-linux';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
try {
  const p = await browser.newPage();
  const font = readFileSync(
    'node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2',
    'base64',
  );
  for (const name of ['desktop', 'mobile']) {
    const mobile = name === 'mobile',
      w = mobile ? 205 : 368,
      h = mobile ? 444 : 207,
      cols = mobile ? 8 : 4;
    const frames = [];
    for (let i = 0; i <= 15; i++) {
      const png = dir + '/' + name + i + '.png';
      execFileSync(bin, [
        '-loglevel',
        'error',
        '-threads',
        '2',
        '-ss',
        String(i),
        '-i',
        dir + '/first_15s_' + name + '.webm',
        '-frames:v',
        '1',
        '-s',
        w + 'x' + h,
        '-y',
        png,
      ]);
      frames.push(readFileSync(png, 'base64'));
    }
    const base64 = await p.evaluate(
      async ({ frames, w, h, cols, font }) => {
        document.fonts.add(await new FontFace('Local', 'url(data:font/woff2;base64,' + font + ')').load());
        const a = document.createElement('canvas');
        a.width = cols * (w + 3);
        a.height = (frames.length / cols) * (h + 28);
        const c = a.getContext('2d');
        c.fillStyle = '#08364d';
        c.fillRect(0, 0, a.width, a.height);
        c.fillStyle = 'white';
        c.font = '18px Local';
        for (let i = 0; i < frames.length; i++) {
          const img = new Image();
          img.src = 'data:image/png;base64,' + frames[i];
          await img.decode();
          const x = (i % cols) * (w + 3),
            y = Math.floor(i / cols) * (h + 28);
          c.drawImage(img, x, y + 26);
          c.fillText('t=' + String(i).padStart(2, '0') + 's', x + 9, y + 19);
        }
        for (let q = 0.92; q > 0.2; q -= 0.035) {
          const data = a.toDataURL('image/jpeg', q).split(',')[1];
          if (data.length * 0.75 < 399000) return data;
        }
      },
      { frames, w, h, cols, font },
    );
    assert(base64);
    const img = Buffer.from(base64, 'base64');
    writeFileSync('qa_report/open_beta_10s_' + name + '.jpg', img);
    console.log(name, img.length);
  }
} finally {
  await browser.close();
}
