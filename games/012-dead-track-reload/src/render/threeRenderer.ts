import {
  AdditiveBlending, BackSide, Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color,
  CylinderGeometry, DynamicDrawUsage, Euler, Float32BufferAttribute, Fog, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh,
  DirectionalLight, HemisphereLight, InterleavedBuffer, InterleavedBufferAttribute, LinearFilter,
  LinearSRGBColorSpace, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Uint16BufferAttribute,
  MeshLambertMaterial, NormalBlending,
  PerspectiveCamera, PlaneGeometry, Quaternion, RepeatWrapping, RingGeometry,
  Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import { bossTarget } from '../core/simulation';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  LANE_WIDTH, WEAPON_BADGE_LABELS, type ChapterId, type CoreState, type LaneIndex, type SimEvent,
  type TrackEntity, type WeaponTier,
} from '../core/types';

const PI = Math.PI, HALF = PI / 2, TAU = 2 * PI;
const sides = [-1, 1];
const FOG_START = 36;
const SCENERY_FAR = 92;
const TARGET_FAR = 89;
const SOFTWARE_FAR = 74, ENTITY_FAR = 72, LANDMARK_FAR = 85;
// These indices identify terrain materials in both the live and baked canyon.
const themes = {
  1: {
    sky: ['#4AA4E6', '#9AD5F7', '#FFE4A3', '#fffdf0', '#d6ecfb'], fog: 0xf5d6a0, sand: 0xe4b474,
    cliff: [0xbc5731, 0xd96b38, 0xe8854b, 0xc95c33, 0xf5b16d],
    mesa: [0xb84e24, 0xce6136, 0xd96b38, 0xe57744, 0xf9a45f],
    far: [0xd96b38, 0xdb783f], rocks: [0xb55631, 0xda7945, 0xcd7747, 0xf2b877],
    cactus: [0x528536, 0x5b9a3a, 0x88b83e, 0xb3cf51], fence: [0x814427, 0xe9af68, 0xb6703e],
    grass: [0xc5a03a, 0x979034],
  },
  2: {
    sky: ['#3B9ED8', '#7adeef', '#FFE8B5', '#fffdec', '#b9e8ed'], fog: 0xffe8b5, sand: 0xecc788,
    cliff: [0xa35c24, 0xc97a2b, 0xdf9b42, 0xb86c2a, 0xffca70],
    mesa: [0x9a551c, 0xb16a27, 0xc97a2b, 0xdf9b42, 0xf3b65d],
    far: [0xc97a2b, 0xd38a36], rocks: [0x985525, 0xd89137, 0xae6431, 0xffd380],
    cactus: [0x47705b, 0x669679, 0x98bb7b, 0xc3d89a], fence: [0x82451c, 0xffcf85, 0xa36434],
    grass: [0xbaa857, 0x939554],
  },
  3: {
    sky: ['#5C6BC0', '#F48FB1', '#FFB74D', '#ffdbc6', '#e0848d'], fog: 0xffcc80, sand: 0xd69a62,
    cliff: [0x8e3020, 0xb6422c, 0xd65b3a, 0xa34128, 0xff9f4f],
    mesa: [0x7f261a, 0x983422, 0xb6422c, 0xd65b3a, 0xf78048],
    far: [0xb6422c, 0xc85137], rocks: [0x862f25, 0xce5333, 0xad4b36, 0xfaa760],
    cactus: [0x395144, 0x577540, 0x91a540, 0xdcbc5a], fence: [0x642f29, 0xffaf54, 0x995334],
    grass: [0xe29942, 0xb26535],
  },
  4: {
    sky: ['#374A7A', '#E8824E', '#FFD580', '#ffc580', '#bd6863'], fog: 0xffd580, sand: 0xb88d63,
    cliff: [0x373443, 0x4a4656, 0x615b6e, 0x483e48, 0xe89a48],
    mesa: [0x2e2b38, 0x423e50, 0x4a4656, 0x615b6e, 0xe89a48],
    far: [0x4a4656, 0x615b6e], rocks: [0x34303d, 0x62576a, 0x534454, 0xe89a48],
    cactus: [0x24383b, 0x3a6058, 0x779353, 0xe4b45b], fence: [0x463036, 0xf8ad4c, 0x764635],
    grass: [0xd49342, 0x955532],
  },
} as const;
type Terrain = Exclude<keyof typeof themes[1], 'sky' | 'fog' | 'sand'>;
const hex = (color: number) => '#' + color.toString(16).padStart(6, '0');
const bandEdges = [.24, .54, .81, .94, 1];
const branches = [0, -1, 1];
const twin = [-.28, .28], triple = [-.42, 0, .42], rotary = [-.5, -.18, .18, .5];
const ports = [twin, twin, triple, rotary, [-.48, .48]];
const barrelEnds = [0, 1.03, 1.35, 1.14, 1.49];
const axles = [-1.13, 1.08];
const rollBars = [.461, -.725];
const drumRibs = [.086, .494, 1.415, 1.874];
const barricadeRails = [.611, 1.372];
const ink = 0x241f2b, tire = 0x1f2937, iron = 0x465368, steel = 0x9daec1;
const chrome = 0xe3eef8, gold = 0xfacc15, brass = 0xd78726, white = 0xfffbe2;
const cyan = 0x52faff, lime = 0x92ff77, red = 0xdc2626;
const laneX = (lane: number) => (lane - 1) * LANE_WIDTH;
const entityX = (e: TrackEntity) => (e.visualLaneX ?? e.lane - 1) * LANE_WIDTH + (e.subX ?? 0);
const isGate = (e: TrackEntity) => e.kind === 'evo_gate' || e.kind === 'penalty_gate';
const pulse = (t: number) => .5 + .5 * Math.sin(t * TAU * 4);
const targetHeight = (e: TrackEntity) => e.kind === 'boss' ? 3.68 : isGate(e) ? 2.03 :
  e.kind === 'brute' ? 2.1 : e.kind === 'crystal' ? 1.72 : e.kind === 'zombie' ? 1.3 : 1.06;
function tutorialTarget(state: Readonly<CoreState>) {
  const id = state.tutorial.targetEntityId;
  if (id !== null) for (const e of state.entities) if (e.id === id && e.alive) return e;
  return null;
}
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const wrap = (v: number, size: number) => ((v % size) + size) % size;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function seed(n: number) {
  const v = Math.sin(n * 17.347 + 13.8) * 49312.837;
  return v - Math.floor(v);
}

type Brush = CanvasRenderingContext2D;
function paint(w: number, h: number, draw: (c: Brush) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // Three uploads each procedural canvas immediately. Rasterize it in CPU
  // memory to avoid an extra GPU readback during initial texture creation.
  draw(canvas.getContext('2d', { willReadFrequently: true })!);
  const map = new CanvasTexture(canvas);
  // Preserve canvas palette bytes without decoding and re-encoding every pixel.
  map.colorSpace = LinearSRGBColorSpace;
  map.anisotropy = w === 256 ? 4 : 1;
  return map;
}

function drawSky(c: Brush, colors: readonly string[]) {
  const sky = c.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, colors[0]);
  sky.addColorStop(.56, colors[1]);
  sky.addColorStop(1, colors[2]);
  c.fillStyle = sky;
  c.fillRect(0, 0, 2048, 768);
  for (let i = 0; i < 14; i++) {
    c.save();
    c.translate(80 + (i % 7) * 300 + (i > 6 ? 97 : 0), 65 + (i > 6 ? 85 : 0) + seed(i) * 35);
    const size = (.6 + .55 * seed(i + 4)) * (i > 6 ? .55 : 1);
    c.scale(size, size);
    // Slightly offset cool underpainting, scalloped highlights and a flat cloud base.
    for (let j = 0; j < 2; j++) {
      c.fillStyle = j ? colors[3] : colors[4];
      c.beginPath();
      for (const [x, r] of [[-65, 20], [-32, 37], [4, 52], [46, 29], [77, 15]]) {
        c.moveTo(x + r, 0);
        c.arc(x, 0, r * (.93 + .17 * seed(i + x)), PI, TAU);
      }
      c.ellipse(0, -1, 110, 7, 0, 0, TAU);
      c.fill();
      c.translate(5, -8);
      c.scale(.94, 1);
    }
    c.restore();
  }
}

