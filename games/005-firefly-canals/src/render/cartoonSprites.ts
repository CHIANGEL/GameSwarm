import type { BridgeKind } from '../core/types';
import { PALETTE as P } from './palette';
import { DIVIDE_PATH, drawVectorText } from './vectorText';

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const INK = P.ink;
const GOLD = P.fireflyGold;
const WHITE = '#FFFFFF';
const TAU = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const phase = (v: number) => v - Math.floor(v);

export interface OtterOptions {
  scale: number;
  /** Negative faces left. The captain faces right at zero. */
  facing: number;
  tilt?: number;
  paddlePhase?: number;
  mood: 'idle' | 'speeding' | 'dizzy' | 'win';
  time: number;
  lanternGlow: number;
  bounce?: number;
}

export interface BridgeOptions {
  kind: BridgeKind;
  label: string;
  scale: number;
  visited: boolean;
  beacon?: boolean;
  boosted?: boolean;
  /** Badge and bridge impact multiplier, resting at 1. */
  popScale: number;
  flashAlpha?: number;
  guidePulse?: number;
  lanternLit?: boolean;
  adjacent?: boolean;
  time: number;
  hovered?: boolean;
}

export interface CottageOptions {
  scale: number;
  lit: boolean;
  litProgress: number;
  smoke?: boolean;
  roofVariant: 'coral' | 'amber' | 'plum';
  time: number;
  seed: number;
}

export interface CharmOptions {
  charmId: 'golden_oar' | 'echo_bell' | 'firefly_jar' | 'rainbow_lantern' | 'twin_windmill' | 'clover_compass';
  badge: string;
  example?: string;
  style: 'plaque' | 'medallion';
  selected?: boolean;
  hovered?: boolean;
  time: number;
}

export interface ButtonOptions {
  kind: 'undo' | 'reset' | 'sound_on' | 'sound_off' | 'vibrate_on' | 'vibrate_off' | 'hint' | 'help';
  hovered?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  time?: number;
}

export interface HudOptions {
  score: number;
  target: number;
  mastery?: boolean;
  star2Score: number;
  star3Score: number;
  time?: number;
  lanternGlow?: number;
  unlockProgress?: number;
}

// Sprite space is local to the caller's transform, including its pixel ratio.
// All phases come from elapsed simulation seconds, even when frames are skipped.
function begin(c: Ctx, x: number, y: number, scale = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineCap = c.lineJoin = 'round';
}

function paint(c: Ctx, p: Path2D, fill: Paint | null, width = 0, stroke: string = INK): void {
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}

// Cache only fixed outlines. Moving geometry uses local transforms or a fresh path.
const outlines = new Map<string, Path2D>();
function shape(c: Ctx, d: string, fill: Paint | null, width = 0, stroke: string = INK): void {
  let path = outlines.get(d);
  if (!path) {
    path = new Path2D(d);
    outlines.set(d, path);
  }
  paint(c, path, fill, width, stroke);
}

function line(c: Ctx, d: string, stroke: string, width: number): void {
  shape(c, d, null, width, stroke);
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: Paint | null,
              width = 0, stroke: string = INK, tilt = 0): void {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, tilt, 0, TAU);
  paint(c, p, fill, width, stroke);
}

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number,
             fill: Paint | null, width = 0, stroke: string = INK): void {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  paint(c, p, fill, width, stroke);
}

// Small rounded display alphabet for the puzzle's numbers and charm formulas.
// Two passes give joined strokes a single ink silhouette, even without fonts.
const LETTERS: Record<string, string> = {
  '0': 'M7 0C-2 0 -2 20 7 20S16 0 7 0Z',
  '1': 'M1 5L7 0V20M1 20H13',
  '2': 'M0 5C2 -4 17 -1 13 7Q12 10 0 20H14',
  '3': 'M0 3C4 -2 14 -1 13 5Q13 9 6 10C18 9 16 20 7 20Q2 20 0 17',
  '4': 'M9 0L0 13H15M11 4V20',
  '5': 'M13 0H2L1 9C16 4 18 20 7 20Q3 20 0 17',
  '6': 'M12 1C7 -3 0 3 0 12C0 22 14 23 14 14C14 6 3 6 0 12',
  '7': 'M0 0H14L4 20',
  '8': 'M7 9C-2 9 -1 0 7 0S16 9 7 9C-3 9 -2 20 7 20S17 9 7 9',
  '9': 'M2 19C7 23 14 17 14 8C14 -2 0 -3 0 6C0 14 11 14 14 8',
  '+': 'M0 10H14M7 3V17',
  '-': 'M1 10H13',
  '×': 'M1 4L13 16M1 16L13 4',
  '÷': DIVIDE_PATH,
  '/': 'M2 21L12 -1',
  '→': 'M-1 10H15M9 4L15 10L9 16',
  'N': 'M0 20V0L14 20V0',
  's': 'M12 7Q4 4 2 8C0 13 14 11 12 17Q10 22 2 19',
  't': 'M5 2V16Q5 21 12 19M0 7H11',
  'h': 'M1 0V20M1 12Q3 6 8 6Q13 6 13 13V20',
  '★': 'M7 1L10 7L17 8L12 13L13 20L7 16L1 20L2 13L-3 8L4 7ZM7 8L7 14',
};

function words(c: Ctx, text: string, x: number, y: number, size: number, maxWidth: number,
               fill: string = WHITE, stroke: string = INK): void {
  const chars = Array.from(text.replace(/x/g, '×').replace(/−/g, '-'));
  if (!chars.length) return;
  if (chars.some(ch => ch !== ' ' && !LETTERS[ch])) {
    return drawVectorText(c, text, x, y, size, fill, maxWidth);
  }
  const advance = (ch: string) => ch === ' ' ? 9 : 23;
  const width = chars.reduce((w, ch) => w + advance(ch), -3);
  const sy = size / 31;
  begin(c, x, y);
  c.scale(Math.min(sy, maxWidth / width), sy);
  c.translate(-width / 2 + 3, -10);
  for (const border of [true, false]) {
    c.save();
    for (const ch of chars) {
      if (ch !== ' ') line(c, LETTERS[ch], border ? stroke : fill, border ? 10.6 : 5.65);
      c.translate(advance(ch), 0);
    }
    c.restore();
  }
  c.restore();
}

function glow(c: Ctx, x: number, y: number, r: number, power: number, color: string = GOLD): void {
  if (power <= 0 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.42, color + '77');
  g.addColorStop(1, color + '00');
  c.save();
  c.globalAlpha *= clamp(power);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}

function ray(c: Ctx, x: number, y: number, angle: number, length: number, power: number,
             color = '#FFEA86'): void {
  begin(c, x, y, length / 100);
  c.rotate(angle);
  c.globalAlpha *= clamp(power);
  const gradient = c.createLinearGradient(0, 0, 100, 0);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color + '00');
  shape(c, 'M0 -6L100 -36V36L0 6Z', gradient);
  c.restore();
}

function glint(c: Ctx, x: number, y: number, radius: number, color = '#FFF9BE'): void {
  begin(c, x, y, radius / 10);
  shape(c, 'M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12Z', color);
  c.restore();
}

function star(c: Ctx, x: number, y: number, r: number, tilt: number, lit = true): void {
  begin(c, x, y, r / 10);
  c.rotate(tilt);
  shape(c, 'M-2 -9Q0 -13 2 -9L4 -4L9 -3Q13 -3 10 0L6 4L7 9Q7 12 4 10L0 8L-5 10Q-8 12 -7 8L-6 4L-10 0Q-13 -3 -9 -3L-4 -4Z', lit ? GOLD : P.bankStone, 2);
  shape(c, 'M-6 -1L-2 -2L0 -7L1 0L-5 4Z', lit ? '#FFF6AD' : P.fogLight);
  c.restore();
}

/** A warm glass carriage lamp shared by the prow, bridge posts and score panel. */
function lantern(c: Ctx, x: number, y: number, scale: number, light: number, rainbow = false): void {
  begin(c, x, y, scale);
  const iron = rainbow ? '#8E66C6' : '#97604A';
  glow(c, 0, 1, 36 + 18 * light, light);
  oval(c, 0, -17, 5.5, 5.5, null, 4.5);
  oval(c, 0, -17, 5.5, 5.5, null, 1.8, '#CFADB0');
  shape(c, 'M-10 -9L-12 4Q-12 12 0 13Q12 12 12 4L10 -9Z', rainbow ? '#8AEEFC' : '#FFBA39', 2.7);
  shape(c, 'M-8 -7Q-13 9 -4 10L5 10Q10 9 8 -7Z', rainbow ? '#F9B3FC' : '#FFE684');
  shape(c, 'M-5 -8Q-9 4 -5 10M5 -8Q9 4 5 10', null, 1.2, '#9B5035');
  shape(c, 'M-10 -8L-6 -14Q0 -17 6 -14L10 -8Z', iron, 2.3);
  box(c, -13, -10, 26, 4, 2, iron, 2);
  line(c, 'M-9 -8.2H3M-4 -13L0 -14', '#FFDCA3', 1.6);
  shape(c, 'M-9 11Q0 9 9 11L12 15Q13 19 0 19Q-13 19 -12 15Z', iron, 2.5);
  line(c, 'M-8 14Q-2 15 6 14', '#EDBA8B', 1.6);
  glow(c, 0, 2, 17, light, rainbow ? '#ABFFF7' : '#FFF77D');
  shape(c, 'M-4 5Q-5 2 0 -5Q7 3 3 7Q-1 10 -4 5', '#FFFECD');
  oval(c, -8, -2.5, 1.3, 2.5, WHITE);
  c.restore();
}

