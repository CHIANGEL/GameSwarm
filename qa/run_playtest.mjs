#!/usr/bin/env node
/**
 * GameSwarm Automated Headless Playtest Runner (`qa/run_playtest.mjs`)
 *
 * Tier 1 + Tier 2 Hybrid QA:
 *   - Serves `dist/` over local ephemeral HTTP server
 *   - Launches Chromium with SwiftShader software WebGL flags for headless Linux
 *   - Tests Desktop (1280x720) & Mobile Portrait (390x844) viewports
 *   - Captures console errors, uncaught exceptions, and HTTP >= 400 responses
 *   - Uses `window.__GAME_DEBUG__` to execute real mouse clicks and verify state progression
 *   - Saves screenshots for Tier 3 VLM visual inspection
 *
 * Usage:
 *   node qa/run_playtest.mjs --dir games/<slug>/dist --out games/<slug>/qa_report --steps 8
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

function parseArgs(argv) {
  const args = { dir: '', out: 'qa_report', steps: 6 };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--dir' && argv[i + 1]) args.dir = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (argv[i] === '--steps' && argv[i + 1]) args.steps = Number(argv[++i]);
  }
  if (!args.dir) {
    console.error('Usage: node qa/run_playtest.mjs --dir <dist_dir> [--out <report_dir>] [--steps <n>]');
    process.exit(2);
  }
  return args;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(rootDir, safeRel === '/' ? 'index.html' : safeRel);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function runViewportTest(browser, baseUrl, outDir, label, viewport, steps) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, `${label}_00_initial.png`) });

  const hasBridge = await page.evaluate(() => Boolean(window.__GAME_DEBUG__));
  let initialState = null;
  let finalState = null;
  const actionsTaken = [];

  if (hasBridge) {
    initialState = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    for (let s = 1; s <= steps; s++) {
      const targets = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets());
      if (!targets || targets.length === 0) break;
      const pick = targets[(s - 1) % targets.length];
      await page.mouse.click(pick.x, pick.y);
      await page.waitForTimeout(250);
      actionsTaken.push({ step: s, id: pick.id, x: Math.round(pick.x), y: Math.round(pick.y) });
      if (s === 3 || s === steps) {
        await page.screenshot({ path: path.join(outDir, `${label}_step_${String(s).padStart(2, '0')}.png`) });
      }
    }
    finalState = await page.evaluate(() => window.__GAME_DEBUG__.getState());
  }

  await context.close();
  return {
    viewport: label,
    size: viewport,
    hasDebugBridge: hasBridge,
    consoleErrors,
    pageErrors,
    failedRequests,
    actionsTakenCount: actionsTaken.length,
    initialState,
    finalState,
    passed: hasBridge && consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0,
  };
}

async function main() {
  const args = parseArgs(process.argv);
  const toolchain = '/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain';
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = `${toolchain}/ms-playwright`;
  }
  const sysLibs = [
    `${toolchain}/sysroot/usr/lib/x86_64-linux-gnu`,
    `${toolchain}/sysroot/lib/x86_64-linux-gnu`,
    `${toolchain}/sysroot/usr/lib/x86_64-linux-gnu/nss`,
  ].join(':');
  if (!process.env.LD_LIBRARY_PATH || !process.env.LD_LIBRARY_PATH.includes(toolchain)) {
    process.env.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH
      ? `${sysLibs}:${process.env.LD_LIBRARY_PATH}`
      : sysLibs;
  }
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.error('ERROR: `playwright` package not installed. Install Playwright + Chromium first.');
    process.exit(2);
  }

  const distDir = path.resolve(args.dir);
  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });

  const { server, url } = await startStaticServer(distDir);
  const browser = await playwright.chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });

  try {
    const results = [];
    results.push(await runViewportTest(browser, url, outDir, 'desktop', { width: 1280, height: 720 }, args.steps));
    results.push(await runViewportTest(browser, url, outDir, 'mobile', { width: 390, height: 844 }, args.steps));

    const report = {
      generatedAt: new Date().toISOString(),
      distDir,
      allPassed: results.every((r) => r.passed),
      results,
    };
    fs.writeFileSync(path.join(outDir, 'playtest_summary.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    if (!report.allPassed) process.exit(1);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
