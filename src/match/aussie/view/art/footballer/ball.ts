// src/match/aussie/view/art/footballer/ball.ts — the ball: red leather, white laces, and blunter at both
// ends than a gridiron ball. One painter draws it in a man's hands, dropping onto his boot, end over
// end through the air and bouncing, so it is the same ball everywhere. `angle` is where its nose
// points, degrees clockwise from along the screen; `turn` is how far it has rolled about its long
// axis, in radians, which is what brings the laces round.
import { ink, PixelBuffer, type P, type Ramp } from '../../../../../labs/art/chibi/ink';
import { reduce } from '../../../../../labs/art/chibi/scale';

/** Half its length and half its girth, in drawing texels (four to a world pixel). */
export const BALL_LONG = 17;
export const BALL_FAT = 11.5;
const LEATHER: Ramp = [0x5a1220, 0x96202a, 0xd8392c, 0xf26a48, 0xffb596];
const LACE = 0xfffaf0;

/** How far the leather is from the long axis, `u` of the way to a tip: a barrel, rounded off late. */
const girth = (u: number): number => BALL_FAT * (1 - Math.abs(u) ** 2.6) ** 0.56;

export function football(b: PixelBuffer, at: P, angle: number, turn = 0): void {
  const [cx, cy] = [2 * Math.round(at[0] / 2), 2 * Math.round(at[1] / 2)];
  const t = (angle * Math.PI) / 180;
  const cos = Math.cos(t), sin = Math.sin(t);
  const reach = BALL_LONG + 4;
  for (let y = -reach; y < reach; y++) for (let x = -reach; x < reach; x++) {
    const px = x + 0.5, py = y + 0.5;
    const along = px * cos + py * sin, across = py * cos - px * sin;
    const u = along / BALL_LONG;
    if (Math.abs(u) > 1.12) continue;
    const r = Math.abs(u) < 1 ? girth(u) : 0;
    const d = Math.abs(across);
    if (d > r) {
      // The contour is a line of its own, so red never melts into a maroon guernsey or a brown hand.
      if (d < r + 1.9 && Math.abs(u) < 1.09) b.set(cx + x, cy + y, ink);
      continue;
    }
    // Round the barrel: -1 at the top edge to 1 at the bottom, lit from above whatever way it points.
    const v = across / Math.max(1, r);
    const up = v * cos + u * 0.35 * sin;
    const lit = Math.sqrt(Math.max(0, 1 - v * v)) * 0.62 - up * 0.72;
    let c = LEATHER[lit > 0.98 ? 4 : lit > 0.66 ? 3 : lit > 0.06 ? 2 : lit > -0.34 ? 1 : 0];
    // Where on the barrel this is, and how far that is from the seam the laces sit on and the one a quarter turn round.
    const round = Math.asin(Math.max(-1, Math.min(1, v))) - (turn - 0.42);
    const from = (seam: number): number => Math.abs(Math.atan2(Math.sin(round - seam), Math.cos(round - seam))) * BALL_FAT;
    if (from(Math.PI / 2) < 1 || from(-Math.PI / 2) < 1) c = LEATHER[lit > 0.06 ? 1 : 0];
    if (Math.abs(u) < 0.46) {
      const stitch = from(0) < 3.6 && Math.abs((((along + 40) % 5) + 5) % 5 - 2.5) < 1.1;
      if (from(0) < 1.2 || stitch) c = LACE;
    } else if (from(0) < 1) c = LEATHER[lit > 0.06 ? 1 : 0];
    b.set(cx + x, cy + y, c);
  }
}

/** The loose or flying ball's own picture is this many painted pixels square (half a world pixel each), centred. */
export const BALL_CELL = 24;
/** Noses round the clock, and the turns of a torpedo. */
export const BALL_ANGLES = 24;
export const BALL_SPINS = 6;

/** The ball on its own: `angle` counts BALL_ANGLES noses clockwise from along the screen, `spin` BALL_SPINS turns about its length; both wrap. */
export function paintBall(angle: number, spin = 0): PixelBuffer {
  const b = new PixelBuffer(2 * BALL_CELL, 2 * BALL_CELL);
  football(b, [BALL_CELL, BALL_CELL], (Math.round(angle) * 360) / BALL_ANGLES, (spin * 2 * Math.PI) / BALL_SPINS);
  return reduce(b, 2);
}