export function drawFirefly(c: Ctx, x: number, y: number, scale: number, time: number, seed: number): void {
  const t = time * 5 + seed * 13;
  begin(c, x, y, scale);
  c.rotate(0.45 + 0.22 * Math.sin(t * 0.61));
  glow(c, 2, 1, 15 + 3 * Math.sin(t), 0.83);
  const wing = 4 + Math.sin(t * 6) * 1.5;
  oval(c, -4, -wing * 0.8, 2, wing, '#FFF9C9CB', 0.9, INK, -0.6);
  oval(c, 0.6, -wing, 2.35, wing, '#FFFEDDE0', 0.9, INK, 0.48);
  oval(c, 1.4, 0.6, 4.6, 3.4, GOLD, 1.35);
  oval(c, -3.1, 0.3, 2.7, 2.9, '#5A3031', 1.2);
  oval(c, -3.8, -0.5, 0.82, 0.82, WHITE);
  line(c, 'M-4 -2Q-4 -5 -7 -4M-5 0Q-8 -3 -9 -1', INK, 0.85);
  glow(c, 3, 0.5, 7, 0.85, '#FFF486');
  oval(c, 3, 0.3, 2.1 + 0.45 * Math.sin(t), 1.8, '#FFFFD6');
  c.restore();
}

// Otter and rowboat. The head turns independently of the hull and the hands
// move in the oar's coordinate system so they stay attached during a stroke.
function eyes(c: Ctx, mood: OtterOptions['mood'], t: number): void {
  const blink = mood === 'idle' ? Math.min(1, Math.abs(phase((t + 0.42) / 3.1) - 0.5) * 35) : 1;
  for (const side of [-1, 1]) {
    begin(c, side < 0 ? -6 : 18, side < 0 ? -3 : -5, side < 0 ? 1 : 0.92);
    const dizzy = mood === 'dizzy';
    if (mood === 'win' || blink < 0.16) {
      line(c, 'M-6 1Q0 -9 6 0', INK, 3.4);
    } else if (dizzy) {
      oval(c, 0, 0, 8.4, 8.8, P.cream, 2);
      c.rotate(t * 6 * side);
      line(c, 'M0 0C3 -1 3 3 0 3C-5 3 -5 -4 0 -4C7 -4 7 6 0 6C-5 6 -7 2 -6 -1', INK, 1.9);
    } else {
      c.scale(1, blink * (mood === 'speeding' ? 1.12 : 1));
      oval(c, 0, 0, 7.4, 9.4, WHITE, 1.9, INK, -0.12);
      oval(c, 2, 1.4, 4.9, 6.9, INK);
      oval(c, 2.2, 4, 3.4, 2.5, '#744432');
      oval(c, 0.5, -1.2, 1.95, 2.35, WHITE);
      oval(c, 4, 3, 0.9, 0.9, WHITE);
    }
    c.restore();
  }
}

function otterHead(c: Ctx, mood: OtterOptions['mood'], t: number): void {
  // Underside of the brim, ears and cheek tufts.
  oval(c, -2, -10, 43, 17, '#BB611B', 3.4, INK, -0.23);
  oval(c, 24, -13, 8, 8, P.otter, 3);
  shape(c, 'M-31 -7C-26 -31 16 -33 27 -14Q31 -8 30 -4L34 2L31 2C35 16 20 25 4 26C-12 27 -32 19 -32 7L-36 8L-32 -1L-35 -2Z', P.otter, 3.5);
  shape(c, 'M-22 -6C-13 -24 18 -23 26 -13L29 -5Q13 -14 -1 3L-25 7Z', '#AB7044');
  oval(c, -27, -6, 8.7, 8, P.otter, 2.6);
  oval(c, -27, -5, 4.4, 4, '#5D322B');
  shape(c, 'M-28 9Q-27 0 -17 0L-19 -3Q-10 -3 0 5Q6 1 14 2Q24 -6 30 0Q35 12 21 19C7 29 -17 25 -28 9Z', P.muzzle);
  shape(c, 'M-23 8Q-15 -2 1 6Q15 1 29 3C31 17 11 26 2 23Q-17 20 -23 8Z', '#FFE5BE');
  eyes(c, mood, t);
  oval(c, -16, 8, 5.3, 2.9, '#F49779', 0, INK, -0.1);
  oval(c, 25, 6, 3.6, 2.4, '#F49779');

  if (mood === 'dizzy') {
    shape(c, 'M-4 16Q-4 9 3 12Q8 14 13 10Q21 8 20 16Q19 20 15 18Q11 16 6 19Q-3 22 -4 16Z', '#582033', 2);
    shape(c, 'M0 17Q4 13 11 16Q3 20 0 17', '#FF8393');
  } else {
    shape(c, 'M-9 7Q3 14 9 8Q15 12 22 5Q18 21 8 21Q-2 23 -9 7Z', '#512034', 2.2);
    shape(c, 'M-2 16Q3 13 7 16Q13 13 16 16Q7 25 -2 16Z', '#FF8190');
    if (mood === 'speeding') shape(c, 'M-6 9Q2 13 9 9L19 8Q11 15 0 13Z', WHITE);
  }
  for (const side of [-1, 1]) {
    begin(c, side < 0 ? -9 : 22, 6, side < 0 ? 1 : 0.83);
    c.scale(-side, 1);
    line(c, 'M-3 -1Q-12 -5 -23 -3M-4 1Q-16 1 -24 5M-4 3Q-17 5 -21 10', '#48212A', 1.25);
    c.restore();
  }
  shape(c, 'M1 4C0 -1 14 -3 15 2C16 7 10 9 8 9Q3 8 1 4Z', '#422636', 1.9);
  oval(c, 6, 2, 3, 1.3, '#FFDBB0', 0, INK, -0.25);

  // Sou'wester with a stitched crown and a rolled, upturned lip.
  shape(c, 'M-34 -10C-35 -50 11 -59 27 -22L7 -17Z', GOLD, 3.4);
  shape(c, 'M-32 -11Q-31 -30 -18 -36Q-26 -26 -19 -13Z', P.fireflyAmber);
  line(c, 'M-19 -16Q-24 -37 -7 -42Q7 -42 17 -24', '#B96A20', 1.8);
  shape(c, 'M-43 -1Q-25 -28 11 -29Q30 -30 38 -15Q41 -9 34 -6C30 -20 17 -19 5 -17Q-25 -13 -37 3Q-43 6 -43 -1Z', GOLD, 3);
  shape(c, 'M-41 0Q-18 -20 6 -20C23 -24 33 -17 36 -10Q26 -27 -4 -15Q-29 -8 -38 2Z', P.fireflyAmber);
  line(c, 'M-30 -12Q-15 -24 7 -26M-8 -38Q-3 -40 2 -37', '#FFF5A4', 3);
}

function scarf(c: Ctx, t: number, speeding: boolean): void {
  for (const side of [1, -1]) {
    begin(c, -19, -1, side > 0 ? 0.91 : 1);
    c.rotate((speeding ? 0.13 : -0.25) + side * 0.13 + Math.sin(t + side) * 0.1);
    const wave = Math.sin(t + side) * 5;
    const cloth = new Path2D();
    cloth.moveTo(3, 2);
    cloth.bezierCurveTo(-16, 7, -20, wave - 10, -41, wave - 2);
    cloth.lineTo(-36, wave - 10);
    cloth.lineTo(-41, wave - 13);
    cloth.bezierCurveTo(-20, wave - 20, -15, -6, 3, -8);
    cloth.closePath();
    paint(c, cloth, side > 0 ? '#CA3045' : P.coralBridge, 2.6);
    c.restore();
  }
}

function paw(c: Ctx, x: number, y: number, angle: number): void {
  begin(c, x, y);
  c.rotate(angle);
  shape(c, 'M-7 4Q-9 -1 -7 -6Q-5 -9 -2 -7Q1 -11 4 -7Q9 -7 8 1Q7 8 0 8Q-6 8 -7 4Z', P.otter, 2.4);
  line(c, 'M-2 -6L-2 -3M4 -6V-3', '#4E2D2A', 1.4);
  c.restore();
}

function wake(c: Ctx, time: number, speeding: boolean): void {
  const t = time * (speeding ? 12 : 3.8);
  begin(c, 0, 54);
  c.scale(1 + Math.sin(t) * 0.035, 1);
  oval(c, 0, 2, 82, 8, '#85DFFF91');
  shape(c, 'M-78 0Q-47 9 -17 4Q24 3 58 5L73 2Q39 13 14 9Q-6 6 -20 9Q-50 13 -78 0', '#B9F5FF');
  line(c, 'M-54 8Q-38 12 -29 10M-20 12Q4 8 21 12M37 9L54 7', WHITE, 2);
  if (speeding) {
    for (const side of [-1, 1]) {
      begin(c, 59 * side, 3, side < 0 ? 1 : 1.15);
      c.scale(side, 1 + Math.sin(t + side) * 0.15);
      shape(c, 'M-34 0Q-18 2 -29 -8Q-9 -5 -12 -11Q-21 -17 -13 -18Q-6 -20 3 -8Q24 -30 22 -20Q11 -6 16 -8Q36 -17 29 -10Q19 1 10 2Q-4 6 -34 0Z', '#65CDF5', 1.6, '#3476C9');
      shape(c, 'M-16 -16Q-4 -18 3 -6Q14 -20 21 -21Q14 -17 8 -4Q-5 0 -16 -16M8 0Q21 -12 29 -11Q15 -6 8 0', WHITE);
      for (let j = 0; j < 4; j++) {
        const f = phase(time * 2.5 + j * 0.27);
        oval(c, 8 + f * 31, -7 - Math.sin(f * Math.PI) * (18 + 3 * j), 3.5 - f * 2, 1.7, '#C1F4FF', 0, INK, -0.8);
      }
      c.restore();
    }
  }
  c.restore();
}

function hull(c: Ctx): void {
  shape(c, 'M-76 21Q-4 30 68 3L78 12Q75 49 51 57Q-1 65 -55 54Q-70 48 -76 21Z', P.woodMid, 3.6);
  shape(c, 'M-71 26Q-9 44 68 13L64 31Q-10 56 -65 42Z', P.woodLight);
  shape(c, 'M-62 47Q-24 59 64 36L54 54Q-9 64 -54 52Z', P.woodDark);
  line(c, 'M-69 38Q-15 55 66 24M-60 49Q-7 63 61 39', '#60342D', 2);
  line(c, 'M-50 37Q-22 42 -8 39M3 45Q16 44 37 37M23 33L48 26', '#F4AF69', 1.8);
  shape(c, 'M-77 20Q-22 37 68 2L77 10Q-14 47 -77 27Z', P.woodLight, 3);
  line(c, 'M-71 24Q-11 37 63 7', '#FFD490', 2.5);
  shape(c, 'M60 5Q62 1 71 2L77 9Q74 48 51 58L40 59Q62 37 60 5Z', P.woodLight, 3);
  shape(c, 'M68 11L74 10Q71 43 49 56Q68 33 68 11', P.woodDark);
  line(c, 'M63 10Q63 28 56 39', '#FFD298', 2);
}

