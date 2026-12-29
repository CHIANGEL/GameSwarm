import { CHAPTER_NAMES } from './constants';
import type {
  BarrelReward, LevelBarrelDef, LevelBossDef, LevelDef, LevelGateDef, LevelWallDef,
} from './types';

type Sign = number | '×2' | '÷2';

function pair(z: number, left: Sign, right: Sign, splitX = 0, cost = 2.2): LevelGateDef {
  const panel = (side: 'left' | 'right', value: Sign): LevelGateDef['panels'][number] => ({
    side, op: value === '×2' ? 'mul' : value === '÷2' ? 'div' : 'add',
    value: typeof value === 'number' ? value : 2,
    shotsPerIncrement: value === '×2' ? 12 : cost,
  });
  return { z, kind: 'pair', splitX, panels: [panel('left', left), panel('right', right)] };
}

function split(z: number, left: Sign, right: Sign, splitX: number, cost = 3): LevelGateDef {
  return { ...pair(z, left, right, splitX, cost), dynamicSplit: true, splitPushPerDmg: 0.18 / cost };
}

function moving(row: LevelGateDef, moveAmp: number, moveSpeed: number): LevelGateDef {
  return { ...row, moveAmp, moveSpeed };
}

function swing(z: number, left: Sign, right: Sign, x: number, cost: number, speed: number) {
  return moving(split(z, left, right, x, cost), 1.3, speed);
}

function barrel(z: number, x: number, hp: number, reward: BarrelReward): LevelBarrelDef {
  return { z, x, hp, reward };
}

// First Fizz inserts these only after a miss. Keep the retry out of the center lane.
export const RESCUE_GATE: LevelGateDef = {
  z: 31, kind: 'single', panels: [
    { side: 'single', op: 'add', value: -2, shotsPerIncrement: 1.5, minX: -3.3, maxX: -0.4 },
  ],
};

export function rescueBarrel(playerX: number): LevelBarrelDef {
  return { ...barrel(50, playerX >= 0 ? -1.8 : 1.8, 7, 'weapon_tier_2'), rollSpeed: 2.5 };
}

function wall(z: number, pattern: LevelWallDef['pattern'], cols: number, rows: number,
              depth: number, voxelHp: number, centerX = 0): LevelWallDef {
  return { z, pattern, cols, rows, depth, voxelHp, centerX };
}

function boss(name: string, z: number, voxelHp: number, advanceSpeed: number) {
  return { name, z, voxelHp, advanceSpeed };
}

// Red has the higher ceiling (+16). The safe exit costs more per tick.
function invest(z: number, red: number, blue: number, side: 'left' | 'right', cost: number) {
  const left = side === 'left';
  const row = pair(z, left ? red : blue, left ? blue : red, left ? -0.65 : 0.65, cost);
  row.panels[left ? 1 : 0].shotsPerIncrement = cost * 6;
  return row;
}

// Offset the heavy plates towards the defended side to expose the opposite third.
function armor(z: number, flank: 'left' | 'right', hp: number, depth = 3) {
  return wall(z, 'armored', 15, depth === 4 ? 5 : 6, depth, hp, flank === 'left' ? 0.16 : -0.16);
}

function stage(level: number, name: string, subtitle: string, runSpeed: number, startPower: number,
               gates: LevelGateDef[], barrels: LevelBarrelDef[], walls: LevelWallDef[],
               end: Omit<LevelBossDef, 'preset'>, endless = false): LevelDef {
  const chapter = (endless ? (level - 1) % 4 + 1 : Math.ceil(level / 10)) as LevelDef['chapter'];
  const tag = endless ? 'normal' : level % 10 === 0 ? 'boss' : level % 5 === 4 ? 'hard' :
    level % 5 === 0 ? 'relief' : 'normal';
  const preset = level <= 4 ? 'mini_bot' : level <= 10 ? 'soda_bot' :
    level <= 20 ? 'mega_bot' : level <= 30 ? 'titan_bot' : 'emperor_bot';
  return {
    level, name, subtitle, chapter, chapterName: CHAPTER_NAMES[chapter], tag,
    startPower, startWeapon: 1, runSpeed, trackLength: end.z, gates, barrels, walls, boss: { ...end, preset },
  };
}

