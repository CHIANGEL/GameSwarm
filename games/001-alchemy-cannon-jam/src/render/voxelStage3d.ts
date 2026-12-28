import {
  BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  DynamicDrawUsage, Euler, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion,
  RingGeometry, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, UniformsLib, UniformsUtils, Vector3, WebGLRenderer,
} from 'three';
import { OPEN_FACES, viewAt, VoxelGrid } from '../core/voxelGrid';
import type { AlchemyColor, CoreState, GolemVoxel, SimEvent } from '../core/types';
import { ALCHEMY_PALETTE as palette } from './theme';

export interface StageRect { x: number; y: number; w: number; h: number }
type State = Readonly<CoreState>;
type Dot = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, tilt?: number) => void;
const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const cocoa = 0x381a27, cream = 0xfff3d6, gold = 0xffb322;
const colors: AlchemyColor[] = ['red', 'green', 'blue', 'amber', 'purple'];
const capacity = 260;
const maxOrnaments = 96;
const fruit: Record<AlchemyColor, Color> = {
  red: new Color(palette.red.main), green: new Color(palette.green.main),
  blue: new Color(palette.blue.main), amber: new Color(palette.amber.main),
  purple: new Color(palette.purple.main),
};
// The candy shader works in display space, keeping the five fruit hues
// consistent with Canvas2D. Compute the diffuse light once per vertex.
for (const tint of Object.values(fruit)) tint.convertLinearToSRGB();

function candyMaterial() {
  return new ShaderMaterial({
    lights: true,
    uniforms: UniformsUtils.clone(UniformsLib.lights),
    vertexShader: `
      struct DirectionalLight { vec3 direction; vec3 color; };
      struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
      uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
      uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
      varying vec3 tint;
      varying vec3 n;
      varying vec3 local;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * p;
        n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        local = position;
        HemisphereLight sky = hemisphereLights[0];
        float up = dot(n, sky.direction);
        vec3 light = mix(sky.groundColor, sky.skyColor, .5 + .5 * up) * .37;
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          DirectionalLight lamp = directionalLights[i];
          light += lamp.color * max(dot(lamp.direction, n), 0.) * .49;
        }
        tint = instanceColor * (light + vec3(.165, .23, .31));
        tint += max(up, 0.) * vec3(.115, .102, .115);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec3 n;
      varying vec3 local;
      void main() {
        // Face normals have unit length, the interpolated chamfer normals
        // are shorter. A narrow highlight tracks the upper lip as it spins.
        float edge = clamp(2. * (1. - dot(n, n)), 0., 1.);
        float gleam = smoothstep(-.12, .32, n.y) * edge;
        float sheen = smoothstep(.13, .38, local.y) * .13;
        vec2 spot = vec2(abs(local.x) - .22, local.y - .263);
        sheen += .2 * (1. - smoothstep(.001, .01, dot(spot * vec2(.7, 1.45), spot)))
                  * smoothstep(.3, .45, local.z) * step(local.x, 0.);
        vec3 rgb = tint * (.94 + .23 * local.y - .15 * edge);
        rgb = mix(rgb, vec3(1., .99, .92), .59 * gleam + sheen);
        gl_FragColor = vec4(rgb, 1.);
      }`,
  });
}

