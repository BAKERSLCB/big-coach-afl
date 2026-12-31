// src/match/aussie/view/shotPicture.ts — the picture of a set shot: him from where he turns round to his mark,
// the big posts and the ball's whole way between them, with the card in a corner none of that is in. One
// picture, which stands still from before he turns until the ball is through or it is not. From far out they
// do not all go in at the usual size, so it is eased back until they do, and not a step more; from nearer in
// the size is what it always is. The camera and the card both ask here, so they agree. Pure.
//
// The size is the biggest that will do, off a short list: a half or a whole number of canvas px to an art px,
// which the pixels like best, and a step between one and a half and one, or he would lose a third of himself at
// once. Under one, for the longest of them upright and in a small window, there is no size the pixels like.
import { dist, type Vec } from '../../core/vec';
import { kickShape } from '../ball';
import { CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH } from '../ground';
import type { AussieSnapshot, ShotView } from '../snapshot';
import { cardSeats, corners, easedBack, FIGURE_HALF, FIGURE_PX, GOAL_POST_H, PAINTED, type AussieLayout, type Point, type Rect } from './layout';
import { LIFT_PX, toWorld } from './project';

/** A set shot, ticks after he has marked it: the picture leaves for it, a big word over him has gone, it is there and still, and the card comes up. */
export const LOOK = { from: 18, word: 36, still: 44, card: 50 } as const;

const SHOT = {
  /** How far behind his mark he turns round, metres. */
  walkBack: 6.1,
  /** Air at the edge of the glass, CSS px, and round the ball. */
  air: 9, ball: 7,
  /** From this far out, metres (45 as players say it), nothing less than the whole of the big posts will do. Nearer in, this much of them, world px, is enough to stay as close as ever. */
  far: 28, least: 30,
  /** How much of a big post has to be clear of everything over the picture, world px: the rest of it may go behind a line of the call. */
  clear: 44,
  /** Canvas px to an art px, the biggest first, once the usual will not do. */
  sizes: [6, 5, 4, 3.5, 3, 2.5, 2, 1.5, 1.25, 1, 0.85, 0.7, 0.5],
  /** What a place costs, world px further from the middle of it all: him under the card, the feet of the posts under it, a point post left out, a post or the ball's way behind something, and the card nearer to him or them than this, CSS px. */
  onHim: 900, onGoals: 600, pointPost: 60, behind: 90, crowded: 60,
} as const;

export interface ShotPicture {
  /** Of the usual size. */
  size: number;
  /** The middle of the window, world px. */
  at: Point;
  card: Rect;
}

const boxOf = (all: readonly Rect[]): Rect => {
  const [x, y] = [Math.min(...all.map((r) => r.x)), Math.min(...all.map((r) => r.y))];
  return { x, y, w: Math.max(...all.map((r) => r.x + r.w)) - x, h: Math.max(...all.map((r) => r.y + r.h)) - y };
};
const meet = (a: Rect, b: Rect): boolean => a.x < b.x + b.w - 0.1 && a.x + a.w > b.x + 0.1 && a.y < b.y + b.h - 0.1 && a.y + a.h > b.y + 0.1;
const apart = (a: Rect, b: Rect): number => Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h));

/** How much of `a` is under `b`, 0 to 1. */
const share = (a: Rect, b: Rect): number =>
  (Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))) / (a.w * a.h);

/** A man with his boots at `at`, world px. */
const man = (at: Vec): Rect => {
  const p = toWorld(at.x, at.y);
  return { x: p.x - FIGURE_HALF, y: p.y - FIGURE_PX - 3, w: 2 * FIGURE_HALF, h: FIGURE_PX + 8 };
};
/** A post at `off` metres across from the middle of the goals, `up` world px of it. */
const post = (way: 1 | -1, off: number, up: number): Rect => {
  const p = toWorld(way > 0 ? LENGTH : 0, CENTRE.y + off);
  return { x: p.x - 6, y: p.y + 2 - up, w: 12, h: up };
};
/** All the ground he covers, from where he turns round to his mark. */
function hisGround({ mark, from }: Pick<ShotView, 'mark' | 'from'>): Rect {
  // He kicks it from a step behind his mark, but walks back a good deal further than that first.
  const far = SHOT.walkBack / Math.max(0.1, dist(mark, from));
  return boxOf([man(mark), man({ x: mark.x + (from.x - mark.x) * far, y: mark.y + (from.y - mark.y) * far })]);
}

