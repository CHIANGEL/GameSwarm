import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight,
  Fog, Group, HemisphereLight, InstancedMesh, Material, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, Texture, Vector3, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {
  CoreState, GameEvent, GatePanel, InteractiveTarget, VoxelStructure, WeaponBarrel,
} from '../core/types';
import { BARREL_LABELS, BULLET_MAX_RANGE, PLAYER_FIRE_Y, WEAPON_SPECS } from '../core/constants';
import { CAMPAIGN_LEVELS } from '../core/levels';
import {
  armor, blue, cobalt, coral, cyan, GLASS, gold, ice, lemon, navy, orange,
  PRISM, SKY_THEMES, slate, steel, violet, VOXEL_COLORS, white, type GlassColor,
} from './palette';
import { bevelMap, deckMap, drumMap, glassMap, haloMap, popupMap, shadowMap, Sign, silhouetteMap, skyMap } from './textures';
import { InstanceBatch, VoxelDebrisPool } from './voxelDebrisPool';

const HALF_PI = Math.PI / 2;
const GATE_HEIGHT = 2.08;
const LASER_WIDTH = WEAPON_SPECS[4].hitWidth;
const TICK_SLOTS = 2;
// Walls and the boss share one draw call. Budget the whole run up front, since
// several walls (some over 300 cells) and the boss can be visible together.
const BOSS_CAPACITY = 400;
const WALL_CAPACITY = 300;
const WALL_BATCH_CAPACITY = Math.max(2048, ...CAMPAIGN_LEVELS.map(({ walls }) =>
  walls.reduce((count, w) => count + Math.max(WALL_CAPACITY, w.cols * w.rows * w.depth), 0)));
// Keep the original minimums for Endless and the Level 1 rescue targets.
const GATE_ROWS = Math.max(4, ...CAMPAIGN_LEVELS.map(level => level.gates.length));
const BARREL_SLOTS = Math.max(4, ...CAMPAIGN_LEVELS.map(level => level.barrels.length));
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
function approach(dz: number, range: number) {
  const t = clamp(1 - dz / range, 0, 1);
  return t * t * (3 - 2 * t);
}

// Start at full compression, overshoot once, then settle at rest.
function spring(remaining: number) {
  return remaining > 0 ? remaining * Math.cos((1 - remaining) * Math.PI) : 0;
}

function chapterSkies() {
  const skies = SKY_THEMES.map(skyMap);
  // Bake the chapter light into the existing textures before GPU warmup.
  // Keep the white sun and cloud details, and fade into the original fog.
  function tint(index: number, zenith: string, horizon: string, blend: GlobalCompositeOperation) {
    const sky: HTMLCanvasElement = skies[index].image;
    const ctx = sky.getContext('2d')!;
    const glow = ctx.createLinearGradient(0, 0, 0, sky.height);
    glow.addColorStop(0, zenith);
    glow.addColorStop(.36, horizon);
    glow.addColorStop(.55, horizon + '00');
    ctx.globalCompositeOperation = blend;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, sky.width, sky.height);
  }
  tint(1, '#53aaff', '#ffb31b', 'overlay');
  tint(2, '#ff6a36', '#ffad30', 'color');
  tint(3, '#ef24ff', '#ffb42a', 'overlay');
  return skies;
}

// MSAA is fixed at context creation. Probe before creating the game's context
// so software drivers don't pay for a multisample resolve on every frame.
function softwareWebGL() {
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const gl = probe.getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|Software/i.test(name);
}

/** Draw a whole toy, or a changing list of objects, in one call per geometry. */
class Parts extends InstanceBatch {
  private readonly part = new Object3D();
  private readonly tint = new Color();

  put(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
      rx = 0, ry = 0, rz = 0) {
    if (this.count >= this.instanceMatrix.count) return;
    const p = this.part;
    if (rx || ry || rz) {
      p.position.set(x, y, z);
      p.rotation.set(rx, ry, rz);
      p.scale.set(w, h, d);
      p.updateMatrix();
    } else {
      p.matrix.makeScale(w, h, d).setPosition(x, y, z);
    }
    this.setMatrixAt(this.count, p.matrix);
    this.setColorAt(this.count++, this.tint.setHex(color));
  }
}

function makeRails(box: BoxGeometry, lit: Material) {
  const rails = new Parts(box, lit, 108);
  for (const side of [-1, 1]) {
    const x = side * 4.25;
    rails.put(0xf2a91e, x, .12, -40, .48, .24, 96);
    rails.put(0xfff3d6, x, .33, -40, .47, .21, 96);
    rails.put(cobalt, x, -.32, -40, .52, .64, 96);
    rails.put(orange, x + side * .37, -.5, -40, .24, .24, 96);
    rails.put(0xffd12e, x, .54, -40, .5, .22, 96);
    rails.put(0xffeb77, x - side * .21, .653, -40, .045, .01, 96);
    for (let i = 0; i < 96; i += 4) {
      const z = 7.5 - i;
      rails.put(i % 8 === 0 ? cobalt : coral, x + side * .31, -.07, z, .18, 1.2, .44);
      rails.put(gold, x + side * .37, -.5, z, .31, .32, .13);
    }
  }
  return rails;
}

function makeFactory(box: BoxGeometry, lit: Material, variant: number) {
  const p = new Parts(box, lit, 100);
  const wall = [lemon, coral, violet, blue][variant];
  // Floating foundations taper to a point, with scattered hanging stone blocks.
  p.put(0x8092ae, .2, -2.86, -.1, .82, .86, .78);
  p.put(0xa8acb9, .1, -2.17, 0, 2.14, .76, 1.52);
  p.put(0xffdb9d, 0, -1.44, -.1, 3.34, .94, 2.69);
  for (let i = 0; i < 6; ++i) {
    p.put(i % 2 ? steel : 0xefbc84, i * .75 - 1.87, -1 - (i % 3) * .18, 1.21, .74, .62, .74);
  }
  p.put(blue, 0, -.64, 0, 5.6, .63, 3.86);
  p.put(lemon, 0, -.15, 0, 5.81, .39, 4.05);
  p.put(wall, -.55, .98, 0, 2.72, 2, 2.48);
  p.put(cobalt, -.55, 2.02, 0, 3.02, .25, 2.75);
  p.put(blue, 1.44, .68, .12, 1.38, 1.44, 2);
  p.put(lemon, 1.44, 1.44, .12, 1.61, .16, 2.25);
  p.put(coral, -.69, .72, 1.35, 1.18, 1.36, .28);
  p.put(navy, -.69, .63, 1.52, .86, 1.14, .1);
  for (let i = 0; i < 4; ++i) {
    p.put(steel, -.69, .19 + .24 * i, 1.59, .78, .21, .06);
  }
  for (let i = 0; i < 3; ++i) {
    const x = i === 2 ? 1.4 : i === 1 ? .35 : -1.56;
    p.put(navy, x, 1 - i * .08, 1.25, .52, .74, .1);
    p.put(ice, x, 1 - i * .08, 1.32, .37, .52, .08);
  }
  let wheel: Parts | undefined;
  if (variant === 0) {
    // Tilted bottle with a lemon medallion and a foaming cap.
    const bottle = new Parts(box, lit, 10);
    bottle.position.set(-.94, 2.08, 0);
    bottle.rotation.z = -.3;
    bottle.put(blue, 0, 1.16, 0, 1.55, 2.34, 1.46);
    bottle.put(cyan, 0, 2.42, 0, 1.16, .32, 1.1);
    bottle.put(blue, 0, 2.88, 0, .76, .72, .75);
    bottle.put(coral, 0, 3.29, 0, .98, .28, .97);
    bottle.put(white, -.55, 1.28, .74, .18, 1.95, .04);
    bottle.put(coral, 0, 1.17, 0, 1.61, 1.11, 1.54);
    bottle.put(lemon, 0, 1.17, .8, .68, .68, .08, 0, 0, Math.PI / 4);
    bottle.put(white, .19, 3.77, 0, .31, .31, .31);
    bottle.put(ice, -.19, 4.23, 0, .5, .5, .5);
    p.add(bottle);
  } else if (variant === 1) {
    for (const x of [-1.39, .27]) {
      const h = x < 0 ? 2.66 : 1.97;
      p.put(0xffefd1, x, 2.15 + h / 2, -.45, .75, h, .75);
      for (const y of [.24, .66]) p.put(coral, x, 2.15 + h * y, -.45, .78, h * .2, .78);
      p.put(orange, x, 2.15 + h, -.45, .98, .24, .98);
      p.put(slate, x, 2.3 + h, -.45, .65, .08, .65);
      p.put(white, x + .16, 2.74 + h, -.45, .38, .39, .39);
      p.put(white, x + .44, 3.39 + h, -.45, .59, .55, .61);
    }
  } else if (variant === 2) {
    p.put(blue, -.36, 3, 0, .56, 2, .57);
    wheel = new Parts(box, lit, 10);
    wheel.position.set(-.36, 3.73, .68);
    for (let i = 0; i < 4; ++i) {
      const a = i * Math.PI / 4;
      wheel.put(gold, 0, 0, 0, .51, 3.34, .48, 0, 0, a);
      wheel.put(lemon, 0, 0, .12, 1.05, 2.48, .45, 0, 0, a);
    }
    wheel.put(coral, 0, 0, .43, 1.04, 1.04, .26);
    wheel.put(white, 0, 0, .59, .51, .51, .16);
    p.add(wheel);
  } else {
    // Stacked open crates with individual cans above the rim.
    const crates = [orange, violet, coral, lemon, blue, coral];
    for (let i = 0; i < crates.length; i++) {
      const x = i < 3 ? -1.38 : i < 5 ? .07 : 1.54;
      const y = i < 3 ? 2.6 + i : i < 5 ? 2.6 + i - 3 : 1.99;
      p.put(crates[i], x, y, 0, 1.34, .86, 1.54);
      p.put(lemon, x, y + .35, 0, 1.41, .16, 1.61);
      p.put(navy, x, y + .03, .79, .5, .16, .06);
      if (i === 2 || i >= 4) {
        for (const dx of [-.41, 0, .41]) {
          p.put(cyan, x + dx, y + .61, .31, .35, .59, .42);
          p.put(white, x + dx, y + .91, .31, .34, .09, .42);
        }
      }
    }
  }
  // Soda pipe and two little topiary cubes at the loading dock.
  p.put(orange, 2.24, .51, .13, .27, .96, .27);
  p.put(orange, 2.09, 1.07, .13, .57, .25, .27);
  for (const x of [-2.32, 2.36]) {
    p.put(0xbc7552, x, .3, 1.09, .18, .6, .16);
    p.put(0x5dcb89, x, .73, 1.09, .61, .62, .6);
  }
  p.rotation.y = variant % 2 ? -.38 : .38;
  return { island: p, wheel };
}

