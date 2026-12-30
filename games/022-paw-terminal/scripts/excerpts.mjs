import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { hash } from './browser.mjs';
const dir = '/tmp/open_beta_022-paw-terminal' + (process.env.PAW_TAKE === '2' ? '/round2' : '');
const ff = process.env.PLAYWRIGHT_BROWSERS_PATH + '/ffmpeg-1010/ffmpeg-linux';
const report = 'qa_report/open_beta_audit.json';
const audit = JSON.parse(fs.readFileSync(report, 'utf8'));
function duration(file) {
  const log = spawnSync(ff, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr;
  const match = log.match(/Duration: (\d+):(\d+):([\d.]+)/);
  assert(match);
  return Math.round((Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000);
}
fs.mkdirSync(dir + '/first19', { recursive: true });
for (const key of ['desktop', 'mobile', 'climax']) {
  const info = audit[key];
  const raw = dir + '/' + info.filename;
  assert.equal(hash(raw), info.sha256);
  info.containerDurationMs = duration(raw);
  if (key === 'climax') continue;
  // Retain the entire unmodified source; also supply a protocol-length excerpt.
  // Start at packet zero, preserving the initial blank frame and every following timestamp.
  const filename = 'first19/' + info.filename;
  const out = dir + '/' + filename;
  execFileSync(ff, ['-y', '-loglevel', 'error', '-i', raw, '-t', '19', '-c:v', 'copy', out]);
  info.excerpt = {
    filename,
    sha256: hash(out),
    durationMs: duration(out),
    method: 'FFmpeg stream copy, first 19 s of original PTS, no changing playback speed',
  };
  assert(info.excerpt.durationMs >= 15000 && info.excerpt.durationMs <= 20000);
  for (const t of [0, 3, 10, 15]) {
    const frame = dir + '/' + key + t + '.png';
    const compare = dir + '/first19/' + key + t + '.png';
    execFileSync(ff, [
      '-loglevel',
      'error',
      '-y',
      '-threads',
      '2',
      '-ss',
      String(t),
      '-i',
      out,
      '-frames:v',
      '1',
      '-vf',
      key === 'desktop' ? 'scale=360:203' : 'scale=157:340',
      '-threads',
      '1',
      compare,
    ]);
    assert.equal(hash(compare), hash(frame));
  }
}
fs.writeFileSync(report, JSON.stringify(audit, null, 2) + '\n');
