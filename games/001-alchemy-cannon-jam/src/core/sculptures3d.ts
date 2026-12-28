import type { AlchemyColor, GolemVoxel, LevelDef } from './types';

type Cell = Pick<GolemVoxel, 'gx' | 'gy' | 'gz' | 'part' | 'accent'> & { color: AlchemyColor };
type Accent = NonNullable<Cell['accent']>;

const palette: Record<string, AlchemyColor> = {
  R: 'red', G: 'green', B: 'blue', A: 'amber', P: 'purple',
};
const sides = [-1, 1];

class Sculpture {
  readonly cells: Cell[] = [];

  // A dot is air. Each space starts a row towards the viewer (+Z). Rows are centered
  // independently on X. For even lengths the extra cell is on the negative side.
  layer(gy: number, part: Cell['part'], pattern: string, x = 0, z = 0) {
    const rows = pattern.split(' ');
    rows.forEach((row, j) => {
      const gz = z + j - Math.floor(rows.length / 2);
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '.') continue;
        const gx = x + i - Math.floor(row.length / 2);
        const color = palette[row[i]];
        if (!color) throw new Error('Invalid sculpture color ' + row[i]);
        this.cells.push({ gx, gy, gz, part, color });
      }
    });
  }

  mark(x: number, y: number, accent: Accent) {
    let front: Cell | undefined;
    for (const cell of this.cells) {
      if (cell.gx === x && cell.gy === y && (!front || cell.gz > front.gz)) front = cell;
    }
    if (!front) throw new Error('Missing surface for ' + accent);
    front.accent = accent;
  }

  face(y: number, spacing = 1) {
    for (const side of sides) {
      this.mark(side * spacing, y, 'eye');
      this.mark(side * (spacing + 1), y - 1, 'cheek');
    }
  }
}

function cupcake(s: Sculpture) {
  // The berry stripe and cherry sit entirely on +Z with a filled row behind.
  s.layer(0, 'base', 'BAB BAB RRB');
  s.layer(1, 'base', 'B ABA BABAB RAR R');
  s.layer(2, 'base', 'B ABBBA BBBBB RBBBR R');
  s.layer(3, 'torso', 'ABA AABAA AAAAAAA RAAAR R');
  s.layer(4, 'head', 'ABA AAA BRB');
  s.layer(5, 'accent', 'A A R');
  s.face(2);
  for (const x of sides) s.mark(x, 4, 'sprinkle');
  s.mark(0, 5, 'cherry');
}

function corgi(s: Sculpture) {
  for (const x of sides) {
    s.layer(0, x < 0 ? 'leg_l' : 'leg_r', 'B A . A B', x, -1);
    s.layer(6, 'ear', 'AA', x < 0 ? -1 : 2, 1);
    s.layer(7, 'ear', 'A', 2 * x, 1);
  }
  s.layer(1, 'torso', 'BAB ABA ABA BAB');
  s.layer(2, 'torso', 'AAA AAA RRR RBR');
  s.layer(2, 'accent', 'A A', 0, -3);
  s.layer(3, 'accent', 'B', 0, -4);
  s.layer(3, 'head', 'A AAA AAAAA RAAAR A', 0, 1);
  s.layer(4, 'head', 'ABA AAAAA AABAA', 0, 1);
  s.layer(5, 'head', 'AAA AAAAA RRR', 0, 1);
  s.layer(6, 'accent', 'ARA', 0, 2);
  s.layer(7, 'accent', 'A', 0, 2);
  s.face(4);
  s.mark(0, 3, 'nose');
}

function sundae(s: Sculpture) {
  s.layer(0, 'base', 'B BBB B');
  s.layer(1, 'base', 'A BAB A');
  s.layer(2, 'torso', 'ABA AAA ABA');
  s.layer(3, 'torso', 'BAB BAAAB AAAAA BAAAB BAB');
  // Four scoops meet in a pinwheel around the central cherry.
  s.layer(4, 'head', 'GGG BGGGA BBBGGGA BBBRAAA BRRRA RRR');
  s.layer(5, 'head', 'GGG BGGGA BBRAA BRRRA RRR');
  s.layer(6, 'accent', 'G . B.R.A . R');
  s.mark(0, 6, 'cherry');
  for (const x of sides) s.mark(2 * x, 5, 'sprinkle');
  for (const x of sides) s.mark(x, 3, 'eye');
}

