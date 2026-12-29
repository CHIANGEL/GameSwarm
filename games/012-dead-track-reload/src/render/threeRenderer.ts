import {
  AdditiveBlending, BackSide, Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color,
  CylinderGeometry, DynamicDrawUsage, Euler, Float32BufferAttribute, Fog, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh,
  DirectionalLight, HemisphereLight, InterleavedBuffer, InterleavedBufferAttribute, LinearFilter,
  LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, Uint16BufferAttribute,
  MeshLambertMaterial, NormalBlending,
  PerspectiveCamera, PlaneGeometry, Quaternion, RepeatWrapping, RingGeometry,
  Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  LANE_WIDTH, WEAPON_NAMES, type ChapterId, type CoreState, type LaneIndex, type SimEvent,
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
const centered = [0];
const barrels = [-.203, .203];
const muzzles = [-.243, .243];
const barrelEnds = [0, 1.03, 1.35, 1.14, 1.49];
const axles = [-1.13, 1.08];
const rollBars = [.461, -.725];
const drumRibs = [.086, .494, 1.415, 1.874];
const barricadeRails = [.611, 1.372];
const ink = 0x241f2b, tire = 0x1f2937, iron = 0x465368, steel = 0x9daec1;
const chrome = 0xe3eef8, gold = 0xfacc15, brass = 0xd78726, white = 0xfffbe2;
const cyan = 0x52faff, lime = 0x92ff77, red = 0xdc2626;
const laneX = (lane: number) => (lane - 1) * LANE_WIDTH;
const entityX = (e: TrackEntity) => (e.visualLaneX ?? e.lane - 1) * LANE_WIDTH;
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const wrap = (v: number, size: number) => ((v % size) + size) % size;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function seed(n: number) {
  const v = Math.sin(n * 17.347 + 13.8) * 49312.837;
  return v - Math.floor(v);
}

type Brush = CanvasRenderingContext2D;
function paint(w: number, h: number, draw: (c: Brush) => void, reuse?: CanvasTexture) {
  const canvas = reuse ? reuse.image as HTMLCanvasElement : document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // Three uploads each procedural canvas immediately. Rasterize it in CPU
  // memory to avoid an extra GPU readback during initial texture creation.
  draw(canvas.getContext('2d', { willReadFrequently: true })!);
  if (reuse) {
    reuse.needsUpdate = true;
    return reuse;
  }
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
    for (let i = 0; i < 24000; i++) {
      const grain = i > 700;
      c.fillStyle = i % 2 ? 'rgba(44,18,24,.085)' : 'rgba(255,233,174,.11)';
      c.fillRect(seed(i) * 1024, seed(i + 55) * 1024,
        grain ? 2 : seed(i + 3) * (road ? 5 : 26), grain ? 2 : seed(i + 7) * (road ? 90 : 7));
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
  '/': 'M3 61 L35 -2', '+': 'M0 29 H38 M19 8 V50', '·': 'M19 29 V30',
  '!': 'M19 0 V35 M19 56 V59', x: 'M3 20 L35 58 M3 58 L35 20',
};

function signTexture(text: string, style: 'finish' | 'gate' | 'callout', color: number, reuse?: CanvasTexture) {
  const w = Math.max(240, text.length * 54), h = 126;
  // Rasterize the vector outlines close to the displayed size so bilinear
  // sampling keeps their edges smooth without blurring narrow counters.
  const scale = style === 'callout' ? .5 : style === 'gate' ? .42 : 1;
  return paint(w * scale, h * scale, c => {
    c.scale(scale, scale);
    const gate = style === 'gate';
    if (gate) {
      c.fillStyle = '#38bdf8';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#0f172a';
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
  }, reuse);
}

function symbolTexture(kind: 'fire' | 'ammo' | 'stripes' | 'chevron' | 'upgrade' | 'flag' | 'curtain' | 'star'
  | 'shift' | 'beacon' | 'reticle' | 'wave') {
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
      case 'ammo':
        c.fillStyle = '#f0ffd4';
        for (let i = 0; i < 3; i++) {
          c.save();
          c.translate(i * 76, i === 1 ? 0 : 15);
          c.fill(new Path2D('M30 82 Q30 38 52 13 Q74 38 74 82 Z M30 91 H74 V195 H30 Z M28 203 H76 V221 H28 Z'));
          c.restore();
        }
        break;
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
      case 'upgrade':
        c.strokeStyle = '#20312a'; c.lineWidth = 16; c.lineJoin = 'round';
        c.fillStyle = '#adff76';
        for (const d of ['M10 141 H146 V189 H75 L55 239 H20 L36 189 H10 Z', 'M115 91 L181 23 L247 91 H210 V205 H156 V91 Z']) {
          const path = new Path2D(d);
          c.stroke(path); c.fill(path);
        }
        break;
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

// SwiftShader processes even tiny instances separately. Join the opaque parts
// across the whole visible convoy in one indexed draw. Keep the exact poses,
// normals, ink pass and Lambert shading of the original instance streams.
class SoftwareSolids {
  private readonly geometry = new BufferGeometry();
  readonly material = new MeshLambertMaterial({ vertexColors: true });
  // Dense armor plus crystal bursts can exceed 32K vertices on one frame.
  private readonly vertices = new InterleavedBuffer(new Float32Array(49152 * 9), 9).setUsage(DynamicDrawUsage);
  private readonly indices = new Uint16BufferAttribute(98304, 1).setUsage(DynamicDrawUsage);
  private readonly vertexRange = { start: 0, count: 0 };
  private readonly indexRange = { start: 0, count: 0 };

  constructor(scene: Scene) {
    this.geometry.setAttribute('position', new InterleavedBufferAttribute(this.vertices, 3, 0));
    this.geometry.setAttribute('normal', new InterleavedBufferAttribute(this.vertices, 3, 3));
    this.geometry.setAttribute('color', new InterleavedBufferAttribute(this.vertices, 3, 6));
    this.geometry.setIndex(this.indices);
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  append(mesh: InstancedMesh) {
    const shape = mesh.geometry;
    const pos = shape.attributes.position.array, normal = shape.attributes.normal.array;
    const tint = shape.attributes.color?.array;
    const index = shape.index?.array;
    const size = index ? index.length : pos.length / 3;
    const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor!.array;
    const vertices = this.vertices.array, indices = this.indices.array;
    let v = this.vertexRange.count, k = this.indexRange.count;
    if (v + mesh.count * pos.length * 3 > vertices.length || k + mesh.count * size > indices.length) return false;
    for (let i = 0; i < mesh.count; i++) {
      const base = v / 9;
      if (index) for (let j = 0; j < size; j++) indices[k++] = base + index[j];
      else for (let j = 0; j < size; j++) indices[k++] = base + j;
      const m = 16*i;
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
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, .2, 180);
  readonly bars = new BruteBars();
  viewportHeight = 1;
  theme: typeof themes[ChapterId] = themes[1];
  readonly sky = paint(2048, 768, c => drawSky(c, this.theme.sky));
  readonly road = groundTexture(true);
  readonly sand = groundTexture(false);
  private readonly sandTint = new Color();
  private readonly fog = new Fog(new Color().setHex(this.theme.fog, LinearSRGBColorSpace), FOG_START, 124);
  private readonly paint = celMaterial(false, this.fog.color);
  private readonly lambert = new MeshLambertMaterial();
  // Static strips only translate along Z. Evaluate the same hemisphere and
  // directional lighting once per vertex instead of per covered pixel.
  private readonly terrain = new ShaderMaterial({
    vertexColors: true,
    uniforms: { haze: { value: this.fog.color } },
    vertexShader: `
      uniform vec3 haze;
      varying vec3 tint;
      void main() {
        vec3 ambient = mix(vec3(.807,.658,.730),vec3(1.,.956,1.),.5+.5*normal.y);
        float sun = max(0., dot(normal,normalize(vec3(-.64,.9,.46))));
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec3 light = .79*ambient + .57*sun*vec3(1.,.913,.791);
        tint = mix(color*light,haze,smoothstep(${FOG_START}.,124.,-p.z));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: 'varying vec3 tint; void main(){ gl_FragColor = vec4(tint,1.); }',
  });
  private readonly strips: CanyonStrip[] = [];
  private baking?: { parts: BufferGeometry[]; runs: CanyonStrip['runs'] };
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
  private readonly maps = new Map<string, CanvasTexture>();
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
  private particles(map: CanvasTexture, light: boolean, bolt = false) {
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
    const batch = new Batch(this.scene, new PlaneGeometry(), material, null, bolt ? 128 : 480);
    this.batches.push(batch);
    return batch;
  }

  constructor(readonly software: boolean) {
    this.sky.wrapS = RepeatWrapping;
    this.sky.generateMipmaps = false;
    this.sky.minFilter = LinearFilter;
    this.scene.fog = this.fog;
    this.ball = this.batch(new SphereGeometry(.5, software ? 7 : 8, software ? 4 : 6), 600);
    this.tube = this.batch(new CylinderGeometry(.5, .5, 1, software ? 10 : 12), 650);
    this.lowDetail = software;
    if (software) {
      this.solids = new SoftwareSolids(this.scene);
      this.road.anisotropy = this.sand.anisotropy = 1;
      const sun = new DirectionalLight(0xfff5e6, .57 * PI);
      sun.position.set(-.64, .9, .46);
      this.scene.add(sun, new HemisphereLight(0xfffaff, 0xe8d4de, .79 * PI));
      for (const b of this.batches) b.useLambert(this.lambert, b === this.round);
      // Each strip covers one LOD interval. Only its draw range and Z change at runtime.
      this.bakeStrip(cliffs, 10, 14, -10, 46);
      this.bakeStrip(cliffs, 10, 14, 46, SOFTWARE_FAR);
      this.bakeStrip(shoulder, 4, 28, -10, 18);
      this.bakeStrip(shoulder, 4, 28, 18, 34);
      this.bakeStrip(shoulder, 4, 28, 34, 60);
      // Reuse the same part definitions at both LODs. Bake only rigid pieces:
      // gestures, strides, spin, hit flashes and signs still have live poses.
      for (const draw of [barrier, drum, crystalEdges, gateFrame, ammoBox, weaponBox,
        distantWalker, distantBrute, distantHeavy, stalkerBody, vest, armor]) {
        this.modelParts = [];
        draw(this);
        const model = this.batch(mergeGeometries(this.modelParts), 32, false);
        model.useLambert(this.solids.material, false);
        this.models.set(draw, model);
      }
      this.modelParts = undefined;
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
    const sky = new Mesh(this.quad, this.backdrop);
    sky.frustumCulled = false;
    sky.renderOrder = 5;
    this.scene.add(sky);
    this.road.repeat.set(1, 20);
    this.sand.repeat.set(4, 8);
    // Warm the decal pool for the finish banner, signs, lane markings and
    // captions. Explosion debris, dust and glows use fixed instance buffers.
    for (let i = 0; i < 48; i++) this.addPlane();
  }

  private bakeStrip(draw: typeof shoulder, step: number, count: number, near: number, far: number) {
    const parts: BufferGeometry[] = [];
    const runs: CanyonStrip['runs'] = [];
    this.baking = { parts, runs };
    const offsets = [0];
    // Append the first few segments again so even a range crossing the loop seam
    // is contiguous. Both shoulders share the same geometry and draw call.
    const sample = (near + far) / 2;
    for (let i = 0; i < count + Math.ceil((far - near) / step); i++) {
      this.push(0, 0, sample - i * step);
      const first = parts.length;
      for (const side of sides) draw(this, side, i % count, sample);
      this.pop();
      let end = offsets[i];
      for (let j = first; j < parts.length; j++) end += parts[j].getAttribute('position').count;
      offsets.push(end);
    }
    this.baking = undefined;
    const mesh = new Mesh(mergeGeometries(parts), this.terrain);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    this.scene.add(mesh);
    this.strips.push({ mesh, step, count, offsets, near, far, runs });
  }

  setChapter(chapter: ChapterId) {
    const theme = themes[chapter];
    if (theme === this.theme) return;
    this.theme = theme;
    drawSky((this.sky.image as HTMLCanvasElement).getContext('2d')!, theme.sky);
    this.sky.needsUpdate = true;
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
    if (!this.software) return canyon(this, distance);
    for (const { mesh, step, count, offsets, near, far } of this.strips) {
      const z = wrap(distance + near, step * count) - near;
      const start = offsets[Math.ceil((z + near) / step)];
      const end = offsets[Math.ceil((z + far) / step)];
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
    // Two extra units keep every vertex beyond the bevel LOD transition.
    // Crystal edge rods have identical geometry at every distance.
    const model = this.software && (draw === crystalEdges || this.camera.position.z - world.elements[14] > 23)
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
    const source = batch.geometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.applyMatrix4(m);
    const count = geometry.getAttribute('position').count;
    const tint = new Float32BufferAttribute(new Float32Array(3*count), 3);
    const c = this.color.setHex(color, LinearSRGBColorSpace);
    for (let i = 0; i < count; i++) tint.setXYZ(i, c.r, c.g, c.b);
    geometry.setAttribute('color', tint);
    this.baking.parts.push(geometry);
    this.baking.runs.push({ group, index, count });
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
    const batch = map === this.shadeMap ? this.shades : map === this.glowMap ? this.lights
      : light && map === this.symbol('star') ? this.sparks : null;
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
    const p = this.planes[this.used++] ?? this.addPlane();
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

  symbol(name: SymbolName) {
    let map = this.maps.get(name);
    if (!map) this.maps.set(name, map = symbolTexture(name));
    return map;
  }

  warmTextures(renderer: WebGLRenderer) {
    for (const name of ['fire', 'ammo', 'stripes', 'chevron', 'upgrade', 'flag', 'curtain',
      'star', 'shift', 'beacon', 'reticle', 'wave'] as const) this.symbol(name);
    this.label('FINISH / BOSS', white, 'finish');
    this.label('RICOCHET +2', 0xffdc41);
    this.label('+4 AMMO', lime);
    for (const tier of [2, 3, 4] as const) this.label('T' + tier + ' ' + WEAPON_NAMES[tier], white, 'gate');
    for (const text of ['NICE DODGE!', 'GOLD CHEST!', 'RICOCHET +2 AMMO!', 'BOSS SHATTERED!']) this.label(text, gold);
    for (const tier of [2, 3, 4] as const) this.label('TIER ' + tier + ' ' + WEAPON_NAMES[tier] + '!', gold);
    for (const phase of [2, 3]) this.label('PHASE ' + phase + '!', 0xffdb49);
    this.label('+8 AMMO', lime);
    this.label('BOOM! x1', 0xff9a36);
    this.label('BOOM! x10', 0xff9a36);
    for (const map of this.maps.values()) renderer.initTexture(map);
  }

  label(text: string, color: number, style: Parameters<typeof signTexture>[1] = 'callout') {
    // Chain captions of the same type replace one another. Keep a fixed-size
    // canvas per digit count instead of growing a texture cache with combo.
    const combo = text.startsWith('BOOM! x');
    const key = combo ? 'combo' + text.length : style + color + text;
    let map = this.maps.get(key);
    if (map && combo && map.name !== text) {
      signTexture(text, style, color, map);
      map.name = text;
    }
    if (!map) {
      map = signTexture(text, style, color);
      map.name = text;
      if (style === 'gate') map.userData.gate = true;
      if (style !== 'finish') {
        map.minFilter = LinearFilter;
        map.generateMipmaps = false;
      }
      this.maps.set(key, map);
    }
    return map;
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
  takeParticle() {
    if (this.particlesLeft === 0) return false;
    this.particlesLeft--;
    return true;
  }

  begin(time: number, distance: number) {
    this.bars.begin();
    this.particlesLeft = this.software ? 32 : 110;
    this.used = 0;
    for (const b of this.batches) b.reset();
    for (const mesh of this.signs.values()) mesh.count = 0;
    const aspect = this.camera.aspect;
    this.sky.repeat.x = Math.min(.74, aspect * .373);
    this.sky.offset.x = .33 - this.sky.repeat.x * .5 + time * .003;
    this.road.offset.y = wrap(distance / 8, 1);
    this.sand.offset.y = wrap(distance / 20, 1);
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
    for (const m of [this.road, this.sky, this.sand, this.glowMap, this.shadeMap, this.boltMap, ...this.maps.values()]) m.dispose();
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
  g.plane(g.label('FINISH / BOSS', white, 'finish'), 0, 6.16, .37, 6.71, 1.74);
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

function weakLane(g: Stage, lane: LaneIndex, dz: number, t: number) {
  const x = laneX(lane);
  const pulse = .5 + .5*Math.sin(t*9);
  g.plane(g.symbol('beacon'), x, .046, -dz/2, 3.02, dz, -HALF, .78 + .22*pulse);
  // Stretch in depth to compensate for the low viewing angle over the asphalt.
  const z = Math.min(16, dz*.72), w = 2.18 + .26*pulse;
  g.plane(g.symbol('reticle'), x, .069, -z, w, Math.min(z, w*2.45), -HALF);
}

function blade(g: Stage, spin: number) {
  g.push(0, 0, 0, 0, 0, spin);
  g.part(g.tube, chrome, 0, 0, 0, .88, .084, .88, HALF);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU/12;
    g.part(g.box, steel, Math.sin(a)*.44, Math.cos(a)*.44, 0, .17, .2, .067, 0, 0, .51-a);
  }
  g.part(g.tube, iron, 0, 0, 0, .48, .104, .48, HALF);
  g.part(g.tube, gold, 0, 0, 0, .25, .15, .25, HALF);
  g.pop();
}

function turret(g: Stage, tier: WeaponTier, t: number, recoil: number, flash: number, evolve: number) {
  g.push(0, 2.047, -.176);
  g.part(g.tube, iron, 0, 0, 0, .86, .12, .86);
  g.part(g.tube, brass, 0, .11, 0, .64, .12, .64);
  g.part(g.box, steel, 0, .26, 0, .34, .24, .32);
  g.push(0, .48, .21 * recoil, .045 + recoil * .18, -.26 + .128 * Math.sin(t * 1.8), 0, 1.12 + .32 * evolve);
  const end = barrelEnds[tier];
  if (tier <= 2) {
    const twin = tier === 2;
    g.part(g.round, 0x904222, 0, -.088, .416, .25, .47, .29, -.55);
    g.part(g.round, brass, 0, .01, .11, twin ? .85 : .53, .43, .69);
    g.part(g.round, iron, 0, .02, .22, twin ? .68 : .37, .33, .55);
    for (const x of twin ? barrels : centered) {
      g.part(g.tube, steel, x, .06, -.43, .263, end + .23, .263, HALF);
      g.part(g.tube, iron, x, .06, -end + .133, .327, .291, .327, HALF);
      g.part(g.tube, chrome, x, .06, -end + .025, .34, .065, .34, HALF);
      g.part(g.tube, gold, x, .06, -.28, .325, .13, .325, HALF);
      g.part(g.tube, steel, x, .05, .506, .172, .09, .172, HALF);
    }
    g.part(g.box, gold, 0, .253, -.026, .098, .105, .42);
    if (twin) {
      g.part(g.tube, brass, .48, -.045, .05, .49, .61, .49, HALF);
      for (let j = 0; j < 6; j++) {
        g.part(g.tube, gold, .48+.16*Math.cos(j*TAU/6), -.045+.16*Math.sin(j*TAU/6), .07, .117, .64, .117, HALF);
      }
    }
  } else if (tier === 3) {
    g.part(g.round, iron, 0, -.1, -.19, .84, .39, 1.87);
    for (const side of sides) g.part(g.box, brass, side*.35, .12, -.19, .17, .18, 1.87);
    g.plane(g.symbol('stripes'), 0, -.073, .768, .77, .255);
    g.push(0, .26, -.23, 0, -.52, 0, 1.15);
    blade(g, -t * 13);
    g.pop();
  } else {
    g.part(g.tube, iron, 0, .05, -.39, .641, 2.06, .641, HALF);
    g.part(g.tube, brass, 0, .05, .42, .8, .32, .8, HALF);
    g.part(g.tube, cyan, 0, .05, .65, .459, .17, .459, HALF);
    for (let j = 0; j < 7; j++) {
      g.part(g.tube, j % 2 ? gold : cyan, 0, .05, .15-j*.212, .805-j*.034, .109, .805-j*.034, HALF);
    }
    const wave = .68 + .12 * Math.sin(t * 9);
    g.part(g.ball, cyan, 0, .05, -end, wave, wave, wave);
    g.glow(0, .05, .76, 1.29, cyan, wave);
  }
  if (flash > 0) {
    const size = (tier === 2 ? 2.38 : 1.79) * Math.sqrt(flash);
    const hue = tier === 4 ? cyan : 0xffab25;
    g.glow(0, .15, -end, size*1.89, hue, .93);
    for (const x of tier === 2 ? muzzles : centered) {
      g.plane(g.symbol('star'), x, .15, -end-.18, size*1.33, size, -.42, 1, hue, true, false, t*8);
      g.part(g.ball, white, x, .06, -end-.29, .42, .42, size*.61);
    }
  }
  g.pop();
  g.pop();
}

interface CarAnimation {
  spin: number;
  shot: number;
  spent: number;
  reload: number;
  firstNew: number;
  evolve: number;
}

function rack(g: Stage, state: Readonly<CoreState>, anim: CarAnimation) {
  const n = state.maxAmmo;
  const pitch = 1.91 / n;
  g.push(0, .91, 1.584, -.1);
  g.part(g.round, steel, 0, 0, 0, 2.071, .695, .205);
  g.part(g.round, iron, 0, .01, .061, 1.971, .61, .191);
  for (let i = 0; i < n; i++) {
    const x = (i + .5 - n/2) * pitch;
    g.part(g.round, 0x100e1d, x, .01, .138, pitch*.88, .518, .128);
    const spent = i === anim.spent && i >= state.ammo ? anim.shot : 0;
    if (i >= state.ammo && !spent) continue;
    const flash = i >= anim.firstNew ? anim.reload : 0;
    const k = spent ? spent : 1 + .23 * Math.sin(flash * PI);
    const w = pitch*.74;
    g.push(x, .33 * (spent ? 1-spent : flash*.36), .222, 0, 0, 0, k);
    g.part(g.tube, gold, 0, -.023, 0, w, .342, w);
    g.part(g.tube, brass, 0, -.203, 0, w*1.09, .066, w*1.09);
    g.part(g.tube, 0xffe981, 0, -.177, 0, w*1.09, .023, w*1.09);
    g.part(g.ball, 0xfde047, 0, .135, 0, w*.944, .252, w*.943);
    g.part(g.post, white, -.024, .002, w*.502, .025, .25, .012);
    g.pop();
    if (spent || flash) g.plane(g.symbol('star'), x, .253, .42, .65, .65, 0, spent || flash, gold, true);
  }
  if (state.ammo) g.glow((state.ammo-n)*pitch/2, .09, .368, .88, gold, .135);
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
  rack(g, state, anim);
  turret(g, state.weaponTier, t, Math.max(anim.shot, clamp(state.recoilTimer/.14)),
    Math.max(anim.shot, clamp(state.muzzleFlashTimer/.12)), anim.evolve);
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
  private readonly bounds: Box3[] = [];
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
    const box = this.bounds[this.used] ??= new Box3();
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
      if (this.used || previous) {
        const bar = this.bounds[this.used] ??= new Box3();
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
  const step = barWidth / e.maxHp;
  g.part(g.post, ink, 0, 0, 0, barFrame, barHeight, .09);
  for (let i = 0; i < e.maxHp; i++) {
    const color = i >= e.hp ? 0x592731 : e.maxHp >= 3 ? 0xffb314 : 0xff3131;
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
  const heavy = e.kind === 'brute' && e.maxHp >= 3;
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
  if (dz < 28 && dz >= 0) g.plane(g.label('RICOCHET +2', 0xffdc41), 0, 3.89, 0, 3.534, .72, 0, clamp((28-dz)/5));
}

function ammoBox(g: Stage, weapon = false) {
  const frame = weapon ? 0xffbb26 : 0x22c55e;
  g.part(g.round, weapon ? 0x9a5128 : 0x126333, 0, 0, 0, 1.649, 1.449, 1.457);
  for (const s of sides) {
    g.part(g.box, frame, 0, s*.692, 0, 1.756, .164, 1.558);
    g.part(g.box, frame, s*.736, 0, 0, .161, 1.538, 1.542);
    g.part(g.box, frame, 0, .766, 0, 1.831, .093, .177, 0, s*.668);
    for (const j of sides) {
      g.part(g.round, weapon ? gold : 0x4ade80, s*.732, j*.637, .733, .32, .293, .267);
      g.part(g.ball, iron, s*.73, j*.637, .864, .105, .105, .065);
    }
  }
  if (weapon) {
    g.part(g.box, brass, 0, .159, 0, 1.704, .136, 1.548);
    g.part(g.round, gold, 0, 0, .811, .485, .539, .236);
    g.part(g.ball, ink, 0, 0, .93, .167, .219, .099);
  }
}

function weaponBox(g: Stage) { ammoBox(g, true); }

function supply(g: Stage, weapon: boolean, t: number, dz: number, amount: number) {
  g.shadow(.15, 0, 2.54, 2.036);
  g.push(0, .949+.081*Math.sin(3*t), 0);
  g.model(weapon ? weaponBox : ammoBox);
  if (weapon) {
    g.plane(g.symbol('upgrade'), 0, 1.647, .084, 1.545, 1.454);
  } else {
    g.plane(g.symbol('ammo'), 0, -.016, .771, 1.052, .983);
    if (dz < 25) g.plane(g.label('+' + (amount || 4) + ' AMMO', lime), 0, 1.491, 0, 2.764, .821);
  }
  g.glow(0, .546, .788, 3.218, weapon ? gold : 0x43ff67, .351);
  if (dz < 53) for (let i = 0; i < 6; i++) {
    const u = wrap(i/6 + t*.481, 1);
    g.mist(.856*Math.sin(t*2.93 + i), .57 + u*2.12, -.516, .44+.79*u, 0x74ff63, .622*(1-u));
  }
  g.pop();
}

function gateFrame(g: Stage) {
  for (const s of sides) {
    g.part(g.round, 0x0284c7, s*1.368, 1.457, 0, .361, 2.932, .569);
    g.part(g.round, iron, s*1.372, .275, 0, .552, .55, .768);
    g.part(g.round, 0x38bdf8, s*1.112, 2.918, 0, .388, .946, .524, 0, 0, s*.812);
    g.part(g.box, cyan, s*1.348, 1.591, .31, .115, 1.924, .087);
  }
}

function gate(g: Stage, tier: WeaponTier, t: number, dz: number, x: number) {
  g.shadow(0, 0, 3.446, 1.154);
  g.model(gateFrame);
  for (const s of sides) g.glow(s*1.298, 1.556, .45, 1.57, 0x32d7ff, .541);
  // Pin the bottom edge to the lintel. At 50 units even a five-unit sign
  // would shrink to ~40 software pixels, so give the text a screen-size floor.
  const units = 2 * (dz + g.camera.position.z) * Math.tan(g.camera.fov*PI/360) / g.viewportHeight;
  const w = Math.max(4.8, (tier === 2 ? 139 : 112) * units);
  const h = Math.max(1.36, 29 * units);
  const y = 2.72 + h / 2;
  if (dz >= 0) g.bars.plaque(g.camera, x, y, -dz, w, h);
  g.part(g.round, 0x0f172a, 0, y, 0, w+.08, h+.08, .542);
  g.plane(g.label('T' + tier + ' ' + WEAPON_NAMES[tier], white, 'gate'), 0, y, .316, w, h);
  for (let j = 0; j < 3; j++) {
    const u = wrap(t*.736+j/3, 1);
    g.plane(g.symbol('chevron'), 0, u*2.6+.116, .268, 1.118, .58, 0, Math.sin(PI*u), 0xb1f9ff, true);
  }
  g.plane(g.symbol('curtain'), 0, 1.452, 0, 2.481, 2.904, 0, .61+.12*Math.cos(5*t), 0x38bdf8, true);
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
    g.part(g.stone, white, side*.236, 1.957, .59, .356, .365, .111);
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

function target(g: Stage, e: TrackEntity, distance: number, time: number, phase = 0) {
  const dz = e.z - distance;
  const far = g.software ? (e.kind === 'evo_gate' || e.kind === 'boss' ? LANDMARK_FAR : ENTITY_FAR) : TARGET_FAR;
  if (!e.alive || dz < -1.5 || dz > far) return;
  const t = time + e.animPhase;
  const x = entityX(e);
  g.push(x, 0, -dz);
  // The sole boss bar belongs to the HUD. Brutes keep their segments at both LODs.
  if (e.kind === 'brute' && (e.maxHp >= 3 || e.hp < e.maxHp)) g.bars.pending.push(e);
  // Distant walkers are only a few dozen pixels tall. Keep the hat, eyes,
  // pants and arm silhouettes and reserve fingers and armor rivets for close-ups.
  if (dz > (g.lowDetail ? 32 : 52) && (e.kind === 'zombie' || e.kind === 'brute')) {
    const heavy = e.kind === 'brute';
    g.push(0, .06*Math.sin(t*8), 0, 0, 0, 0, heavy ? 1.45 : 1);
    g.model(!heavy ? distantWalker : e.maxHp >= 3 ? distantHeavy : distantBrute);
    g.pop();
    g.pop();
    return;
  }
  switch (e.kind) {
    case 'boss': case 'zombie': case 'brute':
      undead(g, e, t, phase);
      break;
    case 'shifter':
      stalker(g, e, t, dz);
      break;
    case 'crystal':
      crystal(g, t, dz);
      break;
    case 'ammo_crate': case 'weapon_crate':
      supply(g, e.kind === 'weapon_crate', t, dz, e.value);
      break;
    case 'evo_gate':
      gate(g, clamp(e.value || 2, 2, 4) as WeaponTier, t, dz, x);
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
  if (e.hitFlash > 0) g.glow(0, 1.54, 1.141, 4.04, white, clamp(e.hitFlash*9));
  g.pop();
}

// A title-screen tableau uses the same models as play, with the crystal close
// enough to see under the menu. It never alters simulation or tutorial state.
const showcase: TrackEntity[] = ([
  ['ammo_crate', 0, 3], ['crystal', 2, 6], ['zombie', 0, 12], ['zombie', 1, 14],
  ['barrel', 2, 16], ['evo_gate', 0, 23],
] as const).map(([kind, lane, z]) => ({
  kind, lane, z, value: kind === 'evo_gate' ? 2 : 4, hp: 1, maxHp: 1,
  id: String(z), alive: true, hitFlash: 0, animPhase: z,
}));

function laser(g: Stage, x: number, strength: number) {
  const width = .117 * strength;
  g.rod(cyan, width*1.956, x, 2.565, -1.49, x, 1.224, -52, g.flare);
  g.rod(white, width, x, 2.716, -1.49, x, 1.379, -52, g.flare);
  for (let j = 0; j < 6; j++) {
    const z = j*7 + 3;
    const diameter = (.927 + .39 * Math.sin(strength * 9 + j)) * strength;
    g.part(g.ring, j%2 ? cyan : gold, x, 2.56-z*.026, -z, diameter, diameter, 1);
    g.glow(x, 2.57-z*.026, -z, 3*strength, cyan, .719);
  }
}

function projectiles(g: Stage, state: Readonly<CoreState>, t: number) {
  for (const p of state.projectiles) {
    if (!p.alive || p.tier === 4) continue;
    const dz = p.z - state.z;
    const x = laneX(p.lane);
    const y = mix(2.51, 1.28, clamp(dz/19));
    if (p.tier === 3) {
      g.push(x, y, -dz, -.762, .14, 0, 1.29);
      blade(g, t*27);
      g.glow(0, 0, .13, 2.07, gold, .62);
      g.pop();
    } else {
      for (const s of p.tier === 2 ? sides : centered) {
        const px = x + s*(.212 + dz*.014);
        g.rod(s ? 0xff8213 : gold, s ? .153 : .081, px, y, -dz, px, y+.119, -dz+2.38, g.flare);
        g.part(g.ball, white, px, y, -dz, .239, .242, .769);
        g.glow(px, y, -dz+.493, s ? 1.96 : 1.428, 0xffaf23, .91);
      }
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
  color: number;
  value: number;
}

const elevations = [4.9, 6.2, 7.4];

// One pickup and two chain captions. Keep their lifetimes separate from the
// underlying sparks and explosions so merging text never erases an impact.
class SkyCallouts {
  private readonly slots: (Effect | null)[] = [null, null, null];
  private readonly labels = new Map<Effect, HTMLCanvasElement>();
  private readonly point = new Vector3();

  reset() {
    this.slots.fill(null);
    for (const label of this.labels.values()) label.remove();
    this.labels.clear();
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
          if (ev.type === 'ammo_pickup') {
            fx.value += prev.value;
            fx.caption = '+' + fx.value + ' AMMO';
          } else if (ev.type === 'barrel_explode') {
            fx.value = Math.max(prev.value, fx.value);
            fx.caption = 'BOOM! x' + fx.value;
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
        // Keep the crystal refund visible through a dense chain.
        if (this.slots[slot]?.ev.type === 'crystal_ricochet') slot = alternate;
      }
    }
    this.slots[slot] = fx;
  }

  draw(g: Stage, state: Readonly<CoreState>, width: number, height: number, canvas: HTMLCanvasElement) {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const fx = this.slots[i];
      if (fx && fx.age < 1) count++;
      else this.slots[i] = null;
    }
    for (const [fx, label] of this.labels) {
      if (!this.slots.includes(fx)) {
        label.remove();
        this.labels.delete(fx);
      }
    }
    if (!count) return;

    const camera = g.camera;
    const portrait = camera.aspect < .85;
    const last = state.entities.at(-1);
    const bossZ = last?.kind === 'boss' && last.alive ? last.z - state.z : Infinity;
    const boss = bossZ <= 50;
    const banner = boss || state.tutorial.active || document.getElementById('crate-hint')?.hidden === false;
    const compact = width <= 840 || height <= 580;
    const phase = boss && this.slots.some(fx => fx?.ev.type === 'boss_phase_shift');
    // Deterministic HUD boss banner bounds (avoids forced synchronous layout reads mid-frame).
    const barRight = phase ? width / 2 + (compact ? 176 : 216) : 0;
    const barBottom = phase ? (width <= 640 ? 156 : compact ? 160 : 196) : 0;
    const side = banner && !portrait && width >= (phase ? 560 : 740);
    const centerGap = !banner && width >= (compact ? 780 : 1024);
    // Reserve the horn tips and a little headroom for the bobbing helmet.
    let bottom = (1 - this.point.set(0, camera.position.y, -10).project(camera).y) * height/2 - 7;
    let left = 12;
    const right = width - 12;
    const hudBottom = compact ? 108 : 135;
    let top = centerGap ? 12 : hudBottom;
    if (side) {
      top = compact ? 66 : 88;
      left = width/2 + (compact ? 184 : 230);
      if (barRight) left = Math.max(left, barRight + 8);
      if (boss) {
        const edge = this.point.set(3.7, 8.6, .25 - bossZ).project(camera);
        left = Math.max(left, (1 + edge.x)*width/2 + 10);
      }
    } else {
      if (banner) top = width <= 640 ? 166 : width <= 840 ? 174 : 208;
      if (barBottom) top = Math.max(top, barBottom + 5);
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
      top = (barBottom || top) + 5;
      bottom = top + Math.min(42, height*.068)*count;
    }
    // Keep a vacant slot empty when there is room. Expiring a short dodge
    // caption must not make the crystal refund drop a row mid-animation.
    const fixedRows = !banner && bottom - top >= height * .166;
    const stride = Math.min(height * (portrait ? .063 : .078), (bottom - top) / (fixedRows ? 3 : count));
    if (stride < 12 || right <= left) {
      for (const label of this.labels.values()) label.hidden = true;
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
      const minX = nearHud ? (compact ? 412 : 505) : left;
      const maxX = nearHud ? width - (compact ? 220 : 278) : right;
      const w = Math.min(maxX - minX, h * fx.caption.length / 2.17 * (portrait ? .78 : 1));
      const x = clamp((1 + anchor.x * (i ? .35 : 1))*width/2, minX + w/2, maxX - w/2);
      const texture = g.label(fx.caption, fx.color);
      const opacity = clamp((1-fx.age)*4);
      // Render all sky callouts inside the existing WebGL pass (textures pre-uploaded
      // in warmTextures) to avoid mid-run DOM <canvas> compositor layer allocations.
      void canvas;
      g.plane(texture, (x-width/2)*units, (height/2-y)*units, -10,
        w*units, h*units, 0, opacity, 0xffffff, false, true);
    }
  }
}

function burst(g: Stage, ev: SimEvent, age: number, color: number, count: number) {
  const u = age/.631;
  if (u >= 1) return;
  if (g.software) count = Math.ceil(count * .4);
  for (let i = 0; i < count; i++) {
    const n = ev.id * 41 + i;
    const a = i * 2.4;
    const r = (.7 + seed(n+1)*3.096) * Math.sqrt(u);
    const y = 1.292 + age * (2.989 + seed(n)*8.154 - age*16);
    if (y < 0) continue;
    if (!g.takeParticle()) break;
    const w = (.085+seed(n+8)*.223)*(1-u);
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

function drawEffect(g: Stage, fx: Effect, state: Readonly<CoreState>) {
  const { ev, age } = fx;
  const x = laneX(ev.lane), z = state.z - ev.z;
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
  if (ev.type === 'fire') {
    if (ev.tier === 4 && age < .221) laser(g, x, Math.sqrt(1-age/.221));
    if (ev.tier === 2 && age < .624) {
      g.part(g.tube, gold, x+.63+age*3.16, 2.62+age*(4.9-14*age), z*.472,
        .129, .347, .129, age*17, 0, age*24);
    }
    return;
  }
  const evolution = ev.type === 'weapon_evolve';
  g.push(evolution ? state.laneVisualX * LANE_WIDTH : x, 0, evolution ? 0 : z);
  if (ev.type === 'barrel_explode' || ev.type === 'kill_boss') {
    explosion(g, ev, age);
  } else if (ev.type !== 'lane_switch') {
    burst(g, ev, age, fx.color, ev.type === 'crystal_ricochet' ? 28 : 13);
  }
  if (age < .38 && (evolution || ev.type === 'crystal_ricochet' || ev.type === 'kill_boss')) {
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
  return { spin: 0, shot: 0, spent: -1, reload: 0, firstNew: 0, evolve: 0 };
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
    this.warmup();
  };
  private readonly webgl?: WebGLRenderer;
  private readonly layers?: HTMLStyleElement;
  private readonly fallback?: Brush;
  private readonly effects: Effect[] = [];
  private readonly callouts = new SkyCallouts();
  private readonly projected = new Vector3();
  private car = freshCar();
  private width = 1;
  private height = 1;
  private time = 0;
  private distance = 0;
  private lastLevel = -1;
  private lastAmmo = -1;
  private follow = 0;
  private trauma = 0;
  private slide = 0;
  private slowTime = 0;
  private pixelBudget = 220000;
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
        // Prevent moving lane markers and the progress car from invalidating
        // the entire SVG dashboard on each software-composited frame.
        this.layers = document.createElement('style');
        // Rasterize the brightest upgrade glow once and crossfade it. Varying
        // the blur radius costs several consecutive raster passes on software.
        this.layers.textContent = `
          #hud :is(#dash, #progress, #lanes div, #score, .deck,
                   #tray, #weapon, #armor, #spotlight, #btn-fire, nav) {
            will-change: transform;
          }
          #hud #driving :is(#ammo, .track .icon, .coin .icon, #btn-select .icon,
                            #lanes div:not(.guide) .icon) { filter: none; }
          #hud #rounds svg.loaded {
            filter: none;
            box-shadow: inset 0 3px 3px #0009, 0 1px 1px #ffca5d, 0 0 5px #ffb91f80;
          }
          #hud #weapon.evolved .icon { grid-area: 1 / 1; animation-name: weapon-pop; }
          #hud #weapon.evolved .icon + .icon {
            opacity: 0; animation-name: weapon-flash;
            filter: drop-shadow(0 0 10px #ffb700) brightness(1.45);
          }
          @keyframes weapon-pop { 45% { transform: scale(1.28); } }
          @keyframes weapon-flash { 45% { transform: scale(1.28); opacity: 1; } }`;
        document.head.append(this.layers);
      }
      canvas.addEventListener('webglcontextlost', this.onLoss);
      canvas.addEventListener('webglcontextrestored', this.onRestore);
    } else {
      this.fallback = canvas.getContext('2d') ?? undefined;
    }
    this.resize();
    this.warmup();
  }

  private warmup() {
    const renderer = this.webgl;
    if (!renderer) return;
    const g = this.stage;
    const size = renderer.getSize(new Vector2());
    try {
      // Exercise opaque, alpha, additive, fog-free signs and instanced ribbons.
      // Drivers may defer linking/upload until the first actual draw.
      g.warmTextures(renderer);
      g.begin(0, 0);
      g.scenery(0);
      sightline(g, 1, 0);
      gantry(g, 53);
      for (const e of showcase) target(g, e, 0, 0);
      g.bolt(0, 1, -3, 1, 1, -6, 1);
      g.plane(g.label('NICE DODGE!', gold), 0, 1, -10, 1, .3, 0, .01, 0xffffff, false, true);
      g.end();
      renderer.compile(g.scene, g.camera);
      renderer.setViewport(0, 0, 8, 8);
      renderer.render(g.scene, g.camera);
      renderer.clear();
    } catch {
      // Optional warmup. A newly restored context can still be unavailable.
    } finally {
      renderer.setViewport(0, 0, size.x, size.y);
    }
  }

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
    camera.fov = mix(52, 67.5, portrait) + this.car.shot*.893 + this.trauma*1.64;
    // A short landscape viewport has little room between the boss HUD and
    // the ammo tray. Widen the shot and raise the view as the boss approaches.
    const compact = (1-portrait) * clamp((570-this.height)/195) * approach;
    camera.fov += compact * 17;
    const narrow = Math.max(0, 4.94/(camera.aspect*Math.tan(camera.fov*PI/360)) - z);
    const shake = this.trauma*this.trauma;
    camera.position.set(yawOffset + shake*.164*Math.sin(74*this.time), y + shake*.104*Math.cos(89*this.time),
      z + narrow + this.car.shot*.146);
    camera.lookAt(yawOffset*.68, lift + compact*3.4, -mix(17, 19.5, portrait) + pullback);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private checkReset(state: Readonly<CoreState>) {
    if (state.level === this.lastLevel && state.z >= this.distance) return;
    // Resizing a software drawing buffer drains the GPU queue. Apply sustained
    // frame-time feedback at track boundaries, never in the middle of a dodge.
    if (this.isSoftwareGL && this.slowTime >= 1.5) {
      const average = this.slowTime / this.sampledFrames;
      const change = average > .027 ? -50000 : average < .020 ? 25000 : 0;
      this.pixelBudget = clamp(this.pixelBudget + change, 145000, 390000);
      this.sizeBuffer();
      this.slowTime = this.sampledFrames = 0;
    }
    this.stage.bars.reset();
    this.effects.length = 0;
    this.callouts.reset();
    this.car = freshCar();
    this.lastAmmo = -1;
    this.lastLevel = state.level;
    this.follow = state.laneVisualX * LANE_WIDTH;
    this.slide = this.trauma = 0;
    this.distance = state.z;
  }

  handleEvents(events: ReadonlyArray<SimEvent>, state: Readonly<CoreState>): void {
    this.checkReset(state);
    for (const ev of events) {
      let caption = '', color = gold, value = 0, pickup = false;
      switch (ev.type) {
        case 'fire':
          this.car.spent = this.lastAmmo < 0 ? state.ammo : this.lastAmmo - 1;
          this.car.shot = 1;
          this.trauma = Math.max(this.trauma, ev.tier === 2 ? .407 : .193);
          break;
        case 'lane_switch':
          this.slide = 1;
          if (!ev.label) continue;
          caption = 'NICE DODGE!';
          break;
        case 'weapon_evolve': {
          const tier = ev.tier ?? state.weaponTier;
          this.car.evolve = 1;
          pickup = state.entities.some(e => e.kind === 'weapon_crate' && e.lane === ev.lane && e.z === ev.z);
          caption = pickup ? 'GOLD CHEST!' : 'TIER ' + tier + ' ' + WEAPON_NAMES[tier] + '!';
          break;
        }
        case 'ammo_pickup':
          pickup = true;
          color = lime;
          value = ev.amount ?? 4;
          caption = '+' + value + ' AMMO';
          break;
        case 'crystal_ricochet':
          this.trauma = Math.max(this.trauma, .549);
          caption = 'RICOCHET +2 AMMO!';
          break;
        case 'barrel_explode':
          this.trauma = Math.max(this.trauma, .871);
          value = Math.min(99, Math.max(1, ev.combo ?? 1));
          caption = 'BOOM! x' + value;
          color = 0xff9a36;
          break;
        case 'boss_phase_shift':
          this.trauma = Math.max(this.trauma, .67);
          caption = ev.label ?? 'PHASE ' + state.bossPhase + '!';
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
        case 'barricade_clank': case 'hit_zombie': case 'hit_brute': case 'hit_boss':
          color = ev.arcPoints ? cyan : white;
          break;
        default: continue;
      }
      const fx = { ev, age: 0, caption, color, value };
      if (caption) this.callouts.show(fx, pickup);
      if (this.effects.length >= 48) this.effects.shift()!.age = 1;
      this.effects.push(fx);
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
    if (this.lastAmmo >= 0 && state.ammo > this.lastAmmo) {
      car.reload = 1;
      car.firstNew = this.lastAmmo;
    }
    this.lastAmmo = state.ammo;
    if (state.phase === 'playing' && state.hitStopTimer <= 0) {
      car.spin = wrap(car.spin - dt*state.speed/.607, TAU);
    }
    this.positionCamera(state.phase === 'title' ? Infinity : state.length - state.z);
    this.stage.setChapter(state.chapter);
    if (this.webgl) {
      const g = this.stage;
      g.begin(this.time, this.distance);
      g.scenery(this.distance);
      gantry(g, state.phase === 'title' ? 53 : state.length - state.z);
      const phase = state.bossMaxPhases >= 2 ? state.bossPhase : 0;
      const boss = state.entities.at(-1);
      const dz = boss?.kind === 'boss' && boss.alive ? boss.z - state.z : Infinity;
      if (state.phase !== 'title' && state.bossWeakLane !== null && dz > 0 && dz <= 55) {
        weakLane(g, state.bossWeakLane, dz, this.time);
      } else sightline(g, state.lane, this.distance);
      // Campaign rows, waves and the title tableau are in increasing Z order.
      for (const e of state.phase === 'title' ? showcase : state.entities) {
        if (g.software && e.z > state.z + LANDMARK_FAR) break;
        target(g, e, state.z, this.time, phase);
      }
      g.bars.draw(g, state.z, dt);
      buggy(g, state, car, this.time);
      dust(g, state, this.time, this.slide);
      projectiles(g, state, this.time);
      for (const fx of this.effects) drawEffect(g, fx, state);
      this.callouts.draw(g, state, this.width, this.height, this.canvas);
      g.end();
      this.webgl.render(g.scene, g.camera);
    } else if (this.fallback) {
      this.drawFallback(this.fallback, state);
    }
    this.trauma = Math.max(0, this.trauma - 2.7*dt);
    this.slide = Math.max(0, this.slide - 2.3*dt);
    car.shot = Math.max(0, car.shot - 7.4*dt);
    car.reload = Math.max(0, car.reload - 3.1*dt);
    car.evolve = Math.max(0, car.evolve - 2.6*dt);
    let active = 0;
    for (const fx of this.effects) if ((fx.age += dt) < 1) this.effects[active++] = fx;
    this.effects.length = active;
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
    const colors = {
      zombie: '#76b83c', shifter: '#ff8900', brute: '#5c8f2e', boss: '#e63231', barrel: '#dc2626',
      ammo_crate: '#22c55e', crystal: '#fbbf24', weapon_crate: '#af692c',
      barricade: '#facc15', evo_gate: '#38bdf8',
    };
    for (const e of [...state.entities].reverse()) {
      if (!e.alive || e.z < state.z || e.z-state.z > 90) continue;
      const lane = 1 + (e.visualLaneX ?? e.lane - 1);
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
      if (e.kind === 'brute' && (e.maxHp >= 3 || e.hp < e.maxHp)) {
        for (let i = 0; i < e.maxHp; i++) {
          c.fillStyle = i < e.hp ? '#ffbf15' : '#592731';
          c.fillRect(pos.x - w/2 + i*w/e.maxHp, pos.y-w*1.2, w/e.maxHp-1, w*.14);
        }
      }
      c.fillStyle = colors[e.kind];
      c.fillRect(pos.x-w/2, pos.y-w, w, w);
      c.strokeStyle = '#201828';
      c.strokeRect(pos.x-w/2, pos.y-w, w, w);
      const label = e.kind === 'crystal' ? '+2' : e.kind.split('_')[0].toUpperCase();
      const badge = this.stage.label(label, white);
      c.drawImage(badge.image, pos.x-w*.485, pos.y-w*.688, w*.97, w*.376);
      if (e.kind === 'barricade') {
        c.drawImage(this.stage.symbol('stripes').image, pos.x-w*.5, pos.y-w*.283, w, w*.227);
      }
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
      const bolt = project(p.lane, p.z-state.z);
      c.fillRect(bolt.x-3, bolt.y-21, 6, 21);
    }
    for (let i = 0; i < state.ammo; i++) {
      c.fillRect(pos.x+w*(.84*i/state.maxAmmo-.41), pos.y-w*.251, w*.68/state.maxAmmo, .21*w);
    }
  }

  dispose() {
    this.effects.length = 0;
    this.callouts.reset();
    this.layers?.remove();
    this.canvas.removeEventListener('webglcontextlost', this.onLoss);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestore);
    if (!this.lost) this.stage.dispose();
    this.webgl?.dispose();
  }
}
