import type { CoreState, InteractiveTarget } from '../core/types';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private pulseTime = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D Canvas context unavailable');
    }
    this.ctx = context;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  getInteractiveTargets(): InteractiveTarget[] {
    const r = Math.min(this.width, this.height) * 0.14;
    return [
      {
        id: 'primary_action',
        label: 'Tap Target',
        x: this.width * 0.5,
        y: this.height * 0.54,
        radius: r,
      },
    ];
  }

  render(state: Readonly<CoreState>, dt: number): void {
    this.pulseTime += dt;
    const ctx = this.ctx;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, this.width, this.height);

    // HUD Header
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LVL ${state.level}/${state.maxLevels}`, 20, 36);
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.score}`, this.width - 20, 36);

    // Placeholder procedural interactive orb
    const [target] = this.getInteractiveTargets();
    const scale = 1 + Math.sin(this.pulseTime * 4) * 0.04;
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAP', 0, 0);
    ctx.restore();
  }
}
