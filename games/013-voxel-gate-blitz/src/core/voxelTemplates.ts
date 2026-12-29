import type { LevelBossDef, LevelWallDef, VoxelCell, VoxelStructure } from './types';

// Cobalt, lemon, coral, sky, violet, tangerine, steel, glowing cyan.
const PALETTE: Record<string, number> = { B: 0, Y: 1, R: 2, S: 3, V: 4, O: 5, K: 6, C: 7 };

// Front views from antenna to boots. Each row's second value is its solid
// depth. Joints sit in the middle plane; the chest and toes project forward.
interface BotPlan {
  size: number;
  rows: [string, 1 | 2 | 3][];
}

const BOTS: Record<LevelBossDef['preset'], BotPlan> = {
  mini_bot: {
    size: 0.48,
    rows: [
      ['.....R.....', 1],
      ['.....K.....', 1],
      ['...YYYYY...', 2],
      ['..YKCKCKY..', 2],
      ['..YRYYYRY..', 2],
      ['..YKYYYKY..', 1],
      ['.Y.YKKKY.Y.', 2],
      ['.B..BBB..B.', 1],
      ['YKRROYORRKY', 2],
      ['..RSYCYSR..', 3],
      ['...KSSSK...', 1],
      ['...B...B...', 1],
      ['..BYY.YYB..', 2],
    ],
  },
  soda_bot: {
    size: 0.48,
    rows: [
      ['.K.........K.', 1],
      ['KKK..OOO..KKK', 1],
      ['RRR.YYYYY.RRR', 2],
      ['RRY.KCKCK.YRR', 2],
      ['RYR.YKKKY.RYR', 2],
      ['YRR..YYY..RRY', 1],
      ['KKKBBKKKBBKKK', 1],
      ['.K.BBYYYBB.K.', 1],
      ['BB.BRYCYRB.BB', 3],
      ['YY.BBYYYBB.YY', 2],
      ['....BKKKB....', 1],
      ['....BK.KB....', 1],
      ['...RRY.YRR...', 2],
      ['...KKK.KKK...', 1],
    ],
  },
  mega_bot: {
    size: 0.46,
    rows: [
      ['...Y.......Y...', 1],
      ['...OO..V..OO...', 1],
      ['....OVVVVVO....', 2],
      ['.....VKKKV.....', 1],
      ['..V.KCCKCCK.V..', 2],
      ['.VVV.BKKKB.VVV.', 1],
      ['VVVVV.BBB.VVVVV', 2],
      ['SVVSVVYYYVVSVVS', 2],
      ['BBBKBBYCYBBKBBB', 3],
      ['.KK.BBBYBBB.KK.', 1],
      ['VVB..KVVVK..BVV', 1],
      ['YVB.SVKKKVS.BVY', 2],
      ['KKK.VK...KV.KKK', 1],
      ['...VVS...SVV...', 2],
      ['..VVV.....VVV..', 2],
      ['..KKK.....KKK..', 2],
    ],
  },
  titan_bot: {
    size: 0.47,
    rows: [
      ['.......Y.......', 2],
      ['....Y.YYY.Y....', 1],
      ['....YYYOYYY....', 1],
      ['....OYRYRYO....', 1],
      ['.Y...BBBBB...Y.', 2],
      ['YKY.KCCKCCK.YKY', 3],
      ['KCK..OKKKO..KCK', 3],
      ['YKY...YYY...YKY', 2],
      ['KOKBBKKKKKBBKOK', 1],
      ['BBBBOYYKYYOBBBB', 2],
      ['.K.BYCYKYCYB.K.', 3],
      ['YOYBOYYKYYOBYOY', 2],
      ['RKR.BBKKKBB.RKR', 2],
      ['KKK.BYYYYYB.KKK', 1],
      ['....BK...KB....', 1],
      ['...BOY...YOB...', 2],
      ['..BSSB...BSSB..', 2],
      ['..KKKK...KKKK..', 2],
    ],
  },
  emperor_bot: {
    size: 0.42,
    rows: [
      ['........Y........', 1],
      ['....Y..YYY..Y....', 1],
      ['....OY.YOY.YO....', 1],
      ['....YYYYRYYYY....', 2],
      ['.....OVYYYVO.....', 1],
      ['.....BKKKKKB.....', 2],
      ['.YY..KSSKSSK..YY.', 1],
      ['YVVY..VKKKV..YVVY', 2],
      ['VKKV...YYY...VKKV', 2],
      ['KRRKBVVVYVVVBKRRK', 3],
      ['VKKVBVYYVYYVBVKKV', 1],
      ['.BB.BCVVCVVCB.BB.', 3],
      ['.KK.BVYYVYYVB.KK.', 1],
      ['YYV..BBVVVBB..VYY', 2],
      ['BVB..KYOOOYK..BVB', 1],
      ['KKK.BBK...KBB.KKK', 1],
      ['....BYB...BYB....', 2],
      ['...BVVB...BVVB...', 2],
      ['..BYOYB...BYOYB..', 3],
      ['..KKKKK...KKKKK..', 2],
    ],
  },
};

