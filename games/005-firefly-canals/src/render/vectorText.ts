import { PALETTE as P } from './palette';

// Use the full cap height for two round dots with a gap above and below
// the bar, even when a phone-sized preview compresses the formula.
const dot = 'a.6 .6 0 1 0 1.2 0a.6 .6 0 1 0 -1.2 0';
export const DIVIDE_PATH = `M0 9.6H14V10.4H0ZM6.4 .6${dot}M6.4 19.4${dot}`;

// Centerlines on a 20-unit cap height. The width excludes the rounded end caps.
const glyphs: Record<string, [number, string]> = {
  A: [16, 'M0 20L8 0L16 20M3 13H13'],
  B: [14, 'M0 0V20H8C16 20 16 10 8 10H0H7C15 10 15 0 7 0Z'],
  C: [15, 'M15 3C10 -3 0 -1 0 10S10 23 15 17'],
  D: [15, 'M0 0V20H5C18 20 18 0 5 0Z'],
  E: [13, 'M13 0H0V20H13M0 10H10'],
  F: [13, 'M13 0H0V20M0 10H10'],
  G: [16, 'M15 3C9 -3 0 0 0 10S10 23 16 17V11H10'],
  H: [15, 'M0 0V20M15 0V20M0 10H15'],
  I: [7, 'M0 0H7M3.5 0V20M0 20H7'],
  J: [13, 'M13 0V13C13 22 2 22 0 15'],
  K: [15, 'M0 0V20M14 0L0 12M6 7L15 20'],
  L: [12, 'M0 0V20H12'],
  M: [19, 'M0 20V0L9.5 13L19 0V20'],
  N: [15, 'M0 20V0L15 20V0'],
  O: [16, 'M8 0C-3 0 -3 20 8 20S19 0 8 0Z'],
  P: [14, 'M0 20V0H8C16 0 16 12 8 12H0'],
  Q: [17, 'M8 0C-3 0 -3 20 8 20S19 0 8 0ZM11 14L17 21'],
  R: [14, 'M0 20V0H8C16 0 16 11 8 11H0M7 11L14 20'],
  S: [14, 'M13 2C10 -1 0 -1 0 5C0 11 14 8 14 15C14 21 4 22 0 17'],
  T: [16, 'M0 0H16M8 0V20'],
  U: [15, 'M0 0V12C0 23 15 23 15 12V0'],
  V: [16, 'M0 0L8 20L16 0'],
  W: [21, 'M0 0L4 20L10.5 8L17 20L21 0'],
  X: [15, 'M0 0L15 20M15 0L0 20'],
  Y: [16, 'M0 0L8 11L16 0M8 11V20'],
  Z: [14, 'M0 0H14L0 20H14'],
  '0': [14, 'M7 0C-2.5 0 -2.5 20 7 20S16.5 0 7 0Z'],
  '1': [10, 'M0 5L6 0V20M1 20H10'],
  '2': [14, 'M0 5C2 -3 15 -1 13 6Q13 9 0 20H14'],
  '3': [14, 'M0 3C5 -3 14 0 13 5Q13 10 6 10C17 9 16 20 7 20Q2 20 0 17'],
  '4': [15, 'M9 0L0 13H15M11 4V20'],
  '5': [14, 'M13 0H2L1 9C17 4 18 20 7 20Q3 20 0 17'],
  '6': [14, 'M12 1C6 -2 0 4 0 13C0 22 14 23 14 14C14 6 3 6 0 13'],
  '7': [14, 'M0 0H14L4 20'],
  '8': [14, 'M7 9.5C-2 9.5 -1 0 7 0S16 9.5 7 9.5C-3 9.5 -2 20 7 20S17 9.5 7 9.5'],
  '9': [14, 'M2 19C8 22 14 16 14 7C14 -2 0 -3 0 6C0 14 11 14 14 7'],
  '+': [14, 'M0 10H14M7 3V17'],
  '-': [12, 'M0 10H12'],
  '×': [13, 'M0 3.5L13 16.5M0 16.5L13 3.5'],
  '÷': [14, DIVIDE_PATH],
  '/': [10, 'M0 21L10 -1'],
  '!': [1, 'M0.5 0V12M0.5 20V19.9'],
  '?': [13, 'M0 4C2 -2 13 -2 13 5Q13 9 7 11V12M7 20V19.9'],
  '→': [18, 'M0 10H18M11 3L18 10L11 17'],
  '⚡': [14, 'M9 0L0 11H7L5 20L14 8H7Z'],
  '★': [20, 'M10 0L13 7L20 8L15 13L16 20L10 16L4 20L5 13L0 8L7 7ZM10 8V14'],
  ':': [1, 'M0 5V5.1M0 16V16.1'],
  '·': [1, 'M0 10V10.1'],
  ',': [4, 'M4 17L0 22'],
  '&': [18, 'M18 20L4 7Q0 0 7 0C14 0 13 6 7 9C-9 18 6 27 17 10'],
  '⚓': [22, 'M11 7V20M5 10H17M0 12Q2 18 11 20Q20 18 22 12M11 7A3.5 3.5 0 1 0 11 0A3.5 3.5 0 1 0 11 7'],
  '👑': [26, 'M3 20L0 3L8 10L13 0L18 10L26 3L23 20Z'],
  '(': [6, 'M6 -1Q-6 10 6 21'],
  ')': [6, 'M0 -1Q12 10 0 21'],
  '=': [14, 'M0 6H14M0 14H14'],
  '.': [1, 'M0 20V19.9'],
  ' ': [1, ''],
};

const outlines = new Map<string, Path2D>();
const advance = (char: string) => (glyphs[char] ?? glyphs['?'])[0] + 10;

export function vectorTextWidth(text: string, size: number): number {
  return Array.from(text.toUpperCase()).reduce((sum, char) => sum + advance(char), 0) * size / 31;
}

/** Center the entire ink silhouette, compressing horizontally only to fit the panel. */
export function drawVectorText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
                               size: number, fill: string = P.cream, maxWidth = Infinity, outlined = true): void {
  const width = vectorTextWidth(text, 31);
  if (!width) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.min(size / 31, maxWidth / width), size / 31);
  ctx.translate(5 - width / 2, -10);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const border of [true, false]) {
    if (border && !outlined) continue;
    ctx.save();
    ctx.lineWidth = border ? 10.7 : outlined ? 5.8 : 4.6;
    ctx.strokeStyle = border ? P.ink : fill;
    for (const char of text.toUpperCase()) {
      const [, path] = glyphs[char] ?? glyphs['?'];
      if (path) {
        if (!outlines.has(path)) outlines.set(path, new Path2D(path));
        ctx.stroke(outlines.get(path)!);
      }
      ctx.translate(advance(char), 0);
    }
    ctx.restore();
  }
  ctx.restore();
}
