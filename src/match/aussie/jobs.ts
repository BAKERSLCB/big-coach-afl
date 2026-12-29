// src/match/aussie/jobs.ts — where everybody without the ball goes (spec §4: "everyone has a
// job every tick"). With the ball: lead at the kicker or hold a spot. Without it: stay goal
// side of an opponent, close the man with it, or drop toward the fall of the ball.
import { TICK_S } from '../core/engine';
import { arrive, brake, integrate, separate, type SteerOpts } from '../core/body';
import { dist, norm, type Vec } from '../core/vec';
import { AUSSIE } from './knobs';
import { CENTRE, attackDir, fromOwn, goalOf, inside, keepIn, otherSide, upfield, type Side } from './ground';
import { SPOTS } from './sheets';
import { moveWrap } from './carry';
import type { AussieState, Contest, Man } from './state';

export const ticks = (seconds: number): number => Math.max(1, Math.round(seconds / TICK_S));
export const isTall = (m: Man): boolean => ['key-defender', 'key-forward', 'ruck'].includes(SPOTS[m.spot]!.position);
export const opponentOf = (st: AussieState, m: Man): Man => st.men.find((o) => o.side !== m.side && o.spot === SPOTS[m.spot]!.opponent)!;

/** The nearest men to a point first; level distances go by ID, so the order never depends on the array. */
export function nearest(men: readonly Man[], to: Vec): Man[] {
  return men.map((m) => ({ m, d: dist(m.body.pos, to) })).sort((a, b) => a.d - b.d || a.m.id - b.m.id).map((x) => x.m);
}
/** Metres to the closest opponent. */
export function space(st: AussieState, side: Side, at: Vec): number {
  let least = Infinity;
  for (const m of st.men) if (m.side !== side) least = Math.min(least, dist(m.body.pos, at));
  return least;
}

/** Where the ball is on the ground now. */
export function ballSpot(st: AussieState): Vec {
  const b = st.ball;
  if (b.kind === 'held') return st.men[b.by]!.body.pos;
  if (b.kind === 'loose') return b.at;
  const u = Math.max(0, Math.min(1, (st.tick - b.t0) / b.ticks));
  return { x: b.from.x + (b.to.x - b.from.x) * u, y: b.from.y + (b.to.y - b.from.y) * u };
}

/** His spot on the board, with the whole side sliding toward the ball. */
export function homeSpot(m: Man, ball: Vec): Vec {
  const s = SPOTS[m.spot]!;
  const up = upfield(m.side, ball);
  return keepIn(fromOwn(m.side, s.x + (up - 50) * AUSSIE.shape.follow, s.y + (ball.y - CENTRE.y) * AUSSIE.shape.across), 3);
}

const go = (m: Man, to: Vec, pace: number, opts: SteerOpts = {}): void => arrive(m.body, to, TICK_S, { ...opts, maxSpeed: m.body.maxSpeed * pace });

/** Goal side of his man and a touch toward the ball; loosely, when the ball is a long way off. */
function guard(st: AussieState, m: Man, ball: Vec): void {
  const s = AUSSIE.shape;
  const opp = opponentOf(st, m);
  const own = goalOf(otherSide(m.side));
  const back = norm({ x: own.x - opp.body.pos.x, y: own.y - opp.body.pos.y });
  const at = { x: opp.body.pos.x + back.x * s.guardOff, y: opp.body.pos.y + back.y * s.guardOff };
  const far = dist(ball, opp.body.pos) > s.zoneFrom ? s.zone : 0;
  const spot = homeSpot(m, ball);
  const to = { x: at.x + (spot.x - at.x) * far, y: at.y + (spot.y - at.y) * far };
  go(m, to, dist(m.body.pos, to) > 5 ? 1 : s.run);
}