function makeCloud(box: BoxGeometry, lit: Material, i: number) {
  const p = new Parts(box, lit, 12);
  for (let n = -2; n <= 2; ++n) {
    const h = 1 + (2 - Math.abs(n)) * (.46 + .33 * Math.sin(n + i));
    p.put(white, n * .92, h * .5, Math.sin(i + n) * .25, .95, h, 1.8);
    if (Math.abs(n) < 2) p.put(0xf9fcff, n * .89, .42, 1, .91, .84, 1);
  }
  p.rotation.y = Math.sin(i * 43) * .53;
  return p;
}

function makeWeapon(tier: number, toy: BoxGeometry, cylinder: CylinderGeometry, lit: Material) {
  const root = new Group();
  const body = new Parts(toy, lit, 24);
  const tubes = new Parts(cylinder, lit, 24);
  root.add(body, tubes);
  body.put(slate, 0, -.12, 0, .2, .32, .19);
  body.put(gold, 0, -.24, 0, .23, .06, .21);
  let reach: number;
  if (tier === 1) {
    reach = 1;
    body.put(armor, 0, 0, -.24, .34, .31, .75);
    body.put(blue, 0, .08, -.59, .39, .32, .46);
    for (let i = 0; i < 3; i++) body.put(lemon, .18, .01, -.12 - i * .08, .04, .14, .04);
    tubes.put(lemon, 0, .2, -.11, .32, .55, .32, HALF_PI);
    tubes.put(0xfff9b4, 0, .26, -.11, .31, .46, .24, HALF_PI);
    tubes.put(gold, 0, .2, .17, .25, .08, .25, HALF_PI);
    tubes.put(cobalt, 0, .21, -.4, .34, .1, .34, HALF_PI);
    tubes.put(gold, 0, .08, -.91, .26, .2, .26, HALF_PI);
  } else if (tier === 2) {
    reach = 1.08;
    body.put(coral, 0, .05, -.25, .65, .42, .77);
    body.put(0xc9354b, 0, .03, .15, .53, .3, .09);
    body.put(slate, 0, .26, -.31, .19, .1, .42);
    tubes.put(lemon, .37, .04, -.23, .37, .46, .37);
    for (let i = -1; i <= 1; ++i) {
      body.put(steel, i * .24, .09, -.79, .21, .2, .42);
      body.put(coral, i * .24, .09, -.99, .235, .25, .17);
      body.put(lemon, i * .12, .08, .2, .06, .17, .05);
    }
  } else if (tier === 3) {
    reach = 1.53;
    body.put(violet, 0, .04, -.21, .5, .47, .73);
    body.put(cobalt, 0, .04, .17, .39, .36, .1);
    body.put(cyan, 0, .04, .23, .22, .13, .05);
    body.put(slate, .3, -.04, -.11, .21, .42, .32);
    for (let i = 0; i < 4; i++) body.put(gold, .36, i * .095 - .16, -.03, .15, .06, .3);
    // All six tubes rotate around their common local firing axis.
    tubes.position.y = .07;
    for (let i = 0; i < 6; ++i) {
      const a = i * Math.PI / 3;
      const x = Math.cos(a) * .15, y = Math.sin(a) * .15;
      tubes.put(i % 2 ? steel : slate, x, y, -1.01, .13, 1.02, .13, HALF_PI);
      tubes.put(navy, x, y, -1.52, .087, .03, .087, HALF_PI);
    }
    tubes.put(gold, 0, 0, -.58, .55, .15, .55, HALF_PI);
    tubes.put(violet, 0, 0, -1, .51, .12, .51, HALF_PI);
    tubes.put(slate, 0, 0, -1.34, .53, .14, .53, HALF_PI);
    tubes.put(lemon, 0, .23, -1.34, .08, .15, .08, HALF_PI);
  } else {
    reach = 1.54;
    body.put(cobalt, 0, .06, -.24, .43, .49, .92);
    body.put(gold, 0, .06, .21, .47, .51, .12);
    body.put(cyan, 0, .06, .28, .32, .32, .06);
    for (let i = 0; i < PRISM.length; i++) {
      body.put(PRISM[i], 0, .17, .045 - i * .098, .46, .3, .083);
    }
    body.put(navy, 0, .33, -.23, .16, .09, .43);
    tubes.put(gold, 0, .08, -.71, .49, .14, .49, HALF_PI);
    tubes.put(cyan, 0, .08, -1.03, .34, .58, .34, HALF_PI);
    tubes.put(violet, 0, .08, -.96, .42, .11, .42, HALF_PI);
    tubes.put(gold, 0, .08, -1.24, .42, .08, .42, HALF_PI);
    body.put(ice, 0, .08, -1.39, .24, .24, .24, .68, .67, 0);
  }
  return { root, tubes, reach };
}

class Captain extends Group {
  private readonly head: Parts;
  private readonly legs: Parts[] = [];
  private readonly arms: Parts[] = [];
  private readonly weapons: ReturnType<typeof makeWeapon>[];
  private bank = 0;
  private previousX = 0;
  private morph = 0;
  private kick = 0;
  private rotor = 0;
  readonly muzzle = new Vector3();