// Three vertices per corner, shared by the face, edge strips and corner cap.
// Interpolating face normals rounds the bevel in just 12 + 24 + 8 triangles.
function candyCube() {
  const vertices: Vector3[] = [], normals: number[] = [], indices: number[] = [];
  const ab = new Vector3(), ac = new Vector3();
  function triangle(a: number, b: number, c: number) {
    ab.subVectors(vertices[b], vertices[a]);
    ac.subVectors(vertices[c], vertices[a]);
    if (ab.cross(ac).dot(vertices[a]) > 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  }
  function strip(a: number, b: number, c: number, d: number) {
    triangle(a, b, c);
    triangle(c, b, d);
  }
  for (let i = 0; i < 8; i++) {
    const signs = new Vector3(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1);
    for (let axis = 0; axis < 3; axis++) {
      const n = new Vector3().setComponent(axis, signs.getComponent(axis));
      vertices.push(signs.clone().multiplyScalar(0.37).addScaledVector(n, 0.095));
      normals.push(n.x, n.y, n.z);
    }
    triangle(i * 3, i * 3 + 1, i * 3 + 2);
  }
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    for (let i = 0; i < 8; i++) {
      if (!(i & (1 << axis))) {
        const j = i | (1 << axis);
        strip(i * 3 + u, i * 3 + v, j * 3 + u, j * 3 + v);
      }
      if (!(i & ((1 << u) | (1 << v)))) {
        const a = i * 3 + axis, b = a + 3 * (1 << u), d = 3 * (1 << v);
        strip(a, b, a + d, b + d);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices.flatMap(p => p.toArray()), 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function discTexture(shadow: boolean) {
  const el = document.createElement('canvas');
  el.width = el.height = shadow ? 128 : 512;
  const c = el.getContext('2d')!;
  c.scale(el.width / 512, el.height / 512);
  c.translate(256, 256);
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, 256);
  if (shadow) {
    shade.addColorStop(0, '#75331599');
    shade.addColorStop(0.77, '#A1502180');
    shade.addColorStop(1, '#AF672700');
  } else {
    c.fillStyle = '#FFCB87';
    c.fillRect(-256, -256, 512, 512);
    for (let i = 0; i < 54; i++) {
      const y = -253 + 9.5 * i;
      c.lineWidth = i % 6 ? 1.8 : 3;
      c.strokeStyle = i % 3 ? '#BE672437' : '#FFF2B68C';
      c.beginPath();
      c.moveTo(-256, y);
      c.bezierCurveTo(-80, y + 12 * Math.sin(i * 0.8), 57, y - 9, 256, y);
      c.stroke();
      if (i % 5 === 0) {
        c.beginPath();
        c.ellipse(Math.sin(i) * 156, y + 4, 23, 2.8, 0, 0, tau);
        c.stroke();
      }
    }
    for (const [r, width, tint] of [
      [245, 22, '#DF8B46'], [245, 16, '#FFDB91'], [237, 4, '#FFF3C5'],
      [230, 4, '#B96A36'], [221, 3, '#FFF6C8'], [199, 2, '#D79154'],
    ] as const) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.strokeStyle = tint;
      c.lineWidth = width;
      c.stroke();
    }
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36);
      c.fillStyle = i % 3 ? '#D18748' : '#FFF1C3';
      c.fillRect(-2, 205, 4, i % 3 ? 7 : 12);
    }
    shade.addColorStop(0, '#7A34179C');
    shade.addColorStop(0.54, '#84360D60');
    shade.addColorStop(0.83, '#A5541800');
  }
  c.fillStyle = shade;
  c.fillRect(-256, -256, 512, 512);
  const map = new CanvasTexture(el);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function platter() {
  const wood = new Group();
  const disk = new CircleGeometry(1, 96).rotateX(-Math.PI / 2);
  wood.add(new Mesh(disk, new MeshBasicMaterial({ map: discTexture(false) })));
  function band(top: number, bottom: number, y: number, height: number, tint: number) {
    const side = new Mesh(new CylinderGeometry(top, bottom, height, 96, 1, true),
      new MeshStandardMaterial({ color: tint, roughness: 0.62 }));
    side.position.y = y - height / 2;
    wood.add(side);
  }
  band(1, 1.005, 0, 0.035, 0xffbd73);
  band(1.005, 0.995, -0.035, 0.072, 0xdd7b38);
  band(0.995, 0.96, -0.107, 0.032, 0xa45227);

  const base = new Group();
  const shadow = new Mesh(disk, new MeshBasicMaterial({
    map: discTexture(true), transparent: true, depthWrite: false,
  }));
  shadow.position.set(-0.025, -0.14, -0.015);
  shadow.scale.setScalar(1.1);
  base.add(wood, shadow);
  // The XY ring maps -Y to +Z. Keep this sector fixed when the wood spins.
  function arc(inner: number, outer: number, tint: number, y: number) {
    const ring = new Mesh(new RingGeometry(inner, outer, 64, 1, -142 * rad, 104 * rad),
      new MeshBasicMaterial({ color: tint }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    base.add(ring);
    return ring;
  }
  arc(0.887, 1.024, 0xf69117, 0.006);
  arc(0.9, 1.012, 0xffd536, 0.01);
  const light = arc(0.927, 0.99, 0xfffee0, 0.014);
  light.material.transparent = true;
  const stud = new SphereGeometry(1, 12, 8);
  for (const angle of [-52, 0, 52]) {
    const marker = new Mesh(stud, new MeshBasicMaterial({ color: 0xfffeeb }));
    marker.position.set(0.96 * Math.sin(angle * rad), 0.021, 0.96 * Math.cos(angle * rad));
    marker.scale.set(0.037, 0.033, 0.037);
    base.add(marker);
  }
  return { base, wood, light };
}

function batch(geometry: BufferGeometry, material: MeshStandardMaterial | ShaderMaterial, count: number) {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color());
  mesh.instanceColor!.setUsage(DynamicDrawUsage);
  mesh.count = 0;
  return mesh;
}

function upload(mesh: InstancedMesh, count: number) {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor!.needsUpdate = true;
}

class Fragment {
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  readonly spin = new Vector3();
  readonly tint = new Color();
  age = 0;
  life = 0;
  size = 0;
}

function smile(dot: Dot) {
  dot(0, -0.08, 0.48, 0.23, 0.186, 0.09, cocoa);
  dot(0, -0.157, 0.55, 0.139, 0.086, 0.04, 0xff6587);
}

function blossom(dot: Dot, side: number) {
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5;
    dot(-0.21 * Math.sin(a), 0.21 * Math.cos(a), side * 0.48, 0.132, 0.227, 0.092, 0xffafc0, a);
  }
  dot(0, 0, side * 0.55, 0.154, 0.154, 0.095, gold);
}

// Anchor details in the sculpture's integer lattice, never in camera space.
// Each pass here runs only at reset, including the reverse and side faces.
function addThemeDetails(theme: State['sculptureTheme'], v: GolemVoxel, dot: Dot) {
  const { gx: x, gy: y, gz: z } = v;
  const ax = Math.abs(x), az = Math.abs(z), side = Math.sign(z);
  switch (theme) {
    case 'cupcake':
    case 'sundae':
    case 'icecream':
    case 'cake': {
      const tier = theme === 'cupcake' ? 3 : theme === 'sundae' ? 4 : theme === 'icecream' ? 6 : 2;
      if (theme !== 'cake' && x === 0 && y === tier - 1 && z === 2) smile(dot);
      // Piped icing along both edges of the frosting, with alternating drips.
      if (y === tier && (az === 2 || (ax === 2 && az === 1)) && theme !== 'cake') {
        dot(0, 0.27, side * 0.47, 0.4, 0.145, 0.078, cream);
        dot(0.15 * side, 0.13, side * 0.48, 0.125, ax % 2 ? 0.16 : 0.26, 0.076, cream);
      }
      if (theme === 'cake' && y === tier && (az === 3 || (ax > 0 && az === 2))) {
        dot(0, -0.27, side * 0.47, 0.36, 0.14, 0.11, cream);
      }
      if (theme === 'icecream' && y === 2 && az === 1) {
        dot(0, 0, side * 0.47, 0.056, 0.47, 0.034, 0xffdd88, 0.79);
        dot(0, 0, side * 0.47, 0.056, 0.47, 0.034, 0xffdd88, -0.79);
      }
      break;
    }
    case 'corgi':
      if (x === 0 && y === 7) {
        dot(0, 0, 0.49, 0.347, 0.36, 0.1, cream);
        dot(0, 0, 0.54, 0.244, 0.279, 0.15, 0xe92c54);
        dot(-0.067, 0.095, 0.68, 0.077, 0.055, 0.036, 0xffffff);
      }
      if (y === 5 && ax === 1 && z === 2) dot(0, -0.24, 0.48, 0.27, 0.098, 0.074, cream, x * 0.19);
      break;
    case 'pineapple':
    case 'mushroom':
      if (y === 1 && z === 3) {
        dot(0, 0, 0.47, 0.374, 0.425, 0.081, 0x9f4729);
        dot(0, 0, 0.534, 0.289, 0.352, 0.061, 0xf9af46);
        dot(0.17, -0.06, 0.599, 0.072, 0.072, 0.04, cream);
      }
      if (theme === 'mushroom' && y === 4 && ax === 2 && z === -2) dot(0, 0, -0.47, 0.32, 0.32, 0.1, cream);
      if (theme === 'pineapple' && y === 3 && ax === 1 && az === 2) {
        dot(0, 0, side * 0.48, 0.065, 0.335, 0.039, cream, x * 0.7);
      }
      break;
    case 'penguin':
      if (y === 7 && !x && !z) dot(0, 0.51, 0, 0.32, 0.32, 0.32, cream);
      if ((y === 2 || y === 3) && x === 0 && z === 2) dot(0, 0, 0.49, 0.14, 0.14, 0.07, cocoa);
      if (v.part === 'ear' && z === 0) dot(0, 0, 0.47, 0.32, 0.34, 0.1, 0xffc1ba);
      break;
    case 'teapot':
      if (z === -3 && y === 3) blossom(dot, -1);
      if (x === -6 && y === 5 && !z) dot(0, 0.47, 0, 0.29, 0.04, 0.4, cocoa);
      break;
    case 'duck':
      if (y === 0 && ax === 2 && az === 2) {
        dot(0, 0.5, 0, 0.29, 0.29, 0.29, 0xcafaff);
        dot(0.3, 0.51, 0.16, 0.147, 0.143, 0.15, cream);
      }
      break;
    case 'owl':
      if (y === 7 && ax === 3) dot(0, 0, 0.48, 0.136, 0.357, 0.073, 0xffcda6, -0.55 * Math.sign(x));
      if (y === 2 && ax < 2 && az === 2) {
        for (const d of [-1, 1]) dot(0.15 * d, 0, side * 0.47, 0.089, 0.24, 0.053, cream, -0.85 * d);
      }
      break;
    case 'boba':
      if (y === 4 && x === 0 && z === 2) smile(dot);
      if (y <= 2 && (az === 2 || (ax === 1 && az === 1 && y < 2))) {
        dot(0, 0, side * 0.48, 0.308, 0.31, 0.142, 0x47213b);
        dot(-0.09, 0.105, side * 0.6, 0.076, 0.066, 0.038, 0xffddc8);
      }
      if (y === 12) dot(0, 0.47, 0, 0.3, 0.034, 0.3, cocoa);
      break;
    case 'fox':
      if (y === 7 && !x && z === 3) dot(0, 0, 0.49, 0.17, 0.36, 0.09, cream);
      if (y === 4 && z === 2) {
        for (const d of [-1, 1]) dot(d * 0.29, 0, 0.5, 0.245, 0.29, 0.093, 0xb663ff, d * 0.46);
        dot(0, 0, 0.61, 0.138, 0.145, 0.1, gold);
      }
      break;
    case 'cactus':
      if (y === 9 && (z === 1 || x === 5)) blossom(dot, 1);
      if (y === 6 && z === 2) smile(dot);
      if (ax === 5 && az === 1 && y % 2 === 0) {
        for (const d of [-1, 1]) dot(0.1 * d, 0, side * 0.48, 0.057, 0.218, 0.04, cream, -0.49 * d);
      }
      break;
    case 'train':
      if (y === 0 && (z === -3 || z === 0 || z === 3)) {
        const axle = Math.sign(x);
        dot(axle * 0.48, 0, 0, 0.145, 0.445, 0.445, cocoa);
        dot(axle * 0.605, 0, 0, 0.076, 0.264, 0.264, gold);
        dot(axle * 0.677, 0, 0, 0.029, 0.106, 0.106, cream);
      }
      if (y === 1 && ax === 2 && z === 4) dot(0, 0, 0.48, 0.287, 0.287, 0.17, gold);
      break;
    case 'carousel':
      if (y === 5 && az === 3) {
        dot(0, -0.25, side * 0.48, 0.34, 0.178, 0.086, cream);
        dot(0, 0.15, side * 0.48, 0.113, 0.113, 0.094, 0xfff193);
      }
      if (y === 3 && ax === 2 && az === 2) {
        // A tiny rocking horse on each pole, facing the direction of travel.
        dot(0, -0.04, side * 0.5, 0.42, 0.212, 0.128, cream);
        dot(side * 0.275, 0.159, side * 0.5, 0.155, 0.275, 0.125, cream, -side * 0.28);
        dot(side * 0.34, 0.253, side * 0.52, 0.212, 0.12, 0.12, cream);
        dot(side * 0.33, 0.295, side * 0.64, 0.05, 0.05, 0.037, cocoa);
        for (const d of [-1, 1]) dot(d * 0.23, -0.26, side * 0.496, 0.072, 0.19, 0.07, cream, d * 0.35);
      }
      break;
    case 'dino':
      if (y === 5 && ax === 1 && z === 5) dot(0, -0.3, 0.49, 0.128, 0.204, 0.07, cream);
      if ((y === 2 || y === 3) && ax === 3 && !z) {
        dot(0.48 * Math.sign(x), 0, 0, 0.08, 0.24, 0.27, 0xb5ed62);
      }
      break;
    case 'rocket':
      if (y === 6 && z === -2 && !x) {
        dot(0, 0, -0.48, 0.427, 0.427, 0.112, gold);
        dot(0, 0, -0.56, 0.305, 0.305, 0.107, 0x2184cc);
      }
      if (y === 3 && ax === 4) {
        dot(0, 0, 0.47, 0.29, 0.128, 0.06, cream, -Math.sign(x) * 0.65);
        dot(0, 0, -0.47, 0.29, 0.128, 0.06, cream, -Math.sign(x) * 0.65);
      }
      if (y === 11) dot(0, 0.48, 0, 0.216, 0.29, 0.216, 0xff394b);
      break;
    case 'castle':
      if (y === 4 && ax === 3 && az === 3) {
        dot(0, 0, side * 0.48, 0.234, 0.39, 0.067, cocoa);
        dot(0, 0, side * 0.529, 0.166, 0.306, 0.053, 0xffe779);
        dot(Math.sign(x) * 0.48, 0, 0, 0.057, 0.313, 0.166, gold);
      }
      if (y === 1 && z === 4) dot(0, 0, 0.49, 0.14, 0.14, 0.087, ax ? gold : cocoa);
      if (y === 6 && ax === 3) dot(0, 0.482, 0, 0.197, 0.255, 0.197, gold);
      break;
    case 'luckycat':
      if (y === 6 && z === 5) {
        dot(0, -0.123, 0.48, 0.25, 0.19, 0.087, 0xfc8193);
        for (const d of [-1, 1]) dot(d * 0.165, 0.19, 0.479, 0.095, 0.127, 0.07, 0xff9299, -d * 0.34);
      }
      if (y === 5 && ax === 2 && z === 2) {
        for (const d of [-1, 1]) dot(0, d * 0.12, 0.48, 0.325, 0.047, 0.04, cocoa, d * x * 0.13);
      }
      break;
  }
}

export class VoxelStage3D {
  readonly canvas = document.getElementById('voxel-3d-canvas') as HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(25, 1, 0.1, 120);
  private readonly table = platter();
  private readonly sculpture = new Group();
  private readonly candy = candyMaterial();
  private readonly cube = candyCube();
  private readonly blocks = batch(this.cube, this.candy, 520);
  private readonly debris = batch(this.cube, this.candy, capacity);
  private readonly caps = batch(new SphereGeometry(1, 12, 8),
    new MeshStandardMaterial({ roughness: 0.3, metalness: 0.04 }), maxOrnaments);
  private readonly ornaments = Array.from({ length: maxOrnaments }, () => ({
    host: 0, matrix: new Matrix4(), color: new Color(),
  }));
  private ornamentCount = 0;
  private readonly profile = new Map<number, number>();
  private readonly pool = Array.from({ length: capacity }, () => new Fragment());
  private readonly matrix = new Matrix4();
  private readonly rotation = new Quaternion();
  private readonly angles = new Euler();
  private readonly vector = new Vector3();
  private readonly scale = new Vector3();
  private readonly tint = new Color();
  private readonly index = new Map<string, GolemVoxel>();
  private readonly masks = new Uint8Array(520);
  private renderer?: WebGLRenderer;
  private lost = false;
  private disposed = false;
  private grid!: VoxelGrid;
  private next = 0;
  private remaining = -1;
  private pitch = 24 * rad;
  private pitchTarget = this.pitch;
  private radius = 0;
  private widePortrait = false;
  private floor = 0;
  private impulse = 0;
  private frameDirty = true;
  private frameWidth = 0;
  private frameHeight = 0;
  private frameFooter = 0;
  private lowPower = false;
  private slowTime = 0;
  private stillTime = 0;

  constructor() {
    const sky = new HemisphereLight(0xfffaf0, 0xf3cfa8, 1.15);
    const key = new DirectionalLight(0xfff8eb, 1.25);
    key.position.set(6, 12, 10);
    const rim = new DirectionalLight(0xdff4ff, 0.45);
    rim.position.set(-8, 6, -6);
    this.scene.add(sky, key, rim, this.table.base, this.sculpture, this.debris);
    this.sculpture.add(this.blocks, this.caps);
    const options = { alpha: true, antialias: true, preserveDrawingBuffer: false, desynchronized: true };
    try {
      const context = this.canvas.getContext('webgl2', options) as WebGL2RenderingContext | null;
      if (context) this.renderer = new WebGLRenderer({ canvas: this.canvas, context, ...options });
    } catch { /* Keep the projected board playable when WebGL is unavailable. */ }
    this.canvas.addEventListener('webglcontextlost', this.onLost);
    this.canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  private readonly onLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
  };

  private readonly onRestored = () => {
    this.lost = false;
    this.remaining = -1;
    this.frameDirty = true;
  };

  isWebGLActive() { return !!this.renderer && !this.lost; }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    // The platter and shadow share a disc, and debris shares the candy cube.
    const geometry = new Set<BufferGeometry>();
    this.scene.traverse(object => {
      if (!(object instanceof Mesh)) return;
      if (object instanceof InstancedMesh) object.dispose();
      geometry.add(object.geometry);
      if (object.material instanceof MeshBasicMaterial) object.material.map?.dispose();
      object.material.dispose();
    });
    for (const item of geometry) item.dispose();
    this.scene.clear();
    this.renderer?.dispose();
    this.renderer = undefined;
    this.index.clear();
    this.profile.clear();
  }

  private include(y: number, radius: number) {
    this.profile.set(y, Math.max(this.profile.get(y) ?? 0, radius));
  }

  reset(s: State, hasPortraitDial: boolean) {
    this.grid = new VoxelGrid(s.golemVoxels, s.bounds3d);
    this.index.clear();
    this.profile.clear();
    this.ornamentCount = 0;
    let footprint = 0, widest = 0;
    const height = s.bounds3d.maxY - s.bounds3d.minY + 1;
    this.floor = s.bounds3d.minY - 0.465;
    for (let i = 0; i < s.golemVoxels.length; i++) {
      const v = s.golemVoxels[i];
      this.index.set(v.id, v);
      const radius = this.extent(v);
      if (v.gy === s.bounds3d.minY) footprint = Math.max(footprint, radius);
      widest = Math.max(widest, radius);
      this.include(v.gy + 0.5, radius);
      this.include(v.gy - 0.5, radius);
      this.decorate(s, v, i);
    }
    // Reserve the top corner only when the dial sits over a wide rotating toy.
    this.widePortrait = hasPortraitDial && widest >= 4.5;
    // Support every foot and leave room for the gold firing arc, without
    // scaling the stand to the height of a straw, candle or finial.
    this.radius = Math.max(footprint * 1.1, widest * 0.8, Math.min(widest * 1.08, height * 0.48));
    this.include(this.floor + 0.055 * this.radius, this.radius * 1.03);
    this.include(this.floor - 0.14 * this.radius, this.radius * 1.13);
    this.table.base.scale.setScalar(this.radius);
    this.table.base.position.y = this.floor;
    this.sculpture.position.y = this.floor;
    // A low portrait angle keeps eyes and smiles visible beneath overhangs.
    const landscape = s.sculptureTheme === 'train' || s.sculptureTheme === 'castle' || s.sculptureTheme === 'teapot';
    this.pitchTarget = this.pitch = (landscape ? 25 : 19) * rad;
    this.impulse = this.next = 0;
    this.remaining = -1;
    this.debris.count = 0;
    for (const f of this.pool) f.life = 0;
    this.stillTime = 0;
    this.frameDirty = true;
  }

  private resize(rect: StageRect, moving: boolean) {
    const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const dpr = moving && this.lowPower ? Math.min(maxDpr, Math.max(0.75, 400 / Math.max(rect.w, rect.h))) : maxDpr;
    const width = Math.max(1, Math.round(rect.w * dpr)), height = Math.max(1, Math.round(rect.h * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) this.renderer?.setSize(width, height, false);
  }

  private extent(v: GolemVoxel) {
    return Math.hypot(Math.abs(v.gx - this.grid.cx) + 0.5, Math.abs(v.gz - this.grid.cz) + 0.5);
  }

  adjustPitch(delta: number) {
    this.pitchTarget = Math.max(15 * rad, Math.min(38 * rad, this.pitchTarget + delta));
  }

  // Fit the swept profile of every tier. Perspective extrema are at +/-radius
  // vertically and at the tangent horizontally. Always use the intact shape
  // so peeling off a layer never changes zoom in the middle of a volley.
  private frame(s: State, rect: StageRect, footer: number) {
    const height = s.bounds3d.maxY - s.bounds3d.minY + 1;
    const y0 = this.floor + height / 2, distance = Math.max(height * 3.5, this.radius * 6);
    const sin = Math.sin(this.pitch), cos = Math.cos(this.pitch);
    let halfWidth = 0, top = -Infinity, bottom = Infinity;
    for (const [y, radius] of this.profile) {
      const dy = y - y0, depth = distance - sin * dy;
      const near = depth - cos * radius, far = depth + cos * radius;
      const a = (cos * dy - sin * radius) / near;
      const b = (cos * dy + sin * radius) / far;
      halfWidth = Math.max(halfWidth, radius / Math.sqrt(near * far));
      top = Math.max(top, a, b);
      bottom = Math.min(bottom, a, b);
    }
    const area = rect.h - footer;
    const fit = Math.min(rect.w * 0.474 / halfWidth, area * 0.968 / (top - bottom));
    const focal = this.widePortrait ? fit * 0.91 : fit;
    const topInset = this.widePortrait ? area * 0.04 : 0;
    const cam = this.camera;
    cam.position.set(0, y0 + sin * distance, cos * distance);
    cam.lookAt(0, y0, 0);
    cam.aspect = rect.w / rect.h;
    cam.fov = 2 * Math.atan(rect.h / (2 * focal)) / rad;
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[9] = ((top + bottom) * focal + topInset - footer) / rect.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
    this.frameWidth = rect.w;
    this.frameHeight = rect.h;
    this.frameFooter = footer;
    this.frameDirty = false;
  }

  private world(gx: number, gy: number, gz: number) {
    return this.vector.set(gx - this.grid.cx, gy - this.floor, gz - this.grid.cz)
      .applyMatrix4(this.sculpture.matrixWorld);
  }

  projectVoxelToScreen(gx: number, gy: number, gz: number, rect: StageRect) {
    const p = this.world(gx, gy, gz).project(this.camera);
    return { x: rect.x + (1 + p.x) * rect.w / 2, y: rect.y + (1 - p.y) * rect.h / 2 };
  }

  projectById(id: string, rect: StageRect) {
    const { gx, gy, gz } = this.index.get(id)!;
    return this.projectVoxelToScreen(gx, gy, gz, rect);
  }

  // Bake the intact toy once, including each tilted ellipsoid's swept bounds.
  // On impact only the surviving host indices are copied into the GPU batch.
  private decorate(s: State, v: GolemVoxel, host: number) {
    const dot: Dot = (x, y, z, w, h, d, color, tilt = 0) => {
      const item = this.ornaments[this.ornamentCount++];
      item.host = host;
      this.vector.set(v.gx - this.grid.cx + x, v.gy - this.floor + y, v.gz - this.grid.cz + z);
      this.rotation.setFromEuler(this.angles.set(0, 0, tilt));
      item.matrix.compose(this.vector, this.rotation, this.scale.set(w, h, d));
      item.color.setHex(color).multiplyScalar(1.85);
      const c = Math.cos(tilt), t = Math.sin(tilt);
      const rx = Math.hypot(w * c, h * t), ry = Math.hypot(w * t, h * c);
      const radius = Math.hypot(Math.abs(this.vector.x) + rx, Math.abs(this.vector.z) + d);
      this.include(v.gy + y - ry, radius);
      this.include(v.gy + y + ry, radius);
    };
    const theme = s.sculptureTheme;
    switch (v.accent) {
      case 'eye':
        if (theme === 'owl') dot(0, 0, 0.455, 0.49, 0.5, 0.09, gold);
        dot(0, 0, 0.48, 0.406, 0.458, 0.12, cream);
        dot(0, 0, 0.54, 0.34, 0.4, 0.22, cocoa);
        dot(-0.1, 0.16, 0.74, 0.108, 0.116, 0.056, 0xffffff);
        dot(0.125, -0.07, 0.745, 0.05, 0.055, 0.035, 0xfff4c7);
        break;
      case 'nose':
        if (theme === 'dino') {
          for (const side of [-1, 1]) dot(side * 0.21, 0.16, 0.49, 0.09, 0.12, 0.06, cocoa, side * 0.3);
          smile(dot);
          break;
        }
        for (const side of [-1, 1]) {
          dot(side * 0.23, -0.03, 0.465, 0.37, 0.28, 0.15, cream);
          dot(side * 0.13, -0.1, 0.61, 0.16, 0.052, 0.032, cocoa, side * 0.27);
        }
        dot(0, -0.235, 0.57, 0.134, 0.15, 0.057, 0xff6487);
        dot(0, 0.11, 0.635, 0.247, 0.165, 0.16, cocoa);
        dot(-0.07, 0.19, 0.767, 0.069, 0.04, 0.03, 0xffebdc);
        break;
      case 'cheek':
        dot(0, 0.08, 0.5, 0.36, 0.19, 0.09, 0xff8796);
        dot(-0.12, 0.14, 0.58, 0.09, 0.04, 0.02, 0xffd6b5);
        break;
      case 'cherry':
        if (theme === 'luckycat') {
          dot(0, 0, 0.52, 0.46, 0.46, 0.31, 0xffbd14);
          dot(0, 0.16, 0.76, 0.4, 0.065, 0.057, 0xffe67d);
          dot(0, -0.07, 0.81, 0.28, 0.045, 0.036, 0x995323);
          dot(0, -0.16, 0.8, 0.075, 0.1, 0.055, 0x995323);
        } else {
          dot(0, 0.66, 0, 0.45, 0.4, 0.43, 0xff1745);
          dot(-0.14, 0.86, 0.34, 0.1, 0.072, 0.053, 0xfff8e3);
          dot(0.09, 1.22, 0, 0.045, 0.33, 0.045, 0x743720, -0.4);
          dot(-0.13, 1.3, 0, 0.32, 0.13, 0.13, 0x51cd35, -0.36);
        }
        break;
      case 'flame':
        dot(0, 0.57, 0, 0.044, 0.18, 0.044, cocoa);
        dot(0, 1, 0, 0.306, 0.51, 0.3, 0xff7510, -0.19);
        dot(-0.03, 0.98, 0.19, 0.17, 0.32, 0.16, 0xffee59, 0.16);
        break;
      case 'sprinkle':
        if (theme === 'pineapple' || theme === 'train' || theme === 'rocket') {
          // Cottage windows, headlamp and spacecraft porthole.
          dot(0, 0, 0.48, 0.446, 0.446, 0.1, theme === 'pineapple' ? cream : gold);
          dot(0, 0, 0.52, 0.336, 0.336, 0.14, theme === 'train' ? 0xfff698 : 0x2184cc);
          dot(-0.11, 0.12, 0.648, 0.12, 0.065, 0.033, 0xffffff, 0.72);
          dot(0.14, -0.08, 0.646, 0.058, 0.052, 0.029, cream);
        } else if (theme === 'teapot') {
          blossom(dot, 1);
        } else if (theme === 'mushroom') {
          dot(0, 0.04, 0.47, 0.345, 0.346, 0.105, cream);
        } else {
          const side = Math.sign(v.gx);
          dot(-side * 0.13, 0.09, 0.487, 0.096, 0.265, 0.085, cream, side * 0.7);
          dot(side * 0.18, -0.12, 0.487, 0.087, 0.215, 0.08, 0xff94ac, -side * 0.58);
        }
        break;
      case 'bill': {
        const width = theme === 'owl' ? 0.34 : 0.51;
        dot(0, -0.1, 0.5, width * 0.86, 0.185, 0.18, 0xd55a0c);
        dot(0, 0.075, 0.52, width, 0.21, 0.24, gold);
        dot(-0.12, 0.17, 0.72, 0.087, 0.037, 0.035, cream);
        break;
      }
      default:
        if (v.part === 'ear' && v.gy === s.bounds3d.maxY && v.gz >= 0 && theme !== 'owl') {
          dot(0, -0.03, 0.48, 0.285, 0.35, 0.074, 0xff9a99, -Math.sign(v.gx) * 0.3);
        }
    }
    addThemeDetails(theme, v, dot);
  }

  private updateModel(s: State) {
    const voxels = s.golemVoxels;
    const changed = this.remaining !== s.remainingVoxels;
    const view = viewAt(s.turntableAngle);
    let count = 0;
    const camera = this.camera.position;
    const eyeX = camera.z * view.x + this.grid.cx, eyeZ = camera.z * view.z + this.grid.cz;
    // Most model slices were built bottom to top. Submit the upper, nearer
    // tiers first to let the depth test reject fragments behind them.
    for (let i = voxels.length - 1; i >= 0; i--) {
      const v = voxels[i];
      if (!v.alive) continue;
      if (changed) {
        let mask = OPEN_FACES;
        for (let d = 0; d < 5; d++) {
          if (voxels[this.grid.neighbors[i * 6 + d]]?.alive) mask &= ~(1 << d);
        }
        this.masks[i] = mask && this.grid.hasOpening(v, mask, voxels) ? mask : 0;
      }
      // Cull only behind a full 2x2x2 corner. Testing three face neighbors
      // alone would leave visible holes along the beveled diagonal seams.
      const n = this.grid.neighbors;
      const dx = eyeX >= v.gx ? 2 : 3, dy = camera.y >= v.gy ? 4 : 5, dz = eyeZ >= v.gz ? 0 : 1;
      const x = n[i * 6 + dx], y = n[i * 6 + dy], z = n[i * 6 + dz];
      if (voxels[x]?.alive && voxels[y]?.alive && voxels[z]?.alive) {
        const xy = n[x * 6 + dy];
        if (voxels[xy]?.alive && voxels[n[x * 6 + dz]]?.alive && voxels[n[y * 6 + dz]]?.alive
            && voxels[n[xy * 6 + dz]]?.alive) continue;
      }
      this.blocks.setMatrixAt(count, this.matrix.makeTranslation(
        v.gx - this.grid.cx, v.gy - this.floor, v.gz - this.grid.cz));
      const mask = this.masks[i];
      const lit = mask && this.grid.isFrontFacing(v, mask, view, voxels);
      const brightness = lit ? 1.08 : mask ? 1 : 0.86;
      this.blocks.setColorAt(count++, this.tint.copy(fruit[v.color]).multiplyScalar(brightness));
    }
    upload(this.blocks, count);
    if (changed) {
      let visible = 0;
      for (let i = 0; i < this.ornamentCount; i++) {
        const item = this.ornaments[i];
        if (!voxels[item.host].alive) continue;
        this.caps.setMatrixAt(visible, item.matrix);
        this.caps.setColorAt(visible++, item.color);
      }
      upload(this.caps, visible);
      this.remaining = s.remainingVoxels;
    }
  }

  private launch(x: number, y: number, z: number, color: AlchemyColor, angle: number, finale: boolean) {
    const f = this.pool[this.next];
    this.next = (this.next + 1) % capacity;
    f.age = 0;
    f.life = finale ? 1.3 : 0.55 + Math.random() * 0.2;
    f.size = 0.42 + Math.random() * 0.26;
    f.tint.copy(fruit[color]);
    f.position.set(x, y, z);
    const speed = 2.5 + Math.random() * 3.4;
    f.velocity.set(Math.sin(angle) * speed, (finale ? 10 : 1.4) + Math.random() * 3, Math.cos(angle) * speed);
    f.spin.set(Math.random() * 22 - 11, Math.random() * 22 - 11, Math.random() * 22 - 11);
  }

  private fragments(dt: number) {
    let count = 0;
    for (let i = 0; i < capacity; i++) {
      const f = this.pool[i];
      if (f.age >= f.life) continue;
      f.age += dt;
      if (f.age >= f.life) continue;
      const pos = f.position, vel = f.velocity;
      pos.addScaledVector(vel, dt);
      pos.y -= 11 * dt * dt;
      vel.y -= 22 * dt;
      const fade = Math.min(1, (1 - f.age / f.life) * 2.4);
      const size = f.size * fade * fade * (3 - 2 * fade);
      const contact = this.floor + size * 0.46;
      if (pos.y < contact && vel.y < 0 && pos.x * pos.x + pos.z * pos.z < this.radius * this.radius) {
        pos.y = contact;
        vel.y *= -0.54;
      }
      this.angles.set(f.spin.x * f.age, f.spin.y * f.age, f.spin.z * f.age);
      this.rotation.setFromEuler(this.angles);
      this.debris.setMatrixAt(count, this.matrix.compose(pos, this.rotation, this.scale.setScalar(size)));
      this.debris.setColorAt(count++, f.tint);
    }
    if (count || this.debris.count) upload(this.debris, count);
  }

  update(s: State, dt: number, events: SimEvent[], rect: StageRect, footer: number, time: number) {
    if (this.disposed || rect.w <= 0 || rect.h <= footer) return;
    dt = Math.min(dt, 0.05);
    if (this.frameWidth !== rect.w || this.frameHeight !== rect.h || this.frameFooter !== footer) this.frameDirty = true;
    if (this.pitch !== this.pitchTarget) {
      this.pitch += (this.pitchTarget - this.pitch) * (1 - Math.exp(-dt * 19));
      if (Math.abs(this.pitchTarget - this.pitch) < 0.0001) this.pitch = this.pitchTarget;
      this.frameDirty = true;
    }
    const changed = this.frameDirty || this.remaining !== s.remainingVoxels || this.sculpture.rotation.y !== s.turntableAngle;
    // Reduce fill cost on slow devices only while in motion. The HUD always
    // stays at native scale and a stationary sculpture regains full detail.
    this.slowTime = Math.max(0, this.slowTime + (dt > 0.036 ? dt : -dt));
    if (this.slowTime > 0.5) this.lowPower = true;
    this.stillTime = changed || this.debris.count ? 0 : this.stillTime + dt;
    this.resize(rect, this.stillTime < 0.16);
    if (changed) {
      if (this.frameDirty) this.frame(s, rect, footer);
      this.updateModel(s);
    }
    this.table.wood.rotation.y = this.sculpture.rotation.y = s.turntableAngle;
    this.table.light.material.opacity = 0.74 + 0.26 * Math.sin(4.5 * time);
    this.impulse *= Math.exp(-dt * 20);
    for (const ev of events) {
      if (ev.type === 'voxel_shatter') this.impulse = Math.min(1, this.impulse + 0.72);
    }
    const kick = this.impulse * 0.012;
    this.sculpture.scale.set(1 + kick, 1 - kick * 1.5, 1 + kick);
    this.sculpture.rotation.z = Math.sin(time * 43) * kick;
    this.sculpture.updateMatrixWorld();
    for (const ev of events) {
      if (ev.type === 'voxel_shatter') {
        const { x, y, z } = this.world(ev.gx, ev.gy, ev.gz);
        const angle = Math.atan2(x, z);
        this.launch(x, y, z, ev.color, angle - Math.random() * 1.35, false);
        this.launch(x, y, z, ev.color, angle + Math.random() * 1.35, false);
      } else if (ev.type === 'level_won') {
        for (let i = 0; i < 84; i++) {
          const a = i * tau / 84;
          this.launch(Math.sin(a) * this.radius * 0.46, this.floor + 0.8,
            Math.cos(a) * this.radius * 0.46, colors[i % colors.length], a, true);
        }
      }
    }
    this.fragments(dt);
  }

  draw(ctx: CanvasRenderingContext2D, s: State, rect: StageRect) {
    if (this.disposed || rect.w <= 0 || rect.h <= 0) return;
    if (this.renderer && !this.lost) {
      this.renderer.render(this.scene, this.camera);
      ctx.drawImage(this.canvas, rect.x, rect.y, rect.w, rect.h);
      return;
    }
    // Retain aiming and gesture feedback even during a GPU context reset.
    const tiles = s.golemVoxels.filter(v => v.alive).map(v => {
      const p = this.projectVoxelToScreen(v.gx, v.gy, v.gz, rect);
      const depth = -this.world(v.gx, v.gy, v.gz).applyMatrix4(this.camera.matrixWorldInverse).z;
      const size = rect.h * this.camera.projectionMatrix.elements[5] * 0.48 / depth;
      return { ...p, size, depth, color: palette[v.color] };
    });
    for (const { x, y, size, color } of tiles.sort((a, b) => b.depth - a.depth)) {
      ctx.fillStyle = color.main;
      ctx.strokeStyle = color.deep;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - size / 2, y - size / 2, size, size, size * 0.15);
      ctx.fill();
      ctx.stroke();
    }
  }
}
