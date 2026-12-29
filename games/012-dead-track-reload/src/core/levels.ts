import { CHAPTERS } from './types';
import type { EntityKind, LaneIndex, LevelDefinition, LevelEntitySpec, LevelFlowTag, WeaponTier } from './types';

export const TOTAL_LEVELS = 40;
export const ENDLESS_WAVE_LENGTH = 220;

// Depth + three lanes, left to right. Lower/upper case changes the size of
// a pack, the charge needed to turn a red gate, or the size of a crate.
const tiles: Record<string, EntityKind> = {
  S: 'shifter', s: 'shifter', B: 'brute', H: 'brute', X: 'barricade',
  z: 'zombie', Z: 'zombie', o: 'barrel', '*': 'crystal', a: 'supply_crate', A: 'supply_crate',
  2: 'evo_gate', 3: 'evo_gate', 4: 'evo_gate', '+': 'evo_gate', r: 'penalty_gate', R: 'penalty_gate',
};
const stagger = [-0.62, 0.46, -0.16, 0.68, -0.49, 0.08];

function row(entities: LevelEntitySpec[], z: number, lanes: string, level: number) {
  if (lanes.length !== 3 || !Number.isFinite(z)) throw new Error(`Bad row at ${z}: ${lanes}`);
  for (let i = 0; i < 3; i++) {
    const tile = lanes[i];
    if (tile === '.') continue;
    const kind = tiles[tile];
    if (!kind) throw new Error(`Unknown tile: ${tile}`);
    const spec: LevelEntitySpec = { kind, z, lane: i as LaneIndex };
    switch (kind) {
      case 'zombie': {
        const count = (tile === 'Z' ? 5 : 3) + ((z + i + level) % 2);
        for (let j = 0; j < count; j++) {
          entities.push({ ...spec, z: z + j * (1.6 + 0.2 * (i % 3)),
            hp: 2 + Math.floor((level - 1) / 12), subX: stagger[(z + i + j) % stagger.length] });
        }
        continue;
      }
      case 'brute': spec.hp = tile === 'H' ? 28 + Math.floor(level / 2) : 14 + Math.floor(level / 3); break;
      case 'shifter': {
        const dest = i + (tile === 'S' ? 1 : -1);
        if (lanes[dest] !== '.') throw new Error(`Blocked hop at ${z}: ${lanes}`);
        spec.shiftTargetLane = dest as LaneIndex;
        spec.shiftTriggerDist = 20;
        spec.hp = 6 + Math.floor((level - 10) * 0.4);
        break;
      }
      case 'supply_crate': spec.hp = 5 + level % 4; spec.value = tile === 'A' ? 2 : 1; break;
      case 'crystal': spec.hp = 5 + Math.floor(level / 10); break;
      case 'barrel': spec.hp = level === 1 ? 3 : 3 + level % 3; break;
      case 'evo_gate':
        if (tile !== '+') spec.gateTier = Number(tile) as WeaponTier;
        spec.value = 1;
        spec.maxGateValue = tile === '+' ? 5 : 4;
        spec.gateHitsPerTick = level <= 10 ? 4 : 5;
        break;
      case 'penalty_gate':
        spec.value = tile === 'R' ? -3 : -2;
        spec.maxGateValue = 3;
        spec.gateHitsPerTick = tile === 'R' ? 6 : 4;
        break;
    }
    entities.push(spec);
  }
}

function stage(level: number, name: string, length: number, baseSpeed: number,
               bossHp: number, threeStarTier: WeaponTier, road: string): LevelDefinition {
  const chapter = CHAPTERS[Math.floor((level - 1) / 10)];
  const tier = level <= 2 ? 'intro' : level <= 10 ? 'standard' : level <= 30 ? 'tactical' : 'master';
  const flowTag: LevelFlowTag = level <= 2 ? 'intro' : level % 10 === 0 ? 'boss'
    : level % 5 === 4 ? 'hard' : level % 5 === 0 ? 'relief' : 'standard';
  const entities: LevelEntitySpec[] = [];
  for (const token of road.split(/\s+/)) row(entities, Number(token.slice(0, -3)), token.slice(-3), level);
  entities.sort((a, b) => a.z - b.z);
  entities.push({ kind: 'boss', z: length - 4, lane: 1, hp: bossHp });
  return {
    level, chapter: chapter.id, chapterName: chapter.name, name, length, tier, flowTag, baseSpeed,
    bossHp, bossPhases: flowTag === 'boss' ? (level >= 30 ? 3 : 2) : 1,
    threeStarTier, entities, startWeaponTier: 1, startFirepower: flowTag === 'relief' ? 3 : 1,
  };
}

