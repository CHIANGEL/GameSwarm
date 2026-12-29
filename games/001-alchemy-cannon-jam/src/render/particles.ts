import { drawAlchemyLabel } from './primitives';
import { ALCHEMY_PALETTE, CAFE, MAX_VOXELS, THEME_COLORS, type AlchemyPalette, type ThemeColorKey } from './theme';

export const MAX_PARTICLES = 500;
export const MAX_BEAMS = 36;
export const MAX_POPUPS = 40;

const TAU = Math.PI * 2;
const BEAM_SECONDS = 0.19;
const POPUP_SECONDS = 0.84;
// Even a whole level's payload fits. Never build a string in a burst.
const AMMO_LABELS = Array.from({ length: MAX_VOXELS + 1 }, (_, n) => '+' + n);
const ICE: AlchemyPalette = {
  ...ALCHEMY_PALETTE.blue, main: '#BEEFFF', light: '#F5FFFF', dark: '#66BCE5', deep: '#377EA7',
};

type Ctx = CanvasRenderingContext2D;
type Kind = 'juice' | 'foam' | 'cube' | 'splash' | 'spark' | 'ice' | 'star' | 'confetti' | 'puff' | 'flash';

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
  kind: Kind = 'juice';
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
  besideDock = false;
  ammo = 0;
  slotX = 0;
  slotY = 0;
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
      const foam = i % 3 === 1;
      const p = this.spawn(foam ? 'foam' : 'juice', fromX + Math.random() * 12 - 6, fromY + Math.random() * 12 - 6,
        ALCHEMY_PALETTE[colorKey], 0.17 + Math.random() * 0.04);
      // A staggered arc of soda droplets reaches the straw during the 0.32 s pour.
      p.age = -0.11 * i / amount;
      p.vx = toX - p.x;
      p.vy = toY - p.y;
      const bend = (Math.min(40, length * 0.25) + Math.random() * 14 - 7) / length;
      p.bendX = -dy * bend;
      p.bendY = dx * bend;
      p.size = foam ? 1.25 + Math.random() * 1.6 : 2 + Math.random() * 3.5;
    }
  }

  emitBlockSpawn(x: number, y: number, color: ThemeColorKey): void {
    const fruit = ALCHEMY_PALETTE[color];
    this.spawn('puff', x, y, fruit, 0.28).size = 39;
    for (let i = 0; i < 12; i++) {
      const a = (i + Math.random() * 0.55) * TAU / 12;
      const speed = 86 + 75 * Math.random();
      const p = this.spawn(i % 3 ? 'spark' : 'star', x + Math.cos(a) * 16, y + Math.sin(a) * 11,
        i % 2 ? fruit : ALCHEMY_PALETTE.amber, 0.22 + 0.16 * Math.random());
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed * 0.74 - 22;
      p.drag = 3.8;
      p.gravity = 96;
      p.spin = 9;
      p.size = 3 + 2 * Math.random();
    }
  }

  emitCannonMerge(x: number, y: number, color: ThemeColorKey, addedAmmo: number,
                  label: { x: number; y: number; besideDock: boolean }): void {
    const fruit = ALCHEMY_PALETTE[color];
    // Match the cannon origin, since portrait moves the label above NEXT.
    let popup: Popup | undefined;
    for (let i = 0; i < MAX_POPUPS; i++) {
      const p = this.popups[i];
      if (!p.ammo || p.age >= p.life || p.color !== fruit) continue;
      if ((p.slotX - x) ** 2 + (p.slotY - y) ** 2 <= 30 ** 2) {
        popup = p;
        break;
      }
    }
    if (popup) {
      popup.ammo += addedAmmo;
      popup.text = AMMO_LABELS[popup.ammo];
      popup.age = 0;
    } else {
      popup = this.emitPopup(label.x, label.y, AMMO_LABELS[addedAmmo], color);
      popup.besideDock = label.besideDock;
      if (label.besideDock) popup.life = 0.75;
      popup.ammo = addedAmmo;
      popup.slotX = x;
      popup.slotY = y;
    }
    for (let i = 0; i < 18; i++) {
      const a = (i + Math.random()) / 18 * 2.8 - 1.4;
      const speed = 180 + 156 * Math.random();
      const p = this.spawn(i % 3 ? 'spark' : 'splash', x + Math.sin(a) * 8, y - 16,
        i % 4 === 1 ? ALCHEMY_PALETTE.amber : fruit, 0.29 + 0.19 * Math.random());
      p.vx = Math.sin(a) * speed * 0.75;
      p.vy = -Math.cos(a) * speed;
      p.drag = 2.4;
      p.gravity = 490;
      p.spin = 12 * Math.sin(a);
      p.size = 3.5 + 2.8 * Math.random();
    }
  }

  emitImpactFlash(x: number, y: number, color: ThemeColorKey): void {
    const fruit = ALCHEMY_PALETTE[color];
    const flash = this.spawn('flash', x, y, fruit, 0.105);
    flash.size = 19;
    for (let i = 0; i < 5; i++) {
      const angle = flash.angle + i * TAU / 5;
      const speed = 150 + Math.random() * 110;
      const p = this.spawn('spark', x, y, i % 2 ? fruit : ALCHEMY_PALETTE.amber, 0.14 + Math.random() * 0.06);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.drag = 4;
      p.gravity = 70;
      p.size = 3 + Math.random() * 2;
      p.spin = 14;
    }
  }

  emitVoxelShatter(x: number, y: number, colorKey: ThemeColorKey, count = 14): void {
    this.burst(x, y, ALCHEMY_PALETTE[colorKey], count, 'cube');
  }

  emitIceBurst(x: number, y: number): void {
    this.burst(x, y, ICE, 24, 'ice');
  }

  emitKeyBurst(x: number, y: number): void {
    this.burst(x, y, ALCHEMY_PALETTE.amber, 22, 'star');
  }

  private burst(x: number, y: number, color: AlchemyPalette, count: number,
                kind: 'cube' | 'ice' | 'star'): void {
    const amount = Math.min(MAX_PARTICLES, Math.floor(count));
    const phase = Math.random() * TAU;
    for (let i = 0; i < amount; i++) {
      const spark = i % 3 === 1;
      const splash = kind === 'cube' && i % 3 === 2;
      const angle = phase + (i + Math.random() * 0.65) * TAU / amount;
      const speed = (spark ? 185 : 94) + Math.random() * 146;
      const p = this.spawn(spark ? 'spark' : splash ? 'splash' : kind, x, y, color,
        (spark ? 0.135 : splash ? 0.2 : 0.31) + Math.random() * 0.2);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - (spark ? 0 : 70);
      p.gravity = spark || kind === 'star' ? 92 : 670;
      p.drag = spark ? 4.6 : 2.8;
      p.size = spark ? 3 + Math.random() * 4 : splash ? 2 + Math.random() * 2.5 : 4 + Math.random() * 4.2;
      p.spin = Math.random() * 20 - 10;
    }
  }

  emitVictoryBurst(cx: number, cy: number, width: number, height: number): void {
    for (let i = 0; i < 144; i++) {
      // Launch from both sides so the toy's smile stays visible on the reveal.
      const side = i % 2 ? 1 : -1;
      const angle = side * (Math.random() * 1.1 - 0.19);
      const power = 0.38 + Math.random() * 0.76;
      const p = this.spawn(i % 5 === 0 ? 'star' : 'confetti', cx + side * width * 0.31, cy + height * 0.15,
        ALCHEMY_PALETTE[THEME_COLORS[i % THEME_COLORS.length]], 1.05 + Math.random() * 0.85);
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
    this.emitImpactFlash(toX, toY, colorKey);
  }

  emitPopup(x: number, y: number, text: string, colorKey: ThemeColorKey) {
    const popup = this.popups[this.nextPopup];
    this.nextPopup = (this.nextPopup + 1) % MAX_POPUPS;
    popup.start(x, y, ALCHEMY_PALETTE[colorKey], POPUP_SECONDS);
    popup.besideDock = false;
    popup.ammo = 0;
    popup.text = text;
    popup.tilt = Math.random() * 0.25 - 0.125;
    return popup;
  }

  update(dt: number): void {
    const step = Math.min(dt, 0.05);
    if (!(step > 0)) return;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.age >= p.life) continue;
      p.age += step;
      if (p.age < 0 || p.age >= p.life) continue;
      if (p.kind === 'juice' || p.kind === 'foam') {
        const t = p.age / p.life;
        const u = t * (0.6 + 0.4 * t);
        const curve = 4 * u * (1 - u);
        p.x = p.originX + p.vx * u + p.bendX * curve;
        p.y = p.originY + p.vy * u + p.bendY * curve;
      } else if (p.kind !== 'puff' && p.kind !== 'flash') {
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
    // Saturated juice and white gloss must stay distinct on the cream tabletop.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (b.age < b.life) drawBeam(ctx, b, alpha);
    }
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
  ctx.quadraticCurveTo(r * 0.09, -r * 0.09, r * 0.85, 0);
  ctx.quadraticCurveTo(r * 0.09, r * 0.09, 0, r);
  ctx.quadraticCurveTo(-r * 0.09, r * 0.09, -r * 0.85, 0);
  ctx.quadraticCurveTo(-r * 0.09, -r * 0.09, 0, -r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Light from the upper left and a second reflection through the juice. */
function bubble(ctx: Ctx, x: number, y: number, r: number, color: AlchemyPalette): void {
  dot(ctx, x, y, r, color.dark);
  dot(ctx, x, y - 0.045 * r, r * 0.9, color.main);
  dot(ctx, x - r * 0.17, y - r * 0.23, r * 0.63, color.light);
  dot(ctx, x - r * 0.36, y - r * 0.44, r * 0.235, '#FFFFFF');
  if (r < 4) return;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0.42, 1.36);
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = color.rune === 'cocoa' ? '#FFCC80' : '#FFFFFFB8';
  ctx.stroke();
}

function splash(ctx: Ctx, x: number, y: number, angle: number, r: number, color: AlchemyPalette): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(r, r);
  ctx.beginPath();
  ctx.moveTo(-2.2, 0);
  ctx.bezierCurveTo(-1, -0.4, 0.43, -1.7, 1.07, -0.53);
  ctx.bezierCurveTo(1.75, 0.85, -0.01, 1.32, -2.2, 0);
  ctx.fillStyle = color.main;
  ctx.fill();
  ctx.strokeStyle = color.dark;
  ctx.lineWidth = 0.18;
  ctx.stroke();
  if (color.rune === 'cocoa') dot(ctx, 0.32, -0.19, 0.54, color.light);
  dot(ctx, 0.37, -0.39, 0.26, '#FFF7EE');
  ctx.restore();
}

