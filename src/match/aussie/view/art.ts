// src/match/aussie/view/art.ts — the local ground, painted in code: a mown oval inside a
// white fence with the cars pulled up to it, four posts at each end, and a red footy.
import { PixelBuffer, mix, noise2 } from '../../../art/pixel';
import { ballPixels } from '../../../art/prototype/player';
import { ARC, CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH, halfWidthAt, inside } from '../ground';
import { ART_H, ART_W, place, unplace } from './project';

const GRASS = [0x4f9a4b, 0x478f45] as const;
const VERGE = 0x6f8a4a;
const DIRT = 0xa88b5e;
const LINE = 0xf3f6ea;
/** The fence stands this far outside the boundary. */
const FENCE = 3;

function dots(b: PixelBuffer, at: (t: number) => { x: number; y: number }, n: number, colour: number): void {
  for (let i = 0; i <= n; i++) {
    const p = place(at(i / n));
    b.set(Math.round(p.x), Math.round(p.y), colour);
    b.set(Math.round(p.x), Math.round(p.y) + 1, colour, 0.55);
  }
}

function car(b: PixelBuffer, x: number, y: number, colour: number): void {
  b.fillRect(x + 3, y, 12, 5, 0x1c1424);
  b.fillRect(x + 4, y + 1, 10, 4, 0x9fc4d6);
  b.fillRect(x + 8, y + 1, 1, 4, 0x1c1424);
  b.fillRect(x, y + 4, 20, 7, 0x1c1424);
  b.fillRect(x + 1, y + 5, 18, 5, colour);
  b.fillRect(x + 1, y + 8, 18, 2, mix(colour, 0x000000, 0.3));
  b.fillRect(x + 3, y + 9, 4, 4, 0x1c1424);
  b.fillRect(x + 13, y + 9, 4, 4, 0x1c1424);
  b.set(x + 18, y + 6, 0xffe9a8);
}

export function groundArt(): PixelBuffer {
  const b = new PixelBuffer(ART_W, ART_H);
  for (let y = 0; y < ART_H; y++) {
    for (let x = 0; x < ART_W; x++) {
      const p = unplace({ x, y });
      const n = noise2(x, y, 3);
      if (inside(p)) {
        const c = GRASS[Math.floor(p.x / 6.25) % 2]!;
        b.set(x, y, n > 0.93 ? mix(c, 0xffffff, 0.08) : n < 0.06 ? mix(c, 0x000000, 0.08) : c);
      } else {
        const near = inside({ x: CENTRE.x + (p.x - CENTRE.x) * 0.945, y: CENTRE.y + (p.y - CENTRE.y) * 0.925 });
        const c = near ? VERGE : DIRT;
        b.set(x, y, n > 0.9 ? mix(c, 0xffffff, 0.1) : n < 0.1 ? mix(c, 0x000000, 0.1) : c);
      }
    }
  }
  // The boundary, the goal lines, both arcs, the centre square and the circles.
  for (const s of [-1, 1]) dots(b, (t) => ({ x: t * LENGTH, y: CENTRE.y + s * halfWidthAt(t * LENGTH) }), 2400, LINE);
  for (const x of [0, LENGTH]) dots(b, (t) => ({ x, y: CENTRE.y - HALF_MOUTH + t * HALF_MOUTH * 2 }), 240, LINE);
  for (const end of [0, 1]) {
    dots(b, (t) => {
      const a = (t - 0.5) * Math.PI;
      const p = { x: end ? LENGTH - Math.cos(a) * ARC : Math.cos(a) * ARC, y: CENTRE.y + Math.sin(a) * ARC };
      return inside(p) ? p : { x: -99, y: -99 };
    }, 1400, LINE);
    // The goal square.
    const g = end ? LENGTH : 0;
    const d = end ? -1 : 1;
    for (const s of [-1, 1]) dots(b, (t) => ({ x: g + d * t * 5.6, y: CENTRE.y + s * HALF_GOAL }), 80, LINE);
    dots(b, (t) => ({ x: g + d * 5.6, y: CENTRE.y - HALF_GOAL + t * HALF_GOAL * 2 }), 80, LINE);
  }
  const SQ = 14;
  for (const s of [-1, 1]) {
    dots(b, (t) => ({ x: CENTRE.x - SQ + t * SQ * 2, y: CENTRE.y + s * SQ }), 320, LINE);
    dots(b, (t) => ({ x: CENTRE.x + s * SQ, y: CENTRE.y - SQ + t * SQ * 2 }), 320, LINE);
  }
  for (const r of [1.6, 5]) dots(b, (t) => ({ x: CENTRE.x + Math.cos(t * Math.PI * 2) * r, y: CENTRE.y + Math.sin(t * Math.PI * 2) * r }), r > 2 ? 400 : 160, LINE);

  // The fence: rail and pickets, far side first. Cars nose up to it along the top.
  const paint = [0xc9483a, 0xe8e2d2, 0x3b6ea8, 0x5d7f4e, 0xd8a93a, 0x7a7f88];
  const fence = (t: number, s: number) => ({ x: CENTRE.x - Math.cos(t * Math.PI) * (CENTRE.x + FENCE), y: CENTRE.y + s * Math.sin(t * Math.PI) * (CENTRE.y + FENCE) });
  for (let i = 3; i < 28; i++) {
    const p = place(fence(i / 31, -1));
    if (i % 7 !== 3) car(b, Math.round(p.x) - 10, Math.round(p.y) - 21 - (i % 2), paint[(i * 5) % paint.length]!);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 1500; i++) {
      const p = place(fence(i / 1500, s));
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      b.set(x, y - 6, 0xffffff);
      b.set(x, y - 5, 0xd9d6cb);
      if (x % 7 === 0) b.fillRect(x, y - 6, 1, 7, 0xe9e6db);
      b.set(x, y + 1, 0x3b4a2c, 0.35);
    }
  }
  return b;
}

