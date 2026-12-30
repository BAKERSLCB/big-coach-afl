// src/match/aussie/view/camera.ts — where the window looks. In this game the contest under the ball is
// the match, so on a kick the drop comes first: it is in the picture before the ball is half way there.
// With a man running, him and the grass he is running into; at a set shot the goals, then the kicker,
// then the ball; after a goal the posts and then the man who kicked it.
//
// It never zooms to fit one more man in: what will not fit is left out, least important first. It moves
// by the tick on a spring with no wobble in it, and the picture reads between two ticks, so a seek or a
// pause finds the same view. It keeps the ball and the drop out from under the map and the buttons, and
// it cuts only when the ball turns up somewhere else altogether.
import { TICK_S } from '../../core/engine';
import { dist, type Vec } from '../../core/vec';
import { CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH, WIDTH } from '../ground';
import { goingTo, type AussieSnapshot, type ManView } from '../snapshot';
import type { CameraApi, Spot } from './contracts';
import { corners, FIGURE_HALF, FIGURE_PX, GROUND, windowAt, type AussieLayout, type Point, type Rect } from './layout';
import { toField, toWorld } from './project';

/** World px, seconds and metres. */
export const CAM = {
  /** Air round whatever is framed; the least the ball is let near an edge, and that with a kick to fit in. */
  pad: 16, ball: 30, ballUp: 18,
  /** How hard the spring pulls, per second: walking back, at the bounce, with a carrier, on a loose ball, a handball, a kick, lining one up, after it. */
  reset: 3.4, bounce: 5, carry: 5, loose: 6, handball: 5, kick: 8, setShot: 4.2, dead: 3.4,
  /** How much of the room left over it uses to stay where it is rather than put everything in the middle, 0 to 1. */
  stay: 0.8,
  /** How far ahead of a carrier it looks: metres toward goal, and seconds of his run; and how much more grass up the ground if there is room. */
  aheadM: 4, aheadS: 0.8, onM: 16,
  /** Men round a carrier, a loose ball and a drop that belong in the picture, metres. */
  roundHim: 10, roundIt: 9, roundDrop: 8,
  /** How far out the goals come into it for a man running at them, metres. */
  goalsFrom: 30,
  /** Room over the drop for a man off the ground with his arms up. */
  leap: 74,
  /** The posts as they are drawn, soles to top. */
  goalPost: 118, behindPost: 76,
  /** Set shot, ticks: he has marked it, then the goals are shown, then it comes back to him. */
  lookFrom: 9, lookFor: 25,
  /** After a goal, ticks: the posts and the man in the white coat, then whoever kicked it. */
  signal: 30,
  /** The middle of the window stays this far in from the ends and the sides, metres, so the picture is of the ground; and the ends again when the goals are the subject. */
  inX: 13, inY: 10, inGoal: -4,
  /** How fast it makes way for the cards, CSS px a tick. */
  foot: 14,
  /** Air between the ball or the drop and a corner it is kept out from under. */
  corner: 7,
} as const;
/** Half the drop's ring, world px. */
const DROP = { x: 24, y: 13 } as const;
/** Longest gap in the ticks that is still played through rather than started again. */
const GAP = 12;

/** A box that must hold some things and stretches toward others as far as the window allows. */
class Frame {
  x0 = Infinity;
  x1 = -Infinity;
  y0 = Infinity;
  y1 = -Infinity;
  /** The goals are the subject, so the window may look past the end of the ground. */
  goals = false;
  constructor(readonly w: number, readonly h: number) {}

  hold(x: number, y: number, up = 0, half = 0): void {
    this.x0 = Math.min(this.x0, x - half);
    this.x1 = Math.max(this.x1, x + half);
    this.y0 = Math.min(this.y0, y - up);
    this.y1 = Math.max(this.y1, y);
  }
  toward(x: number, y: number, up = 0, half = 0): void {
    if (this.x0 > this.x1) return this.hold(x, y, up, half);
    if (x - half < this.x0) this.x0 = Math.max(x - half, Math.min(this.x0, this.x1 - this.w));
    if (x + half > this.x1) this.x1 = Math.min(x + half, Math.max(this.x1, this.x0 + this.w));
    if (y - up < this.y0) this.y0 = Math.max(y - up, Math.min(this.y0, this.y1 - this.h));
    if (y > this.y1) this.y1 = Math.min(y, Math.max(this.y1, this.y0 + this.h));
  }
  man(at: Vec, up: number = FIGURE_PX + 8): void {
    const p = toWorld(at.x, at.y);
    this.toward(p.x, p.y + 5, up, FIGURE_HALF);
  }
  men(all: readonly ManView[]): void {
    for (const m of all) this.man(m.at);
  }
  /** The posts at the end `way` leads to: the two that matter to their tops, then the outside pair. */
  mouth(way: 1 | -1): void {
    const x = way > 0 ? LENGTH : 0;
    this.goals = true;
    for (const [off, up] of [[HALF_GOAL, CAM.goalPost], [HALF_MOUTH, CAM.behindPost]] as const) {
      for (const s of [-1, 1]) {
        const p = toWorld(x, CENTRE.y + s * off);
        this.toward(p.x, p.y + 2, up + 2, 6);
      }
    }
  }
}