export function drawDockAnchor(c: Ctx, x: number, y: number, scale: number): void {
  begin(c, x, y, scale);
  // A single outlined shank and flukes keep the silhouette clear at phone size.
  shape(c, 'M-2.4 -9H2.4V8Q8 6 9 3L6 2L14 -2L15 7L13 6Q10 12 0 15Q-10 12 -13 6L-15 7L-14 -2L-6 2L-9 3Q-8 6 -2.4 8Z',
    '#A3FFF3', 2.4);
  line(c, 'M-7 -4H7', INK, 5.5);
  line(c, 'M-7 -4H7', GOLD, 2.8);
  oval(c, 0, -11, 5, 5, GOLD, 2.2);
  oval(c, 0, -11, 2, 2, INK);
  c.restore();
}

export function drawOtterCaptain(c: Ctx, x: number, y: number, opts: OtterOptions): void {
  const { mood, time: t } = opts;
  const speeding = mood === 'speeding';
  const dizzy = mood === 'dizzy';
  const win = mood === 'win';
  const stroke = Math.sin(opts.paddlePhase ?? t * (speeding ? 11 : 2.8));
  const light = clamp(opts.lanternGlow) * (0.94 + 0.06 * Math.sin(t * 6));
  begin(c, x, y, opts.scale * 0.64);
  if (opts.facing < 0) c.scale(-1, 1);
  if (opts.tilt !== undefined) c.rotate(opts.tilt);
  oval(c, 0, 53, 79, 10, '#0A19447A');
  c.translate(dizzy ? 3.2 * Math.sin(t * 17) : 0, Math.sin(t * 3) * 1.7 - (opts.bounce ?? 0));
  if (opts.tilt === undefined) c.rotate(dizzy ? Math.sin(t * 12) * 0.052 : speeding ? -0.055 : stroke * 0.015);
  // Light the water from the brass lamp in boat coordinates. Both the pool
  // and its rippled reflection turn with the prow on a bend.
  if (!dizzy) {
    glow(c, 68, -13, 171 + 12 * light, 0.49 + 0.28 * light, '#FFE875');
    for (let i = 0; i < 3; i++) {
      const wave = Math.sin(t * 5 + i * 1.7);
      oval(c, 66 + 7 * wave, 50 + i * 9, 18 - 4 * i + 4 * wave, 2, '#FFF491B5');
    }
  }
  // Keep orbiting stars and fireflies behind the cheering paws and face.
  if (win) {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.5 + i * TAU / 6;
      const fx = Math.cos(a) * 74;
      const fy = -36 + Math.sin(a) * 51;
      if (i % 2) drawFirefly(c, fx, fy, 0.96, t, i);
      else star(c, fx, fy, 6 + Math.cos(t * 7 + i), a);
      glint(c, fx * 1.17, fy - 5, 3.9 + Math.sin(t * 7 + i));
    }
  }
  if (speeding) ray(c, 69, -14, -0.04, 82, 0.52 + 0.4 * light);
  shape(c, 'M-77 22Q-69 5 68 3L76 11Q21 40 -77 26Z', P.woodDark, 3.5);
  line(c, 'M-72 21Q-39 11 45 7', '#ECA768', 3.2);
  begin(c, -30, 24);
  c.rotate(speeding ? 0.23 + 0.17 * stroke : 0);
  shape(c, 'M6 5C-31 9 -22 -22 -43 -24C-23 -33 -17 -6 5 -11Z', P.otter, 2.6);
  line(c, 'M-40 -24Q-30 -25 -21 -14', '#B67D4F', 2);
  c.restore();

  scarf(c, t * (speeding ? 14 : 4.3), speeding);
  shape(c, 'M-39 29Q-36 2 -20 -7L11 -11Q25 8 21 32L-37 35Z', P.otter, 3);
  shape(c, 'M-13 33Q-18 3 10 -5Q23 2 18 29Z', P.muzzle, 1.7, '#532D2A');
  if (win || dizzy) {
    for (const side of [-1, 1]) {
      const py = (win ? -16 : 3) + 5 * Math.sin(t * 8 + side);
      const px = -6 + side * (win ? 43 : 46);
      const arm = new Path2D();
      arm.moveTo(-6 + side * 19, 15);
      arm.quadraticCurveTo(px, 8, px, py);
      paint(c, arm, null, 17);
      paint(c, arm, null, 11.5, P.otter);
      paw(c, px, py, side * 0.45);
    }
  } else {
    line(c, 'M-26 6Q-28 21 -10 23M14 6Q21 15 22 7', INK, 18);
    line(c, 'M-26 6Q-28 21 -10 23M14 6Q21 15 22 7', P.otter, 12.5);
  }
  shape(c, 'M-25 -6Q-15 -14 18 -11L21 -1Q10 15 -13 7Q-27 4 -25 -6Z', '#C42D41', 3);
  shape(c, 'M-23 -5Q8 2 19 -8Q20 1 5 5Q-15 5 -23 -5', P.coralBridge);
  line(c, 'M-11 0Q-4 3 7 1', '#FF9B89', 1.8);

  begin(c, speeding ? 6 + 2 * stroke : -3, -24 - (win ? 3 : 0) + stroke * 1.15);
  // The hull follows the tangent while the captain keeps his head upright.
  c.rotate(opts.tilt !== undefined ? -opts.tilt : dizzy ? -0.15 + 0.13 * stroke : speeding ? 0.18 : win ? -0.11 : 0);
  otterHead(c, mood, t);
  c.restore();
  hull(c);

  begin(c, -9, win ? 31 : dizzy ? 39 : 22 + (speeding ? 3 : 0.9) * stroke);
  c.rotate(win ? -0.16 : dizzy ? 0.34 * Math.sin(t * 9) : -0.48 + stroke * (speeding ? 0.26 : 0.065));
  shape(c, 'M-82 -7L-62 -7L-48 -3H42Q48 0 42 3H-48L-62 7H-82Q-87 0 -82 -7Z', '#D9914F', 2.6);
  line(c, 'M-81 -4L-65 -4L-49 0H42', '#FFD395', 1.9);
  line(c, 'M-79 3L-65 1', P.woodDark, 1.6);
  if (!win && !dizzy) {
    paw(c, -2, 0, 0.34);
    paw(c, 32, 0, 0.26);
  }
  c.restore();
  lantern(c, 68, -13, 1.22, dizzy ? light : 0.64 + light * 0.36);
  wake(c, t, speeding);

  if (dizzy) {
    for (let i = 0; i < 4; i++) {
      const f = phase(t * 1.55 + i * 0.29);
      const side = i % 2 ? 1 : -1;
      begin(c, side * (35 + f * 20), -43 - Math.sin(f * Math.PI) * 17 + (i < 2 ? 11 : 0), 1 - f * 0.36);
      c.rotate(side * -1.09);
      shape(c, 'M0 -7Q9 4 0 6Q-9 4 0 -7Z', '#5BD6FF', 1.65);
      oval(c, -1, 1, 1, 1.9, WHITE);
      c.restore();
    }
  }
  c.restore();
}

export const BRIDGES = {
  add_coral:      { base: P.coralBridge, top: P.coralLight, floor: '#FFAD80', dark: '#AE354C' },
  add_honey:      { base: P.honeyBridge, top: P.honeyLight, floor: '#FFDD8B', dark: '#B86221' },
  mul_windmill:   { base: P.berryBridge, top: P.berryLight, floor: '#E1B8FF', dark: '#6E388E' },
  mul_lighthouse: { base: P.lighthouseBridge, top: P.lighthouseLight, floor: '#FFB1C8', dark: '#A02D62' },
  sub_fog:        { base: P.fogBridge, top: P.fogLight, floor: '#CED9E6', dark: '#3F5068' },
  div_whirlpool:  { base: '#06B6D4', top: '#67E8F9', floor: '#A5F3FC', dark: '#0E7490' },
};

function whirlpool(c: Ctx, x: number, y: number, cos: number, time: number): void {
  const b = BRIDGES.div_whirlpool;
  begin(c, x, y);
  // Rotate in the water plane before foreshortening. A steep crossing
  // leaves more of the near bank covering the swirl, so open it up a bit.
  c.scale(0.83 + 0.17 * cos, 0.62 - 0.16 * cos);
  oval(c, 0, 0, 34, 34, '#0EA5E9', 3, b.dark);
  oval(c, 0, 0, 21, 21, b.dark);
  c.rotate(time * 1.8);
  for (let i = 0; i < 2; i++) {
    shape(c, 'M-36 0C-32 -39 29 -39 18 -4Q17 2 10 5C23 -20 -20 -26 -36 0Z', b.top);
    line(c, 'M-28 -13Q-10 -32 10 -20', WHITE, 4.2);
    oval(c, 18, -27, 3.4, 3.4, WHITE);
    c.rotate(Math.PI);
  }
  c.restore();
}

function waterwheel(c: Ctx, x: number, y: number, time: number): void {
  const b = BRIDGES.div_whirlpool;
  begin(c, x, y);
  // The six short scoops, full rim and brass axle give this wheel a
  // different silhouette from the four long sails of the multiplier.
  oval(c, 0, 0, 21, 21, b.dark, 4);
  c.save();
  c.rotate(time * 1.1);
  for (let i = 0; i < 6; i++) {
    line(c, 'M0 -4V-18', INK, 7.5);
    line(c, 'M0 -4V-18', b.top, 3.6);
    shape(c, 'M-10 -21L-7 -27L8 -25L6 -16L-9 -17Z', '#0EA5E9', 2.8);
    line(c, 'M-6 -24L5 -22', b.floor, 3.4);
    c.rotate(TAU / 6);
  }
  c.restore();
  oval(c, 0, 0, 7.6, 7.6, GOLD, 3.4);
  oval(c, -2, -2, 2.5, 2.5, P.cream);
  const splash = 'M-21 23Q-16 27 -11 23Q-6 29 0 25Q5 29 14 24';
  line(c, splash, b.dark, 7);
  line(c, splash, WHITE, 3.5);
  for (let i = 0; i < 2; i++) {
    const f = phase(time * 1.3 + i / 2);
    oval(c, -16 - 15 * f, 23 - 11 * Math.sin(f * Math.PI), 3.3 - f, 3.3 - f, b.top, 1.6, WHITE);
  }
  c.restore();
}