type Grid = Pick<VoxelStructure, 'id' | 'kind' | 'name' | 'centerX' | 'z' | 'voxelSize'> & {
  cols: number;
  rows: number;
  layers: number;
};

function buildStructure(
  grid: Grid,
  materialAt: (gx: number, gy: number, gz: number) => { colorId: number; hp: number } | undefined,
): VoxelStructure {
  const { id, kind, name, centerX, z, voxelSize, cols, rows, layers } = grid;
  const voxels: VoxelCell[] = [];
  let maxHp = 0;
  // Emit in collision order, nearest plane first, from the ground up.
  for (let gz = 0; gz < layers; gz++) {
    const localZ = (gz - (layers - 1) / 2) * voxelSize;
    for (let gy = 0; gy < rows; gy++) {
      const localY = (gy + 0.5) * voxelSize;
      for (let gx = 0; gx < cols; gx++) {
        const material = materialAt(gx, gy, gz);
        if (!material) continue;
        const { hp, colorId } = material;
        const localX = (gx - (cols - 1) / 2) * voxelSize;
        voxels.push({
          idx: voxels.length, gx, gy, gz, localX, localY, localZ,
          worldX: centerX + localX, worldY: localY, worldZ: z + localZ,
          hp, maxHp: hp, colorId, alive: true, hitFlash: 0,
        });
        maxHp += hp;
      }
    }
  }
  return {
    id, kind, name, centerX, z, voxelSize, voxels,
    width: cols * voxelSize, height: rows * voxelSize, depth: layers * voxelSize,
    aliveCount: voxels.length, totalCount: voxels.length,
    remainingHp: maxHp, maxHp, passed: false, hitFlashTimer: 0,
  };
}

export function createWallStructure(id: string, def: LevelWallDef): VoxelStructure {
  const { cols, rows, depth, z, centerX = 0, voxelHp, pattern = 'rainbow' } = def;
  return buildStructure({
    id, kind: 'wall', name: 'Shield Wall', centerX, z, voxelSize: 0.48,
    cols, rows, layers: depth,
  }, (x, y, layer) => {
    let colorId: number;
    let hp = voxelHp;
    switch (pattern) {
      case 'striped':
        colorId = PALETTE['BYRS'[(y + layer) % 4]];
        break;
      case 'checker':
        colorId = PALETTE['YVRS'[(x + y) % 2 + 2 * (layer % 2)]];
        break;
      case 'armored': {
        // Mirror the bright, unplated third when the wall shifts left.
        // Preserve the same breach lane all the way through the wall.
        const column = centerX < 0 ? cols - 1 - x : x;
        const flank = Math.floor(cols / 3);
        const center = column >= flank && column < cols - flank;
        if (column < flank) {
          colorId = PALETTE['SCYY'[(column + y + layer) % 4]];
        } else {
          hp *= center ? 1.9 : 1.6;
          const rim = column === flank || column === cols - 1 || y === 0 || y === rows - 1;
          colorId = rim ? PALETTE.K : center ? PALETTE.V : PALETTE.B;
        }
        break;
      }
      case 'rainbow':
        // Stagger the brick seams and expose fresh colors as layers break.
        colorId = PALETTE['RYSVOB'[(Math.floor((x + y % 2) / 2) + 2 * y + layer) % 6]];
        break;
    }
    return { colorId, hp };
  });
}

export function createBossStructure(id: string, def: LevelBossDef): VoxelStructure {
  const { rows, size } = BOTS[def.preset];
  return buildStructure({
    id, kind: 'boss', name: def.name, centerX: 0, z: def.z, voxelSize: size,
    cols: rows[0][0].length, rows: rows.length, layers: 3,
  }, (x, y, layer) => {
    const [row, depth] = rows[rows.length - 1 - y];
    if (row[x] === '.' || (layer === 0 && depth < 3) || (layer === 2 && depth < 2)) return;
    return { colorId: PALETTE[row[x]], hp: def.voxelHp };
  });
}