function groundTexture(road: boolean) {
  const map = paint(1024, 1024, c => {
    c.fillStyle = road ? '#51535B' : '#E4B474';
    c.fillRect(0, 0, 1024, 1024);
    if (road) {
      const light = c.createLinearGradient(0, 0, 1024, 0);
      for (let i = 0; i <= 12; i++) {
        light.addColorStop(i / 12, 'rgba(232,172,108,' + (i % 2 ? .16 : .25) + ')');
      }
      c.fillStyle = light;
      c.fillRect(0, 0, 1024, 1024);
    }
    // Repeat fine grain as a tile instead of issuing 24k individual draws.
    const tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    const grain = tile.getContext('2d')!;
    for (let i = 0; i < 375; i++) {
      grain.fillStyle = i % 2 ? 'rgba(44,18,24,.085)' : 'rgba(255,233,174,.11)';
      grain.fillRect(seed(i) * 128, seed(i + 55) * 128, 2, 2);
    }
    c.fillStyle = c.createPattern(tile, 'repeat')!;
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = i % 2 ? 'rgba(44,18,24,.085)' : 'rgba(255,233,174,.11)';
      c.fillRect(seed(i) * 1024, seed(i + 55) * 1024,
        seed(i + 3) * (road ? 5 : 26), seed(i + 7) * (road ? 90 : 7));
    }
    if (road) {
      c.fillStyle = '#fff8e2';
      for (const side of sides) {
        c.fillRect(504 + side * 476, 0, 16, 1024);
        const x = 512 + side * LANE_WIDTH / 2 * 1024 / 10.4;
        c.fillRect(x - 10, 0, 20, 462);
      }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 2;
  return map;
}

function glowTexture() {
  return paint(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, a] of [[0, 1], [.27, .58], [.6, .17], [1, 0]]) {
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')');
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

// Hand-drawn single-stroke capitals. Empty fontconfig installations are common
// on headless kiosks, so the track signs require no OS font at all.
const letters: Record<string, string> = {
  A: 'M0 59 L15 1 H23 L38 59 M7 40 H31', B: 'M0 0 V59 H22 Q39 59 38 43 Q38 30 22 29 H0 H22 Q36 29 36 15 Q36 0 22 0 Z',
  C: 'M37 12 Q36 0 19 0 Q0 0 0 18 V41 Q0 59 19 59 Q36 59 37 47',
  D: 'M0 0 V59 H18 Q38 59 38 38 V21 Q38 0 18 0 Z', E: 'M36 0 H0 V59 H36 M0 29 H29',
  F: 'M36 0 H0 V59 M0 29 H29', G: 'M36 10 Q33 0 18 0 Q0 0 0 17 V42 Q0 59 19 59 Q37 59 37 43 V32 H23',
  H: 'M0 0 V59 M0 29 H37 M37 0 V59', I: 'M6 0 H31 M19 0 V59 M6 59 H31',
  K: 'M0 0 V59 M36 0 L0 35 M13 22 L37 59', L: 'M0 0 V59 H36',
  M: 'M0 59 V0 L19 35 L38 0 V59', N: 'M0 59 V0 L38 59 V0',
  O: 'M0 18 Q0 0 19 0 Q38 0 38 18 V41 Q38 59 19 59 Q0 59 0 41 Z',
  P: 'M0 59 V0 H21 Q38 0 38 18 Q38 36 21 36 H0',
  R: 'M0 59 V0 H21 Q38 0 38 17 Q38 33 21 33 H0 M18 33 L38 59',
  S: 'M36 9 Q34 0 18 0 Q0 0 0 14 Q0 25 18 29 Q38 33 38 45 Q38 59 18 59 Q4 59 0 50',
  T: 'M0 0 H38 M19 0 V59', U: 'M0 0 V42 Q0 59 19 59 Q38 59 38 42 V0',
  V: 'M0 0 L19 59 L38 0', Y: 'M0 0 L19 31 L38 0 M19 31 V59',
  Z: 'M0 0 H38 L0 59 H38', W: 'M0 0 L5 59 L19 31 L33 59 L38 0', X: 'M0 0 L38 59 M38 0 L0 59',
  '0': 'M0 18 Q0 0 19 0 Q38 0 38 18 V41 Q38 59 19 59 Q0 59 0 41 Z M5 50 L32 9',
  '1': 'M4 12 L21 0 V59 M6 59 H36', '2': 'M0 12 Q3 0 19 0 Q38 0 38 15 Q38 25 18 39 L0 53 V59 H38',
  '3': 'M0 5 Q6 0 19 0 Q37 0 37 14 Q37 29 19 29 H12 H19 Q38 29 38 44 Q38 59 19 59 Q6 59 0 54',
  '4': 'M31 59 V0 H24 L0 37 V42 H38', '5': 'M37 0 H3 L0 27 H19 Q38 27 38 43 Q38 59 19 59 Q6 59 0 53',
  '6': 'M36 5 Q30 0 19 0 Q0 0 0 24 V43 Q0 59 19 59 Q38 59 38 43 Q38 27 19 27 H0',
  '7': 'M0 0 H38 L11 59', '8': 'M19 29 Q1 29 1 14 Q1 0 19 0 Q37 0 37 14 Q37 29 19 29 Q0 29 0 44 Q0 59 19 59 Q38 59 38 44 Q38 29 19 29',
  '9': 'M1 54 Q7 59 19 59 Q38 59 38 35 V16 Q38 0 19 0 Q0 0 0 16 Q0 32 19 32 H38',
  '-': 'M0 29 H38', '.': 'M19 56 V59', '/': 'M3 61 L35 -2', '+': 'M0 29 H38 M19 8 V50', '·': 'M19 29 V30',
  '!': 'M19 0 V35 M19 56 V59', x: 'M3 20 L35 58 M3 58 L35 20',
};

function signTexture(text: string, style: 'finish' | 'gate' | 'callout', color: number) {
  const w = Math.max(240, text.length * 54), h = 126;
  // Rasterize the vector outlines close to the displayed size so bilinear
  // sampling keeps their edges smooth without blurring narrow counters.
  const scale = style === 'callout' ? .5 : style === 'gate' ? .7 : 1;
  return paint(w * scale, h * scale, c => {
    c.scale(scale, scale);
    const gate = style === 'gate';
    if (gate) {
      c.fillStyle = text[0] === '-' ? '#ff3046' : '#38dfff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = text[0] === '-' ? '#710b22' : '#082348';
      c.fillRect(9, 9, w - 18, h - 18);
    } else if (style === 'finish') {
      c.fillStyle = '#5a2a21';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffcf64';
      c.fillRect(5, 5, w - 10, h - 10);
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#fb7643');
      bg.addColorStop(1, '#aa2b2a');
      c.fillStyle = bg;
      c.fillRect(11, 11, w - 22, h - 22);
    }
    const path = new Path2D();
    let cursor = 0;
    for (const letter of text) {
      if (letters[letter]) path.addPath(new Path2D(letters[letter]), new DOMMatrix().translate(cursor, 0));
      cursor += letter === ' ' ? 31 : gate ? 65 : 60;
    }
    c.translate(gate ? 26 : 33, 28);
    c.scale(gate ? (w-52)/(cursor-27) : (w-66)/(cursor-22), gate ? 1.18 : 1.13);
    if (!gate) c.transform(1, 0, -.043, 1, 1, 0);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = gate ? '#020617' : '#291e26';
    c.lineWidth = style === 'callout' ? 29 : 24;
    c.translate(0, 4); c.stroke(path); c.translate(0, -4); c.stroke(path);
    c.strokeStyle = hex(color);
    c.lineWidth = gate ? 16 : 14;
    c.stroke(path);
  });
}

const symbols = ['fire', 'stripes', 'chevron', 'flag', 'curtain', 'star', 'shift', 'beacon',
  'reticle', 'wave', 'runway', 'danger', 'halo', 'pointer', 'crack', 'tracer'] as const;
function symbolTexture(kind: typeof symbols[number]) {
  return paint(256, 256, c => {
    switch (kind) {
      case 'fire':
        c.lineJoin = 'round';
        c.lineWidth = 15;
        c.strokeStyle = '#401e21';
        c.fillStyle = '#ffdf36';
        c.beginPath();
        c.moveTo(128, 18); c.lineTo(241, 227); c.lineTo(15, 227);
        c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#53201b';
        c.fill(new Path2D('M125 202 Q70 189 98 133 L111 158 Q132 134 121 84 Q163 113 145 149 L163 131 Q186 187 125 202'));
        break;
      case 'runway': {
        const strip = c.createLinearGradient(0, 0, 256, 0);
        for (const [x, color] of [[0, '#13eb8d00'], [.05, '#14ff98'], [.075, '#fffcb5'],
          [.106, '#ffbd12'], [.16, '#22d584'], [.5, '#008d6acf']] as const) {
          strip.addColorStop(x, color);
          strip.addColorStop(1-x, color);
        }
        c.fillStyle = strip; c.fillRect(0, 0, 256, 256);
        break;
      }
      case 'danger': {
        c.fillStyle = '#ba0a2d'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#ff5b1d';
        for (let y = -128; y < 256; y += 128) {
          c.beginPath(); c.moveTo(0, y); c.lineTo(256, y+64);
          c.lineTo(256, y+126); c.lineTo(0, y+62); c.fill();
        }
        c.fillStyle = '#ffa132'; c.fillRect(0, 0, 8, 256); c.fillRect(248, 0, 8, 256);
        break;
      }
      case 'halo': {
        const ring = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        ring.addColorStop(.64, '#ffffff00'); ring.addColorStop(.83, '#ffffff6a');
        ring.addColorStop(.85, '#fff'); ring.addColorStop(.913, '#fff');
        ring.addColorStop(1, '#ffffff00');
        c.fillStyle = ring; c.fillRect(0, 0, 256, 256);
        break;
      }
      case 'pointer': {
        const arrow = new Path2D('M18 52 H238 L128 225 Z');
        c.lineJoin = 'round'; c.lineWidth = 31; c.strokeStyle = '#54250c'; c.stroke(arrow);
        c.fillStyle = '#ffb800'; c.fill(arrow);
        c.lineWidth = 14; c.strokeStyle = '#fff9a7'; c.stroke(arrow);
        c.fillStyle = '#fff'; c.fill(new Path2D('M76 83 H180 L128 157 Z'));
        break;
      }
      case 'crack': {
        const path = new Path2D('M91 0 L159 66 L113 120 L174 146 L132 177 L166 256 M113 120 L71 103 L0 155 M174 146 L187 90 L256 65');
        c.strokeStyle = '#451c11'; c.lineWidth = 21; c.stroke(path);
        c.strokeStyle = '#fff5a8'; c.lineWidth = 6; c.stroke(path);
        break;
      }
      case 'tracer': {
        // Narrow hot core, soft corona and tapered tail in a single draw.
        const stripe = c.createLinearGradient(0, 0, 256, 0);
        for (const [x, color] of [[0, '#ffffff00'], [.32, '#ffffff77'], [.41, '#fff']] as const) {
          stripe.addColorStop(x, color); stripe.addColorStop(1-x, color);
        }
        c.fillStyle = stripe;
        c.beginPath(); c.moveTo(128, 256); c.lineTo(0, 48);
        c.quadraticCurveTo(128, -48, 256, 48); c.fill();
        break;
      }
      case 'stripes':
        c.fillStyle = '#18181B'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#FACC15';
        c.transform(1, 0, -.14, 1, 0, 0);
        for (let x = 0; x < 320; x += 64) c.fillRect(x, 0, 34, 256);
        break;
      case 'chevron':
        c.fillStyle = 'white';
        c.fill(new Path2D('M6 136 L128 12 L250 136 V235 L128 111 L6 235 Z'));
        break;
      case 'shift': {
        const arrow = new Path2D('M18 28 H83 L166 128 L83 228 H18 L96 128 Z M110 28 H166 L244 128 L166 228 H110 L190 128 Z');
        c.lineJoin = 'round';
        c.lineWidth = 21; c.strokeStyle = '#451e0e'; c.stroke(arrow);
        c.fillStyle = '#ffae00'; c.fill(arrow);
        c.lineWidth = 8; c.strokeStyle = '#fff878'; c.stroke(arrow);
        break;
      }
      case 'beacon': {
        const stripe = c.createLinearGradient(0, 0, 256, 0);
        for (const [x, color] of [[0, '#ff830000'], [.08, '#ff9d00ae'], [.11, '#fff39e'],
          [.15, '#ffcc00'], [.17, '#ffad004d'], [.5, '#ffc4002d']] as const) {
          stripe.addColorStop(x, color);
          stripe.addColorStop(1-x, color);
        }
        c.fillStyle = stripe; c.fillRect(0, 0, 256, 256);
        break;
      }
      case 'reticle':
        c.translate(128, 128);
        c.beginPath();
        c.arc(0, 0, 82, 0, TAU);
        for (let i = 0; i < 4; i++) {
          c.moveTo(38, 0); c.lineTo(123, 0); c.rotate(HALF);
        }
        c.lineWidth = 33; c.strokeStyle = '#803116'; c.stroke();
        c.lineWidth = 21; c.strokeStyle = '#ffdb18'; c.stroke();
        c.lineWidth = 7; c.strokeStyle = '#fffbc7'; c.stroke();
        c.fillStyle = '#fff8af'; c.fillRect(-14, -14, 28, 28);
        break;
      case 'wave': {
        const wave = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        wave.addColorStop(.65, '#ec103500'); wave.addColorStop(.84, '#ff173c');
        wave.addColorStop(.89, '#ffac00'); wave.addColorStop(.93, '#fff4a1');
        wave.addColorStop(.95, '#ffc012'); wave.addColorStop(1, '#ff763500');
        c.fillStyle = wave; c.fillRect(0, 0, 256, 256);
        break;
      }
      case 'flag':
        for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
          c.fillStyle = (x + y) % 2 ? '#fff9df' : '#221e29';
          c.fillRect(x * 64, y * 64, 64, 64);
        }
        break;
      case 'curtain': {
        const curtain = c.createLinearGradient(0, 0, 256, 0);
        curtain.addColorStop(0, 'white'); curtain.addColorStop(.5, '#ffffff32');
        curtain.addColorStop(1, 'white');
        c.fillStyle = curtain; c.fillRect(0, 0, 256, 256);
        break;
      }
      case 'star':
        c.translate(128, 128);
        c.fillStyle = 'white';
        c.beginPath();
        for (let j = 0; j < 16; j++) {
          const r = j % 2 ? 24 : j % 4 ? 72 : 126;
          c.lineTo(Math.sin(j * PI / 8) * r, Math.cos(j * PI / 8) * r);
        }
        c.fill();
    }
  });
}

// Palette values stay in display space throughout this small cel shader. Shade
// the geometry at vertices, keeping the fragment cost low on software WebGL.
function celMaterial(outline: boolean, haze: Color) {
  const mat = new ShaderMaterial({
    uniforms: { haze: { value: haze } },
    vertexShader: `
      uniform vec3 haze;
      varying vec3 tint;
      void main() {
        mat3 basis = mat3(instanceMatrix);
        vec3 n = normalize(basis * (normal / max(vec3(.000001), vec3(
          dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2])))));
        vec4 p = instanceMatrix * vec4(position, 1.);
        #ifdef OUTLINE
          p.xyz += normalize(basis * position + n * .34) * min(.021, length(basis[0])*.05);
          tint = vec3(.135,.103,.148);
        #else
          float sun = dot(n, normalize(vec3(-.64,.9,.46)));
          float band = smoothstep(-.12,.14,sun);
          vec3 light = mix(vec3(.69,.66,.73),vec3(.98,.96,.92),band)
                      + .15 * max(0.,sun) + .055 * n.y;
          float spec = smoothstep(.91,.995, dot(n, normalize(vec3(-.42,.75,.68))));
          tint = instanceColor * light + vec3(.115,.1,.071)*spec;
        #endif
        vec4 mv = modelViewMatrix * p;
        tint = mix(tint, haze, smoothstep(${FOG_START}.,124.,-mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: 'varying vec3 tint; void main(){ gl_FragColor = vec4(tint,1.); }',
  });
  if (outline) {
    mat.side = BackSide;
    mat.defines = { OUTLINE: 1 };
  }
  return mat;
}

// One dynamic instance stream per primitive, shared by the surface and its ink silhouette.
class Batch {
  private readonly matrixRange = { start: 0, count: 0 };
  private readonly colorRange = { start: 0, count: 0 };
  private surface: InstancedMesh<BufferGeometry, ShaderMaterial | MeshLambertMaterial>;
  private rim?: InstancedMesh;
  private alpha?: InstancedBufferAttribute;
  constructor(scene: Scene, readonly geometry: BufferGeometry, material: ShaderMaterial,
              outline: ShaderMaterial | null, capacity: number) {
    const mesh = this.surface = new InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    mesh.instanceColor!.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    if (material.transparent) {
      this.alpha = new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage);
      geometry.setAttribute('opacity', this.alpha);
      mesh.renderOrder = !material.depthTest ? 5 : material.blending === AdditiveBlending ? 4 : 1;
    }
    if (outline) {
      const rim = this.rim = new InstancedMesh(geometry, outline, 1);
      rim.instanceMatrix = mesh.instanceMatrix;
      rim.frustumCulled = false;
      rim.count = 0;
      scene.add(rim);
    }
  }

  setOutline(visible: boolean) { if (this.rim) this.rim.visible = visible; }
  aboveRoad() { this.surface.renderOrder = 2; }

  useLambert(material: MeshLambertMaterial, outlined: boolean) {
    if (this.alpha) return;
    this.surface.material = material;
    // Keep the ink silhouette on large, near-field bodywork only.
    if (this.rim) this.rim.visible = outlined;
  }

  append(matrix: Matrix4, color: Color, opacity = 1) {
    const m = this.surface;
    if (m.count >= m.instanceMatrix.count) return;
    this.alpha?.setX(m.count, opacity);
    m.setMatrixAt(m.count, matrix);
    m.setColorAt(m.count++, color);
  }

  flush(solids?: SoftwareSolids) {
    const m = this.surface;
    if (this.rim) this.rim.count = m.count;
    m.visible = m.count > 0;
    if (!m.count) return;
    if (solids && !this.alpha) {
      // The original instanced draw remains a lossless overflow path.
      m.visible = !solids.append(m);
      if (!m.visible && !this.rim?.visible) return;
    }
    if (this.alpha) this.alpha.needsUpdate = true;
    // Three clears the upload ranges after each draw. Reuse the descriptors.
    this.matrixRange.count = m.count * 16;
    this.colorRange.count = m.count * 3;
    m.instanceMatrix.updateRanges[0] = this.matrixRange;
    m.instanceColor!.updateRanges[0] = this.colorRange;
    m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
  }
  reset() { this.surface.count = 0; }
  dispose() {
    if (this.alpha) this.surface.material.dispose();
    this.surface.geometry.dispose();
    this.surface.dispose();
    this.rim?.dispose();
  }
}

// Join moving opaque parts in one indexed, vertex-lit draw on software GL.
class SoftwareSolids {
  private readonly geometry = new BufferGeometry();
  readonly material = new MeshLambertMaterial({ vertexColors: true });
  // Dense armor plus crystal bursts can exceed 32K vertices on one frame.
  private readonly vertices = new InterleavedBuffer(new Float32Array(49152 * 9), 9).setUsage(DynamicDrawUsage);
  private readonly indices = new Uint16BufferAttribute(98304, 1).setUsage(DynamicDrawUsage);
  private readonly vertexRange = { start: 0, count: 0 };
  private readonly indexRange = { start: 0, count: 0 };

  constructor(scene: Scene, shader: ShaderMaterial, private readonly eye: Vector3) {
    this.geometry.setAttribute('position', new InterleavedBufferAttribute(this.vertices, 3, 0));
    this.geometry.setAttribute('normal', new InterleavedBufferAttribute(this.vertices, 3, 3));
    this.geometry.setAttribute('color', new InterleavedBufferAttribute(this.vertices, 3, 6));
    this.geometry.setIndex(this.indices);
    const mesh = new Mesh(this.geometry, shader);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  append(mesh: InstancedMesh) {
    const shape = mesh.geometry;
    const pos = shape.attributes.position.array, normal = shape.attributes.normal.array;
    const tint = shape.attributes.color?.array;
    const index = shape.index?.array;
    const size = index ? index.length : pos.length / 3;
    const box = shape instanceof BoxGeometry && size === 36;
    const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor!.array;
    const vertices = this.vertices.array, indices = this.indices.array;
    let v = this.vertexRange.count, k = this.indexRange.count;
    if (v + mesh.count * pos.length * 3 > vertices.length || k + mesh.count * size > indices.length) return false;
    for (let i = 0; i < mesh.count; i++) {
      const base = v / 9;
      const m = 16*i;
      if (box && index) {
        // Unit boxes have paired +/- faces on each local axis. Only the
        // camera-facing member of each pair can contribute. Cull the other
        // before SwiftShader processes the vertices of the debris and crowd.
        const dx = this.eye.x - matrices[m+12];
        const dy = this.eye.y - matrices[m+13];
        const dz = this.eye.z - matrices[m+14];
        for (let axis = 0; axis < 3; axis++) {
          const a = m + axis*4;
          const dot = dx*matrices[a] + dy*matrices[a+1] + dz*matrices[a+2];
          const start = axis*12 + (dot < 0 ? 6 : 0);
          for (let j = start; j < start+6; j++) indices[k++] = base + index[j];
        }
      } else if (index) {
        for (let j = 0; j < size; j++) indices[k++] = base + index[j];
      } else {
        for (let j = 0; j < size; j++) indices[k++] = base + j;
      }
      const ax = matrices[m], ay = matrices[m+1], az = matrices[m+2];
      const bx = matrices[m+4], by = matrices[m+5], bz = matrices[m+6];
      const cx = matrices[m+8], cy = matrices[m+9], cz = matrices[m+10];
      // Inverse transpose for orthogonal axes with non-uniform scale, as in
      // Three's instancing shader. Uniformly scaled templates use this too.
      const sx = 1/(ax*ax+ay*ay+az*az), sy = 1/(bx*bx+by*by+bz*bz), sz = 1/(cx*cx+cy*cy+cz*cz);
      for (let j = 0; j < pos.length; j += 3) {
        const x = pos[j], y = pos[j+1], z = pos[j+2];
        vertices[v++] = ax*x + bx*y + cx*z + matrices[m+12];
        vertices[v++] = ay*x + by*y + cy*z + matrices[m+13];
        vertices[v++] = az*x + bz*y + cz*z + matrices[m+14];
        const nx = normal[j]*sx, ny = normal[j+1]*sy, nz = normal[j+2]*sz;
        vertices[v++] = ax*nx + bx*ny + cx*nz;
        vertices[v++] = ay*nx + by*ny + cy*nz;
        vertices[v++] = az*nx + bz*ny + cz*nz;
        vertices[v++] = tint ? tint[j] : colors[3*i];
        vertices[v++] = tint ? tint[j+1] : colors[3*i+1];
        vertices[v++] = tint ? tint[j+2] : colors[3*i+2];
      }
    }
    this.vertexRange.count = v;
    this.indexRange.count = k;
    return true;
  }

  flush() {
    this.geometry.setDrawRange(0, this.indexRange.count);
    this.vertices.updateRanges[0] = this.vertexRange;
    this.indices.updateRanges[0] = this.indexRange;
    this.vertices.needsUpdate = this.indices.needsUpdate = true;
  }

  reset() { this.vertexRange.count = this.indexRange.count = 0; }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

type Decal = Mesh<PlaneGeometry, MeshBasicMaterial>;
type SymbolName = Parameters<typeof symbolTexture>[0];
const up = new Vector3(0, 1, 0);
const gateValues = Array.from({length: 21}, (_, i) => i > 10 ? '+' + (i-10) : String(i-10));
const gateText = (value: number) => gateValues[clamp(value, -10, 10) + 10];
const combos = Array.from({length: 100}, (_, i) => 'BOOM! x' + i);
const phases = ['', 'PHASE 1!', 'PHASE 2!', 'PHASE 3!'];
const fallbackNames = {
  zombie: 'ZOMBIE', shifter: 'STALKER', brute: 'BRUTE', boss: 'BOSS', barrel: 'FUEL',
  supply_crate: '+POWER', crystal: 'PRISM', barricade: 'DODGE', evo_gate: '', penalty_gate: '',
};

// Shared sign vocabulary for WebGL and the 2D fallback.
function prepareMaps() {
  const maps = new Map<string, CanvasTexture>();
  for (const name of symbols) maps.set(name, symbolTexture(name));
  function add(text: string, color: number, style: Parameters<typeof signTexture>[1] = 'callout') {
    if (!text || maps.has(text)) return;
    const map = signTexture(text, style, color);
    map.name = text;
    if (style === 'gate') map.userData.gate = true;
    if (style !== 'finish') {
      map.minFilter = LinearFilter;
      map.generateMipmaps = false;
    }
    maps.set(text, map);
  }
  add('FINISH / BOSS', white, 'finish');
  for (const text of gateValues) add(text, white, 'gate');
  for (const text of Object.values(WEAPON_BADGE_LABELS)) add(text, white, 'gate');
  for (const text of ['NICE DODGE!', '+POWER', 'RICOCHET!', 'OVERDRIVE!', 'BOSS SHATTERED!']) add(text, gold);
  add('FLIPPED!', cyan);
  add('POWER DOWN!', 0xff6447);
  for (const text of phases) add(text, 0xffdb49);
  for (const text of Object.values(fallbackNames)) add(text, white);
  return maps;
}

// A bevel needs only three vertices at each corner. Reuse them across
// planar faces, twelve edge strips and eight triangular corner caps.
function beveledBox() {
  const pos: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let corner = 0; corner < 8; corner++) {
    for (let face = 0; face < 3; face++) {
      for (let axis = 0; axis < 3; axis++) {
        const sign = corner & (1 << axis) ? 1 : -1;
        pos.push(sign * (axis === face ? .5 : .399));
        normals.push(sign * (axis === face ? 1 : .176));
      }
    }
  }
  const vertex = (i: number) => new Vector3().fromArray(pos, 3*i);
  function triangle(a: number, b: number, c: number) {
    const p = vertex(a);
    const normal = vertex(b).sub(p).cross(vertex(c).sub(p));
    if (normal.dot(p) > 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  }
  for (let i = 0; i < 8; i++) {
    triangle(3*i, 3*i+1, 3*i+2);
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis+1)%3, v = (axis+2)%3;
      if (!(i & (1 << axis))) {
        const a = 3*i, b = 3*(i | (1 << axis));
        triangle(a+u, a+v, b+u);
        triangle(a+v, b+v, b+u);
      }
      if (i === 0 || i === (1 << axis)) {
        const a = 3*i+axis, du = 3*(1 << u), dv = 3*(1 << v);
        triangle(a, a+du, a+dv);
        triangle(a+du, a+du+dv, a+dv);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

function faceted(shape: BufferGeometry) {
  const flat = shape.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

type Assembly = (g: Stage) => void;

class Stage {
  private readonly solids?: SoftwareSolids;
  private readonly models = new Map<Assembly, Batch>();
  private modelParts?: BufferGeometry[];
  lowDetail = false;
  private particlesLeft = 0;
  private impactFlashes = 0;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, .2, 180);
  readonly bars = new BruteBars();
  viewportHeight = 1;
  theme: typeof themes[ChapterId] = themes[1];
  private readonly skies = Object.values(themes).map(theme => paint(1024, 384, c => {
    c.scale(.5, .5);
    drawSky(c, theme.sky);
  }));
  sky = this.skies[0];
  readonly road = groundTexture(true);
  readonly sand = groundTexture(false);
  private readonly sandTint = new Color();
  private readonly fog = new Fog(new Color().setHex(this.theme.fog, LinearSRGBColorSpace), FOG_START, 124);
  private readonly paint = celMaterial(false, this.fog.color);
  private readonly lambert = new MeshLambertMaterial();
  // Use one vertex-lit pass for the convoy and baked terrain on software
  // GL. The dynamic stream carries inverse-scaled normals, unlike the strips.
  private readonly terrain = new ShaderMaterial({
    vertexColors: true,
    uniforms: { haze: { value: this.fog.color } },
    vertexShader: `
      uniform vec3 haze;
      varying vec3 tint;
      void main() {
        vec3 n = normalize(normal);
        vec3 ambient = mix(vec3(.807,.658,.730),vec3(1.,.956,1.),.5+.5*n.y);
        float sun = max(0., dot(n,normalize(vec3(-.64,.9,.46))));
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec3 light = .79*ambient + .57*sun*vec3(1.,.913,.791);
        tint = mix(color*light,haze,smoothstep(${FOG_START}.,124.,-p.z));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: 'varying vec3 tint; void main(){ gl_FragColor = vec4(tint,1.); }',
  });
  private readonly strips: CanyonStrip[] = [];
  private baking?: { positions: number[]; normals: number[]; colors: number[]; runs: CanyonStrip['runs'] };
  private readonly normalMatrix = new Matrix3();
  private readonly outline = celMaterial(true, this.fog.color);
  private readonly quad = new PlaneGeometry();
  private readonly backdrop = new ShaderMaterial({
    uniforms: {
      sky: { value: this.sky }, drift: { value: this.sky.offset }, span: { value: this.sky.repeat },
    },
    vertexShader: `
      uniform vec2 drift, span;
      varying vec2 tex;
      void main() {
        tex = uv * span + drift;
        gl_Position = vec4(2. * position.xy, 1., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D sky;
      varying vec2 tex;
      void main() { gl_FragColor = texture2D(sky, tex); }`,
    depthWrite: false,
  });
  private readonly maps = prepareMaps();
  private readonly stamps = new Map<CanvasTexture, Batch>();
  private readonly signs = new Map<CanvasTexture, InstancedMesh<PlaneGeometry, MeshBasicMaterial>>();
  private readonly planes: Decal[] = [];
  private used = 0;
  private readonly batches: Batch[] = [];
  private batch(geometry: BufferGeometry, capacity: number, outlined = true) {
    const batch = new Batch(this.scene, geometry, this.paint, outlined ? this.outline : null, capacity);
    this.batches.push(batch);
    return batch;
  }

  readonly box = this.batch(new BoxGeometry(), 1000);
  readonly round = this.batch(beveledBox(), 480);
  readonly ball: Batch;
  readonly tube: Batch;
  readonly point = this.batch(new CylinderGeometry(.01, .5, 1, 7), 240);
  readonly stone = this.batch(new IcosahedronGeometry(.61), 740, false);
  readonly mesa = this.batch(faceted(new CylinderGeometry(.435, .51, 1, 7, 1)), 460, false);
  readonly post = this.batch(new BoxGeometry(), 960, false);
  readonly cactus = this.batch(new CylinderGeometry(.45, .5, 1, 7), 460, false);
  readonly tuft = this.batch(new CylinderGeometry(0, .5, 1, 4), 440, false);
  readonly gem = this.batch(faceted(new CylinderGeometry(.38, .5, 1, 6)), 180);
  readonly shard = this.batch(faceted(new CylinderGeometry(0, .5, 1, 6)), 240);
  readonly ring = this.batch(new RingGeometry(.442, .5, 32), 80, false);
  readonly flare = this.batch(new CylinderGeometry(.5, .5, 1, 8), 640, false);

  private readonly stack = Array.from({ length: 12 }, () => new Matrix4());
  private depth = 0;
  private matrix = new Matrix4();
  private rotation = new Euler();
  private q = new Quaternion();
  private size = new Vector3();
  private center = new Vector3();
  private direction = new Vector3();
  private color = new Color();
  private glowMap = glowTexture();
  private shadeMap = paint(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(.72, '#ffffffdd'); g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });

  private readonly shades = this.particles(this.shadeMap, false);
  private readonly lights = this.particles(this.glowMap, true);
  private readonly sparks = this.particles(this.symbol('star'), true);
  private readonly boltMap = paint(64, 64, c => {
    const band = c.createLinearGradient(0, 0, 0, 64);
    for (const [stop, color] of [[0, '#e7730000'], [.22, '#8c3600bd'], [.275, '#763000'],
      [.32, '#ffb000'], [.39, '#ffe934'], [.424, '#ffffea']] as const) {
      band.addColorStop(stop, color);
      band.addColorStop(1 - stop, color);
    }
    c.fillStyle = band;
    c.fillRect(0, 0, 64, 64);
  });
  private readonly bolts = this.particles(this.boltMap, false, true);
  private readonly boltStart = new Vector3();
  private readonly boltEnd = new Vector3();

  // One instanced draw per texture, independent of the length of a chain.
  private particles(map: CanvasTexture, light: boolean, bolt = false, capacity = 480) {
    const material = new ShaderMaterial({
      uniforms: { stamp: { value: map } },
      vertexShader: `
        attribute float opacity;
        varying vec2 coord;
        varying vec4 tint;
        void main() {
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
          coord = uv;
          tint = vec4(instanceColor, opacity * (1. - smoothstep(39.,96.,-mv.z)));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D stamp;
        varying vec2 coord;
        varying vec4 tint;
        void main() { gl_FragColor = texture2D(stamp, coord) * tint; }`,
      transparent: true,
      depthWrite: false,
      blending: light ? AdditiveBlending : NormalBlending,
    });
    if (bolt) material.depthTest = false;
    const batch = new Batch(this.scene, new PlaneGeometry(), material, null, bolt ? 128 : capacity);
    if (map === this.symbol('chevron') || map === this.symbol('halo')) batch.aboveRoad();
    this.batches.push(batch);
    return batch;
  }

  private readonly skyMesh = new Mesh(this.quad, this.backdrop);
  preview: boolean;
  title = false;
  constructor(readonly software: boolean) {
    this.preview = software;
    for (const sky of this.skies) {
      sky.wrapS = RepeatWrapping;
      sky.generateMipmaps = false;
      sky.minFilter = LinearFilter;
    }
    for (const name of ['runway', 'danger', 'chevron', 'halo', 'pointer', 'tracer'] as const) {
      const map = this.symbol(name);
      const batch = this.particles(map, name === 'tracer', false, name === 'tracer' ? 384 : 64);
      this.stamps.set(map, batch);
    }
    this.scene.fog = this.fog;
    this.ball = this.batch(new SphereGeometry(.5, software ? 7 : 8, software ? 4 : 6), 600);
    this.tube = this.batch(new CylinderGeometry(.5, .5, 1, software ? 10 : 12), 650);
    this.lowDetail = software;
    if (software) {
      this.solids = new SoftwareSolids(this.scene, this.terrain, this.camera.position);
      this.road.anisotropy = this.sand.anisotropy = 1;
      // Mipmaps suffice for the receding runway, tracers and small stamps.
      for (const map of this.maps.values()) map.anisotropy = 1;
      const sun = new DirectionalLight(0xfff5e6, .57 * PI);
      sun.position.set(-.64, .9, .46);
      this.scene.add(sun, new HemisphereLight(0xfffaff, 0xe8d4de, .79 * PI));
      for (const b of this.batches) b.useLambert(this.lambert, b === this.round);
      // These two decals have no transparent texels. They can write depth
      // together, unlike the moving telegraphs and translucent labels.
      for (const name of ['stripes', 'flag'] as const) {
        const map = this.symbol(name);
        const mesh = new InstancedMesh(this.quad, new MeshBasicMaterial({ map }), 32);
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        this.scene.add(mesh);
        this.signs.set(map, mesh);
      }
    }
    // Opaque canyon and asphalt reject covered sky pixels before sampling.
    const sky = this.skyMesh;
    sky.frustumCulled = false;
    sky.renderOrder = 5;
    this.scene.add(sky);
    this.road.repeat.set(1, 20);
    this.sand.repeat.set(4, 8);
    // Warm the decal pool for the finish banner, signs, lane markings and
    // captions. Explosion debris, dust and glows use fixed instance buffers.
    for (let i = 0; i < 96; i++) this.addPlane();
  }

  bakeModels() {
    if (!this.solids) return;
    // Cache rigid pieces only. Strides, hit flashes and signs stay live.
    for (const draw of [barrier, drum, crystalEdges, gateFrame, redFrame, supplyBox,
      distantWalker, distantBrute, distantHeavy, packBody, stalkerBody, vest, armor]) {
      this.modelParts = [];
      draw(this);
      const model = this.batch(mergeGeometries(this.modelParts), 32, false);
      model.useLambert(this.solids.material, false);
      this.models.set(draw, model);
    }
    this.modelParts = undefined;
  }

  // Draw the same canyon directly until all LOD ranges are ready.
  bakeScenery(step: number) {
    if (!this.software) return;
    if (step === 0) this.bakeStrip(cliffs, 10, 14, -10, 46);
    if (step === 1) this.bakeStrip(cliffs, 10, 14, 46, SOFTWARE_FAR);
    if (step === 2) this.bakeStrip(shoulder, 4, 28, -10, 18);
    if (step === 3) this.bakeStrip(shoulder, 4, 28, 18, 34);
    if (step === 4) this.bakeStrip(shoulder, 4, 28, 34, 60);
  }

  private bakeStrip(draw: typeof shoulder, step: number, count: number, near: number, far: number) {
    const positions: number[] = [], normals: number[] = [], colors: number[] = [];
    const runs: CanyonStrip['runs'] = [];
    this.baking = { positions, normals, colors, runs };
    const offsets = [0];
    // Append the first few segments again so even a range crossing the loop seam
    // is contiguous. Both shoulders share the same geometry and draw call.
    const sample = (near + far) / 2;
    for (let i = 0; i < count + Math.ceil((far - near) / step); i++) {
      this.push(0, 0, sample - i * step);
      for (const side of sides) draw(this, side, i % count, sample);
      this.pop();
      offsets.push(positions.length / 3);
    }
    this.baking = undefined;
    // Each strip only translates along Z. Discard triangles facing away
    // from *every* camera position in its travel interval once at bake time.
    // Keep the vertex order intact for per-chapter recoloring.
    const pos = new Float32BufferAttribute(positions, 3);
    const geometry = new BufferGeometry()
      .setAttribute('position', pos)
      .setAttribute('normal', new Float32BufferAttribute(normals, 3))
      .setAttribute('color', new Float32BufferAttribute(colors, 3));
    const indices: number[] = [];
    const a = new Vector3(), ab = new Vector3(), ac = new Vector3();
    const visibleOffsets = [0];
    for (let i = 0; i < offsets.length-1; i++) {
      const minZ = 10 + near - i*step;
      for (let j = offsets[i]; j < offsets[i+1]; j += 3) {
        a.fromBufferAttribute(pos, j);
        ab.fromBufferAttribute(pos, j+1).sub(a);
        ac.fromBufferAttribute(pos, j+2).sub(a);
        const n = ab.cross(ac);
        // Bound lane follow, portrait lift and shake. Pullback is unbounded
        // on narrow screens, so keep faces whose dot product grows with Z.
        if (n.z > 0 || n.dot(a) <= 2*Math.abs(n.x) + (n.y > 0 ? 9 : 5)*n.y + minZ*n.z) {
          indices.push(j, j+1, j+2);
        }
      }
      visibleOffsets.push(indices.length);
    }
    geometry.setIndex(indices);
    const mesh = new Mesh(geometry, this.terrain);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    this.scene.add(mesh);
    mesh.visible = false;
    this.strips.push({ mesh, step, count, offsets: visibleOffsets, near, far, runs });
  }

  setChapter(chapter: ChapterId) {
    const theme = themes[chapter];
    if (theme === this.theme) return;
    this.theme = theme;
    this.sky = this.skies[chapter-1];
    this.backdrop.uniforms.sky.value = this.sky;
    this.backdrop.uniforms.drift.value = this.sky.offset;
    this.backdrop.uniforms.span.value = this.sky.repeat;
    this.fog.color.setHex(theme.fog, LinearSRGBColorSpace);
    // The original sand's grain stays in one texture. The shader multiplies
    // its display-space RGB by the new base / original base.
    const base = this.color.setHex(themes[1].sand, LinearSRGBColorSpace);
    const tint = this.sandTint.setHex(theme.sand, LinearSRGBColorSpace);
    tint.setRGB(tint.r / base.r, tint.g / base.g, tint.b / base.b);
    for (const { mesh, runs } of this.strips) {
      const attr = mesh.geometry.getAttribute('color');
      let i = 0;
      for (const { group, index, count } of runs) {
        const c = this.color.setHex(theme[group][index], LinearSRGBColorSpace);
        for (const end = i + count; i < end; i++) attr.setXYZ(i, c.r, c.g, c.b);
      }
      attr.needsUpdate = true;
    }
  }

  scenery(distance: number) {
    if (this.strips.length < 5) return canyon(this, distance);
    for (const { mesh, step, count, offsets, near, far } of this.strips) {
      const z = wrap(distance + near, step * count) - near;
      const start = offsets[Math.ceil((z + near) / step)];
      const end = offsets[Math.ceil((z + far) / step)];
      mesh.visible = true;
      mesh.position.z = z;
      mesh.geometry.setDrawRange(start, end - start);
    }
  }

  private transform(x: number, y: number, z: number, w: number, h: number, d: number,
                    rx = 0, ry = 0, rz = 0) {
    this.q.setFromEuler(this.rotation.set(rx, ry, rz));
    return this.matrix.compose(this.center.set(x, y, z), this.q, this.size.set(w, h, d))
      .premultiply(this.stack[this.depth]);
  }
  push(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, scale = 1) {
    const m = this.transform(x, y, z, scale, scale, scale, rx, ry, rz);
    this.stack[++this.depth].copy(m);
  }
  pop() { this.depth--; }

  model(draw: Assembly) {
    const world = this.stack[this.depth];
    // Baked models use the distant LOD. Rods and block-built torsos use
    // identical primitives at every distance, including near the buggy.
    const model = this.software && (draw === crystalEdges || draw === packBody || this.camera.position.z - world.elements[14] > 23)
      ? this.models.get(draw) : undefined;
    if (model) model.append(world, this.color.setRGB(1, 1, 1));
    else draw(this);
  }

  private submit(batch: Batch, color: number, matrix: Matrix4) {
    const c = this.color.setHex(color, LinearSRGBColorSpace);
    if (!this.modelParts) return batch.append(matrix, c);
    const part = batch.geometry.clone().deleteAttribute('uv').applyMatrix4(matrix);
    const count = part.attributes.position.count;
    if (!part.index) part.setIndex(Array.from({ length: count }, (_, i) => i));
    const tint = new Float32BufferAttribute(count * 3, 3);
    for (let i = 0; i < count; i++) tint.setXYZ(i, c.r, c.g, c.b);
    part.setAttribute('color', tint);
    this.modelParts.push(part);
  }

  land(batch: Batch, group: Terrain, index: number, x: number, y: number, z: number,
       w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    const color = this.theme[group][index];
    if (!this.baking) return this.part(batch, color, x, y, z, w, h, d, rx, ry, rz);
    const m = this.transform(x, y, z, w, h, d, rx, ry, rz);
    // Append straight to the strip. Cloning a BufferGeometry (and all its
    // attributes) for every cactus arm monopolized an entire startup frame.
    const { positions, normals, colors, runs } = this.baking;
    const { attributes, index: indices } = batch.geometry;
    const count = indices?.count ?? attributes.position.count;
    const n = this.normalMatrix.getNormalMatrix(m);
    const v = this.direction, c = this.color.setHex(color, LinearSRGBColorSpace);
    for (let i = 0; i < count; i++) {
      const j = indices ? indices.getX(i) : i;
      v.fromBufferAttribute(attributes.position, j).applyMatrix4(m);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(attributes.normal, j).applyMatrix3(n);
      normals.push(v.x, v.y, v.z);
      colors.push(c.r, c.g, c.b);
    }
    runs.push({ group, index, count });
  }

  part(batch: Batch, color: number, x: number, y: number, z: number,
       w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    // A new blast starts at zero scale and has no invertible normal matrix.
    if (!w || !h || !d) return;
    const m = this.transform(x, y, z, w, h, d, rx, ry, rz);
    // Below a few projected pixels, bevels and their second silhouette pass
    // disappear. Substituting simpler instances also keeps distant crowds cheap.
    const depth = this.modelParts ? Infinity : this.camera.position.z - m.elements[14];
    const tiny = Math.max(w, h, d) < depth * (this.software ? .025 : .016);
    // At software resolution, a bevel on a thin trim strip is subpixel
    // even in front of the camera. Skip its extra silhouette pass as well.
    if (batch === this.round && this.software && Math.min(w,h,d) < .014*depth) batch = this.post;
    if (depth > (this.lowDetail ? 21 : 36) || tiny) {
      if (batch === this.round) batch = tiny || depth > 58 ? this.post : this.box;
      else if (batch === this.ball) batch = this.stone;
      else if (batch === this.tube) batch = this.cactus;
      else if (batch === this.point) batch = this.tuft;
      else if (batch === this.box && tiny) batch = this.post;
    }
    this.submit(batch, color, m);
  }
  rod(color: number, radius: number, x: number, y: number, z: number,
      x2: number, y2: number, z2: number, batch = this.tube) {
    this.direction.set(x2 - x, y2 - y, z2 - z);
    const length = this.direction.length();
    if (length < .0001) return;
    this.q.setFromUnitVectors(up, this.direction.normalize());
    this.center.set((x+x2)/2, (y+y2)/2, (z+z2)/2);
    this.matrix.compose(this.center, this.q, this.size.set(radius*2, length, radius*2))
      .premultiply(this.stack[this.depth]);
    this.submit(batch, color, this.matrix);
  }

  private addPlane() {
    const p = new Mesh(this.quad, new MeshBasicMaterial({ map: this.shadeMap, transparent: true, depthWrite: false }));
    p.visible = p.matrixAutoUpdate = false;
    this.planes.push(p);
    this.scene.add(p);
    return p;
  }

  // Pooled textured quads cover decals, emissive glows and the small text atlas.
  plane(map: CanvasTexture, x: number, y: number, z: number, w: number, h: number,
        rx = 0, opacity = 1, color = 0xffffff, light = false, overlay = false, rz = 0) {
    if (this.preview && !map.userData.gate) return;
    const batch = map === this.shadeMap ? this.shades : map === this.glowMap ? this.lights
      : light && map === this.symbol('star') ? this.sparks : this.stamps.get(map);
    if (batch) {
      const m = this.transform(x, y, z, w, h, 1, rx, 0, rz);
      batch.append(m, this.color.setHex(color, LinearSRGBColorSpace), opacity);
      return;
    }
    const sign = this.signs.get(map);
    if (sign && sign.count < sign.instanceMatrix.count) {
      sign.setMatrixAt(sign.count++, this.transform(x, y, z, w, h, 1, rx, 0, rz));
      return;
    }
    if (this.used === this.planes.length) return;
    const p = this.planes[this.used++];
    p.visible = true;
    p.matrix.copy(this.transform(x, y, z, w, h, 1, rx, 0, rz));
    // Overlay quads are specified in camera space so their screen bounds stay
    // exact even during a lane change, a recoil zoom or camera shake.
    if (overlay) p.matrix.premultiply(this.camera.matrixWorld);
    p.matrixWorldNeedsUpdate = true;
    p.material.map = map;
    const fog = !map.userData.gate;
    if (p.material.fog !== fog) {
      p.material.fog = fog;
      p.material.needsUpdate = true;
    }
    const ground = map === this.sand || map === this.road;
    p.material.transparent = !ground;
    p.material.depthWrite = ground;
    p.material.opacity = light ? opacity * clamp((89 + p.matrix.elements[14])/41) : opacity;
    p.material.color.setHex(color, LinearSRGBColorSpace);
    if (map === this.sand) p.material.color.copy(this.sandTint);
    p.material.blending = light ? AdditiveBlending : NormalBlending;
    p.material.depthTest = !overlay;
    p.renderOrder = ground ? (map === this.road ? 3 : 4) : overlay ? 6 : light ? 4 : 2;
  }

  symbol(name: SymbolName) { return this.maps.get(name)!; }
  label(text: string) {
    // Cache the barrel counters actually encountered on this run.
    let map = this.maps.get(text);
    if (!map) {
      map = signTexture(text, 'callout', 0xff9a36);
      map.minFilter = LinearFilter;
      map.generateMipmaps = false;
      this.maps.set(text, map);
    }
    return map;
  }

  // Warm transparent and depth-tested paths in the title pass. Clipped
  // triangles skip rasterization, so hide the stamps under the asphalt
  // and give the camera-space layers zero alpha. Submit the actual maps,
  // including the gate charge steps, so Replay reuses their GL textures.
  primeEffects() {
    this.bolt(0, 1, -3, 1, 1, -6, 0);
    for (const label of ['NICE DODGE!', 'RICOCHET!', 'OVERDRIVE!', '+POWER', combos[5], combos[8],
      WEAPON_BADGE_LABELS[2], gateText(1), gateText(2), gateText(3), gateText(4)]) {
      this.plane(this.label(label), 0, 0, -10, 1, .3, 0, 0, white, false, true);
    }
    this.plane(this.symbol('star'), 0, 1, -12, 1, 1, 0, 0, white, true);
    for (const name of ['flag', 'stripes', 'runway', 'danger', 'chevron', 'halo', 'pointer', 'tracer'] as const) {
      this.plane(this.symbol(name), 0, -1, -12, 1, 1, 0, 0);
    }
  }

  // Project each segment onto one camera-facing ribbon. Its dark edge is
  // composited after the additive flashes, including at the farthest turn.
  bolt(x: number, y: number, z: number, x2: number, y2: number, z2: number, fade: number) {
    const a = this.boltStart.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    const b = this.boltEnd.set(x2, y2, z2).applyMatrix4(this.camera.matrixWorldInverse);
    if (a.z >= -.2 || b.z >= -.2) return;
    const width = clamp(6.8 / (-a.z-b.z), .15, .26);
    a.multiplyScalar(-10/a.z);
    b.multiplyScalar(-10/b.z);
    const dx = b.x - a.x, dy = b.y - a.y;
    const m = this.transform((a.x+b.x)/2, (a.y+b.y)/2, -10, Math.hypot(dx,dy) + width*.12,
      width, 1, 0, 0, Math.atan2(dy,dx)).premultiply(this.camera.matrixWorld);
    this.bolts.append(m, this.color.setRGB(1, 1, 1), fade);
  }
  glow(x: number, y: number, z: number, diameter: number, color: number, opacity: number) {
    this.plane(this.glowMap, x, y, z, diameter, diameter, 0, opacity, color, true);
  }
  shadow(x: number, z: number, w: number, d: number, opacity = .63) {
    this.plane(this.shadeMap, x, .018, z, w, d, -HALF, opacity, 0x24182a);
  }
  mist(x: number, y: number, z: number, size: number, color: number, opacity: number) {
    if (!this.takeParticle()) return;
    this.plane(this.shadeMap, x, y, z, size, size, 0, opacity, color);
  }
  takeParticle(reserve = 0) {
    if (this.particlesLeft <= reserve) return false;
    this.particlesLeft--;
    return true;
  }

  // A single prism can hit an entire pack. Leave room for its gold shatter
  // even when the newer zombie hits are drawn first.
  takeImpact() { return !this.software || this.impactFlashes++ < 12; }

  begin(time: number, distance: number) {
    this.skyMesh.visible = !this.preview;
    if (this.software) this.round.setOutline(!this.preview);
    this.bars.begin();
    this.particlesLeft = this.software ? 64 : 220;
    this.impactFlashes = 0;
    this.used = 0;
    for (const b of this.batches) b.reset();
    for (const mesh of this.signs.values()) mesh.count = 0;
    const aspect = this.camera.aspect;
    this.sky.repeat.x = Math.min(.74, aspect * .373);
    this.sky.offset.x = .33 - this.sky.repeat.x * .5 + time * .003;
    this.road.offset.y = wrap(distance / 8, 1);
    this.sand.offset.y = wrap(distance / 20, 1);
    if (this.preview) {
      // Before texture upload, use the same road dimensions and center lines
      // in the convoy's geometry pass. Only the gate plaques need sampling.
      this.part(this.post, 0xe4b474, 0, -.12, -70, 104, .1, 160);
      this.part(this.post, 0x625860, 0, -.05, -70, 10.4, .1, 160);
      for (const side of sides) {
        this.part(this.post, white, side*4.84, 0, -70, .16, .02, 160);
        for (let i = 0; i < 9; i++) this.part(this.post, white, side*LANE_WIDTH/2, 0, -i*8, .2, .02, 3.6);
      }
      return;
    }
    this.plane(this.sand, 0, -.047, -70, 104, 160, -HALF);
    this.plane(this.road, 0, 0, -70, 10.4, 160, -HALF);
  }
  end() {
    this.solids?.reset();
    for (const b of this.batches) b.flush(this.solids);
    this.solids?.flush();
    for (const mesh of this.signs.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = this.used; i < this.planes.length; i++) this.planes[i].visible = false;
  }
  dispose() {
    this.solids?.dispose();
    for (const b of this.batches) b.dispose();
    for (const mesh of this.signs.values()) {
      mesh.material.dispose();
      mesh.dispose();
    }
    for (const p of this.planes) p.material.dispose();
    for (const m of [this.road, ...this.skies, this.sand, this.glowMap, this.shadeMap, this.boltMap, ...this.maps.values()]) m.dispose();
    this.quad.dispose();
    this.backdrop.dispose();
    this.outline.dispose();
    this.paint.dispose();
    this.lambert.dispose();
    this.terrain.dispose();
    for (const strip of this.strips) strip.mesh.geometry.dispose();
    this.scene.clear();
  }
}

interface CanyonStrip {
  runs: { group: Terrain; index: number; count: number }[];
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  step: number;
  count: number;
  offsets: number[];
  near: number;
  far: number;
}

function cliffs(g: Stage, side: number, i: number, center: number, slope = Infinity) {
  const lite = g.lowDetail;
  const id = 143 + i * 19 + side * 97;
  const z = center + side * 3;
  const x = 17 + seed(id) * 6;
  const height = 5 + 10.5 * seed(id + 1);
  for (let j = 0; j < 3; j++) {
    const base = side * (x + (j === 1 ? -4 : j === 2 ? 5 : 0));
    const width = j === 0 ? 15 : j === 1 ? 8 : 13;
    if ((z + g.camera.position.z + width)*slope < Math.abs(base) - width*.68 - 3) continue;
    const h = height * (j === 0 ? 1 : j === 1 ? .32 + .49 * seed(id + 3) : 1.52);
    const yaw = seed(id + j + 5) * .92;
    if (z > 62 || (lite && (j === 2 || z > 46))) {
      g.land(g.mesa, 'far', j === 2 ? 1 : 0, base, h*.5-.3, -z+j*2,
        width*.77, h+.6, width*(j === 0 ? 1.29 : .91), .03, yaw, side*.068);
      continue;
    }
    let bottom = -.4;
    const bands = seed(id+j) < .52 ? 'cliff' : 'mesa';
    for (let k = 0; k < bandEdges.length; k++) {
      if (lite && k%2 === 1) continue;
      const top = h * (bandEdges[k] + (k < 3 ? .1*(seed(id+k)-.5) : 0));
      const w = width * (1 - k * .114);
      g.land(g.mesa, bands, k, base + side*k*.14, (bottom + top) / 2, -z + j*2,
        w, top - bottom + .12, w * (j === 0 ? 1.6 : .94), .02, yaw, side * (.012 + seed(id)*.064));
      bottom = top;
    }
  }
}

function shoulder(g: Stage, side: number, i: number, z: number) {
  const lite = g.lowDetail;
  const id = i * 43 + side * 145;
  if (i % 7 < 4 && z < (lite ? 34 : 56)) {
    const fence = side * 8.95;
    g.land(g.post, 'fence', 0, fence, .61, -z, .24, 1.35, .25, 0, 0, .04);
    g.land(g.post, 'fence', 1, fence, 1.27, -z, .27, .09, .28);
    if (i % 7 !== 3) for (let rail = 0; rail < 2; rail++) {
      g.land(g.post, 'fence', 2, fence - side*.15, .38 + .54*rail, -z - 2, .14, .21, 4.14);
    }
  }
  const x = side * (6.25 + 2.1 * seed(id));
  if (i % 3 === (side < 0 ? 1 : 2)) {
    const h = 1.7 + seed(id+4)*2.3;
    g.push(x, -.07, -z, 0, seed(id)*.55, side*.056, h);
    const stalk = z > (lite ? 18 : 36) ? g.post : g.cactus;
    for (const arm of branches) {
      const length = arm ? .19 + seed(id+arm) * .26 : .98;
      const y = arm === 1 ? .32 : arm ? .52 : 0;
      const w = arm ? .099 : .145, a = arm * .184;
      if (arm) g.land(stalk, 'cactus', 0, a/2, y, 0, .093, .208, .093, 0, 0, HALF);
      g.land(stalk, 'cactus', 1, a, y + length/2, 0, w, length, w);
      if (stalk === g.cactus) g.land(g.stone, 'cactus', 2, a, y + length, 0, w*.87, w, w*.87);
      if (z < 34) g.land(g.post, 'cactus', 3, a - .012, y + length/2, w*.45, .015, length*.94, .01);
    }
    g.pop();
    if (!g.software && z < 48) g.shadow(x, -z, 1.4, .86, .33);
  }
  if (z > (lite ? 32 : 59)) return;
  for (let j = 0; j < (z > 49 || (lite && z > 14) ? 1 : 4); j++) {
    const size = .28 + seed(id + j + 14) * (j === 0 ? 2.9 : j === 1 ? 1.1 : .24);
    const pos = side * (j === 0 ? 10.8 : 5.75 + seed(id + j + 7) * 2.9);
    g.land(g.stone, 'rocks', j,
      pos, size*.18 - .08, -z - j*.97, size*1.45, size, size*1.2, .2, seed(id+j), .15);
  }
  if (z < (lite ? 18 : 38)) for (let j = -3; j <= 3; j += lite ? 2 : 1) {
    const h = (.3 + seed(id + j)*.49) * (1 - Math.abs(j)*.11);
    g.land(g.tuft, 'grass', Math.abs(j%2), x + .28 + j*.072, h*.41 - .07,
      -z - 2.35, .12, h, .12, seed(id + j) - .5, 0, -j * .33);
  }
}

function canyon(g: Stage, distance: number) {
  const slope = Math.tan(g.camera.fov * PI / 360) * g.camera.aspect;
  const cameraZ = g.camera.position.z;
  for (const side of sides) {
    for (let i = 0; i < 14; i++) {
      const z = wrap(i * 10 + 24 - distance + side * 3, 140) - 24;
      if (z < -14 || z > SCENERY_FAR || z + cameraZ <= 0) continue;
      cliffs(g, side, i, z - side * 3, slope);
    }
    for (let i = 0; i < 28; i++) {
      const z = wrap(i * 4 - distance + 10, 112) - 10;
      if (z < -14 || z > (g.lowDetail ? 60 : SCENERY_FAR) || z + cameraZ <= 0 ||
          (cameraZ + z + 5)*slope < 3.25) continue;
      shoulder(g, side, i, z);
    }
  }
}

function gantry(g: Stage, z: number) {
  if (z < -6 || z > (g.software ? LANDMARK_FAR : SCENERY_FAR)) return;
  g.push(0, 0, -z);
  for (const side of sides) {
    const x = side * 5.73;
    g.part(g.box, iron, x, .63, 0, 1.47, 1.26, 1.38);
    for (const s of sides) {
      g.part(g.box, steel, x + .47*s, 3.64, 0, .24, 7.25, .59);
      for (let j = 1; j < 6; j++) {
        g.part(g.box, iron, x, j + .53, 0, .13, 1.44, .19, 0, 0, s*.78);
      }
    }
    g.part(g.box, brass, x, 7.19, 0, 1.55, .31, 1.27);
    g.plane(g.symbol('flag'), side*4.14, 6.16, .36, 1.74, 1.74);
  }
  g.part(g.box, ink, 0, 6.16, 0, 10.48, 1.83, .56);
  g.plane(g.label('FINISH / BOSS'), 0, 6.16, .37, 6.71, 1.74);
  for (let j = -3; j <= 3; j++) g.plane(g.symbol('flag'), j * 1.47, .021, 0, 1.47, 1.47, -HALF);
  g.pop();
}

function sightline(g: Stage, lane: LaneIndex, distance: number) {
  const x = laneX(lane);
  g.plane(g.symbol('curtain'), x, .014, -16, 1.87, 26, -HALF, .145, 0xffcc6a, true);
  for (let i = 0; i < 3; i++) {
    g.plane(g.symbol('chevron'), x, .024, -9.15-i*2.06, 1.167, 1.373, -HALF, .89-i*.239, 0xffee9d);
  }
  // Soft, tapering stripe with an open center so the road texture stays legible.
  for (const side of sides) {
    for (let j = 0; j < 6; j++) {
      const z = wrap(distance, 4);
      const near = 5.7 + 4*j - z;
      g.rod(0xffdf80, .032, x + side*.921, .034, -near, x + side*.921, .034, -near-1.6, g.flare);
    }
  }
}

function tutorialRunway(g: Stage, state: Readonly<CoreState>, t: number) {
  const { highlightLane, dangerLanes } = state.tutorial;
  const light = pulse(t);
  if (highlightLane !== null) {
    const x = laneX(highlightLane);
    g.plane(g.symbol('runway'), x, .032, -27, 3.04, 50, -HALF, .68 + .31*light);
    for (let i = 0; i < 8; i++) {
      const z = wrap(i*6.25 + t*10, 50);
      const opacity = clamp(Math.min(z, 50-z)*.75) * (.71 + .29*light);
      g.plane(g.symbol('chevron'), x, .05, -2-z, 2.1, 3.95, -HALF, opacity, 0xffaf09);
      g.plane(g.symbol('chevron'), x, .06, -2.42-z, 1.85, 3.2, -HALF, opacity, 0xfffb9c);
    }
  }
  for (const lane of dangerLanes) {
    if (lane === highlightLane) continue;
    for (let j = 0; j < 8; j++) {
      g.plane(g.symbol('danger'), laneX(lane), .029, -6.5-j*5, 2.91, 5, -HALF, .42 + .45*light);
    }
  }

  const e = tutorialTarget(state);
  if (!e) return;
  const x = entityX(e), z = state.z - e.z;
  const d = e.kind === 'boss' ? 7.3 : isGate(e) ? 4.3 : 3.28;
  const size = d*(1 + .15*light);
  const arrow = Math.max(1.57, .04*(g.camera.position.z-z)) * (1+.13*light);
  const top = e.gateTier ? 2.82 + gateTierWidth(g, -z)*.274
    : e.kind === 'brute' ? 4.86 : e.kind === 'crystal' ? 4.25 : 2*targetHeight(e);
  const y = top + arrow*.43 + .5*Math.abs(Math.sin(TAU*1.35*t));
  g.plane(g.symbol('halo'), x, .095, z, size, size*1.37, -HALF, .9, 0xffdc19);
  g.plane(g.symbol('halo'), x, .109, z, size*.78, size*1.06, -HALF, .7+.3*light, cyan);
  g.glow(x, y, z, arrow*1.78, gold, .43+.34*light);
  g.plane(g.symbol('pointer'), x, y, z+.1, arrow, arrow);
}

function weakLane(g: Stage, lane: LaneIndex, dz: number, t: number) {
  const x = laneX(lane);
  const pulse = .5 + .5*Math.sin(t*9);
  g.plane(g.symbol('beacon'), x, .046, -dz/2, 3.02, dz, -HALF, .78 + .22*pulse);
  // Stretch in depth to compensate for the low viewing angle over the asphalt.
  const z = Math.min(16, dz*.72), w = 2.18 + .26*pulse;
  g.plane(g.symbol('reticle'), x, .069, -z, w, Math.min(z, w*2.45), -HALF);
}

interface CarAnimation {
  spin: number;
  shot: number;
  barrel: number;
  evolve: number;
}

function turret(g: Stage, state: Readonly<CoreState>, anim: CarAnimation, t: number) {
  const tier = state.weaponTier, hot = state.overdriveActive;
  const recoil = Math.max(anim.shot, clamp(state.recoilTimer/.065));
  const flash = Math.max(anim.shot, clamp(state.muzzleFlashTimer/.045));
  const end = barrelEnds[tier], plasma = tier === 4;
  const color = hot ? gold : plasma ? cyan : 0xffa212;
  const width = tier === 1 ? .96 : 1.34;
  g.push(0, 2.047, -.176);
  g.part(g.tube, iron, 0, 0, 0, .86, .12, .86);
  g.part(g.tube, brass, 0, .11, 0, .64, .12, .64);
  g.part(g.box, steel, 0, .26, 0, .34, .24, .32);
  g.push(0, .48, .18*recoil, .09*recoil-.035, 0, 0, 1+.25*anim.evolve);
  g.part(g.round, iron, 0, 0, .061, width, .53, .79);
  g.part(g.round, plasma ? 0x1c459a : brass, 0, .06, .19, width+.09, .42, .38);
  g.part(g.round, ink, 0, .04, .38, width*.86, .27, .13);
  for (const s of sides) {
    g.part(g.box, color, s*width*.29, .04, .46, .12, .18, .06);
    g.part(g.box, steel, s*.28, .289, -.08, .136, .13, .64);
  }
  if (tier === 3) {
    g.part(g.tube, iron, 0, .05, .56, .65, .32, .65, HALF);
    for (let i = 0; i < 6; i++) {
      const a = i*TAU/6+t*18;
      g.part(g.post, gold, .205*Math.cos(a), .05+.205*Math.sin(a), .73, .12, .12, .08, 0, 0, a);
    }
  }
  if (hot) {
    g.glow(0, .03, .68, 3.56+.36*pulse(t), gold, .53);
    g.plane(g.symbol('halo'), 0, -.14, 0, 2.19+.27*pulse(t), 2.56, -HALF, .74, gold);
  }
  for (let i = 0; i < ports[tier].length; i++) {
    const x = ports[tier][i];
    const active = anim.barrel === i;
    const z = -end + (active ? .155*recoil : 0);
    const w = tier === 3 ? .28 : plasma ? .52 : .35;
    g.part(g.tube, steel, x, .06, z/2, w*.75, -z, w*.75, HALF);
    g.part(g.tube, iron, x, .06, z+.15, w, .34, w, HALF);
    g.part(g.tube, color, x, .06, z+.042, w+.022, .085, w+.022, HALF);
    if (plasma) {
      for (let j = 0; j < 3; j++) g.part(g.tube, color, x, .06, -.45-j*.21, w, .085, w, HALF);
      g.glow(x, .13, z, 1.54, color, .67);
    }
    if (active && flash > 0) {
      const size = (hot ? 1.78 : tier === 2 ? 1.59 : 1.33)*Math.sqrt(flash);
      g.glow(x, .14, z, size*1.7, color, .93);
      g.plane(g.symbol('star'), x, .16, z-.18, size*1.33, size, -.42, 1, color, true, false, t*8);
      g.part(g.stone, white, x, .06, z-.29, .36, .36, size*.61);
    }
  }
  g.pop();
  g.pop();
}

function chargeRack(g: Stage, state: Readonly<CoreState>, t: number) {
  // A ten-cell gauge replaces the old finite magazine.
  const hot = state.overdriveActive, cells = hot ? 10 : state.overdriveCharge / 10;
  g.push(0, .91, 1.584, -.1);
  g.part(g.round, steel, 0, 0, 0, 2.071, .695, .205);
  g.part(g.round, ink, 0, .01, .061, 1.971, .61, .191);
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5)*.19;
    const level = clamp(cells-i);
    g.part(g.post, 0x45415b, x, .01, .153, .146, .44, .074);
    g.part(g.post, hot ? gold : cyan, x, -.21 + .22*level, .205, .146, .44*level, .06);
  }
  if (hot) g.glow(0, .09, .368, 1.77, gold, .28+.29*pulse(t));
  g.pop();
}