function windmill(c: Ctx, x: number, y: number, scale: number, angle: number, gold = false): void {
  begin(c, x, y, scale);
  shape(c, 'M-9 -33L-16 -2Q-2 5 16 -2L9 -33Z', P.cream, 3);
  shape(c, 'M6 -30L9 -2L14 -3L8 -32Z', '#D1A0BD');
  shape(c, 'M-6 0V-10A6 6 0 0 1 6 -10V0Z', '#845694', 2);
  line(c, 'M-3 -9V-3', '#E1BFFF', 1.6);
  shape(c, 'M-14 -29Q-10 -43 0 -45Q11 -43 14 -29Q0 -25 -14 -29Z', '#9C51CA', 3);
  line(c, 'M-9 -33Q-7 -38 -3 -39', '#F7BDFF', 2.5);
  c.translate(0, -32);
  c.rotate(angle);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    shape(c, 'M-2 -2L-5 -28L5 -28L3 -8L1 -2Z', gold ? GOLD : '#DEC2FF', 2.3);
    line(c, 'M-2 -25L-1 -11', WHITE, 1.65);
    line(c, 'M-4 -18H3M-4 -23H4M-3 -13H3', '#69407F', 1.2);
  }
  oval(c, 0, 0, 5.6, 5.6, GOLD, 2.5);
  oval(c, -1.5, -1.5, 2, 2, P.cream);
  c.restore();
}

function lighthouse(c: Ctx, x: number, y: number, time: number): void {
  begin(c, x, y);
  shape(c, 'M-8 -37L-15 -1Q-2 5 15 -1L8 -37Z', P.cream, 3);
  shape(c, 'M-10 -28Q0 -24 10 -28L12 -19Q0 -15 -12 -19ZM-13 -11Q0 -8 13 -11L14 -3Q0 0 -14 -3Z', '#FF4653');
  shape(c, 'M4 -33L8 0L13 -2L7 -34Z', '#7A265747');
  box(c, -4, -12, 8, 14, 4, P.woodDark, 2);
  box(c, -10, -50, 20, 17, 3, '#FFF49B', 2.7);
  line(c, 'M-4 -48V-35M5 -48V-35', '#944550', 1.7);
  box(c, -14, -36, 28, 5, 2, '#E83955', 2.2);
  shape(c, 'M-13 -48L-9 -55L0 -59L9 -55L13 -48Q3 -44 -13 -48Z', P.coralBridge, 2.5);
  oval(c, 0, -59, 3.3, 3.3, GOLD, 1.8);
  const turn = time * 2.3;
  const beam = Math.atan2(Math.sin(turn) * 0.37, Math.cos(turn));
  ray(c, 0, -41, beam, 31 + Math.abs(Math.cos(turn)) * 44, 0.87);
  glow(c, 0, -41, 26, 0.94);
  glint(c, 0, -41, 6.5);
  c.restore();
}

function puff(c: Ctx, x: number, y: number, scale: number, opacity: number): void {
  begin(c, x, y, scale);
  c.globalAlpha *= clamp(opacity);
  shape(c, 'M-20 3C-34 0 -27 -12 -16 -9C-16 -21 3 -22 6 -12C17 -17 22 -8 21 -6C31 -6 32 4 21 4Q4 8 -20 3', '#D9EBFC');
  shape(c, 'M-22 0Q-25 -10 -15 -7Q-9 -21 4 -12Q-6 -10 -5 -4Q-15 -6 -22 0', WHITE);
  c.restore();
}

function bridgePost(c: Ctx, x: number, y: number, kind: BridgeOptions['kind'], light: number): void {
  const b = BRIDGES[kind];
  begin(c, x, y);
  shape(c, 'M-7 2L-7 -23L7 -23L7 2L0 6Z', b.base, 2.7);
  shape(c, 'M0 -19L6 -22V1L0 4Z', b.dark);
  line(c, 'M-5 -16V0', b.floor, 2);
  shape(c, 'M-9 -22L0 -27L9 -22V-18L0 -15L-9 -18Z', b.top, 2.1);
  shape(c, 'M-7 -22L0 -25L7 -22L0 -20Z', b.floor);
  if (kind === 'add_coral') lantern(c, 0, -31, 0.53, light);
  else if (kind === 'add_honey') {
    shape(c, 'M-8 -23C-10 -36 10 -36 8 -23Q0 -19 -8 -23Z', GOLD, 2);
    line(c, 'M-4 -28L-1 -25M0 -30L3 -27', '#AC612B', 1.5);
  } else {
    oval(c, 0, -27, 6.5, 6.5, b.top, 2.2);
    oval(c, -2, -29, 2.4, 1.75, b.floor);
  }
  c.restore();
}

// Project the deck in the canal plane, lifting the arch along screen Y. This
// keeps the posts and miniature buildings vertical even on a steep crossing.
type DeckPass = 'full' | 'timber' | 'animated';
function bridgeDeck(c: Ctx, angle: number, opts: BridgeOptions, pass: DeckPass): void {
  const { kind, time: t, visited } = opts;
  const b = BRIDGES[kind];
  const heading = Math.cos(angle) < 0 ? angle + Math.PI : angle;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const side = sin < 0 ? -1 : 1;
  const project = (u: number, v: number, z: number): [number, number] =>
    [u * cos - v * sin, u * sin + v * cos - z];
  const height = (u: number) => 10 - 20 * (u / 64) ** 2;
  const arch = (p: Path2D, v: number, z: number, reverse = false) => {
    const end = reverse ? -64 : 64;
    if (reverse) p.lineTo(...project(-end, v, z - 10));
    else p.moveTo(...project(-end, v, z - 10));
    p.quadraticCurveTo(...project(0, v, z + 30), ...project(end, v, z - 10));
  };

  // Fog sits in front of both rails. Towers sit behind the near rail,
  // so leave that rail in the animated pass to preserve the depth order.
  const tower = kind === 'mul_windmill' || kind === 'mul_lighthouse';
  function drawDetails() {
    const [tx, ty] = project(side * 54, -7, height(54));
    if (kind === 'mul_windmill') windmill(c, tx, ty, 0.96, t * (visited ? 3.2 : 0.94) + 0.55);
    if (kind === 'mul_lighthouse') lighthouse(c, tx, ty, t);
    if (tower) rail(26);
    if (kind === 'div_whirlpool') waterwheel(c, ...project(side * 29 - 19 * sin, 34, 7), t);
    if (visited) {
      glint(c, ...project(-40, 26, height(-40) + 13), 5 + Math.sin(t * 5));
      glint(c, ...project(50, -26, height(50) + 14), 6 - Math.sin(t * 5));
    }
    if (kind === 'sub_fog') {
      for (let i = 0; i < 4; i++) {
        const s = phase(t * 0.09 + i * 0.25);
        const [px, py] = project(176 * (s - 0.5), i % 2 ? 18 : -14, 5);
        puff(c, px, py + 5 * Math.sin(t * 1.6 + i), 1.15, Math.sin(s * Math.PI) * 0.75);
      }
    }
  }
  if (pass === 'animated') return drawDetails();

  if (opts.lanternLit) glow(c, 0, -11, 107, 0.95, '#FFCA32');
  begin(c, 0, 20);
  c.rotate(heading);
  for (let j = 0; j < 3; j++) {
    box(c, -72 - j * 3, -33 - j * 3, 144 + j * 6, 66 + j * 6, 15, '#07103D2B');
  }
  c.restore();

  function rail(v: number): void {
    const light = 0.81 + 0.12 * Math.sin(t * 4);
    if (kind === 'add_honey') {
      const rim = new Path2D();
      arch(rim, v, 14);
      arch(rim, v, 0, true);
      rim.closePath();
      paint(c, rim, b.base, 2.8);
    }
    for (let u = -48; u <= 48; u += 16) {
      const upright = new Path2D();
      upright.moveTo(...project(u, v, height(u)));
      upright.lineTo(...project(u, v, height(u) + 14));
      if (kind !== 'add_honey') paint(c, upright, null, 7.6);
      paint(c, upright, null, kind === 'add_honey' ? 1.8 : 4, kind === 'add_honey' ? b.dark : b.top);
    }
    const lip = new Path2D();
    arch(lip, v, 14);
    if (opts.lanternLit) {
      paint(c, lip, null, 21, '#FFB21E80');
      paint(c, lip, null, 13, '#FFEB69');
    }
    if (opts.beacon) paint(c, lip, null, 16 + 3 * Math.sin(t * 5), GOLD);
    if (opts.guidePulse !== undefined) paint(c, lip, null, 13 + 6 * opts.guidePulse, '#FFE85C');
    paint(c, lip, null, 9);
    paint(c, lip, null, 4.8, opts.lanternLit || visited ? GOLD : b.top);
    c.save();
    c.translate(0, -1.25);
    paint(c, lip, null, 1.6, opts.lanternLit || visited ? '#FFFFAF' : b.floor);
    c.restore();
    for (const u of [-64 * side, 64 * side]) bridgePost(c, ...project(u, v, -23), kind, light);
  }

  // On steep bridges tuck the axle toward the arch centre so a lower
  // bridge's sign stays clear. Let the eddy show beyond the near rail.
  if (kind === 'div_whirlpool') whirlpool(c, ...project(-12 * sin, 56 - 11 * cos, -8), cos, t);
  rail(-26);
  const endWall = new Path2D();
  endWall.moveTo(...project(side * 64, -26, -10));
  endWall.lineTo(...project(side * 64, -26, -23));
  endWall.lineTo(...project(side * 64, 26, -23));
  endWall.lineTo(...project(side * 64, 26, -10));
  paint(c, endWall, b.dark, 2.5);

  const deck = new Path2D();
  arch(deck, -26, 0);
  arch(deck, 26, 0, true);
  deck.closePath();
  paint(c, deck, b.floor, 3.2);
  for (let u = -48; u <= 48; u += 16) {
    const plank = new Path2D();
    plank.moveTo(...project(u, -26, height(u)));
    plank.lineTo(...project(u, 26, height(u)));
    paint(c, plank, null, 1.6, b.dark);
    c.save();
    c.translate(1.8 * cos, 1.8 * sin);
    paint(c, plank, null, 1.5, '#FFFFFF92');
    c.restore();
  }
  const paving = new Path2D();
  for (let u = -56; u <= 56; u += 16) {
    const v = (u + 56) % 32 === 0 ? 9 : -9;
    paving.moveTo(...project(u - 4, v, height(u - 4)));
    paving.lineTo(...project(u + 3, v, height(u + 3)));
  }
  paint(c, paving, null, 2.7, b.top);
  const wall = new Path2D();
  arch(wall, 26, 0);
  wall.lineTo(...project(64, 26, -24));
  wall.lineTo(...project(48, 26, -24));
  wall.quadraticCurveTo(...project(0, 26, 17), ...project(-48, 26, -24));
  wall.lineTo(...project(-64, 26, -24));
  wall.closePath();
  paint(c, wall, b.base, 2.8);
  const blocks = new Path2D();
  for (let u = -48; u <= 48; u += 16) {
    blocks.moveTo(...project(u, 26, height(u) - 1));
    blocks.lineTo(...project(u * 0.92, 26, -4 - 20 * (u / 52) ** 2));
  }
  paint(c, blocks, null, 1.7, b.dark);
  const edge = new Path2D();
  arch(edge, 26, 0);
  paint(c, edge, null, 3, visited ? GOLD : b.top);
  // Reuse the projected timber outlines, keeping the sign and moving
  // machinery readable even on the first frame of the impact.
  if (opts.flashAlpha) {
    c.save();
    c.globalAlpha *= opts.flashAlpha;
    paint(c, wall, '#FFE399', 4, '#FFFADE');
    paint(c, deck, '#FFFFF6', 6, '#FFF194');
    c.restore();
  }

  if (!tower) rail(26);
  if (pass === 'full') drawDetails();
}

