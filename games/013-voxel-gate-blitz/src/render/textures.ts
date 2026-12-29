import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { GLASS, type GlassColor, SKY_THEMES } from './palette';

type Brush = CanvasRenderingContext2D;

function paint(w: number, h: number, draw?: (ctx: Brush) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  if (draw) draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export function skyMap(theme: typeof SKY_THEMES[number]) {
  return paint(1024, 512, ctx => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, theme.top);
    sky.addColorStop(.52, theme.horizon);
    sky.addColorStop(1, '#F1FAFF');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    const sun = ctx.createRadialGradient(993, 20, 0, 993, 20, 252);
    sun.addColorStop(0, '#fffce6');
    sun.addColorStop(.22, '#fff6dbac');
    sun.addColorStop(1, '#fff8e100');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 1024, 512);

    // Low-contrast distant cloud bank behind the individual voxel clouds.
    for (let layer = 0; layer < 2; ++layer) {
      const haze = ctx.createLinearGradient(0, 96, 0, 340);
      haze.addColorStop(0, '#feffffc2');
      haze.addColorStop(1, '#ffffff00');
      ctx.fillStyle = haze;
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const x = i * 31;
        const y = 218 + layer * 57 + 21 * Math.sin(i * .76 + 4 * layer);
        const r = 36 + 19 * (1 + Math.sin(i * 3.7 + layer));
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.rect(0, 221 + layer * 57, 1024, 180);
      ctx.fill();
    }
  });
}

export function deckMap() {
  const map = paint(1024, 1024, ctx => {
    ctx.fillStyle = '#153c82';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let x = 0; x < 1024; x += 128) {
      for (let y = 0; y < 1024; y += 128) {
        const tile = ctx.createLinearGradient(x, y, x + 32, y + 128);
        tile.addColorStop(0, '#2E74DB');
        tile.addColorStop(1, '#2566C8');
        ctx.fillStyle = '#194eac';
        ctx.fillRect(x + 1, y + 1, 126, 126);
        ctx.fillStyle = '#66adfc';
        ctx.fillRect(x + 2, y + 2, 124, 124);
        ctx.fillStyle = tile;
        ctx.fillRect(x + 2, y + 4, 122, 122);
        ctx.fillStyle = '#c2e8ff55';
        ctx.fillRect(x + 119, y + 3, 5, 3);
      }
    }
    // Static occlusion along the two raised side rails.
    const shade = ctx.createLinearGradient(0, 0, 1024, 0);
    shade.addColorStop(0, '#0b296988');
    shade.addColorStop(.029, '#0b296900');
    shade.addColorStop(.896, '#0b296900');
    shade.addColorStop(.94, '#0b29694d');
    shade.addColorStop(1, '#0b296994');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1024, 1024);
  });
  map.wrapT = RepeatWrapping;
  map.repeat.y = 12;
  map.anisotropy = 4;
  return map;
}

export function haloMap(star = false) {
  return paint(128, 128, ctx => {
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(.18, '#ffffffbb');
    glow.addColorStop(.44, '#ffffff40');
    glow.addColorStop(1, '#ffffff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    if (!star) return;
    ctx.translate(64, 64);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 12; ++i) {
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, i % 3 === 0 ? 64 : 37);
      ctx.lineTo(4, 0);
      ctx.fill();
      ctx.rotate(Math.PI / 6);
    }
  });
}

/** Face bevels painted once for the square parts, including the voxel instances. */
export function bevelMap() {
  return paint(128, 128, ctx => {
    const face = ctx.createLinearGradient(0, 0, 28, 128);
    face.addColorStop(0, '#fff');
    face.addColorStop(1, '#e1e1e1');
    ctx.fillStyle = '#aaa';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 126, 124);
    ctx.fillStyle = face;
    ctx.fillRect(3, 6, 123, 118);
  });
}

/** A soft projected silhouette avoids re-rendering all the toy parts in a shadow pass. */
export function silhouetteMap() {
  return paint(128, 128, ctx => {
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = '#082560a6';
    ctx.fill(new Path2D('M9 36H20V19H54V30H87V14H99V34H108V59H89V73H115V93H87V106H57V91H33V75H21V64H9Z'));
  });
}

