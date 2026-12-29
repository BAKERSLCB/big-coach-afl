// src/match/aussie/play.ts — the flow of play (spec §4): bounce, tap, chain of kicks and
// handballs, marks and spoils, loose balls, tackles and shots. Every roll is taken here, in a
// fixed order, from the one Rng made from the seed.
import { TICK_S } from '../core/engine';
import { arrive, brake } from '../core/body';
import { dist, norm, type Vec } from '../core/vec';
import { AUSSIE } from './knobs';
import { ARC, CENTRE, HALF_GOAL, HALF_MOUTH, exitOf, goalOf, inside, keepIn, otherSide, upfield, attackDir, type Side } from './ground';
import { draw, getsItAway, handballReaches, kickOnTarget, looseChances, markTable, ruckWins, shotChance, type ShotKind } from './contests';
import { commitSwaps, manAt } from './board';
import { SPOTS } from './sheets';
import { ballSpot, bounceSpot, nearest, opponentOf, space, ticks } from './jobs';
import type { ActKind, AussieEvent, AussieState, Ball, DeadReason, EventKind, Man } from './state';

type Flight = Extract<Ball, { kind: 'flight' }>;
const roll = (st: AussieState, percent: number): boolean => st.rng.next() * 100 < percent;
const between = (st: AussieState, lo: number, hi: number): number => lo + (hi - lo) * st.rng.next();
function anyWay(st: AussieState): Vec {
  const v = norm({ x: st.rng.next() * 2 - 1, y: st.rng.next() * 2 - 1 });
  return v.x === 0 && v.y === 0 ? { x: 1, y: 0 } : v;
}
const act = (st: AussieState, m: Man, kind: ActKind): void => {
  m.act = { kind, at: st.tick };
};
function say(st: AussieState, kind: EventKind, man: Man | null, at: Vec, more: Partial<AussieEvent> = {}): void {
  st.events.push({ kind, tick: st.tick, side: man?.side ?? null, man: man?.id ?? null, other: null, at: { ...at }, ...more });
}

/** Seconds a ball kicked this high is in the air. */
const hang = (peak: number): number => 2 * Math.sqrt((2 * peak) / 9.81);
export function kickShape(metres: number): { peak: number; ticks: number } {
  const k = AUSSIE.kick;
  const peak = metres < k.shortTo ? k.peakShort : metres < k.mediumTo ? k.peakMedium : k.peakLong;
  return { peak, ticks: ticks(Math.max(metres / k.speed, hang(peak))) };
}

function launch(st: AussieState, f: Omit<Flight, 'kind' | 't0' | 'from'> & { from: Vec }): void {
  st.ball = { kind: 'flight', t0: st.tick, ...f, from: { ...f.from }, to: { ...f.to } };
  st.carry = null;
}

/** The ball is his. */
function take(st: AussieState, m: Man, how: 'mark' | 'gather' | 'handball'): void {
  const c = AUSSIE.choose;
  const won = st.possession !== m.side;
  st.ball = { kind: 'held', by: m.id };
  st.possession = m.side;
  st.lastTouch = m.side;
  m.lead = null;
  m.stunned = 0;
  if (won) st.reboundFor = upfield(m.side, m.body.pos) < 38 ? m.side : null;
  const clear = space(st, m.side, m.body.pos);
  st.carry = { since: st.tick, from: { ...m.body.pos }, decideAt: st.tick + ticks(clear < c.pressureAt ? c.rushed : c.think), protectedMark: how === 'mark', setShot: false };
  if (how === 'mark') {
    const mk = AUSSIE.mark;
    const worth = setShotWorth(m);
    if (worth >= AUSSIE.shot.setWorth) {
      st.carry.setShot = true;
      st.carry.decideAt = st.tick + ticks(AUSSIE.shot.routine);
    } else st.carry.decideAt = st.tick + ticks(clear > mk.playOnClear ? mk.playOn : mk.setBack);
  }
}