function bridgeBadge(c: Ctx, opts: BridgeOptions): void {
  const { label, visited, hovered, time: t } = opts;
  const b = BRIDGES[opts.kind];
  begin(c, 0, -54, (visited ? 0.82 : 1) * (hovered ? 1.1 : 1) * opts.popScale);
  if (opts.lanternLit) glow(c, 0, 0, 103, 1, '#FFE875');
  else if (hovered || opts.adjacent) glow(c, 0, 0, 80, hovered ? 0.95 : 0.67, '#FFE875');
  const divide = opts.kind === 'div_whirlpool';
  const bubble = divide
    ? 'M-19 -27Q0 -37 19 -27Q42 -31 40 -10Q48 0 40 10Q40 30 20 26H9L0 37L-10 26H-20Q-40 30 -40 10Q-48 0 -40 -10Q-42 -31 -19 -27Z'
    : 'M-22 -29H22Q40 -29 40 -11V9Q40 26 23 26H9L0 37L-10 26H-23Q-40 26 -40 9V-11Q-40 -29 -22 -29Z';
  c.save();
  c.translate(0, 4);
  shape(c, bubble, '#09133666');
  c.restore();
  if (opts.beacon) {
    const pulse = (1 + Math.sin(t * 5)) / 2;
    glow(c, 0, 0, 74, 0.55 + 0.4 * pulse);
    line(c, bubble, GOLD, 10 + 6 * pulse);
    line(c, bubble, '#FFFFBC', 7 + 3 * pulse);
  }
  if (opts.boosted) {
    line(c, bubble, INK, 12);
    line(c, bubble, GOLD, 9);
  }
  if (opts.lanternLit) {
    // Brass caps and a luminous glass face echo the lamp on the bow.
    line(c, bubble, '#FFB628', 13);
    line(c, bubble, '#FFF790', 8);
    box(c, -22, -36, 44, 9, 4, '#AF5425', 3);
    line(c, 'M-17 -33H17', '#FFDA5C', 3);
  } else if (opts.adjacent) line(c, bubble, '#FFDF76', 8);
  shape(c, bubble, opts.lanternLit ? '#E67D18' : visited ? '#CA8843' : b.dark, 4);
  shape(c, 'M-22 -26H22Q37 -26 37 -11V5Q37 20 22 20H7L0 29L-8 20H-22Q-37 20 -37 5V-11Q-37 -26 -22 -26Z',
    opts.lanternLit ? '#FFBB21' : visited ? '#E7AD68' : b.base);
  shape(c, 'M-36 -7Q-38 -26 -19 -26H21Q35 -26 36 -10Q2 -18 -36 -7', opts.lanternLit ? '#FFF594' : visited ? GOLD : b.top);
  if (divide) line(c, 'M-32 -13Q-31 -21 -22 -22M25 -21L29 -19', WHITE, 3.6);
  else line(c, 'M-32 -12Q-30 -22 -20 -22H9M19 -22H23', '#FFFFFFA8', 3.4);
  words(c, label, 0, 0, 40, 63, opts.lanternLit ? '#FFFDE2' : opts.boosted ? '#FFF4A4' : visited ? P.cream : WHITE);
  if (opts.boosted || opts.lanternLit) glint(c, 31, -26, 7 + 2 * Math.sin(t * 9));
  if (visited) {
    oval(c, 34, 18, 11, 11, GOLD, 3);
    line(c, 'M29 18L33 22L40 14', INK, 3.2);
    glint(c, 31, 9, 4.5 + Math.sin(t * 6));
  }
  c.restore();
}

export function drawBridgeDeck(c: Ctx, x: number, y: number, angle: number,
                               opts: BridgeOptions, pass: DeckPass = 'full'): void {
  begin(c, x, y, opts.scale * 0.72);
  // Rulebook illustrations use popScale only for their enlarged labels.
  if (opts.visited) c.scale(1 - (opts.popScale - 1) * 0.35, opts.popScale);
  bridgeDeck(c, angle, opts, pass);
  c.restore();
}

export function drawBridgeBadge(c: Ctx, x: number, y: number, opts: BridgeOptions): void {
  begin(c, x, y, opts.scale * 0.72);
  bridgeBadge(c, opts);
  c.restore();
}

export function drawCartoonBridge(c: Ctx, x: number, y: number, angle: number, opts: BridgeOptions): void {
  drawBridgeDeck(c, x, y, angle, opts);
  drawBridgeBadge(c, x, y, opts);
}

// Village scenery
const ROOFS = {
  coral: { sun: '#F96A54', shade: '#B63249', dark: '#764159' },
  amber: { sun: '#FBA542', shade: '#BC5924', dark: '#805546' },
  plum:  { sun: '#B879EB', shade: '#753C92', dark: '#554875' },
};

function windowPanes(c: Ctx, x: number, y: number, scale: number, light: number): void {
  begin(c, x, y, scale);
  box(c, -7.5, -10, 15, 20, 2, light ? GOLD : P.windowDark, 2.7);
  if (light) {
    shape(c, 'M-6 -8H6L-6 7Z', '#FFF4A2');
    glow(c, 0, 0, 23, 0.81 * light);
  } else {
    shape(c, 'M-6 -8H4L-6 4Z', '#46577B');
  }
  line(c, 'M0 -9V9M-7 -1H7', light ? '#A45624' : INK, 1.75);
  box(c, -9, 9, 18, 3, 1.4, light ? P.woodLight : '#696075', 1.5);
  c.restore();
}

export function drawChimneySmoke(c: Ctx, x: number, y: number, opts: Omit<CottageOptions, 'lit'>): void {
  begin(c, x, y, opts.scale * 0.72);
  for (let i = 0; i < 4; i++) {
    const f = phase(opts.time * 0.34 + i / 4 + opts.seed);
    puff(c, 23 + f * 19 + 2 * Math.sin(f * 12 + opts.seed), -42 - f * 35,
      0.15 + f * 0.31, (1 - f) * 0.85 * opts.litProgress);
  }
  c.restore();
}