function drawBeam(ctx: Ctx, b: Beam, alpha: number): void {
  const t = b.age / b.life;
  const fade = alpha * Math.min(1, (1 - t) * 1.65);
  const width = 1 - t * 0.61;
  const dx = b.toX - b.x, dy = b.toY - b.y;
  const length = Math.hypot(dx, dy);
  const bend = Math.min(0.078, 12 / (length || 1));
  const ax = -dy * bend, ay = dx * bend;
  const color = b.color;
  if (length > 0) {
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.quadraticCurveTo(b.x + dx * 0.5 + 2 * ax, b.y + dy * 0.5 + 2 * ay, b.toX, b.toY);
    ctx.globalAlpha = fade * 0.42;
    ctx.strokeStyle = color.glow;
    ctx.lineWidth = width * 18;
    ctx.stroke();
    ctx.globalAlpha = fade * 0.76;
    ctx.strokeStyle = color.main;
    ctx.lineWidth = width * 9;
    ctx.stroke();
    ctx.strokeStyle = color.light;
    ctx.lineWidth = width * 4.8;
    ctx.stroke();

    // The beads follow the same quadratic as the liquid. Their speed depends
    // on elapsed time, and their radius tapers near the ends of the stream.
    const count = Math.max(2, Math.min(12, Math.ceil(length / 29)));
    ctx.globalAlpha = fade;
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.25) / count + t * 1.14) % 1;
      const arc = 4 * u * (1 - u);
      const x = b.x + dx * u + ax * arc, y = b.y + dy * u + ay * arc;
      const r = (3.6 + arc * 5 + Math.sin(u * 15 - 8 * t)) * width;
      bubble(ctx, x, y, r, color);
      dot(ctx, x - (dx * 9 + dy * 2) / length, y - (dy * 9 - dx * 2) / length, width * 1.3, '#FFFDEF');
    }
  }
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(b.toX, b.toY);
  const reach = 9 + 26 * t;
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5 + 0.38;
    splash(ctx, Math.cos(angle) * reach, Math.sin(angle) * reach, angle, width * (3.4 + i % 2), color);
  }
  ctx.restore();
}