function buggy(g: Stage, state: Readonly<CoreState>, anim: CarAnimation, t: number) {
  const blue = 0x2563eb, light = 0x3b82f6, dark = 0x1e3a8a;
  const x = LANE_WIDTH * state.laneVisualX;
  const lean = clamp(state.laneTilt, -.18, .18);
  const blink = state.invulnTimer > 0 && Math.sin(32*t) > 0;
  const treads = g.software ? 10 : 14;
  g.shadow(x + .24, .048, 4.35, 4.94);
  g.push(x, 0, 0, 0, lean*.35);
  for (const side of sides) {
    for (const z of axles) {
      const wx = 1.343*side;
      g.shadow(wx, z, .89, 1.57);
      g.push(wx, .579, z, anim.spin);
      g.part(g.tube, tire, 0, 0, 0, 1.137, .63, 1.137, 0, 0, HALF);
      for (let j = 0; j < treads; j++) {
        const a = j * TAU/treads;
        g.part(g.box, 0x32303a, 0, Math.cos(a)*.551, Math.sin(a)*.551, .668, .147, .187, a, .155*side);
      }
      g.part(g.tube, steel, side*.331, 0, 0, .66, .071, .66, 0, 0, HALF);
      g.part(g.tube, iron, side*.37, 0, 0, .489, .068, .489, 0, 0, HALF);
      g.part(g.tube, brass, side*.421, 0, 0, .216, .092, .216, 0, 0, HALF);
      g.pop();
    }
    g.part(g.tube, iron, 0, .5, side*1.117, .209, 2.29, .209, 0, 0, HALF);
  }
  g.push(0, .099 + .024 * Math.sin(t*10), 0, -.027*anim.shot, 0, lean);
  g.part(g.round, tire, 0, .59, .024, 1.96, .613, 3.45);
  g.part(g.round, blink ? white : blue, 0, .924, 0, 2.238, .68, 3.224);
  g.part(g.round, light, 0, 1.247, -1.225, 2.16, .257, 1.2);
  g.part(g.round, dark, 0, 1.204, .209, 1.916, .32, 1.78);
  g.part(g.round, iron, 0, .466, 1.649, 2.53, .245, .293);
  g.part(g.round, steel, 0, .517, 1.739, 2.31, .115, .189);
  g.part(g.round, steel, 0, .515, -1.789, 2.31, .182, .19);
  for (const s of sides) {
    for (const z of axles) {
      g.part(g.round, dark, 1.187*s, 1.142, z, .718, .211, 1.169);
      g.part(g.round, blink ? gold : light, 1.182*s, 1.226, z, .738, .22, 1.157);
      g.part(g.round, 0x7bc3ff, 1.259*s, 1.331, z, .356, .049, .832);
    }
    g.part(g.round, blue, 1.174*s, .924, 1.486, .347, .696, .37);
    // Bezel, lens, lower reflector and hot center.
    g.part(g.round, tire, 1.169*s, .948, 1.665, .271, .56, .107);
    g.part(g.round, 0xff263c, 1.169*s, .951, 1.728, .184, .44, .08);
    g.part(g.round, 0xffb222, 1.169*s, 1.048, 1.771, .154, .17, .052);
    g.glow(1.169*s, .941, 1.84, .636, 0xff4b13, .66);
    g.part(g.tube, chrome, .783*s, .39, 1.629, .236, .652, .236, HALF);
    g.part(g.tube, ink, .783*s, .389, 1.965, .164, .03, .164, HALF);
    g.part(g.box, steel, .409*s, .482, 1.841, .116, .247, .11);
    g.part(g.round, tire, .447*s, 1.327, .418, .66, .55, .38, -.137);
    g.part(g.round, 0x705046, .447*s, 1.462, .474, .412, .193, .266);
    // Tubular roll cage with swept rear supports.
    const bx = s*.854;
    g.rod(steel, .078, s*.92, 1.232, 1.348, bx, 1.95, .461);
    g.rod(steel, .077, bx, 1.95, .461, bx, 1.95, -.725);
    g.rod(iron, .071, bx, 1.95, -.725, s*.939, 1.249, -1.116);
    g.rod(iron, .063, bx, 1.95, .461, bx, 1.223, .412);
    for (const z of rollBars) g.part(g.ball, chrome, bx, 1.95, z, .165, .165, .165);
  }
  for (const z of rollBars) g.rod(steel, .077, -.854, 1.95, z, .854, 1.95, z);
  g.push(.493, 1.681, .244, 0, -1.202);
  g.part(g.ball, 0xc37a49, 0, 0, 0, .524, .538, .513);
  g.part(g.tube, ink, 0, .04, 0, .547, .106, .556);
  for (const s of sides) g.part(g.ball, 0xff8714, s*.18, .053, -.184, .242, .219, .253);
  g.part(g.ball, tire, 0, .176, .03, .566, .258, .58);
  g.part(g.round, blue, 0, .139, .263, .476, .084, .361);
  g.pop();
  g.part(g.round, dark, 0, 1.976, -.128, .944, .08, .798);
  g.part(g.round, tire, 0, 1.256, 1.053, 1.594, .109, .417);
  g.part(g.round, iron, 0, 1.362, 1.048, .96, .246, .367);
  for (const s of sides) {
    g.part(g.box, steel, s*.309, 1.386, 1.052, .083, .232, .388);
    g.part(g.round, 0x65a3ff, s*1.164, 1.302, 1.483, .273, .043, .172);
  }
  chargeRack(g, state, t);
  turret(g, state, anim, t);
  if (state.hp < state.maxHp) {
    for (const s of sides) {
      g.glow(s*1.1, 1.302, -1.598, 1, 0xff9900, .55+.37*Math.sin(14*t));
      for (let i = 0; i < 3; i++) {
        const u = wrap(t*1.45 + i/3 + s*.32, 1);
        g.mist(s*(1.14+.2*u), 1.33+u, -1.29 + u, .22+.45*u, 0x3a3341, .51*(1-u));
      }
    }
  }
  if (blink) g.glow(0, 1.16, 2.01, 4, white, .43);
  g.pop();
  g.pop();
}