export function drawVillageCottage(c: Ctx, x: number, y: number, opts: CottageOptions): void {
  const { lit, roofVariant } = opts;
  if (lit && opts.smoke !== false) drawChimneySmoke(c, x, y, opts);
  const roof = ROOFS[roofVariant];
  const light = lit ? 0.35 + 0.65 * clamp(opts.litProgress) : 0;
  const timber = lit ? P.woodMid : '#594351';
  const trim = lit ? '#F7B875' : '#857789';
  begin(c, x, y, opts.scale * 0.72);
  oval(c, 3, 32, 53, 13, '#13244743');
  oval(c, 3, 33, 42, 10, '#13244746');
  if (lit) {
    glow(c, 5, 15, 85, light * 0.76);
    c.save();
    c.scale(1, 0.38);
    glow(c, 20, 92, 72, light * 0.7);
    c.restore();
  }

  // Each facade has its own shear, keeping the sills parallel to the eaves.
  begin(c, -44, -8);
  c.transform(1, 0.32, 0, 1, 0, 0);
  shape(c, 'M0 0L21 -36L44 0V39H0Z', lit ? '#FFE4A6' : '#A79FB0', 3.3);
  shape(c, 'M1 1L21 -34L43 1V7H1Z', lit ? '#DB9759' : '#76617B');
  line(c, 'M4 1V36M40 0V37M1 1H42', timber, 4);
  box(c, -1, 34, 46, 6, 1, lit ? '#B77C57' : '#686579', 2);
  shape(c, 'M11 37V18A11 11 0 0 1 33 18V37Z', timber, 2.5);
  shape(c, 'M14 35V18A8 8 0 0 1 29 18L22 16L21 35Z', lit ? P.woodLight : '#715460');
  line(c, 'M18 11V34M25 11V34', '#492D38', 1.25);
  oval(c, 28, 24, 1.8, 1.8, GOLD, 1.1);
  box(c, 8, 35, 27, 6, 1.5, P.bankStone, 1.9);
  line(c, 'M11 37H31', '#C6C9DA', 1.4);
  windowPanes(c, 21, -12, 0.72, light);
  c.restore();

  begin(c, 0, 6);
  c.transform(1, -0.36, 0, 1, 0, 0);
  box(c, 0, 0, 44, 39, 0, lit ? '#F2B46E' : '#797D95', 3.2);
  shape(c, 'M1 1H42V10L1 7Z', lit ? '#CA7753' : '#625370');
  line(c, 'M3 1V35M41 1V35', timber, 3.4);
  box(c, 0, 34, 45, 6, 1, lit ? '#BA7D57' : '#5D5B74', 2);
  line(c, 'M12 35V39M24 35V39M36 35V39', INK, 1.1);
  windowPanes(c, 12.5, 20, 0.88, light);
  windowPanes(c, 31.5, 20, 0.88, light);
  c.restore();

  shape(c, 'M-24 -39L24 -53L51 -10L0 9Z', lit ? roof.sun : roof.dark, 3.3);
  shape(c, 'M-19 -37L23 -50L25 -46L-16 -33ZM-4 0L45 -17L49 -11L1 5Z', lit ? roof.shade : '#141B3847');
  line(c, 'M-18 -31L29 -46M-12 -20L35 -36M-5 -9L42 -25M2 1L48 -16M-11 -33L-5 -23M5 -38L11 -28M-7 -21L-1 -11M11 -11L17 -5M27 -17L33 -10M26 -32L32 -22',
    lit ? roof.shade : '#141B3866', 1.5);
  line(c, 'M-21 -39L23 -52L49 -11', lit ? '#FFDB90' : '#A296B4', 2.1);
  shape(c, 'M-51 -7L-25 -43Q-22 -46 -19 -42L5 5L-1 10L-22 -31L-45 -2Z', timber, 3);
  line(c, 'M-47 -7L-22 -40L1 5', trim, 2.9);
  shape(c, 'M14 -53L29 -54V-34L23 -31L14 -34Z', lit ? '#C28D74' : '#706780', 2.5);
  shape(c, 'M23 -46L28 -49V-35L23 -32Z', '#492E4780');
  line(c, 'M15 -40L23 -38L28 -40', '#493144', 1.35);
  shape(c, 'M12 -52L21 -56L31 -53V-47L23 -44L12 -47Z', lit ? '#EFC09C' : '#95879A', 2.5);
  shape(c, 'M15 -51L21 -54L28 -52L22 -49Z', INK);
  if (lit) {
    glow(c, 16, 23, 20, light * 0.53);
    glow(c, 27, 17, 18, light * 0.5);
  }
  c.restore();
}

export function drawCartoonTree(c: Ctx, x: number, y: number, scale: number, time: number, seed: number): void {
  const phaseOffset = seed * 8.17;
  begin(c, x, y, scale * 0.7);
  oval(c, 1, 38, 25, 7.4, '#13244748');
  shape(c, 'M-7 40Q-3 24 -6 7H5Q3 27 8 40Q0 45 -7 40Z', P.woodMid, 3);
  line(c, 'M-2 36V22', P.woodLight, 2);
  c.translate(0, 22);
  c.rotate(0.055 * Math.sin(time * 1.65 + phaseOffset));
  c.scale(1 + 0.1 * Math.cos(phaseOffset), 1 - 0.06 * Math.sin(phaseOffset));
  shape(c, 'M-25 -28C-34 -38 -24 -53 -14 -52C-11 -73 15 -73 18 -53C31 -51 32 -38 29 -32C46 -20 34 3 20 1C15 12 -10 11 -17 4C-35 9 -47 -20 -25 -28Z', P.leafShade, 3.5);
  shape(c, 'M-25 -26Q-19 -26 -15 -21C-20 -35 -8 -37 -4 -36C-2 -52 19 -47 17 -35C33 -35 35 -12 18 -12Q14 -3 3 -7Q-6 1 -15 -9C-32 -5 -36 -18 -25 -26Z', '#37B869');
  shape(c, 'M-25 -36C-25 -46 -20 -51 -12 -50C-7 -70 14 -68 16 -49Q26 -48 26 -38Q18 -43 13 -37Q4 -44 -3 -36Q-13 -38 -15 -30Q-23 -34 -25 -29Z', P.meadowLight);
  line(c, 'M-7 -52Q-4 -61 4 -60M-20 -41L-16 -44M-6 -22Q-2 -28 3 -26', '#9CF38A', 3.3);
  line(c, 'M-26 -28Q-21 -30 -18 -26M24 -16Q25 -10 18 -8M5 -4Q11 -1 16 -6', '#226246', 2.2);
  c.restore();
}

export function drawWildflower(c: Ctx, x: number, y: number, scale: number, color: string): void {
  begin(c, x, y, scale);
  shape(c, 'M0 7Q-7 8 -8 3Q-2 2 0 7Q1 2 7 1Q7 7 0 7Z', P.meadowShade, 1.2);
  shape(c, 'M-3 -3C-4 -9 4 -9 3 -3C9 -6 10 2 4 2C7 8 0 9 0 4C-3 10 -8 5 -4 1C-10 1 -8 -6 -3 -3Z', color, 1.35);
  oval(c, 0, 0, 2.5, 2.5, GOLD, 1.2);
  oval(c, -0.75, -1, 0.8, 0.7, WHITE);
  c.restore();
}

// Charms are drawn at a radius of 50. The tag can swing without rotating
// either the charm formula or its little illustrated emblem.
function woodBlank(c: Ctx, plaque: boolean, time: number, selected: boolean): void {
  c.save();
  if (plaque) c.rotate(0.26 + 0.04 * Math.sin(time * 2));
  const blank = new Path2D();
  if (plaque) {
    blank.moveTo(-39, -25);
    blank.lineTo(-25, -45);
    blank.quadraticCurveTo(-23, -49, -15, -49);
    blank.lineTo(17, -49);
    blank.quadraticCurveTo(23, -49, 26, -44);
    blank.lineTo(39, -25);
    blank.lineTo(39, 34);
    blank.quadraticCurveTo(39, 45, 28, 45);
    blank.lineTo(-28, 45);
    blank.quadraticCurveTo(-39, 45, -39, 34);
    blank.closePath();
  } else blank.arc(0, 0, 48, 0, TAU);
  c.save();
  c.translate(0, 4);
  paint(c, blank, P.woodDark, 4);
  c.restore();
  paint(c, blank, '#E69D54', 3.6);
  c.save();
  c.clip(blank);
  if (plaque) {
    shape(c, 'M-39 -16L-30 -28L-31 29L38 32L39 45H-39Z', P.woodMid);
    line(c, 'M-35 -23L-21 -44H15M33 -21V12', '#FFD797', 3);
  } else {
    oval(c, 0, 0, 39, 39, P.woodMid, 3, P.woodDark);
    oval(c, 0, 1, 36.5, 35, '#B97137');
    line(c, 'M-43 -6A44 44 0 0 1 10 -43M21 -38L27 -34M33 29A44 44 0 0 1 -16 41', '#FFCF84', 3.2);
    line(c, 'M-47 9L-40 7M30 -35L26 -31M41 22L38 18M-22 -41L-19 -37', P.woodDark, 2.4);
  }
  line(c, 'M-30 -18Q-13 -22 6 -19L28 -19M-34 -4Q-14 -9 -3 -5T35 -5M-34 16Q-22 12 -12 14T32 11M-21 25L24 22',
    '#77381987', 1.6);
  line(c, 'M-27 -16L-15 -17M7 -2Q19 0 27 -3M-33 19Q-21 16 -12 17M20 13L32 14', '#FFCB7F99', 1.65);
  oval(c, 23, 7, 6, 2.5, null, 1.4, '#7C381E9A', -0.11);
  c.restore();
  if (selected) {
    c.save();
    c.scale(0.92, 0.92);
    paint(c, blank, null, 3.2, '#FFE877');
    c.restore();
  }
  if (plaque) {
    oval(c, 3, -39, 5.5, 5.5, P.woodDark, 2);
    const hook = 'M3 -39C-7 -46 2 -63 12 -56Q20 -50 12 -44';
    line(c, hook, INK, 7.8);
    line(c, hook, '#B6C0DA', 4.2);
    line(c, 'M3 -54Q7 -59 11 -55', WHITE, 1.65);
  }
  c.restore();
}

function goldenOar(c: Ctx, time: number): void {
  begin(c, 0, -2);
  c.rotate(0.74);
  shape(c, 'M-9 29L-8 11L-3 1V-27Q-10 -27 -7 -33H7Q10 -27 3 -27V1L8 11L9 29Q0 35 -9 29Z', P.fireflyAmber, 3.3);
  shape(c, 'M-6 29L-6 12L0 1L4 13L-2 30ZM-2 1V-26H1V0Z', '#FFE354');
  line(c, 'M-4 -31H5M-4 20V12L-1 7M1 -6V-23', '#FFFDAB', 2.4);
  line(c, 'M-4 3H4', '#AE6026', 2);
  c.restore();
  glint(c, -20, -7, 9 + Math.sin(time * 6) * 2);
  glint(c, -12, -22, 4);
  glint(c, 19, 6, 9 - Math.sin(time * 6) * 2);
}

function echoBell(c: Ctx, time: number): void {
  begin(c, 0, -4);
  c.rotate(0.36 + Math.sin(time * 4) * 0.045);
  oval(c, 0, -23, 5, 6, null, 6.5);
  oval(c, 0, -23, 5, 6, null, 2.8, GOLD);
  shape(c, 'M-23 14C-11 3 -21 -19 0 -21C20 -20 12 4 23 14Z', P.honeyLight, 3.1);
  shape(c, 'M-20 13Q-6 -1 -2 -20Q-14 -18 -15 -2L-20 13ZM3 -18Q13 -7 9 10L20 13Q15 7 14 -5Q12 -16 3 -18', '#EE8614');
  line(c, 'M-10 -4Q-10 -12 -4 -15M-13 6Q0 3 12 6', '#FFFA9F', 3);
  oval(c, 0, 14, 23.5, 7, GOLD, 3);
  oval(c, 0, 16, 20, 4.2, '#874121');
  oval(c, 0, 19, 6.5, 6.5, P.fireflyAmber, 2.2);
  oval(c, -2, 17, 2.3, 2.3, '#FFFFBD');
  line(c, 'M-20 -12Q-24 -6 -22 1M-26 -16Q-32 -8 -29 3M21 -12Q26 -6 23 2M28 -15Q34 -9 30 4', '#FFE890', 2.6);
  c.restore();
}