const shotPoints = (chance: number): number => (chance / 100) * 6 + (1 - chance / 100) * (AUSSIE.shot.behind / 100);
function setShotWorth(m: Man): number {
  if (dist(m.body.pos, goalOf(m.side)) > AUSSIE.shot.most) return 0;
  return shotPoints(shotChance(m.body.pos, m.side, m.ratings.kicking, 'set'));
}

/** What having the ball here is worth to a side, in points. */
function worthAt(side: Side, at: Vec): number {
  const c = AUSSIE.choose;
  const u = Math.max(0, Math.min(1, upfield(side, at) / 100));
  // The pockets are worth less than the corridor.
  const wide = Math.abs(at.y - CENTRE.y) / 38;
  return c.worthBack + (c.worthFront - c.worthBack) * u * u * (1 - 0.35 * wide * u);
}

/** Where a kick to him should come down: on his line, as far as he runs while it hangs. */
function meet(from: Vec, m: Man): { at: Vec; seconds: number } {
  let at = m.body.pos;
  let seconds = 0;
  for (let i = 0; i < 3; i++) {
    seconds = kickShape(dist(from, at)).ticks * TICK_S;
    at = keepIn({ x: m.body.pos.x + m.body.vel.x * seconds, y: m.body.pos.y + m.body.vel.y * seconds }, 2.5);
  }
  return { at, seconds };
}
/** How far short of the drop the best-placed opponent will be, once he has read the kick. */
function gapAt(st: AussieState, side: Side, at: Vec, seconds: number): number {
  let least = Infinity;
  for (const o of st.men) if (o.side !== side) least = Math.min(least, dist(o.body.pos, at) - o.body.maxSpeed * Math.max(0, seconds - AUSSIE.shape.react));
  return least;
}

function kickTo(st: AussieState, m: Man, target: Man, at: Vec, pressured: boolean): void {
  const k = AUSSIE.kick;
  const from = { ...m.body.pos };
  const metres = dist(from, at);
  const onTarget = roll(st, kickOnTarget(metres, m.ratings.delivery, pressured));
  let to = at;
  if (!onTarget) {
    const w = anyWay(st);
    const by = between(st, k.missLeast, k.missMost);
    to = { x: at.x + w.x * by, y: at.y + w.y * by };
  }
  const shape = kickShape(dist(from, to));
  act(st, m, 'kick');
  const forward = upfield(m.side, at) - upfield(m.side, from);
  const across = Math.abs(at.y - from.y) >= k.switchAcross && forward <= k.switchGain;
  const goal = goalOf(m.side);
  say(st, 'kick', m, from, { other: target.id, toSpot: target.spot, metres, across, inside50: dist(from, goal) > ARC && dist(at, goal) <= ARC });
  launch(st, { what: 'kick', from, to, ...shape, lift0: 0.5, lift1: 2.4, by: m.id, side: m.side, target: target.id, onTarget, metres: dist(from, to), result: null });
}

function handballTo(st: AussieState, m: Man, target: Man, pressured: boolean, inTackle = false): void {
  const h = AUSSIE.handball;
  const from = { ...m.body.pos };
  const metres = dist(from, target.body.pos);
  const t = metres / h.speed;
  const at = keepIn({ x: target.body.pos.x + target.body.vel.x * t, y: target.body.pos.y + target.body.vel.y * t }, 1);
  const good = roll(st, handballReaches(metres, m.ratings.handling, pressured));
  act(st, m, 'handball');
  say(st, 'handball', m, from, { other: target.id, metres, away: inTackle });
  let to = at;
  if (!good) {
    const w = anyWay(st);
    to = { x: at.x + w.x * 2.5, y: at.y + w.y * 2.5 };
  }
  launch(st, { what: 'handball', from, to, ticks: ticks(Math.max(0.2, dist(from, to) / h.speed)), peak: 0.6, lift0: 1.1, lift1: 1.1, by: m.id, side: m.side, target: target.id, onTarget: good, metres, result: null });
}

