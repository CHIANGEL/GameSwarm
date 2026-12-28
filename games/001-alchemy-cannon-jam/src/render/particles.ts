import { drawAlchemyLabel } from './primitives';
import { ALCHEMY_PALETTE, type AlchemyPalette, type ThemeColorKey } from './theme';

export const MAX_PARTICLES = 400;
export const MAX_BEAMS = 24;
export const MAX_POPUPS = 32;

const TAU = Math.PI * 2;
const BEAM_SECONDS = 0.16;
const POPUP_SECONDS = 0.84;
const COLORS: readonly ThemeColorKey[] = ['red', 'green', 'blue', 'amber'];
const ICE: AlchemyPalette = {
  ...ALCHEMY_PALETTE.blue, main: '#BEEFFF', light: '#F5FFFF', dark: '#66BCE5',
};

type Ctx = CanvasRenderingContext2D;
type Kind = 'sand' | 'shard' | 'spark' | 'ice' | 'star' | 'confetti';

class Effect {
  age = 0;
  life = 0;
  x = 0;
  y = 0;
  color = ALCHEMY_PALETTE.red;

  start(x: number, y: number, color: AlchemyPalette, life: number): void {
    this.x = x;
    this.y = y;
    this.color = color;
    this.life = life;
    this.age = 0;
  }
}

class Particle extends Effect {
  kind: Kind = 'sand';
  originX = 0;
  originY = 0;
  vx = 0;
  vy = 0;
  bendX = 0;
  bendY = 0;
  drag = 0;
  gravity = 0;
  angle = 0;
  spin = 0;
  size = 0;
}

class Beam extends Effect {
  toX = 0;
  toY = 0;
}

class Popup extends Effect {
  text = '';
  tilt = 0;
}

/** Each ring recycles its oldest slot on overflow, with independent budgets for text and beams. */
export class VfxPool {
  private readonly particles = Array.from({ length: MAX_PARTICLES }, () => new Particle());
  private readonly beams = Array.from({ length: MAX_BEAMS }, () => new Beam());
  private readonly popups = Array.from({ length: MAX_POPUPS }, () => new Popup());
  private nextParticle = 0;
  private nextBeam = 0;
  private nextPopup = 0;

  private spawn(kind: Kind, x: number, y: number, color: AlchemyPalette, life: number): Particle {
    const p = this.particles[this.nextParticle];
    this.nextParticle = (this.nextParticle + 1) % MAX_PARTICLES;
    p.start(x, y, color, life);
    p.kind = kind;
    p.originX = x;
    p.originY = y;
    p.angle = Math.random() * TAU;
    return p;
  }

  emitSandStream(fromX: number, fromY: number, toX: number, toY: number,
                 colorKey: ThemeColorKey, count = 36): void {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const length = Math.hypot(dx, dy) || 1;
    const amount = Math.min(MAX_PARTICLES, Math.floor(count));
    for (let i = 0; i < amount; i++) {
      const p = this.spawn('sand', fromX + Math.random() * 12 - 6, fromY + Math.random() * 12 - 6,
        ALCHEMY_PALETTE[colorKey], 0.18 + Math.random() * 0.04);
      // Stagger grain release to match the cannon's 0.32 s charge.
      p.age = -0.1 * i / amount;
      p.vx = toX - p.x;
      p.vy = toY - p.y;
      const bend = (Math.min(44, length * 0.22) + Math.random() * 10 - 5) / length;
      p.bendX = -dy * bend;
      p.bendY = dx * bend;
      p.size = 0.55 + Math.random() * 1.45;
    }
  }

  emitVoxelShatter(x: number, y: number, colorKey: ThemeColorKey, count = 14): void {
    this.burst(x, y, ALCHEMY_PALETTE[colorKey], count, 'shard');
  }

  emitIceBurst(x: number, y: number): void {
    this.burst(x, y, ICE, 24, 'ice');
  }

  emitKeyBurst(x: number, y: number): void {
    this.burst(x, y, ALCHEMY_PALETTE.amber, 22, 'star');
  }

