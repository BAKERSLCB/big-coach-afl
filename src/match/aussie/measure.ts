// src/match/aussie/measure.ts — what happens over many seeds: the rates A1 is judged on and
// the paired comparison that shows what a swap gains and what it leaves. Run it with
// `npm run aussie` (scripts/aussie.ts); the tests use it on fewer seeds.
import { MAX_MATCH_TICKS, TICK_S } from '../core/engine';
import { otherSide, type Side } from './ground';
import { AussieSim } from './sim';
import type { SwapInput } from './inputs';
import type { TeamSheet } from './sheets';
import { points, type AussieEvent } from './snapshot';

export interface Tally {
  runs: number; passages: number; seconds: number;
  goals: number; behinds: number; outs: number; times: number;
  kicks: number; handballs: number; switches: number;
  marks: number; contested: number; grabs: number; intercepts: number; spoils: number; tackles: number; rebounds: number;
  points: Record<Side, number>;
  entries: Record<Side, number>;
  /** Long balls into the 50 marked by the side kicking them. */
  forwardMarks: Record<Side, number>;
  /** Kicks inside 50 meant for the full forward's spot, and how many of those were marked by his side. */
  deepTargets: Record<Side, number>;
  deepMarks: Record<Side, number>;
  wins: Record<Side, number>;
}
const pair = (): Record<Side, number> => ({ home: 0, away: 0 });
export const emptyTally = (): Tally => ({
  runs: 0, passages: 0, seconds: 0, goals: 0, behinds: 0, outs: 0, times: 0, kicks: 0, handballs: 0, switches: 0,
  marks: 0, contested: 0, grabs: 0, intercepts: 0, spoils: 0, tackles: 0, rebounds: 0,
  points: pair(), entries: pair(), forwardMarks: pair(), deepTargets: pair(), deepMarks: pair(), wins: pair(),
});

/** Play one seed out; every event in order, and the finished sim. */
export function playOut(home: TeamSheet, away: TeamSheet, seed: number, swaps: readonly SwapInput[] = []): { sim: AussieSim; events: AussieEvent[] } {
  const sim = new AussieSim(home, away, seed, swaps);
  const events: AussieEvent[] = [...sim.state.events];
  while (!sim.finished && sim.tick < MAX_MATCH_TICKS) {
    sim.step();
    if (!sim.finished) events.push(...sim.state.events);
  }
  return { sim, events };
}

export function measure(home: TeamSheet, away: TeamSheet, seeds: readonly number[], swaps: readonly SwapInput[] = []): Tally {
  const t = emptyTally();
  for (const seed of seeds) {
    const { sim, events } = playOut(home, away, seed, swaps);
    t.runs++;
    t.passages += sim.state.passage;
    t.seconds += sim.tick * TICK_S;
    let entry: Side | null = null;
    let deep = false;
    for (const e of events) {
      if (e.kind === 'goal') t.goals++;
      else if (e.kind === 'behind') t.behinds++;
      else if (e.kind === 'out') t.outs++;
      else if (e.kind === 'time') t.times++;
      else if (e.kind === 'kick') {
        t.kicks++;
        if (e.across) t.switches++;
        entry = e.inside50 ? e.side : null;
        deep = entry !== null && e.toSpot === 11;
        if (entry) t.entries[entry]++;
        if (entry && deep) t.deepTargets[entry]++;
      } else if (e.kind === 'handball') t.handballs++;
      else if (e.kind === 'spoil') t.spoils++;
      else if (e.kind === 'tackle') t.tackles++;
      else if (e.kind === 'rebound') t.rebounds++;
      else if (e.kind === 'mark') {
        t.marks++;
        if (e.contested) t.contested++;
        if (e.grab) t.grabs++;
        if (e.intercept) t.intercepts++;
        if (entry && e.side === entry) {
          t.forwardMarks[entry]++;
          if (deep) t.deepMarks[entry]++;
        }
        entry = null;
      }
    }
    const h = points(sim.state.score.home);
    const a = points(sim.state.score.away);
    t.points.home += h;
    t.points.away += a;
    if (h === a) {
      t.wins.home += 0.5;
      t.wins.away += 0.5;
    } else t.wins[h > a ? 'home' : 'away']++;
  }
  return t;
}

/** The same seeds with and without a swap: mean change a run, with its 95% half-width. */
export function compareSwap(home: TeamSheet, away: TeamSheet, seeds: readonly number[], swaps: readonly SwapInput[], side: Side = 'home'): Record<'for' | 'against' | 'margin' | 'marksInside' | 'marksConceded' | 'deepTargets' | 'deepMarks' | 'deepMarksConceded', { before: number; after: number; change: number; within: number }> {
  const them = otherSide(side);
  const read = (t: Tally): number[] => [t.points[side], t.points[them], t.points[side] - t.points[them], t.forwardMarks[side], t.forwardMarks[them], t.deepTargets[side], t.deepMarks[side], t.deepMarks[them]];
  const rows = seeds.map((s) => [read(measure(home, away, [s])), read(measure(home, away, [s], swaps))] as const);
  const col = (i: number) => {
    const n = rows.length;
    const before = rows.reduce((v, r) => v + r[0][i]!, 0) / n;
    const after = rows.reduce((v, r) => v + r[1][i]!, 0) / n;
    const change = after - before;
    const spread = rows.reduce((v, r) => v + (r[1][i]! - r[0][i]! - change) ** 2, 0) / Math.max(1, n - 1);
    return { before, after, change, within: 1.96 * Math.sqrt(spread / n) };
  };
  return { for: col(0), against: col(1), margin: col(2), marksInside: col(3), marksConceded: col(4), deepTargets: col(5), deepMarks: col(6), deepMarksConceded: col(7) };
}