function fireflyJar(c: Ctx, time: number): void {
  begin(c, 0, -3);
  shape(c, 'M-15 -20C-15 -14 -22 -14 -22 -5V19C-22 30 22 30 22 19V-5C22 -14 15 -14 15 -20Z', '#5788A0', 3);
  shape(c, 'M-12 -17L-18 -7L-18 18C-18 24 16 24 17 18L17 -7L12 -16Z', '#98E8E9AF');
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + time * 0.71;
    drawFirefly(c, Math.sin(a) * 10, Math.cos(a) * 10 + 5, 0.77, time, i);
  }
  line(c, 'M-17 7V-2Q-17 -8 -12 -10M16 12V15M-13 21Q-2 25 10 22', '#DDFFFF', 2.5);
  box(c, -17, -28, 34, 11, 4, P.woodLight, 2.8);
  oval(c, 0, -27, 16, 4, '#FFC882', 2.2);
  line(c, 'M-8 -22L-7 -19M4 -22L4 -19M11 -23V-20', P.woodDark, 1.5);
  box(c, -18, -19, 36, 5, 2.5, '#BDECF3', 2.1);
  c.restore();
}

const PRISM = ['#FF6060', '#FFAF40', '#FFF478', '#6EFF93', '#52F0FA', '#A386FF', '#FF72DB'];

function charmIcon(c: Ctx, id: CharmOptions['charmId'], t: number): void {
  switch (id) {
    case 'golden_oar':
      goldenOar(c, t);
      break;
    case 'echo_bell':
      echoBell(c, t);
      break;
    case 'firefly_jar':
      fireflyJar(c, t);
      break;
    case 'rainbow_lantern':
      for (let i = 0; i < PRISM.length; i++) {
        const angle = (i - 3) * 0.31 + Math.sin(t) * 0.06;
        ray(c, 0, 0, angle, 48, 1, PRISM[i]);
        ray(c, 0, 0, Math.PI - angle, 48, 1, PRISM[i]);
      }
      lantern(c, 0, -1, 1.33, 0.56, true);
      glint(c, 12, -6, 5 + Math.sin(t * 6));
      break;
    case 'twin_windmill':
      windmill(c, -14, 20, 0.69, t * 1.6);
      windmill(c, 9, 24, 0.92, t * 1.6 + 0.65, true);
      break;
    case 'clover_compass':
      begin(c, 0, -3);
      oval(c, 0, 0, 28, 28, GOLD, 3.4);
      oval(c, 0, 0, 23, 23, '#245173', 2.4);
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2);
        shape(c, 'M-6 0L0 -23L6 0Z', j === 3 ? '#FF5A51' : P.cream, 1.5);
        shape(c, 'M0 0V-20L5 0Z', j === 3 ? '#C42C3A' : P.fireflyAmber);
        line(c, 'M-15 -15L-12 -12', GOLD, 2);
      }
      c.rotate(-0.3);
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2);
        shape(c, 'M0 0C-6 0 -16 -4 -11 -10Q-9 -12 -7 -11C-5 -18 4 -13 0 0Z', P.meadowLight, 1.8);
        line(c, 'M-1 -2L-6 -7', P.leafShade, 1.3);
      }
      oval(c, 0, 0, 3.5, 3.5, GOLD, 1.4);
      c.restore();
  }
}

export function drawCharmMedallion(c: Ctx, x: number, y: number, radius: number, opts: CharmOptions): void {
  const { selected, hovered, time, badge, charmId } = opts;
  const plaque = opts.style === 'plaque';
  begin(c, x, y, radius / 50 * (hovered ? 1.065 : 1));
  if (hovered || selected) glow(c, 0, 0, 75, 0.9);
  woodBlank(c, plaque, time, !!selected);
  begin(c, 0, badge ? -4 : 0, plaque ? 0.89 : 1);
  charmIcon(c, charmId, time);
  c.restore();
  if (!plaque && opts.example) {
    // Tuck the parchment behind the badge so both read as one selectable card.
    const split = charmId === 'clover_compass' || charmId === 'golden_oar' || charmId === 'twin_windmill'
      ? opts.example.indexOf(': ') + 1 : 0;
    box(c, -52.5, 48, 105, split ? 29 : 26, 7, '#DF9249', 2.8);
    box(c, -51, 49, 102, split ? 25 : 22, 5, '#FFE7A7');
    line(c, 'M-48 55Q-48 52 -45 52H45Q48 52 48 55', P.cream, 1.8);
    if (split) drawVectorText(c, opts.example.slice(0, split), 0, 57, 9,
      charmId === 'golden_oar' ? '#FFF6B4' : charmId === 'twin_windmill' ? '#EDBCFF' : '#B5FFBE', 97);
    drawVectorText(c, opts.example.slice(split).trim(), 0, split ? 67.5 : 61.5, split ? 10 : 12, WHITE, 97);
  }
  if (badge) {
    const w = Math.min(99, Math.max(66, badge.length * 12 + 15));
    box(c, -w / 2, 25, w, 25, 12.5, '#673828', 3.3);
    box(c, -w / 2 + 2, 27, w - 4, 21, 10.5, null, 1.4, '#EAAC5F');
    words(c, badge, 0, 37.6, 19, w - 12, '#FFF6B4');
  }
  if (selected || hovered) glint(c, 30, -30, 7 + Math.sin(time * 6) * 2);
  c.restore();
}

/** The fingertip sits at the point being demonstrated. */
export function drawTutorialHand(c: Ctx, x: number, y: number, scale: number): void {
  begin(c, x, y, scale);
  c.rotate(-0.48);
  const glove = 'M-6 25V6C-6 -2 6 -2 6 6V18Q13 12 17 20Q24 16 27 24Q37 21 36 32L34 43Q33 48 28 55H1L-18 34C-24 26 -14 20 -6 30Z';
  line(c, glove, '#FFF0A4', 8);
  shape(c, glove, '#FFFEF7', 4);
  shape(c, 'M-13 35Q15 54 33 32Q31 48 26 53H2Z', '#BCE5FC');
  line(c, 'M-2 6V19', '#C0E8FF', 2.2);
  line(c, 'M6 18V25M17 20V27M27 24V30', INK, 3);
  box(c, -1, 51, 33, 12, 5, '#289AEB', 4);
  line(c, 'M5 55H17', '#A8F9FF', 2.8);
  oval(c, 25, 57, 3.4, 3.4, GOLD, 1.5);
  c.restore();
}

// Shared game sprites keep the diagrams consistent with the actual puzzle.
// Each vignette fits in a local 240 × 100 illustration area.
export function drawRuleIllustration(c: Ctx, index: number, x: number, y: number, scale: number) {
  begin(c, x, y, scale);
  const bridge = (kind: BridgeKind, label: string, x: number) => {
    const symbol = label.length === 1;
    const opts = { kind, label, scale: symbol ? 0.49 : 0.65, popScale: symbol ? 1.67 : 1.18, time: 0.5, visited: false };
    // Lift the oversized operator signs clear of the miniature sails.
    drawBridgeDeck(c, x, 14, 0, opts);
    drawBridgeBadge(c, x, symbol ? 0 : 9, opts);
  };
  if (index === 0) {
    const bend = 'M-88 18Q-13 44 64 -20';
    line(c, bend, INK, 42);
    line(c, bend, P.canalBright, 36);
    line(c, bend, '#74C5FF', 28);
    line(c, bend, GOLD, 9);
    line(c, bend, '#FFFFCD', 4);
    drawOtterCaptain(c, -62, -4, { scale: 0.91, facing: 1, mood: 'speeding', time: 0, lanternGlow: 1 });
    begin(c, 15, 13);
    c.rotate(-0.39);
    drawVectorText(c, '→', 0, 0, 36, P.cream);
    c.restore();
    oval(c, 64, -20, 20, 20, '#FFCC40', 3);
    oval(c, 64, -20, 13, 13, null, 4, P.cream);
    drawTutorialHand(c, 64, -20, 0.97);
    glint(c, 38, -31, 8, WHITE);
  } else if (index === 1) {
    bridge('add_coral', '+3', -81);
    drawVectorText(c, '→', -30, 0, 26, GOLD);
    bridge('mul_windmill', '×2', 19);
    box(c, 61, -5, 57, 38, 16, GOLD, 3);
    lantern(c, 75, -18, 0.91, 1);
    padlock(c, 103, -18, 0.88, false);
    drawVectorText(c, '14+', 90, 14, 24, P.cream, 45);
  } else if (index === 2) {
    bridge('add_coral', '+', -90);
    bridge('sub_fog', '-', -30);
    bridge('mul_windmill', '×', 30);
    bridge('div_whirlpool', '÷', 90);
  } else {
    oval(c, -84, 0, 31, 31, P.canalMid, 3);
    drawDockAnchor(c, -84, 0, 1.45);
    drawCharmMedallion(c, -7, 0, 38, { style: 'plaque', badge: '', charmId: 'clover_compass', time: 0 });
    begin(c, 78, 2, 0.82);
    glow(c, 0, 0, 50, 0.95);
    shape(c, 'M-33 22L-42 -21L-18 -6L0 -34L18 -6L42 -21L33 22Z', GOLD, 4);
    shape(c, 'M-29 14L-34 -9L-16 2L0 -21L16 2L34 -9L29 14Z', P.fireflyAmber);
    box(c, -35, 14, 70, 15, 6, GOLD, 4);
    line(c, 'M-25 20H-7', '#FFFABD', 4);
    shape(c, 'M0 -9L10 2L0 14L-10 2Z', P.coralBridge, 3);
    for (const dx of [-42, 0, 42]) oval(c, dx, dx ? -21 : -34, 5, 5, GOLD, 3);
    glint(c, 32, -19, 11, WHITE);
    c.restore();
  }
  c.restore();
}

