import type { EntityKind, LaneIndex, LevelDefinition, LevelEntitySpec, WeaponTier } from './types';

export const TOTAL_LEVELS = 20;
export const ENDLESS_WAVE_LENGTH = 220;

// Rows are read left to right from the driver's seat. Dots are clear asphalt.
type Row = [z: number, lanes: string];
const tiles: Record<string, EntityKind> = {
  X: 'barricade', z: 'zombie', B: 'brute', o: 'barrel', '*': 'crystal',
  a: 'ammo_crate', w: 'weapon_crate', 2: 'evo_gate', 3: 'evo_gate', 4: 'evo_gate',
};

function row(entities: LevelEntitySpec[], z: number, lanes: string) {
  if (lanes.length !== 3) throw new Error(`Bad row at ${z}: ${lanes}`);
  for (let i = 0; i < 3; i++) {
    const tile = lanes[i];
    if (tile === '.') continue;
    const kind = tiles[tile];
    if (!kind) throw new Error(`Unknown tile: ${tile}`);
    const spec: LevelEntitySpec = { kind, z, lane: i as LaneIndex };
    if (kind === 'brute') spec.hp = 2;
    if (kind === 'ammo_crate') spec.value = 4;
    if (kind === 'evo_gate') spec.value = Number(tile);
    entities.push(spec);
  }
}

function stage(level: number, name: string, length: number, baseSpeed: number,
               bossHp: number, threeStarTier: WeaponTier, rows: Row[]): LevelDefinition {
  const tier = level <= 3 ? 'intro' : level <= 10 ? 'standard' : level <= 15 ? 'tactical' : 'master';
  const entities: LevelEntitySpec[] = [];
  for (const [z, lanes] of rows) row(entities, z, lanes);
  entities.push({ kind: 'boss', z: length - (tier === 'intro' ? 12 : 18), lane: 1, hp: bossHp });
  return {
    level, name, length, tier, baseSpeed, bossHp, threeStarTier, entities,
    startWeaponTier: 1, startAmmo: level <= 10 ? 6 : 5, maxAmmo: level <= 10 ? 8 : 10,
  };
}

