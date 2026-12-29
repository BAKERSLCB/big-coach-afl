// src/match/aussie/play.ts — the passage: set up, bounce, play, dead ball. What the man with the ball
// does is carry.ts, a ball in dispute is contest.ts, and everybody else is jobs.ts.
import { dist, type Vec } from '../core/vec';
import { AUSSIE } from './knobs';
import { CENTRE, exitOf, inside, upfield } from './ground';
import { act, launch, say, type Flight } from './ball';
import { commitSwaps } from './board';
import { stepCarry, take } from './carry';
import { contestLoose, landKick, landRuck, settleAt, settleKick, settleRuck } from './contest';
import { ballSpot, bounceSpot, nearest, ticks } from './jobs';
import type { DeadReason, Line } from './snapshot';
import type { AussieState } from './state';

export const scoreNow = (st: AussieState): { home: Line; away: Line } => ({ home: { ...st.score.home }, away: { ...st.score.away } });

function end(st: AussieState, reason: DeadReason): void {
  st.phase = { kind: 'dead', start: st.tick, reason };
  st.carry = st.contest = st.wrap = null;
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
  say(st, kind, own, x.at, { side: x.side, score: scoreNow(st), ...(own ? { metres: dist(f.from, x.at) } : {}) });
  if (own && kind === 'goal') {
    // His nearest mates come to him; the men who were on it wish they were somewhere else.
    const until = st.tick + ticks(AUSSIE.passage.goalPause) + 20;
    act(st, own, 'cheer', st.tick + 6, { until });
    const by = (side: 'ours' | 'theirs') => nearest(st.men.filter((m) => m !== own && (m.side === own.side) === (side === 'ours')), own.body.pos).slice(0, 3);
    for (const m of by('ours')) act(st, m, 'mob', st.tick + ticks(1), { until, with: own.id });
    for (const m of by('theirs')) act(st, m, 'gutted', st.tick + 4, { until });
  }
  end(st, kind);
}

function landed(st: AussieState, f: Flight): void {
  if (f.what === 'bounce') return landRuck(st, f);
  if (f.what === 'tap' || f.what === 'handball') {
    const to = st.men[f.target!]!;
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
  st.carry = st.contest = st.wrap = null;
  st.ball = { kind: 'loose', at: { ...CENTRE } };
  for (const m of st.men) {
    m.lead = null;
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
    if (st.tick - p.start < ticks(p.reason === 'goal' ? AUSSIE.passage.goalPause : AUSSIE.passage.deadPause)) return;
    if (st.passage < AUSSIE.passage.count) return startPassage(st);
    st.finished = true;
    return say(st, 'end', null, CENTRE, { score: scoreNow(st) });
  }
  if (p.kind === 'reset') {
    const waited = st.tick - p.start;
    const ready = st.men.every((m) => dist(m.body.pos, bounceSpot(m)) < 1.2);
    if ((ready && waited >= ticks(1)) || waited >= ticks(AUSSIE.passage.resetMost)) {
      st.phase = { kind: 'bounce', start: st.tick };
      launch(st, upInTheAir({ ...CENTRE }));
      say(st, 'bounce', null, CENTRE);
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
      return;
    }
    if (st.tick === settleAt(b)) {
      if (b.what === 'bounce') settleRuck(st, b);
      else if (b.what === 'kick' || b.what === 'shot') settleKick(st, b);
    }
    if (st.tick - b.t0 >= b.ticks) landed(st, b);
    return;
  }
  if (b.kind === 'loose') return contestLoose(st, b.at);

  const m = st.men[b.by]!;
  if (st.reboundFor === m.side && upfield(m.side, m.body.pos) >= 50) {
    st.reboundFor = null;
    say(st, 'rebound', m, m.body.pos);
  }
  stepCarry(st, m);
  if (st.ball.kind === 'held' && !inside(m.body.pos, 0.3)) {
    say(st, 'out', m, m.body.pos);
    end(st, 'out');
  }
}