function shiftDirection(e: TrackEntity) {
  return (e.shiftTelegraph ?? 0) > 0 && e.shiftTargetLane !== undefined
    ? Math.sign(e.shiftTargetLane - e.lane) : 0;
}

function stalkerBody(g: Stage, skin = 0x96cf42) {
  g.part(g.round, 0x563443, 0, .83, .09, .83, .73, .54, .42);
  g.part(g.round, skin, 0, 1.56, .43, 1.18, .94, .99, -.08);
  g.part(g.round, 0xe50c35, 0, 1.22, .62, 1.23, .38, .96, -.12, 0, -.08);
  g.part(g.point, 0xfc1940, 0, 1.01, 1, .85, .57, .33, PI);
  g.part(g.round, ink, 0, 1.66, .76, 1.37, .51, .65);
  for (const s of sides) {
    g.part(g.round, 0xff8400, s*.326, 1.67, 1.068, .577, .39, .145, 0, 0, s*.14);
  }
}

function stalker(g: Stage, e: TrackEntity, t: number, dz: number) {
  const skin = e.hitFlash > 0 ? white : 0x96cf42;
  const step = Math.sin(12*t);
  const drift = e.lane - 1 - (e.visualLaneX ?? e.lane - 1);
  const hop = 4 * drift * (1 - Math.abs(drift));
  const dir = shiftDirection(e);
  const lean = .49*hop + .13*dir*(e.shiftTelegraph ?? 0);
  const far = dz > (g.lowDetail ? 37 : 52);
  if (!far) g.shadow(0, 0, 2.18, 1.26, .59 - .32*Math.abs(hop));
  g.push(0, .46*Math.abs(hop) + .063*Math.abs(step), 0, 0, .32*hop, -lean);
  for (const s of sides) {
    const swing = s*step;
    // Wide-set boots, flexed knees and opposite arm swings.
    g.part(g.round, tire, s*.33, .44, .09, .34, .56, .42, -.58 + .44*swing, 0, -.38*s);
    g.part(g.round, ink, s*.44, .16, .03 + .27*swing, .39, .24, .63);
    g.part(g.round, skin, s*.57, .89 + .145*swing, .18 - .24*swing, .28, .31, .82, .33, s*.4);
    if (!far) g.part(g.round, tire, s*.73, .79 + .145*swing, .56 - .24*swing, .33, .32, .35);
  }
  if (e.hitFlash > 0) stalkerBody(g, white);
  else g.model(stalkerBody);
  if (!far) for (const s of sides) {
    g.part(g.box, 0xffed6d, s*.326-.083, 1.698, 1.147, .105, .278, .022, 0, 0, -.44);
    g.part(g.point, 0xff1841, -.83, 1.26+.115*s, 0, .214, .84, .21, 0, 0, HALF+.25*s+.11*step);
  }
  g.pop();
  if (dir) {
    const pulse = .5 + .5*Math.sin(12*t);
    const x = dir*(1.47 + .19*pulse), w = 1.43 + .26*pulse;
    g.glow(x, 1.85, 1.18, 2.87, 0xff9a00, .55 + .38*pulse);
    g.plane(g.symbol('shift'), x, 1.85, 1.22, w, w, 0, 1, 0xffffff, false, false, dir > 0 ? 0 : PI);
  }
}

