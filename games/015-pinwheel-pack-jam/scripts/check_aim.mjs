import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const code = buildSync({
  stdin: {
    contents:
      "export {GameSimulation} from './src/core/simulation';export {Layout} from './src/render/layout'",
    resolveDir: process.cwd(),
  },
  format: 'esm',
  write: false,
  bundle: true,
}).outputFiles[0].text;
const { GameSimulation, Layout } = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
);
const report = JSON.parse(readFileSync('qa_report/solver_report.json', 'utf8'));
const l = new Layout(390, 844);
// Sample the same 32 directions around every intended touch on the witness
// routes. Only the exact tap advances the board. Ignore tutorial assistance.
// Compare correct legal kinds and accepted wrong kinds separately. A miss
// on an illegal kind or on empty space doesn't count as either.
const offsets = [0, 4, 8, 12, 16, 20, 24];
const counts = offsets.map((offset) => ({ offset, total: 0, hit: 0, aim: 0, wrong: 0, oldWrong: 0 }));
let glassOpenings = 0,
  minSpacing = Infinity;
let taps = 0,
  shakes = 0;
for (const { level, solution } of report.levels) {
  const s = new GameSimulation(level);
  if (s.glass) {
    const points = s.pile
      .visible()
      .filter((p) => p.glass)
      .map((p) => l.px(l.piece(p)));
    assert.equal(points.length, 3);
    glassOpenings++;
    for (const p of points)
      for (const q of points)
        if (p !== q) minSpacing = Math.min(minSpacing, Math.hypot(p.x - q.x, p.y - q.y));
  }
  for (const { hand, cell } of solution) {
    for (const kind of hand) {
      const find = () => s.pile.visible().find((p) => p.kind === kind && s.canPick(p));
      if (!find()) {
        s.pile.shake(kind);
        for (let i = 0; i < 60; i++) s.tick(1 / 30);
        shakes++;
      }
      const toy = find();
      assert(toy);
      const dest = l.px(l.piece(toy));
      const legal = (p) => s.canPick(p);
      for (const entry of counts) {
        for (let step = 0; step < (entry.offset ? 32 : 1); step++) {
          const theta = (step * Math.PI) / 16;
          const at = l.world(
            l.local(dest.x + entry.offset * Math.cos(theta), dest.y + entry.offset * Math.sin(theta)),
          );
          const old = s.pile.hit(at),
            aimed = s.pile.aim(at, 7, legal);
          entry.total++;
          if (old && legal(old)) entry[old.kind === kind ? 'hit' : 'oldWrong']++;
          if (aimed && legal(aimed)) entry[aimed.kind === kind ? 'aim' : 'wrong']++;
          if (!entry.offset) assert.equal(aimed, toy);
        }
      }
      assert(s.pick(toy));
      taps++;
    }
    assert(s.place(cell));
    for (let frame = 0; s.settling && frame < 240; frame++) s.tick(1 / 30);
    assert(!s.settling);
  }
  assert.equal(s.board.status, 'won');
}
assert(minSpacing >= 58);
console.log({ taps, shakes, glassOpenings, minSpacing });
console.table(
  counts.map(({ total, aim, hit, ...rest }) => ({
    ...rest,
    total,
    hit,
    aim,
    hitPct: ((hit / total) * 100).toFixed(2),
    aimPct: ((aim / total) * 100).toFixed(2),
  })),
);

for (const c of counts) {
  assert(c.aim >= c.hit, 'Lost pick accuracy at offset ' + c.offset);
  if (c.offset <= 12) assert(c.wrong <= c.oldWrong, 'Mis-selected a nearby kind at offset ' + c.offset);
}