/** A forward or a runner sprints at the kicker, a little away from his man, so the kick has somewhere to go (§4). */
function maybeLead(st: AussieState, m: Man, kicker: Man): void {
  const s = AUSSIE.shape;
  if (m.lead && st.tick >= m.lead.until) {
    m.lead = null;
    m.leadAgain = st.tick + ticks(s.leadRest);
  }
  if (m.lead || st.tick < m.leadAgain) return;
  const from = m.body.pos;
  const d = dist(from, kicker.body.pos);
  if (d < s.leadFrom || d > s.leadTo || upfield(m.side, from) < upfield(m.side, kicker.body.pos) - 12) return;
  const opp = opponentOf(st, m);
  const at = norm({ x: kicker.body.pos.x - from.x, y: kicker.body.pos.y - from.y });
  const off = norm({ x: from.x - opp.body.pos.x, y: from.y - opp.body.pos.y });
  // Deep forwards come at the ball; everybody else runs across it and forward, into the open side.
  const up = upfield(m.side, from) > 62 ? 0 : 0.7;
  const dir = norm({ x: at.x * 0.7 + off.x * 0.6 + attackDir(m.side) * up, y: at.y * 0.7 + off.y * 0.6 });
  m.lead = { to: keepIn({ x: from.x + dir.x * s.leadLength, y: from.y + dir.y * s.leadLength }, 7), until: st.tick + ticks(s.leadTime) };
}

/** Who goes when a ball is in the air: the man it is for and the man on him, then the closest few of each side who can get there. `up`: to the drop, not the foot of it. */
export function goersTo(st: AussieState, b: Extract<AussieState['ball'], { kind: 'flight' }>): { man: Man; up: boolean }[] {
  const left = Math.max(1, b.t0 + b.ticks - st.tick) * TICK_S;
  const goers = new Set<number>();
  if (b.target !== null) {
    const target = st.men[b.target]!;
    goers.add(target.id);
    goers.add(opponentOf(st, target).id);
  }
  const main = new Set(goers);
  for (const side of ['home', 'away'] as const) {
    let sent = 0;
    for (const m of nearest(st.men.filter((x) => x.side === side && !main.has(x.id)), b.to)) {
      if (sent >= AUSSIE.shape.helpers) break;
      if (dist(m.body.pos, b.to) > m.body.maxSpeed * (left + 0.4)) break;
      goers.add(m.id);
      sent++;
    }
  }
  return [...goers].sort((x, y) => x - y).map((id) => ({ man: st.men[id]!, up: main.has(id) || isTall(st.men[id]!) }));
}

/** Men going up for one run to their places in it and get there as the ball does: the man taking it on the drop, the other a step off, the rest round them. */
function commit(st: AussieState, c: Contest): void {
  const left = Math.max(1, c.lands - st.tick) * TICK_S;
  const first = c.winner ?? c.loser!;
  c.men.forEach((id, i) => {
    const m = st.men[id]!;
    const off = c.kind === 'ruck' ? 0.45 : id === first ? 0 : id === c.loser || id === c.winner ? 0.7 : 1.3 + i * 0.1;
    const way = c.kind === 'ruck' ? { x: -attackDir(m.side), y: 0 } : norm({ x: m.body.pos.x - c.at.x, y: m.body.pos.y - c.at.y });
    const to = { x: c.at.x + way.x * off, y: c.at.y + way.y * off };
    const d = dist(m.body.pos, to);
    // He may stretch out a little past his best to be there on time.
    if (st.tick < m.stunned) brake(m.body, TICK_S);
    else arrive(m.body, to, TICK_S, { through: d > 1.2, maxSpeed: Math.min(m.body.maxSpeed * 1.1, Math.max(0.8, (d / left) * 1.15)) });
  });
}