export function shadowMap() {
  return paint(128, 128, ctx => {
    const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    shade.addColorStop(0, '#071c4fcc');
    shade.addColorStop(.6, '#0c286091');
    shade.addColorStop(1, '#0c286000');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function glassMap(kind: GlassColor) {
  return paint(512, 256, ctx => {
    const tint = GLASS[kind].tint;
    const pane = ctx.createLinearGradient(0, 0, 0, 256);
    pane.addColorStop(0, tint + 'd0');
    pane.addColorStop(.55, tint + '65');
    pane.addColorStop(1, tint + 'b0');
    ctx.fillStyle = pane;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ffffff18';
    for (const offset of [75, 142, 475]) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + (offset === 142 ? 18 : 50), 0);
      ctx.lineTo(offset - (offset === 142 ? 102 : 70), 256);
      ctx.lineTo(offset - 120, 256);
      ctx.fill();
    }
    ctx.shadowBlur = 18;
    ctx.shadowColor = '#ffffff';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(3, 3, 506, 250);
    ctx.fillStyle = '#ffffffbf';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(15 + i * 13, 232, 8, 8);
      ctx.fillRect(489 - i * 13, 16, 8, 8);
    }
  });
}

/** A repeating medallion wrapped around the drum, so it turns with the barrel. */
export function drumMap() {
  const map = paint(256, 256, ctx => {
    ctx.fillStyle = '#ffbd13';
    ctx.fillRect(0, 0, 256, 256);
    ctx.translate(128, 128);
    ctx.rotate(Math.PI / 2);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#bd6814';
    ctx.fillStyle = '#fffcd4';
    ctx.beginPath();
    for (let i = 0; i < 10; ++i) {
      const angle = Math.PI * i / 5;
      const r = i % 2 ? 42 : 86;
      ctx.lineTo(Math.sin(angle) * r, -Math.cos(angle) * r);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  });
  map.wrapS = RepeatWrapping;
  map.repeat.x = 4;
  return map;
}

// Single-line lettering for the toy signs. The same shapes work in a kiosk or
// headless browser with no system fonts. Coordinates use a 48 × 72 cap box.
const GLYPHS: Record<string, string> = {
  '0': 'M24 0Q0 0 0 34V38Q0 72 24 72T48 38V34Q48 0 24 0Z',
  '1': 'M4 16L30 0V72',
  '2': 'M1 15Q7 0 24 0Q48 0 48 19Q48 30 34 42L0 72H48',
  '3': 'M1 8Q9 0 23 0Q46 0 46 18Q46 34 23 34H18Q48 34 48 52Q48 72 22 72Q10 72 0 64',
  '4': 'M37 72V0H32L0 48H48',
  '5': 'M46 0H5L3 31Q48 20 48 50Q48 72 23 72Q10 72 0 65',
  '6': 'M42 4Q37 0 25 0Q0 0 0 42Q0 72 24 72Q48 72 48 51Q48 31 25 31Q11 31 1 41',
  '7': 'M0 0H48L16 72',
  '8': 'M24 34Q2 34 2 17Q2 0 24 0T46 17Q46 34 24 34Q0 34 0 53Q0 72 24 72T48 53Q48 34 24 34Z',
  '9': 'M6 68Q11 72 23 72Q48 72 48 30Q48 0 24 0Q0 0 0 21Q0 41 23 41Q37 41 47 31',
  '+': 'M0 36H48M24 12V60', '−': 'M2 36H46', '×': 'M4 16L44 56M4 56L44 16',
  '÷': 'M0 36H48M24 6V7M24 65V66', '!': 'M8 0V39M8 70V72',
  A: 'M0 72L23 0H27L50 72M10 49H40',
  B: 'M0 34H24Q46 34 46 17T24 0H0V72H24Q48 72 48 53T24 34',
  C: 'M46 8Q39 0 24 0Q0 0 0 36T24 72Q39 72 46 64',
  D: 'M0 0V72H16Q48 72 48 36T16 0Z',
  E: 'M44 0H0V72H44M0 35H35', F: 'M44 0H0V72M0 34H34',
  G: 'M45 8Q36 0 25 0Q0 0 0 36T25 72Q38 72 48 65V38H30',
  H: 'M0 0V72M48 0V72M0 36H48', I: 'M8 0V72',
  L: 'M0 0V72H44', M: 'M0 72V0L25 45L50 0V72',
  N: 'M0 72V0L48 72V0', O: 'M24 0Q0 0 0 36T24 72T48 36T24 0Z',
  P: 'M0 72V0H25Q46 0 46 21T25 42H0',
  R: 'M0 72V0H25Q46 0 46 20T25 40H0M24 40L48 72',
  S: 'M44 6Q35 0 23 0Q1 0 1 17Q1 29 24 35Q47 41 47 54Q47 72 23 72Q10 72 0 65',
  T: 'M0 0H48M24 0V72', U: 'M0 0V47Q0 72 24 72T48 47V0',
  W: 'M0 0L10 72L28 26L44 72L56 0',
};

// Cache the vector outlines as well as the canvases. A volley changing a value
// should only repaint that sign, without rebuilding paths for each digit.
const outlines = new Map<string, Path2D>();
const hpLabels = Array.from({ length: 100 }, (_, hp) => String(hp));
// Keep the type and medallion layout in a common 384-unit design space.
const SIGN_WIDTH = 384;
const SIGNS = {
  gate: { width: 256, height: 128, designHeight: 240 },
  barrel: { width: 192, height: 192, designHeight: 256 },
  popup: { width: 192, height: 64, designHeight: 96 },
};

function lettering(ctx: Brush, text: string, y: number, size: number, ink: string, fill: string) {
  let width = 0;
  for (let i = 0; i < text.length; ++i) {
    const char = text[i];
    width += char === ' ' ? 25 : char === 'I' || char === '!' ? 43 : 77;
  }
  width -= 29;
  const scale = size / 110;
  ctx.save();
  ctx.translate(SIGN_WIDTH / 2, y - 38 * scale);
  ctx.scale(Math.min(scale, (SIGN_WIDTH - 8) / (width + 35)), scale);
  ctx.translate(-width / 2, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let layer = 0; layer < 3; ++layer) {
    ctx.save();
    if (layer === 0) ctx.translate(0, 4);
    ctx.lineWidth = layer === 0 ? 33 : layer === 1 ? 31 : 18;
    ctx.strokeStyle = layer === 0 ? '#10264e77' : layer === 1 ? ink : fill;
    for (let i = 0; i < text.length; ++i) {
      const char = text[i];
      if (char === ' ') { ctx.translate(25, 0); continue; }
      ctx.stroke(outlines.get(char)!);
      ctx.translate(char === 'I' || char === '!' ? 43 : 77, 0);
    }
    ctx.restore();
  }
  ctx.restore();
}

/** One reusable canvas per visible sign. Only upload when its content changes. */
export class Sign {
  readonly map: CanvasTexture;
  private readonly ctx: Brush;
  private previous = '';
  private ink = '';
  private hp = -1;
  private maxHp = -1;
  private fill = '';

  constructor(private readonly kind: keyof typeof SIGNS) {
    if (!outlines.size) {
      for (const char in GLYPHS) outlines.set(char, new Path2D(GLYPHS[char]));
    }
    const { width, height, designHeight } = SIGNS[kind];
    this.map = paint(width, height);
    // Gate values change rapidly. Keep mip filtering on the much smaller
    // barrel lettering and shared popup maps for legibility at distance.
    if (kind === 'gate') {
      this.map.generateMipmaps = false;
      this.map.minFilter = LinearFilter;
    }
    this.ctx = this.map.image.getContext('2d')!;
    this.ctx.scale(width / SIGN_WIDTH, height / designHeight);
  }

  text(label: string, ink: string, fill = '#fff') {
    if (this.previous === label && this.ink === ink && this.fill === fill) return;
    this.fill = fill;
    this.previous = label;
    this.ink = ink;
    const height = SIGNS[this.kind].designHeight;
    const gate = this.kind === 'gate';
    this.ctx.clearRect(0, 0, SIGN_WIDTH, height);
    // Leave room for the heavy stroke above a gate's high optical centre.
    lettering(this.ctx, label, height * (gate ? .4 : .5), height * (gate ? .76 : .95), ink, fill);
    this.map.needsUpdate = true;
  }

  badge(label: string, hp: number, maxHp: number) {
    const remaining = Math.ceil(hp);
    if (this.previous === label && remaining === this.hp && maxHp === this.maxHp) return;
    this.previous = label;
    this.hp = remaining;
    this.maxHp = maxHp;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, SIGN_WIDTH, SIGNS.barrel.designHeight);
    ctx.beginPath();
    ctx.arc(192, 83, 77, 0, 2 * Math.PI);
    ctx.fillStyle = '#582f0cf0';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fffad2';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(192, 83, 65, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.min(1, remaining / maxHp));
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ffcb17';
    ctx.lineCap = 'round';
    ctx.stroke();
    lettering(ctx, hpLabels[remaining] ?? String(remaining), 87, hp > 9 ? 66 : 78, '#562b0d', '#fff');
    lettering(ctx, label, 211, 64, '#5a2c0e', '#ffed91');
    this.map.needsUpdate = true;
  }
}

export function popupMap(label: string, reward = false) {
  const sign = new Sign('popup');
  sign.text(label, reward ? '#8b4111' : '#11519c', reward ? '#fff590' : '#fff');
  return sign.map;
}