function pineapple(s: Sculpture) {
  s.layer(0, 'base', 'G AAA GAAAG ABA B');
  s.layer(1, 'torso', 'ARA RAAAR AAAAA RAAAR ABA');
  s.layer(2, 'torso', 'BAB AAAAA BAAAB AAAAA BAB');
  s.layer(3, 'torso', 'ARA RAAAR AAAAA RAAAR ARA');
  s.layer(4, 'head', 'AGA GAG AGA');
  s.layer(0, 'accent', 'R', 0, 3);
  s.layer(1, 'accent', 'R', 0, 3);
  s.layer(2, 'accent', 'A', 0, 3);
  // Splayed leaves climb outwards on four sides of the roof.
  s.layer(5, 'head', 'G GGG GGGGG GGG G');
  s.layer(6, 'head', 'G.G.G');
  for (const x of sides) s.mark(2 * x, 2, 'sprinkle');
}

function icecream(s: Sculpture) {
  s.layer(0, 'base', 'A');
  s.layer(1, 'base', 'A AAA A');
  s.layer(2, 'base', 'ARA AAA ARA');
  s.layer(3, 'base', 'R AAA RAAAR AAA R');
  s.layer(4, 'torso', 'AAA RAAAR AAAAA RAAAR AAA');
  s.layer(5, 'torso', 'GGG GBBBG GGGGG GBBBG GGG');
  s.layer(6, 'torso', 'G BGGGB GGGGG BGGGB G');
  s.layer(7, 'head', 'B RRR BRRRB RRR B');
  s.layer(8, 'head', 'RRB RRR BRR');
  s.layer(4, 'accent', 'G.....G');
  s.layer(4, 'accent', 'G', 0, 3);
  s.mark(0, 8, 'cherry');
  for (const x of sides) s.mark(x, 7, 'sprinkle');
  s.face(6);
}

function penguin(s: Sculpture) {
  s.layer(0, 'base', 'A.A A.A A.A', 0, 1);
  s.layer(1, 'torso', 'B BBB BGGGB GGG G');
  s.layer(2, 'torso', 'BBB BBBBB BBGBB BGGGB GGG');
  s.layer(3, 'torso', 'BBB BBBBB BBGBB BGGGB GGG');
  s.layer(4, 'accent', 'A RRR ARRRA RRR A');
  s.layer(3, 'accent', 'R', 1, 3);
  s.layer(2, 'accent', 'A', 1, 3);
  s.layer(5, 'head', 'B BBB BBBBB GGG G');
  s.layer(5, 'accent', 'A', 0, 3);
  s.layer(6, 'head', 'B BBB BBBBB GBG G');
  s.layer(7, 'head', 'R RRR R');
  for (const side of sides) {
    const arm = side < 0 ? 'arm_l' : 'arm_r';
    s.layer(2, arm, 'B B', 3 * side);
    s.layer(3, arm, 'B', 3 * side);
    s.layer(4, arm, 'B', 3 * side);
    s.layer(6, 'ear', 'R R', 3 * side);
  }
  s.face(6);
  s.mark(0, 5, 'bill');
}

function mushroom(s: Sculpture) {
  s.layer(0, 'base', 'G GBG GAAAG GBG B');
  s.layer(1, 'torso', 'A AAA BAAAB ABA B');
  s.layer(2, 'torso', 'B ABA AAAAA AAA B');
  s.layer(0, 'accent', 'G', 0, 3);
  s.layer(1, 'accent', 'G', 0, 3);
  s.layer(2, 'accent', 'A', 0, 3);
  s.layer(3, 'head', 'RBR RAAAR RAAAAAR BAAAAAB RAAAAAR RAAAR RBR');
  s.layer(4, 'head', 'A RRRRR ARRRA RRRRRRR ARRRA RRRRR A');
  s.layer(5, 'head', 'RAR RARRR ARRRA RRRAR A');
  s.layer(6, 'head', 'R RAR R');
  for (const x of sides) s.mark(2 * x, 4, 'sprinkle');
}