  constructor(toy: BoxGeometry, cylinder: CylinderGeometry, lit: Material) {
    super();
    const body = new Parts(toy, lit, 18);
    body.put(navy, 0, .74, 0, .47, .48, .34);
    body.put(armor, 0, .93, 0, .62, .46, .42);
    body.put(lemon, 0, .66, 0, .56, .095, .41);
    body.put(slate, 0, 1.17, 0, .37, .15, .35);
    // Twin capped soda tanks, with an illuminated square charge indicator.
    body.put(cobalt, 0, .91, .31, .5, .49, .26);
    for (const side of [-1, 1]) {
      body.put(lemon, side * .2, .93, .36, .15, .47, .23);
      body.put(gold, side * .2, 1.2, .35, .11, .08, .13);
      body.put(slate, side * .2, .8, .37, .16, .07, .24);
    }
    body.put(navy, 0, .96, .46, .24, .24, .05);
    body.put(0xfff48c, 0, .96, .49, .16, .16, .03);
    this.head = new Parts(toy, lit, 18);
    this.head.position.y = 1.51;
    this.head.put(cobalt, 0, 0, 0, .72, .65, .65);
    this.head.put(armor, 0, .06, .015, .77, .51, .69);
    this.head.put(blue, 0, .29, .015, .62, .105, .6);
    this.head.put(lemon, 0, .36, .01, .21, .1, .64);
    this.head.put(lemon, 0, .22, .35, .21, .28, .09);
    this.head.put(navy, 0, .01, -.34, .68, .31, .11);
    this.head.put(navy, 0, -.249, .321, .54, .049, .041);
    this.add(body, this.head);
    for (const side of [-1, 1]) {
      this.head.put(cobalt, side * .247, .12, .36, .135, .087, .02);
      this.head.put(blue, side * .247, .142, .37, .11, .028, .02);
      this.head.put(lemon, side * .405, 0, .02, .105, .3, .28);
      this.head.put(gold, side * .46, 0, .02, .04, .16, .16);
      this.head.put(ice, side * .14, .01, -.4, .105, .16, .05);

      const leg = new Parts(toy, lit, 6);
      leg.position.set(side * .164, .58, 0);
      leg.put(navy, 0, -.11, 0, .205, .31, .21);
      leg.put(armor, 0, -.29, 0, .24, .22, .26);
      leg.put(lemon, 0, -.405, -.03, .26, .13, .29);
      leg.put(cobalt, 0, -.49, -.074, .28, .13, .4);
      leg.put(slate, 0, -.55, -.074, .29, .06, .41);
      this.legs.push(leg);
      const arm = new Parts(toy, lit, 6);
      arm.position.set(side * .432, 1.036, .008);
      arm.put(lemon, 0, 0, 0, .25, .245, .29);
      arm.put(navy, 0, -.145, 0, .176, .22, .2);
      arm.put(blue, 0, -.254, -.056, .212, .195, .235);
      arm.put(slate, 0, -.265, -.192, .22, .2, .14);
      this.arms.push(arm);
      this.add(leg, arm);
    }
    this.weapons = [1, 2, 3, 4].map(tier => makeWeapon(tier, toy, cylinder, lit));
    for (const { root } of this.weapons) this.arms[1].add(root);
  }

  animate(s: Readonly<CoreState>, dt: number, time: number) {
    const stride = s.playerZ * 2.55;
    const step = s.status === 'title' ? 0 : Math.sin(stride);
    const vx = dt > 0 ? (s.playerX - this.previousX) / dt : 0;
    this.previousX = s.playerX;
    this.bank += (clamp(vx / 14, -1, 1) - this.bank) * (1 - Math.exp(-11 * dt));
    this.position.set(s.playerX, .048 * step * step + .012 * (1 + Math.sin(time * 5)), 0);
    this.rotation.set(-.052, -.115 * this.bank + s.playerX * .05, -.13 * this.bank);
    this.head.rotation.y = -.12 * this.bank + .047 * step;
    this.legs[0].rotation.x = .56 * step;
    this.legs[1].rotation.x = -.56 * step;
    this.arms[0].rotation.x = .4 - .48 * step;
    this.arms[1].rotation.x = 1.03 + .05 * step;
    const weapon = this.weapons[s.weaponTier - 1];
    for (let i = 0; i < this.weapons.length; i++) this.weapons[i].root.visible = this.weapons[i] === weapon;
    this.morph = Math.max(0, this.morph - dt);
    const recoil = spring(this.kick);
    this.kick = Math.max(0, this.kick - dt * 12);
    const size = 1 + .38 * Math.sin(Math.PI * this.morph / .31);
    const width = size * (1 + .12 * recoil);
    weapon.root.position.set(.241, -.038 + .1 * recoil, -.256 + .06 * recoil);
    weapon.root.rotation.set(-this.arms[1].rotation.x + .066 + .1 * recoil, -.115, 0);
    weapon.root.scale.set(width, width, size * (1 - .14 * recoil));
    if (s.weaponTier === 3) {
      if (s.status === 'playing') this.rotor = (this.rotor + dt * 19) % (Math.PI * 2);
      weapon.tubes.rotation.z = this.rotor;
    }
    this.muzzle.set(0, .08, -weapon.reach);
    weapon.root.localToWorld(this.muzzle);
  }

  evolve() { this.morph = .31; }
  fire() { this.kick = 1; }
  reset() { this.kick = this.morph = this.rotor = this.bank = this.previousX = 0; }
}

function makeDrone(toy: BoxGeometry, lit: Material) {
  const p = new Parts(toy, lit, 16);
  p.put(navy, 0, -.075, 0, .37, .23, .35);
  p.put(armor, 0, .04, 0, .41, .29, .39);
  p.put(blue, 0, .18, 0, .35, .065, .33);
  p.put(lemon, 0, .228, 0, .12, .05, .23);
  p.put(slate, 0, .04, .201, .25, .17, .045);
  p.put(0xfff9a0, 0, .04, .23, .175, .105, .03);
  p.put(lemon, 0, -.19, 0, .2, .09, .21);
  p.put(slate, 0, .035, -.24, .17, .17, .16);
  for (const side of [-1, 1]) {
    p.put(gold, side * .212, .037, 0, .078, .17, .19);
    p.put(cobalt, side * .282, -.065, 0, .114, .23, .19, 0, 0, side * .55);
    p.put(lemon, side * .346, -.173, 0, .094, .066, .13, 0, 0, side * .55);
  }
  return p;
}

function signPlane(plane: PlaneGeometry, map: Texture) {
  return new Mesh(plane, new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, fog: false,
  }));
}

// All current gate values fit this table, including the post-flip +16 cap.
const gateLabels = {
  add: Array.from({ length: 33 }, (_, i) => i < 16 ? '−' + (16 - i) : '+' + (i - 16)),
  mul: ['×0', '×1', '×2', '×3'],
  div: ['÷0', '÷1', '÷2'],
};

function valueOf(p: GatePanel) {
  const label = gateLabels[p.op][p.op === 'add' ? p.value + 16 : p.value];
  if (label !== undefined) return label;
  const prefix = p.op === 'mul' ? '×' : p.op === 'div' ? '÷' : p.value < 0 ? '−' : '+';
  return prefix + Math.abs(p.value);
}

class GateView extends Group {
  private readonly frame: Parts;
  private readonly pane: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly sign = new Sign('gate');
  private readonly digits: ReturnType<typeof signPlane>;

  constructor(toy: BoxGeometry, lit: Material, plane: PlaneGeometry,
              private readonly glass: Record<GlassColor, Texture>) {
    super();
    this.frame = new Parts(toy, lit, 14, true);
    // Compile the mapped variant even before the first row is assigned.
    this.pane = new Mesh(plane, new MeshBasicMaterial({ map: glass.blue, transparent: true, depthWrite: false }));
    this.digits = signPlane(plane, this.sign.map);
    // Warm the near gate's overlay pipeline. Badges use the same sign
    // shader with depth testing enabled, as distant gates do.
    this.digits.material.depthTest = false;
    this.digits.renderOrder = 3;
    this.add(this.frame, this.pane, this.digits);
  }

  show(p: GatePanel, left: number, right: number, z: number) {
    this.visible = true;
    const kind = p.op === 'mul' ? 'bonus' : p.isPositive ? 'blue' : 'red';
    const style = GLASS[kind];
    const flash = p.hitFlashTimer / .08;
    const t = 1 - p.flipAnimTimer / .55;
    const pop = Math.sin(t * 2 * Math.PI) * (1 - t);
    const height = GATE_HEIGHT + .28 * pop;
    const width = right - left;
    const dz = -z;
    const lift = approach(dz, 7.5);
    const setback = approach(dz, 5);
    this.position.set((left + right) / 2, 0, z);
    this.rotation.y = pop * .78 * (1 - setback);
    this.scale.setScalar(1 + pop * .14);
    this.scale.y *= 1 + .07 * spring(flash);
    this.frame.count = 0;
    for (let side = -1; side <= 1; side += 2) {
      const x = side * (width / 2 - .128);
      this.frame.put(style.body, x, height / 2, 0, .256, height, .31);
      this.frame.put(flash > .5 ? white : style.edge, x - side * .077, height / 2, .16, .052, height, .05);
      this.frame.put(style.body, x, .125, 0, .34, .25, .42);
      this.frame.put(style.body, x, height, 0, .34, .32, .41);
      this.frame.put(style.edge, x - side * .08, height + .13, 0, .205, .085, .27);
      this.frame.put(white, x - side * .105, height - .23, .19, .032, .155, .02);
    }
    this.frame.upload();
    this.pane.material.map = this.glass[kind];
    this.sign.text(valueOf(p), style.ink);
    // Lift the cyan channels of the red glass while preserving the panel ink.
    this.pane.material.color.setRGB(1 + 3 * flash, 1 + 12 * flash, 1 + 9 * flash);
    this.pane.position.set(0, height / 2, 0);
    this.pane.scale.set(width - .35, height - .1, 1);
    this.digits.material.opacity = clamp((z + 42) / 10, 0, 1);
    // The high label floats back over the beam in the last few metres. This
    // clears the long gun in projection without moving the gate or hit plane.
    const h = Math.min(1.32, .98 + dz * .019) * (1 + .13 * flash + .12 * setback);
    const labelHeight = Math.min(h, width * .62) * 1.25;
    this.digits.position.set(0, height * .6 - labelHeight * .1 + .75 * lift, .055 - 2.6 * setback);
    this.digits.scale.set(Math.min(h * 2, width - .34), labelHeight, 1);
    this.digits.material.depthTest = dz > 16;
  }
}