/** The whistle has gone: the scorer's mates come to him, and everybody else pulls up and wanders back. */
function deadBall(st: AussieState): void {
  const since = st.tick - st.phase.start;
  for (const m of st.men) {
    const star = m.act?.kind === 'mob' && m.act.with !== null ? st.men[m.act.with]! : null;
    if (star) {
      const d = dist(m.body.pos, star.body.pos);
      if (d > 1.3) go(m, star.body.pos, AUSSIE.shape.run);
      else brake(m.body, TICK_S);
    } else if (m.act?.kind === 'cheer' && since < 30) go(m, keepIn({ x: m.body.pos.x + m.body.heading.x * 4, y: m.body.pos.y + m.body.heading.y * 4 }, 4), 0.5);
    else if (since < 16 || m.act?.kind === 'cheer' || m.act?.kind === 'gutted') brake(m.body, TICK_S);
    else go(m, bounceSpot(m), 0.3);
  }
}

/** Everybody but the man with the ball. */
export function moveOthers(st: AussieState): void {
  const s = AUSSIE.shape;
  const ball = ballSpot(st);
  const b = st.ball;
  const carrier = b.kind === 'held' ? st.men[b.by]! : null;
  const busy = new Set<number>(carrier ? [carrier.id] : []);
  let leading = st.men.filter((m) => m.lead).length;

  if (st.phase.kind === 'reset') {
    for (const m of st.men) go(m, bounceSpot(m), s.run);
    return;
  }
  if (st.phase.kind === 'dead') return deadBall(st);

  if (st.contest) {
    for (const id of st.contest.men) busy.add(id);
    commit(st, st.contest);
  }
  if (st.wrap) {
    busy.add(st.wrap.tackler);
    moveWrap(st);
  }
  if (b.kind === 'flight' && (b.what === 'kick' || b.what === 'shot' || b.what === 'spill')) {
    const left = Math.max(1, b.t0 + b.ticks - st.tick) * TICK_S;
    const target = b.target === null ? null : st.men[b.target]!;
    const back = norm({ x: b.from.x - b.to.x, y: b.from.y - b.to.y });
    const read = b.what === 'spill' || st.tick - b.t0 >= ticks(s.react);
    for (const { man: m, up } of goersTo(st, b)) {
      // Until he reads the kick a defender is still minding his man.
      if (busy.has(m.id) || (!read && m.side !== b.side)) continue;
      busy.add(m.id);
      // Once it is settled who is going up for it, everybody else is there for the crumbs.
      const to = up && !st.contest ? b.to : { x: b.to.x + back.x * s.foot, y: b.to.y + back.y * s.foot };
      // A man with time to spare arrives as the ball does, so he has a run at it.
      const d = dist(m.body.pos, to);
      const need = d / Math.max(0.2, left);
      const pace = Math.max(s.jog, Math.min(1, (need * 1.15) / m.body.maxSpeed));
      // The man it was kicked to runs onto it. Everybody else pulls up under the drop.
      if (st.tick >= m.stunned) go(m, to, m === target ? Math.min(1, need / m.body.maxSpeed + 0.03) : pace, { through: m === target || d > 2.5 });
    }
  } else if (b.kind === 'loose' || (b.kind === 'flight' && b.what === 'tap')) {
    const at = b.kind === 'loose' ? b.at : b.to;
    for (const side of ['home', 'away'] as const) {
      nearest(st.men.filter((m) => m.side === side && st.tick >= m.stunned), at).slice(0, s.chasers).forEach((m) => {
        busy.add(m.id);
        go(m, at, 1, { through: dist(m.body.pos, at) > 1.5 });
      });
    }
  } else if (b.kind === 'flight' && b.target !== null) {
    // A handball: the receiver holds his line to meet it.
    busy.add(b.target);
    go(st.men[b.target]!, b.to, s.run);
  }

  if (carrier && !st.carry?.protectedMark && !st.wrap) {
    // The closest man goes at the ball. The next one off his opponent's heels cuts the way to goal.
    const [first] = nearest(st.men.filter((m) => m.side !== carrier.side && st.tick >= m.stunned), carrier.body.pos);
    if (first) {
      busy.add(first.id);
      const ahead = { x: carrier.body.pos.x + carrier.body.vel.x * 0.25, y: carrier.body.pos.y + carrier.body.vel.y * 0.25 };
      go(first, ahead, 1, { through: true });
    }
  } else if (carrier && !st.wrap) {
    // The man on the mark stands it: between the kicker and the goals, `mark.stand` metres off, a step to the side so the goals can be seen past him.
    const standing = st.men.find((m) => m.act?.kind === 'on-mark' && m.act.with === carrier.id);
    const first = standing ?? nearest(st.men.filter((m) => m.side !== carrier.side && st.tick >= m.stunned), carrier.body.pos)[0];
    if (first) {
      busy.add(first.id);
      const from = st.carry!.setShot?.mark ?? carrier.body.pos;
      const g = norm({ x: goalOf(carrier.side).x - from.x, y: goalOf(carrier.side).y - from.y });
      const off = AUSSIE.mark.stand;
      const spot = keepIn({ x: from.x + g.x * off - g.y * 0.8, y: from.y + g.y * off + g.x * 0.8 }, 1);
      go(first, spot, s.run);
      if (dist(first.body.pos, spot) < 0.8) {
        first.body.heading = norm({ x: carrier.body.pos.x - first.body.pos.x, y: carrier.body.pos.y - first.body.pos.y });
        if (first.act?.kind !== 'on-mark') first.act = { kind: 'on-mark', from: st.tick, hit: st.tick + 4, until: st.tick + 4, with: carrier.id };
        else first.act.until = st.tick + 3;
      }
    }
  }

  const attacking = st.possession;
  // The most forward spot gets first go at a lead.
  for (const m of [...st.men].sort((x, y) => y.spot - x.spot || x.id - y.id)) {
    if (busy.has(m.id)) continue;
    if (st.tick < m.stunned) {
      brake(m.body, TICK_S);
      continue;
    }
    if (m.side === attacking) {
      if (carrier && (m.lead || leading < s.leaders)) {
        const was = m.lead !== null;
        maybeLead(st, m, carrier);
        leading += Number(m.lead !== null) - Number(was);
      }
      if (m.lead) {
        go(m, m.lead.to, 1, { through: true });
        if (dist(m.body.pos, m.lead.to) < 1.5) m.lead.until = st.tick;
      } else {
        const to = homeSpot(m, ball);
        go(m, to, dist(m.body.pos, to) > 6 ? s.run : s.jog);
      }
    } else {
      m.lead = null;
      guard(st, m, ball);
    }
  }
}

