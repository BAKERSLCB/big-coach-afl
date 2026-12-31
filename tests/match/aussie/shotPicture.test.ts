// The picture of a set shot: that he and the goals are in it, on every screen, from before he turns to the
// last of the ball; and that it gets there and away again without a jump.
import { describe, expect, it } from 'vitest';
import { CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH } from '../../../src/match/aussie/ground';
import { AussieSim } from '../../../src/match/aussie/sim';
import type { AussieSnapshot, ShotView } from '../../../src/match/aussie/snapshot';
import { CAM, Camera } from '../../../src/match/aussie/view/camera';
import type { Spot } from '../../../src/match/aussie/view/contracts';
import { aussieLayout, BEHIND_POST_H, corners, FIGURE_HALF, FIGURE_PX, GOAL_POST_H, insideRect, NO_INSETS, PAINTED, toScreen, type AussieLayout, type Insets, type Rect, type Viewport } from '../../../src/match/aussie/view/layout';
import { toWorld } from '../../../src/match/aussie/view/project';
import { LOOK, shotCardAt, shotPicture } from '../../../src/match/aussie/view/shotPicture';
import { shotRoom, wordSpot } from '../../../src/match/aussie/view/hud/popups';
import { Stage } from '../../../src/match/aussie/view/stage';
import { densityFor } from '../../../src/world/viewport';
import { teams, ticksOf } from './match';

const NOTCH: Insets = { top: 0, right: 47, bottom: 21, left: 47 };
const screen = (vp: Viewport, dpr: number, safe: Insets = NO_INSETS): AussieLayout => aussieLayout(vp, safe, densityFor(dpr));
const nameOf = (l: AussieLayout): string => `${l.vp.w}x${l.vp.h} at ${l.density}`;
/** Every size the smoke check plays it at, the long way and upright, a notch, and the tallest and the shortest of the rest. */
const HELD = [
  screen({ w: 844, h: 340 }, 3), screen({ w: 852, h: 345 }, 3), screen({ w: 844, h: 300 }, 3), screen({ w: 844, h: 340 }, 3, NOTCH), screen({ w: 750, h: 319 }, 3),
  screen({ w: 844, h: 390 }, 3), screen({ w: 852, h: 300 }, 3), screen({ w: 360, h: 800 }, 3), screen({ w: 667, h: 375 }, 2), screen({ w: 852, h: 345 }, 1), screen({ w: 390, h: 780 }, 3), screen({ w: 375, h: 667 }, 2),
];

const onPage = (l: AussieLayout, w: Rect, x: number, y: number): { x: number; y: number } => toScreen(l, { x: w.x + w.w / 2, y: w.y + w.h / 2 }, { x, y }, l.view.w / w.w - 1);

