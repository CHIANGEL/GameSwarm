import { CHAPTERS } from './types';
import type { EntityKind, LaneIndex, LevelDefinition, LevelEntitySpec, LevelFlowTag, WeaponTier } from './types';

export const TOTAL_LEVELS = 40;
export const ENDLESS_WAVE_LENGTH = 220;

// Each token is depth followed by exactly three lanes, left to right.
// For example, 302X. puts a T2 gate and a wall at z=30. Dots are clear lanes.
// S hops right and s hops left. Keep the landing lane free.
const tiles: Record<string, EntityKind> = {
  S: 'shifter', s: 'shifter', H: 'brute', X: 'barricade', z: 'zombie', B: 'brute', o: 'barrel', '*': 'crystal',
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
    if (kind === 'brute') spec.hp = tile === 'H' ? 3 : 2;
    if (kind === 'shifter') {
      const dest = i + (tile === 'S' ? 1 : -1);
      if (lanes[dest] !== '.') throw new Error(`Blocked hop at ${z}: ${lanes}`);
      spec.shiftTargetLane = dest as LaneIndex;
      spec.shiftTriggerDist = 20;
    }
    if (kind === 'ammo_crate') spec.value = 4;
    if (kind === 'evo_gate') spec.value = Number(tile);
    entities.push(spec);
  }
}

function stage(level: number, name: string, length: number, baseSpeed: number,
               startAmmo: number, bossHp: number, threeStarTier: WeaponTier, road: string): LevelDefinition {
  const chapter = CHAPTERS[Math.floor((level - 1) / 10)];
  const tier = level <= 2 ? 'intro' : level <= 10 ? 'standard' : level <= 30 ? 'tactical' : 'master';
  const flowTag: LevelFlowTag = level <= 2 ? 'intro' : level % 10 === 0 ? 'boss'
    : level % 5 === 4 ? 'hard' : level % 5 === 0 ? 'relief' : 'standard';
  const entities: LevelEntitySpec[] = [];
  for (const token of road.split(/\s+/)) row(entities, Number(token.slice(0, -3)), token.slice(-3));
  entities.push({ kind: 'boss', z: length - (tier === 'intro' ? 12 : 18), lane: 1, hp: bossHp });
  return {
    level, chapter: chapter.id, chapterName: chapter.name, name, length, tier, flowTag, baseSpeed,
    bossHp, bossPhases: flowTag === 'boss' ? (level >= 30 ? 3 : 2) : 1,
    threeStarTier, entities, startWeaponTier: 1, startAmmo, maxAmmo: level <= 10 ? 8 : 10,
  };
}

