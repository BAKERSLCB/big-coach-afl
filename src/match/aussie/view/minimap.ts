// src/match/aussie/view/minimap.ts — the whole ground in the corner: 24 dots and the ball.
import { exitOf, ARC, CENTRE, LENGTH, halfWidthAt, type Side } from '../ground';
import type { AussieSnapshot } from '../state';

const W = 132;
const H = 101;
const at = (x: number, y: number): [number, number] => [6 + (x / LENGTH) * (W - 12), 5 + (y / 76) * (H - 10)];

export class Minimap {
  readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private tick = -1;

  constructor(private readonly inks: Record<Side, string>) {
    const d = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.className = 'aus-map';
    this.canvas.width = W * d;
    this.canvas.height = H * d;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.scale(d, d);
  }

  /** Redrawn once a sim tick at most: dots do not need every frame. */
  draw(s: AussieSnapshot): void {
    if (s.tick === this.tick) return;
    this.tick = s.tick;
    const c = this.ctx;
    c.clearRect(0, 0, W, H);
    c.beginPath();
    for (let x = 0; x <= LENGTH; x += 4) c.lineTo(...at(x, CENTRE.y - halfWidthAt(x)));
    for (let x = LENGTH; x >= 0; x -= 4) c.lineTo(...at(x, CENTRE.y + halfWidthAt(x)));
    c.closePath();
    c.fillStyle = '#3f7f3d';
    c.fill();
    c.strokeStyle = '#fffb';
    c.lineWidth = 1;
    c.stroke();
    c.save();
    c.clip();
    for (const end of [0, LENGTH]) {
      const [x, y] = at(end, CENTRE.y);
      c.beginPath();
      c.ellipse(x, y, (ARC / LENGTH) * (W - 12), (ARC / 76) * (H - 10), 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    for (const m of s.men) {
      const [x, y] = at(m.x, m.y);
      c.beginPath();
      c.arc(x, y, 3, 0, Math.PI * 2);
      c.fillStyle = this.inks[m.side];
      c.fill();
      c.strokeStyle = '#0b1220';
      c.stroke();
    }
    const [bx, by] = at(s.ball.x, s.ball.y);
    const f = s.ball.flight;
    if (f && (f.what === 'kick' || f.what === 'shot')) {
      const to = exitOf(f.from, f.to)?.at ?? f.to;
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(...at(to.x, to.y));
      c.strokeStyle = '#fff';
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.beginPath();
    c.arc(bx, by, 4, 0, Math.PI * 2);
    c.fillStyle = '#ff3b1f';
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 1.5;
    c.stroke();
  }
}