const barY = 4.52, barWidth = 2.39, barFrame = barWidth + .11, barHeight = .47;

// Defer the bars until every visible gate has supplied its actual plaque size.
// Keep bounds in NDC so the clearance uses CSS pixels even on scaled buffers.
class BruteBars {
  readonly pending: TrackEntity[] = [];
  private readonly bounds = Array.from({ length: 96 }, () => new Box3());
  private readonly offsets = new Map<string, number>();
  private readonly anchor = new Vector3();
  private readonly up = new Vector3();
  private used = 0;

  begin() {
    this.used = this.pending.length = 0;
  }

  reset() {
    if (this.offsets.size) this.offsets.clear();
  }

  plaque(camera: PerspectiveCamera, x: number, y: number, z: number, w: number, h: number) {
    if (this.used === this.bounds.length) return;
    const box = this.bounds[this.used];
    // Include the backing, its .021 outline and the front text quad.
    box.min.set(x-w/2-.061, y-h/2-.061, z-.292);
    box.max.set(x+w/2+.061, y+h/2+.061, z+.316);
    box.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
    if (box.min.x <= 1 && box.max.x >= -1 && box.min.y <= 1 && box.max.y >= -1) this.used++;
  }

  private clearOffset(g: Stage, bar: Box3, nearRatio: number, previous: number, release: number) {
    const margin = 2 * 10 / g.viewportHeight; // 8 CSS px plus scaled-buffer raster rounding
    const marginX = margin / g.camera.aspect;
    // Ease back toward the head, then find a clear edge in each direction.
    let above = previous * release, below = above;
    for (let i = 0; i < this.used; i++) {
      const box = this.bounds[i];
      if (bar.max.x < box.min.x-marginX || bar.min.x > box.max.x+marginX) continue;
      // A shift measured at the far face is larger at the near face. Keep
      // both clear, including when passing between two plaques.
      const bottom = box.min.y - margin - bar.max.y;
      const top = box.max.y + margin - bar.min.y;
      const lo = Math.min(bottom, bottom*nearRatio), hi = Math.max(top, top*nearRatio);
      const moveUp = above > lo && above < hi, moveDown = below > lo && below < hi;
      if (moveUp) above = hi;
      if (moveDown) below = lo;
      if (moveUp || moveDown) i = -1; // A new edge can intersect an earlier obstacle.
    }
    // Stay on the same side during a pass. Favor clearing the crown in a close call.
    return above-previous <= previous-below + (bar.max.y-bar.min.y) ? above : below;
  }

  draw(g: Stage, distance: number, dt: number) {
    if (!this.pending.length) return this.reset();
    const camera = g.camera;
    const release = Math.exp(-16*dt);
    this.up.setFromMatrixColumn(camera.matrixWorld, 1);
    for (const e of this.pending) {
      const x = entityX(e), z = distance-e.z;
      const previous = this.offsets.get(e.id) ?? 0;
      this.anchor.set(x, barY, z);
      let scale = 1;
      if ((this.used || previous) && this.used < this.bounds.length) {
        const bar = this.bounds[this.used];
        bar.min.set(x-barFrame/2, barY-barHeight/2, z-.045);
        bar.max.set(x+barFrame/2, barY+barHeight/2, z+.117);
        bar.applyMatrix4(camera.matrixWorldInverse);
        const depth = -bar.min.z, nearRatio = -bar.max.z/depth;
        bar.applyMatrix4(camera.projectionMatrix);
        const offset = this.clearOffset(g, bar, nearRatio, previous, release);
        if (Math.abs(offset) > .0001) {
          this.offsets.set(e.id, offset);
          // Translate along camera up. The farthest corner moves by at least
          // the required distance and no corner changes its screen X.
          this.anchor.addScaledVector(this.up, offset * depth / camera.projectionMatrix.elements[5]);
          if (offset < 0) {
            // Keep lowered segments in front of the helmet at the same apparent size.
            scale = 1 - 2/depth;
            this.anchor.lerp(camera.position, 1-scale);
          }
          // Near-to-far traversal: keep a distant bar off the displaced one.
          bar.min.y += Math.min(offset, offset/nearRatio);
          bar.max.y += Math.max(offset, offset/nearRatio);
          this.used++;
        } else this.offsets.delete(e.id);
      }
      g.push(this.anchor.x, this.anchor.y, this.anchor.z, 0, 0, 0, scale);
      bruteHealth(g, e);
      g.pop();
    }
  }
}

function bruteHealth(g: Stage, e: TrackEntity) {
  const step = barWidth / 3, remaining = Math.ceil(3*e.hp/e.maxHp);
  g.part(g.post, ink, 0, 0, 0, barFrame, barHeight, .09);
  for (let i = 0; i < 3; i++) {
    const color = i >= remaining ? 0x592731 : remaining > 1 ? 0xffb314 : 0xff3131;
    g.part(g.post, color, (i+.5)*step - barWidth/2, 0, .08, step-.105, .29, .074);
  }
}

const phaseColors = [0, 0xffb000, 0xff580a, 0xff092e];

function vest(g: Stage, armored = false) {
  g.part(g.round, 0x432736, 0, .762, 0, .816, .187, .586);
  g.part(g.box, brass, 0, .782, .303, .223, .172, .06);
  for (const s of sides) {
    g.part(g.round, armored ? iron : 0x874533, .273*s, 1.133, 0, .305, .71, .596, 0, 0, -.08*s);
    g.part(g.point, armored ? iron : 0x874533, .323*s, .782, .236, .189, .212, .124, PI);
  }
}

function armor(g: Stage) { vest(g, true); }

function undead(g: Stage, e: TrackEntity, t: number, phase: number) {
  const boss = e.kind === 'boss', armored = e.kind !== 'zombie';
  const heavy = e.kind === 'brute' && e.maxHp >= 28;
  const regal = boss && phase > 0;
  const skin = e.hitFlash > 0 ? white : armored ? 0x5c8f2e : 0x76b83c;
  const light = armored ? 0x81ac37 : 0x98d547;
  const size = boss ? 2.4 : armored ? 1.45 : 1;
  const stride = Math.sin(t * (boss ? 5 : 8));
  const bob = Math.abs(stride) * (boss ? .17 : .092);
  g.shadow(.24*size, -.07, 2.22*size, 1.3*size);
  g.push(0, 0, 0, 0, 0, 0, size);
  for (const s of sides) {
    g.push(s*.213, .704+bob, 0, stride*.54*s);
    g.part(g.round, 0x2e4166, 0, -.23, 0, .319, .531, .354);
    g.part(g.ball, skin, 0, -.514, 0, .27, .33, .28);
    g.part(g.round, armored ? tire : 0x57332b, 0, -.628, .109, .374, .226, .542);
    g.pop();
  }
  g.push(0, bob, 0, .086, .09*stride, .067*stride);
  g.part(g.round, skin, 0, 1.044, 0, .706, .83, .478);
  g.model(armored ? armor : vest);
  if (regal) {
    const core = phaseColors[phase];
    const pulse = .5 + .5*Math.sin(t*(5+phase*2));
    g.part(g.round, tire, 0, 1.117, .23, .89, .69, .35);
    g.part(g.round, brass, 0, 1.116, .428, .53, .53, .19, 0, 0, PI/4);
    g.part(g.round, ink, 0, 1.116, .506, .444, .444, .129, 0, 0, PI/4);
    g.part(g.gem, core, 0, 1.116, .616, .473, .186, .473, HALF);
    g.glow(0, 1.116, .733, 1.12 + phase*.14, core, .51 + .43*pulse);
  }
  for (const s of sides) {
    g.push(s*.481, 1.284, 0, -.166 + .331*stride*s, s*.445, 0);
    const w = armored ? .425 : .264;
    g.part(g.round, skin, 0, 0, .344, w, w, .842);
    g.part(g.round, light, 0, 0, .79, w*1.21, w*1.26, w*1.21);
    if (armored) {
      g.part(g.ball, heavy ? iron : steel, 0, .035, .08, .618, .613, .615);
      if (heavy || regal) g.part(g.tube, gold, 0, .051, .08, .684, .146, .676);
      g.part(g.point, heavy ? gold : chrome, s*.241, .38, .129, .235, .525, .223, 0, 0, -s*.551);
      g.part(g.point, steel, s*.34, .145, .074, .15, .417, .17, 0, 0, -s*1.189);
      g.part(g.box, iron, 0, -.013, .677, .532, .557, .182);
      for (let j = -1; j <= 1; j++) {
        g.part(g.ball, boss ? gold : steel, .125*j, .135, 1.024, .097, .099, .057);
      }
      g.part(g.tube, iron, 0, 0, .527, .52, .23, .52, HALF);
    }
    g.pop();
  }
  g.push(0, 1.841, .102, -.17, .062*stride, -.117*stride);
  g.part(g.round, skin, 0, 0, 0, 1.117, .946, .918);
  g.part(g.round, light, 0, -.298, .271, .841, .45, .504);
  g.part(g.round, 0x461d29, 0, -.271, .53, .659, .266, .085, 0, 0, -.1);
  for (const s of sides) {
    g.part(g.ball, skin, s*.555, -.117, 0, .218, .271, .225);
    g.part(g.box, white, .174*s, s > 0 ? -.241 : -.319, .587, .114, .128, .06);
    g.part(g.ball, ink, .264*s, .041, .438, .482, .506, .194);
    g.part(g.ball, boss ? 0xff5322 : 0xfff8bb, .264*s, .04, .486, .426, .448, .198);
    g.part(g.ball, boss ? gold : ink, .239*s, .051, .582, .146, .185, .089);
    if (armored) g.part(g.box, ink, .241*s, .229, .595, .547, .098, .085, 0, 0, .367*s);
    if (boss) g.glow(s*.262, .045, .727, .898, 0xff4409, .92);
  }
  if (armored) {
    g.part(g.ball, steel, 0, .354, 0, 1.242, .892, 1.131);
    g.part(g.tube, heavy || regal ? gold : iron, 0, .338, 0, 1.348, .174, 1.261);
    if (heavy || regal) {
      for (const s of branches) {
        g.part(g.point, gold, s*.414, .632, .343, .31, s ? .51 : .727, .33, 0, 0, -s*.27);
      }
      g.part(g.box, regal ? phaseColors[phase] : iron, 0, .485, .593, .214, .214, .1, 0, 0, PI/4);
    }
    for (let i = -2; i <= 2; i++) {
      g.part(g.ball, boss ? gold : chrome, Math.sin(i*.48)*.643, .348, Math.cos(i*.48)*.648, .111, .111, .111);
    }
    if (boss) for (const s of sides) {
      if (regal) {
        g.part(g.point, white, s*.84, .817, 0, .496, 1.41, .46, 0, 0, -s*.756);
      } else g.part(g.point, white, s*.647, .682, 0, .33, .974, .382, 0, 0, -s*.602);
      g.part(g.tube, brass, s*.53, .501, 0, .376, .152, .381, 0, 0, -s*.602);
    }
  } else {
    g.part(g.tube, 0x854024, 0, .437, 0, 1.527, .106, 1.334, -.065, 0, -.082);
    g.part(g.round, 0x9d5532, 0, .573, 0, .93, .33, .83, 0, 0, -.082);
    g.part(g.box, gold, 0, .518, .415, .145, .145, .057, 0, 0, .74);
  }
  g.pop();
  g.pop();
  g.pop();
}

function crystalEdges(g: Stage) {
  for (let j = 0; j < 6; j++) {
    const a = j*TAU/6, b = (j+1)*TAU/6;
    const x = Math.sin(a), z = Math.cos(a);
    g.rod(0xfff7a3, .017, x*.608, .512, z*.608, x*.467, 2.274, z*.467, g.flare);
    g.rod(white, .018, x*.467, 2.274, z*.467, 0, 2.972, 0, g.flare);
    g.rod(white, .014, x*.467, 2.274, z*.467, Math.sin(b)*.467, 2.274, Math.cos(b)*.467, g.flare);
  }
}