/** `foot`: how much of the cover the picture has made way for, CSS px. `away`: it has left the ball on purpose, and is not dragged back to it but comes back. */
interface Place { x: number; y: number; vx: number; vy: number; foot: number; away: boolean }

const near = (v: number, c: number, room: number): number => Math.max(c - room, Math.min(c + room, v));
const isKick = (s: AussieSnapshot): boolean => goingTo(s) !== null;
const byRange = (men: readonly ManView[], from: Vec): ManView[] => [...men].sort((a, b) => dist(a.at, from) - dist(b.at, from) || a.id - b.id);

/** Lining one up, and the picture is on the goals. */
export const lookingAtGoals = (s: AussieSnapshot): boolean => {
  const age = s.shot ? s.tick - s.shot.start : -1;
  return age >= CAM.lookFrom && age < CAM.lookFrom + CAM.lookFor;
};
/** It has been kicked, everybody has seen the signal, and the picture goes to the man who kicked it. */
const cheering = (s: AussieSnapshot): ManView | null =>
  (s.phase === 'dead' || s.phase === 'over') && s.tick - s.phaseAt >= CAM.signal ? (s.men.find((m) => m.act?.kind === 'cheer') ?? null) : null;

export class Camera implements CameraApi {
  cover = 0;
  /** The tick of the last cut: the picture changes at once on it. */
  cutAt = -Infinity;
  private a: Place;
  private b: Place;
  private at: number;

  constructor(private l: AussieLayout, s: AussieSnapshot, ball: Readonly<Spot>) {
    this.a = this.b = this.start(s, ball);
    this.at = s.tick;
  }

  /** A turned phone or a new density: the same view, in the new window. */
  relayout(l: AussieLayout, s: AussieSnapshot, ball: Readonly<Spot>): void {
    this.l = l;
    this.a = this.b = this.start(s, ball);
    this.at = s.tick;
  }

  /** Take the next tick, after the stage has: `ball` is where that has it drawn (`stage.lastBall`), `cutAt` its last cut. Out of order it starts again. */
  see(s: AussieSnapshot, ball: Readonly<Spot>, cutAt = -Infinity): void {
    const gap = s.tick - this.at;
    if (gap === 0) return;
    this.at = s.tick;
    this.a = this.b;
    if (gap < 0 || gap > GAP || cutAt === s.tick) {
      this.cutAt = s.tick;
      this.b = this.start(s, ball);
      if (gap < 0 || gap > GAP) this.a = this.b;
      return;
    }
    const was = this.b;
    const foot = near(this.cover, was.foot, CAM.foot * gap);
    const to = this.target(s, ball, foot, was);
    const k = pull(s);
    let p: Place = { ...was, foot };
    for (let i = 0; i < gap; i++) p = spring(p, to, k, TICK_S);
    const free = lookingAtGoals(s) || cheering(s) !== null;
    const kept = free ? this.onGround(p) : this.keep(p, ball, foot, isKick(s) ? CAM.ballUp : CAM.ball, was.away ? was : null);
    const away = free || (was.away && !this.holds(kept, ball, foot));
    // Pushed along by the ball, it keeps that way on: the spring does not start again from rest.
    this.b = {
      x: kept.x, y: kept.y, foot, away,
      vx: kept.x === p.x ? p.vx : (kept.x - was.x) / (gap * TICK_S), vy: kept.y === p.y ? p.vy : (kept.y - was.y) / (gap * TICK_S),
    };
  }

  /** How much of the foot of the picture it is keeping clear of at `alpha`, CSS px. */
  footAt(alpha: number): number {
    return alpha >= 1 ? this.b.foot : this.a.foot + (this.b.foot - this.a.foot) * Math.max(0, alpha);
  }

