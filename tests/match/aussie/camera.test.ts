import { describe, expect, it } from 'vitest';
import { CENTRE, HALF_GOAL } from '../../../src/match/aussie/ground';
import { goingTo, type AussieSnapshot } from '../../../src/match/aussie/snapshot';
import { CAM, Camera, lookingAtGoals } from '../../../src/match/aussie/view/camera';
import { aussieLayout, corners, FIGURE_PX, GROUND, insideRect, NO_INSETS, toScreen, type AussieLayout, type Insets, type Rect, type Viewport } from '../../../src/match/aussie/view/layout';
import type { Spot } from '../../../src/match/aussie/view/contracts';
import { toWorld } from '../../../src/match/aussie/view/project';
import { Stage } from '../../../src/match/aussie/view/stage';
import { densityFor } from '../../../src/world/viewport';
import { ticksOf } from './match';

const NOTCH: Insets = { top: 0, right: 47, bottom: 21, left: 47 };
const screen = (vp: Viewport, dpr: number, safe: Insets = NO_INSETS): AussieLayout => aussieLayout(vp, safe, densityFor(dpr));
const SEEDS = [1, 2, 3, 44];
/** `drop`: % of kicks with the drop in the picture 0.4 s after the boot, at least. `under`: % of live ticks with the ball or the drop under a corner, at most. `goals`: % of set shots with all four posts seen to their tops. */
interface Case { name: string; l: AussieLayout; drop: number; under: number; goals: number }
const SCREENS: Case[] = [
  { name: '844x390 at 3', l: screen({ w: 844, h: 390 }, 3), drop: 98, under: 1, goals: 100 },
  { name: '844x340 at 3', l: screen({ w: 844, h: 340 }, 3), drop: 95, under: 2, goals: 100 },
  { name: '750x369 clear at 3', l: screen({ w: 844, h: 390 }, 3, NOTCH), drop: 96, under: 2, goals: 100 },
  { name: '750x319 clear at 3', l: screen({ w: 844, h: 340 }, 3, NOTCH), drop: 93, under: 2, goals: 100 },
  { name: '800x360 at 3', l: screen({ w: 800, h: 360 }, 3), drop: 96, under: 2, goals: 100 },
  { name: '667x375 at 2', l: screen({ w: 667, h: 375 }, 2), drop: 98, under: 1, goals: 100 },
  { name: '844x390 at 2', l: screen({ w: 844, h: 390 }, 2), drop: 98, under: 1, goals: 100 },
  { name: '844x390 at 2.625', l: screen({ w: 844, h: 390 }, 2.625), drop: 96, under: 2, goals: 100 },
  // The least there is: a short window, both ears and a home bar. Two of the posts, then.
  { name: '750x319 clear at 2.625', l: screen({ w: 844, h: 340 }, 2.625, NOTCH), drop: 85, under: 2, goals: 0 },
];

/** What the stage tells the camera at every tick, played once for each match however many screens watch it. */
interface Seen { ball: Spot; cutAt: number }
const played = new Map<number, Seen[]>();
function staged(seed: number): Seen[] {
  let out = played.get(seed);
  if (!out) {
    const all = ticksOf(seed);
    const stage = new Stage(all[0]!);
    out = all.map((s) => {
      stage.see(s);
      return { ball: { ...stage.lastBall }, cutAt: stage.cutAt };
    });
    played.set(seed, out);
  }
  return out;
}
/** Plays a match through the camera, handing over every tick's window. */
function watch(l: AussieLayout, seed: number, each: (s: AussieSnapshot, w: Rect, ball: Spot, cam: Camera, prev: AussieSnapshot) => void, to = Infinity): Camera {
  const all = ticksOf(seed);
  const seen = staged(seed);
  const cam = new Camera(l, all[0]!, seen[0]!.ball);
  for (let i = 1; i < all.length && i <= to; i++) {
    const { ball, cutAt } = seen[i]!;
    cam.see(all[i]!, ball, cutAt);
    each(all[i]!, cam.frame(1, ball), ball, cam, all[i - 1]!);
  }
  return cam;
}
const onPage = (l: AussieLayout, w: Rect, x: number, y: number): { x: number; y: number } => toScreen(l, { x: w.x + w.w / 2, y: w.y + w.h / 2 }, { x, y }, l.view.w / w.w - 1);
/** The posts at one end, and how many of the four can be seen from the grass to the top. */
const posts = (l: AussieLayout, w: Rect, way: 1 | -1): number => [[HALF_GOAL, CAM.goalPost], [-HALF_GOAL, CAM.goalPost], [HALF_GOAL * 3, CAM.behindPost], [-HALF_GOAL * 3, CAM.behindPost]].filter(([off, up]) => {
  const p = toWorld(way > 0 ? 100 : 0, CENTRE.y + off!);
  return insideRect(l.clear, onPage(l, w, p.x, p.y)) && insideRect(l.clear, onPage(l, w, p.x, p.y - up!));
}).length;