function cake(s: Sculpture) {
  s.layer(0, 'base', 'BBB BAAAB BAAAAAB BAAAAAB BAAAAAB BAAAB BBB');
  s.layer(1, 'torso', 'R AGAGA GAAAG AAAAAAA GAAAG AGAGA R');
  s.layer(2, 'torso', 'R RRRRR ARRRA RRRRRRR ARRRA RRRRR R');
  s.layer(3, 'head', 'B GGG BAAAB GGG B');
  s.layer(4, 'head', 'G BRB GRRRG BRB G');
  s.layer(5, 'head', 'RRR RAR RRR');
  s.layer(5, 'accent', 'B...G');
  s.layer(6, 'accent', 'B.R.G');
  s.layer(7, 'accent', 'A.R.A');
  s.layer(8, 'accent', 'R');
  s.layer(9, 'accent', 'A');
  for (const x of sides) s.mark(2 * x, 7, 'flame');
  s.mark(0, 9, 'flame');
  for (const x of sides) s.mark(x, 5, 'sprinkle');
}

function teapot(s: Sculpture) {
  s.layer(0, 'base', 'A AAA AABAA AAA A');
  s.layer(1, 'torso', 'GGG GABAG GBBBG GABAG GGG');
  s.layer(2, 'torso', 'R GRARG RBBBR GBBBBBG RBBBR GRARG R');
  s.layer(3, 'torso', 'A GGRGG GBBBG ABBBBBA GBBBG GGRGG A');
  s.layer(4, 'torso', 'BBB BGBGB GBBBG BGBGB BBB');
  s.layer(5, 'head', 'AAA ARA AAA');
  s.layer(6, 'accent', 'R R');
  // Upturned spout and a loop handle with a clear aperture.
  s.layer(2, 'arm_l', 'G', -4);
  s.layer(3, 'arm_l', 'BB', -4);
  s.layer(4, 'arm_l', 'B BB B', -5);
  s.layer(5, 'arm_l', 'A A A', -6);
  s.layer(1, 'arm_r', 'GGG', 4);
  s.layer(2, 'arm_r', 'A', 5);
  s.layer(3, 'arm_r', 'A', 5);
  s.layer(4, 'arm_r', 'GGG', 4);
  s.layer(5, 'arm_r', 'AA', 3);
  s.mark(0, 3, 'sprinkle');
}

function duck(s: Sculpture) {
  s.layer(0, 'base', 'B GBBBG BBBBB BBBBBBB BBBBB GBBBG B');
  s.layer(1, 'torso', 'A AAAAA AAAAA AAAAA A');
  s.layer(2, 'torso', 'A AAAAA AAAAA AAAAAAA AAAAA AAAAA A');
  s.layer(3, 'torso', 'ARA AAAAA RAAAR AAAAA ARA');
  s.layer(4, 'head', 'A AAA AAAAA AAA A', 0, 1);
  s.layer(5, 'head', 'A AAA AAAAA AAA A', 0, 1);
  s.layer(6, 'head', 'BRB RGR BRB', 0, 1);
  s.layer(7, 'accent', 'R BBB R', 0, 1);
  s.layer(4, 'accent', 'RRR', 0, 4);
  s.layer(3, 'accent', 'R A', 0, -3);
  s.layer(4, 'accent', 'A', 0, -4);
  for (const x of sides) {
    s.layer(2, x < 0 ? 'arm_l' : 'arm_r', 'G G', 3 * x, -1);
    s.layer(3, x < 0 ? 'arm_l' : 'arm_r', 'G', 3 * x);
  }
  s.face(5);
  for (const x of [-1, 0, 1]) s.mark(x, 4, 'bill');
}

