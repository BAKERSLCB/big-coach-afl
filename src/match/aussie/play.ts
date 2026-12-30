// src/match/aussie/play.ts — the passage: a bounce in the middle, and on until somebody kicks a goal. A
// behind or a ball over the line stops it only as long as it takes to start again from there
// (restarts.ts). What the man with the ball does is carry.ts, a ball in dispute is contest.ts, and
// everybody else is jobs.ts.
import { dist, type Vec } from '../core/vec';
import { AUSSIE } from './knobs';
import { CENTRE, exitOf, inside, keepIn, otherSide, upfield } from './ground';
import { act, launch, say, type Flight } from './ball';
import { commitSwaps } from './board';
import { stepCarry, take } from './carry';
import { contestLoose, landKick, landRuck, settleAt, settleKick, settleRuck } from './contest';
import { ballSpot, nearest, ticks } from './jobs';
import { bounceSpot, inTheMiddle, kickIn, rucksFor, startRestart, stepKickIn, stepThrowIn, throwIn } from './restarts';
import type { DeadReason, Line } from './snapshot';
import type { AussieState, Restart } from './state';

export const scoreNow = (st: AussieState): { home: Line; away: Line } => ({ home: { ...st.score.home }, away: { ...st.score.away } });

const pauseFor = (reason: DeadReason): number => ticks(reason === 'goal' ? AUSSIE.passage.goalPause : AUSSIE.passage.deadPause);
/** It has gone on long enough, or will have in `within` seconds. */
const longEnough = (st: AussieState, within = 0): boolean => st.tick - st.passageStart > ticks(AUSSIE.passage.cap - within);

/** The whistle. `next`: how it starts again, when that is not back in the middle. */
function end(st: AussieState, reason: DeadReason, next: Restart | null = null): void {
  st.phase = { kind: 'dead', start: st.tick, reason };
  st.carry = st.contest = st.wrap = st.pack = null;
  // Not worth starting again from there only to blow it up: back to the middle.
  st.restart = (!longEnough(st, AUSSIE.passage.last) && next) || { kind: 'bounce' };
  st.ready = st.tick + pauseFor(reason) + ticks(st.restart.kind === 'bounce' ? AUSSIE.passage.setUp : st.restart.kind === 'throw-in' ? AUSSIE.throwIn.least : AUSSIE.kickIn.least);
  for (const m of st.men) {
    m.lead = null;
    m.hold = null;
  }
  if (st.restart.kind === 'throw-in') st.rucks = rucksFor(st, st.restart.at);
}

/** The ball left the ground: the same crossing the view and the minimap draw. */
function crossed(st: AussieState, f: Flight, x: NonNullable<ReturnType<typeof exitOf>>): void {
  const by = f.by === null ? null : st.men[f.by]!;
  st.ball = { kind: 'loose', at: { ...x.at } };
  // Off a hand or along the ground through the middle is rushed: a behind (§5.1).
  const kind = x.kind === 'goal' && (f.what !== 'shot' && f.what !== 'kick') ? 'behind' : x.kind;
  if (kind === 'boundary' || x.side === null) {
    say(st, 'out', by, x.at);
    return end(st, 'out', throwIn(x.at));
  }
  const own = by && by.side === x.side ? by : null;
  st.score[x.side][kind === 'goal' ? 'goals' : 'behinds']++;
  say(st, kind, own, x.at, { side: x.side, score: scoreNow(st), ...(own ? { metres: dist(f.from, x.at) } : {}) });
  if (own && kind === 'goal') {
    // His nearest mates come to him; the men who were on it wish they were somewhere else.
    const until = st.tick + ticks(AUSSIE.passage.party);
    act(st, own, 'cheer', st.tick + 6, { until: until + 10 });
    const by = (side: 'ours' | 'theirs') => nearest(st.men.filter((m) => m !== own && (m.side === own.side) === (side === 'ours')), own.body.pos).slice(0, 3);
    for (const m of by('ours')) act(st, m, 'mob', st.tick + ticks(1), { until, with: own.id });
    for (const m of by('theirs')) act(st, m, 'gutted', st.tick + 4, { until });
  }
  end(st, kind, kind === 'behind' ? kickIn(st, otherSide(x.side), x.at) : null);
}