/** A post: goal posts are tall, behind posts shorter, each with a padded foot. */
export function postArt(tall: boolean, pad: number): PixelBuffer {
  const h = tall ? 92 : 58;
  const b = new PixelBuffer(6, h);
  b.fillRect(1, 0, 4, h, 0x1c1424);
  b.fillRect(2, 1, 2, h - 2, 0xf7f7f2);
  b.fillRect(3, 1, 1, h - 2, 0xc9ccd2);
  b.fillRect(0, h - 20, 6, 20, 0x1c1424);
  b.fillRect(1, h - 19, 4, 18, pad);
  return b;
}

const LEATHER = new Set([0xe7dfc7, 0xffffff, 0xa39475, 0x879592, 0x309960, 0x80ce6b, 0x187357]);
const GREEN = new Set([0x309960, 0x80ce6b, 0x187357]);
const RED = new Map([[0xe7dfc7, 0xd8402f], [0xffffff, 0xf07a5c], [0xa39475, 0xfff3dc], [0x879592, 0x8f2323], [0x309960, 0xb92f2a], [0x80ce6b, 0xe5563f], [0x187357, 0x7c1d22]]);
/** The league ball in a picture painted red: only pixels joined to its green ends, so nothing white on a kit or a face changes. */
export function redFooty(b: PixelBuffer): PixelBuffer {
  const seen = new Set<number>();
  const queue: number[] = [];
  const look = (x: number, y: number, of: Set<number>): void => {
    if (x < 0 || y < 0 || x >= b.w || y >= b.h || seen.has(y * b.w + x)) return;
    const p = b.get(x, y);
    if (!p.alpha || !of.has(p.color)) return;
    seen.add(y * b.w + x);
    queue.push(y * b.w + x);
  };
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) look(x, y, GREEN);
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i]! % b.w;
    const y = Math.floor(queue[i]! / b.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) look(x + dx, y + dy, LEATHER);
  }
  for (const i of queue) {
    const x = i % b.w;
    const y = Math.floor(i / b.w);
    b.set(x, y, RED.get(b.get(x, y).color)!);
  }
  return b;
}
export const footyArt = (): PixelBuffer => redFooty(ballPixels());