  private burst(x: number, y: number, color: AlchemyPalette, count: number,
                kind: 'shard' | 'ice' | 'star'): void {
    const amount = Math.min(MAX_PARTICLES, Math.floor(count));
    const phase = Math.random() * TAU;
    for (let i = 0; i < amount; i++) {
      const spark = i % 3 === 1;
      const angle = phase + (i + Math.random() * 0.65) * TAU / amount;
      const speed = (spark ? 240 : 108) + Math.random() * 170;
      const p = this.spawn(spark ? 'spark' : kind, x, y, color,
        (spark ? 0.12 : 0.34) + Math.random() * 0.25);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - (spark ? 0 : 70);
      p.gravity = spark || kind === 'star' ? 92 : 670;
      p.drag = spark ? 4.6 : 2.8;
      p.size = spark ? 0.7 + Math.random() : 2.6 + Math.random() * 4.6;
      p.spin = Math.random() * 20 - 10;
    }
  }

  emitVictoryBurst(cx: number, cy: number, width: number, height: number): void {
    for (let i = 0; i < 144; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 1.18;
      const power = 0.38 + Math.random() * 0.76;
      const p = this.spawn(i % 5 === 0 ? 'star' : 'confetti', cx, cy,
        ALCHEMY_PALETTE[COLORS[i % COLORS.length]], 1.05 + Math.random() * 0.85);
      p.age = -(i % 3) * 0.085;
      p.vx = Math.sin(angle) * power * width * 0.87;
      p.vy = -(Math.cos(angle) * power + 0.23) * height;
      p.gravity = 1.58 * height;
      p.drag = 1.45;
      p.size = 2.8 + Math.random() * 4;
      p.spin = Math.random() * 23 - 11.5;
    }
  }

  emitBeam(fromX: number, fromY: number, toX: number, toY: number, colorKey: ThemeColorKey): void {
    const beam = this.beams[this.nextBeam];
    this.nextBeam = (this.nextBeam + 1) % MAX_BEAMS;
    beam.start(fromX, fromY, ALCHEMY_PALETTE[colorKey], BEAM_SECONDS);
    beam.toX = toX;
    beam.toY = toY;
  }

  emitPopup(x: number, y: number, text: string, colorKey: ThemeColorKey): void {
    const popup = this.popups[this.nextPopup];
    this.nextPopup = (this.nextPopup + 1) % MAX_POPUPS;
    popup.start(x, y, ALCHEMY_PALETTE[colorKey], POPUP_SECONDS);
    popup.text = text;
    popup.tilt = Math.random() * 0.25 - 0.125;
  }

  update(dt: number): void {
    const step = Math.min(dt, 0.05);
    if (!(step > 0)) return;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.age >= p.life) continue;
      p.age += step;
      if (p.age < 0 || p.age >= p.life) continue;
      if (p.kind === 'sand') {
        const t = p.age / p.life;
        const u = t * (0.6 + 0.4 * t);
        const curve = 4 * u * (1 - u);
        p.x = p.originX + p.vx * u + p.bendX * curve;
        p.y = p.originY + p.vy * u + p.bendY * curve;
      } else {
        // Closed form of dv/dt = gravity - drag * v, independent of frame partition.
        const travel = (1 - Math.exp(-p.drag * p.age)) / p.drag;
        p.x = p.originX + p.vx * travel;
        p.y = p.originY + p.vy * travel + p.gravity * (p.age - travel) / p.drag;
      }
    }
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (b.age < b.life) b.age += step;
    }
    for (let i = 0; i < MAX_POPUPS; i++) {
      const popup = this.popups[i];
      if (popup.age < popup.life) {
        popup.age += step;
        if (popup.age >= popup.life) popup.text = '';
      }
    }
  }

  render(ctx: Ctx): void {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const alpha = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (b.age < b.life) drawBeam(ctx, b, alpha);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.age >= 0 && p.age < p.life) drawParticle(ctx, p, alpha);
    }
    for (let i = 0; i < MAX_POPUPS; i++) {
      const popup = this.popups[i];
      if (popup.age < popup.life) drawPopup(ctx, popup, alpha);
    }
    ctx.restore();
  }

  clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].age = this.particles[i].life;
    for (let i = 0; i < MAX_BEAMS; i++) this.beams[i].age = this.beams[i].life;
    for (let i = 0; i < MAX_POPUPS; i++) {
      const popup = this.popups[i];
      popup.age = popup.life;
      popup.text = '';
    }
    this.nextParticle = this.nextBeam = this.nextPopup = 0;
  }
}

