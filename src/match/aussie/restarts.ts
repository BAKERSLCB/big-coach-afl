// src/match/aussie/restarts.ts — how the ball comes back (spec §4). It starts again where it went dead: a
// throw-in over the boundary umpire's head, a ball-up where it was locked up, a kick-in from the goal square after
// a behind, a free kick where it was paid (or on the line, when it was kicked out on the full), and only a goal or a new
// quarter sends everybody back to the middle. From the whistle on, each man knows where he is wanted and walks, jogs or
// runs there to suit: nobody is put anywhere.
import { TICK_S } from '../core/engine';
import { arrive, brake } from '../core/body';
import { dist, norm, type Vec } from '../core/vec';
import { AUSSIE } from './knobs';
import { CENTRE, attackDir, fromOwn, keepIn, type Ends, type Side } from './ground';
import { act, launch, say } from './ball';
import { commitSwaps, manAt } from './board';
import { habit, homeSpot } from './shape';
import { isTall, nearest, opponentOf, ticks } from './jobs';
import { SPOTS } from './sheets';
import type { DeadReason, Foul } from './snapshot';
import type { AussieState, FreeKick, Man, Restart, ThrownUp } from './state';

/** Where a man stands for a centre bounce: his spot, with the rucks and the midfield round the circle. */
export function bounceSpot(m: Man, ends: Ends): Vec {
  const s = SPOTS[m.spot]!;
  const d = attackDir(m.side, ends);
  if (s.position === 'ruck') return { x: CENTRE.x - d * 1.6, y: CENTRE.y };
  if (s.position === 'midfielder') return { x: CENTRE.x - d * 5, y: s.y < CENTRE.y ? CENTRE.y - 5 : CENTRE.y + 5 };
  if (s.position === 'wing') return { x: CENTRE.x - d * 1.2, y: s.y };
  const p = fromOwn(m.side, s.x, s.y, ends);
  // Two men on one spot would start in each other's pockets: the defender takes the goal side, some closer than others.
  const back = s.position === 'key-defender' || s.position === 'small-defender';
  return keepIn(back ? { x: p.x - d * (1.4 + 2.2 * habit(m.id, 7)), y: p.y + (habit(m.id, 8) - 0.5) * 2 } : p, 1);
}

export const inTheMiddle = (m: Man): boolean => SPOTS[m.spot]!.position === 'ruck' || SPOTS[m.spot]!.position === 'midfielder';

/** Over the line at `out`: thrown in from there, and the two rucks meet it `throwIn.far` metres in. */
export function throwIn(out: Vec): Restart {
  const way = norm({ x: CENTRE.x - out.x, y: CENTRE.y - out.y });
  const far = AUSSIE.throwIn.far;
  const at = keepIn({ x: out.x + way.x * far, y: out.y + way.y * far }, 4);
  return { kind: 'throw-in', from: { ...out }, at, way };
}
/** Locked up at `where`: thrown up right there, or a few steps in when that is on top of the line. */
export function ballUp(where: Vec): Restart {
  const at = keepIn(where, AUSSIE.ballUp.inFrom);
  return { kind: 'ball-up', from: { ...where }, at, way: dist(at, CENTRE) > 1 ? norm({ x: CENTRE.x - at.x, y: CENTRE.y - at.y }) : { x: 0, y: 1 } };
}
/** The ruck goes up for it, or the nearest tall when he is a long way off. */
export function rucksFor(st: AussieState, at: Vec): Record<Side, number> {
  const pick = (side: Side): number => {
    const ruck = manAt(st, side, 4);
    if (dist(ruck.body.pos, at) <= AUSSIE.throwIn.ruckFrom) return ruck.id;
    return nearest(st.men.filter((m) => m.side === side && isTall(m)), at)[0]!.id;
  };
  return { home: pick('home'), away: pick('away') };
}
/** A behind against `side`: the nearest of its back four has it from the goal square. */
export function kickIn(st: AussieState, side: Side, from: Vec): Restart {
  const at = fromOwn(side, AUSSIE.kickIn.out, CENTRE.y, st.ends);
  const [by] = nearest(st.men.filter((m) => m.side === side && SPOTS[m.spot]!.x < 40), at);
  return { kind: 'kick-in', side, by: by!.id, at, from: { ...from }, off: null };
}

/** A free to `side` where it happened, `off` having given it away. `to`: whose it is; left out, whoever is nearest. */
export function freeKick(st: AussieState, side: Side, where: Vec, off: number | null, foul: Foul, to?: Man): FreeKick {
  const at = keepIn(where, foul === 'rushed' ? AUSSIE.rush.from : AUSSIE.freeKick.inFrom);
  const by = to ?? nearest(st.men.filter((m) => m.side === side && st.tick >= m.stunned), at)[0]!;
  return { kind: 'free', side, by: by.id, at, from: { ...where }, off, foul };
}