export const CAMPAIGN_LEVELS: LevelDef[] = [
  // Citrus Skyway • Win the gun, then spend its extra shots on red.
  stage(1, 'First Fizz', 'Flip red, blast gold, sweep the bot!', 10.5, 10,
    [{ z: 20, kind: 'pair', splitX: 0.4, panels: [
      { side: 'left', op: 'add', value: -3, shotsPerIncrement: 1.5, maxValue: 10 },
      { side: 'right', op: 'add', value: 2, shotsPerIncrement: 8, maxValue: 5 },
    ] }],
    [barrel(38, 1.6, 9, 'weapon_tier_2')],
    [wall(55, 'rainbow', 11, 4, 2, 0.5)],
    boss('Pop Jr.', 78, 2.2, 1.55)),

  stage(2, 'Cherry Fork', 'Take blue, then swing left for gold.', 7.9, 8,
    [pair(22, -6, 4, 0.45, 3), pair(62, 5, -7, 0.65, 14)],
    [barrel(42, -2.2, 10, 'weapon_tier_2')],
    [wall(82, 'striped', 13, 4, 2, 0.6)],
    boss('Cherry Chomper', 106, 2.15, 1.8)),

  stage(3, 'Gold Rush', 'Grab Triple Shot, then flip the left gate!', 8.1, 6,
    [{ z: 46, kind: 'single', panels: [
      { side: 'single', op: 'add', value: -6, shotsPerIncrement: 5.25, minX: -3.45, maxX: -0.55 },
    ] }],
    [barrel(22, 2.1, 17, 'weapon_tier_2')],
    [armor(70, 'right', 0.75, 2)],
    boss('Pith Pilot', 96, 1.3, 1.75)),

  stage(4, 'Lemon Lock', 'Finish gold early to charge red.', 8.4, 7,
    [invest(35, -7, 2, 'right', 2.1), pair(74, -11, 4, 1.2, 6)],
    [barrel(21, -2.35, 29, 'weapon_tier_2'), barrel(56, 2.5, 23, 'drones_3')],
    [armor(95, 'left', 1.55)],
    boss('Zest Spinner', 118, 3.7, 2.65)),

  stage(5, 'Rainbow Rush', 'Shoot blue to widen your lane!', 8.4, 9,
    [split(24, 6, -5, -1.1, 2), pair(63, -6, 6, 0.45, 4)],
    [barrel(45, -1.8, 9, 'weapon_tier_2'), barrel(82, 1.9, 15, 'drones_3')],
    [wall(103, 'rainbow', 16, 6, 3, 0.55)],
    boss('Soda Sentinel', 129, 0.95, 1.6)),

  stage(6, 'Sunset Squeeze', 'Push right, then grab the Minigun.', 8.9, 7,
    [split(22, -8, 3, 1.25, 2.3), split(56, 5, -10, -1, 5)],
    [barrel(42, 2.3, 45, 'weapon_tier_3')],
    [wall(79, 'checker', 15, 6, 3, 1.05)],
    boss('Mandarin Max', 105, 2.55, 2.35)),

  stage(7, 'Double Seal', 'Drill through two layers of defenses.', 9, 8,
    [split(40, -9, 4, 0.65), split(81, -12, 6, 1.1, 6)],
    [barrel(20, -2.2, 11, 'weapon_tier_2'), barrel(75, 2.45, 25, 'weapon_upgrade')],
    [armor(60, 'left', 0.75, 2), wall(102, 'striped', 16, 6, 3, 1.3)],
    boss('Seal Breaker', 126, 2.8, 2.5)),

  stage(8, 'Tangerine Tangle', 'Switch lanes for the golden cans.', 9.4, 7,
    [split(22, 3, -8, -1.35, 2.1), split(50, -11, 4, 0.9, 4)],
    [barrel(42, -2.35, 55, 'weapon_tier_3'), barrel(71, 2.4, 30, 'power_10')],
    [armor(93, 'left', 1.75)],
    boss('Orange Crush', 117, 4.55, 2.72)),

  stage(9, 'Can Relay', 'Stack both upgrades before the armor.', 9.5, 7,
    [split(39, 4, -9, -0.9, 3), split(93, -10, 5, 1.3, 6)],
    [barrel(20, 2.35, 21, 'weapon_upgrade'), barrel(57, -2.4, 20, 'weapon_upgrade'),
      barrel(86, 2.5, 32, 'drones_3')],
    [armor(75, 'right', 1.05), armor(114, 'left', 2.15)],
    boss('Tin Twister', 139, 4, 2.8)),

  stage(10, 'Citrus Citadel', 'Keep a firing lane through the furnace.', 9.8, 8,
    [split(20, -8, 4, 1.35, 2), invest(58, -10, 3, 'right', 4), pair(99, -14, 5, 0.45, 8)],
    [barrel(40, -2.2, 48, 'weapon_tier_3'), barrel(92, 2.35, 38, 'power_10')],
    [armor(77, 'right', 1.65), armor(119, 'left', 2.3, 4)],
    boss('Citrus Crusher', 144, 5.95, 2.9)),

  // Sunset Foundry • Build a base before multiplying. Both the motion
  // and the pressure from incoming shots now affect the crossing point.
  stage(11, 'Double Dose', 'Charge the multiplier to triple power.', 9.5, 7,
    [pair(21, 3, -7, -0.4), pair(62, '÷2', '×2', 0.75, 6)],
    [barrel(41, -2.3, 18, 'weapon_tier_3')],
    [armor(85, 'left', 2.1)],
    boss('Mega Mix', 111, 4.5, 2.1)),

  stage(12, 'Swing Shift', 'Follow the moving divider.', 9.7, 8,
    [moving(pair(23, -8, 4), 1.4, 1.9), swing(67, '×2', '÷2', -0.55, 5, 2.1)],
    [barrel(44, 2.45, 16, 'weapon_tier_2'), barrel(86, -2.55, 30, 'drones_3')],
    [wall(106, 'striped', 16, 6, 3, 1.4)],
    boss('Swing King', 131, 2.7, 1.9)),

  stage(13, 'Early Bird', 'Take the big plus before multiplying.', 9.8, 5,
    [split(23, '×2', 8, 1, 2), swing(66, '÷2', '×2', 0.4, 6, 2.25)],
    [barrel(46, -2.45, 18, 'weapon_tier_3')],
    [armor(88, 'left', 2.4, 4)],
    boss('Brass Beak', 114, 4.1, 2.35)),

  stage(14, 'Half and Half', 'Shoot division signs to turn them blue.', 10.2, 7,
    [pair(22, '÷2', -10, 0.55, 2.5), swing(62, 5, -12, -0.7, 5, 2.45),
      moving(pair(102, '×2', '÷2', -0.9, 7), 1.2, 2.7)],
    [barrel(42, 2.3, 49, 'weapon_tier_3'), barrel(95, -2.45, 46, 'power_10')],
    [wall(81, 'striped', 13, 6, 3, 1.1, 0.9), armor(123, 'right', 3.4, 4)],
    boss('Split Sprite', 148, 7.55, 2.85)),

  stage(15, 'Furnace Party', 'Recruit drones, then triple the squad.', 9.6, 9,
    [swing(43, -8, 6, 0.7, 3, 2), pair(85, '÷2', '×2', 1.1, 6)],
    [barrel(22, -1.9, 9, 'drones_3'), barrel(64, 2.15, 18, 'weapon_tier_3')],
    [wall(106, 'rainbow', 16, 6, 3, 1.2)],
    boss('Molten Marvin', 133, 3.2, 1.9)),

  stage(16, 'Hammer Time', 'Break the first shield before doubling.', 10.1, 8,
    [split(22, 5, -9, -1.2, 2), moving(pair(63, '÷2', 4, 0, 5), 1.35, 2.3),
      swing(108, '×2', '÷2', -0.45, 8, 2.6)],
    [barrel(44, -2.35, 17, 'weapon_tier_3'), barrel(99, 2.45, 39, 'drones_3')],
    [wall(84, 'checker', 16, 6, 3, 1.25), armor(131, 'right', 3.8)],
    boss('Forge Hammer', 157, 6.5, 2.35)),

  stage(17, 'Twin Rivets', 'Take the Minigun across the divider.', 10.3, 8,
    [invest(43, -7, 3, 'right', 2.7), swing(87, '×2', '÷2', -0.75, 8, 2.55)],
    [barrel(22, -2.3, 25, 'weapon_tier_3'), barrel(22, 2.3, 19, 'drones_3')],
    [armor(66, 'left', 1.15), armor(109, 'right', 2.45)],
    boss('Rivet Rex', 135, 4.15, 2.2)),

  stage(18, 'Skyline Shuffle', 'Bank power before the last squeeze.', 10.6, 9,
    [swing(44, 4, -9, -0.5, 4, 2.4), split(88, '÷2', '×2', 1.25, 6.5),
      moving(pair(132, -14, 5, 0.2, 9), 1.4, 2.65)],
    [barrel(22, 2.3, 14, 'weapon_tier_2'), barrel(66, -2.35, 31, 'power_10'),
      barrel(124, 2.45, 54, 'weapon_upgrade')],
    [wall(109, 'striped', 15, 5, 4, 2.1), armor(155, 'left', 3.7, 4)],
    boss('Highrise Hero', 181, 7.1, 2.4)),

  stage(19, 'Overpressure', 'Flip red before the pressure spikes.', 10.8, 8,
    [pair(22, 4, '÷2', -0.9, 2), moving(invest(65, -11, 3, 'right', 6), 1.1, 2.65),
      swing(114, '×2', '÷2', -0.75, 7, 2.8)],
    [barrel(43, -2.4, 52, 'weapon_tier_3'), barrel(106, 2.55, 68, 'power_10'),
      barrel(136, -2.45, 76, 'drones_3')],
    [armor(86, 'left', 2.8), armor(159, 'right', 5.1, 4)],
    boss('Pressure Prince', 186, 11.5, 2.65)),

  stage(20, 'Iron Works', 'Break both gates before the furnace.', 10.9, 8,
    [swing(23, -9, 4, 0.7, 2.5, 2.4), split(69, '÷2', -12, -1.2, 7),
      swing(139, '÷2', '×2', 0.5, 10, 2.8)],
    [barrel(46, -2.45, 59, 'weapon_tier_3'), barrel(91, 2.4, 48, 'drones_3'),
      barrel(130, -2.55, 74, 'power_10')],
    [armor(112, 'right', 2.65, 4), armor(162, 'left', 4.7, 4)],
    boss('Foundry Enforcer', 188, 10.3, 2.6)),

  // Tangerine Reactor • Piercing fire can clear several layers at once.
  // Twin barrels share a deadline, so the beam competes with squad power.
  stage(21, 'Prism Punch', 'Claim the laser to pierce thick armor.', 10.3, 8,
    [split(22, -8, 5, 1, 2.4), swing(87, '÷2', '×2', 0.4, 7, 2.6)],
    [barrel(44, -2.4, 17, 'weapon_tier_4')],
    [armor(66, 'right', 2.25, 4), wall(111, 'rainbow', 15, 5, 4, 2.8)],
    boss('Prism Puncher', 138, 5.25, 2.05)),

  stage(22, 'Circuit Fork', 'Choose the beam over bonus power.', 10.5, 8,
    [swing(45, 5, -12, -0.8, 3.5, 2.8), split(91, '÷2', '×2', 1.1, 7)],
    [barrel(23, -2.3, 25, 'power_10'), barrel(23, 2.3, 25, 'weapon_tier_4'),
      barrel(69, -2.4, 35, 'drones_3')],
    [armor(114, 'left', 3.6, 4)],
    boss('Copper Coil', 139, 5.45, 2.15)),

  stage(23, 'Flux Ladder', 'Stack two bonuses before the swing.', 10.7, 7,
    [invest(45, -8, 2, 'left', 3.6), swing(70, -13, 5, 1, 7, 2.65),
      moving(pair(116, '×2', '÷2', -0.5, 8), 1.5, 2.9)],
    [barrel(23, 2.5, 13, 'weapon_tier_2'), barrel(94, -2.45, 113, 'weapon_tier_4')],
    [armor(139, 'right', 4.1, 4)],
    boss('Flux Capacitor', 163, 7.4, 2.15)),

  stage(24, 'Beam Splitter', 'Leave the drones and lock onto gold.', 11, 7,
    [swing(23, 4, -11, -1, 2.7, 2.95), invest(69, -9, 3, 'left', 6),
      swing(113, '÷2', '×2', 0.75, 10, 3.1)],
    [barrel(46, -2.5, 41, 'drones_3'), barrel(46, 2.5, 42, 'weapon_tier_4'),
      barrel(104, -2.5, 72, 'power_10')],
    [armor(90, 'right', 3.25, 4), armor(134, 'left', 5.25, 4)],
    boss('Beam Bandit', 158, 8.3, 2.42)),

  stage(25, 'Spectrum Sprint', 'Paint the whole bridge with laser fire!', 10, 10,
    [split(43, -6, 7, 0.6, 3), swing(83, '×2', '÷2', -0.45, 6, 2.35)],
    [barrel(22, 1.9, 10, 'weapon_tier_4'), barrel(65, -2, 23, 'power_10')],
    [wall(103, 'rainbow', 15, 5, 4, 1), wall(122, 'checker', 16, 6, 3, 1.5)],
    boss('Sparkler', 149, 3.6, 1.85)),

  stage(26, 'Polarity Shift', 'Flip division, then double on the right.', 10.7, 8,
    [swing(23, '÷2', -11, -0.6, 3, 2.8), swing(70, -11, 4, 1.1, 6, 2.9),
      split(115, '÷2', '×2', 1.2, 8)],
    [barrel(46, 2.4, 48, 'weapon_tier_3'), barrel(106, -2.5, 62, 'weapon_upgrade')],
    [armor(92, 'left', 2.3), armor(139, 'right', 4.3, 4)],
    boss('Magnetron', 165, 6.25, 2.15)),

  stage(27, 'Flash Furnace', 'Pierce the right side to reach gold.', 10.9, 7,
    [moving(invest(46, -9, 3, 'right', 4), 1.1, 2.7), swing(112, '×2', '÷2', -1, 9, 3)],
    [barrel(22, -2.45, 20, 'weapon_tier_4'), barrel(89, 2.4, 41, 'power_10'),
      barrel(89, -2.4, 82, 'drones_3')],
    [armor(68, 'right', 2.1, 4), armor(135, 'left', 4.4, 4)],
    boss('Sunspot', 161, 7.5, 2.4)),

  stage(28, 'Cascade', 'Build power before the double cascade.', 11, 5,
    [split(24, 8, '×2', -1, 2.2), swing(71, '÷2', '×2', 0.8, 8, 2.9),
      swing(119, '×2', '÷2', -0.8, 12, 3.2)],
    [barrel(47, 2.45, 47, 'weapon_tier_3'), barrel(110, -2.5, 75, 'weapon_tier_4')],
    [wall(94, 'checker', 15, 5, 4, 3.1), armor(141, 'right', 6, 4)],
    boss('Chain Charger', 166, 9.3, 2.25)),

  stage(29, 'Critical Mass', 'Buy the beam before the final split.', 11.3, 8,
    [swing(46, -14, 4, 1, 5, 3), moving(invest(92, -13, 3, 'left', 6), 1.6, 3.15),
      swing(142, '÷2', '×2', 1, 12, 3.35)],
    [barrel(24, -2.5, 18, 'weapon_tier_3'), barrel(68, 2.45, 49, 'power_10'),
      barrel(132, -2.5, 125, 'weapon_upgrade'), barrel(132, 2.5, 71, 'drones_3')],
    [armor(115, 'right', 3.3, 4), armor(165, 'left', 6.5, 4)],
    boss('Meltdown', 190, 7.2, 2.25)),

  stage(30, 'Reactor Core', 'Weave through both shields with the beam.', 11.4, 9,
    [swing(24, -10, 4, 0.8, 2.7, 2.95), split(71, '×2', '÷2', -1.3, 6.5),
      swing(141, '÷2', '×2', 0.5, 11, 3.3)],
    [barrel(47, -2.45, 23, 'weapon_tier_3'), barrel(94, 2.4, 58, 'drones_3'),
      barrel(132, -2.55, 218, 'weapon_tier_4'), barrel(164, 2.55, 112, 'power_10')],
    [armor(115, 'right', 3.8, 4), armor(187, 'left', 7, 4)],
    boss('Reactor Goliath', 212, 15.9, 2.42)),

  // Berry Overdrive • Consecutive fortresses reverse their vulnerable
  // side. Division can now be the only affordable way out of a red fork.
  stage(31, 'Violet Vault', 'Turn division blue, then target the cannons.', 11, 8,
    [swing(24, '÷2', -12, -0.7, 3, 3), swing(71, 5, -13, -1.2, 6, 3.25),
      split(119, '÷2', '×2', 1.35, 10)],
    [barrel(47, 2.45, 53, 'weapon_tier_4'), barrel(109, -2.45, 64, 'power_10')],
    [armor(94, 'right', 2.9, 4), armor(143, 'left', 5, 4)],
    boss('Crown Guard', 168, 8.55, 2.4)),

  stage(32, 'Cross Current', 'Cross from the left breach to the right.', 11.2, 7,
    [moving(invest(46, -8, 3, 'right', 2.45), 1.2, 3.2), swing(93, '×2', '÷2', -1.1, 9, 3.4)],
    [barrel(24, -2.5, 24, 'weapon_tier_4'), barrel(24, 2.5, 32, 'power_10'),
      barrel(70, -2.25, 46, 'drones_3')],
    [armor(116, 'left', 3.25, 4), armor(137, 'right', 3.6, 4)],
    boss('Current King', 161, 5.8, 2.13)),

  stage(33, 'Royal Mint', 'Stack two flips before cashing in.', 11.4, 8,
    [swing(24, -11, '÷2', 0.7, 3.2, 3.1), moving(invest(71, -12, 2, 'left', 6), 1.45, 3.4),
      swing(141, '÷2', '×2', 1, 12, 3.5)],
    [barrel(47, -2.5, 42, 'weapon_tier_3'), barrel(94, 2.45, 60, 'weapon_upgrade'),
      barrel(133, -2.5, 85, 'drones_3')],
    [armor(117, 'right', 3, 4), armor(164, 'left', 5.7, 4)],
    boss('Coin Collector', 189, 7.6, 2.23)),

  stage(34, 'Violet Vise', 'Rescue both dividers from red.', 11.6, 8,
    [swing(47, '÷2', -14, -1, 6, 3.45), swing(94, -15, '÷2', 1.2, 10, 3.6),
      moving(pair(141, '×2', '÷2', -0.7, 12), 1.6, 3.7)],
    [barrel(24, 2.5, 18, 'weapon_tier_3'), barrel(70, -2.45, 50, 'power_10'),
      barrel(131, 2.55, 91, 'weapon_upgrade')],
    [armor(117, 'left', 3.6, 4), armor(163, 'right', 6.6, 4)],
    boss('Half Crown', 187, 7.55, 2.22)),

  stage(35, 'Berry Bonanza', 'Turn the rainbow into a fireworks show!', 10.6, 10,
    [split(23, 7, -8, -1, 2), swing(93, '÷2', '×2', 0.5, 8, 3)],
    [barrel(46, -2.05, 15, 'weapon_tier_4'), barrel(69, 2.15, 27, 'drones_3')],
    [wall(116, 'rainbow', 15, 5, 4, 1.4), armor(139, 'right', 2.4)],
    boss('Berry Burst', 167, 3.4, 1.8)),

  stage(36, 'Cobalt Climb', 'Build the squad, then break the left seal.', 11.4, 6,
    [split(24, '×2', 8, 1.3, 2.2), swing(72, '÷2', -15, -1.1, 7, 3.4),
      swing(120, '÷2', '×2', 1.1, 11, 3.6)],
    [barrel(48, -2.5, 50, 'weapon_tier_4'), barrel(95, 2.5, 61, 'power_10')],
    [armor(143, 'left', 5.4, 4), armor(164, 'right', 6, 4)],
    boss('Cobalt Knight', 189, 8.55, 2.28)),

  stage(37, 'Counterspin', 'Take gold between opposing swings.', 11.5, 8,
    [swing(24, 5, -12, -1, 2.8, 3.2), swing(70, -14, '÷2', 1, 7, 3.5),
      swing(119, '×2', '÷2', -1.15, 10, 3.75), split(164, -16, 5, 1.2, 15)],
    [barrel(47, 2.55, 23, 'weapon_tier_3'), barrel(110, -2.55, 88, 'weapon_upgrade'),
      barrel(142, 2.45, 99, 'power_10')],
    [armor(94, 'right', 2.8, 4), armor(187, 'left', 6.4, 4)],
    boss('Reverse Regent', 211, 7.45, 2.28)),

  stage(38, 'Gilded Trap', 'Ignore the decoy, charge both multipliers.', 11.7, 8,
    [invest(48, -9, 3, 'left', 2.8), swing(96, '÷2', '×2', 1.2, 9, 3.6),
      swing(144, '×2', '÷2', -1.25, 14, 3.8)],
    [barrel(24, -2.5, 33, 'drones_3'), barrel(24, 2.5, 23, 'weapon_tier_4'),
      barrel(88, -2.5, 29, 'power_10')],
    [armor(71, 'right', 1.75, 4), armor(120, 'left', 4.3, 4), armor(168, 'right', 7.1, 4)],
    boss('Golden Gambit', 192, 13.2, 2.35)),

  stage(39, 'Eclipse Engine', 'Claim the laser before the last swing.', 11.9, 8,
    [swing(25, '÷2', -13, -1.1, 3, 3.5), moving(invest(73, -14, 2, 'right', 6.7), 1.6, 3.8),
      swing(121, -16, '÷2', 1.1, 11, 3.75), swing(169, '×2', '÷2', -1.2, 14, 3.9)],
    [barrel(49, 2.5, 23, 'weapon_tier_3'), barrel(97, -2.55, 65, 'power_10'),
      barrel(160, 2.55, 133, 'weapon_upgrade'), barrel(160, -2.55, 82, 'drones_3')],
    [armor(145, 'left', 4.25, 4), armor(192, 'right', 7.2, 4)],
    boss('Eclipse Emperor', 215, 11.5, 2.12)),

  stage(40, 'Throne of the Sun', 'Breach both wings and sweep the crown!', 12, 9,
    [swing(25, -12, '÷2', 1, 3.4, 3.4), moving(invest(74, -13, 3, 'left', 7), 1.5, 3.6),
      swing(123, '÷2', '×2', 1.25, 10, 3.8), swing(195, -18, '÷2', -1.25, 15, 4)],
    [barrel(50, -2.55, 24, 'weapon_tier_3'), barrel(99, 2.55, 73, 'power_10'),
      barrel(148, -2.55, 670, 'weapon_tier_4'), barrel(186, 2.55, 139, 'drones_3')],
    [armor(171, 'right', 5.5, 4), armor(219, 'left', 8, 4)],
    boss('Solar Sovereign', 244, 13.3, 1.74)),
];