// Tiny tumbling candy pieces use only flat facets, avoiding gradients per frame.
function cube(ctx: Ctx, color: AlchemyPalette): void {
  ctx.beginPath();
  ctx.moveTo(-1, -0.5);
  ctx.lineTo(0, -1);
  ctx.lineTo(1, -0.5);
  ctx.lineTo(1, 0.54);
  ctx.lineTo(0, 1);
  ctx.lineTo(-1, 0.54);
  ctx.closePath();
  ctx.fillStyle = color.main;
  ctx.fill();
  ctx.lineWidth = 0.22;
  ctx.strokeStyle = color.deep;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, -0.5);
  ctx.lineTo(0, -1);
  ctx.lineTo(1, -0.5);
  ctx.lineTo(0, 0);
  ctx.fillStyle = color.light;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(1, -0.5);
  ctx.lineTo(1, 0.54);
  ctx.lineTo(0, 1);
  ctx.fillStyle = color.dark;
  ctx.fill();
  star(ctx, 0.45, '#FFF9E8');
}

function drawParticle(ctx: Ctx, p: Particle, alpha: number): void {
  const t = p.age / p.life;
  const color = p.color;
  const r = p.size;
  ctx.globalAlpha = alpha * Math.min(1, (1 - t) * 3.2);
  if (p.kind === 'flash') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle + t * 0.45);
    ctx.globalAlpha = alpha * (1 - t * t);
    dot(ctx, 0, 0, r * (0.42 + t * 0.68), color.glow);
    star(ctx, r * (1.25 - 0.7 * t), '#FFE066');
    ctx.rotate(Math.PI / 4);
    star(ctx, r * (1 - 0.55 * t), '#FFFFFF');
    dot(ctx, 0, 0, r * 0.4 * (1 - t), '#FFFCE5');
    ctx.restore();
    return;
  }
  if (p.kind === 'puff') {
    const radius = r * (1 - 0.66 * (1 - t) ** 2);
    ctx.globalAlpha = alpha * (1 - t);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius, radius * 0.74, 0, 0, TAU);
    ctx.lineWidth = 8 - t * 6;
    ctx.strokeStyle = color.glow;
    ctx.stroke();
    ctx.lineWidth = 3 - t * 2;
    ctx.strokeStyle = '#FFE392';
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = p.angle + i * TAU / 8;
      dot(ctx, p.x + radius * Math.cos(a), p.y + radius * 0.74 * Math.sin(a), 5 * (1 - t), '#FFF9DF');
    }
    return;
  }
  if (p.kind === 'juice' || p.kind === 'foam') {
    const radius = r * (0.91 + Math.sin(p.angle + t * 12) * 0.09);
    if (p.kind === 'juice') bubble(ctx, p.x, p.y, radius, color);
    else {
      dot(ctx, p.x, p.y, radius, '#FFFFFFCA');
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = color.main;
      ctx.stroke();
    }
    return;
  }
  if (p.kind === 'splash') {
    const angle = Math.atan2(p.y - p.originY, p.x - p.originX);
    splash(ctx, p.x, p.y, angle, r * (1 - 0.5 * t), color);
    return;
  }
  const angle = p.angle + p.age * p.spin;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === 'spark' || p.kind === 'star') {
    const spark = p.kind === 'spark';
    const size = r * (spark ? Math.sin(t * Math.PI) * 1.5 : 1.3 + 0.35 * Math.sin(t * 14));
    ctx.rotate(angle * 0.25);
    star(ctx, size, color.rune === 'cocoa' ? '#FFB332' : spark ? color.light : color.main);
    star(ctx, size * 0.72, '#FFFFFF');
  } else {
    ctx.rotate(angle);
    const tilt = 0.42 + Math.abs(Math.sin(angle * 1.4)) * 0.58;
    ctx.scale(tilt * r, r);
    if (p.kind === 'confetti') {
      ctx.fillStyle = Math.cos(angle) > 0 ? color.main : color.light;
      ctx.fillRect(-0.62, -1, 1.24, 2);
      ctx.fillStyle = color.light;
      ctx.fillRect(-0.62, -1, 0.25, 2);
    } else cube(ctx, color);
  }
  ctx.restore();
}