describe.each(SCREENS)('the camera at $name', ({ l, drop, under, goals }) => {
  it('has the ball always, the drop early, men round it, nothing important under a corner and the goals before a set shot', () => {
    const wrong: string[] = [];
    let live = 0;
    let hidden = 0;
    let kicks = 0;
    let late = 0;
    let near = 0;
    let nearSeen = 0;
    let shots = 0;
    let shown = 0;
    let away = 0;
    const speeds: number[] = [];
    for (const seed of SEEDS) {
      let was: Rect | null = null;
      let seenAll = 0;
      watch(l, seed, (s, w, b, cam, prev) => {
        const at = onPage(l, w, b.x, b.ground - b.height);
        const to = goingTo(s);
        const d = to && toWorld(to.x, to.y);
        if (w.x < GROUND.x - 1 || w.y < GROUND.y - 1 || w.x + w.w > GROUND.x + GROUND.w + 1 || w.y + w.h > GROUND.y + GROUND.h + 1) wrong.push(`${seed}:${s.tick} off the ground`);
        if (w.w !== l.view.w) wrong.push(`${seed}:${s.tick} zoomed`);
        if (was && cam.cutAt !== s.tick) speeds.push(Math.hypot(w.x - was.x, w.y - was.y) * l.artPx * 20);
        // Cuts are for a ball that has turned up somewhere else, which is between passages.
        if (cam.cutAt === s.tick && s.phase !== 'set-up') wrong.push(`${seed}:${s.tick} cut in play`);
        was = w;
        if (s.phase === 'play') {
          live++;
          const in_ = insideRect(l.clear, at);
          if (!in_ && s.shot) away++;
          else if (!in_) wrong.push(`${seed}:${s.tick} lost the ball ${s.ball.kind}`);
          const page = d && onPage(l, w, d.x, d.y);
          if (corners(l).some((c) => insideRect(c, at) || (page && insideRect(c, page)))) hidden++;
          if (!s.shot) for (const m of s.men) {
            const p = toWorld(m.at.x, m.at.y);
            if (Math.hypot(p.x - b.x, (p.y - b.ground) * 2) > 120 * Math.SQRT2) continue;
            near++;
            if (insideRect(l.clear, onPage(l, w, p.x, p.y - FIGURE_PX / 2))) nearSeen++;
          }
        }
        if (d && s.ball.kind === 'air' && s.tick === s.ball.t0 + 8) {
          kicks++;
          if (!insideRect(l.clear, onPage(l, w, d.x, d.y), 5) || !insideRect(l.clear, onPage(l, w, d.x, d.y - 18))) late++;
        }
        if (s.shot) seenAll = Math.max(prev.shot ? seenAll : 0, posts(l, w, s.attack[s.men[s.shot.by]!.side]));
        else if (prev.shot) {
          shots++;
          expect(seenAll, `${seed}:${s.tick}`).toBeGreaterThanOrEqual(2);
          if (seenAll === 4) shown++;
        }
      });
    }
    expect(wrong.slice(0, 6)).toEqual([]);
    expect(kicks).toBeGreaterThan(200);
    expect(100 * (1 - late / kicks)).toBeGreaterThanOrEqual(drop);
    expect((100 * hidden) / live).toBeLessThanOrEqual(under);
    expect((100 * nearSeen) / near).toBeGreaterThan(95);
    expect(shots).toBeGreaterThan(15);
    expect((100 * shown) / shots).toBeGreaterThanOrEqual(goals);
    // It leaves the kicker only to show the goals, for a moment, with the ball dead in his hands.
    expect((100 * away) / live).toBeLessThan(2.5);
    speeds.sort((x, y) => x - y);
    expect(speeds[Math.floor(speeds.length * 0.95)]!).toBeLessThan(480);
  }, 15000);
});