  /** The middle of the window `alpha` of the way through the tick. A cut waits for the end of it, as the men and the ball do. */
  view(alpha: number): Point {
    if (alpha >= 1 || this.a === this.b) return { x: this.b.x, y: this.b.y };
    if (this.cutAt === this.at) return { x: this.a.x, y: this.a.y };
    return { x: this.a.x + (this.b.x - this.a.x) * alpha, y: this.a.y + (this.b.y - this.a.y) * alpha };
  }

  /** The window to draw this frame: leaning in on `focus` by `lean`, with the ball as drawn inside it whatever that does. */
  frame(alpha: number, ball: Readonly<Spot>, lean = 0, focus?: Point): Rect {
    const c = this.view(alpha);
    if (lean > 0 && focus) {
      const w = Math.min(1, lean * 1.6);
      c.x += (focus.x - c.x) * w;
      c.y += (focus.y - c.y) * w;
    }
    const cut = alpha < 1 && this.cutAt === this.at;
    const away = this.b.away || this.a.away;
    return windowAt(this.l, away || cut ? this.onGround(c, lean) : this.keep(c, ball, this.footAt(alpha), 14, null, lean), lean);
  }

  private start(s: AussieSnapshot, ball: Readonly<Spot>): Place {
    const away = lookingAtGoals(s) || cheering(s) !== null;
    const to = this.target(s, ball, this.cover);
    return { ...(away ? this.onGround(to) : this.keep(to, ball, this.cover, isKick(s) ? CAM.ballUp : CAM.ball)), vx: 0, vy: 0, foot: this.cover, away };
  }

  /** The window less what covers it, world px: how big, and how far its middle is from the window's own. */
  private open(cover: number, lean = 0): { w: number; h: number; dx: number; dy: number } {
    const { l } = this;
    const k = l.artPx * (1 + lean);
    const foot = Math.min(Math.max(cover, 0), l.clear.h * 0.6) + l.safe.bottom;
    return {
      w: l.clear.w / k, h: (l.field.h - foot) / k,
      dx: (l.clear.x + l.clear.w / 2 - l.field.x - l.field.w / 2) / k, dy: -foot / 2 / k,
    };
  }

  /** Where it wants its middle: of all the places that show what matters, one near `from`, where it is. */
  target(s: AussieSnapshot, ball: Readonly<Spot>, cover = this.cover, from: Point | null = null): Point {
    const o = this.open(cover);
    const f = new Frame(o.w - 2 * CAM.pad, o.h - 2 * CAM.pad);
    compose(f, s, ball);
    // The middle of what can be seen stays well inside the boundary: a frame full of car park is a frame of nobody.
    const inX = f.goals ? CAM.inGoal : CAM.inX;
    const mid = { x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2 };
    if (from) {
      mid.x = near(from.x + o.dx, mid.x, CAM.stay * Math.max(0, f.w - (f.x1 - f.x0)) / 2);
      mid.y = near(from.y + o.dy, mid.y, CAM.stay * Math.max(0, f.h - (f.y1 - f.y0)) / 2);
    }
    const g = toField(mid.x, mid.y);
    const gx = (g.x - CENTRE.x) / (LENGTH / 2 - inX);
    const gy = (g.y - CENTRE.y) / (WIDTH / 2 - CAM.inY);
    const out = Math.max(1, Math.sqrt(gx * gx + gy * gy));
    const on = toWorld(CENTRE.x + (g.x - CENTRE.x) / out, CENTRE.y + (g.y - CENTRE.y) / out);
    const to = this.onGround({ x: on.x - o.dx, y: on.y - o.dy });
    return lookingAtGoals(s) || cheering(s) ? to : this.dodge(this.keep(to, ball, cover, isKick(s) ? CAM.ballUp : CAM.ball), s, ball, cover);
  }

  /** Never past the edge of what is painted. */
  private onGround(p: Point, lean = 0): Point {
    const w = this.l.view.w / (1 + lean);
    const h = this.l.view.h / (1 + lean);
    return {
      x: near(p.x, GROUND.x + GROUND.w / 2, Math.max(0, (GROUND.w - w) / 2)),
      y: near(p.y, GROUND.y + GROUND.h / 2, Math.max(0, (GROUND.h - h) / 2)),
    };
  }