function shoot(st: AussieState, m: Man, kind: ShotKind): void {
  const s = AUSSIE.shot;
  const from = { ...m.body.pos };
  const goal = goalOf(m.side);
  const metres = dist(from, goal);
  const chance = shotChance(from, m.side, m.ratings.kicking, kind);
  const result: Flight['result'] = roll(st, chance) ? 'goal' : roll(st, s.behind) ? 'behind' : roll(st, 50) ? 'short' : 'wide';
  const hand = roll(st, 50) ? 1 : -1;
  const past = attackDir(m.side) * 4;
  // Aimed at a point on the goal line and carried on past it, so exitOf finds the crossing the result needs.
  const cross = (off: number): Vec => {
    const line = { x: goal.x, y: goal.y + off * hand };
    const k = (line.x + past - from.x) / (line.x - from.x);
    return { x: from.x + (line.x - from.x) * k, y: from.y + (line.y - from.y) * k };
  };
  let to: Vec;
  if (result === 'goal') to = cross(between(st, 0, HALF_GOAL - 0.4));
  else if (result === 'behind') to = cross(between(st, HALF_GOAL + 0.3, HALF_MOUTH - 0.4));
  else if (result === 'wide') to = cross(between(st, HALF_MOUTH + 0.5, HALF_MOUTH + 4));
  else {
    const back = norm({ x: from.x - goal.x, y: from.y - goal.y });
    const by = Math.min(metres * 0.5, between(st, 4, 8));
    to = keepIn({ x: goal.x + back.x * by, y: goal.y + back.y * by }, 1.5);
  }
  const { peak, ticks: air } = kickShape(dist(from, to));
  act(st, m, 'kick');
  say(st, 'shot', m, from, { metres, ...(result === 'short' ? { short: true } : {}) });
  launch(st, { what: 'shot', from, to, peak, ticks: air, lift0: 0.5, lift1: 2.4, by: m.id, side: m.side, target: null, onTarget: result === 'goal', metres: dist(from, to), result });
}

function decide(st: AussieState, m: Man, carry: NonNullable<AussieState['carry']>): void {
  const c = AUSSIE.choose;
  const here = m.body.pos;
  const clear = space(st, m.side, here);
  const pressured = clear < c.pressureAt && !carry.protectedMark;
  if (carry.setShot) return shoot(st, m, 'set');

  const noise = (): number => (st.rng.next() - 0.5) * c.noise * (1.4 - m.ratings.iq / 100);
  let best: { worth: number; go: () => void } = { worth: -Infinity, go: () => undefined };
  const offer = (worth: number, go: () => void): void => {
    if (worth > best.worth) best = { worth, go };
  };

  const goalDist = dist(here, goalOf(m.side));
  if (goalDist <= AUSSIE.shot.most) {
    const kind: ShotKind = carry.protectedMark ? 'set' : pressured ? 'snap' : 'run';
    const worth = shotPoints(shotChance(here, m.side, m.ratings.kicking, kind));
    if (worth >= AUSSIE.shot.runWorth) offer(worth + 0.4, () => shoot(st, m, kind));
  }

  for (const mate of st.men) {
    if (mate.side !== m.side || mate === m || st.tick < mate.stunned) continue;
    const metres = dist(here, mate.body.pos);
    if (metres <= AUSSIE.handball.most && !carry.protectedMark) {
      const p = handballReaches(metres, m.ratings.handling, pressured) / 100;
      const room = Math.min(1, space(st, m.side, mate.body.pos) / 5);
      const worth = p * (worthAt(m.side, mate.body.pos) + room * c.free * 2) - (1 - p) * c.turnover * worthAt(otherSide(m.side), here);
      offer(worth - (pressured ? c.handballRushed : c.handball) + noise(), () => handballTo(st, m, mate, pressured));
    }
    const { at, seconds } = meet(here, mate);
    const length = dist(here, at);
    if (length < c.kickLeast || length > AUSSIE.kick.longTo) continue;
    const open = gapAt(st, m.side, at, seconds) >= AUSSIE.kick.clearBy;
    const p = kickOnTarget(length, m.ratings.delivery, pressured) / 100;
    const edge = mate.ratings.aerial - opponentOf(st, mate).ratings.aerial;
    // In the air he is backed at the odds the contest will use, counting half of what spills.
    const odds = markTable({ edge });
    const held = open ? AUSSIE.kick.clearMark / 100 : (odds.attacker + (odds.spoil + odds.drop) / 2) / 100;
    // A key forward who has his man covered is the one they look for, going in.
    const targetMan = SPOTS[mate.spot]!.position === 'key-forward' && dist(at, goalOf(m.side)) <= ARC + 4 ? Math.max(0, edge) * c.target : 0;
    const keep = p * held + (1 - p) * 0.35;
    offer(keep * worthAt(m.side, at) - (1 - keep) * c.turnover * worthAt(otherSide(m.side), at) + (open ? c.free : 0) + targetMan + noise(), () => kickTo(st, m, mate, at, pressured));
  }

  const carried = dist(carry.from, here);
  if (!pressured && carried < c.carryMost - 2) {
    const d = attackDir(m.side);
    const ahead = keepIn({ x: here.x + d * 7, y: here.y }, 3);
    const room = Math.min(1, space(st, m.side, ahead) / 6);
    offer(worthAt(m.side, ahead) * (0.55 + 0.4 * room), () => {
      carry.decideAt = st.tick + ticks(c.again);
      carry.protectedMark = false;
    });
  }
  best.go();
  // Nobody to give it to and nowhere to go: hold it and look again.
  if (st.carry === carry && carry.decideAt <= st.tick) carry.decideAt = st.tick + ticks(c.rushed);
}