/** Seconds, in ticks, that nothing starts again for. */
export const pauseFor = (st: AussieState, reason: DeadReason): number =>
  ticks(reason === 'goal' ? AUSSIE.passage.goalPause : st.restart.kind === 'free' ? AUSSIE.freeKick.pause : reason === 'held' ? AUSSIE.ballUp.pause : AUSSIE.passage.deadPause);

/** The whistle. `next`: how it starts again, when that is not back in the middle. */
export function stopPlay(st: AussieState, reason: DeadReason, next: Restart | null = null): void {
  st.phase = { kind: 'dead', start: st.tick, reason };
  st.carry = st.contest = st.wrap = st.lunge = st.pack = st.chain = st.tight = null;
  st.restart = next ?? { kind: 'bounce' };
  st.ready = st.tick + pauseFor(st, reason) + ticks(st.restart.kind === 'bounce' ? AUSSIE.passage.setUp : st.restart.kind === 'throw-in' ? AUSSIE.throwIn.least : st.restart.kind === 'ball-up' ? AUSSIE.ballUp.least : AUSSIE.kickIn.least);
  for (const m of st.men) {
    m.lead = null;
    m.hold = null;
  }
  if (st.restart.kind === 'throw-in' || st.restart.kind === 'ball-up') st.rucks = rucksFor(st, st.restart.at);
}

/** The umpire has seen something: a free kick to `side` at `at`, against `off`. */
export function award(st: AussieState, foul: Foul, side: Side, at: Vec, off: Man | null, to?: Man, ranDown = false): void {
  const free = freeKick(st, side, at, off?.id ?? null, foul, to);
  st.ball = { kind: 'loose', at: { ...at } };
  say(st, 'foul', st.men[free.by]!, at, { other: free.off, foul, ...(ranDown ? { ranDown } : {}) });
  stopPlay(st, 'foul', free);
}

/** The side kicking in, by board spot, from its own goal line: a small in each pocket for the short one, the tall men long and wide, and nobody asking for it in front of goal. */
const KICK_IN: readonly (readonly [x: number, y: number])[] = [
  [30, 34], [36, 44], [18, 54], [18, 22], [46, 64], [30, 12], [30, 64], [50, 7], [66, 58], [58, 22], [54, 42], [76, 36],
];

/** Where a man is wanted for the restart that is coming. */
export function standFor(st: AussieState, m: Man): Vec {
  const r = st.restart;
  if (r.kind === 'bounce') return bounceSpot(m, st.ends);
  const d = attackDir(m.side, st.ends);
  if (r.kind === 'free') {
    if (m.id === r.by) return r.at;
    // Everybody is where the play would have him, his own side a step clear of the man on him.
    const spot = homeSpot(m, r.at, st.ends);
    return keepOff(m.side === r.side ? spot : behind(st, m, homeSpot(opponentOf(st, m), r.at, st.ends)), r.at, AUSSIE.throwIn.clear, m);
  }
  if (r.kind === 'kick-in') {
    if (m.id === r.by) return r.at;
    if (m.side === r.side) {
      // The full back fills the pocket the kicker has left.
      const left = st.men[r.by]!.spot;
      const [x, y] = KICK_IN[m.spot === 0 && (left === 2 || left === 3) ? left : m.spot]!;
      return keepIn(fromOwn(m.side, x + 3 * habit(m.id, 9), y + 4 * (habit(m.id, 8) - 0.5), st.ends), 3);
    }
    // The other side stands off and in front of them, and covers the middle.
    const [x, y] = KICK_IN[SPOTS[m.spot]!.opponent]!;
    // They give up the pockets to stop the long one.
    const k = AUSSIE.kickIn;
    const off = (x < 20 ? k.pocket : k.zone) + 3 * habit(m.id, 9);
    return keepIn(fromOwn(r.side, x + off, y + (CENTRE.y - y) * AUSSIE.shape.fold, st.ends), 3);
  }
  const { at, way } = r;
  if (m.id === st.rucks[m.side]) return { x: at.x - d * 0.9, y: at.y };
  const pos = SPOTS[m.spot]!.position;
  // One runner in under the drop and one the other side of it: whoever wins it has somebody to hit.
  if (m.spot === 5) return keepIn({ x: at.x + way.x * 3 - d * 1.1, y: at.y + way.y * 3 }, 1.5);
  if (m.spot === 6) return keepIn({ x: at.x - way.x * 1.5 - d * 3.4, y: at.y - way.y * 1.5 }, 1.5);
  const spot = homeSpot(m, at, st.ends);
  const to = pos === 'key-defender' || pos === 'small-defender' ? behind(st, m, homeSpot(opponentOf(st, m), at, st.ends)) : spot;
  return keepOff(to, at, AUSSIE.throwIn.clear, m);
}
const behind = (st: AussieState, m: Man, at: Vec): Vec => ({ x: at.x - attackDir(m.side, st.ends) * (2.6 + 3 * habit(m.id, 9)), y: at.y + (CENTRE.y - at.y) * 0.1 });