class BarrelView extends Group {
  private readonly bounce = new Group();
  private readonly roll = new Group();
  private readonly shell: Mesh<CylinderGeometry, MeshLambertMaterial>;
  private readonly sign = new Sign('barrel');
  private readonly badge: ReturnType<typeof signPlane>;

  constructor(cylinder: CylinderGeometry, lit: Material, plane: PlaneGeometry, map: Texture) {
    super();
    this.shell = new Mesh(cylinder, new MeshLambertMaterial({ map }));
    this.shell.rotation.z = HALF_PI;
    this.shell.scale.set(1.13, 1.52, 1.13);
    const bands = new Parts(cylinder, lit, 16);
    for (const side of [-1, 1]) {
      bands.put(cobalt, side * .487, 0, 0, 1.22, .18, 1.22, 0, 0, HALF_PI);
      bands.put(blue, side * .487, 0, 0, 1.23, .116, 1.23, 0, 0, HALF_PI);
      bands.put(orange, side * .76, 0, 0, 1.13, .09, 1.13, 0, 0, HALF_PI);
      bands.put(lemon, side * .82, 0, 0, .89, .056, .89, 0, 0, HALF_PI);
      bands.put(gold, side * .86, 0, 0, .56, .056, .56, 0, 0, HALF_PI);
    }
    this.roll.add(this.shell, bands);
    this.badge = signPlane(plane, this.sign.map);
    this.bounce.add(this.roll);
    this.add(this.bounce, this.badge);
  }

  show(b: WeaponBarrel, z: number, scale: number, camera: PerspectiveCamera) {
    this.visible = true;
    this.position.set(b.x, b.radius, z);
    this.roll.rotation.set(b.rollAngle, -.17, 0, 'YXZ');
    // Squash in world axes so the rotating drum stays planted on the deck.
    const flash = b.hitFlashTimer / .08;
    const pop = spring(flash);
    this.bounce.scale.set(1 + .16 * pop, 1 - .14 * pop, 1 + .16 * pop);
    this.bounce.position.y = -.14 * b.radius * pop;
    this.roll.scale.setScalar(b.radius / .6);
    this.shell.material.emissive.setScalar(1.6 * flash * flash);
    this.sign.badge(b.label, b.hp, b.maxHp);
    this.badge.scale.set(1.5 * scale, scale, 1);
    this.badge.position.set(0, b.radius + .1 + scale / 2, .1);
    this.badge.quaternion.copy(camera.quaternion);
  }
}

class Callout {
  readonly label: ReturnType<typeof signPlane>;
  life = 0;
  private x = 0;
  private y = 0;
  private z = 0;
  private duration = 0;
  private small = false;
  private reward = false;
  private readonly view = new Vector3();

  constructor(plane: PlaneGeometry, map: Texture) {
    this.label = signPlane(plane, map);
    this.label.renderOrder = 4;
  }

  start(map: Texture, x: number, y: number, z: number, small: boolean, reward: boolean) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.small = small;
    this.reward = reward;
    this.duration = this.life = small ? .35 : .75;
    this.label.material.map = map;
  }

  update(dt: number, s: Readonly<CoreState>, camera: PerspectiveCamera) {
    this.life -= dt;
    const dz = this.z - s.playerZ;
    this.label.visible = this.life > 0 && dz > (this.reward ? -1 : 0);
    if (!this.label.visible) return;
    const t = 1 - this.life / this.duration;
    const scale = (this.small ? .39 : this.reward ? .43 : .57) * (1 + .1 * Math.sin(Math.PI * t)) *
      (1 + .038 * Math.max(0, dz));
    const rise = this.small ? .57 : this.reward ? .55 : 1.05;
    this.label.position.set(this.x, this.y + t * rise, -dz - (this.reward ? 0 : 2.6 * approach(dz, 5)));
    this.label.scale.set(scale * 4, scale, 1);
    this.label.quaternion.copy(camera.quaternion);
    this.label.material.opacity = Math.min(1, this.life * 6);
    this.view.copy(this.label.position).applyMatrix4(camera.matrixWorldInverse);
    this.view.x /= -this.view.z;
    this.view.y /= -this.view.z;
    this.view.z = scale / -this.view.z;
  }

  // Billboards face the camera. Compare their ink bounds at a common depth
  // and retire a tick if a flip, upgrade or newer tick needs the same space.
  yieldTo(other: Callout) {
    if (!other.label.visible || (other.small && other.life < this.life)) return;
    const a = this.view, b = other.view;
    if (Math.abs(a.y - b.y) < (a.z + b.z) * .55 &&
        Math.abs(a.x - b.x) < a.z * .8 + b.z * (other.small ? .8 : 2)) {
      this.life = 0;
      this.label.visible = false;
    }
  }
}

function lightSprites(plane: PlaneGeometry, star: boolean, capacity: number) {
  const lights = new Parts(plane, new MeshBasicMaterial({
    map: haloMap(star), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
  }), capacity, true);
  lights.renderOrder = 2;
  return lights;
}

export class ThreeRenderer {
  private readonly renderer: WebGLRenderer;
  private readonly software = softwareWebGL();
  private readonly skies = chapterSkies();
  private readonly fog = new Fog(SKY_THEMES[0].horizon, 24, 85);
  private readonly sun = new DirectionalLight(0xfff2d4, 2.42);
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(46, 1, .1, 128);
  private readonly projected = new Vector3();
  private readonly overlayStyles = document.createElement('style');
  private focus: HTMLElement | null = null;
  private hitHold = 0;
  private width = 1;
  private height = 1;
  private left = 0;
  private top = 0;
  private portrait = 0;
  private lastFrame = 0;
  private frameCount = 0;
  private rollingMs = 0;
  private ratioLimit = 1.75;
  private time = 0;
  private hitFlashes = 0;
  private shake = 0;
  private impulse = 0;
  private shakeX = 0;
  private shakeY = 0;
  private cameraX = 0;

  private readonly box = new BoxGeometry(1, 1, 1);
  private readonly toy = this.software ? this.box : new RoundedBoxGeometry(1, 1, 1, 1, .075);
  private readonly cylinder = new CylinderGeometry(.5, .5, 1, 12);
  private readonly plane = new PlaneGeometry(1, 1);
  private readonly lit = new MeshLambertMaterial();
  private readonly enamel = new MeshLambertMaterial({ map: bevelMap(), fog: false });
  private readonly unlit = new MeshBasicMaterial();
  private readonly deck = deckMap();
  private readonly rails = makeRails(this.box, this.lit);
  private readonly factories: ReturnType<typeof makeFactory>[] = [];
  private readonly clouds: Parts[] = [];
  private readonly captain = new Captain(this.toy, this.cylinder, this.enamel);
  private readonly drones: Parts[] = [];
  private readonly gates: GateView[] = [];
  private readonly barrels: BarrelView[] = [];
  private readonly glass = { red: glassMap('red'), blue: glassMap('blue'), bonus: glassMap('bonus') };
  private readonly drum = drumMap();

  private readonly voxels = new Parts(this.box, this.enamel, WALL_BATCH_CAPACITY + BOSS_CAPACITY, true);
  private readonly shots = new Parts(this.box, this.unlit, 240, true);
  private readonly rays = new Parts(this.box, this.unlit, 10, true);
  private readonly glows = lightSprites(this.plane, false, 280);
  private readonly stars = lightSprites(this.plane, true, 72);
  private readonly shadows = new Parts(this.plane, new MeshBasicMaterial({
    map: shadowMap(), transparent: true, depthWrite: false,
  }), 48, true);
  private readonly silhouettes = new Parts(this.plane, new MeshBasicMaterial({
    map: silhouetteMap(), transparent: true, depthWrite: false,
  }), 9, true);
  private readonly debris = new VoxelDebrisPool(this.box, this.enamel);
  // Every possible caption is known up front. Recycle billboard transforms
  // independently so simultaneous ticks can share one immutable texture.
  private readonly popups = {
    tick: popupMap('+1'), flip: popupMap('FLIPPED!'), upgrade: popupMap('WEAPON UP!', true),
    drones_3: popupMap(BARREL_LABELS.drones_3, true), power_10: popupMap(BARREL_LABELS.power_10, true),
  };
  private readonly callouts: Callout[] = [];
  private nextCallout = TICK_SLOTS;
  private nextTick = 0;
  private readonly impacts = Array.from({ length: 40 }, () => ({ x: 0, y: 0, z: 0, life: 0, size: 0, tint: 0 }));
  private nextImpact = 0;
  private droneFlash = 0;
  private laserLife = 0;
  private laserX = 0;
  private laserZ = 0;
  private laserY = PLAYER_FIRE_Y;