function moveCarrier(st: AussieState, m: Man, carry: NonNullable<AussieState['carry']>): void {
  if (carry.setShot || carry.protectedMark) return brake(m.body, TICK_S);
  const here = m.body.pos;
  const goal = goalOf(m.side);
  const to = norm({ x: goal.x - here.x, y: (goal.y - here.y) * 0.6 });
  const [opp] = nearest(st.men.filter((o) => o.side !== m.side), here);
  let dir = to;
  if (opp) {
    const d = Math.max(0.5, dist(opp.body.pos, here));
    const push = Math.min(1.2, 4 / d);
    dir = norm({ x: to.x + ((here.x - opp.body.pos.x) / d) * push, y: to.y + ((here.y - opp.body.pos.y) / d) * push });
  }
  arrive(m.body, keepIn({ x: here.x + dir.x * 8, y: here.y + dir.y * 8 }, 2.5), TICK_S, { through: true, maxSpeed: m.body.maxSpeed * AUSSIE.shape.run });
}

/** §5.4's two A1 rows: he gets a handball away, or it spills. */
function tackled(st: AussieState, m: Man, by: Man): void {
  const t = AUSSIE.tackle;
  act(st, by, 'tackle');
  act(st, m, 'tackled');
  const until = st.tick + ticks(t.stun);
  by.stunned = until;
  const away = roll(st, getsItAway(m.ratings.ground, by.ratings.pressure));
  const mate = nearest(st.men.filter((x) => x.side === m.side && x !== m && st.tick >= x.stunned), m.body.pos).find((x) => dist(x.body.pos, m.body.pos) <= AUSSIE.handball.most);
  say(st, 'tackle', by, m.body.pos, { other: m.id, away: away && !!mate });
  if (away && mate) handballTo(st, m, mate, true, true);
  else spill(st, m.body.pos, AUSSIE.loose.rollMost * 0.6, m.side);
  m.stunned = until;
}