export function generateEndlessWave(wave: number, seed: number): LevelDef {
  const n = Math.max(1, Math.floor(wave) || 1);
  let bits = (seed ^ Math.imul(n, 0x9e3779b1)) >>> 0;
  const next = () => {
    bits = (Math.imul(bits, 1664525) + 1013904223) >>> 0;
    return bits / 0x100000000;
  };
  const sign = next() < 0.5 ? -1 : 1;
  const lane = sign * (2 + next() * 0.5);
  const depth = Math.min(4, 2 + Math.floor(n / 4));
  const challenge = Math.log2(n);
  const first = sign < 0 ? split(22, 4, -8, -1) : split(22, -8, 4, 1);
  const boost = n <= 4 ? 4 : '×2';
  const last = sign < 0 ? split(87, '÷2', boost, 0.8, 6) : split(87, boost, '÷2', -0.8, 6);
  const patterns = ['rainbow', 'striped', 'checker', 'armored'] as const;
  const end = boss('Blitz Bot ' + n, 155 + Math.floor(next() * 6), 2.7 + challenge * 0.65, 1.9 + challenge * 0.08);
  return stage(n, 'Endless Blitz ' + n, 'Ride the next wave!', Math.min(13, 9 + 0.45 * challenge), 8,
    [first, moving(last, 0.6 + next(), 1.8 + next())],
    [barrel(44, -lane, 15 + challenge, n <= 8 ? 'weapon_tier_2' : 'weapon_tier_3'), barrel(65, lane, 24 + challenge, 'drones_3'),
      barrel(108, -lane, 38 + 2 * challenge, n <= 8 ? 'power_10' : 'weapon_upgrade')],
    [wall(130, patterns[Math.floor(next() * patterns.length)], 16, 6 + Math.floor(next() * 3), depth, 1.1 + 0.25 * challenge)], end, true);
}
