import { describe, expect, it } from 'vitest';
import { compareSwap, measure } from '../../../src/match/aussie/measure';
import { TEAMS } from '../../../src/match/aussie/sheets';

// Wide bands on few seeds, so this catches a broken match and not a tuning change. The
// readings to tune from come from `npm run aussie` on hundreds.
describe('what A1 is judged on', () => {
  const seeds = (n: number, from = 1): number[] => Array.from({ length: n }, (_, i) => from + i);

  it('is a game of kicks, marks and scores between even sides', () => {
    const t = measure(TEAMS.even!, TEAMS.even2!, seeds(40));
    const each = (n: number): number => n / t.passages;
    expect(each(t.kicks)).toBeGreaterThan(4);
    expect(each(t.marks)).toBeGreaterThan(2.5);
    expect(each(t.tackles)).toBeGreaterThan(1.5);
    expect(t.goals / (t.goals + t.behinds)).toBeGreaterThan(0.45);
    expect(t.goals / (t.goals + t.behinds)).toBeLessThan(0.65);
    expect(each(t.times)).toBeLessThan(0.12);
    expect([t.switches, t.rebounds, t.grabs, t.intercepts, t.spoils].every((n) => n > 0)).toBe(true);
  }, 60_000);

  it('gives a swing something at one end and costs something at the other', () => {
    const s = compareSwap(TEAMS.local!, TEAMS.mallee!, seeds(60), [{ tick: 0, side: 'home', a: 0, b: 11 }]);
    expect(s.deepMarks.change).toBeGreaterThan(s.deepMarks.within);
    expect(s.deepMarksConceded.change).toBeGreaterThan(s.deepMarksConceded.within);
  }, 60_000);
});