// The last ten models have a solid main-color shell. The small contrasting
// marks can be shot away without giving access to the four colors inside.
function owl(s: Sculpture) {
  s.layer(0, 'base', 'P.P A.A A.A', 0, 1);
  s.layer(1, 'torso', 'PPP PRRRP RRRRR PRPRP PGP');
  s.layer(2, 'torso', 'PGP PRPRP GGGGG PPGPP GPG');
  s.layer(3, 'torso', 'PPP PGGGP GGGGG PGPGP PGP');
  s.layer(4, 'head', 'P PPBPP PBBBP PBBBBBP PAAAP RPPPR A');
  s.layer(5, 'head', 'B PPPPP PAAAP PAAAAAP PPAPP BBPBB P');
  s.layer(6, 'head', 'P PPP PPPPP PPP P');
  for (const side of sides) {
    const wing = side < 0 ? 'arm_l' : 'arm_r';
    s.layer(1, wing, 'P', 3 * side);
    s.layer(2, wing, 'R P', 3 * side);
    s.layer(3, wing, 'P', 3 * side);
    s.layer(6, 'ear', 'P P', 3 * side);
    s.layer(7, 'ear', 'PP', side < 0 ? -2 : 3);
  }
  s.face(5);
  s.mark(0, 4, 'bill');
}

function boba(s: Sculpture) {
  s.layer(0, 'base', 'P BBB BPPPB BBB P');
  s.layer(1, 'torso', 'B BPB PBPBR BPB B');
  s.layer(2, 'torso', 'BAB BPBPB BPPPB BBPBB PBA');
  s.layer(3, 'torso', 'BBB BAAAB GBABP BABAB BRB');
  s.layer(4, 'torso', 'BBB BAAAB BAAAB RBGBR BBB');
  s.layer(5, 'torso', 'BBB BGGGB BGGGB BGGGB BBB');
  s.layer(6, 'head', 'G BBBBB BRRRB ABRRRBA BGGRB BBBBB G');
  s.layer(7, 'head', 'B BRB BRRRB BRB B');
  s.layer(8, 'head', 'B BBB B');
  // Bent striped straw; its elbow rests against the dome.
  s.layer(8, 'accent', 'B', 1, -1);
  s.layer(9, 'accent', 'R', 1, -1);
  s.layer(10, 'accent', 'AG', 2, -1);
  s.layer(11, 'accent', 'BB', 3, -1);
  s.layer(12, 'accent', 'G', 3, -1);
  s.face(5);
}

function fox(s: Sculpture) {
  for (const side of sides) {
    s.layer(0, side < 0 ? 'leg_l' : 'leg_r', 'R R . R P', side);
    s.layer(8, 'ear', side < 0 ? 'RR RP' : 'RR PR', side < 0 ? -1 : 2, 1);
    s.layer(9, 'ear', 'R', 2 * side, 1);
  }
  s.layer(1, 'torso', 'R RPR RPPPR RPR R');
  s.layer(2, 'torso', 'R RPR RPPPR RPR R');
  s.layer(3, 'torso', 'RRR RGGGR RGGGR RGRGR RAR');
  s.layer(4, 'accent', 'G RRR GRGRG RRR G');
  s.layer(5, 'head', 'P RRRRR RAAAR RAAAAAR RAGAR ARBRA R', 0, 1);
  s.layer(6, 'head', 'A RRRRR RBBBR RBBBBBR RRBRR RBRBR R', 0, 1);
  s.layer(7, 'head', 'R RRR RRRRR RRR A', 0, 1);
  // A brush tail curls up over the left haunch.
  s.layer(1, 'torso', 'R RRR R', 0, -4);
  s.layer(2, 'torso', 'RRR RRR RRR', -1, -4);
  s.layer(3, 'torso', 'RRR RRR', -2, -4);
  s.layer(4, 'accent', 'BBB', -4, -4);
  s.face(6);
  s.mark(0, 5, 'nose');
}