function drawPopup(ctx: Ctx, popup: Popup, alpha: number): void {
  const t = popup.age / popup.life;
  const scale = 1 - 0.64 * Math.exp(-11 * t) * Math.cos(26 * t);
  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, (1 - t) * 2.5);
  const drift = t * (2 - t);
  if (popup.besideDock) ctx.translate(popup.x + 12 * drift, popup.y - 12 * drift);
  else {
    ctx.translate(popup.x, popup.y - 57 * drift);
    ctx.rotate(popup.tilt);
  }
  ctx.scale(scale, scale);
  const candy = ctx.createLinearGradient(0, -11, 0, 11);
  candy.addColorStop(0, '#FFFBE8');
  const cocoa = popup.color.rune === 'cocoa';
  candy.addColorStop(0.54, cocoa ? '#FFD590' : popup.color.light);
  candy.addColorStop(1, cocoa ? popup.color.light : popup.color.main);
  // Grow multi-digit totals to the right, keeping the + fixed at peak scale.
  const height = popup.besideDock ? 20 : 23;
  const x = popup.besideDock ? (popup.text.length - 2) * height * 0.4 : 0;
  drawAlchemyLabel(ctx, popup.text, x, 0, height, candy, cocoa ? popup.color.deep : CAFE.ink);
  ctx.restore();
}
