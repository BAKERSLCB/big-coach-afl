// src/match/aussie/sim.ts — the Aussie rules passages as a MatchSim for the shared engine.
// One tick takes the coach's inputs, steps the play, then moves all 24 bodies. Deterministic:
// the same sheets, seed and board moves give the same match, tick for tick.
import type { MatchSim } from '../core/engine';
import { makeBody, maxSpeedFor } from '../core/body';
import { makeRng } from '../../utils/rng';
import { attackDir, type Side } from './ground';
import { SPOTS, ratingsAt, type TeamSheet } from './sheets';
import { commitSwaps, queueSwap } from './board';
import { bounceSpot, ballSpot, moveOthers, settle } from './jobs';
import { startPassage, stepPlay } from './play';
import type { AussieSnapshot, AussieState, Ball, Man, SwapInput } from './state';

const SIDES: readonly Side[] = ['home', 'away'];

/** How high the ball is, metres. The view and the shadow both use this. */
export function flightLift(b: Extract<Ball, { kind: 'flight' }>, tick: number): number {
  const u = Math.max(0, Math.min(1, (tick - b.t0) / b.ticks));
  return b.lift0 + (b.lift1 - b.lift0) * u + 4 * b.peak * u * (1 - u);
}

export class AussieSim implements MatchSim<AussieSnapshot> {
  readonly state: AussieState;

  /** `swaps` is read live, so the lab can add to it as the match is watched. */
  constructor(home: TeamSheet, away: TeamSheet, seed: number, private readonly swaps: readonly SwapInput[] = []) {
    const teams = { home, away };
    const men: Man[] = SIDES.flatMap((side, s) => SPOTS.map((spot, who) => {
      const f = teams[side].men[who]!;
      return {
        id: s * SPOTS.length + who, side, who, spot: who,
        body: makeBody({ x: 0, y: 0 }, maxSpeedFor(f.stats.speed), { x: attackDir(side), y: 0 }),
        ratings: ratingsAt(f, spot.position), act: null, stunned: 0, lead: null, leadAgain: 0, runUp: 0,
      };
    }));
    for (const m of men) m.body.pos = bounceSpot(m);
    this.state = {
      tick: 0, rng: makeRng(seed), teams, men, ball: { kind: 'loose', at: { x: 50, y: 38 } },
      phase: { kind: 'reset', start: 0 }, carry: null, possession: null, reboundFor: null, lastTouch: null,
      score: { home: { goals: 0, behinds: 0 }, away: { goals: 0, behinds: 0 } },
      passage: 0, passageStart: 0, pending: { home: null, away: null }, events: [], finished: false,
    };
    // Swaps made before the first bounce are the starting board, one after another.
    for (const s of swaps) if (s.tick === 0) {
      queueSwap(this.state, s);
      commitSwaps(this.state);
    }
    startPassage(this.state);
    for (const m of men) m.body.pos = bounceSpot(m);
  }

  get tick(): number {
    return this.state.tick;
  }
  get finished(): boolean {
    return this.state.finished;
  }

  step(): void {
    const st = this.state;
    if (st.finished) return;
    st.events = [];
    for (const s of this.swaps) if (s.tick === st.tick && s.tick > 0) queueSwap(st, s);
    st.tick++;
    stepPlay(st);
    if (st.finished) return;
    moveOthers(st);
    settle(st);
  }

  snapshot(): AussieSnapshot {
    const st = this.state;
    const b = st.ball;
    const at = ballSpot(st);
    return {
      tick: st.tick, phase: st.phase.kind, phaseStart: st.phase.start, reason: st.phase.kind === 'dead' ? st.phase.reason : null,
      passage: st.passage,
      men: st.men.map((m) => ({
        id: m.id, side: m.side, who: m.who, spot: m.spot,
        x: m.body.pos.x, y: m.body.pos.y, vx: m.body.vel.x, vy: m.body.vel.y, hx: m.body.heading.x, hy: m.body.heading.y,
        act: m.act?.kind ?? null, actAt: m.act?.at ?? 0, leading: m.lead !== null,
      })),
      ball: {
        x: at.x, y: at.y, lift: b.kind === 'flight' ? flightLift(b, st.tick) : b.kind === 'held' ? 1 : 0,
        holder: b.kind === 'held' ? b.by : null,
        side: st.possession,
        flight: b.kind === 'flight' ? { what: b.what, from: b.from, to: b.to, t0: b.t0, ticks: b.ticks, target: b.target, by: b.by } : null,
      },
      setShot: !!st.carry?.setShot,
      score: { home: { ...st.score.home }, away: { ...st.score.away } },
      pending: { ...st.pending },
      events: st.events,
    };
  }
}