  constructor(private readonly canvas: HTMLCanvasElement) {
    // The guide writes whole-structure bounds after render(). Override them
    // only while pointing at an arm, keeping its normal pulse and Skip logic.
    this.overlayStyles.textContent = `
      #guide .focus[data-outer] {
        transform: var(--arm-position) !important;
        width: var(--arm-width) !important;
        height: var(--arm-height) !important;
      }`;
    if (this.software) {
      this.canvas.parentElement?.classList.add('software');
      // Isolate frequently changing text from the shaded progress bar, and
      // avoid rasterizing the rail behind the thumb again on each drag.
      this.overlayStyles.textContent += `
        /* Swapping tutorial icons already changes the cue. Scaling the new
           SVG on top of the gate flip forces a second raster pass. */
        #guide .cue svg { animation: none; }
        #hud .rail-groove i { will-change: transform; }
        #hud .meter span { display: block; }
        #hud .meter.showdown span { transform: translateZ(0); }
        @media (orientation: portrait) {
          #hud .meter span { transform: translateZ(0); }
        }`;
    }
    document.head.appendChild(this.overlayStyles);
    this.renderer = new WebGLRenderer({ canvas, antialias: !this.software, powerPreference: 'high-performance' });
    this.scene.background = this.skies[0];
    this.scene.fog = this.fog;
    const sun = this.sun;
    sun.position.set(6, 9, 4);
    const sky = new HemisphereLight(0xfffcfc, 0xb7d6ff, 2.04);
    const floor = new Mesh(this.plane, new MeshLambertMaterial({ map: this.deck }));
    floor.scale.set(8.04, 96, 1);
    floor.rotation.x = -HALF_PI;
    floor.position.z = -40;
    if (this.software) {
      this.deck.anisotropy = 1;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = PCFShadowMap;
      // Align the long axis of the shadow camera with the track.
      sun.position.set(1.1, 18, -4);
      sun.target.position.z = -11;
      this.scene.add(sun.target);
      sun.castShadow = floor.receiveShadow = true;
      sun.shadow.mapSize.set(512, 512);
      Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 16, bottom: -26, near: .5, far: 42 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = .025;
      sun.shadow.intensity = .68;
    }
    this.silhouettes.visible = this.software;
    this.shadows.renderOrder = this.silhouettes.renderOrder = -1;
    this.scene.add(sun, sky, floor, this.rails, this.captain, this.voxels, this.debris.mesh,
      this.shots, this.rays, this.glows, this.stars, this.shadows, this.silhouettes);

    for (let i = 0; i < 4; ++i) {
      const factory = makeFactory(this.box, this.enamel, i);
      this.factories.push(factory);
      this.scene.add(factory.island);
    }
    for (let i = 0; i < 16; ++i) this.clouds.push(makeCloud(this.box, this.lit, i));
    for (let i = 0; i < 8; ++i) this.drones.push(makeDrone(this.box, this.enamel));
    for (let i = 0; i < 2 * GATE_ROWS; ++i) this.gates.push(new GateView(this.toy, this.lit, this.plane, this.glass));
    for (let i = 0; i < BARREL_SLOTS; ++i) this.barrels.push(new BarrelView(this.cylinder, this.lit, this.plane, this.drum));
    for (let i = 0; i < TICK_SLOTS + 4; ++i) {
      const popup = new Callout(this.plane, this.popups.tick);
      this.callouts.push(popup);
      this.scene.add(popup.label);
    }
    this.scene.add(...this.clouds, ...this.drones, ...this.gates, ...this.barrels);
    if (!this.software) {
      for (const object of [this.captain, ...this.drones, ...this.gates, ...this.barrels, this.voxels]) {
        object.traverse(node => {
          if (node instanceof Mesh && !node.material.transparent) node.castShadow = true;
        });
      }
    }
    this.resize();
    this.warmup();
  }