  /** On the ground, then with the ball in: the ball has the last word. `from`: the window was away from it, and is let come back no faster than it was coming. */
  private keep(p: Point, ball: Readonly<Spot>, cover: number, room: number, from: Point | null = null, lean = 0): Point {
    const o = this.open(cover, lean);
    const on = this.onGround(p, lean);
    const bx = ball.x - o.dx;
    const by = ball.ground - ball.height - o.dy;
    const rx = Math.max(0, o.w / 2 - room);
    const ry = Math.max(0, o.h / 2 - room);
    return { x: near(on.x, bx, from ? Math.max(rx, Math.abs(from.x - bx)) : rx), y: near(on.y, by, from ? Math.max(ry, Math.abs(from.y - by)) : ry) };
  }
  private holds(p: Point, ball: Readonly<Spot>, cover: number): boolean {
    const k = this.keep(p, ball, cover, CAM.ballUp);
    return Math.abs(k.x - p.x) < 1 && Math.abs(k.y - p.y) < 1;
  }

  /** The least it has to move so that neither the ball nor the drop is under a corner. */
  private dodge(p: Point, s: AussieSnapshot, ball: Readonly<Spot>, cover: number): Point {
    const { l } = this;
    const k = l.artPx;
    const things: Rect[] = [];
    const drop = goingTo(s);
    const held = s.ball.kind === 'held';
    // Whoever has it, from his boots up; a ball on its own as it is.
    things.push(held ? { x: ball.x - FIGURE_HALF, y: ball.ground - FIGURE_PX, w: 2 * FIGURE_HALF, h: FIGURE_PX + 3 } : { x: ball.x - 7, y: ball.ground - ball.height - 7, w: 14, h: 14 });
    if (drop) {
      const d = toWorld(drop.x, drop.y);
      things.push({ x: d.x - DROP.x, y: d.y - DROP.y, w: 2 * DROP.x, h: 2 * DROP.y });
    }
    // Each corner in world px from the middle of the window.
    const boxes = corners(l).map((c): Rect => ({ x: (c.x - l.field.x - l.field.w / 2) / k, y: (c.y - l.field.y - l.field.h / 2) / k, w: c.w / k, h: c.h / k }));
    const under = (x: number, y: number): boolean => things.some((t) => boxes.some((b) => t.x - x < b.x + b.w + CAM.corner && t.x + t.w - x > b.x - CAM.corner && t.y - y < b.y + b.h + CAM.corner && t.y + t.h - y > b.y - CAM.corner));
    if (!under(p.x, p.y)) return p;
    const xs = [p.x];
    const ys = [p.y];
    for (const t of things) for (const b of boxes) {
      xs.push(t.x - b.x - b.w - CAM.corner, t.x + t.w - b.x + CAM.corner);
      ys.push(t.y - b.y - b.h - CAM.corner, t.y + t.h - b.y + CAM.corner);
    }
    let best = p;
    let least = Infinity;
    for (const x of xs) for (const y of ys) {
      const off = Math.hypot(x - p.x, y - p.y);
      if (off >= least || under(x, y)) continue;
      const q = this.keep({ x, y }, ball, cover, CAM.ballUp);
      if (Math.abs(q.x - x) > 0.5 || Math.abs(q.y - y) > 0.5 || (drop && !this.shows(q, drop, cover) && this.shows(p, drop, cover))) continue;
      least = off;
      best = q;
    }
    return best;
  }
  private shows(p: Point, at: Vec, cover: number): boolean {
    const o = this.open(cover);
    const w = toWorld(at.x, at.y);
    return Math.abs(w.x - p.x - o.dx) <= o.w / 2 - DROP.x / 2 && Math.abs(w.y - p.y - o.dy) <= o.h / 2 - DROP.y;
  }
}

/** How hard it pulls for what is going on. */
function pull(s: AussieSnapshot): number {
  if (s.phase === 'set-up' || s.phase === 'interval') return CAM.reset;
  if (s.phase === 'dead' || s.phase === 'over') return CAM.dead;
  if (s.shot) return CAM.setShot;
  const b = s.ball;
  if (b.kind === 'air') return isKick(s) ? CAM.kick : b.what === 'handball' ? CAM.handball : b.what === 'bounce' ? CAM.bounce : CAM.loose;
  return b.kind === 'held' ? CAM.carry : CAM.loose;
}

/** A step of a critically damped spring: quick off the mark, no overshoot, the same at any size of step. */
function spring(p: Place, to: Point, w: number, dt: number): Place {
  const e = Math.exp(-w * dt);
  const ax = p.x - to.x;
  const ay = p.y - to.y;
  const bx = (p.vx + w * ax) * dt;
  const by = (p.vy + w * ay) * dt;
  return { ...p, x: to.x + (ax + bx) * e, y: to.y + (ay + by) * e, vx: (p.vx - w * bx) * e, vy: (p.vy - w * by) * e };
}

