import { describe, expect, it } from 'vitest';
import { Runner, replayTo } from '../../../src/match/core/engine';
import { boardOf } from '../../../src/match/aussie/board';
import { exitOf, inside } from '../../../src/match/aussie/ground';
import { playOut } from '../../../src/match/aussie/measure';
import { SPOTS, TEAMS, fitAt, ratingsAt } from '../../../src/match/aussie/sheets';
import { AussieSim } from '../../../src/match/aussie/sim';
import type { SwapInput } from '../../../src/match/aussie/inputs';
import { points } from '../../../src/match/aussie/snapshot';

const { local, mallee } = TEAMS as Record<string, (typeof TEAMS)[string]>;
const swing: SwapInput = { tick: 0, side: 'home', a: 0, b: 11 };
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

describe('the passages', () => {
  it('are the same match for the same seed, and another for another', () => {
    const a = playOut(local!, mallee!, 12);
    const b = playOut(local!, mallee!, 12);
    expect(b.events).toEqual(a.events);
    expect(plain(b.sim.snapshot())).toEqual(plain(a.sim.snapshot()));
    expect(playOut(local!, mallee!, 13).events).not.toEqual(a.events);
  });

  it('seek and replay to the same picture, with a swap made part way', () => {
    const swaps: SwapInput[] = [{ ...swing, tick: 200 }];
    const make = (seed: number) => new AussieSim(local!, mallee!, seed, swaps);
    const live = new Runner(make, 5);
    for (let i = 0; i < 1500; i++) live.step();
    const picture = plain(live.cur);
    live.seek(1500);
    expect(plain(live.cur)).toEqual(picture);
    expect(plain(replayTo(make, 5, 1500))).toEqual(picture);
  });

  it('finish, keep everyone and the ball in, and score what the events say', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new AussieSim(local!, mallee!, seed);
      let astray = 0;
      const n = { home: 0, away: 0 };
      while (!sim.finished) {
        sim.step();
        if (sim.finished) break;
        for (const m of sim.state.men) if (!inside(m.body.pos, -0.1)) astray++;
        for (const e of sim.state.events) if (e.side && (e.kind === 'goal' || e.kind === 'behind')) n[e.side] += e.kind === 'goal' ? 6 : 1;
      }
      expect(astray).toBe(0);
      expect(sim.state.passage).toBe(10);
      expect({ home: points(sim.state.score.home), away: points(sim.state.score.away) }).toEqual(n);
    }
  });

  it('score at the crossing the picture draws', () => {
    let seen = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new AussieSim(local!, mallee!, seed);
      const air = () => { const b = sim.snapshot().ball; return b.kind === 'air' ? b : null; };
      let flight = air();
      while (!sim.finished) {
        sim.step();
        for (const e of sim.finished ? [] : sim.state.events) if (e.kind === 'goal' && flight) {
          expect(exitOf(flight.from, flight.to)).toMatchObject({ kind: 'goal', side: e.side, at: e.at });
          expect(flight.leaves).toMatchObject({ kind: 'goal', at: e.at });
          seen++;
        }
        flight = air() ?? flight;
      }
    }
    expect(seen).toBeGreaterThan(8);
  });
});

describe('the magnet board', () => {
  it('waits for the stoppage, then moves both men and their opponents', () => {
    const sim = new AussieSim(local!, mallee!, 3, [{ ...swing, tick: 60 }]);
    let changed = -1;
    for (let i = 0; i < 6000 && changed < 0; i++) {
      sim.step();
      const board = boardOf(sim.snapshot().men, 'home');
      if (board[11] === 0) changed = sim.state.passage;
      else if (sim.tick > 60) expect(sim.state.pending.home).toEqual([0, 11]);
    }
    expect(changed).toBe(2);
    expect(sim.state.events.some((e) => e.kind === 'swap')).toBe(true);
    const board = boardOf(sim.snapshot().men, 'home');
    expect(board[0]).toBe(11);
    expect([...board].sort((a, b) => a - b)).toEqual(SPOTS.map((_, i) => i));
  });

  it('tells the rival nothing: a waiting swap changes no body, ball or roll before the stoppage', () => {
    const with_ = new AussieSim(local!, mallee!, 3, [{ ...swing, tick: 60 }]);
    const without = new AussieSim(local!, mallee!, 3);
    while (without.state.passage === 1) {
      const a = with_.snapshot();
      const b = without.snapshot();
      expect(a.men).toEqual(b.men);
      expect(a.ball).toEqual(b.ball);
      with_.step();
      without.step();
    }
  });

  it('can be cancelled, and ignores a swap that makes no sense', () => {
    const swaps: SwapInput[] = [{ ...swing, tick: 60 }, { ...swing, tick: 90, cancel: true }, { tick: 95, side: 'home', a: 4, b: 4 }, { tick: 96, side: 'home', a: 2, b: 40 }];
    expect(playOut(local!, mallee!, 3, swaps).events).toEqual(playOut(local!, mallee!, 3).events);
  });

  it('scales the stats by fit and counts height once', () => {
    expect([fitAt('key-defender', 'key-defender'), fitAt('key-defender', 'key-forward'), fitAt('key-defender', 'wing')]).toEqual([1, 0.92, 0.8]);
    const walsh = local!.men[0]!;
    expect(ratingsAt(walsh, 'key-defender').aerial).toBeCloseTo(82 + 4, 9);
    expect(ratingsAt(walsh, 'key-forward').aerial).toBeCloseTo(82 * 0.92 + 4, 9);
    expect(ratingsAt({ ...walsh, cm: 230 }, 'wing').aerial).toBeCloseTo(82 * 0.8 + 6, 9);
  });
});