/** The ball comes out along the ground. */
function spill(st: AussieState, from: Vec, metres: number, touch: Side | null): void {
  const w = anyWay(st);
  st.lastTouch = touch ?? st.lastTouch;
  const by = Math.max(1, metres * (0.5 + 0.5 * st.rng.next()));
  launch(st, { what: 'spill', from, to: { x: from.x + w.x * by, y: from.y + w.y * by }, ticks: ticks(0.35 + by * 0.07), peak: 0.9, lift0: 1, lift1: 0, by: null, side: null, target: null, onTarget: false, metres: by, result: null });
}

function end(st: AussieState, reason: DeadReason): void {
  st.phase = { kind: 'dead', start: st.tick, reason };
  st.carry = null;
}

/** The ball left the ground: the same crossing the view and the minimap draw. */
function crossed(st: AussieState, f: Flight, x: NonNullable<ReturnType<typeof exitOf>>): void {
  const by = f.by === null ? null : st.men[f.by]!;
  st.ball = { kind: 'loose', at: { ...x.at } };
  // Off a hand or along the ground through the middle is rushed: a behind (§5.1).
  const kind = x.kind === 'goal' && (f.what !== 'shot' && f.what !== 'kick') ? 'behind' : x.kind;
  if (kind === 'boundary' || x.side === null) {
    say(st, 'out', by, x.at);
    return end(st, 'out');
  }
  const own = by && by.side === x.side ? by : null;
  st.score[x.side][kind === 'goal' ? 'goals' : 'behinds']++;
  say(st, kind, own, x.at, { side: x.side, ...(own ? { metres: dist(f.from, x.at) } : {}) });
  if (own && kind === 'goal') act(st, own, 'cheer');
  end(st, kind);
}

function landKick(st: AussieState, f: Flight): void {
  const at = f.to;
  const side = f.side!;
  const m = AUSSIE.mark;
  const near = (s: Side): Man[] => nearest(st.men.filter((x) => x.side === s && st.tick >= x.stunned && dist(x.body.pos, at) <= m.reach), at);
  const attackers = near(side);
  const defenders = near(otherSide(side));
  const far = f.metres >= AUSSIE.kick.markFrom;
  const target = f.target === null ? null : st.men[f.target]!;

  const mark = (who: Man, contested: boolean, other: Man | null, grab = false): void => {
    act(st, who, grab ? 'grab' : 'mark');
    who.body.vel = { x: who.body.vel.x * 0.4, y: who.body.vel.y * 0.4 };
    say(st, 'mark', who, at, { other: other?.id ?? null, contested, grab, intercept: who.side !== side, metres: f.metres });
    take(st, who, 'mark');
  };

  if (!attackers.length && !defenders.length) {
    // It bounces on the way it was going.
    const way = norm({ x: at.x - f.from.x, y: at.y - f.from.y });
    const by = between(st, 1.5, AUSSIE.loose.rollMost);
    return launch(st, { what: 'spill', from: at, to: { x: at.x + way.x * by, y: at.y + way.y * by }, ticks: ticks(0.6), peak: 1.4, lift0: 0, lift1: 0, by: null, side: null, target: null, onTarget: false, metres: by, result: null });
  }

  const alone = attackers.length ? (defenders.length ? null : attackers[0]!) : defenders[0]!;
  const receiver = target && attackers.includes(target) ? target : null;
  const free = receiver && f.onTarget && space(st, side, receiver.body.pos) >= AUSSIE.kick.clearBy ? receiver : alone;
  if (free) {
    if (!roll(st, AUSSIE.kick.clearMark)) {
      say(st, 'drop', free, at);
      return spill(st, at, 1.5, free.side);
    }
    if (far) return mark(free, false, null);
    act(st, free, 'gather');
    say(st, 'gather', free, at);
    return take(st, free, 'gather');
  }

  const best = (men: Man[]): Man => men.reduce((a, b) => (b.ratings.aerial > a.ratings.aerial || (b.ratings.aerial === a.ratings.aerial && b.id < a.id) ? b : a));
  const a = receiver ?? best(attackers);
  const d = best(defenders);
  // In front is on the side the ball is coming from.
  const back = norm({ x: f.from.x - at.x, y: f.from.y - at.y });
  const ahead = (x: Man): number => (x.body.pos.x - at.x) * back.x + (x.body.pos.y - at.y) * back.y;
  const lead = ahead(a) - ahead(d);
  const run = (x: Man): number => (x.runUp >= m.runUpFrom ? 1 : 0);
  for (const x of [a, d]) act(st, x, 'fly');
  const result = draw(markTable({
    edge: a.ratings.aerial - d.ratings.aerial, front: Math.abs(lead) < 0.3 ? 0 : lead > 0 ? 1 : -1, runUp: run(a) - run(d),
    extraAttackers: attackers.length - 1, extraDefenders: defenders.length - 1,
  }), st.rng);
  if (result === 'attacker' || result === 'defender') {
    const [won, lost] = result === 'attacker' ? [a, d] : [d, a];
    lost.stunned = st.tick + ticks(0.5);
    const grab = run(won) === 1 && ahead(won) < ahead(lost) - 0.3;
    if (far) return mark(won, true, lost, grab);
    act(st, won, 'gather');
    say(st, 'gather', won, at);
    return take(st, won, 'gather');
  }
  a.stunned = d.stunned = st.tick + ticks(0.45);
  if (result === 'spoil') {
    act(st, d, 'spoil');
    say(st, 'spoil', d, at, { other: a.id });
    const w = anyWay(st);
    const by = between(st, m.spoilLeast, m.spoilMost);
    st.lastTouch = d.side;
    return launch(st, { what: 'spill', from: at, to: { x: at.x + w.x * by, y: at.y + w.y * by }, ticks: ticks(0.7), peak: 1.2, lift0: 2.4, lift1: 0, by: null, side: null, target: null, onTarget: false, metres: by, result: null });
  }
  say(st, 'drop', a, at, { other: d.id });
  spill(st, at, 2, a.side);
}