function crystal(g: Stage, t: number, dz: number) {
  g.shadow(.1, 0, 2.14, 1.65);
  g.part(g.gem, brass, 0, .154, 0, 1.942, .308, 1.886);
  g.part(g.gem, gold, 0, .318, 0, 1.781, .14, 1.754);
  for (const s of branches) {
    const angle = t*.633 + .2;
    g.push(.483*s, s ? .236 : .411 + .075*Math.sin(t*3), s ? .223 : 0, 0, angle, 0, s ? .38 : 1);
    g.part(g.shard, 0xffa413, 0, .251, 0, 1.21, .53, 1.21, PI);
    g.part(g.gem, 0xfbbf24, 0, 1.391, 0, 1.21, 1.772, 1.21);
    g.part(g.shard, 0xfef08a, 0, 2.616, 0, .922, .716, .922);
    if (!s || dz < 22) g.model(crystalEdges);
    g.pop();
  }
  g.glow(0, 1.79, .693, 4.419, 0xffbc17, .324+.103*Math.sin(4*t));
  g.glow(0, .48, .806, 2.42, 0xffcc4a, .647);
  if (dz < 46) for (let j = 0; j < 5; j++) {
    const a = j*TAU/5 + 1.7*t;
    const size = .174 + .192*seed(j);
    g.plane(g.symbol('star'), .957*Math.cos(a), 1.796 + 1.38*Math.sin(a*2), Math.sin(a),
      size, size, 0, .947, 0xfff58e, true);
  }
  if (!g.title && dz < 28 && dz >= 0) g.plane(g.label('RICOCHET!'), 0, 3.89, 0, 3.534, .72, 0, clamp((28-dz)/5));
}

function supplyBox(g: Stage) {
  g.part(g.round, 0x9a5128, 0, 0, 0, 1.649, 1.449, 1.457);
  for (const s of sides) {
    g.part(g.box, gold, 0, s*.692, 0, 1.756, .164, 1.558);
    g.part(g.box, gold, s*.736, 0, 0, .161, 1.538, 1.542);
    g.part(g.box, gold, 0, .766, 0, 1.831, .093, .177, 0, s*.668);
    for (const j of sides) {
      g.part(g.round, gold, s*.732, j*.637, .733, .32, .293, .267);
      g.part(g.ball, iron, s*.73, j*.637, .864, .105, .105, .065);
    }
  }
  g.part(g.box, brass, 0, .159, 0, 1.704, .136, 1.548);
  g.part(g.round, gold, 0, 0, .811, .485, .539, .236);
  g.part(g.ball, ink, 0, 0, .93, .167, .219, .099);
}

function supply(g: Stage, e: TrackEntity, t: number) {
  g.shadow(.15, 0, 2.54, 2.036);
  g.push(0, .949+.081*Math.sin(3*t), 0, 0, 0, .08*clamp(e.hitFlash*10));
  g.model(supplyBox);
  if (e.hp < e.maxHp) {
    g.plane(g.symbol('crack'), 0, 0, 1.01, 1.56, 1.44, 0, clamp(1 - e.hp/e.maxHp + e.hitFlash*6));
  }
  g.plane(g.label('+POWER'), 0, 1.36, .19, 2.82, .89);
  g.glow(0, .42, .79, 3.22, gold, .32);
  g.pop();
}

function gateFrame(g: Stage, danger = false) {
  for (const s of sides) {
    g.part(g.round, danger ? 0xd9082a : 0x0284c7, s*1.368, 1.457, 0, .361, 2.932, .569);
    g.part(g.round, iron, s*1.372, .275, 0, .552, .55, .768);
    g.part(g.round, danger ? 0xff2441 : 0x38bdf8, s*1.112, 2.918, 0, .388, .946, .524, 0, 0, s*.812);
    g.part(g.box, danger ? 0xff8832 : cyan, s*1.348, 1.591, .31, .115, 1.924, .087);
  }
}
function redFrame(g: Stage) { gateFrame(g, true); }

function gateTierWidth(g: Stage, dz: number) {
  const units = 2*(dz + g.camera.position.z) * Math.tan(g.camera.fov*PI/360) / g.viewportHeight;
  return clamp(116*units, 4.8, 7.4);
}

function gate(g: Stage, e: TrackEntity, t: number, dz: number, x: number) {
  const danger = e.value < 0, color = danger ? 0xff1436 : 0x21cfff;
  const flash = clamp(e.hitFlash*10);
  g.shadow(0, 0, 3.446, 1.154);
  g.model(danger ? redFrame : gateFrame);
  for (const s of sides) g.glow(s*1.298, 1.556, .45, 1.57+flash, color, .52+.42*flash);
  g.plane(g.symbol('curtain'), 0, 1.452, 0, 2.481, 2.904, 0, .73+.12*Math.cos(5*t), color);
  // A tier gate stacks its value inside the lintel to keep the beacon
  // above the weapon name. Keep the flashing impact below both plaques.
  const hitY = e.gateTier ? .87 : 1.37;
  if (e.hitFlash > 0) impact(g, hitY, .51, Math.max(0, .075-e.hitFlash), e.animPhase, color);
  const k = 1 + .13*flash;
  const w = (e.gateTier ? 2.27 : 2.76)*k, h = (e.gateTier ? 1.17 : 1.47)*k;
  const y = e.gateTier ? 2.7 - h/2 : 2.45 + h/2;
  if (dz >= 0) g.bars.plaque(g.camera, x, y, -dz, w, h);
  g.part(g.round, ink, 0, y, 0, w+.08, h+.08, .542);
  g.plane(g.label(gateText(e.value)), 0, y, .316, w, h);
  if (e.gateTier) {
    const tw = gateTierWidth(g, dz), th = tw*.274, ty = 2.82+th/2;
    if (dz >= 0) g.bars.plaque(g.camera, x, ty, -dz, tw, th);
    g.part(g.round, ink, 0, ty, 0, tw+.08, th+.08, .542);
    g.plane(g.label(WEAPON_BADGE_LABELS[e.gateTier]), 0, ty, .316, tw, th);
  }
  const filled = e.value >= (e.maxGateValue ?? 5) ? 1 : clamp((e.gateHits ?? 0)/(e.gateHitsPerTick || 4));
  g.part(g.post, ink, 0, .35, .36, 2.58, .39, .16);
  g.part(g.post, flash > .7 ? white : danger ? 0xff8121 : cyan, (filled-1)*1.19, .35, .46, 2.38*filled, .234, .08);
  g.glow(0, .35, .51, 2.5, color, .32+.63*flash);
  for (let j = 0; j < 2; j++) {
    const u = wrap(t*.92+j/2, 1);
    g.plane(g.symbol('chevron'), 0, u*(e.gateTier ? .86 : 1.75)+.56, .268, 1.118, .58, 0, Math.sin(PI*u),
      danger ? 0xffac57 : 0xb1f9ff, false, false, danger ? PI : 0);
  }
}

// Mid-distance horde members retain faces, swinging arms, bob and running
// legs. Bake the rigid torso and hat together instead of shading tiny bevels.
function packBody(g: Stage) {
  g.part(g.post, 0x874533, 0, 1.07, 0, .83, .84, .56);
  g.part(g.post, 0x76b83c, 0, 1.835, .09, 1.12, .93, .93);
  g.part(g.post, 0x854024, 0, 2.297, .08, 1.5, .13, 1.25, 0, 0, -.07);
  g.part(g.post, 0x9d5532, 0, 2.449, .08, .95, .31, .82);
  g.part(g.post, 0x461d29, 0, 1.565, .574, .69, .25, .067, 0, 0, -.1);
  for (const s of sides) {
    g.part(g.post, white, .174*s, 1.57+.04*s, .615, .13, .13, .035);
    g.part(g.stone, 0xfff8bb, .262*s, 1.89, .566, .42, .47, .19);
    g.part(g.post, ink, .235*s, 1.92, .685, .157, .196, .07);
  }
}

function packWalker(g: Stage, t: number) {
  const stride = Math.sin(t*8);
  const bob = .09*Math.abs(stride);
  g.shadow(.13, 0, 2.08, 1.24);
  g.push(0, bob, 0, .06, .09*stride, .068*stride);
  g.model(packBody);
  for (const s of sides) {
    g.part(g.post, 0x76b83c, .61*s, 1.29, .42, .27, .31, .97, -.13 + .4*s*stride, .32*s);
    g.part(g.post, 0x98d547, .76*s, 1.36 - .31*s*stride, .89, .34, .36, .32);
    g.part(g.post, 0x2e4166, .22*s, .41, 0, .34, .69, .36, .55*stride*s);
    g.part(g.post, 0x57332b, .22*s, .119, .09-.23*s*stride, .39, .24, .52);
  }
  g.pop();
}

function distantWalker(g: Stage, heavy = false, crowned = false) {
  const skin = heavy ? 0x5c8f2e : 0x76b83c;
  g.part(g.post, 0x2e4166, 0, .38, 0, .671, .76, .5);
  g.part(g.post, heavy ? iron : 0x874533, 0, 1.12, 0, .84, .8, .58);
  g.part(g.post, skin, 0, 1.866, .15, 1.11, .972, .85);
  g.part(g.post, heavy ? steel : 0x854024, 0, 2.341, .16, 1.309, .33, 1.034);
  if (crowned) g.part(g.post, gold, 0, 2.374, .68, 1.37, .183, .117);
  for (const side of sides) {
    g.part(g.post, skin, side*.654, 1.31, .35, .376, .381, .922);
    g.part(g.software ? g.post : g.stone, white, side*.236, 1.957, .59, .356, .365, .111);
  }
}

function distantBrute(g: Stage) { distantWalker(g, true); }
function distantHeavy(g: Stage) { distantWalker(g, true, true); }

function drum(g: Stage) {
  g.part(g.tube, red, 0, .961, 0, 1.326, 1.924, 1.326);
  for (const y of drumRibs) {
    g.part(g.tube, 0x932320, 0, y, 0, 1.407, .121, 1.407);
    g.part(g.tube, 0xff5334, 0, y+.041, 0, 1.415, .053, 1.415);
  }
  g.part(g.tube, gold, 0, .965, 0, 1.337, .789, 1.337);
  g.part(g.tube, iron, .34, 1.95, 0, .242, .082, .242);
}

function barrier(g: Stage) {
  for (const s of sides) {
    for (const j of sides) g.part(g.box, 0x945027, s*.94, .826, j*.217, .227, 1.785, .218, -j*.327);
    g.part(g.tube, red, s*.938, 1.852, 0, .32, .281, .32);
  }
  for (const y of barricadeRails) {
    g.part(g.box, 0x5c3024, 0, y, .303, 2.686, .565, .218);
    for (const s of sides) g.part(g.ball, steel, s*1.199, y, .458, .133, .136, .079);
  }
}

function target(g: Stage, e: TrackEntity, distance: number, time: number, phase = 0, focused = false) {
  const dz = e.z - distance;
  const far = g.software ? (isGate(e) || e.kind === 'boss' || focused ? LANDMARK_FAR : ENTITY_FAR) : TARGET_FAR;
  if (!e.alive || dz < -1.5 || dz > far) return;
  const t = time + e.animPhase;
  const x = entityX(e);
  // Plaques use exact world-space bounds for brute clearance. Their number
  // panel pulses independently, while the frame stays anchored to the road.
  const kick = isGate(e) ? 0 : clamp(e.hitFlash*10) * (e.kind === 'boss' ? .025 : .072);
  g.push(x, 0, -dz, 0, 0, 0, 1+kick+(focused && !isGate(e) ? pulse(time)*.045 : 0));
  // The sole boss bar belongs to the HUD. Brutes keep their segments at both LODs.
  if (e.kind === 'brute') g.bars.pending.push(e);
  // Distant walkers are only a few dozen pixels tall. Keep the hat, eyes,
  // pants and arm silhouettes and reserve fingers and armor rivets for close-ups.
  const distant = g.software && e.kind === 'zombie' && !g.title ? 18 : g.lowDetail ? 23 : 52;
  if (dz > distant && (e.kind === 'zombie' || e.kind === 'brute')) {
    const heavy = e.kind === 'brute';
    g.push(0, .06*Math.sin(t*8), 0, 0, 0, 0, heavy ? 1.45 : 1);
    g.model(!heavy ? distantWalker : e.maxHp >= 28 ? distantHeavy : distantBrute);
    if (e.hitFlash > 0) g.glow(0, 1.52, .97, 3.3, white, clamp(e.hitFlash*10));
    g.pop();
    g.pop();
    return;
  }
  switch (e.kind) {
    case 'boss': case 'zombie': case 'brute':
      if (g.software && e.kind === 'zombie' && dz > 6) packWalker(g, t);
      else undead(g, e, t, phase);
      break;
    case 'shifter':
      stalker(g, e, t, dz);
      break;
    case 'crystal':
      crystal(g, t, dz);
      break;
    case 'supply_crate':
      supply(g, e, t);
      break;
    case 'evo_gate': case 'penalty_gate':
      gate(g, e, t, dz, x);
      break;
    case 'barrel':
      g.shadow(.099, 0, 1.955, 1.782);
      g.model(drum);
      g.plane(g.symbol('fire'), 0, .981, .691, .839, .836);
      g.glow(.319, 1.822, .55, .754, 0xffaf56, .416 + .314*Math.sin(4*t));
      break;
    case 'barricade':
      g.shadow(.098, 0, 3.11, 1.063);
      g.model(barrier);
      for (const s of sides) g.glow(s*.938, 1.917, .171, .686, 0xff3516, .693+.282*Math.sin(t*5));
      for (const y of barricadeRails) g.plane(g.symbol('stripes'), 0, y, .435, 2.595, .485);
      break;
  }
  if (e.hitFlash > 0 && !isGate(e)) {
    const boss = e.kind === 'boss';
    g.glow(0, targetHeight(e), boss ? 2.5 : 1.141, boss ? 6.2 : 4.04, white, clamp(e.hitFlash*9));
  }
  g.pop();
}

// A title-screen tableau uses the same models as play, with the crystal close
// enough to see under the menu. It never alters simulation or tutorial state.
const showcase: TrackEntity[] = ([
  ['zombie', 0, 4, -.5], ['crystal', 2, 5.5], ['zombie', 0, 7, .94],
  ['zombie', 0, 9, -.78], ['zombie', 1, 10], ['barrel', 2, 12],
  ['evo_gate', 0, 15], ['penalty_gate', 2, 27],
] as const).map(([kind, lane, z, subX]) => ({
  kind, lane, z, subX, value: kind === 'penalty_gate' ? -2 : 2, gateTier: kind === 'evo_gate' ? 2 : undefined, hp: 1, maxHp: 1,
  id: String(z), alive: true, hitFlash: 0, animPhase: z,
}));

function projectiles(g: Stage, state: Readonly<CoreState>, t: number) {
  const streak = g.symbol('tracer');
  for (const p of state.projectiles) {
    const dz = p.z - state.z;
    if (!p.alive || dz < 0 || dz > TARGET_FAR) continue;
    // Converge from the live muzzle into the lane as the buggy changes lanes.
    const x = mix(state.laneVisualX*LANE_WIDTH, laneX(p.lane), clamp(dz/7)) + p.barrelOffset;
    const y = mix(2.62, 1.43, clamp(dz/23));
    const hot = state.overdriveActive || p.overdrive;
    const hue = hot ? 0xffd337 : p.tier === 4 ? cyan : p.tier === 3 ? 0xff6a2d : 0xff9914;
    const size = (hot ? .96 : .71) + .009*dz;
    const length = Math.min(dz+.42, hot ? 3.9 : 2.86);
    const z = -Math.max(1.54, dz-length*.32);
    g.plane(streak, x, y, z, size, length, -1.42, 1, hue, true);
    g.plane(streak, x, y+.015, z, size*.42, length*.82, -1.42, .98, white, true);
    g.glow(x, y+.07, z-.15, size*1.36, hue, .53);
  }
  if (!state.overdriveActive) return;
  for (const side of sides) {
    for (let j = 0; j < 10; j++) {
      const u = wrap(j*.3+t*1.74, 1);
      g.plane(streak, side*(5.54 + seed(j)*5.2), .7 + seed(j+27)*4.45, u*37-34,
        .32, 8+seed(j)*6, -HALF, .57*Math.sin(u*PI), 0xffd94c, true);
    }
  }
}

const defaultTurns = [3, 6, 14, 19];

function lightning(g: Stage, ev: SimEvent, distance: number, age: number) {
  const crystal = ev.type === 'crystal_ricochet';
  const points = ev.arcPoints;
  const fade = clamp((.364-age)*5);
  const hue = crystal ? 0xffb515 : cyan;
  // Lift the far turns to preserve the Z in perspective, especially in portrait.
  let x = laneX(points?.[0]?.lane ?? ev.lane), y = crystal ? .731 : 1.548;
  let z = distance - (points?.[0]?.z ?? ev.z);
  for (let i = 1; i < (points?.length || defaultTurns.length+1); i++) {
    if (age < (i-1)*.018) break;
    const startX = x, startY = y, startZ = z;
    const endX = laneX(points?.[i]?.lane ?? (i%2 ? 0 : 2));
    const turnZ = points?.[i]?.z ?? ev.z + defaultTurns[i-1];
    const endY = crystal ? .731 + clamp((turnZ-ev.z)/23)*3.368 : 1.548;
    for (let j = 1; j <= 5; j++) {
      const nextX = mix(startX, endX, j/5);
      const nextY = mix(startY, endY, j/5)
        + (j === 5 ? 0 : (seed(i*10 + j + Math.floor(32*age))-.5)*.63);
      const nextZ = mix(startZ, distance-turnZ, j/5);
      if (crystal) g.bolt(x, y, z, nextX, nextY, nextZ, fade);
      else {
        g.rod(hue, .149*fade, x, y, z, nextX, nextY, nextZ, g.flare);
        g.rod(white, .066*fade, x, y+.092, z+.106, nextX, nextY+.092, nextZ+.106, g.flare);
      }
      g.glow(nextX, nextY, nextZ+.149, 1.82, hue, .32*fade);
      x = nextX; y = nextY; z = nextZ;
    }
    g.plane(g.symbol('star'), x, y, z+.147, 2.36, 2.36, 0, .8*fade, white, true);
  }
}

interface Effect {
  ev: SimEvent;
  age: number;
  caption: string;
  x: number;
  color: number;
  value: number;
}

const elevations = [4.9, 6.2, 7.4];

// One pickup and two chain captions. Keep their lifetimes separate from the
// underlying sparks and explosions so merging text never erases an impact.
class SkyCallouts {
  private readonly slots: (Effect | null)[] = [null, null, null];
  private readonly point = new Vector3();

  reset() {
    this.slots.fill(null);
  }

  retire(fx: Effect) {
    const i = this.slots.indexOf(fx);
    if (i >= 0) this.slots[i] = null;
  }

  show(fx: Effect, pickup: boolean) {
    const { ev } = fx;
    // Give a phase change its own row and retire it on the final impact.
    if (ev.type === 'boss_phase_shift' || ev.type === 'kill_boss') this.slots.fill(null);
    let slot = pickup ? 0 : 1;
    for (let i = 0; i < this.slots.length; i++) {
      const prev = this.slots[i];
      if (!prev) continue;
      if (prev.age >= 1) {
        this.slots[i] = null;
        continue;
      }
      if (prev.ev.type === ev.type) {
        if (ev.time - prev.ev.time <= .22 + 1e-9) {
          if (ev.type === 'barrel_explode') {
            fx.value = Math.max(prev.value, fx.value);
            fx.caption = combos[fx.value];
          }
        }
        this.slots[i] = null;
      } else if (!pickup && (Math.abs(elevations[i] - elevations[1]) < 1.2 ||
                 Math.abs(laneX(prev.ev.lane) - laneX(ev.lane)) < 3.5)) {
        slot = 2;
      }
    }
    if (slot && this.slots[slot]) {
      const alternate = 3 - slot;
      if (!this.slots[alternate]) slot = alternate;
      else {
        if (ev.type === 'lane_switch') return;
        // Keep the prism cue visible through a dense chain.
        if (this.slots[slot]?.ev.type === 'crystal_ricochet') slot = alternate;
      }
    }
    this.slots[slot] = fx;
  }