/**
 * Where the top left of what can be seen may go, world px, `foot` CSS px of it covered: with everything in
 * `inside` in the picture, `pad` world px from its edges, nothing in `clear` under anything in `over` (CSS px), and
 * the window on `ground`.
 */
function places(l: AussieLayout, foot: number, pad: number, inside: readonly Rect[], clear: readonly Rect[], over: readonly Rect[], ground: Rect): Point[] {
  const k = l.artPx;
  const [w, h] = [l.clear.w / k, (l.field.h - foot) / k];
  const all = boxOf(inside);
  const left = ground.x + (l.clear.x - l.field.x) / k;
  const [x0, x1] = [Math.max(all.x + all.w + pad - w, left), Math.min(all.x - pad, left + ground.w - l.view.w)];
  const [y0, y1] = [Math.max(all.y + all.h + pad - h, ground.y), Math.min(all.y - pad, ground.y + ground.h - l.view.h)];
  if (x0 > x1 || y0 > y1) return [];
  const taken = over.map((c): Rect => ({ x: (c.x - l.clear.x) / k, y: (c.y - l.field.y) / k, w: c.w / k, h: c.h / k }));
  // The edges of what is in the way, the ends of what there is, and the middle of it.
  const xs = [x0, x1, (x0 + x1) / 2, ...clear.flatMap((t) => taken.flatMap((c) => [t.x - c.x - c.w, t.x + t.w - c.x]))].filter((x) => x >= x0 && x <= x1);
  const ys = [y0, y1, (y0 + y1) / 2, ...clear.flatMap((t) => taken.flatMap((c) => [t.y - c.y - c.h, t.y + t.h - c.y]))].filter((y) => y >= y0 && y <= y1);
  const out: Point[] = [];
  for (const x of xs) for (const y of ys) if (!clear.some((t) => taken.some((c) => meet({ ...t, x: t.x - x, y: t.y - y }, c)))) out.push({ x, y });
  return out;
}

const MIDDLE = [-HALF_GOAL, HALF_GOAL] as const;
const OUTSIDE = [-HALF_MOUTH, HALF_MOUTH] as const;
/** The big posts he is kicking at, as much of them as says so. */
export const sticks = (way: 1 | -1): Rect => boxOf(MIDDLE.map((off) => post(way, off, SHOT.least)));
/** Enough of a point post to know it by, world px. */
const POINT_POST = 40;

let last: { l: AussieLayout; key: string; is: ShotPicture } | null = null;

/** How to show this shot, kicking the way `way` leads. Asked every frame, and worked out once. */
export function shotPicture(l: AussieLayout, shot: ShotView, way: 1 | -1): ShotPicture {
  const key = `${shot.start}/${shot.by}/${way}/${shot.mark.x}/${shot.mark.y}`;
  if (last?.l !== l || last.key !== key) last = { l, key, is: work(l, shot, way) };
  return last.is;
}

/** Where the card is now, CSS px, or null when it is not up: the one place for the whole of a shot. */
export function shotCardAt(l: AussieLayout, s: AussieSnapshot): Rect | null {
  const { shot } = s;
  return shot && s.tick >= shot.start + LOOK.card ? shotPicture(l, shot, s.attack[s.men[shot.by]!.side]).card : null;
}