export const LEVELS: LevelDefinition[] = [
  // Long sightlines for the tutorial. Either shoulder is safe on the first turn.
  stage(1, 'Canyon Warmup', 250, 11.2, 5, 2, [
    [42, '.X.'], [98, '..*'], [104, 'z..'], [108, '.o.'], [110, '.z.'],
    [156, '..a'], [158, '2..'], [214, '.*.'],
  ]),
  // Clear the left lane with the first crystal, or dodge right for the
  // crystal/drum combo. Keep the drum outside the boss's 18-unit blast radius.
  stage(2, 'Powder Keg', 264, 11.6, 6, 2, [
    [32, '.za'], [64, 'o.z'], [72, '.oz'], [80, 'zz.'], [111, '..2'],
    [140, 'a.X'], [168, '*..'], [179, '.zz'], [192, 'zX.'],
    [228, '..*'], [230, '.o.'],
  ]),
  // After the fork, take the left ricochet or shoot through to the guarded refill.
  stage(3, 'Split Decision', 280, 12, 7, 2, [
    [32, 'aX.'], [58, 'z.2'], [84, '.Xz'], [112, '.*.'], [123, 'zoz'],
    [152, 'X.a'], [178, '.zz'], [188, 'o..'], [211, '.X.'],
    [224, '..z'], [232, '..a'], [244, '*..'],
  ]),

  // Introduce armor, then switchbacks, saw rebounds and linked fuel drums.
  stage(4, 'Tin Helmets', 296, 12.2, 6, 2, [
    [34, '.B.'], [51, 'w.a'], [78, 'BX.'], [104, '..*'], [116, 'Boz'],
    [144, '.XX'], [166, 'a.z'], [190, 'B.2'], [216, 'zoB'],
    [250, '.*.'], [262, '..o'],
  ]),
  stage(5, 'Switchback Pass', 310, 12.4, 7, 2, [
    [32, 'XX.'], [47, '..2'], [69, '.XX'], [87, 'a..'], [110, 'X.B'],
    [137, '.*.'], [146, 'B.z'], [158, 'zo.'], [187, 'X.X'], [209, 'w.z'],
    [230, 'BoB'], [247, '.X.'], [264, '..*'], [276, '.o.'],
  ]),
  stage(6, 'Sawtooth Ridge', 322, 12.6, 7, 3, [
    [30, '.Xw'], [56, 'z.B'], [84, 'oB.'], [94, '.oz'], [121, 'XX.'],
    [141, '.a3'], [167, 'B.z'], [174, '.B.'], [202, '*X.'], [216, 'BBz'],
    [243, '.XX'], [276, '*..'], [288, '.o.'],
  ]),
  stage(7, 'Fuel Depot', 334, 12.8, 8, 3, [
    [31, '2z.'], [55, 'B.a'], [81, '.oB'], [90, 'oz.'], [98, 'B.o'],
    [122, 'X.X'], [145, '.*.'], [155, 'BzB'], [181, 'aXz'], [202, 'B.3'],
    [218, '.XX'], [233, 'zXB'], [257, 'Bz.'], [288, '.*.'], [300, 'o..'],
  ]),
  stage(8, 'Copper Narrows', 346, 13, 8, 3, [
    [30, 'Xw.'], [53, '.Bz'], [76, '.XX'], [98, 'a.B'], [117, '..*'],
    [128, 'BBz'], [156, 'XX.'], [178, '3.z'], [196, 'B.B'], [219, '.Xo'],
    [228, '.Bz'], [250, '*..'], [262, '.BB'], [277, 'z.a'],
    [300, '..*'], [312, '.o.'],
  ]),
  stage(9, 'Rattler Run', 360, 13.2, 9, 3, [
    [28, '.X2'], [48, 'z.B'], [66, 'a.X'], [90, '.*.'], [102, 'BzB'],
    [126, 'X.X'], [148, '.wz'], [170, 'Bo.'], [180, '.oB'], [197, 'XX.'],
    [216, '3.a'], [236, 'zXB'], [261, '*..'], [272, 'BBz'], [290, '.X.'],
    [314, '*..'], [326, '..o'],
  ]),
  stage(10, 'Scrapyard Sprint', 370, 13.5, 9, 3, [
    [30, 'wX.'], [48, 'B.z'], [69, 'XX.'], [91, 'a.*'], [103, 'zBB'],
    [124, '.XX'], [144, 'B.o'], [154, '.oz'], [176, 'z3.'], [196, 'X.B'],
    [218, '..*'], [228, 'BBo'], [250, 'X.X'], [270, '.aB'], [287, 'Boz'],
    [304, 'X..'], [324, '.*.'], [336, 'o..'],
  ]),

  // Supply detours put armor in front of the green crates. A crystal starts each breach.
  stage(11, 'Dry Gulch', 382, 13.6, 9, 3, [
    [29, '.B2'], [48, 'B.X'], [59, 'a..'], [80, '.*.'], [92, 'BBz'],
    [112, 'X.X'], [133, 'Bw.'], [151, '.XB'], [162, '..a'], [183, '*..'],
    [194, 'zBo'], [204, '.B*'], [216, 'BzB'], [241, '.XX'], [260, '3.B'],
    [280, 'B.z'], [301, 'XX.'], [318, '.oa'], [336, '..*'], [348, '.o.'],
  ]),
  stage(12, 'High Voltage', 394, 13.9, 10, 4, [
    [29, '2X.'], [47, 'B.B'], [58, '..a'], [77, '..*'], [88, 'BoB'],
    [99, '*z.'], [110, 'zBB'], [132, 'XX.'], [150, 'w.B'], [168, 'X.z'],
    [188, 'Bo.'], [196, '.oB'], [217, 'XX.'], [235, 'B.4'], [246, 'a..'],
    [264, '.*.'], [276, 'BBz'], [296, 'X.X'], [314, '.Bz'], [332, 'za.'],
    [348, '*..'], [360, '..o'],
  ]),
  stage(13, 'Smuggler Flats', 406, 14.2, 10, 4, [
    [28, 'X.w'], [46, 'z.B'], [56, '..a'], [75, 'XX.'], [94, '.*.'],
    [104, 'BBo'], [115, '..*'], [128, 'BBz'], [150, 'X.X'], [168, 'B3.'],
    [178, 'a..'], [194, '.XB'], [214, 'BoB'], [231, 'z.X'], [249, '..4'],
    [266, '.XX'], [284, '*..'], [295, 'BzB'], [313, 'X.B'], [323, '..a'],
    [340, 'z.X'], [360, '.*.'], [372, 'o..'],
  ]),
  stage(14, 'Sunburn Circuit', 416, 14.5, 11, 4, [
    [27, 'X2.'], [44, 'BB.'], [55, 'a..'], [72, '..*'], [82, 'BzB'],
    [103, 'X.X'], [121, '.wB'], [138, 'X.X'], [156, '*..'], [168, 'BoB'],
    [178, '.B*'], [190, 'BBB'], [211, 'XX.'], [228, 'Bo.'], [238, '.zB'],
    [255, '4.X'], [274, 'B.z'], [285, 'a..'], [302, '.*.'], [313, 'BBz'],
    [330, 'X.X'], [348, '.BX'], [370, '..*'], [382, '.o.'],
  ]),
  stage(15, 'Railhead Rush', 428, 14.8, 12, 4, [
    [26, '.X2'], [43, 'B.z'], [53, 'a..'], [70, '.XX'], [88, '*..'],
    [99, 'BBz'], [116, 'Bo.'], [126, '.oB'], [145, 'XX.'], [161, '.3B'],
    [172, '..a'], [188, '.*.'], [199, 'BzB'], [210, '..*'], [222, 'zBB'],
    [241, 'X.X'], [258, 'B.4'], [275, '.XB'], [293, 'BB.'], [304, 'a..'],
    [320, '..*'], [331, 'BBB'], [348, '.XX'], [365, 'zo.'],
    [382, '*..'], [394, '.o.'],
  ]),

  // Faster offset chicanes leave short, deliberate firing lines between roadblocks.
  stage(16, 'Redline Gorge', 440, 15, 10, 4, [
    [26, 'wX.'], [42, 'B.z'], [55, '..a'], [70, 'X.X'], [87, '.*.'],
    [98, 'BBB'], [114, '.oB'], [123, 'Bo.'], [141, 'X.X'], [157, '.3z'],
    [172, 'B.X'], [182, 'a..'], [197, '..*'], [207, 'BBo'], [216, '.*z'],
    [228, 'BBz'], [247, '.XX'], [263, '4.B'], [280, 'X.z'], [297, '.BB'],
    [307, '..a'], [322, '*..'], [333, 'zBB'], [351, 'XX.'], [367, 'B.o'],
    [377, '.zB'], [394, '.*.'], [406, '..o'],
  ]),
  stage(17, 'Dynamite Bend', 452, 15.3, 11, 4, [
    [26, '.X2'], [41, 'z.B'], [57, 'X.X'], [73, '*..'], [84, 'BoB'],
    [94, '.B*'], [106, 'BBz'], [124, 'XX.'], [139, 'B.w'], [149, 'a..'],
    [164, '.XB'], [179, 'Bo.'], [188, '.oB'], [207, 'X.X'], [222, '.*.'],
    [233, 'BBB'], [250, 'z.X'], [267, 'B.4'], [283, 'X.B'], [293, '..a'],
    [309, 'Boz'], [324, 'X.X'], [340, '..*'], [351, 'BzB'], [369, '.XX'],
    [385, 'z.B'], [406, '..*'], [418, 'o..'],
  ]),
  stage(18, 'Bonebreaker', 464, 15.6, 12, 4, [
    [25, 'Xw.'], [40, '.Bz'], [55, '.XX'], [71, 'B.a'], [86, '..*'],
    [96, 'BzB'], [112, 'X.X'], [128, 'oB.'], [137, '.oB'], [153, 'XX.'],
    [168, '3.B'], [178, '..a'], [193, '*..'], [203, 'BoB'], [213, '.B*'],
    [224, 'BBB'], [240, '.XX'], [255, 'B.z'], [271, '.X4'], [287, 'z.B'],
    [302, 'X.X'], [318, '.*.'], [328, 'BzB'], [344, 'B.X'], [354, 'a..'],
    [369, '.BB'], [385, 'X.X'], [400, '.oB'], [418, '*..'], [430, '.o.'],
  ]),
  stage(19, 'Thunder Mile', 478, 15.9, 13, 4, [
    [25, '2X.'], [39, 'B.B'], [49, '..a'], [64, 'XX.'], [79, '..*'],
    [89, 'BBB'], [105, 'X.X'], [120, 'oB.'], [129, '.oB'], [145, '.XX'],
    [160, 'w.B'], [174, 'XB.'], [189, '.*.'], [199, 'BBo'], [208, '..*'],
    [219, 'BBz'], [236, 'XX.'], [251, 'B.z'], [261, 'a..'], [276, '.X4'],
    [291, '.BB'], [306, 'X.X'], [321, '*..'], [332, 'BBB'], [348, '.XX'],
    [363, 'Bo.'], [372, '.oB'], [388, 'XX.'], [403, 'zXB'], [415, '.a.'],
    [432, '.*.'], [444, '..o'],
  ]),
  stage(20, 'Last Train Out', 500, 16.2, 14, 4, [
    [25, 'X.w'], [39, 'B.z'], [53, 'X.X'], [68, '.*.'], [78, 'BBz'],
    [94, '.XX'], [108, 'B.o'], [117, 'aoB'], [133, 'XX.'], [147, 'z.3'],
    [161, '.BX'], [176, '*..'], [186, 'BoB'], [195, '.B*'], [206, 'BBB'],
    [222, 'X.X'], [237, '.Bo'], [246, 'Bz.'], [256, 'a..'], [270, '.XX'],
    [284, '4.B'], [299, 'zB.'], [314, '..*'], [324, 'BBB'], [340, 'XX.'],
    [354, 'B.o'], [363, '.oB'], [379, 'X.X'], [393, '*..'], [403, 'BBo'],
    [412, '.*B'], [423, 'BBB'], [438, 'X..'], [454, '..*'], [466, '.o.'],
  ]),
];

