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
const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const colors: AlchemyColor[] = ['red', 'green', 'blue', 'amber'];
const capacity = 260;
const fruit = {
  red: new Color(palette.red.main), green: new Color(palette.green.main),
  blue: new Color(palette.blue.main), amber: new Color(palette.amber.main),
};
// The candy shader works in display space, keeping the four fruit hues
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
  shadow.scale.setScalar(1.18);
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
    new MeshStandardMaterial({ roughness: 0.3, metalness: 0.04 }), 96);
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
  private grid!: VoxelGrid;
  private next = 0;
  private remaining = -1;
  private pitch = 24 * rad;
  private pitchTarget = this.pitch;
  private radius = 0;
  private floor = 0;
  private impulse = 0;
  private frameDirty = true;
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
    this.canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.frameDirty = true;
    });
  }

  isWebGLActive() { return !!this.renderer && !this.lost; }

  reset(s: State) {
    this.grid = new VoxelGrid(s.golemVoxels, s.bounds3d);
    this.index.clear();
    this.radius = 0;
    this.floor = s.bounds3d.minY - 0.465;
    for (const v of s.golemVoxels) {
      this.index.set(v.id, v);
      if (v.gy === s.bounds3d.minY) this.radius = Math.max(this.radius, this.extent(v));
    }
    this.radius = Math.max(this.radius * 1.13, (s.bounds3d.maxY - s.bounds3d.minY + 1) * 0.5);
    this.table.base.scale.setScalar(this.radius);
    this.table.base.position.y = this.floor;
    this.sculpture.position.y = this.floor;
    this.pitchTarget = this.pitch = 24 * rad;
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
    const width = Math.round(rect.w * dpr), height = Math.round(rect.h * dpr);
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
    const y0 = this.floor + height / 2, distance = height * 3.25;
    const sin = Math.sin(this.pitch), cos = Math.cos(this.pitch);
    let halfWidth = 0, top = -Infinity, bottom = Infinity;
    const include = (y: number, radius: number) => {
      const dy = y - y0, depth = distance - sin * dy;
      const near = depth - cos * radius, far = depth + cos * radius;
      const a = (cos * dy - sin * radius) / near;
      const b = (cos * dy + sin * radius) / far;
      halfWidth = Math.max(halfWidth, radius / Math.sqrt(near * far));
      top = Math.max(top, a, b);
      bottom = Math.min(bottom, a, b);
    };
    for (const v of s.golemVoxels) {
      const r = this.extent(v);
      const cap = v.accent === 'flame' || v.accent === 'cherry' ? 1.55 : 0.5;
      include(v.gy + cap, r);
      include(v.gy - 0.5, r);
    }
    include(this.floor, this.radius * 1.03);
    include(this.floor - this.radius * 0.14, this.radius);
    const area = rect.h - footer;
    const focal = Math.min(rect.w * 0.456 / halfWidth, area * 0.942 / (top - bottom));
    const cam = this.camera;
    cam.position.set(0, y0 + sin * distance, cos * distance);
    cam.lookAt(0, y0, 0);
    cam.aspect = rect.w / rect.h;
    cam.fov = 2 * Math.atan(rect.h / (2 * focal)) / rad;
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[9] = ((top + bottom) * focal - footer) / rect.h;
    cam.updateMatrixWorld();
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

  // Small ellipsoids share one batch and are rebuilt only when the set of
  // surviving blocks changes. Each ornament inherits its own voxel's lifetime.
  private decorate(s: State, v: GolemVoxel) {
    const dot = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, tilt = 0) => {
      const i = this.caps.count++;
      this.vector.set(v.gx - this.grid.cx + x, v.gy - this.floor + y, v.gz - this.grid.cz + z);
      this.rotation.setFromEuler(this.angles.set(0, 0, tilt));
      this.matrix.compose(this.vector, this.rotation, this.scale.set(w, h, d));
      this.caps.setMatrixAt(i, this.matrix);
      this.caps.setColorAt(i, this.tint.setHex(color).multiplyScalar(1.85));
    };
    const cocoa = 0x381a27, cream = 0xfff3d6;
    switch (v.accent) {
      case 'eye':
        dot(0, 0, 0.48, 0.406, 0.458, 0.12, cream);
        dot(0, 0, 0.54, 0.34, 0.4, 0.22, cocoa);
        dot(-0.1, 0.16, 0.74, 0.108, 0.116, 0.056, 0xffffff);
        dot(0.125, -0.07, 0.745, 0.05, 0.055, 0.035, 0xfff4c7);
        break;
      case 'nose':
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
        if (s.sculptureTheme === 'luckycat') {
          dot(0, 0, 0.52, 0.46, 0.46, 0.31, 0xffbd14);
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
        if (s.sculptureTheme === 'pineapple') {
          dot(0, 0, 0.48, 0.4, 0.4, 0.1, cream);
          dot(0, 0, 0.52, 0.315, 0.315, 0.14, 0x35c5ff);
          dot(-0.13, 0.1, 0.648, 0.074, 0.074, 0.03, 0xffffff);
        } else {
          dot(0, 0, 0.487, 0.108, 0.32, 0.085, cream, v.gx * 0.7);
        }
        break;
      case 'bill':
        dot(0, 0.03, 0.49, 0.52, 0.23, 0.18, 0xff9c16);
        break;
      default:
        if (v.part === 'ear' && v.gy === s.bounds3d.maxY && v.gz >= 0) {
          dot(0, -0.03, 0.48, 0.285, 0.35, 0.074, 0xff9a99);
        }
    }
  }

  private updateModel(s: State) {
    const voxels = s.golemVoxels;
    const changed = this.remaining !== s.remainingVoxels;
    if (changed) this.caps.count = 0;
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
        if (v.accent || v.part === 'ear') this.decorate(s, v);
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
      upload(this.caps, this.caps.count);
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
            Math.cos(a) * this.radius * 0.46, colors[i % 4], a, true);
        }
      }
    }
    this.fragments(dt);
  }

  draw(ctx: CanvasRenderingContext2D, s: State, rect: StageRect) {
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