function work(l: AussieLayout, shot: ShotView, way: 1 | -1): ShotPicture {
  const him = hisGround(shot);
  const goal = { x: way > 0 ? LENGTH : 0, y: CENTRE.y };
  // The way the ball goes up and over, wherever between the posts it ends.
  const { peak } = kickShape(shot.metres + 4);
  const flight = Array.from({ length: 11 }, (_, i): Rect => {
    const u = i / 10;
    const p = toWorld(shot.from.x + (goal.x - shot.from.x) * u, shot.from.y + (goal.y - shot.from.y) * u);
    const up = (0.5 + 1.9 * u + 4 * peak * u * (1 - u)) * LIFT_PX;
    return { x: p.x - SHOT.ball, y: p.y - up - SHOT.ball, w: 2 * SHOT.ball, h: 2 * SHOT.ball };
  });
  const big = MIDDLE.map((off) => post(way, off, GOAL_POST_H));
  const outside = OUTSIDE.map((off) => post(way, off, POINT_POST));
  const all = boxOf([him, ...big, ...flight]);
  /** The best of the places at `size`, with `up` world px of the big posts in the picture and `open` of them clear of the corners, and of the card if it is `strict`. */
  const best = (size: number, up: number, open: number, air: number, strict: boolean): ShotPicture | null => {
    const at = easedBack(l, size);
    const k = at.artPx;
    const [w, h] = [l.clear.w / k, l.clear.h / k];
    // Off the corner of what can be seen to the middle of the window.
    const [dx, dy] = [(l.field.x + l.field.w / 2 - l.clear.x) / k, l.field.h / 2 / k];
    const inside = [him, ...MIDDLE.map((off) => post(way, off, up)), ...flight];
    const feet = boxOf(MIDDLE.map((off) => post(way, off, open)));
    let out: ShotPicture | null = null;
    let least = Infinity;
    for (const card of cardSeats(l)) {
      for (const p of places(at, l.safe.bottom, air / k, inside, [him, feet], strict ? [...corners(l), card] : corners(l), PAINTED)) {
        const taken = [...corners(l), card].map((r): Rect => ({ x: p.x + (r.x - l.clear.x) / k, y: p.y + (r.y - l.field.y) / k, w: r.w / k, h: r.h / k }));
        const mine = taken[taken.length - 1]!;
        const room = Math.min(apart(mine, him), apart(mine, feet)) * k;
        const under = (r: Rect): boolean => taken.some((t) => meet(r, t));
        const cost = Math.hypot(p.x + w / 2 - all.x - all.w / 2, p.y + h / 2 - all.y - all.h / 2)
          + SHOT.onHim * share(him, mine) + SHOT.onGoals * share(feet, mine)
          + SHOT.pointPost * outside.filter((r) => r.x < p.x || r.x + r.w > p.x + w || r.y < p.y || r.y + r.h > p.y + h).length
          + SHOT.behind * [...big, ...outside].filter(under).length
          + (SHOT.behind / 3) * flight.filter(under).length
          + Math.max(0, SHOT.crowded - room);
        if (cost < least) [least, out] = [cost, { size, at: { x: p.x + dx, y: p.y + dy }, card }];
      }
    }
    return out;
  };

  const far = shot.metres >= SHOT.far;
  const usual = best(1, GOAL_POST_H, SHOT.clear, SHOT.air, true) ?? (far ? null : best(1, SHOT.least, SHOT.least, SHOT.ball, false));
  if (usual) return usual;
  // As far back as there is ground painted to fill the window with.
  const last = Math.max(l.view.w / PAINTED.w, l.view.h / PAINTED.h);
  for (const z of SHOT.sizes) {
    const size = z / l.zoom;
    const is = size < 1 && size > last ? best(size, GOAL_POST_H, SHOT.clear, SHOT.air, true) : null;
    if (is) return is;
  }
  // There, him and the goals, whatever they are behind.
  return best(last, GOAL_POST_H, SHOT.clear, 0, false) ?? { size: last, at: { x: all.x + all.w / 2, y: all.y + all.h / 2 }, card: cardSeats(l)[0]! };
}