  draw(g: Stage, state: Readonly<CoreState>, width: number, height: number) {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const fx = this.slots[i];
      if (fx && fx.age < 1) count++;
      else this.slots[i] = null;
    }
    if (!count) return;

    const camera = g.camera;
    const portrait = camera.aspect < .85;
    const last = state.entities.at(-1);
    const bossZ = last?.kind === 'boss' && last.alive ? last.z - state.z : Infinity;
    const boss = !!bossTarget(state);
    const banner = boss || state.tutorial.active;
    const compact = width <= 840 || height <= 580;
    const phase = boss && this.slots.some(fx => fx?.ev.type === 'boss_phase_shift');
    // Match the CSS breakpoints without reading layout. Wide screens stack
    // the coach and health bar 128px to the right of the viewport center.
    const wide = width >= 1160 && height >= 581;
    const barBottom = width <= 640 ? 192 : compact ? 164 : 196;
    const side = banner && !portrait && width >= (phase ? 560 : 740);
    const centerGap = !banner && width >= (compact ? 780 : 1024);
    // Reserve the horn tips and a little headroom for the bobbing helmet.
    let bottom = (1 - this.point.set(0, camera.position.y, -10).project(camera).y) * height/2 - 7;
    let left = 12;
    const right = width - 12;
    const hudBottom = compact ? 108 : 135;
    let top = centerGap ? 12 : hudBottom;
    if (side) {
      top = height <= 580 && state.tutorial.active ? 124 : compact ? 66 : 88;
      const halfBanner = wide ? Math.min(484, width - 840)/2 : boss ? 205 : 242;
      left = width/2 + (wide ? 128 : 0) + halfBanner + 14;
      if (boss) {
        // Allow for bilinear filtering at the lower software resolution.
        if (wide) left = Math.max(left, width/2 + 128 + Math.min(205, halfBanner) + 37);
        const edge = this.point.set(3.7, 8.6, .25 - bossZ).project(camera);
        left = Math.max(left, (1 + edge.x)*width/2 + 10);
      }
    } else {
      // The mobile dashboard has a third row for the progress pill. Reserve
      // the shadow and a clear gap even at the top of a three-reward stack.
      if (camera.aspect < 1 && !boss) top = Math.max(top, 144);
      if (banner) top = width <= 640 ? 166 : width <= 840 ? 174 : 208;
      if (boss) top = Math.max(top, barBottom + (portrait && height >= 800 ? 15 : 5));
      // Account for camera yaw on either side of the boss.
      if (bossZ <= TARGET_FAR) {
        for (const sign of sides) {
          const edge = this.point.set(sign*3.7, 8.6, .25 - bossZ).project(camera);
          bottom = Math.min(bottom, (1 - edge.y)*height/2 - 8);
        }
      }
    }
    // Short phones may have no strip of sky between the HUD and the horns.
    // In that case use the free space beside the helmet, below the banner.
    if (phase && (bottom - top < 30*count || right - left < 82)) {
      const edge = this.point.set(3.7, 8.6, .25 - bossZ).project(camera);
      left = (1 + edge.x)*width/2 + 5;
      top = barBottom + 5;
      bottom = top + Math.min(42, height*.068)*count;
    }
    // Keep a vacant slot empty when there is room. Expiring a short dodge
    // caption must not make the crystal refund drop a row mid-animation.
    const fixedRows = !banner && bottom - top >= height * (portrait ? .135 : .166);
    const stride = Math.min(height * (portrait ? .063 : .078), (bottom - top) / (fixedRows ? 3 : count));
    if (stride < 12 || right <= left) {
      return;
    }
    const units = 20 * Math.tan(camera.fov * PI/360) / height;
    let row = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const fx = this.slots[i];
      if (!fx) continue;
      const elevation = boss ? Math.max(6.8, elevations[i]) : elevations[i];
      const anchor = this.point.set(laneX(fx.ev.lane), elevation, -Math.max(3, fx.ev.z - state.z)).project(camera);
      const center = bottom - ((fixedRows ? i : row++) + .5)*stride;
      const h = stride * (.78 + .085*Math.sin(clamp(fx.age*6)*PI));
      const pad = (stride - h) / 2;
      const y = clamp((1-anchor.y)*height/2, center, center+pad) - pad*fx.age;
      const nearHud = centerGap && y - h/2 < hudBottom;
      const minX = nearHud ? (compact ? 412 : 544) : left;
      const maxX = nearHud ? width - (compact ? 220 : 278) : right;
      const w = Math.min(maxX - minX, h * fx.caption.length / 2.17 * (portrait ? .78 : 1));
      const x = clamp((1 + anchor.x * (i ? .35 : 1))*width/2, minX + w/2, maxX - w/2);
      const texture = g.label(fx.caption);
      const opacity = clamp((1-fx.age)*4);
      // Draw the cached callouts in the WebGL pass to keep the HUD layers stable.
      g.plane(texture, (x-width/2)*units, (height/2-y)*units, -10,
        w*units, h*units, 0, opacity, 0xffffff, false, true);
    }
  }
}

function burst(g: Stage, ev: SimEvent, age: number, color: number, count: number) {
  const u = age/.631;
  if (u >= 1) return;
  const mob = ev.type === 'kill_zombie' || ev.type === 'kill_brute';
  if (g.software) count = mob ? 3 : Math.ceil(count * .45);
  for (let i = 0; i < count; i++) {
    const n = ev.id * 41 + i;
    const a = i * 2.4;
    const r = (.7 + seed(n+1)*3.096) * Math.sqrt(u);
    const y = 1.292 + age * (2.989 + seed(n)*8.154 - age*16);
    if (y < 0) continue;
    if (!g.takeParticle(g.software && mob ? 20 : 0)) break;
    const w = (.146+seed(n+8)*.262)*(1-u);
    g.part(g.post, i%3 ? color : white, Math.cos(a)*r, y, Math.sin(a)*r, w, w*1.94, w,
      age*15, a, age*19+i);
  }
}

function explosion(g: Stage, ev: SimEvent, age: number) {
  if (age > .82) return;
  const u = age/.82;
  const k = Math.sin(Math.sqrt(u)*PI);
  for (let j = 0; j < 9; j++) {
    if (!g.takeParticle()) break;
    const a = TAU*j/9;
    const r = (j%2 ? 2.6 : 1.973)*Math.sqrt(u);
    const w = (1.47+.97*seed(j))*k;
    const y = 1.025 + u * (1.871 + 3.473*seed(j+7));
    g.part(g.stone, u < .36 ? 0xff7317 : j%2 ? 0x41323a : 0x625057,
      Math.cos(a)*r, y, Math.sin(a)*r, w, w*1.14, w, a, u*4);
  }
  if (u < .55) {
    const v = 1-u/.55;
    g.part(g.ball, 0xffb416, 0, 1.669, .543, 4.085*k, 4.23*k, 3.018*k);
    g.part(g.ball, white, 0, 1.632, 1.535, 3.091*k, 3.012*k, 2.234*k);
    g.glow(0, 1.685, 2.748, 7.5, 0xff8724, .55*v);
    g.plane(g.symbol('star'), 0, 1.721, 2.679, 6*k, 6*k, 0, .67*v, gold, true);
  }
  burst(g, ev, age, 0x6c3531, 24);
}

// Analytic trajectories keep sparks independent of frame rate and avoid
// allocating and updating an object per fragment.
function impact(g: Stage, y: number, z: number, age: number, seedId: number, color: number, flip = false) {
  const u = age / (flip ? .42 : .158);
  if (u >= 1 || (!flip && !g.takeImpact())) return;
  const reach = (.16 + Math.sqrt(u)) * (flip ? 2.66 : 1.06);
  const fade = 1-u;
  g.glow(0, y, z, (flip ? 5 : 2.43)*fade, color, fade);
  g.plane(g.symbol('star'), 0, y, z, 2.35*fade, 2.35*fade, 0, fade, white, true, false, seedId+u);
  const shards = g.software ? (flip ? 10 : 3) : (flip ? 21 : 7);
  for (let i = 0; i < shards; i++) {
    if (g.software && !g.takeParticle(20)) break;
    const a = i*2.4 + seedId;
    const r = reach*(.69 + .59*seed(seedId+i));
    const w = (.054 + .061*fade) * (flip ? 1.54 : 1);
    g.part(g.post, i%2 ? color : flip ? gold : white, Math.sin(a)*r, y+Math.cos(a)*r, z+i*.013,
      w, (.21+.49*fade)*(flip ? 1.42 : 1), w, 0, 0, -a);
  }
}

function drawEffect(g: Stage, fx: Effect, state: Readonly<CoreState>) {
  const { ev, age } = fx;
  const x = fx.x, z = state.z - ev.z;
  if (ev.type === 'boss_phase_shift') {
    // The event lane is the new weak lane. Keep the blast on the boss.
    const u = age/.61;
    if (u < 1) {
      const boss = state.entities.at(-1);
      if (boss?.kind !== 'boss') return;
      const center = (boss.visualLaneX ?? boss.lane - 1)*LANE_WIDTH;
      const d = 2.6 + 14*Math.sqrt(u);
      g.plane(g.symbol('wave'), center, .16 + .75*u, z, d, d, -HALF, clamp((1-u)*2.7));
      g.glow(center, 2.8, z+1.8, 7, 0xff651a, .65*(1-u));
    }
    return;
  }
  if (age < .364 && (ev.arcPoints?.length || ev.type === 'crystal_ricochet')) {
    lightning(g, ev, state.z, age);
  }
  if (ev.type === 'auto_fire') {
    if (age < .43) {
      const side = (ev.barrelIndex ?? ev.id) % 2 ? 1 : -1;
      const y = 2.62 + age*(3.73+seed(ev.id)*1.7-21*age);
      g.push(x+side*(.51+age*3.86), y, .27+age*3.3, age*19, ev.id, age*26);
      g.part(g.flare, 0xffb51e, 0, 0, 0, .113, .312, .113);
      g.part(g.post, 0xffed76, 0, -.121, 0, .135, .041, .135);
      g.pop();
    }
    return;
  }
  const evolution = ev.type === 'weapon_evolve' || ev.type === 'overdrive_start';
  g.push(evolution ? state.laneVisualX * LANE_WIDTH : x, 0, evolution ? 0 : z);
  switch (ev.type) {
    case 'hit_brute': case 'hit_zombie': case 'hit_boss': case 'barricade_clank':
    case 'crate_hit': case 'barrel_hit': case 'crystal_hit': case 'gate_charge':
      impact(g, ev.type === 'hit_boss' ? 2.55 : ev.type === 'hit_brute' ? 2 : ev.type === 'gate_charge' ? .85 : 1.3,
        ev.type === 'hit_boss' ? 2.76 : 1.13, age, ev.id, fx.color);
      g.pop();
      return;
    case 'gate_flip': impact(g, 1.64, .88, age, ev.id, cyan, true); break;
    case 'kill_zombie': case 'kill_brute': case 'crate_break':
      impact(g, 1.48, .74, age, ev.id, fx.color);
      break;
  }
  if (ev.type === 'barrel_explode' || ev.type === 'kill_boss') {
    explosion(g, ev, age);
  } else if (ev.type !== 'lane_switch') {
    burst(g, ev, age, fx.color, ev.type === 'crystal_ricochet' ? 28 : 13);
  }
  if (age < .38 && (ev.type === 'gate_flip' || evolution || ev.type === 'crystal_ricochet' || ev.type === 'kill_boss')) {
    const d = .5 + 8.54*Math.sqrt(age/.38);
    g.part(g.ring, gold, 0, evolution ? 2.209 : .328, 0, d, d, 1, -HALF);
    g.glow(0, 2.26, 0, 4.6, gold, .38*(1-age/.38));
  }
  g.pop();
}

function dust(g: Stage, state: Readonly<CoreState>, t: number, slide: number) {
  if (state.phase !== 'playing' && state.phase !== 'title') return;
  const count = g.software ? 3 : 5;
  for (const s of sides) {
    for (let i = 0; i < count; i++) {
      const a = wrap(t*1.752 + i/count + s*.41, 1);
      const size = (.265 + .893*a) * (1+.62*slide);
      const x = state.laneVisualX * LANE_WIDTH + s*(1.254 + a*(.313+seed(i)*.463));
      g.mist(x, .105+.321*a, 1.401 + 2.718*a, size, 0xebb77d, (.31 + slide*.41)*(1-a));
      if (i < 2) {
        g.mist(state.laneVisualX * LANE_WIDTH + s*.788, .387+a*.253, 1.936+a*1.1,
          .19+.231*a, 0xffebce, .283*(1-a));
      }
    }
  }
}

function freshCar(): CarAnimation {
  return { spin: 0, shot: 0, barrel: 0, evolve: 0 };
}

// The first getContext() fixes MSAA for the lifetime of the game canvas.
// Probe a tiny, short-lived context with the same GPU preference first.
function detectSoftwareGL() {
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const gl = probe.getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl) return false;
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererStr = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|mesa/i.test(rendererStr);
}

export class ThreeGameRenderer {
  private readonly bootStart = performance.now();
  readonly isSoftwareGL = detectSoftwareGL();
  private stage = new Stage(this.isSoftwareGL);
  private lost = false;