/** One shot, and every tick of it from a moment before he marked it until the picture has left it. */
interface Take { seed: number; shot: ShotView; way: 1 | -1; through: number; ticks: { s: AussieSnapshot; ball: Spot; cutAt: number }[] }
/** Plays a match and keeps only its shots: a dozen whole ones would be a lot to hold. */
function takesOf(seed: number): Take[] {
  const sim = new AussieSim(teams.home, teams.away, seed);
  const stage = new Stage(sim.snapshot());
  const out: Take[] = [];
  const before: Take['ticks'] = [];
  let on: Take | null = null;
  while (!sim.finished) {
    sim.step();
    const s = sim.snapshot();
    stage.see(s);
    const now = { s, ball: { ...stage.lastBall }, cutAt: stage.cutAt };
    if (s.shot && on?.shot.start !== s.shot.start) out.push(on = { seed, shot: s.shot, way: s.attack[s.men[s.shot.by]!.side], through: Infinity, ticks: [...before] });
    if (on) {
      on.ticks.push(now);
      const his = s.shot || (s.ball.kind === 'air' && s.ball.what === 'shot' && s.ball.by === on.shot.by);
      if (!his && on.through === Infinity) on.through = s.tick;
      if (s.tick > on.through + CAM.linger + CAM.easeIn + 4) on = null;
    }
    before.push(now);
    if (before.length > 12) before.shift();
  }
  return out.filter((t) => t.through < Infinity);
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const kept = new Map<number, Take[]>();
const takes = (seed: number): Take[] => kept.get(seed) ?? kept.set(seed, takesOf(seed)).get(seed)!;
/** The windows of a shot, tick by tick, or between two of them. */
function film(l: AussieLayout, t: Take, each: (w: Rect, at: Take['ticks'][number], cam: Camera) => void, calm = false): void {
  const [first, ...rest] = t.ticks;
  const cam = new Camera(l, first!.s, first!.ball, calm);
  for (const at of rest) {
    cam.see(at.s, at.ball, at.cutAt);
    each(cam.frame(1, at.ball), at, cam);
  }
}
const within = (w: Rect, all: Rect): boolean => w.x >= all.x - 0.01 && w.y >= all.y - 0.01 && w.x + w.w <= all.x + all.w + 0.01 && w.y + w.h <= all.y + all.h + 0.01;
/** 45 as players say it. */
const FAR = 28;

describe('every set shot', { timeout: 60_000 }, () => {
  it('has him and both big posts in the picture from before he turns until the ball is through or not', () => {
    const wrong: string[] = [];
    let [n, far, back, ran] = [0, 0, 0, 0];
    const ways = new Set<string>();
    for (const seed of SEEDS) for (const t of takes(seed)) for (const l of HELD) {
      n++;
      if (t.shot.metres >= FAR) far++;
      if (shotPicture(l, t.shot, t.way).size < 1) back++;
      ways.add(`${t.way}/${t.ticks[12]!.s.clock!.quarter % 2}`);
      const up = t.shot.metres >= FAR ? GOAL_POST_H : 30;
      let off = false;
      film(l, t, (w, { s, ball }) => {
        const where = `${nameOf(l)}: seed ${seed}, tick ${s.tick}, ${Math.round(t.shot.metres)} m`;
        if (!within(w, PAINTED)) wrong.push(`${where}: past the paint`);
        if (s.tick < t.shot.start + LOOK.still || s.tick >= t.through) return;
        const seen = (x: number, y: number): boolean => insideRect(l.clear, onPage(l, w, x, y));
        const him = toWorld(s.men[t.shot.by]!.at.x, s.men[t.shot.by]!.at.y);
        // Once it is on its way he may run right off the side of a narrow one, and the goals matter more.
        if (!seen(him.x - 9, him.y - FIGURE_PX) || !seen(him.x + 9, him.y)) {
          if (s.shot) wrong.push(`${where}: lost him`);
          else off = true;
        }
        for (const side of [HALF_GOAL, -HALF_GOAL]) {
          const p = toWorld(t.way > 0 ? LENGTH : 0, CENTRE.y + side);
          if (!seen(p.x, p.y) || !seen(p.x, p.y - 30) || (s.shot && !seen(p.x, p.y - up))) wrong.push(`${where}: lost a post`);
        }
        if (!seen(ball.x, ball.ground - ball.height)) wrong.push(`${where}: lost the ball`);
      });
      if (off) ran++;
    }
    expect(wrong.slice(0, 6)).toEqual([]);
    // Enough of them, from both sorts of range, and at either end before and after they have changed over.
    expect(n / HELD.length).toBeGreaterThan(70);
    expect(far).toBeGreaterThan(200);
    expect(back).toBeGreaterThan(200);
    expect(ways.size).toBe(4);
    expect(ran / n).toBeLessThan(0.01);
  });

  it('stands dead still for the whole of the run-up, however long he looks at them', () => {
    for (const seed of SEEDS.slice(0, 4)) for (const t of takes(seed)) for (const l of HELD) {
      const seen = new Set<string>();
      film(l, t, (w, { s }) => {
        if (s.shot && s.tick >= t.shot.start + LOOK.still) seen.add(JSON.stringify(w));
      });
      expect(seen.size, `${nameOf(l)}: seed ${seed}, tick ${t.shot.start}`).toBe(1);
    }
  });

  it('stays as big as ever for the near ones a phone has room for, and is never bigger', () => {
    const l = screen({ w: 844, h: 390 }, 2);
    for (const seed of SEEDS) for (const t of takes(seed)) {
      const { size } = shotPicture(l, t.shot, t.way);
      expect(size).toBeLessThanOrEqual(1);
      if (t.shot.metres < FAR) expect(size, `seed ${seed}, tick ${t.shot.start}`).toBe(1);
    }
  });

  it('eases back and in again: no frame of it is a jump, and what is in both pictures is never out on the way', () => {
    const wrong: string[] = [];
    for (const seed of SEEDS.slice(0, 5)) for (const t of takes(seed)) for (const l of [HELD[0]!, screen({ w: 390, h: 780 }, 3), screen({ w: 667, h: 375 }, 2)]) {
      const [first, ...rest] = t.ticks;
      const stage = new Stage(first!.s);
      const cam = new Camera(l, first!.s, first!.ball);
      let was: Rect | null = null;
      let prev = first!;
      for (const at of rest) {
        stage.see(at.s);
        cam.see(at.s, at.ball, at.cutAt);
        for (const k of [0, 0.25, 0.5, 0.75]) {
          stage.update(prev.s, at.s, k);
          const w = cam.frame(k, stage.ball);
          // Back or in, by no more than this much of itself in a quarter of a tick; and no edge of it further than this across the glass.
          if (was && (Math.abs(w.w / was.w - 1) > 0.02 || Math.max(Math.abs(w.x - was.x), Math.abs(w.y - was.y), Math.abs(w.x + w.w - was.x - was.w), Math.abs(w.y + w.h - was.y - was.h)) > l.view.w * 0.045) && at.cutAt !== at.s.tick && prev.cutAt !== prev.s.tick) wrong.push(`${nameOf(l)}: seed ${seed}, tick ${at.s.tick} and ${k}: ${was.w.toFixed(0)} to ${w.w.toFixed(0)}`);
          if (w.w < l.view.w - 0.01) wrong.push(`${nameOf(l)}: seed ${seed}, tick ${at.s.tick}: too close`);
          was = w;
        }
        prev = at;
      }
      if (Math.abs(was!.w - l.view.w) > 0.01) wrong.push(`${nameOf(l)}: seed ${seed}, tick ${t.shot.start}: never came back`);
    }
    expect(wrong.slice(0, 6)).toEqual([]);
  });

  it('is there at once and gone at once for somebody who has asked for less motion', () => {
    const l = HELD[0]!;
    let cuts = 0;
    for (const t of takes(1)) {
      const { size } = shotPicture(l, t.shot, t.way);
      const sizes = new Set<number>();
      film(l, t, (_, __, cam) => {
        sizes.add(cam.size);
        expect(cam.easing).toBe(false);
      }, true);
      expect([...sizes].sort()).toEqual([...new Set([size, 1])].sort());
      if (size < 1) cuts++;
    }
    expect(cuts).toBeGreaterThan(1);
  });

  it('has him and the goals in when the phone is turned while he is lining up', () => {
    const [wide, tall] = [screen({ w: 844, h: 390 }, 3), screen({ w: 390, h: 844 }, 3)];
    for (const t of takes(1)) for (const [l, to] of [[wide, tall], [tall, wide]] as const) {
      const at = t.ticks.findIndex(({ s }) => s.tick === t.shot.start + LOOK.card + 4);
      const cam = new Camera(l, t.ticks[0]!.s, t.ticks[0]!.ball);
      for (const { s, ball, cutAt } of t.ticks.slice(1, at + 1)) cam.see(s, ball, cutAt);
      const { s, ball } = t.ticks[at]!;
      cam.relayout(to, s, ball);
      const w = cam.frame(1, ball);
      const him = toWorld(s.men[t.shot.by]!.at.x, s.men[t.shot.by]!.at.y);
      expect(insideRect(to.clear, onPage(to, w, him.x, him.y))).toBe(true);
      for (const side of [HALF_GOAL, -HALF_GOAL]) {
        const p = toWorld(t.way > 0 ? LENGTH : 0, CENTRE.y + side);
        expect(insideRect(to.clear, onPage(to, w, p.x, p.y))).toBe(true);
      }
    }
  });
});

describe('a set shot with the siren going', { timeout: 30_000 }, () => {
  it('is watched to the end, and then lets go: the middle of the ground is the picture before the next quarter', () => {
    let after = 0;
    for (const seed of [1, 2, 4]) {
      const all = ticksOf(seed);
      expect(all.some((s) => s.shot && s.events.some((e) => e.kind === 'time'))).toBe(true);
      for (const l of [HELD[0]!, screen({ w: 390, h: 780 }, 3)]) {
        const stage = new Stage(all[0]!);
        const cam = new Camera(l, all[0]!, stage.lastBall);
        for (const s of all.slice(1)) {
          stage.see(s);
          cam.see(s, stage.lastBall, stage.cutAt);
          if (!s.events.some((e) => e.kind === 'quarter-start')) continue;
          const c = toWorld(CENTRE.x, CENTRE.y);
          const w = cam.frame(1, stage.lastBall);
          expect(w.w).toBe(l.view.w);
          expect(insideRect(l.clear, onPage(l, w, c.x, c.y), 40), `seed ${seed}, tick ${s.tick}`).toBe(true);
          after++;
        }
      }
    }
    expect(after).toBe(18);
  });
});

const over = (a: Rect, b: Rect): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

describe('the word for a siren while somebody has his kick', { timeout: 30_000 }, () => {
  it('is on neither him nor the goals he is looking at, nor his card or the buttons', () => {
    const wrong: string[] = [];
    let n = 0;
    for (const seed of SEEDS) for (const t of takes(seed)) for (const l of HELD) film(l, t, (window, { s }) => {
      const p = s.events.find((e) => e.kind === 'time');
      if (!p || !s.shot) return;
      n++;
      const f = { layout: l, window };
      const k = l.field.w / window.w;
      const [him, foot] = [toWorld(s.men[s.shot.by]!.at.x, s.men[s.shot.by]!.at.y), toWorld(t.way > 0 ? LENGTH : 0, CENTRE.y)];
      const [boots, goals] = [onPage(l, window, him.x, him.y), onPage(l, window, foot.x, foot.y)];
      const body: Rect = { x: boots.x - FIGURE_HALF * k, y: boots.y - FIGURE_PX * k, w: 2 * FIGURE_HALF * k, h: FIGURE_PX * k };
      // As big as hud.css can make it.
      const font = l.orientation === 'portrait' ? Math.min(66, 0.12 * l.vp.w) : Math.min(66, Math.max(40, 0.15 * l.vp.h));
      const word = wordSpot(l, { w: Math.max(font * 3.3, 180), h: font + 38 }, [body], [], shotRoom(f, s));
      const card = shotCardAt(l, s);
      const mouth: Rect = { x: goals.x - 32 * k, y: goals.y - 30 * k, w: 64 * k, h: 40 * k };
      for (const [what, r] of [['him', body], ['the goals', mouth], ...(card ? [['his card', card] as const] : []), ...corners(l).map((c) => ['a button', c] as const)] as const) {
        if (over(word, r) > 0.02 * r.w * r.h) wrong.push(`${nameOf(l)}: seed ${seed}, tick ${s.tick}: on ${what}, ${Math.round((100 * over(word, r)) / (r.w * r.h))}%`);
      }
    });
    expect(n).toBeGreaterThan(40);
    expect(wrong).toEqual([]);
  });
});

describe('a set shot, with the card up', { timeout: 15000 }, () => {
  it.each([1, 3, 45])('never has him under anything, nor the goals under the card, from the walk back to the kick: seed %i', (seed) => {
    for (const l of HELD) {
      const name = `${l.vp.w}x${l.vp.h} at ${l.density}`;
      let ticks = 0;
      let out = 0;
      for (const t of takes(seed)) film(l, t, (w, { s }) => {
        const card = shotCardAt(l, s);
        if (!s.shot || !card) return;
        ticks++;
        const him = toWorld(s.men[s.shot.by]!.at.x, s.men[s.shot.by]!.at.y);
        const p = onPage(l, w, him.x - FIGURE_HALF, him.y - FIGURE_PX);
        const k = l.field.w / w.w;
        const box: Rect = { x: p.x, y: p.y, w: 2 * FIGURE_HALF * k, h: FIGURE_PX * k };
        const covered = [...corners(l), card].reduce((sum, c) => sum + over(box, c), 0) / (box.w * box.h);
        // An elbow behind the edge of a button is one thing. Losing him is another.
        expect(covered, `${name}: tick ${s.tick}`).toBeLessThanOrEqual(0.25);
        if (!insideRect(l.clear, p) || !insideRect(l.clear, { x: p.x + box.w, y: p.y + box.h })) out++;
        const [a, b] = [HALF_GOAL, -HALF_GOAL].map((off) => toWorld(s.attack[s.men[s.shot!.by]!.side] > 0 ? LENGTH : 0, CENTRE.y + off)).map((q) => onPage(l, w, q.x, q.y)).sort((q, r) => q.x - r.x) as [Rect, Rect];
        const goals: Rect = { x: a.x, y: Math.min(a.y, b.y) - 44 * k, w: b.x - a.x, h: Math.abs(a.y - b.y) + 44 * k };
        expect(over(goals, card) / (goals.w * goals.h), `${name}: the goals, tick ${s.tick}`).toBeLessThanOrEqual(0.2);
      });
      expect(ticks, name).toBeGreaterThan(100);
      expect(out / ticks, name).toBeLessThan(0.1);
    }
  });
});

describe('the goals he is kicking at', { timeout: 30000 }, () => {
  const MATCHES = [395, 45, 1, 7];
  const FOUR: readonly (readonly [off: number, up: number])[] = [[HALF_GOAL, GOAL_POST_H], [-HALF_GOAL, GOAL_POST_H], [HALF_MOUTH, BEHIND_POST_H], [-HALF_MOUTH, BEHIND_POST_H]];
  /** The share of a post, grass to top, that `is` true of. */
  const along = (l: AussieLayout, w: Rect, way: 1 | -1, [off, up]: readonly [number, number], is: (p: Pick<Rect, 'x' | 'y'>) => boolean): number => {
    const at = toWorld(way > 0 ? LENGTH : 0, CENTRE.y + off);
    let n = 0;
    for (let i = 0; i < 24; i++) if (is(onPage(l, w, at.x, at.y - (up * (i + 0.5)) / 24))) n++;
    return n / 24;
  };
  /** What `of` says of each tick of each shot with the card up, shot by shot. */
  const eachShot = (l: AussieLayout, of: (w: Rect, way: 1 | -1, card: Rect) => number): number[][] => {
    const out: number[][] = [];
    for (const seed of MATCHES) for (const t of takes(seed)) {
      const ticks: number[] = [];
      film(l, t, (w, { s }) => {
        const card = shotCardAt(l, s);
        if (card) ticks.push(of(w, t.way, card));
      });
      out.push(ticks);
    }
    return out;
  };

  it('puts the card on none of the four posts, wherever another corner will do', () => {
    const worst = HELD.flatMap((l) => eachShot(l, (w, way, card) => Math.max(...FOUR.map((post) => along(l, w, way, post, (p) => insideRect(card, p))))).map((ticks) => Math.max(...ticks)));
    expect(worst.length).toBeGreaterThan(120);
    // It was about one in thirteen before the point posts counted; what is left has a man or a button in every other corner.
    expect(worst.filter((v) => v > 0.25).length / worst.length).toBeLessThan(0.055);
  });

  it('has half of the big posts or more in with him as he kicks, more often than not', () => {
    // A phone on its side shows 229 world px and a big post is 118 of them, so from 30 m out at the far end they cannot both be whole.
    const l = HELD[0]!;
    const last = eachShot(l, (w, way, card) => {
      const open = (p: Pick<Rect, 'x' | 'y'>): boolean => insideRect(l.clear, p) && ![...corners(l), card].some((r) => insideRect(r, p));
      return (along(l, w, way, FOUR[0]!, open) + along(l, w, way, FOUR[1]!, open)) / 2;
    }).map((ticks) => ticks[ticks.length - 1]!);
    expect(last.length).toBeGreaterThan(12);
    expect(last.filter((v) => v >= 0.5).length / last.length).toBeGreaterThan(0.6);
  });
});