function contestLoose(st: AussieState, at: Vec): void {
  const l = AUSSIE.loose;
  const ready = nearest(st.men.filter((m) => st.tick >= m.stunned && dist(m.body.pos, at) <= l.reach), at);
  if (!ready.length || dist(ready[0]!.body.pos, at) > l.grab) return;
  const three = ready.slice(0, 3);
  const mates = (m: Man): number => three.filter((x) => x.side === m.side).length;
  const chances = looseChances(three.map((m) => ({ id: m.id, metres: dist(m.body.pos, at), ground: m.ratings.ground, bonus: (mates(m) - 1) * l.extraAttacker })));
  const id = draw(Object.fromEntries(chances.map((c) => [String(c.id), c.chance])), st.rng);
  const m = st.men[Number(id)]!;
  m.body.pos = { x: m.body.pos.x + (at.x - m.body.pos.x) * 0.5, y: m.body.pos.y + (at.y - m.body.pos.y) * 0.5 };
  act(st, m, 'gather');
  say(st, 'gather', m, at, { contested: three.some((x) => x.side !== m.side) });
  take(st, m, 'gather');
}

function landed(st: AussieState, f: Flight): void {
  if (f.what === 'bounce') {
    const h = manAt(st, 'home', 4);
    const a = manAt(st, 'away', 4);
    act(st, h, 'ruck');
    act(st, a, 'ruck');
    const [won, lost] = roll(st, ruckWins(h.ratings.ruck - a.ratings.ruck)) ? [h, a] : [a, h];
    won.stunned = lost.stunned = st.tick + ticks(0.5);
    const mids = [5, 6].map((s) => manAt(st, won.side, s));
    const mid = mids[st.rng.int(0, 1)]!;
    const clean = roll(st, AUSSIE.ruck.toHand);
    say(st, 'tap', won, f.to, { other: clean ? mid.id : lost.id, away: clean });
    st.phase = { kind: 'play', start: st.tick };
    if (!clean) return spill(st, f.to, 4, won.side);
    return launch(st, { what: 'tap', from: f.to, to: { ...mid.body.pos }, ticks: ticks(0.4), peak: 1, lift0: 2.8, lift1: 1.1, by: won.id, side: won.side, target: mid.id, onTarget: true, metres: 5, result: null });
  }
  if (f.what === 'tap' || f.what === 'handball') {
    const to = st.men[f.target!]!;
    if (f.onTarget && dist(to.body.pos, f.to) <= 2.5 && st.tick >= to.stunned) {
      return take(st, to, 'handball');
    }
    st.ball = { kind: 'loose', at: { ...f.to } };
    return;
  }
  if (f.what === 'spill') {
    st.ball = { kind: 'loose', at: { ...f.to } };
    return;
  }
  landKick(st, f);
}