/** Where a man stands for a centre bounce: his spot, with the rucks and the midfield round the circle. */
export function bounceSpot(m: Man): Vec {
  const s = SPOTS[m.spot]!;
  const d = attackDir(m.side);
  if (s.position === 'ruck') return { x: CENTRE.x - d * 1.6, y: CENTRE.y };
  if (s.position === 'midfielder') return { x: CENTRE.x - d * 5, y: s.y < CENTRE.y ? CENTRE.y - 5 : CENTRE.y + 5 };
  if (s.position === 'wing') return { x: CENTRE.x - d * 1.2, y: s.y };
  const p = fromOwn(m.side, s.x, s.y);
  // Two men on one spot would start in each other's pockets: the defender takes the goal side.
  const back = s.position === 'key-defender' || s.position === 'small-defender';
  return keepIn(back ? { x: p.x - d * 1.2, y: p.y } : p, 1);
}

export function settle(st: AussieState): void {
  for (const m of st.men) {
    const v = Math.sqrt(m.body.vel.x * m.body.vel.x + m.body.vel.y * m.body.vel.y);
    m.runUp = Math.max(v, m.runUp * 0.93);
    integrate(m.body, TICK_S);
  }
  separate(st.men.map((m) => m.body));
  for (const m of st.men) if (!inside(m.body.pos)) m.body.pos = keepIn(m.body.pos, 0.05);
}
