import {
  BoxGeometry, BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, Material, MeshLambertMaterial, Object3D,
} from 'three';

const CAPACITY = 520;

/** Fixed storage for colored parts. Only the live prefix changes per frame. */
export class InstanceBatch extends InstancedMesh {
  private readonly matrices = { start: 0, count: 0 };
  private readonly colors = { start: 0, count: 0 };

  constructor(shape: BufferGeometry, material: Material, capacity: number, dynamic = false) {
    super(shape, material, capacity);
    this.setColorAt(0, new Color());
    this.count = 0;
    if (dynamic) {
      this.frustumCulled = false;
      this.instanceMatrix.setUsage(DynamicDrawUsage);
      this.instanceColor!.setUsage(DynamicDrawUsage);
    }
  }

  upload() {
    if (!this.count) return;
    // Three clears updateRanges after bufferSubData. Reuse the same range
    // records so a small volley never uploads a whole pool or allocates ranges.
    const colors = this.instanceColor!;
    this.matrices.count = this.count * this.instanceMatrix.itemSize;
    this.colors.count = this.count * colors.itemSize;
    this.instanceMatrix.updateRanges[0] = this.matrices;
    colors.updateRanges[0] = this.colors;
    this.instanceMatrix.needsUpdate = true;
    colors.needsUpdate = true;
  }
}

/** World-space particles stay attached to the track while the camera moves past. */
export class VoxelDebrisPool {
  readonly mesh: InstanceBatch;
  get activeCount() { return this.mesh.count; }
  get capacity() { return CAPACITY; }
  peakCount = 0;
  private readonly transform = new Object3D();
  private next = 0;
  private readonly slots = Array.from({ length: CAPACITY }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, angle: 0,
    size: 0, life: 0, color: new Color(), spark: false,
  }));

  constructor(box: BoxGeometry, material: MeshLambertMaterial) {
    this.mesh = new InstanceBatch(box, material, CAPACITY, true);
  }

  burst(x: number, y: number, z: number, tint: number, count: number, size: number, spark = false, spread = 0) {
    for (let i = 0; i < count; ++i) {
      const p = this.slots[this.next];
      this.next = (this.next + 1) % CAPACITY;
      const a = Math.random() * Math.PI * 2;
      const speed = (spark ? 4 : 1.5) + Math.random() * 4;
      const dx = Math.cos(a), dy = Math.sin(a);
      const radius = spread ? spread * Math.sqrt(Math.random()) : 0;
      p.x = x + dx * radius;
      p.y = y + dy * radius;
      p.z = z - radius;
      p.vx = dx * speed;
      p.vy = spark ? dy * speed + 1 : 2 + Math.random() * 6;
      p.vz = spark ? -Math.random() * 2 : dy * speed - 1;
      p.angle = a;
      if (!spark) p.spin = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 8);
      p.size = size * (.55 + Math.random() * .65);
      p.life = spark ? .14 + Math.random() * .18 : .65 + Math.random() * .68;
      // The linear tint stays constant for this particle's whole flight.
      p.color.setHex(tint);
      if (spark) p.color.multiplyScalar(1.8);
      p.spark = spark;
    }
  }

  update(dt: number, playerZ: number) {
    const { mesh, transform } = this;
    mesh.count = 0;
    for (let i = 0; i < CAPACITY; ++i) {
      const p = this.slots[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0 || p.z < playerZ - 6) {
        p.life = 0;
        continue;
      }
      const scale = p.size * Math.min(1, p.life * (p.spark ? 7 : 4));
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= (p.spark ? 7 : 22) * dt;
      p.y += p.vy * dt;
      if (p.spark) {
        transform.rotation.set(0, 0, p.angle);
        transform.scale.set(scale * 4.5, scale, scale);
      } else {
        if (p.y < scale * .5 && p.vy < 0) {
          p.y = scale * .5;
          p.vy *= -.47;
          p.vx *= .78;
          p.vz *= .78;
          p.spin *= .76;
        }
        p.angle += p.spin * dt;
        transform.rotation.set(p.angle, p.angle * .63, p.angle * 1.23);
        transform.scale.setScalar(scale);
      }
      transform.position.set(p.x, p.y, playerZ - p.z);
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count, transform.matrix);
      mesh.setColorAt(mesh.count++, p.color);
    }
    this.peakCount = Math.max(this.peakCount, mesh.count);
    mesh.upload();
  }

  clear() {
    for (const p of this.slots) p.life = 0;
    this.peakCount = this.mesh.count = this.next = 0;
  }
}