export function startPassage(st: AussieState): void {
  st.passage++;
  st.phase = { kind: 'reset', start: st.tick };
  st.passageStart = st.tick;
  st.possession = null;
  st.reboundFor = null;
  st.lastTouch = null;
  st.carry = null;
  st.ball = { kind: 'loose', at: { ...CENTRE } };
  for (const m of st.men) {
    m.lead = null;
    m.leadAgain = 0;
    m.stunned = 0;
  }
  commitSwaps(st);
  say(st, 'passage', null, CENTRE);
}

/** One tick of whatever is happening. Bodies are moved afterwards, from the state this leaves. */
export function stepPlay(st: AussieState): void {
  const p = st.phase;
  if (p.kind === 'dead') {
    if (st.tick - p.start < ticks(AUSSIE.passage.deadPause)) return;
    if (st.passage >= AUSSIE.passage.count) st.finished = true;
    else startPassage(st);
    return;
  }
  if (p.kind === 'reset') {
    const waited = st.tick - p.start;
    const ready = st.men.every((m) => dist(m.body.pos, bounceSpot(m)) < 1.2);
    if ((ready && waited >= ticks(1)) || waited >= ticks(AUSSIE.passage.resetMost)) {
      st.phase = { kind: 'bounce', start: st.tick };
      launch(st, { what: 'bounce', from: CENTRE, to: CENTRE, ticks: ticks(AUSSIE.ruck.up), peak: AUSSIE.ruck.peak, lift0: 0, lift1: 2.8, by: null, side: null, target: null, onTarget: true, metres: 0, result: null });
    }
    return;
  }
  if (p.kind === 'play' && st.tick - st.passageStart > ticks(AUSSIE.passage.cap + AUSSIE.passage.resetMost)) {
    say(st, 'time', null, ballSpot(st));
    return end(st, 'time');
  }

  const b = st.ball;
  if (b.kind === 'flight') {
    // It leaves the ground at the crossing, not where it would have come down.
    const x = b.what === 'bounce' ? null : exitOf(b.from, b.to);
    if (x) {
      if (st.tick - b.t0 >= Math.max(1, Math.round(b.ticks * x.t))) crossed(st, b, x);
    } else if (st.tick - b.t0 >= b.ticks) landed(st, b);
    return;
  }
  if (b.kind === 'loose') return contestLoose(st, b.at);

  const m = st.men[b.by]!;
  const carry = st.carry!;
  if (st.reboundFor === m.side && upfield(m.side, m.body.pos) >= 50) {
    st.reboundFor = null;
    say(st, 'rebound', m, m.body.pos);
  }
  if (st.tick >= carry.decideAt) decide(st, m, carry);
  else if (!carry.protectedMark && (st.tick - carry.since) * TICK_S >= AUSSIE.tackle.prior) {
    const [opp] = nearest(st.men.filter((o) => o.side !== m.side && st.tick >= o.stunned), m.body.pos);
    if (opp && dist(opp.body.pos, m.body.pos) <= AUSSIE.tackle.reach) tackled(st, m, opp);
  }
  if (st.carry === carry && st.ball.kind === 'held') moveCarrier(st, m, carry);
  if (st.ball.kind === 'held' && !inside(m.body.pos, 0.3)) {
    say(st, 'out', m, m.body.pos);
    end(st, 'out');
  }
}