function cactus(s: Sculpture) {
  s.layer(0, 'base', 'A GGG GPPPG GGG A');
  s.layer(1, 'base', 'GPG GPGPG PGPGP GPGPG GPG');
  s.layer(2, 'base', 'B GGGGG GPBPG BGBBBGB GBBBG GGGGG B');
  s.layer(3, 'torso', 'G GBG GBBBG GBG G');
  s.layer(4, 'torso', 'G GAG GAAAG GAG G');
  s.layer(5, 'torso', 'G GAG GAAAG GAG G');
  s.layer(6, 'torso', 'G GRG GRRRG GRG G');
  s.layer(7, 'torso', 'G GRG GRRRG GRG G');
  s.layer(8, 'head', 'G GGG G');
  for (const side of sides) {
    const arm = side < 0 ? 'arm_l' : 'arm_r';
    const y = side < 0 ? 4 : 5;
    s.layer(y, arm, 'G GGG G', 4 * side);
    s.layer(y + 1, arm, 'G GGG G', 5 * side);
    s.layer(y + 2, arm, 'G GGG G', 5 * side);
    s.layer(y + 3, arm, 'A GGG G', 5 * side);
  }
  s.layer(9, 'accent', 'R RGR R');
  s.layer(10, 'accent', 'A');
  s.layer(9, 'accent', 'R', 5);
  s.face(7);
}

function train(s: Sculpture) {
  for (const side of sides) {
    s.layer(0, side < 0 ? 'leg_l' : 'leg_r', 'R P . R P . R R', 2 * side);
  }
  s.layer(1, 'base', 'RRRRR RPPPR RPPPR RPPPR RGGGR RGGGR RGGGR RPRPR RRRRR');
  // Glazed cab, then the round boiler with a gold band and headlamp.
  s.layer(2, 'torso', 'RRRRR RGGGR RBBBR', 0, -3);
  s.layer(3, 'torso', 'RBBBR BRRRB RBBBR', 0, -3);
  s.layer(4, 'torso', 'RRRRR RAAAR RAAAR', 0, -3);
  s.layer(5, 'head', 'RRARR RRRRR RRRRR RRRRR', 0, -2);
  s.layer(2, 'torso', 'RBR RBR RBR RRR RPR', 0, 1);
  s.layer(3, 'torso', 'RBBBR RAAAR ARRRA RARAR RRARR', 0, 1);
  s.layer(4, 'torso', 'RAR RRR RAR RRR GRG', 0, 1);
  s.layer(5, 'accent', 'RRR', 0, 2);
  s.layer(6, 'accent', 'R', 0, 2);
  s.layer(7, 'accent', 'RGRGR', 0, 2);
  s.mark(0, 3, 'sprinkle');
}

function carousel(s: Sculpture) {
  s.layer(0, 'base', 'AAA AAPPPAA APPPPPA APPPPPA AGGGGGA AAGGGAA AAA');
  s.layer(1, 'base', 'AAAAA AGGGA AGGGA AGGGA AAAAA');
  s.layer(2, 'torso', 'AAA APA AAA');
  s.layer(3, 'torso', 'A APA A');
  s.layer(4, 'torso', 'A APA A');
  for (let y = 2; y <= 4; y++) {
    for (const side of sides) {
      s.layer(y, 'accent', y === 3 ? 'G' : 'A', side * 2, -2);
      s.layer(y, 'accent', y === 3 ? 'B' : 'A', side * 2, 2);
    }
  }
  // Scalloped valance, alternating radial panels and a cherry finial.
  s.layer(5, 'head', 'AAPAA ABBABBA ABBBBBA PABBBAP ABBBBBA ARRARRA AAPAA');
  s.layer(6, 'head', 'R AAAAA ARRRA RARRRAR ARRRA AAAAA R');
  s.layer(7, 'head', 'B AAA GARAG AAA B');
  s.layer(8, 'head', 'A ARA A');
  s.layer(9, 'accent', 'A');
  s.layer(10, 'accent', 'R');
  s.layer(11, 'accent', 'A');
  s.mark(0, 11, 'cherry');
}

