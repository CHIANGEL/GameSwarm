import type { BarrelReward, WeaponId, WeaponTier } from './types';

/** Bridge / Corridor geometry in world units */
export const TRACK_HALF_WIDTH = 4.0;
export const PLAYER_MIN_X = -3.35;
export const PLAYER_MAX_X = 3.35;
export const PLAYER_COLLISION_RADIUS = 0.52;
export const PLAYER_FIRE_Y = 1.08;

/** Distance ahead of Boss where Boss Showdown phase begins */
export const BOSS_STANDOFF_Z = 15.5;
/** Distance at which surviving Boss defeats the player */
export const BOSS_IMPACT_Z = 2.6;

/** Max projectiles active at once (keeps SwiftShader & GC buttery smooth) */
export const MAX_PROJECTILES = 140;
/** Max bullet range ahead of player */
export const BULLET_MAX_RANGE = 32.0;

/** Subtle center-seam hysteresis when approaching split gates (prevents accidental hand-jitter into red gate) */
export const SPLIT_SEAM_HYSTERESIS_X = 0.14;

export interface WeaponSpec {
  tier: WeaponTier;
  id: WeaponId;
  label: string;
  shortLabel: string;
  fireRate: number;        // volleys per second
  boltsPerVolley: number;
  damagePerBolt: number;
  spreadAngle: number;     // radians between fan bolts
  boltSpeed: number;
  pierce: number;
  hitWidth: number;        // effective lateral radius for voxel/gate hit
}

export const WEAPON_SPECS: Record<WeaponTier, WeaponSpec> = {
  1: {
    tier: 1,
    id: 'soda_blaster',
    label: 'SODA BLASTER',
    shortLabel: 'LV.1',
    fireRate: 6.4,
    boltsPerVolley: 1,
    damagePerBolt: 1.05,
    spreadAngle: 0,
    boltSpeed: 42,
    pierce: 1,
    hitWidth: 0.34,
  },
  2: {
    tier: 2,
    id: 'triple_spread',
    label: 'TRIPLE SPREAD',
    shortLabel: 'LV.2',
    fireRate: 6.6,
    boltsPerVolley: 3,
    damagePerBolt: 0.72,
    spreadAngle: 0.068,
    boltSpeed: 44,
    pierce: 1,
    hitWidth: 0.34,
  },
  3: {
    tier: 3,
    id: 'rotary_minigun',
    label: 'MINIGUN',
    shortLabel: 'LV.3',
    fireRate: 13.5,
    boltsPerVolley: 2,
    damagePerBolt: 0.58,
    spreadAngle: 0.025,
    boltSpeed: 48,
    pierce: 1,
    hitWidth: 0.36,
  },
  4: {
    tier: 4,
    id: 'rainbow_laser',
    label: 'LASER CANNON',
    shortLabel: 'LV.4',
    fireRate: 10.5,
    boltsPerVolley: 1,
    damagePerBolt: 2.35,
    spreadAngle: 0,
    boltSpeed: 64,
    pierce: 3,
    hitWidth: 0.56,
  },
};

export const BARREL_LABELS: Record<BarrelReward, string> = {
  weapon_tier_2: 'TRIPLE SHOT',
  weapon_tier_3: 'MINIGUN',
  weapon_tier_4: 'LASER',
  weapon_upgrade: 'UPGRADE GUN',
  drones_3: '+3 DRONES',
  power_10: '+10 POWER',
};

/**
 * Compute visible drone count (0..8) from squad power + bonus drones.
 */
export function computeDroneCount(power: number, bonusDrones: number): number {
  const fromPower = Math.max(0, Math.floor((power - 1) / 4));
  return Math.min(8, fromPower + bonusDrones);
}

/**
 * Compute squad firepower multiplier from power rating.
 * Keeps growth super rewarding without breaking late-game pacing.
 */
export function computePowerMultiplier(power: number): number {
  const p = Math.max(1, power);
  return 1 + (p - 1) * 0.085;
}

export const MAX_CAMPAIGN_LEVELS = 40;

export const CHAPTER_NAMES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Citrus Skyway',
  2: 'Sunset Foundry',
  3: 'Tangerine Reactor',
  4: 'Berry Overdrive',
};