export const LEVELS: LevelDefinition[] = [
  // Redrock. The left pack feeds the first barrel combo. Two ranks behind
  // the gate absorb shotgun fire during the swipe across to the prism.
  // From Split Decision on, the shortest escape can cost an evolution.
  stage(1, 'Canyon Warmup', 212, 12, 65, 2,
    '18.z. 32z.. 39o.. 40.X. 44..z 45.z. 572.. 66Z.. 78Z.. 82..* 90ZZZ 102zz. 126.zz 150.zz 186.ZZ'),
  stage(2, 'Powder Keg', 232, 12.4, 79, 2,
    '18.z. 44.r. 68z.z 86o.. 92.ZZ 118.2. 144Za* 157ZZz 174.zz 206.ZZ'),
  stage(3, 'Split Decision', 270, 12.8, 91, 2,
    '22.Z. 45aX2 70z.r 96.*z 106zZz 134.X. 153roZ 160Z.. 186Xa* 206.zZ'),
  stage(4, 'Tin Helmets', 298, 13.2, 108, 2,
    '22z.z 40r.2 63Z.X 88.X* 98ZZz 125aXr 148z.Z 167X.X 194o.r 200.ZZ 226.X. 242*.z'),
  stage(5, 'Combo Surge', 282, 12.8, 91, 2,
    '20.Z. 382.2 60*.. 70zZZ 94.o. 102Z.Z 126.X2 149..* 158ZZZ 180Ar. 203.o. 210Z.z 222.A.'),
  stage(6, 'Sawtooth Ridge', 322, 13.4, 151, 3,
    '24.Za 482X. 74r.Z 96ZoZ 118X.* 128zZZ 150.3a 173X.r 194Z.X 216.oZ 224Z.. 248rX. 264*..'),
  stage(7, 'Fuel Depot', 338, 13.6, 145, 3,
    '18z.z 38.2r 62ZZ. 85o.X 94zoZ 119.Xa 144*.. 153ZZZ 177r+3 198.X. 219Zor 228o.Z 251XX. 277.a*'),
  stage(8, 'Copper Narrows', 346, 13.8, 168, 3,
    '22.Z. 42a.2 65XX. 86r.Z 110.*X 120ZzZ 145.XX 1633+r 189aZ. 210.Xo 218ZZ. 242X.r 265.Z. 290.*.'),
  stage(9, 'Rattler Run', 360, 14, 175, 3,
    '19z.Z 392Xa 61.rX 84.Zo 92Z.Z 118X.X 137.*. 149ZZZ 169R.3 185..X 211.o. 218ZZZ 240.XX 262r.z 281.Xa 305..*'),
  stage(10, 'Iron Juggernaut', 372, 14, 316, 3,
    '20.Z. 43rX2 67z.Z 88.*X 100zZZ 124.XX 147Zo. 155.oz 179a3r 202X.Z 225..* 235ZZZ 257X.X 281.ro 289ZZ. 314.*.'),

  // Copper Mesa. S hops right, s hops left. A Stalker can abandon the
  // apparent danger lane just as a nearby gate comes into reach.
  stage(11, 'Sidewinder', 348, 13.8, 158, 3,
    '40S.. 642.r 85.ZX 105..* 116ZZZ 142..s 164.aX 185R.3 202.Xz 228S.X 252.XX 272Z.r 292*..'),
  stage(12, 'Blind Corner', 360, 14, 170, 3,
    '20.Z. 402Xr 62Z.a 83..* 95ZoZ 117X.s 141X.X 159r.Z 177X+3 195.S. 215.oZ 223ZZ. 246.XX 267a.r 284.sX 305*..'),
  stage(13, 'Switchblade', 368, 14.2, 175, 3,
    '26X.2 46z.r 73XX. 94.*. 104ZZo 126.ZZ 150X.X 170a3R 188S.X 206.X. 227ZoZ 248z.X 273.XX 289.S. 312..* 342..X'),
  stage(14, 'Ambush Alley', 384, 14.5, 190, 3,
    '26X2r 49ZZ. 70..* 80ZzZ 103X.X 123.rZ 143X.s 161*.. 172ZoZ 195a.3 211XX. 229XS. 248.Zr 266R.X 282XS. 308.XX 328*..'),
  stage(15, 'Gold Rush', 350, 13.6, 139, 3,
    '21.Z. 40aX2 64..* 73ZoZ 82o.. 108..s 132AX. 156.3. 177.*. 187ZoZ 196..o 219X.X 242.Ar 268o.. 276.ZZ 295.*.'),
  stage(16, 'Twin Fangs', 390, 14.4, 172, 3,
    '28rX2 49S.. 68..s 87X.X 106.*. 118ZZZ 140.oZ 148Zo. 171X.X 189.3R 207Z.X 225a.. 244..* 254ZZo 278.XX 300.sX 318Z.r 336.*. 363.X.'),
  stage(17, 'Dust Devil', 398, 14.6, 174, 3,
    '27.X2 46z.r 68X.X 88*.. 99ZoZ 117.ZZ 139XX. 158R+3 174a.. 193.sX 215Zo. 224.oZ 245X.X 263.*. 273ZZZ 294r.X 312.Xa 332X.s 344..* 369..X'),
  stage(18, 'Scorpion Pass', 410, 14.8, 188, 3,
    '30X2r 49.Zz 69.XX 86a.Z 105..* 115ZzZ 136X.X 153oZ. 162.oZ 183XX. 2023.R 222*.. 232ZoZ 249.rZ 270.XX 288S.X 306.Xz 327X.s 340a.Z 356.*. 380.X.'),
  stage(19, 'Viper Pit', 424, 15, 185, 3,
    '282X. 46..s 66XX. 84..* 94ZZZ 115X.X 133oZ. 145.oZ 161.XX 181R.3 196XS. 215.*. 226ZZo 244R.Z 265XX. 281Z.a 300.Xr 318.sX 339X.X 355S.X 371.*.'),
  stage(20, 'Copper Colossus', 438, 15.2, 310, 3,
    '27Xr2 45Z.z 65X.X 83.*. 94ZZz 114.XX 132Z.o 140aoZ 160XX. 177R.3 193.sX 211*.. 221ZoZ 240.Zr 260X.X 278.Zo 286Z.. 307.XX 324S.X 341rZ. 359X.s 386..* 410..X'),

  // Sunset Badlands. Early armor guards the easy line. A drum or prism
  // can clear a whole formation before the player commits to a crossing.
  stage(21, 'Crown Guard', 396, 14.8, 234, 4,
    '38.H. 60r.2 79Z.X 101.*. 112HoH 135..s 154XX. 1743.Z 193X.H 211.sX 231..* 241HBH 264X.X 285R.4 304S.. 324.Ha 340*..'),
  stage(22, 'Prism Break', 404, 15, 256, 4,
    '29S.X 492.B 68.XX 86Z.r 106..* 117HzB 137X.X 156oH. 165.oH 185XX. 2043.r 223X.s 243*.. 254HZo 273.RH 294.XX 311S.X 3294.+ 350.*. 376XX.'),
  stage(23, 'Shadow Crossing', 412, 15.2, 262, 4,
    '28rX2 46Z.H 65X.s 83aX. 104.*. 115HHZ 136XX. 153B.3 171.sX 191Ho. 200.oH 221X.X 239.*. 250ZHH 270S.X 289R.4 302.HX 329XX. 343H.z 358..* 384..X'),
  stage(24, 'Iron Eclipse', 430, 15.6, 270, 4,
    '27X2r 43H.Z 62X.X 80.*. 91HBH 111.XX 128S.X 146a.B 164XX. 181Z.3 197.HX 215*.. 227HoH 243R.Z 263X.X 280.S. 296H.a 314.XX 331R.4 348X.s 366XX. 378..*'),
  stage(25, 'Solar Flare', 386, 14.6, 248, 4,
    '302Xa 51H.A 72.*. 82HoH 92oz. 110..s 130X.X 149.3. 168*.r 178ZoH 188.z* 199HHo 221.XX 2394.a 258S.. 278XX. 295.oH 303Ho. 331.*.'),
  stage(26, 'Dead Reckoning', 434, 15.4, 272, 4,
    '30.H2 47S.X 66.XX 84r.Z 103..* 114HHB 134X.X 152oH. 161.oH 180XX. 1973.Z 213.sX 230a.H 249*.. 260HoH 277R.Z 297.XX 314S.X 332B.4 348X.s 365.Ha 381.*. 404.XX'),
  stage(27, 'Mirage Mine', 446, 15.6, 276, 4,
    '282Xr 46S.X 65X.X 83..* 94HBH 112.HX 129.a. 147.XX 1653.B 181X.s 199Ho. 208.oH 227XX. 246.*. 257HHZ 277X.X 294.sX 312a.Z 3304+R 347.Xz 364.sX 382.XX 393*..'),
  stage(28, 'Crossfire', 458, 15.8, 282, 4,
    '29.X2 45Z.r 62X.s 79XX. 96..* 107HHH 126X.X 143.S. 159a.H 177.XX 1943.B 210XS. 228.*. 239ZHo 256.RH 274XX. 291H.Z 308a.. 324.X4 340HH. 357X.X 374o.. 383ZHH 405..* 431X.X'),
  stage(29, 'Last Light', 472, 16, 292, 4,
    '26Xr2 42H.Z 59X.X 76.*. 87HHB 105.XX 122H.o 131aoH 149XX. 166z.3 182.sX 199*.. 210HoH 227.RZ 245X.X 261.S. 277HZ. 294.XX 3124+H 328X.s 344..* 355HHH 373XX. 389H.o 398.oH 419.*. 445.XX'),
  stage(30, 'Sunfall Titan', 486, 16.2, 418, 4,
    '272Xr 44..s 61XX. 78..* 89HHH 107X.X 124oH. 133.oH 151.XX 1683.H 184XS. 201.*. 212HZo 229R.B 247XX. 264H.Z 280..a 296+X4 312.sX 330X.X 347*.. 358HHH 376.XX 392Ho. 401.oZ 419XX. 433..*'),

  // Obsidian. Read the next fork while the current gate is charging.
  stage(31, 'Black Glass', 446, 16, 264, 4,
    '28.S. 452Xr 61H.Z 79.XX 96*.. 107HHH 125X.X 141.sX 158a.Z 174X.s 191XX. 2083.H 224.ZX 241..* 252HHo 269.RH 287.XX 303S.X 3204+B 336XX. 352H.o 361.oZ 378X.X 393*..'),
  stage(32, 'Cinder Slalom', 458, 16.2, 271, 4,
    '27rX2 43Z.H 59X.s 75aX. 92.*. 103HHH 121XX. 137B.3 153.sX 169Ho. 178.oH 195X.X 212.*. 223ZHH 241S.X 257.XX 2744+R 290X.s 306.Ha 322XX. 339..* 350HHH 368X.X 384.S. 405..*'),
  stage(33, 'Night Shift', 470, 16.4, 278, 4,
    '272X. 43S.X 60X.X 77..* 88HBH 105.HX 121.r. 138.XX 1553.Z 171X.s 187Ho. 196.oH 213XX. 229B.Z 245.*. 256HHB 274X.X 290.sX 306a.Z 322R.4 338.Xz 354S.X 370.XX 386H.o 395.oH 417..*'),
  stage(34, 'Obsidian Teeth', 486, 16.8, 297, 4,
    '26.H2 42.sX 58.XX 74r.Z 90.*. 101HHB 119X.X 135oH. 144.oH 161XX. 1773.Z 193.sX 209a.H 225*.. 236HoH 253R.Z 271.XX 287S.X 303H+4 319X.s 335.Ha 351X.X 367.*. 378HHH 396XX. 412H.Z 428.XX 434*..'),
  stage(35, 'Chain Reaction', 428, 15.8, 255, 4,
    '282Xa 45..s 63XX. 80..* 91HoH 100oz. 118X.X 135.3H 152S.. 169A.Z 186r*. 197HBo 206..* 217HHZ 235XX. 252H.a 269+X4 286.sX 303X.X 320*.. 331HoH 340.oZ 359.XX 375.*.'),
  stage(36, 'Fault Line', 488, 16.6, 279, 4,
    '26rX2 42H.Z 58.XX 74S.X 90*.. 101HHH 119X.X 135.S. 151H.a 167XX. 183Z.3 199.sX 215.*. 226HBo 243R.Z 261XX. 277H.Z 293a.. 309+X4 325.sX 341X.X 357*.. 368HHH 386.XX 402Ho. 411.oH 428XX. 436..*'),
  stage(37, 'Ghost Train', 498, 16.8, 284, 4,
    '26Xr2 42H.Z 58X.X 74.*. 85HHB 103.XX 119S.X 135a.H 151XX. 167Z.3 183.HX 199*.. 210HoH 227.RZ 245X.X 261.S. 277HZ. 293a.. 309.XX 3254+H 341X.s 357..* 368HHH 386XX. 402H.o 411.oH 428X.X 445.*.'),
  stage(38, 'Ash Avalanche', 508, 17, 290, 4,
    '262Xr 42S.X 58X.X 74..* 85HHH 103XX. 119B.a 135X.s 151Ho. 160.oH 177.XX 1933.Z 209XS. 225.*. 236HHo 253R.Z 271X.X 287.sX 303a.H 3194+X 335.S. 351XX. 367..* 378HHH 396.XX 412S.X 428H.a 444X.X 456..*'),
  stage(39, 'Widowmaker', 520, 17.2, 304, 4,
    '26rX2 42Z.H 58X.s 74XX. 90..* 101HHH 119X.X 135.S. 151a.H 167.XX 1833.B 199XS. 215.*. 226HHo 243..R 259XX. 275H.Z 291a.. 307.X4 323HH. 339X.X 355*.. 366HHH 384.XX 400S.X 416H.o 425.oH 442XX. 458X.s 468*..'),
  stage(40, 'End of the Line', 540, 17.4, 452, 4,
    '262.X 42S.X 58X.X 74.*. 85HHH 103.XX 119H.o 128aoH 145XX. 161Z.3 177.sX 193*.. 204HoH 221.RZ 239X.X 255.S. 271HZ. 287a.. 303.XX 3194.H 335X.s 351..* 362HHH 380XX. 396H.o 405.oH 422X.X 438*.. 449HHo 467.XX 483S.X 488..*'),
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
  const bossHp = Math.min(260, 48 + 24 * wave);
  const speed = Math.min(18, 11.6 + wave * 0.6);
  const level = Math.min(TOTAL_LEVELS, wave * 6);
  function formation(z: number, lanes: string) {
    const cut = Math.floor(rand() * 3);
    row(entities, startZ + z, lanes.slice(cut) + lanes.slice(0, cut), level);
  }
  formation(18, 'z.z');
  formation(40, `rX${Math.min(4, wave + 1)}`);
  if (wave >= 2) row(entities, startZ + 57, rand() < 0.5 ? 'S..' : '..s', level);
  formation(74, '*..');
  formation(84, wave < 4 ? 'ZoZ' : 'HoH');
  formation(102, wave < 3 ? 'X.a' : 'XXa');
  formation(119, rand() < 0.5 ? 'R+Z' : 'Z+R');
  formation(136, wave < 4 ? 'zoZ' : 'HoZ');
  formation(154, 'aX.');
  formation(166, '.*.');
  entities.sort((a, b) => a.z - b.z);
  entities.push({ z: startZ + waveLength - 4, lane: 1, kind: 'boss', hp: bossHp });
  return { entities, waveLength, bossHp, speed };
}