function dino(s: Sculpture) {
  for (const side of sides) s.layer(0, side < 0 ? 'leg_l' : 'leg_r', 'G A . G A', side);
  s.layer(1, 'torso', 'GGG GAAAG GAAAG GAGAG GAG');
  s.layer(2, 'torso', 'GBG GBBBG GBBBBBG GBBBBBG GAAAAAG GAAAG GGG');
  s.layer(3, 'torso', 'GBG GPPPG GPPPPPG GPPPPPG GPPPPPG GBBBG GGG');
  s.layer(4, 'torso', 'GGG GGGGG GRRRG GRRRG GGG');
  s.layer(5, 'head', 'GGG GRRRG GRRRG RGRGR GRG', 0, 2);
  s.layer(6, 'head', 'G GRG GRRRG GGG G', 0, 2);
  s.layer(7, 'head', 'GGG GGG GPG', 0, 2);
  s.layer(5, 'head', 'GGG', 0, 5);
  s.layer(6, 'head', 'BGB', 0, 5);
  s.layer(2, 'torso', 'G G GGG GGG', 0, -5);
  s.layer(3, 'torso', 'G G GGG', 0, -5);
  // Dorsal plates rise in a sawtooth along the spine.
  s.layer(4, 'accent', 'B P P G', 0, -4);
  s.layer(5, 'accent', 'R P B', 0, -2);
  s.layer(6, 'accent', 'P R', 0, -1);
  s.layer(7, 'accent', 'R', 0, -1);
  s.face(6);
  s.mark(0, 5, 'nose');
}

function rocket(s: Sculpture) {
  s.layer(0, 'base', 'R RBR R');
  s.layer(1, 'base', 'B BAB BAAAB BAB B');
  s.layer(2, 'torso', 'BAB BAAAB AAAAA BAAAB BAB');
  s.layer(3, 'torso', 'BPB BPPPB PPPPP BPPPB BPB');
  s.layer(4, 'torso', 'BPB BPPPB GGGGG BGGGB BGB');
  s.layer(5, 'torso', 'BBB BGGGB BGGGB BGGGB BBB');
  s.layer(6, 'torso', 'BGB BRBRB PBRBP BBBBB GPG');
  s.layer(7, 'torso', 'BBB BRRRB BRRRB BRBRB BGB');
  s.layer(8, 'head', 'B BBB BRRRB BBB B');
  s.layer(9, 'head', 'BAB BBB BAB');
  s.layer(10, 'head', 'B BBB B');
  s.layer(11, 'accent', 'A');
  for (const side of sides) {
    for (let y = 0; y <= 5; y++) {
      if (y <= 3) {
        s.layer(y, 'accent', y === 0 ? 'A' : 'B', 4 * side);
        s.layer(y, 'accent', y === 0 ? 'P' : 'B', 0, 4 * side);
      }
      if (y > 0) {
        s.layer(y, 'accent', 'B', 3 * side);
        s.layer(y, 'accent', 'B', 0, 3 * side);
      }
    }
  }
  s.mark(0, 6, 'sprinkle');
}