function star(ctx: Ctx, r: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.19, -r * 0.2);
  ctx.lineTo(r * 0.85, 0);
  ctx.lineTo(r * 0.19, r * 0.2);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.19, r * 0.2);
  ctx.lineTo(-r * 0.85, 0);
  ctx.lineTo(-r * 0.19, -r * 0.2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawBeam(ctx: Ctx, b: Beam, alpha: number): void {
  const t = b.age / b.life;
  const fade = alpha * (1 - t) ** 1.5;
  const width = 1 - t * 0.68;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(b.toX, b.toY);
  ctx.globalAlpha = fade * 0.28;
  ctx.strokeStyle = b.color.glow;
  ctx.lineWidth = width * 19;
  ctx.stroke();
  ctx.globalAlpha = fade * 0.55;
  ctx.strokeStyle = b.color.main;
  ctx.lineWidth = width * 9;
  ctx.stroke();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = '#FFFEEF';
  ctx.lineWidth = width * 3.5;
  ctx.stroke();
  ctx.save();
  ctx.translate(b.toX, b.toY);
  ctx.rotate(t * 0.9);
  const radius = 19 + Math.sin(t * Math.PI) * 18;
  star(ctx, radius, b.color.light);
  ctx.rotate(Math.PI / 4);
  star(ctx, radius * 0.74, '#FFFFFF');
  ctx.restore();
}

function drawParticle(ctx: Ctx, p: Particle, alpha: number): void {
  const t = p.age / p.life;
  const r = p.size;
  const color = p.color;
  if (p.kind === 'sand') {
    const light = Math.sin(p.angle + t * 13);
    ctx.globalAlpha = alpha * (0.65 + light * 0.35) * Math.min(1, (1 - t) * 7);
    ctx.fillStyle = color.glow;
    ctx.fillRect(p.x - 1.55 * r, p.y - 1.55 * r, 3.1 * r, 3.1 * r);
    ctx.fillStyle = light > 0.63 ? '#FFFDED' : color.light;
    ctx.fillRect(p.x - r * 0.67, p.y - r * 0.67, 1.34 * r, 1.34 * r);
    return;
  }
  if (p.kind === 'spark') {
    const tail = 0.05 * (1 - t);
    ctx.globalAlpha = alpha * (1 - t) ** 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * tail, p.y - p.vy * tail);
    ctx.lineTo(p.x, p.y);
    ctx.lineWidth = r * 2.3;
    ctx.strokeStyle = color.glow;
    ctx.stroke();
    ctx.lineWidth = r;
    ctx.strokeStyle = '#FFF9E4';
    ctx.stroke();
    return;
  }
  const angle = p.angle + p.age * p.spin;
  ctx.globalAlpha = alpha * Math.min(1, (1 - t) * 3.2);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  if (p.kind === 'star') {
    star(ctx, r * (1.3 + 0.35 * Math.sin(t * 14)), color.main);
    star(ctx, r * 0.74, '#FFFEEC');
  } else {
    const tilt = 0.32 + Math.abs(Math.sin(angle * 1.4)) * 0.68;
    ctx.scale(tilt * r, r);
    if (p.kind === 'confetti') {
      ctx.fillStyle = Math.cos(angle) > 0 ? color.main : color.light;
      ctx.fillRect(-0.62, -1, 1.24, 2);
      ctx.fillStyle = color.light;
      ctx.fillRect(-0.62, -1, 0.25, 2);
    } else {
      // A dark cut edge, bright face and glint stay visible during the tumble.
      const tip = p.kind === 'ice' ? 0 : 0.85;
      ctx.beginPath();
      ctx.moveTo(-1, -0.65);
      ctx.lineTo(tip, -1);
      ctx.lineTo(1, 0.58);
      ctx.lineTo(0.52, 1);
      ctx.lineTo(-0.84, 0.84);
      ctx.closePath();
      ctx.fillStyle = color.dark;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-1, -0.65);
      ctx.lineTo(tip, -1);
      ctx.lineTo(0.52, 0.52);
      ctx.lineTo(-0.84, 0.84);
      ctx.closePath();
      ctx.fillStyle = color.main;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-1, -0.65);
      ctx.lineTo(tip, -1);
      ctx.lineTo(-0.82, -0.08);
      ctx.fillStyle = color.light;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPopup(ctx: Ctx, popup: Popup, alpha: number): void {
  const t = popup.age / popup.life;
  const scale = 1 - 0.75 * Math.exp(-12 * t) * Math.cos(26 * t);
  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, (1 - t) * 2.5);
  ctx.translate(popup.x, popup.y - 57 * (2 * t - t * t));
  ctx.rotate(popup.tilt);
  ctx.scale(scale, scale);
  drawAlchemyLabel(ctx, popup.text, 0, 0, 22, popup.color.light, popup.color.deep);
  ctx.restore();
}