  // Release listeners that still own GL handles while the old context is
  // inactive. Rebuild the small procedural scene after Three restores GL.
  private onLoss = () => {
    this.lost = true;
    this.callouts.reset();
    this.stage.dispose();
  };
  private onRestore = () => {
    this.stage = new Stage(this.isSoftwareGL);
    this.lost = false;
    this.resize();
    this.warmFrame = 0;
  };
  private readonly webgl?: WebGLRenderer;
  private readonly layers?: HTMLStyleElement;
  private readonly fallback?: Brush;
  private readonly effects: Effect[] = Array.from({ length: 160 }, () => ({
    ev: { type: 'auto_fire', time: 0, lane: 1, z: 0, id: 0 },
    age: 1, x: 0, caption: '', color: 0, value: 0,
  }));
  private effectCount = 0;
  private readonly callouts = new SkyCallouts();
  private readonly projected = new Vector3();
  private car = freshCar();
  private width = 1;
  private height = 1;
  private time = 0;
  private distance = 0;
  private lastLevel = -1;
  private follow = 0;
  private trauma = 0;
  private slide = 0;
  private slowTime = 0;
  // Leave time for the software compositor's synchronous framebuffer readback.
  private readonly maxSoftwarePixels = 180000;
  private pixelBudget = this.maxSoftwarePixels;
  private sampledFrames = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    // Probe first. WebGLRenderer itself logs an error if WebGL2 is disabled.
    const options: WebGLContextAttributes = {
      alpha: false, antialias: !this.isSoftwareGL, powerPreference: 'high-performance',
    };
    const context = canvas.getContext('webgl2', options);
    if (context) {
      this.webgl = new WebGLRenderer({ canvas, context, ...options });
      this.webgl.outputColorSpace = LinearSRGBColorSpace;
      if (this.isSoftwareGL) {
        // Isolate the frequently updated dashboard counters on software GL.
        this.layers = document.createElement('style');
        this.layers.textContent = `
          #hud :is(#dash, #progress, #score, #drive, #weapon, #armor, #spotlight, nav,
                   #power, #coach, #boss, .gesture-coach, .lane-edge, .hold, .trail, #slide-rail) {
            will-change: transform;
          }
          #driving { will-change: opacity; }
          #driving :is(.counter svg, .copy, .icon) { will-change: transform; }
          #hud.first-paint[data-screen=title] #driving { display: none; }
          #hud.prime-rules #rules-modal:not([open]) {
            opacity: .001; pointer-events: none;
            display: flex; flex-direction: column; position: fixed; inset: 0;
          }
          #rules-modal, #rules-modal::backdrop, #rules-modal .rules-grid { will-change: transform; }
          /* Keep button text on its own painted surface during the press. */
          #hud :is(.action, .coin):enabled {
            transition: none; transform: none; will-change: transform;
          }
          #hud :is(.action, .coin):enabled:active { opacity: .95; }
          /* Refiltering buttons just before the scene swap blocks software GL. */
          #hud :is(button:enabled, .track .icon, .action .copy, .coin .icon, .primary .icon,
                   h2, #rating span) { filter: none; }
          #hud #title h1 { filter: drop-shadow(0 4px #3e2116); }
          #hud .coin {
            box-shadow: inset 0 0 0 2px #fff4c6, inset 0 0 0 4px #c5874e,
                        inset 0 -7px #f7be75, 0 2px #814527, 0 4px var(--ink);
          }
          #hud .parchment {
            background: linear-gradient(#fffbe0, #ffe7ae 74%, #ecb669);
            box-shadow: inset 0 0 0 3px #ffea95, inset 0 0 0 5px #b5662e,
                        0 6px #74371c, 0 9px var(--ink), 0 13px #301a155c;
          }
          /* Prepaint the inactive dashboard below half an 8-bit alpha step.
             At zero opacity Chromium defers raster until the first live frame. */
          #driving[inert], #hud[data-screen=rules] #driving { opacity: .001; }
          #hud:is([data-screen=title], [data-screen=rules]) #fever-glow i {
            animation: brighten .46s ease-in-out infinite alternate;
          }
          #hud:is([data-screen=title], [data-screen=rules]) .drive-label .copy:last-child {
            animation: surge .46s ease-in-out infinite alternate;
          }
          #hud:is([data-screen=title], [data-screen=rules]) :is(#drive, #charge)::before,
          #hud:is([data-screen=title], [data-screen=rules]) :is(.weapon-tier, .drive-label .copy,
              #fever-glow i, #boss, #combo, #tutorial, #slide-rail, .hold, .veil-layer,
              #btn-skip-tutorial, .spotlight-corners) {
            opacity: 1; visibility: visible;
          }`;
        document.head.append(this.layers);
      }
      canvas.addEventListener('webglcontextlost', this.onLoss);
      canvas.addEventListener('webglcontextrestored', this.onRestore);
    } else {
      this.fallback = canvas.getContext('2d') ?? undefined;
    }
    if (this.isSoftwareGL) {
      // The context and model setup also sample current CPU contention.
      // Start at the existing lower budget on a busy software device.
      if (performance.now() - this.bootStart > 100) this.pixelBudget = 145000;
      this.webgl?.setClearColor(0xbde3f9);
    }
    this.resize();
  }

  private warmFrame = 0;

  private sizeBuffer() {
    // Only scale the WebGL drawing buffer. Touch targets, HUD and projection
    // always use CSS pixels, including on high-DPI software displays.
    const scale = this.isSoftwareGL ? Math.min(.8, Math.sqrt(this.pixelBudget/(this.width*this.height))) : 1;
    const w = Math.round(this.width*scale), h = Math.round(this.height*scale);
    if (this.isSoftwareGL && this.canvas.width === w && this.canvas.height === h) return;
    this.webgl?.setSize(w, h, false);
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width || window.innerWidth);
    this.height = Math.max(1, rect.height || window.innerHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (this.webgl) {
      this.webgl.setPixelRatio(this.isSoftwareGL ? 1 : ratio);
      this.sizeBuffer();
    } else {
      this.canvas.width = Math.round(this.width * ratio);
      this.canvas.height = Math.round(this.height * ratio);
      this.fallback?.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    this.stage.camera.aspect = this.width / this.height;
    this.stage.viewportHeight = this.height;
    this.stage.bars.reset();
    this.positionCamera();
  }

  private positionCamera(finish = Infinity) {
    const camera = this.stage.camera;
    const portrait = clamp((1.35-camera.aspect)/.89);
    // Ease back along the car's sightline to clear the HUD above the boss's horns.
    const approach = clamp((84-finish)/30);
    const lift = 1.6 * (1-portrait) * approach*approach * (3-2*approach);
    const pullback = 1.65 * lift;
    const y = mix(5.49, 8.42, portrait) + lift;
    const z = mix(10.74, 15.87, portrait) + pullback;
    const yawOffset = this.follow * mix(.54, .089, portrait);
    camera.fov = mix(52, 67.5, portrait) + this.car.shot*.18 + this.trauma*1.34;
    // A short landscape viewport has little room between the boss HUD and
    // the steering guide. Widen the shot and raise the view as the boss approaches.
    const compact = (1-portrait) * clamp((570-this.height)/195) * approach;
    camera.fov += compact * 17;
    const narrow = Math.max(0, 4.94/(camera.aspect*Math.tan(camera.fov*PI/360)) - z);
    const shake = this.trauma*this.trauma;
    camera.position.set(yawOffset + shake*.164*Math.sin(74*this.time), y + shake*.104*Math.cos(89*this.time),
      z + narrow + this.car.shot*.046);
    camera.lookAt(yawOffset*.68, lift + compact*3.4, -mix(17, 19.5, portrait) + pullback);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private checkReset(state: Readonly<CoreState>) {
    // Drain a costly drawing-buffer resize under the result card, never
    // during the click that starts the next track or a tutorial replay.
    if (this.isSoftwareGL && this.slowTime >= 1.5 && (state.phase === 'won' || state.phase === 'failed')) {
      const average = this.slowTime / this.sampledFrames;
      // Recover to the startup resolution. Growing the buffer after every
      // smooth run forces a new swap chain even on a quick tutorial replay.
      const change = average > .024 ? -50000 : average < .019 ? 25000 : 0;
      const budget = clamp(this.pixelBudget + change, 145000, this.maxSoftwarePixels);
      if (budget !== this.pixelBudget) {
        this.pixelBudget = budget;
        this.sizeBuffer();
      }
      this.slowTime = this.sampledFrames = 0;
    }
    if (state.level === this.lastLevel && state.z >= this.distance) return;
    this.stage.bars.reset();
    this.effectCount = 0;
    this.callouts.reset();
    this.car = freshCar();
    this.lastLevel = state.level;
    this.follow = state.laneVisualX * LANE_WIDTH;
    this.slide = this.trauma = 0;
    this.distance = state.z;
  }

  handleEvents(events: ReadonlyArray<SimEvent>, state: Readonly<CoreState>): void {
    this.checkReset(state);
    let prismZ: number | undefined;
    for (const ev of events) {
      let caption = '', color = gold, value = 0, pickup = false;
      switch (ev.type) {
        case 'auto_fire':
          this.car.shot = 1;
          this.car.barrel = ev.barrelIndex ?? 0;
          this.trauma = Math.max(this.trauma, ev.tier === 2 ? .201 : .12);
          break;
        case 'lane_switch':
          this.slide = 1;
          if (!ev.label) continue;
          caption = 'NICE DODGE!';
          break;
        case 'weapon_evolve':
          this.car.evolve = 1;
          pickup = true;
          caption = WEAPON_BADGE_LABELS[ev.tier ?? state.weaponTier];
          break;
        case 'gate_flip':
          this.trauma = Math.max(this.trauma, .44);
          color = cyan;
          caption = 'FLIPPED!';
          break;
        case 'gate_claim_blue': case 'crate_break':
          pickup = true;
          caption = '+POWER';
          break;
        case 'gate_hit_red':
          color = red;
          caption = 'POWER DOWN!';
          break;
        case 'overdrive_start':
          this.car.evolve = 1;
          pickup = true;
          caption = 'OVERDRIVE!';
          break;
        case 'crystal_ricochet':
          prismZ = ev.z;
          this.trauma = Math.max(this.trauma, .549);
          caption = 'RICOCHET!';
          break;
        case 'barrel_explode':
          this.trauma = Math.max(this.trauma, .871);
          value = Math.min(99, Math.max(1, ev.combo ?? 1));
          caption = combos[value];
          color = 0xff9a36;
          break;
        case 'boss_phase_shift':
          this.trauma = Math.max(this.trauma, .67);
          caption = phases[state.bossPhase];
          color = 0xffdb49;
          break;
        case 'kill_boss':
          this.trauma = 1;
          caption = 'BOSS SHATTERED!';
          break;
        case 'kill_brute': case 'kill_zombie':
          color = lime;
          break;
        case 'player_hit':
          this.trauma = .915;
          color = 0xff7827;
          break;
        case 'gate_charge':
          color = (ev.gateValue ?? 1) < 0 ? 0xff4216 : cyan;
          break;
        case 'barricade_clank': case 'hit_zombie': case 'hit_brute': case 'hit_boss':
        case 'barrel_hit': case 'crate_hit': case 'crystal_hit':
          this.trauma = Math.max(this.trauma, ev.weakHit ? .324 : .185);
          color = ev.type === 'crystal_hit' || ev.weakHit ? cyan : 0xffb326;
          break;
        default: continue;
      }
      if (this.effectCount === this.effects.length) continue;
      const fx = this.effects[this.effectCount++];
      fx.ev = ev;
      fx.age = 0;
      // The five lightning turns arrive 18 ms apart. On software GL let
      // distant shards follow the flash down the road. Damage, audio, the
      // near impact and rewards still land together on the simulation tick.
      if (this.isSoftwareGL && prismZ !== undefined && ev.type === 'kill_zombie') {
        fx.age = -.072 * clamp((ev.z - prismZ) / 23);
      }
      fx.caption = caption;
      fx.color = color;
      fx.value = value;
      fx.x = ev.type === 'auto_fire' ? state.laneVisualX * LANE_WIDTH : laneX(ev.lane);
      if (ev.type === 'hit_zombie' || ev.type === 'kill_zombie') {
        for (const e of state.entities) {
          if (e.z > ev.z) break;
          if (e.z === ev.z && e.lane === ev.lane) {
            fx.x = entityX(e);
            break;
          }
        }
      }
      if (caption) this.callouts.show(fx, pickup);
    }
  }

  render(state: Readonly<CoreState>, dt: number): void {
    if (this.lost) return;
    this.checkReset(state);
    dt = state.phase === 'paused' ? 0 : clamp(dt, 0, .05);
    // Sustained slow frames get simpler background silhouettes. Use hysteresis
    // so a single slow shader compilation or hit stop cannot toggle detail.
    if (this.isSoftwareGL && dt > 0 && state.phase === 'playing') {
      this.slowTime += dt;
      this.sampledFrames++;
    } else if (!this.isSoftwareGL && dt > 0) {
      this.slowTime = clamp(this.slowTime + (dt > .036 ? dt : dt < .026 ? -dt/4 : 0), 0, .55);
      if (this.slowTime >= .55) this.stage.lowDetail = true;
      else if (!this.slowTime) this.stage.lowDetail = false;
    }
    this.time += dt;
    this.distance = state.z;
    this.follow = mix(this.follow, state.laneVisualX*LANE_WIDTH, 1-Math.exp(-9*dt));
    const car = this.car;
    if (state.phase === 'playing' && state.hitStopTimer <= 0) {
      car.spin = wrap(car.spin - dt*state.speed/.607, TAU);
    }
    this.positionCamera(state.phase === 'title' ? Infinity : state.length - state.z);
    this.stage.setChapter(state.chapter);
    if (this.webgl) {
      const g = this.stage;
      g.title = state.phase === 'title';
      const warm = this.warmFrame;
      if (warm < 7) {
        if (warm === 1) {
          g.preview = false;
          g.bakeModels();
        }
        if (warm >= 2) g.bakeScenery(warm - 2);
        this.warmFrame++;
      }
      g.begin(this.time, this.distance);
      g.scenery(this.distance);
      if (state.phase !== 'title') gantry(g, state.length - state.z);
      const phase = state.bossMaxPhases >= 2 ? state.bossPhase : 0;
      const boss = state.entities.at(-1);
      const dz = boss?.kind === 'boss' && boss.alive ? boss.z - state.z : Infinity;
      if (state.phase !== 'title' && state.tutorial.active) tutorialRunway(g, state, this.time);
      else if (state.phase !== 'title' && state.bossWeakLane !== null && dz > 0 && dz <= 55) {
        weakLane(g, state.bossWeakLane, dz, this.time);
      } else sightline(g, state.lane, this.distance);
      // Campaign rows, waves and the title tableau are in increasing Z order.
      for (const e of state.phase === 'title' ? showcase : state.entities) {
        if (g.software && e.z > state.z + LANDMARK_FAR) break;
        target(g, e, state.z, this.time, phase, state.tutorial.active && e.id === state.tutorial.targetEntityId);
      }
      g.bars.draw(g, state.z, dt);
      buggy(g, state, car, this.time);
      dust(g, state, this.time, this.slide);
      projectiles(g, state, this.time);
      for (let i = this.effectCount-1; i >= 0; i--) {
        const fx = this.effects[i];
        if (fx.age >= 0) drawEffect(g, fx, state);
      }
      this.callouts.draw(g, state, this.width, this.height);
      if (warm === 2) g.primeEffects();
      g.end();
      this.webgl.render(g.scene, g.camera);
      // Let the software driver work while the HUD updates, before the
      // compositor synchronously requests the completed drawing buffer.
      if (this.isSoftwareGL) this.webgl.getContext().flush();
    } else if (this.fallback) {
      this.drawFallback(this.fallback, state);
    }
    this.trauma = Math.max(0, this.trauma - 2.7*dt);
    this.slide = Math.max(0, this.slide - 2.3*dt);
    car.shot = Math.max(0, car.shot - 21*dt);
    car.evolve = Math.max(0, car.evolve - 2.6*dt);
    for (let i = this.effectCount-1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      if (fx.age < (fx.caption ? 1 : fx.ev.type === 'auto_fire' ? .43 : .64)) continue;
      if (fx.caption) this.callouts.retire(fx);
      this.effects[i] = this.effects[--this.effectCount];
      this.effects[this.effectCount] = fx;
    }
  }

  getTutorialSpotlightScreen(state: Readonly<CoreState>): {
    x: number; y: number; radius: number; visible: boolean;
  } | null {
    if (!state.tutorial.active) return null;
    const e = tutorialTarget(state), lane = state.tutorial.highlightLane;
    if (!e && lane === null) return null;
    const camera = this.stage.camera;
    // Use the same local origin and the actual view matrix, including recoil,
    // lateral follow and camera lift. The HUD uses CSS pixels even on HiDPI.
    const p = this.projected.set(e ? entityX(e) : laneX(lane!), e ? targetHeight(e) : 0,
      e ? state.z - e.z : -20).applyMatrix4(camera.matrixWorldInverse);
    const unit = this.height * .5 * camera.projectionMatrix.elements[5] / Math.max(.2, -p.z);
    const radius = unit * (e?.kind === 'boss' ? 5 : e && isGate(e) ? 4.25 : 2.68);
    p.applyMatrix4(camera.projectionMatrix);
    return {
      x: clamp(.5 + p.x*.5)*this.width, y: clamp(.5 - p.y*.5)*this.height,
      radius: clamp(radius, Math.min(this.width, this.height)*.135, Math.min(this.width, this.height)*.4),
      visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1,
    };
  }

  projectTrackToScreen(lane: number, z: number, heightOffset = 0) {
    // +z is forward in core. Three's default camera looks down -Z. Keeping
    // the car at the origin also preserves floating-point precision in endless.
    const p = this.projected.set(laneX(lane), heightOffset, this.distance-z).project(this.stage.camera);
    return {
      x: (.5+p.x*.5)*this.width, y: (.5-p.y*.5)*this.height,
      visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1,
    };
  }

  getLaneScreenCenters(playerZ: number) {
    return ([0, 1, 2] as const).map(lane => {
      const { x, y } = this.projectTrackToScreen(lane, playerZ+2.9);
      return { lane, x, y };
    });
  }

  private drawFallback(c: Brush, state: Readonly<CoreState>) {
    const skyWidth = Math.max(this.width, this.height * 2.667);
    c.drawImage(this.stage.sky.image, (this.width-skyWidth)/2, 0, skyWidth, this.height);
    const project = (lane: number, dz: number) => this.projectTrackToScreen(lane, state.z+dz);
    const horizon = project(1, 118).y;
    const theme = this.stage.theme;
    c.fillStyle = hex(theme.sand);
    c.fillRect(0, horizon, this.width, this.height);
    const near = 1 - this.stage.camera.position.z;
    for (const side of sides) {
      for (let i = 0; i < 11; i++) {
        const size = this.height*(.051+seed(31*i+side)*.149);
        const x = this.width*(.5 + side*(.097+i*.057));
        c.fillStyle = hex(theme.cliff[i%2 ? 1 : 2]);
        c.fillRect(x-size*.49, horizon-size, size, size*1.17);
        c.fillStyle = hex(theme.cliff[4]);
        c.fillRect(x-size*.49, horizon-size, size, size*.141);
      }
    }
    c.fillStyle = '#51535b';
    c.beginPath();
    for (const lane of [-.68, 2.68]) {
      for (const z of lane < 0 ? [near, 118] : [118, near]) {
        const p = project(lane, z);
        c.lineTo(p.x, p.y);
      }
    }
    c.fill();
    c.strokeStyle = 'white'; c.lineWidth = 2;
    for (const lane of [.5, 1.5]) for (let i = -1; i < 14; i++) {
      const z = i*8 - wrap(state.z, 8);
      const a = project(lane, Math.max(z, near)), b = project(lane, Math.max(z+4, near));
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    if (state.tutorial.active) {
      const { highlightLane, dangerLanes } = state.tutorial;
      const light = pulse(this.time);
      c.save();
      for (let lane = 0; lane < 3; lane++) {
        const safe = lane === highlightLane;
        if (!safe && !dangerLanes.includes(lane as LaneIndex)) continue;
        c.globalAlpha = .56+.39*light;
        for (let i = 0; i < 8; i++) {
          const z = safe ? 2+i*6.25 : 4+i*5;
          const a = project(lane-.47, z), b = project(lane+.47, z);
          const far = project(lane, z+(safe ? 6.25 : 5));
          c.drawImage(this.stage.symbol(safe ? 'runway' : 'danger').image, a.x, far.y, b.x-a.x, a.y-far.y);
        }
        if (safe) for (let i = 0; i < 8; i++) {
          const z = 2+wrap(i*6.25+this.time*10, 50);
          const a = project(lane-.32, z), b = project(lane+.32, z);
          c.drawImage(this.stage.symbol('chevron').image, a.x, a.y, b.x-a.x, (b.x-a.x)*.35);
        }
      }
      c.restore();
    }
    const colors = {
      zombie: '#76b83c', shifter: '#ff8900', brute: '#5c8f2e', boss: '#e63231', barrel: '#dc2626',
      penalty_gate: '#ef1132', crystal: '#fbbf24', supply_crate: '#af692c',
      barricade: '#facc15', evo_gate: '#38bdf8',
    };
    for (let j = state.entities.length-1; j >= 0; j--) {
      const e = state.entities[j];
      if (!e.alive || e.z < state.z || e.z-state.z > 90) continue;
      const lane = 1 + entityX(e)/LANE_WIDTH;
      const pos = project(lane, e.z-state.z);
      const w = (project(lane+1, e.z-state.z).x-pos.x)*(e.kind === 'boss' ? 1.64 : .73);
      if (e.kind === 'boss' && state.bossWeakLane !== null && e.z-state.z <= 55) {
        const from = project(state.bossWeakLane, 0), to = project(state.bossWeakLane, e.z-state.z);
        c.strokeStyle = '#ffcb18'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(from.x, from.y); c.lineTo(to.x, to.y); c.stroke();
        c.lineWidth = 2;
      }
      const dir = shiftDirection(e);
      if (dir) {
        c.save(); c.translate(pos.x + dir*w, pos.y-w*.7); c.scale(dir, 1);
        c.drawImage(this.stage.symbol('shift').image, -w*.4, -w*.4, w*.8, w*.8);
        c.restore();
      }
      if (e.kind === 'brute') {
        for (let i = 0; i < 3; i++) {
          c.fillStyle = i < e.hp*3/e.maxHp ? '#ffbf15' : '#592731';
          c.fillRect(pos.x - w/2 + i*w/3, pos.y-w*1.2, w/3-1, w*.14);
        }
      }
      c.fillStyle = isGate(e) && e.value > 0 ? colors.evo_gate : colors[e.kind];
      c.fillRect(pos.x-w/2, pos.y-w, w, w);
      c.strokeStyle = '#201828';
      c.strokeRect(pos.x-w/2, pos.y-w, w, w);
      const badge = this.stage.label(isGate(e) ? gateText(e.value) : fallbackNames[e.kind]);
      c.drawImage(badge.image, pos.x-w*.485, pos.y-w*.688, w*.97, w*.376);
      if (e.kind === 'barricade') {
        c.drawImage(this.stage.symbol('stripes').image, pos.x-w*.5, pos.y-w*.283, w, w*.227);
      }
    }
    const beacon = this.getTutorialSpotlightScreen(state);
    if (beacon?.visible) {
      const size = beacon.radius * (.65 + .09*pulse(this.time));
      c.drawImage(this.stage.symbol('pointer').image, beacon.x-size/2,
        beacon.y-size*(1.6+.23*Math.sin(this.time*9)), size, size);
    }
    const pos = project(1+state.laneVisualX, 0);
    const w = project(2, 0).x - project(1, 0).x;
    c.fillStyle = '#1f2937';
    for (const side of sides) c.fillRect(pos.x+w*(side*.419-.102), pos.y-w*.391, w*.204, w*.561);
    c.fillRect(pos.x-w*.301, pos.y-w*.668, w*.602, w*.258);
    c.fillStyle = '#2563eb'; c.fillRect(pos.x-w*.462, pos.y-w*.51, w*.924, w*.61);
    c.fillStyle = '#1f2937'; c.fillRect(pos.x-w*.437, pos.y-w*.292, w*.874, w*.314);
    c.fillStyle = '#facc15';
    c.fillRect(pos.x-w*.123, pos.y-w*.819, w*.246, w*.312);
    for (const p of state.projectiles) {
      if (!p.alive) continue;
      const bolt = project(p.lane + p.barrelOffset/LANE_WIDTH, p.z-state.z);
      c.fillRect(bolt.x-3, bolt.y-21, 6, 21);
    }
    c.fillStyle = state.overdriveActive ? '#ffd51b' : '#3fffff';
    c.fillRect(pos.x-w*.41, pos.y-w*.251, w*.82*state.overdriveCharge/100, .21*w);
  }

  dispose() {
    this.effectCount = 0;
    this.callouts.reset();
    this.layers?.remove();
    this.canvas.removeEventListener('webglcontextlost', this.onLoss);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestore);
    if (!this.lost) this.stage.dispose();
    this.webgl?.dispose();
  }
}