describe('the camera between ticks', { timeout: 15000 }, () => {
  const { l } = SCREENS[3]!;
  it('keeps the ball in the picture however far it leans, and never swings', () => {
    const all = ticksOf(2);
    const stage = new Stage(all[0]!);
    const cam = new Camera(l, all[0]!, stage.lastBall);
    const wrong: string[] = [];
    let was: Rect | null = null;
    for (let i = 1; i < all.length; i++) {
      const [prev, cur] = [all[i - 1]!, all[i]!];
      stage.see(cur);
      cam.see(cur, stage.lastBall, stage.cutAt);
      for (const k of [0, 0.5]) {
        stage.update(prev, cur, k);
        const { ball } = stage;
        const lean = cam.frame(k, ball, 0.2, toWorld(CENTRE.x, CENTRE.y));
        if (prev.phase === 'play' && !prev.shot && !cur.shot && !insideRect(l.clear, onPage(l, lean, ball.x, ball.ground - ball.height), 4)) wrong.push(`tick ${prev.tick} ${prev.ball.kind}`);
        const flat = cam.frame(k, ball);
        // A twentieth of the screen in half a tick is as hard as it ever moves.
        if (was && !(stage.cutAt === prev.tick && k === 0) && Math.hypot(flat.x - was.x, flat.y - was.y) > l.view.w * 0.05) wrong.push(`tick ${prev.tick} swung ${Math.hypot(flat.x - was.x, flat.y - was.y).toFixed(0)}`);
        was = flat;
      }
    }
    expect(wrong.slice(0, 8)).toEqual([]);
  });

  it('finds the same view for the same tick every time', () => {
    for (const t of [200, 905, 1700]) expect(watch(l, 2, () => undefined, t).view(0.4)).toEqual(watch(l, 2, () => undefined, t).view(0.4));
  });

  it('goes to the goals, back to the kicker, and then after the ball', () => {
    const all = ticksOf(44);
    // From far enough out that they do not all fit.
    const from = all.findIndex((s, i) => s.shot && s.shot.metres > 26 && !all[i - 1]!.shot);
    const { shot } = all[from]!;
    let looked = -1;
    let back = false;
    let last = -1;
    watch(l, 44, (s, w) => {
      if (s.tick < shot!.start || s.tick > shot!.leaves + 12) return;
      const way = s.attack[all[from]!.men[shot!.by]!.side];
      if (lookingAtGoals(s) && posts(l, w, way) === 4) looked = s.tick;
      const k = toWorld(s.men[shot!.by]!.at.x, s.men[shot!.by]!.at.y);
      const kicker = insideRect(l.clear, onPage(l, w, k.x, k.y)) && insideRect(l.clear, onPage(l, w, k.x, k.y - FIGURE_PX));
      if (s.tick === shot!.leaves - 20) back = kicker;
      const d = goingTo(s);
      if (d && last < 0 && insideRect(l.clear, onPage(l, w, toWorld(d.x, d.y).x, toWorld(d.x, d.y).y))) last = s.tick;
    });
    expect(looked).toBeGreaterThan(shot!.start);
    expect(looked).toBeLessThan(shot!.leaves - 40);
    expect(back).toBe(true);
    expect(last - shot!.leaves).toBeLessThanOrEqual(8);
  });

  it('makes way for the cards in good time, not in a jump', () => {
    const all = ticksOf(1);
    const at = all.findIndex((s, i) => i > 400 && s.phase === 'set-up') + 10;
    const stage = new Stage(all[0]!);
    const cam = new Camera(l, all[0]!, stage.lastBall);
    const plain = new Camera(l, all[0]!, stage.lastBall);
    for (let i = 1; i < at + 14; i++) {
      stage.see(all[i]!);
      if (i === at) cam.cover = 120;
      for (const c of [cam, plain]) c.see(all[i]!, stage.lastBall, stage.cutAt);
      if (i === at) expect(cam.footAt(1)).toBeLessThan(40);
    }
    expect(cam.footAt(1)).toBe(120);
    expect(cam.view(1).y).toBeGreaterThan(plain.view(1).y + 12);
  });

  it('takes a turned phone in its stride', () => {
    const all = ticksOf(1);
    const cam = watch(l, 1, () => undefined, 600);
    const stage = new Stage(all[600]!);
    cam.relayout(screen({ w: 390, h: 844 }, 2, { top: 47, right: 0, bottom: 34, left: 0 }), all[600]!, stage.lastBall);
    const w = cam.frame(1, stage.ball);
    expect(Number.isFinite(w.x + w.y)).toBe(true);
    expect(insideRect(w, { x: stage.ball.x, y: stage.ball.ground - stage.ball.height })).toBe(true);
  });
});