const BUTTONS = {
  help:      { base: '#2D9CDB', top: '#7CD4FD', dark: '#19549E' },
  undo:      { base: '#B069F0', top: '#D897FF', dark: '#6736AE' },
  reset:     { base: '#3489F5', top: '#67C9FF', dark: '#2344B5' },
  sound_on:  { base: '#22C77E', top: '#6BE99A', dark: '#107E61' },
  sound_off: { base: '#D86673', top: '#F59990', dark: '#983E5C' },
  vibrate_on:  { base: '#19BCBD', top: '#67EFF1', dark: '#166386' },
  vibrate_off: { base: '#D86673', top: '#F59990', dark: '#983E5C' },
  hint:      { base: '#FFB42D', top: GOLD, dark: '#C9611F' },
};

function buttonIcon(c: Ctx, kind: ButtonOptions['kind'], time: number): void {
  switch (kind) {
    case 'help':
      drawVectorText(c, '?', 0, 2, 67, P.cream);
      break;
    case 'undo':
      shape(c, 'M-28 -10L-6 -28V-17H6C37 -17 37 26 6 26H-7Q-15 26 -15 20Q-15 14 -8 14H6C21 14 21 -5 6 -5H-6V8Z', P.cream, 3.7);
      break;
    case 'reset':
      shape(c, 'M-21 -17C-5 -37 28 -24 27 1C27 30 -12 39 -25 12Q-28 4 -22 2Q-17 0 -14 6C-6 22 14 16 14 1C14 -12 -2 -19 -11 -10L-4 -4L-26 -1L-28 -23Z', '#F0FDFF', 3.7);
      break;
    case 'sound_on':
    case 'sound_off': {
      shape(c, 'M-27 -6Q-27 -11 -22 -11H-14L-2 -22Q4 -27 4 -20V20Q4 26 -2 22L-14 11H-22Q-27 11 -27 6Z', P.cream, 3.7);
      line(c, 'M-14 -7V7', '#B9B4BC', 2);
      const sound = kind === 'sound_on' ? 'M12 -9Q21 0 12 9M20 -17Q36 0 20 17' : 'M12 -8L27 8M27 -8L12 8';
      line(c, sound, INK, 9.3);
      line(c, sound, P.cream, 4.1);
      break;
    }
    case 'vibrate_on':
    case 'vibrate_off': {
      box(c, -14, -24, 28, 48, 6, P.cream, 3.7);
      box(c, -9, -18, 18, 29, 2, INK);
      line(c, 'M-3 17H3', INK, 3.2);
      const marks = kind === 'vibrate_on'
        ? 'M-22 -12L-28 -6L-22 0L-28 6L-22 12M22 -12L28 -6L22 0L28 6L22 12'
        : 'M-22 20L22 -20';
      line(c, marks, INK, 9);
      line(c, marks, P.cream, 4.1);
      break;
    }
    case 'hint':
      glow(c, 0, -7, 34, 0.7 + Math.sin(time * 4) * 0.13);
      shape(c, 'M-10 15Q-10 9 -16 2C-27 -16 -13 -31 0 -30C16 -31 26 -14 17 1Q10 9 10 15Z', '#FFF6AA', 3.7);
      line(c, 'M-13 -9Q-12 -19 -5 -21', WHITE, 5);
      line(c, 'M-4 14L-7 -4Q-4 -11 0 -4Q4 -11 7 -4L4 14', '#AC5A20', 2.5);
      box(c, -6, 21, 12, 8, 4, '#93798B', 3);
      box(c, -11, 12, 22, 12, 4, '#B4C8E7', 3.6);
      line(c, 'M-8 19H8', '#5C6281', 2.3);
      break;
  }
}

export function drawComicButton(c: Ctx, x: number, y: number, radius: number, opts: ButtonOptions): void {
  const { kind, disabled, pressed, hovered, time = 0 } = opts;
  const colors = BUTTONS[kind];
  const zoom = disabled ? 1 : pressed ? 0.94 : hovered ? 1.055 : 1;
  begin(c, x, y, radius * zoom / 50);
  if (disabled) c.globalAlpha *= 0.55;
  oval(c, 0, 6, 48, 48, '#0A164C69');
  oval(c, 0, 0, 48, 48, colors.dark, 4.3);
  c.translate(0, pressed ? 0 : -4);
  oval(c, 0, 0, 45, 43, colors.base);
  oval(c, 0, 0, 42.5, 40.5, null, 2.8, colors.top);
  shape(c, 'M-39 -11C-24 -50 27 -46 39 -11Q0 -28 -39 -11', colors.top);
  line(c, 'M-31 -21Q-26 -29 -16 -32M-8 -34H-4', '#FFFFFFBD', 5);
  buttonIcon(c, kind, time);
  if (hovered && !disabled) glint(c, 29, -29, 8);
  c.restore();
}

function padlock(c: Ctx, x: number, y: number, scale: number, open: boolean) {
  begin(c, x, y, scale);
  const shackle = open ? 'M-8 -2V-11C-8 -23 8 -23 8 -11' : 'M-8 -2V-8C-8 -19 8 -19 8 -8V-2';
  line(c, shackle, INK, 8);
  line(c, shackle, open ? '#C4FFE5' : '#B4CBE7', 3);
  box(c, -14, -5, 28, 21, 6, open ? '#0A9564' : '#525A78', 3.5);
  box(c, -11, -2, 22, 15, 4, open ? '#70F3A0' : GOLD);
  if (open) line(c, 'M-6 5L-2 9L6 1', INK, 3.5);
  else {
    oval(c, 0, 4, 3.4, 3.4, INK);
    line(c, 'M0 5V10', INK, 3.6);
  }
  c.restore();
}

/** (x,y) is the center of the whole panel, including the star track. */
export function drawHudLanternPill(c: Ctx, x: number, y: number, w: number, h: number, opts: HudOptions): void {
  if (w <= 0 || h <= 0) return;
  const { score, target, mastery, star2Score, star3Score, time = 0 } = opts;
  const open = !mastery && score >= target;
  const progressUnlock = opts.unlockProgress ?? 1;
  const flash = open && progressUnlock < 1 ? Math.sin(Math.PI * progressUnlock) : 0;
  // Give each stretch goal room even when thresholds are only a few points apart.
  const stretch = 0.22;
  const progress = mastery ? clamp(score / target) : (1 - 2 * stretch) * clamp(score / target)
    + stretch * clamp((score - target) / (star2Score - target))
    + stretch * clamp((score - star2Score) / (star3Score - star2Score));
  const unit = Math.min(w / 212, h / 136);
  const width = w / unit;
  const left = -width / 2;
  const right = width / 2;
  begin(c, x, y, unit);
  // Recessed progress track and its small, carved mounting board.
  box(c, left + 15, -8, width - 30, 76, 22, '#0B123B66');
  box(c, left + 15, -13, width - 30, 78, 22, P.woodMid, 4);
  box(c, left + 19, -11, width - 38, 71, 18, '#FFA536');
  line(c, 'M-6 56H27M36 56H44', GOLD, 2.2);
  const track = width - 69;
  const filled = track * progress;
  box(c, left + 29, 27, track + 5, 25, 12.5, P.woodDark, 2.8);
  if (filled > 0) {
    box(c, left + 32, 30, filled, 19, 10, open ? '#099269' : P.fireflyAmber);
    box(c, left + 32, 30, filled, 15, 8, open ? '#5EFBB6' : '#FFE75D');
    if (filled > 14) box(c, left + 38, 32, filled - 12, 4, 2, '#FFF8B8');
  }
  const goals = mastery ? [target] : [target, star2Score, star3Score];
  goals.forEach((threshold, i) => {
    const x = left + 32 + track * (1 - (goals.length - 1 - i) * stretch);
    if (!mastery && !i) {
      box(c, x - 2, 21, 4, 37, 2, open ? '#A1FFCE' : '#FFF6AF', 2);
    }
    star(c, x, 39, 11, 0, score >= threshold);
  });
  if (score >= (mastery ? target : star3Score)) glint(c, right - 32, 32, 7 + 2 * Math.sin(time * 5));

  // Golden rolled lip, reflected top edge and lantern.
  if (mastery) box(c, left + 2, -65, width - 4, 86, 42, null, 12, '#FFEF85');
  box(c, left + 2, -65, width - 4, 86, 42, '#AA5127', 4);
  box(c, left + 5, -62, width - 10, 77, 39, open ? '#099269' : '#F5A83D');
  box(c, left + 9, -59, width - 18, 67, 34, open ? '#38DB93' : GOLD);
  box(c, left + 14, -56, width - 28, 29, 14, open ? '#93F9B3' : '#FFE383');
  box(c, left + 72, -55, width * 0.26, 5, 3, '#FFF5C6');
  oval(c, right - 27, -45, 7, 3.4, '#FFF5C6', 0, INK, 0.67);
  const light = opts.lanternGlow ?? 0.55 + progress * 0.4;
  lantern(c, left + 43, -23, 1.81, clamp(light + 0.04 * Math.sin(time * 6)));
  const span = width - (mastery ? 92 : 124);
  const digits = String(score);
  const main = span * (digits.length >= 4 ? 0.5 : 0.46);
  const size = Math.min(55, (main - 6) * 2.25 / digits.length);
  words(c, digits, left + 72 + main / 2, -23, size, main - 6);
  words(c, '/' + target + (mastery ? '★' : ''), left + 72 + (span + main) / 2, -20, 36,
    span - main - 2, mastery ? '#FFFE9C' : '#FFF5C7', '#713C24');
  if (!mastery) {
    glow(c, right - 33, -21, 59, flash, '#F7FF85');
    padlock(c, right - 33, -21 - 5 * flash, 1 + 0.16 * flash, open);
    if (flash) {
      glint(c, right - 50, -45, 13 * flash, WHITE);
      glint(c, right - 17, -3, 10 * flash, '#FFFFA8');
      const radius = 21 + 51 * progressUnlock;
      for (let i = 0; i < 7; i++) {
        const a = TAU * i / 7;
        glint(c, right - 33 + Math.cos(a) * radius, -21 + Math.sin(a) * radius,
          (i % 2 ? 8 : 12) * flash, i % 2 ? WHITE : GOLD);
      }
    }
  }
  c.restore();
}