  private warmup() {
    // A tiny real draw also readies the background, shadow pass and instanced
    // pipelines on drivers that defer work until their first non-empty draw.
    // Use the centered play camera and final drawing buffer from resize().
    // Only the viewport is small, so no surface needs replacing after warmup.
    this.renderer.setViewport(0, 0, 8, 8);
    // Each InstancedMesh has its own VAO and buffers. Include every slot,
    // even off-camera scenery, alternate guns and the empty gate frames.
    const empty: InstancedMesh[] = [];
    const culled: Mesh[] = [];
    this.scene.traverse(node => {
      if (!(node instanceof Mesh)) return;
      if (node.frustumCulled) {
        culled.push(node);
        node.frustumCulled = false;
      }
      if (node instanceof InstancedMesh && !node.count) {
        empty.push(node);
        node.count = 1;
      }
    });
    this.renderer.compile(this.scene, this.camera);
    for (const map of [...this.skies, ...Object.values(this.glass), ...Object.values(this.popups)]) {
      this.renderer.initTexture(map);
    }
    this.renderer.render(this.scene, this.camera);
    this.renderer.setViewport(0, 0, this.width, this.height);
    for (const batch of empty) batch.count = 0;
    for (const mesh of culled) mesh.frustumCulled = true;

    // Software WebGL shares its queue with the first HUD and rulebook paint.
    // Let the initial title draw reach the compositor, then fence completion.
    if (this.software) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const app = this.canvas.parentElement;
      requestAnimationFrame(() => {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const deadline = performance.now() + 4000;
        const check = () => {
          if (fence && performance.now() < deadline && !gl.isContextLost() &&
              gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED) {
            setTimeout(check, 12);
            return;
          }
          if (fence) gl.deleteSync(fence);
          app?.dispatchEvent(new Event('play-ready'));
          // Include the Play button's own raster pass in the settling period.
          requestAnimationFrame(() => {
            setTimeout(() => app?.dispatchEvent(new Event('stage-ready')), 50);
          });
        };
        setTimeout(check, 12);
      });
    }
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width || window.innerWidth);
    this.height = Math.max(1, rect.height || window.innerHeight);
    this.left = rect.left;
    this.top = rect.top;
    const aspect = this.width / this.height;
    const ratio = this.software ? (aspect < .78 ? .85 : .60)
      : Math.min(window.devicePixelRatio || 1, this.ratioLimit);
    if (this.canvas.width !== Math.floor(this.width * ratio) || this.canvas.height !== Math.floor(this.height * ratio) ||
        this.renderer.getPixelRatio() !== ratio) {
      this.renderer.setDrawingBufferSize(this.width, this.height, ratio);
    }
    this.portrait = clamp((1.77 - aspect) / (1.77 - .78), 0, 1);
    this.camera.aspect = aspect;
    this.camera.fov = 46 + 20 * this.portrait;
    // Keep the closest corners inside the safe area on tall phones.
    this.camera.zoom = Math.min(1, aspect / .55);
    const fraction = Math.min(1, aspect / 1.75);
    for (const sky of this.skies) {
      sky.repeat.x = fraction;
      sky.offset.x = (1 - fraction) * .965;
    }
    this.camera.updateProjectionMatrix();
    this.poseCamera(this.cameraX);
  }

  private checkFrameTime(playing: boolean) {
    // Measure wall time here because the simulation delta is capped at 50 ms.
    const now = playing ? performance.now() : 0;
    const ms = this.lastFrame ? now - this.lastFrame : 0;
    this.lastFrame = now;
    if (ms <= 0 || ms > 250) {
      this.frameCount = 0;
      return;
    }
    // Start with a full 30-frame sample, then smooth new measurements. Allow
    // another full sample after a resize before stepping down again.
    this.rollingMs += (ms - this.rollingMs) / Math.min(++this.frameCount, 30);
    if (this.frameCount < 30 || this.rollingMs <= 42) return;
    const ratio = this.renderer.getPixelRatio();
    if (ratio > .85) {
      this.ratioLimit = Math.max(.85, ratio - .2);
      this.renderer.setPixelRatio(this.ratioLimit);
      this.frameCount = 0;
    }
  }

  private poseCamera(x: number) {
    this.cameraX = x;
    const p = this.portrait;
    this.camera.position.set(x * (.25 - .03 * p) + this.shakeX,
      6.8 + 2.1 * p + this.shakeY, 9.2 + 4.4 * p);
    this.camera.lookAt(x * (.15 - .03 * p), 1.35 + .05 * p, -10.5 + .5 * p);
    // Centre the near edge of the bridge while retaining the follow camera's yaw.
    const offset = -.0134 * x * this.camera.getFilmWidth() * clamp((.65 - this.camera.aspect) * 8, 0, 1);
    if (offset !== this.camera.filmOffset) {
      this.camera.filmOffset = offset;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  private scenery(playerZ: number) {
    this.deck.offset.y = playerZ % 8 / 8;
    this.rails.position.z = playerZ % 8;
    for (let i = 0; i < this.factories.length; ++i) {
      const side = i % 2 ? 1 : -1;
      const { island: p, wheel } = this.factories[i];
      if (wheel) wheel.rotation.z = this.time * .94;
      const phase = (playerZ * .42 + (i < 2 ? 41 : 5) - this.portrait * 5) % 72;
      p.position.set(side * (12.3 - this.portrait * 4.9),
        .19 * Math.sin(this.time * 1.1 + i) + (i % 2 ? .22 : -.1), phase - 59);
      p.scale.setScalar((1 - this.portrait * .35) * Math.min(1, (72 - phase) / 6));
    }
    for (let i = 0; i < this.clouds.length; ++i) {
      const c = this.clouds[i];
      const n = i >> 1;
      const side = i % 2 ? 1 : -1;
      const z = (54 - n * 9 + playerZ * .2 + this.time * .34 + i % 2 * 1.45 + 72) % 72 - 62;
      const y = n % 3 === 2 ? 8.3 : -3.65 + Math.sin(i * 16) * 1.8;
      c.position.set(side * (10.6 + 5.5 * (n % 3) + .94 * Math.sin(.31 * this.time + i)
        - 4.35 * this.portrait), y + .18 * Math.cos(.7 * this.time + i), z);
      c.scale.setScalar((1.04 + n % 2 * .45) * Math.min(1, (10 - z) / 6));
    }
  }

  private shade(x: number, z: number, width: number, depth: number) {
    this.shadows.put(white, x, .012, z, width, depth, 1, -HALF_PI);
  }

  private squad(s: Readonly<CoreState>, dt: number) {
    this.captain.animate(s, dt, this.time);
    if (this.software) this.silhouettes.put(white, s.playerX - .47, .014, -.12, 2.43, 1.53, 1, -HALF_PI);
    this.shade(s.playerX, 0, .94, .67);
    const tip = this.captain.muzzle;
    if (s.muzzleFlashTimer > 0) {
      const size = .4 + 9 * s.muzzleFlashTimer;
      this.stars.put(s.weaponTier < 3 ? 0xffcd69 : cyan, tip.x, tip.y, tip.z, size, size, 1);
    }
    this.droneFlash = Math.max(0, this.droneFlash - dt);
    for (let i = 0; i < this.drones.length; ++i) {
      const drone = this.drones[i];
      drone.visible = i < s.drones;
      if (!drone.visible) continue;
      const side = i % 2 ? 1 : -1;
      const rank = i >> 1;
      const bob = Math.sin(this.time * 4.5 + i * 1.9);
      const wing = s.playerX + side * ((side < 0 ? 1.1 : 1.41) + .63 * rank);
      const x = clamp(wing, -3.92, 3.92);
      const y = 1.08 + rank * .15 + .097 * bob + .2 * Math.abs(wing - x);
      const z = -.08 - .67 * rank - .25 * Math.abs(wing - x);
      drone.position.set(x, y, z);
      drone.rotation.set(.08 * bob, -.14 * side, .12 * bob);
      if (this.software) this.shade(x, z, .81, .59);
      this.glows.put(cyan, x, y - .25, z, .46, .57, 1);
      if (this.droneFlash > 0) {
        const size = .25 + this.droneFlash * 6;
        this.stars.put(0xffdb8c, x, y + .05, z - .38, size, size, 1);
      }
    }
  }

  barrelBadgeScale(distance: number) {
    return clamp((this.camera.position.z + distance) * (this.portrait * .023 + .066), 1.34, 3.35);
  }

  private obstacles(s: Readonly<CoreState>) {
    // Keep each sign in its own slot for the level. Packing only visible
    // signs would repaint the following row on the exact frame of a crossing.
    for (const gate of this.gates) gate.visible = false;
    for (const barrel of this.barrels) barrel.visible = false;
    for (let i = 0; i < s.gateRows.length; ++i) {
      const row = s.gateRows[i];
      const z = s.playerZ - row.z;
      if (row.consumed || z < -51 || z > 0) continue;
      for (let j = 0; j < row.panels.length; ++j) {
        const panel = row.panels[j];
        const left = panel.side === 'right' ? row.splitX : panel.minX;
        const right = panel.side === 'left' ? row.splitX : panel.maxX;
        this.gates[2 * i + j].show(panel, left, right, z);
        this.shade((left + right) / 2, z, right - left + .4, .8);
        if (panel.hitFlashTimer > 0) {
          const pulse = .6 + 6 * panel.hitFlashTimer;
          this.glows.put(ice, (left + right) / 2, 1, z + .11,
            (right - left) * pulse, GATE_HEIGHT * pulse, 1);
        }
      }
    }
    for (let i = 0; i < s.barrels.length; ++i) {
      const b = s.barrels[i];
      const z = s.playerZ - b.z;
      if (b.passed || b.destroyed || z < -46 || z > 0) continue;
      const scale = this.barrelBadgeScale(-z);
      this.barrels[i].show(b, z, scale, this.camera);
      this.shade(b.x - .17, z, 2.3, 1.55);
      this.glows.put(gold, b.x, b.radius + .33, z, 2.66, 2.42, 1);
    }
  }

  private sweepColumn(s: Readonly<CoreState>, dt: number) {
    const boss = s.boss;
    // Bridge the short spaces between bolts of a successful volley.
    this.hitHold = boss?.hitFlashTimer ? .12 : Math.max(0, this.hitHold - dt);
    if (s.level !== 1 || s.onboardingStep !== 2 || s.onboardingSkipped ||
        s.phase !== 'boss_fight' || s.status !== 'playing' || !boss?.aliveCount || this.hitHold) {
      this.focus?.removeAttribute('data-outer');
      return;
    }
    this.focus ??= this.canvas.parentElement?.querySelector<HTMLElement>('#guide .focus') ?? null;
    // Preserve the first side on a tie so aiming toward it never sends
    // the bracket back across the track before its cubes are destroyed.
    let outer = -1, column = 0;
    for (const v of boss.voxels) {
      if (v.alive && Math.abs(v.localX) > outer) {
        outer = Math.abs(v.localX);
        column = v.gx;
      }
    }
    return column;
  }

  private structure(s: Readonly<CoreState>, structure: VoxelStructure, column?: number) {
    const dz = s.playerZ - structure.z;
    const bot = structure.kind === 'boss';
    if (structure.passed || !structure.aliveCount || dz < (bot ? -115 : -77) || dz > 2) return;
    // Keep the opening silhouette readable above the wall, especially in
    // the wider portrait FOV. Return to collision scale before firing range.
    const distant = bot && s.level === 1 ? Math.max(0, -dz - BULLET_MAX_RANGE) : 0;
    const scale = 1 + distant * (.019 + .026 * this.portrait);
    const size = structure.voxelSize * .96 * scale;
    const bob = bot ? .18 + .14 * Math.sin(this.time * 3.9) : 0;
    const recoil = bot ? structure.hitFlashTimer * 2.4 : 0;
    const wave = Math.sin(this.time * 4.7) * (.14 + distant * .014);
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    this.shade(structure.centerX - .18, dz, structure.width * 1.28, structure.depth + 1.8);
    for (let i = 0; i < structure.voxels.length; ++i) {
      const v = structure.voxels[i];
      if (!v.alive) continue;
      const arm = bot && Math.abs(v.localX) > structure.width * .26 && v.localY > structure.height * .32;
      const rise = arm ? wave * Math.sign(v.localX) * (v.localY / structure.height) : 0;
      const x = structure.centerX + v.localX * scale;
      const y = (v.worldY + rise) * scale + bob;
      const z = dz - v.localZ * scale - recoil;
      this.voxels.put(v.hitFlash > 0 ? white : VOXEL_COLORS[v.colorId], x, y, z, size, size, size);
      if (column !== undefined && Math.abs(v.gx - column) <= 1) {
        // Project the animated cubes, including the inner column of the arm.
        const p = this.projected.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
        const pad = 9 + size * .34 * this.height * this.camera.projectionMatrix.elements[5] / -p.z;
        p.applyMatrix4(this.camera.projectionMatrix);
        const px = this.left + (1 + p.x) * this.width * .5;
        const py = this.top + (1 - p.y) * this.height * .5;
        left = Math.min(left, px - pad);
        right = Math.max(right, px + pad);
        top = Math.min(top, py - pad);
        bottom = Math.max(bottom, py + pad);
      }
      if (bot && v.colorId === 7) {
        const glow = size * (2.65 + .26 * Math.sin(this.time * 7));
        this.glows.put(cyan, x, y, z + size * .58, glow, glow, 1);
        this.stars.put(ice, x, y, z + size * .6, size, size, 1);
      }
      if (s.weaponTier === 4 && Math.abs(x - s.playerX) < LASER_WIDTH + structure.voxelSize * .5 &&
          (v.worldZ < this.laserZ || (v.worldZ === this.laserZ &&
           Math.abs(y - PLAYER_FIRE_Y) < Math.abs(this.laserY - PLAYER_FIRE_Y)))) {
        this.laserX = x;
        this.laserZ = v.worldZ;
        this.laserY = y;
      }
    }
    if (this.focus && left < right) {
      this.focus.toggleAttribute('data-outer', true);
      this.focus.style.setProperty('--arm-position', `translate(${Math.round(left)}px,${Math.round(top)}px)`);
      this.focus.style.setProperty('--arm-width', `${Math.ceil(right - left)}px`);
      this.focus.style.setProperty('--arm-height', `${Math.ceil(bottom - top)}px`);
    }
  }

  private laser(s: Readonly<CoreState>) {
    const start = this.captain.muzzle;
    for (let i = 0; i < s.gateRows.length; ++i) {
      const row = s.gateRows[i];
      if (row.consumed || row.z < s.playerZ || row.z >= this.laserZ) continue;
      for (let j = 0; j < row.panels.length; ++j) {
        const p = row.panels[j];
        if (s.playerX >= p.minX - LASER_WIDTH && s.playerX <= p.maxX + LASER_WIDTH) {
          this.laserX = clamp(s.playerX, p.minX, p.maxX);
          this.laserZ = row.z;
          this.laserY = PLAYER_FIRE_Y;
        }
      }
    }
    for (let i = 0; i < s.barrels.length; ++i) {
      const b = s.barrels[i];
      if (!b.passed && !b.destroyed && b.z >= s.playerZ && b.z < this.laserZ && Math.abs(b.x - s.playerX) < b.radius + LASER_WIDTH) {
        this.laserX = b.x;
        this.laserZ = b.z;
        this.laserY = b.radius;
      }
    }
    const z = s.playerZ - this.laserZ;
    if (z >= start.z) return;
    const dx = this.laserX - start.x, dy = this.laserY - start.y, dz = z - start.z;
    const length = Math.hypot(dx, dy, dz);
    const rx = Math.atan2(dy, -dz), ry = -Math.asin(dx / length);
    const pulse = .93 + .09 * Math.sin(this.time * 48);
    for (let i = 0; i < PRISM.length; ++i) {
      const offset = (i - 2.5) * .065 * pulse;
      this.rays.put(PRISM[i], start.x + dx / 2 + offset, start.y + dy / 2, start.z + dz / 2,
        .075 * pulse, .085, length, rx, ry);
    }
    this.rays.put(white, start.x + dx / 2, start.y + dy / 2 + .022, start.z + dz / 2,
      .126, .1, length, rx, ry);
    this.stars.put(ice, this.laserX, this.laserY, z + .28, 1.75, 1.75, 1);
    this.glows.put(cyan, start.x, start.y, start.z, 1.65, 1.65, 1);
  }

  private bullets(s: Readonly<CoreState>) {
    const muzzle = this.captain.muzzle;
    for (let i = 0; i < s.projectiles.length; ++i) {
      const b = s.projectiles[i];
      const z = s.playerZ - b.z;
      const color = b.fromDrone ? cyan : b.tier === 1 ? lemon : b.tier === 2 ? 0xff9842
        : b.tier === 3 ? 0x69f4ff : PRISM[b.id % PRISM.length];
      const width = b.fromDrone ? .072 : b.tier === 4 ? .19 : .117;
      const length = b.fromDrone ? .68 : b.tier === 4 ? 1.68 : 1.08;
      // Blend from the off-centre weapon to the simulated lane over the first few metres.
      const near = b.fromDrone ? 0 : clamp((6 + z) / 5, 0, 1);
      const x = b.x + near * (muzzle.x - s.playerX);
      const y = b.y + near * (muzzle.y - b.y);
      const depth = b.fromDrone ? z : Math.min(z, muzzle.z);
      this.shots.put(color, x, y, depth, width, width, length, 0, -Math.atan2(b.vx, b.vz));
      const tail = depth + length * .5;
      const tailX = x - (b.vx / b.vz) * length * .5;
      this.glows.put(color, tailX, y, tail, width * 6.6, length * 1.12, 1);
      this.glows.put(white, tailX, y, tail + .04, width * 3.6, width * 3.6, 1);
    }
    if (s.weaponTier === 4 && this.laserLife > 0) this.laser(s);
  }

  private popup(map: Texture, x: number, y: number, z: number, small = false, reward = false) {
    // Dense volleys recycle the oldest ticks without erasing a reward or a flip.
    if (small) {
      this.callouts[this.nextTick].start(map, x, y, z, true, reward);
      this.nextTick = (this.nextTick + 1) % TICK_SLOTS;
    } else {
      this.callouts[this.nextCallout].start(map, x, y, z, false, reward);
      if (++this.nextCallout === this.callouts.length) this.nextCallout = TICK_SLOTS;
    }
  }

  private impact(x: number, y: number, z: number, size: number, tint = ice) {
    const flash = this.impacts[this.nextImpact];
    this.nextImpact = (this.nextImpact + 1) % this.impacts.length;
    flash.x = x;
    flash.y = y;
    flash.z = z;
    flash.size = size;
    flash.tint = tint;
    flash.life = .14;
    this.hitFlashes++;
  }

  handleEvents(events: GameEvent[], state: Readonly<CoreState>): void {
    let voxelHits = 0;
    for (let i = 0; i < events.length; ++i) {
      const e = events[i];
      switch (e.type) {
        case 'shot_fired':
          if (e.fromDrone) this.droneFlash = .095;
          else {
            this.captain.fire();
            if (e.tier === 4) this.laserLife = .17;
          }
          break;
        case 'gate_tick': {
          const offset = this.nextTick % 2 ? .75 : -.75;
          this.popup(this.popups.tick, clamp(e.x, -2.8, 2.8) + offset, 3.65, e.z, true);
          this.impact(e.x, PLAYER_FIRE_Y, e.z, 1.68);
          this.debris.burst(e.x, PLAYER_FIRE_Y, e.z, white, 4, .064, true);
          this.debris.burst(e.x, PLAYER_FIRE_Y, e.z, cyan, 3, .082, true);
          break;
        }
        case 'gate_flipped':
          this.impulse = Math.max(this.impulse, .16);
          this.popup(this.popups.flip, clamp(e.x, -2.4, 2.4), 4.4, e.z);
          this.impact(e.x, 1.18, e.z, 3.4);
          this.debris.burst(e.x, 1.18, e.z, cyan, 20, .11, true);
          this.debris.burst(e.x, 1.18, e.z, gold, 14, .088, true);
          this.debris.burst(e.x, 1.18, e.z, white, 14, .07, true);
          break;
        case 'barrel_hit':
          this.impact(e.x, .73, e.z - .44, 1.95, 0xffefaf);
          this.debris.burst(e.x, .8, e.z - .52, gold, 7, .085, true);
          this.debris.burst(e.x, .8, e.z - .52, white, 3, .052, true);
          break;
        case 'barrel_destroyed':
          this.impulse = Math.max(this.impulse, .20);
          this.impact(e.x, .86, e.z, 3.8, 0xffde78);
          this.debris.burst(e.x, .62, e.z, gold, 22, .27);
          this.debris.burst(e.x, .9, e.z, blue, 9, .22);
          this.debris.burst(e.x, .75, e.z, white, 14, .105, true);
          if (e.reward === 'drones_3' || e.reward === 'power_10') this.popup(this.popups[e.reward], e.x, 3.85, e.z, false, true);
          break;
        case 'weapon_evolved': {
          this.captain.evolve();
          // The core emits the source barrel immediately before its evolution.
          const barrel = events[i - 1];
          if (barrel?.type === 'barrel_destroyed') this.popup(this.popups.upgrade, barrel.x, 3.85, barrel.z, false, true);
          break;
        }
        case 'voxel_hit':
        case 'voxel_destroyed': {
          const y = e.y + (e.isBoss ? .18 + .14 * Math.sin(this.time * 3.9) : 0);
          this.impulse = Math.max(this.impulse, .045 + .015 * Math.min(3, voxelHits++));
          this.impact(e.x, y, e.z, e.type === 'voxel_destroyed' ? 1.85 : 1.3, white);
          if (e.type === 'voxel_destroyed') {
            this.debris.burst(e.x, y, e.z, VOXEL_COLORS[e.colorId], this.software ? 2 : 3, .29);
            this.debris.burst(e.x, y, e.z - .16, e.isBoss ? lemon : ice, this.software ? 2 : 3, .055, true);
          }
          break;
        }
        case 'wall_impact':
          this.impulse = Math.max(this.impulse, .24);
          this.impact(e.x, 1.1, e.z, 2.8, 0xffceb1);
          break;
        case 'boss_defeated': {
          this.impulse = .38;
          // In Endless the core has already switched to the next wave.
          const z = state.mode === 'endless' ? state.playerZ + 9 : e.z;
          const width = state.boss?.width ?? 6;
          // Spread the blast across the silhouette even on a static result screen.
          for (let j = 0; j < VOXEL_COLORS.length; ++j) {
            const x = e.x + width * (j / (VOXEL_COLORS.length - 1) - .5);
            const y = 1.9 + Math.random() * 3;
            const tint = VOXEL_COLORS[j];
            this.impact(x, y, z, 3.2, tint);
            this.debris.burst(x, y, z, tint, this.software ? 30 : 42, .37, false, 1.65);
            this.debris.burst(x, y, z, tint, this.software ? 10 : 14, .13, true, 1.9);
          }
          break;
        }
      }
    }
  }

  render(state: Readonly<CoreState>, dt: number): void {
    // Leave space for the title controls without resizing the canvas on Play.
    const { width: w, height: h, camera } = this;
    if (state.status === 'title' && camera.aspect >= 1.15) {
      if (!camera.view?.enabled || camera.view.fullWidth !== w || camera.view.fullHeight !== h) {
        // The old 137%-wide shot put its center 18.5% to the right.
        camera.setViewOffset(w, h, -Math.round(w * .185), 0, w, h);
      }
    } else if (camera.view?.enabled) {
      camera.clearViewOffset();
    }
    dt = state.status === 'paused' || state.rulesModalOpen ? 0 : clamp(dt, 0, .05);
    if (!this.software) this.checkFrameTime(state.status === 'playing' && dt > 0);
    const sky = state.chapter - 1;
    if (this.scene.background !== this.skies[sky]) {
      this.scene.background = this.skies[sky];
      this.fog.color.set(SKY_THEMES[sky].horizon);
    }
    this.time += dt;
    // Apply new impulses at full strength, independent of the preceding frame length.
    this.shake = Math.max(this.impulse, this.shake * Math.exp(-11 * dt));
    this.impulse = 0;
    this.shakeX = Math.sin(this.time * 119) * this.shake;
    this.shakeY = Math.cos(this.time * 97) * this.shake * .71;
    this.poseCamera(state.playerX);
    this.scenery(state.playerZ);
    this.glows.count = this.stars.count = this.shadows.count = this.silhouettes.count = 0;
    this.shots.count = this.rays.count = this.voxels.count = 0;
    this.laserLife = Math.max(0, this.laserLife - dt);
    this.laserX = state.playerX;
    this.laserZ = state.playerZ + BULLET_MAX_RANGE;
    this.laserY = PLAYER_FIRE_Y;
    this.squad(state, dt);
    this.obstacles(state);
    for (let i = 0; i < state.walls.length; ++i) this.structure(state, state.walls[i]);
    const column = this.sweepColumn(state, dt);
    if (state.boss) this.structure(state, state.boss, column);
    this.bullets(state);
    for (let i = 0; i < this.impacts.length; ++i) {
      const flash = this.impacts[i];
      if (flash.life <= 0) continue;
      const size = flash.size * flash.life / .14;
      const z = state.playerZ - flash.z + .34;
      this.stars.put(white, flash.x, flash.y, z, size, size, 1);
      this.glows.put(flash.tint, flash.x, flash.y, z, size * 1.3, size, 1);
      flash.life -= dt;
    }
    this.glows.upload();
    this.stars.upload();
    this.shadows.upload();
    this.silhouettes.upload();
    this.shots.upload();
    this.rays.upload();
    this.voxels.upload();
    this.debris.update(dt, state.playerZ);
    for (let i = 0; i < this.callouts.length; ++i) this.callouts[i].update(dt, state, this.camera);
    for (let i = 0; i < TICK_SLOTS; ++i) {
      const tick = this.callouts[i];
      for (let j = 0; tick.label.visible && j < this.callouts.length; ++j) {
        if (i !== j) tick.yieldTo(this.callouts[j]);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  worldToScreen(worldX: number, worldY: number, worldZ: number, playerZ: number) {
    const p = this.projected.set(worldX, worldY, playerZ - worldZ).project(this.camera);
    return {
      x: this.left + (1 + p.x) * this.width * .5,
      y: this.top + (1 - p.y) * this.height * .5,
      visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1,
    };
  }

  getInteractiveTargets(state: Readonly<CoreState>): InteractiveTarget[] {
    if (state.playerX !== this.cameraX) this.poseCamera(state.playerX);
    const targets: InteractiveTarget[] = [];
    const add = (id: string, label: string, x: number, y: number, z: number, size: number) => {
      if (z < state.playerZ || z - state.playerZ > 46) return;
      const p = this.worldToScreen(x, y, z, state.playerZ);
      if (!p.visible) return;
      const radius = Math.abs(this.worldToScreen(x + size, y, z, state.playerZ).x - p.x);
      targets.push({ id, label, x: p.x, y: p.y, radius: Math.max(12, radius) });
    };
    for (const gate of state.gateRows) {
      if (gate.consumed) continue;
      for (const p of gate.panels) {
        add(p.id, valueOf(p), (p.minX + p.maxX) / 2, GATE_HEIGHT / 2, gate.z, .9);
      }
    }
    for (const b of state.barrels) {
      if (!b.passed && !b.destroyed) add(b.id, b.label, b.x, b.radius, b.z, b.radius);
    }
    const aim = (w: VoxelStructure) => {
      if (w.passed || !w.aliveCount) return;
      let best = Infinity;
      let x = 0, y = 0;
      for (const v of w.voxels) {
        if (!v.alive) continue;
        const distance = Math.abs(v.localX) + Math.abs(v.worldY - w.height * .45);
        if (distance < best) {
          best = distance;
          x = v.worldX;
          y = v.worldY;
        }
      }
      add(w.id, w.name, x, y, w.z, .95);
    };
    for (const w of state.walls) aim(w);
    if (state.boss) aim(state.boss);
    return targets.sort((a, b) => b.y - a.y);
  }

  getJuiceStats() {
    return {
      activeDebris: this.debris.activeCount, peakDebris: this.debris.peakCount,
      debrisCapacity: this.debris.capacity, activeShots: this.shots.count,
      shotCapacity: this.shots.instanceMatrix.count, hitFlashes: this.hitFlashes,
      shakeMagnitude: this.shake,
    };
  }

  clearEffects(): void {
    this.hitHold = 0;
    this.focus?.removeAttribute('data-outer');
    this.debris.clear();
    this.captain.reset();
    this.time = 0;
    this.hitFlashes = this.shots.count = 0;
    this.impulse = this.shake = this.shakeX = this.shakeY = this.laserLife = this.droneFlash = 0;
    // The first guide projection runs before the first playing render.
    if (this.camera.view?.enabled) this.camera.clearViewOffset();
    this.poseCamera(0);
    this.nextCallout = TICK_SLOTS;
    this.nextTick = this.nextImpact = 0;
    for (const flash of this.impacts) flash.life = 0;
    for (const popup of this.callouts) {
      popup.life = 0;
      popup.label.visible = false;
    }
  }

  dispose(): void {
    this.canvas.parentElement?.classList.remove('software');
    this.focus?.removeAttribute('data-outer');
    this.overlayStyles.remove();
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    const maps = new Set<Texture>([this.deck, this.drum, ...Object.values(this.glass), ...Object.values(this.popups), ...this.skies]);
    this.scene.traverse(node => {
      if (!(node instanceof Mesh)) return;
      if (node instanceof InstancedMesh) node.dispose();
      geometries.add(node.geometry);
      materials.add(node.material);
      if (node.material.map) maps.add(node.material.map);
    });
    for (const map of maps) map.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.scene.clear();
    this.sun.shadow.dispose();
    this.renderer.dispose();
  }
}