/** `to`, or the nearest place to it at least `room` metres from `at`. */
export function keepOff(to: Vec, at: Vec, room: number, m: Man): Vec {
  const d = dist(to, at);
  if (d >= room) return to;
  // Dead on top of it he goes out the side he is coming from.
  const way = d > 0.5 ? { x: (to.x - at.x) / d, y: (to.y - at.y) / d } : norm({ x: m.body.pos.x - at.x + 0.01, y: m.body.pos.y - at.y });
  return keepIn({ x: at.x + way.x * room, y: at.y + way.y * room }, 1.5);
}

/** Everybody to where he is wanted, by when he is wanted there: no faster than he has to go, and no slower than a walk. */
export function fallIn(st: AussieState, m: Man): void {
  const to = standFor(st, m);
  const d = dist(m.body.pos, to);
  if (d < 0.25) {
    brake(m.body, TICK_S);
    // Facing the ball, once he is there.
    const ball = st.ball.kind === 'loose' && st.phase.kind !== 'interval' ? st.ball.at : CENTRE;
    if (dist(ball, m.body.pos) > 1) m.body.heading = norm({ x: ball.x - m.body.pos.x, y: ball.y - m.body.pos.y });
    return;
  }
  const left = Math.max(0.4, (st.ready - st.tick) * TICK_S - 0.3 - 0.6 * habit(m.id, 10));
  arrive(m.body, to, TICK_S, { maxSpeed: Math.max(AUSSIE.shape.walk, Math.min(m.body.maxSpeed * AUSSIE.shape.run, d / left)) });
}

/** One of the two going up is still on his way. `over`: ticks past when it would have gone without them. */
export const waitForRucks = (st: AussieState, over: number): boolean => over < ticks(AUSSIE.passage.ruckWait) && st.men.some((m) => m.id === ruckOf(st, m.side) && dist(m.body.pos, standFor(st, m)) >= 1);
/** Who goes up for this one. */
export const ruckOf = (st: AussieState, side: Side): number => (st.restart.kind === 'throw-in' || st.restart.kind === 'ball-up' ? st.rucks[side] : manAt(st, side, 4).id);

/** One tick of a throw-in or a ball-up being got ready: once the rucks and the runners are there, in it comes, or up it goes. */
export function stepThrowIn(st: AussieState, r: ThrownUp): void {
  if (st.ball.kind === 'flight') return;
  const up = r.kind === 'ball-up';
  const t = up ? AUSSIE.ballUp : AUSSIE.throwIn;
  const waited = st.tick - st.phase.start;
  const there = (m: Man, near: number): boolean => dist(m.body.pos, standFor(st, m)) < near;
  const set = st.men.every((m) => (m.id === st.rucks[m.side] ? there(m, 0.8) : m.spot === 5 || m.spot === 6 ? there(m, 2.5) : true));
  if (waited < ticks(t.least) || (!set && waited < ticks(t.most)) || waitForRucks(st, waited - ticks(t.most))) return;
  // The one on the line has it to throw in; the one in the middle throws it straight up, and it comes down where it went up.
  const from = up ? r.at : r.from;
  launch(st, { what: up ? 'bounce' : 'throw-in', from, to: r.at, ticks: ticks(t.up), peak: t.peak, lift0: 1.4, lift1: 2.8, by: null, side: null, target: null, onTarget: true, metres: dist(from, r.at), result: null });
  say(st, r.kind, null, from);
}

/** One tick before a kick-in or a free: the ball comes back to him, and then it is a man with the ball (carry.ts). */
export function stepKickIn(st: AussieState, r: Extract<Restart, { side: Side }>): void {
  if (st.ball.kind !== 'loose') return;
  const k = AUSSIE.kickIn;
  const by = st.men[r.by]!;
  const waited = st.tick - st.phase.start;
  if (waited < ticks(k.least) || (dist(by.body.pos, r.at) > 1 && waited < ticks(k.most))) return;
  const air = ticks(k.toss);
  launch(st, { what: 'handball', from: st.ball.at, to: { ...by.body.pos }, ticks: air, peak: 1.6, lift0: 0.6, lift1: 1.1, by: null, side: null, target: by.id, onTarget: true, metres: 0, result: null });
  act(st, by, 'receive', st.tick + air);
}

/** The whistle that starts it: waiting swaps happen, whatever the restart is. */
export function startRestart(st: AussieState): void {
  const r = st.restart;
  if (r.kind === 'bounce') return;
  commitSwaps(st);
  const thrown = r.kind === 'throw-in' || r.kind === 'ball-up';
  st.possession = thrown ? null : r.side;
  st.reboundFor = r.kind === 'kick-in' ? r.side : null;
  st.phase = { kind: r.kind, start: st.tick };
  if (thrown) st.rucks = rucksFor(st, r.at);
  // The umpire has it, where he is going to throw it up.
  if (r.kind === 'ball-up') st.ball = { kind: 'loose', at: { ...r.at } };
  for (const m of st.men) {
    m.lead = null;
    m.hold = null;
  }
}