export function getLevelDefinition(level: number): LevelDefinition {
  return LEVELS[Math.max(1, Math.min(TOTAL_LEVELS, Math.trunc(level) || 1)) - 1];
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateEndlessWave(waveIndex: number, startZ: number) {
  const wave = Math.max(1, Math.trunc(waveIndex));
  const rand = mulberry32(0xdead + wave);
  const entities: LevelEntitySpec[] = [];
  const waveLength = ENDLESS_WAVE_LENGTH;
  const bossHp = Math.min(16, 4 + wave);
  const speed = Math.min(18, 11.6 + wave * 0.6);
  // Rotate each formation as a unit. The paired walls are always 60 units apart.
  function formation(z: number, lanes: string) {
    const cut = Math.floor(rand() * 3);
    row(entities, startZ + z, lanes.slice(cut) + lanes.slice(0, cut));
  }
  formation(24, wave < 3 ? 'aX.' : 'aXX');
  formation(44, `.${Math.min(4, wave + 1)}z`);
  formation(61, '*..');
  formation(72, wave < 3 ? 'zoz' : 'BoB');
  formation(84, wave < 4 ? 'X..' : 'XX.');
  formation(103, rand() < 0.5 ? 'w.B' : 'B.a');
  formation(121, '..*');
  formation(132, wave < 4 ? 'z.B' : 'BBB');
  formation(148, 'aX.');
  formation(174, '.*.');
  formation(186, 'o..');
  entities.push({ z: startZ + waveLength - 18, lane: 1, kind: 'boss', hp: bossHp });
  return { entities, waveLength, bossHp, speed };
}