function landed(st: AussieState, f: Flight): void {
  if (f.what === 'bounce' || f.what === 'throw-in') return landRuck(st, f);
  if (f.what === 'tap' || f.what === 'handball') {
    const to = st.men[f.target!]!;
    if (st.phase.kind === 'kick-in') {
      say(st, 'kick-in', to, to.body.pos);
      return take(st, to, 'kick-in');
    }
    if (f.onTarget && dist(to.body.pos, f.to) <= 2.5 && st.tick >= to.stunned) return take(st, to, 'handball');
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
  st.carry = st.contest = st.wrap = st.pack = null;
  st.restart = { kind: 'bounce' };
  st.ready = Math.max(st.ready, st.tick + ticks(AUSSIE.passage.resetLeast));
  st.ball = { kind: 'loose', at: { ...CENTRE } };
  for (const m of st.men) {
    m.lead = null;
    m.hold = null;
    m.leadAgain = 0;
    m.stunned = 0;
    m.act = null;
  }
  commitSwaps(st);
  say(st, 'passage', null, CENTRE);
}

const upInTheAir = (from: Vec): Omit<Flight, 'kind' | 't0'> => ({ what: 'bounce', from, to: from, ticks: ticks(AUSSIE.ruck.up), peak: AUSSIE.ruck.peak, lift0: 0, lift1: 2.8, by: null, side: null, target: null, onTarget: true, metres: 0, result: null });

/** One tick of whatever is happening. Bodies are moved afterwards, from the state this leaves. */
export function stepPlay(st: AussieState): void {
  for (const m of st.men) if (m.act && st.tick > m.act.until) m.act = null;
  const p = st.phase;
  if (p.kind === 'dead') {
    if (st.tick - p.start < pauseFor(p.reason)) return;
    if (st.restart.kind !== 'bounce') return startRestart(st);
    if (st.passage < AUSSIE.passage.count) return startPassage(st);
    st.finished = true;
    return say(st, 'end', null, CENTRE, { score: scoreNow(st) });
  }
  if (p.kind === 'reset') {
    const waited = st.tick - p.start;
    // The six round the circle have to be there. The rest only have to be on their way.
    const ready = st.men.every((m) => dist(m.body.pos, bounceSpot(m)) < (inTheMiddle(m) ? 1 : AUSSIE.passage.near));
    if ((ready && waited >= ticks(AUSSIE.passage.resetLeast)) || waited >= ticks(AUSSIE.passage.resetMost)) {
      st.phase = { kind: 'bounce', start: st.tick };
      st.passageStart = st.tick;
      launch(st, upInTheAir({ ...CENTRE }));
      say(st, 'bounce', null, CENTRE);
    }
    return;
  }
  if (p.kind === 'throw-in' && st.restart.kind === 'throw-in') stepThrowIn(st, st.restart);
  if (p.kind === 'kick-in' && st.restart.kind === 'kick-in') stepKickIn(st, st.restart);
  // Nobody blows time on a ball in the air, a man lining one up or two men in a tackle.
  if (p.kind === 'play' && longEnough(st) && !st.wrap && !st.carry?.setShot && !st.carry?.windup && st.ball.kind !== 'flight') {
    say(st, 'time', null, ballSpot(st));
    return end(st, 'time');
  }

  const b = st.ball;
  if (b.kind === 'flight') {
    // It leaves the ground at the crossing, not where it would have come down.
    const x = b.what === 'bounce' || b.what === 'throw-in' ? null : exitOf(b.from, b.to);
    if (x) {
      if (st.tick - b.t0 >= Math.max(1, Math.round(b.ticks * x.t))) crossed(st, b, x);
      return;
    }
    if (st.tick === settleAt(b)) {
      if (b.what === 'bounce' || b.what === 'throw-in') settleRuck(st, b);
      else if (b.what === 'kick' || b.what === 'shot') settleKick(st, b);
    }
    if (st.tick - b.t0 >= b.ticks) landed(st, b);
    return;
  }
  if (b.kind === 'loose') {
    if (st.phase.kind === 'play') contestLoose(st, b.at);
    return;
  }

  const m = st.men[b.by]!;
  if (st.reboundFor === m.side && upfield(m.side, m.body.pos) >= 50) {
    st.reboundFor = null;
    say(st, 'rebound', m, m.body.pos);
  }
  stepCarry(st, m);
  // The kick-in is over once he has kicked it, or played on.
  if (st.phase.kind === 'kick-in' && !st.carry?.protectedMark) st.phase = { kind: 'play', start: st.tick };
  if (st.ball.kind === 'held' && !st.carry!.protectedMark && !inside(m.body.pos, 0.1)) {
    say(st, 'out', m, m.body.pos);
    const out = keepIn(m.body.pos, 0);
    st.ball = { kind: 'loose', at: out };
    end(st, 'out', throwIn(out));
  }
}
