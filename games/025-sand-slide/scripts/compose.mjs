// Offline search for packed interlocks. Difficulty is measured from geometry
// only, with disjoint design and evaluation seeds. No tuning flags in play.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fits, matches, decode } from '../src/core/geometry.ts';
import { harvest, plan } from '../src/core/planner.ts';
import { estimate, randomStream, slides } from './policy.mjs';
mkdirSync('build', { recursive: true });
const cols = Number(process.argv[2]),
  rows = Number(process.argv[3]),
  seed = Number(process.argv[4] || 1);
const rnd = randomStream(26001 + seed * 976);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const forms = [
  '0',
  '01',
  '03',
  '012',
  '036',
  '013',
  '014',
  '034',
  '134',
  '0134',
  '0124',
  '0346',
  '1345',
  '1347',
];
const shapes = forms.map((f) => {
  const cells = [...f].map((i) => ({ x: i % 3, y: Math.floor(i / 3) }));
  return { cells, w: Math.max(...cells.map((p) => p.x)) + 1, h: Math.max(...cells.map((p) => p.y)) + 1 };
});
function create() {
  const count = cols * rows;
  const side = pick([0, 1, 2, 3]);
  const gates = shuffle(
    Array.from({ length: 5 }, (_, i) => {
      const s = (side + i) % 4,
        len = s % 2 ? cols : rows;
      return {
        side: ['left', 'top', 'right', 'bottom'][s],
        start: i === 0 ? 0 : i === 4 ? len - 2 : Math.floor(rnd() * (len - 1)),
        size: 2,
      };
    }),
  );
  const pieces = [],
    b = { cols, rows, gates, pieces },
    counts = [0, 0, 0, 0, 0];
  const grid = Array.from({ length: rows }, () => Array(cols).fill('.'));
  let used = 0;
  const space = pick([3, 4, 4, 5, 5, 6, 6, 7]) + (cols === 6 ? 1 : 0);
  for (let id = 0; used < count - space; id++) {
    let best = null,
      score = -Infinity;
    for (let k = 0; k < 65; k++) {
      const sh = pick(
        id === 0
          ? shapes.slice(10, 14)
          : id === 1
            ? shapes.slice(5, 9)
            : id === 2
              ? shapes.slice(3, 5)
              : id < 4
                ? shapes.slice(1, 9)
                : [...shapes.slice(0, 3), shapes[0]],
      );
      if (used + sh.cells.length > count - space) continue;
      const x = Math.floor(rnd() * (cols - sh.w + 1)),
        y = Math.floor(rnd() * (rows - sh.h + 1));
      const color = pick([0, 1, 2, 3, 4]);
      const p = { ...sh, id, color, x, y };
      if (counts[color] >= 5 || !fits(b, p, x, y) || matches(b, p, p)) continue;
      const adj = p.cells.some((c) =>
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => (grid[y + c.y + dy]?.[x + c.x + dx]?.charCodeAt(0) - 65) % 5 === color),
      );
      const val = rnd() - 0.45 * counts[color] - (adj ? 1 : 0);
      if (val > score) {
        score = val;
        best = p;
      }
    }
    if (!best) break;
    const letter = String.fromCharCode(65 + best.color + 5 * counts[best.color]++);
    for (const c of best.cells) grid[best.y + c.y][best.x + c.x] = letter;
    pieces.push(best);
    used += best.cells.length;
  }
  if (pieces.length < (cols === 6 ? 13 : 9) || Math.min(...counts) === 0) return;
  const rowsText = grid.map((l) => l.join(''));
  return {
    board: decode(rowsText, gates),
    layout: [
      gates
        .map((g) => ['left', 'top', 'right', 'bottom'].indexOf(g.side) + String(g.start) + g.size)
        .join(' '),
      ...rowsText,
    ],
  };
}
const found = { peaked: [], threshold: [], breather: [] },
  stats = {};
let trial = 0;
const inc = (k) => (stats[k] = (stats[k] || 0) + 1);
const file = 'build/pool-' + cols + rows + '-' + seed + '.json';
for (; trial < 5000; trial++) {
  const sample = create();
  if (!sample) continue;
  const { board: b, layout } = sample,
    h = harvest(b);
  if (!h.board.pieces.length || h.actions.length > 5 || h.board.pieces.length < 6) continue;
  const choices = slides(h.board).length;
  if (choices < 3 || choices > 22) continue;
  inc('locked');
  const solved = plan(b, 2, 32);
  if (!solved) continue;
  inc('p' + solved.parks);
  const pilot = estimate(b, 65, trial + seed * 349);
  if (pilot < 0.08 || pilot > 0.71) continue;
  const rate = estimate(b, 550, trial + seed * 1239 + 3308);
  let tier =
    rate >= 0.145 && rate <= 0.302
      ? 'peaked'
      : rate >= 0.39 && rate <= 0.49
        ? 'threshold'
        : rate >= 0.543 && rate <= 0.617
          ? 'breather'
          : null;
  if (!tier || found[tier].length >= 15) continue;
  const item = {
    layout,
    rate,
    parks: solved.parks,
    trial,
    pieces: b.pieces.length,
    opening: h.actions.length,
    choices,
  };
  found[tier].push(item);
  writeFileSync(file, JSON.stringify(found));
  console.log(tier, trial, rate.toFixed(2), item.parks, item.pieces, item.opening, choices);
  if (Object.values(found).every((a) => a.length >= 8)) break;
}
console.log(file, trial, stats);