export const LEVELS: LevelDefinition[] = [
  // Redrock Highway. Keep the tutorial landmarks and short finishing chase.
  stage(1, 'Canyon Warmup', 250, 11.2, 6, 5, 2,
    '42.X. 98..* 104z.. 108.o. 110.z. 156..a 1582.. 214.*.'),
  stage(2, 'Powder Keg', 264, 11.6, 6, 6, 2,
    '32.za 64o.z 72.oz 80zz. 111..2 140a.X 168*.. 179.zz 192zX. 228..* 230.o.'),
  // Dodge right for the shotgun. Save a shot for the gold crystal before lock-on.
  stage(3, 'Split Decision', 280, 12, 3, 9, 2,
    '32zz. 58.X2 84.Xz 112.*. 123zoz 152X.* 178.zz 196zX. 214.B. 232*..'),
  stage(4, 'Tin Helmets', 296, 12.2, 3, 17, 2,
    '34.B. 51..2 78BX. 104..* 116Boz 144.XX 166B.z 177a.. 197B.z 216XX. 249.*.'),
  stage(5, 'Combo Surge', 310, 12.4, 6, 8, 2,
    '32XX. 47..2 73.*. 85BoB 94oz. 110X.a 137..* 146B.z 158zo. 187X.X 209w.z 230.oB 264..* 276.o.'),
  stage(6, 'Sawtooth Ridge', 322, 12.6, 4, 12, 3,
    '30.Xw 56z.B 84oB. 94.oz 121XX. 141.a3 167B.z 174.B. 202*X. 216BBz 243.XX 276*.. 288.o.'),
  stage(7, 'Fuel Depot', 334, 12.8, 5, 9, 3,
    '312z. 55B.a 81.oB 90oz. 98B.o 122X.X 145.*. 155BzB 181aXz 202B.3 218.XX 233zXB 257Bz. 288.*. 300o..'),
  stage(8, 'Copper Narrows', 346, 13, 3, 10, 3,
    '30Xw. 53.Bz 76.XX 98a.B 117..* 128BBz 156XX. 1783.z 196B.B 219.Xo 228.Bz 250*.. 262.BB 277z.a 300..*'),
  stage(9, 'Rattler Run', 360, 13.2, 3, 12, 3,
    '28.X2 48z.B 66a.X 90.*. 102BzB 126X.X 148.wz 170Bo. 180.oB 197XX. 2163.z 236zXB 261*.. 272BBz 290.X. 314*.. 326..o'),
  stage(10, 'Iron Juggernaut', 370, 13.5, 3, 10, 3,
    '30wX. 48B.z 69XX. 91a.* 103zBB 124.XX 144B.o 154.oz 176z3. 196X.B 218..* 228BBo 250X.X 270.zB 287Bo. 304X.. 324.*.'),

  // Copper Mesa. Begin with a single open-road hop before closing a shoulder.
  stage(11, 'Sidewinder', 348, 13.6, 4, 11, 3,
    '38S.. 652.B 85.zX 107..* 118BzB 142..s 164.aX 187B.3 208.Xz 231S.X 252.XX 274z.B 302.*. 314o..'),
  stage(12, 'Blind Corner', 358, 13.8, 4, 11, 3,
    '302X. 51B.B 62..a 80..* 91BoB 112X.s 134XX. 152w.B 172X.z 190.S. 208.oB 228XX. 244B.3 261a.. 280.sX 312*..'),
  stage(13, 'Switchblade', 368, 14, 3, 14, 3,
    '28X.w 46z.B 56..a 75XX. 94.*. 104BBo 115..* 128BBz 150X.X 168B3. 188S.X 205..s 224BoB 243z.X 265.XX 282.S. 299B.z 322.*.'),
  stage(14, 'Ambush Alley', 384, 14.4, 3, 16, 3,
    '27X2. 44BB. 55.a. 72..* 82BzB 103X.X 121.wB 138X.s 156*.. 168BoB 178.B* 190BBB 211XX. 228XS. 247.Bz 2623.X 281XS. 302XX. 318z.B 338..*'),
  stage(15, 'Gold Rush', 358, 13.6, 6, 9, 3,
    '30.X2 54..* 66BoB 75oz. 96..s 116aX. 138.3. 160.*. 171BoB 180z.o 203X.X 227.wz 248*.. 258.oB 268Bo. 286S.. 312.*. 324..o'),
  stage(16, 'Twin Fangs', 390, 14.4, 4, 14, 3,
    '29wX. 49S.. 68..s 85X.X 106.*. 118BBB 136.oB 145Bo. 167X.X 182.3z 202B.X 212a.. 231..* 242BBo 252.*z 264zBB 284.XX 302.sX 323z.B 344.*.'),
  stage(17, 'Dust Devil', 398, 14.6, 4, 15, 3,
    '26.X2 45z.B 64X.X 82*.. 94BoB 104.B* 116BBz 134XX. 151B.w 161a.. 180.sX 197Bo. 206.oB 225X.X 242.*. 253BBB 273z.X 290B.3 310X.s 330.zB 352..*'),
  stage(18, 'Scorpion Pass', 410, 14.8, 3, 16, 3,
    '29Xw. 48.Bz 66.XX 84B.a 103..* 114BzB 132X.X 149oB. 158.oB 176XX. 1923.B 202..a 219*.. 230BoB 240.B* 251BBB 268.XX 286S.X 305.Xz 323X.s 341a.B 364.*.'),
  stage(19, 'Viper Pit', 424, 15, 3, 14, 3,
    '282X. 46..s 64XX. 81..* 92BBB 111X.X 128oB. 137.oB 155.XX 170w.B 184XS. 202.*. 213BBo 222..* 233BBz 251XX. 268B.z 278a.. 295.X3 313.sX 330X.X 347S.X 360.z. 378.*.'),
  stage(20, 'Copper Colossus', 438, 15.2, 3, 21, 3,
    '27X.w 45B.z 62X.X 78.*. 88BBz 105.XX 121B.o 130aoB 148XX. 164z.3 180.sX 197*.. 208BoB 217.B* 228BBB 245X.X 262.Bo 271Bz. 286a.. 302.XX 318S.X 335zB. 353X.s 371.Xa 392..*'),

  // Sunset Badlands. The laser cuts through crown armor and barricades.
  // Until then, spend a single shot on the preceding chain.
  stage(21, 'Crown Guard', 390, 14.6, 4, 13, 4,
    '32.H. 54..2 76H.X 85a.. 102.*. 114HoH 134..s 152XX. 1713.z 190X.H 210.sX 230..* 241HBH 262X.X 280H.4 302S.. 322.Ha 344*.. 356..o'),
  stage(22, 'Prism Break', 400, 14.9, 4, 14, 4,
    '29S.X 48w.B 65.XX 84B.a 104..* 115HzB 133X.X 151oH. 160.oH 178XX. 1953.z 214X.s 233*.. 244HBo 254.B* 265HBH 283.XX 301S.X 3174.X 335z.a 354.*.'),
  stage(23, 'Shadow Crossing', 412, 15.1, 4, 17, 4,
    '28.X2 46z.H 64X.s 80aX. 99.*. 110HHB 128XX. 145B.w 163.sX 180Ho. 189.oH 208X.X 225.*. 236BHH 256S.X 275..4 290.HX 303.a. 321XX. 340H.z 366..*'),
  stage(24, 'Iron Eclipse', 430, 15.5, 3, 19, 4,
    '27X.w 43H.z 59X.X 75.*. 86HBH 103.XX 120S.X 138a.B 155XX. 171z.3 187.HX 201*.. 212HoH 222.B* 233HHH 251X.X 268.S. 284H.a 301.XX 3184.H 336X.s 354XX. 369H.B 384..*'),
  stage(25, 'Solar Flare', 386, 14.5, 4, 11, 4,
    '302X. 51H.a 70.*. 81HoH 90oz. 108..s 126X.X 145.3. 166*.. 178BoH 188.z* 199HHo 218.XX 2354.a 253S.. 273XX. 292.oH 301Ho. 319.w. 340.*. 352o..'),
  stage(26, 'Dead Reckoning', 434, 15.4, 4, 17, 4,
    '30.H2 47S.X 65.XX 83a.B 101..* 112HHB 130X.X 147oH. 156.oH 173XX. 1893.z 205.sX 222a.H 239*.. 250HoH 260.B* 271HHH 289.XX 306S.X 323H.4 340X.s 357.Ha 370X.X 388.*. 400..o'),
  stage(27, 'Mirage Mine', 446, 15.6, 3, 18, 4,
    '28wX. 45S.X 62X.X 80..* 91HBH 108.HX 119.a. 134.XX 1513.B 168X.s 186Ho. 195.oH 212XX. 243.*. 254HHB 273X.X 290.sX 305a.B 3224.H 341.Xz 356.sX 374.XX 387H.B 400*..'),
  stage(28, 'Crossfire', 458, 15.8, 4, 18, 4,
    '29.X2 44B.H 60X.s 76XX. 92..* 103HHH 121X.X 138.S. 154a.H 171.XX 187w.B 203XS. 220.*. 231BHo 240..* 251HHH 267XX. 283H.z 295a.. 310.X4 326HH. 342X.X 358*.. 369HHH 386.XX 399S.X 412..*'),
  stage(29, 'Last Light', 472, 16, 3, 20, 4,
    '26X.w 41H.z 56X.X 71.*. 82HHB 98.XX 114H.o 123aoH 140XX. 155z.3 170.sX 187*.. 198HoH 207.B* 218HHH 234X.X 250.S. 265Hz. 276z.. 292.XX 3084.H 324X.s 339..* 350HHH 367XX. 382H.o 391.oH 407X.X 426.*.'),
  stage(30, 'Sunfall Titan', 486, 16.2, 3, 21, 4,
    '272X. 43..s 59XX. 75..* 86HHH 103X.X 118oH. 127.oH 143.XX 159w.H 174XS. 190.*. 201HBo 210..* 221HHB 238XX. 254H.z 260..a 281.X4 297.sX 313X.X 328*.. 339HHH 356.XX 372Ho. 381.oH 398XX. 413X.s 440..*'),

  // Obsidian Gorge. Staggered ambushes break up the rapid switchbacks.
  stage(31, 'Black Glass', 446, 15.9, 4, 16, 4,
    '28.S. 44X.w 60H.z 77.XX 93*.. 104HHH 121X.X 133.sX 152a.B 168X.s 185XX. 2013.H 217.BX 234..* 245HHo 254.*H 265BHH 282.XX 298S.X 3144.B 331XX. 347H.o 356.oH 372X.X 386.aH 400*.. 412..o'),
  stage(32, 'Cinder Slalom', 458, 16.1, 4, 16, 4,
    '27.X2 43z.H 59X.s 75aX. 91.*. 102HHH 119XX. 135B.w 151.sX 167Ho. 176.oH 193X.X 210.*. 221BHH 237S.X 253.XX 2694.H 285X.s 300.Ha 315XX. 332..* 343HHH 359X.X 375.S. 390H.z 412..*'),
  stage(33, 'Night Shift', 470, 16.3, 3, 17, 4,
    '27wX. 42S.X 58X.X 74..* 85HBH 100.HX 111.a. 126.XX 1423.B 158X.s 175Ho. 184.oH 200XX. 216B.z 232.*. 243HHB 260X.X 275.sX 291a.B 3074.H 323.Xz 338S.X 354.XX 370H.o 379.oH 396XX. 410B.a 424..* 436o..'),
  stage(34, 'Obsidian Teeth', 486, 16.7, 3, 17, 4,
    '26.H2 41.sX 56.XX 71a.B 86.*. 97HHB 113X.X 128oH. 137.oH 153XX. 1683.z 183.sX 198a.H 213*.. 224HoH 234.B* 245HHH 261.XX 276S.X 291H.4 306X.s 321.Ha 336X.X 351.*. 362HHH 378XX. 393H.z 408.XX 423S.X 440*..'),
  stage(35, 'Chain Reaction', 428, 15.6, 4, 13, 4,
    '282X. 44..s 60XX. 76..* 87HoH 96oz. 113X.X 129.wH 146S.X 162a.. 179.*. 190HBo 199..* 210HHB 227XX. 243H.a 259.X4 275.sX 291X.X 307*.. 318HoH 327.oz 343.XX 360w.H 382.*. 394o..'),
  stage(36, 'Fault Line', 488, 16.5, 4, 19, 4,
    '26.Xw 41H.B 57.XX 73S.X 89*.. 100HHH 116X.X 132.S. 148H.a 164XX. 180z.3 196.sX 212.*. 223HBo 232..* 243HHB 260XX. 276H.z 287a.. 302.X4 318.sX 334X.X 350*.. 361HHH 377.XX 393Ho. 402.oH 418XX. 432X.s 442..* 454.o.'),
  stage(37, 'Ghost Train', 498, 16.7, 3, 18, 4,
    '26X.w 41H.z 56X.X 71.*. 82HHB 98.XX 114S.X 129a.H 144XX. 159z.3 174.HX 189*.. 200HoH 209.B* 220HHH 236X.X 251.S. 266Hz. 277a.. 292.XX 3084.H 323X.s 338..* 349HHH 365XX. 380H.o 389.oH 405X.X 420.sX 435.aH 452.*.'),
  stage(38, 'Ash Avalanche', 508, 16.9, 4, 21, 4,
    '26wX. 41S.X 56X.X 71..* 82HHH 98XX. 113B.a 128X.s 143Ho. 152.oH 168.XX 1833.z 198XS. 213.*. 224HHo 233..* 244HHH 260X.X 275.sX 290a.H 3054.X 320.S. 335XX. 350..* 361HHH 377.XX 392S.X 407H.a 422X.X 437H.B 449.X. 462..* 474o..'),
  stage(39, 'Widowmaker', 520, 17.2, 3, 20, 4,
    '26.X2 40z.H 54X.s 68XX. 82..* 93HHH 109X.X 123.S. 137a.H 151.XX 165w.B 179XS. 193.*. 204HHo 213..* 224HHH 240XX. 254H.z 265a.. 279.X4 293HH. 307X.X 321*.. 332HHH 348.XX 362S.X 376H.o 385.oH 401XX. 415X.s 429a.H 443.XX 457S.X 474*..'),
  stage(40, 'End of the Line', 540, 17.4, 3, 22, 4,
    '26w.X 40S.X 54X.X 68.*. 79HHH 95.XX 109H.o 118aoH 134XX. 148z.3 162.sX 176*.. 187HoH 196.B* 207HHH 223X.X 237.S. 251Hz. 262a.. 276.XX 2904.H 304X.s 318..* 329HHH 345XX. 359H.o 368.oH 384X.X 398*.. 409HHo 418.*H 429HHH 445.XX 459S.X 473..a 494..*'),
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
  if (wave >= 2) row(entities, startZ + 52, rand() < 0.5 ? 'S..' : '..s');
  formation(61, '*..');
  formation(72, wave < 3 ? 'zoz' : 'BoB');
  formation(84, wave < 4 ? 'X..' : 'XX.');
  formation(103, rand() < 0.5 ? 'w.B' : 'B.a');
  formation(121, '..*');
  formation(132, wave < 4 ? 'z.B' : 'HBH');
  formation(148, 'aX.');
  if (wave >= 4) row(entities, startZ + 161, rand() < 0.5 ? 'S..' : '..s');
  formation(174, '.*.');
  formation(186, 'o..');
  entities.push({ z: startZ + waveLength - 18, lane: 1, kind: 'boss', hp: bossHp });
  return { entities, waveLength, bossHp, speed };
}
