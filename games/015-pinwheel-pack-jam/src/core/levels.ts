import type { Order } from './types';

export const chapters = ['Sunny Square', 'Ribbon Row', 'Secret Arcade', 'Prism Pier', 'Grand Parade'];
export const chapter = (level: number) => Math.floor((level - 1) / 10);
export const badge = (level: number) =>
  level % 10 === 0 ? 'BOSS' : level % 5 === 4 ? 'HARD' : level % 5 === 0 ? 'BONUS' : '';

// Read each table in rows of three. a–f hold three toys, 0–5 hold four,
// A–F hold five. # is a ribbon. / lists covered cells. After the layout,
// "." is a free scoop, a single letter is glass and three letters are a mix.
// A blank tail always allows free scoops. Each new wave needs an empty table.
const tables = {
  start: '-1-a-C--- . bbc',
  practice: '-A-B-C-b- . abc',
  fork: '-AfCd-eB- . abc',
  elbow: '0d-f-cBe- . aab',
  trio: '-A-B-C-d- abc',
  gate: '-e#f-cBd0 . aab',
  cross: 'e-dAfB-C# . abc',
  turn: 'e0c-#Bdf- . aab',
  bubble: 'e0#-fBd-c c . aab',
  bridge: 'fC#AdBe-- . abc',
  // Double joints: the first split must leave a shared edge for the next.
  twin: '2BD-#fe0- . aab ccd',
  bend: 'D-2a-eBf0 . aab ccd',
  swing: 'D#2-B-ef0 aab ccd',
  key: 'fDB20f#e- . aab ccd',
  hinge: '#B-Ad-fCe d abc',
  stack: 'De2Bf--0e . . aab ccd',
  fringe: 'e-B#0dD-2 . aab ccd',
  lock: '2#-0feDBa . . aab ccd',
  veil: 'dAeB-Cf#-/026 abc',
  lid: 'dAeBf--C#/1 . abc',
  boxes: 'efBc#--d0/18 . aab',
  vault: '0Daf-eB2#/6 . aab ccd',
  flash: '2aDB-0fe#/6 e . aab ccd',
  reveal: '0cB-efD#2/1 e . aab ccd',
  burst: 'eA-B-C-df/078 abc',
  latch: 'Bf--AeC#d/0 . abc',
  diamond: 'f-eCdA#B-/03 . abc',
  star: '#C-AfB-de/4 . . abc',
  crown: 'e-dC-A#Bf/05 d abc',
  split: '#B-AeCdf-/6 . . abc',
  wave: 'e-DBf0#e2/25 . aab ccd',
  zip: '0#2fa-BeD/7 . . aab ccd',
  relay: '#C-BeA-df/4 d . abc',
  fan: '2e0a--DfB/01 . aab ccd',
  switch: '#e-fcBD02/4 . . aab ccd',
  steps: 'a-0Def#2B/7 . . aab ccd',
  maze: '-AfBed#C-/2 . . abc',
  wheel: 'EB3CdAf-#/3 . abc dde',
  swingGate: 'cA#-fB3CE/7 . abc dde',
  spiral: 'E-aBfC3A#/3 . abc dde',
  splitBeam: 'EC-Af-3Ba/07 . abc dde',
  lever: '20FB-bD#4/8 . aab ccd eef',
  comb: '4-DBc0F-2/38 . aab ccd eef',
  rainbow: 'A-BDCE#F#/357 abc def',
  // The open corner can ship two, but strands the third. The edge
  // clears three and exposes the missing neighbor for a second triple.
  encore: 'A-BBCE-A#/5 abc bae',
  finale: 'dAeB-Cf#d/0268 abc',
};
// Extra turns are a common pool, carried across waves. A boss closes on
// a burst round so the chapter still ends with the five-level payoff.
type Table = keyof typeof tables;
type Level = [number, ...Table[]];
export const campaign: Level[] = [
  [0, 'start'],
  [0, 'practice'],
  [0, 'fork'],
  [0, 'elbow'],
  [1, 'trio'],
  [1, 'gate'],
  [0, 'cross'],
  [0, 'turn'],
  [0, 'bubble'],
  [1, 'bridge', 'trio'],
  [0, 'swing', 'fork'],
  [0, 'twin'],
  [0, 'bend'],
  [0, 'key', 'cross'],
  [1, 'hinge', 'trio'],
  [1, 'stack', 'elbow'],
  [1, 'fringe', 'cross'],
  [1, 'hinge', 'twin'],
  [0, 'lock', 'bend'],
  [1, 'bubble', 'key', 'trio'],
  [0, 'veil', 'gate'],
  [1, 'lid', 'swing'],
  [1, 'boxes', 'twin'],
  [0, 'vault', 'bridge'],
  [1, 'burst', 'hinge'],
  [1, 'flash', 'lid'],
  [1, 'reveal', 'bend'],
  [1, 'latch', 'stack'],
  [0, 'diamond', 'turn'],
  [1, 'star', 'cross', 'burst'],
  [0, 'crown', 'boxes'],
  [0, 'split', 'latch'],
  [1, 'swingGate', 'key', 'veil'],
  [0, 'zip', 'diamond'],
  [1, 'relay', 'burst'],
  [1, 'fan', 'wave', 'lever'],
  [1, 'switch', 'spiral', 'lid'],
  [1, 'flash', 'splitBeam', 'key'],
  [0, 'zip', 'vault', 'relay'],
  [1, 'crown', 'steps', 'rainbow'],
  [1, 'reveal', 'maze', 'fan'],
  [1, 'wave', 'swingGate', 'zip'],
  [1, 'star', 'wheel', 'comb'],
  [0, 'reveal', 'comb', 'zip'],
  [1, 'burst', 'hinge', 'rainbow'],
  [1, 'flash', 'spiral', 'wave'],
  [1, 'crown', 'zip', 'wheel'],
  [1, 'vault', 'steps', 'splitBeam'],
  [0, 'maze', 'wheel', 'diamond', 'finale'],
  [1, 'relay', 'zip', 'wave', 'encore'],
];
export const maxLevels = campaign.length;
export interface Wave {
  cells: Order[];
  hidden: number[];
  locks: number[];
  orders: (Order | null)[];
  glass: number;
  boxes: number;
  cost: number;
}
function parse(code: Table, level: number, index: number): Wave {
  const [layout, ...script] = tables[code].split(' ');
  const [grid, lids = ''] = layout.split('/');
  const offset = level <= 2 ? 0 : (level + index * 2) % 6;
  const color = (letter: string) =>
    (offset + (/[0-5]/.test(letter) ? +letter : 'abcdef'.indexOf(letter.toLowerCase()))) % 6;
  const locks: number[] = [];
  const cells: Order[] = Array.from({ length: 9 }, () => []);
  const pos = (i: number) => {
    if (level <= 2) return i;
    if (index % 2) i = i - (i % 3) + 2 - (i % 3);
    for (let t = 0; t < (level + index) % 4; t++) i = (i % 3) * 3 + 2 - Math.floor(i / 3);
    return i;
  };
  for (const [i, letter] of [...grid].entries()) {
    if (letter === '#') locks.push(pos(i));
    if (/[a-f0-5]/i.test(letter))
      cells[pos(i)] = Array(/[a-f]/.test(letter) ? 3 : /[A-F]/.test(letter) ? 5 : 4).fill(color(letter));
  }
  const orders = script.map((s) => (s === '.' ? null : [...(s.length === 1 ? s.repeat(3) : s)].map(color)));
  const boxes = cells.filter((c) => c.length).length;
  const cost = (boxes * 6 - cells.flat().length) / 3;
  const glass = script[0]?.length === 1 && script[0] !== '.' ? color(script[0]) : -1;
  return { cells, hidden: [...lids].map((i) => pos(+i)), locks, orders, glass, boxes, cost };
}
export const levels = campaign.map(([extra, ...codes], i) => {
  const waves = codes.map((name, index) => parse(name, i + 1, index));
  const goal = waves.reduce((n, w) => n + w.boxes, 0);
  const limit = i < 2 ? 0 : extra + waves.reduce((n, w) => n + w.cost, 0);
  return { waves, goal, limit };
});