/** What belongs in the picture at this moment: the things that must be there, then the rest in the order they matter. */
function compose(f: Frame, s: AussieSnapshot, ball: Readonly<Spot>): void {
  const b = s.ball;
  const at = toField(ball.x, ball.ground);
  const holdBall = (): void => f.hold(ball.x, ball.ground - ball.height + 7, 14, 10);

  if (s.phase === 'dead' || s.phase === 'over') {
    const star = cheering(s);
    if (star) {
      f.man(star.at, CAM.leap);
      f.men(s.men.filter((m) => m.act?.kind === 'mob' && dist(m.at, star.at) < 12));
      return;
    }
    // Where it went through, and the posts it went between.
    f.hold(ball.x, ball.ground + 7, 40, 14);
    if (s.reason === 'goal' || s.reason === 'behind') f.mouth(at.x > CENTRE.x ? 1 : -1);
    else f.men(byRange(s.men, at).slice(0, 4));
    return;
  }
  if (s.phase === 'set-up' || s.phase === 'bounce' || s.phase === 'ball-up' || s.phase === 'throw-in') {
    // One frame, held: they come into it. Room over the top for the ball.
    f.hold(ball.x, ball.ground + 30, 130, 14);
    f.men(byRange(s.men, at).filter((m) => dist(m.at, at) < CAM.roundIt));
    return;
  }

  const drop = goingTo(s);
  if (drop && b.kind === 'air') {
    const d = toWorld(drop.x, drop.y);
    // A shot is framed by the sticks, not by where it is going to cross: that would be telling.
    if (b.what === 'shot') f.mouth(s.attack[b.side ?? 'home']);
    f.toward(d.x, d.y + DROP.y, FIGURE_PX + 8, DROP.x);
    if (b.leaves && b.leaves.kind !== 'boundary') f.mouth(drop.x > CENTRE.x ? 1 : -1);
    f.toward(ball.x, ball.ground - ball.height + 7, 14, 10);
    f.man(drop, CAM.leap);
    if (b.target !== null) f.man(s.men[b.target]!.at);
    f.men(byRange(s.men, drop).filter((m) => dist(m.at, drop) < CAM.roundDrop));
    if (b.by !== null) f.man(s.men[b.by]!.at);
    return;
  }

  const who = b.kind === 'held' ? s.men[b.by]! : null;
  if (!who) {
    holdBall();
    if (b.kind === 'air') {
      if (b.target !== null) f.man(s.men[b.target]!.at);
      f.man(b.to);
    }
    const from = b.kind === 'air' ? b.to : at;
    f.men(byRange(s.men, from).slice(0, 6).filter((m) => dist(m.at, from) < CAM.roundIt * 1.6));
    // Whoever had it is still going that way: a quick handball does not turn the picture round.
    if (s.possession) f.man({ x: from.x + s.attack[s.possession] * CAM.onM, y: from.y });
    return;
  }

  const way = s.attack[who.side];
  if (lookingAtGoals(s)) {
    f.mouth(way);
    f.man(who.at);
    return;
  }
  const p = toWorld(who.at.x, who.at.y);
  f.hold(p.x, p.y + 5, FIGURE_PX + 8, FIGURE_HALF);
  holdBall();
  if (s.shot) {
    f.mouth(way);
    f.men(s.men.filter((m) => m.act?.kind === 'on-mark'));
    return;
  }
  // He is about to kick it: he is looking at somebody, and so is everybody watching.
  const act = who.act;
  if (act && (act.kind === 'kick' || act.kind === 'snap')) {
    const to = act.with === null ? null : s.men[act.with]!;
    if (to) f.man({ x: to.at.x + to.heading.x * to.speed, y: to.at.y + to.heading.y * to.speed });
    else f.mouth(way);
  }
  const v = who.speed * CAM.aheadS;
  f.man({ x: who.at.x + who.heading.x * v + way * CAM.aheadM, y: who.at.y + who.heading.y * v });
  f.men(byRange(s.men.filter((m) => m !== who && dist(m.at, who.at) < CAM.roundHim), who.at).slice(0, 5));
  if (Math.abs((way > 0 ? LENGTH : 0) - who.at.x) < CAM.goalsFrom) f.mouth(way);
  f.men(byRange(s.men.filter((m) => m.side === who.side && m.leading), who.at));
  f.man({ x: who.at.x + way * CAM.onM, y: who.at.y });
}