function castle(s: Sculpture) {
  s.layer(0, 'base', 'PPPPP PAAAAAP PAAAAAP PAAAAAP PBBBBBP PBBBBBP PPPPP');
  s.layer(1, 'torso', 'PPPPP PBBBBBP PBBBGGP PGGGGGP PGGGGGP PGGGGGP PRPRP');
  s.layer(2, 'torso', 'PPPPPPP PPPRPPP PPRRRPP PRRRRRP PPRRRPP PPPRPPP PPPAPPP');
  for (const x of sides) {
    for (const z of sides) {
      for (let y = 3; y <= 5; y++) {
        s.layer(y, 'head', y === 4 ? 'B' : 'P', 3 * x, 3 * z);
        s.layer(y, 'head', 'P', 2 * x, 3 * z);
        s.layer(y, 'head', 'P', 3 * x, 2 * z);
      }
      s.layer(6, 'accent', x === z ? 'R' : 'G', 3 * x, 3 * z);
    }
  }
  s.layer(3, 'head', 'P PRP PRRRP PAP P');
  s.layer(4, 'head', 'PPP PAP PPP');
  s.layer(5, 'head', 'G PPP G');
  s.layer(6, 'head', 'A');
  s.layer(7, 'accent', 'RR');
  s.layer(0, 'accent', 'AAA', 0, 4);
  s.layer(1, 'accent', 'PAP', 0, 4);
  s.layer(2, 'accent', 'P', 0, 4);
  s.layer(3, 'accent', 'P.....P');
  s.layer(3, 'accent', 'P . . . . . P');
}

function luckyCat(s: Sculpture) {
  s.layer(0, 'base', 'AAA APPPA APPPA APPPA AAA');
  s.layer(1, 'torso', 'AAA APPPA APPPA APPPA AAA');
  s.layer(2, 'torso', 'A AABAA ABBBA ABBBBBA ABBBA AABBA A');
  s.layer(3, 'torso', 'AAA AGGGA AGGGA AGGGA AAA');
  s.layer(4, 'accent', 'R AAA RAGAR AAA R');
  s.layer(4, 'accent', 'A', 0, 3);
  s.mark(0, 4, 'cherry');
  s.layer(5, 'head', 'AARAA AGGAGGA AGGGGGA AARRRAA PAAAP');
  s.layer(6, 'head', 'AAAAA ARRRRRA ARRRRRA AARRRAA BAAAB');
  s.layer(7, 'head', 'APA AAAAA ABABA AAAAA AAA');
  for (const side of sides) {
    s.layer(8, 'ear', side < 0 ? 'AA AP' : 'AA PA', side < 0 ? -1 : 2, 1);
    s.layer(9, 'ear', 'A', 2 * side, 1);
  }
  // The wrist steps out on both axes below the cheek. At head height
  // x = -4 and z = 3 stay empty, separating the paw in both profiles.
  s.layer(2, 'arm_l', 'AAA', -4, 2);
  s.layer(2, 'arm_l', 'AAA', -4, 3);
  s.layer(3, 'arm_l', 'AA AA', -4, 4);
  s.layer(4, 'arm_l', 'AA AA', -4, 4);
  s.layer(5, 'arm_l', 'GG AA', -5, 5);
  s.layer(6, 'arm_l', 'AA AA', -5, 5);
  s.layer(7, 'arm_l', 'AA GG', -5, 5);
  s.layer(8, 'arm_l', 'BB', -5, 4);
  s.layer(8, 'arm_l', 'A', -5, 5);
  s.layer(2, 'arm_r', 'AA', 2, 3);
  s.layer(3, 'arm_r', 'BA', 2, 3);
  s.face(6, 2);
  s.mark(0, 5, 'nose');
}

const designs: [LevelDef['sculptureTheme'], (s: Sculpture) => void][] = [
  ['cupcake', cupcake],
  ['corgi', corgi],
  ['sundae', sundae],
  ['pineapple', pineapple],
  ['icecream', icecream],
  ['penguin', penguin],
  ['mushroom', mushroom],
  ['cake', cake],
  ['teapot', teapot],
  ['duck', duck],
  ['owl', owl],
  ['boba', boba],
  ['fox', fox],
  ['cactus', cactus],
  ['train', train],
  ['carousel', carousel],
  ['dino', dino],
  ['rocket', rocket],
  ['castle', castle],
  ['luckycat', luckyCat],
];

export function buildSculpture(level: number): { theme: LevelDef['sculptureTheme']; cells: Cell[] } {
  const [theme, sculpt] = designs[level - 1];
  const s = new Sculpture();
  sculpt(s);
  return { theme, cells: s.cells };
}
