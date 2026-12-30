// What the call buttons promise, against what happens: the percentages on them are the ones on the ground.
import { describe, expect, it, vi } from 'vitest';
import { entryMarks, previewCall } from '../../../src/match/aussie/board';
import { readEntries } from '../../../src/match/aussie/measure';
import { TEAMS } from '../../../src/match/aussie/sheets';
import { AussieSim } from '../../../src/match/aussie/sim';

const { local, mallee } = TEAMS as Record<string, (typeof TEAMS)[string]>;
const seeds = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
vi.setConfig({ testTimeout: 60_000 });

describe('what the buttons promise', () => {
  // Sixty matches is three or four points either side of the truth.
  // `npm run aussie -- --call long` reads them over 400 (tuning reference, "The three calls").
  it('Extra back: he is there for most of the kicks to their best tall, who marks far fewer, as the button says', () => {
    const was = readEntries(local!, mallee!, seeds(60), 'away', null);
    const now = readEntries(local!, mallee!, seeds(60), 'away', 'extra');
    const { end } = previewCall('extra', 'home', { home: local!, away: mallee! }, new AussieSim(local!, mallee!, 1).snapshot());
    expect(now.there).toBeGreaterThan(54);
    expect(now.marked).toBeLessThan(was.marked - 8);
    expect(Math.abs(end!.before - was.marked)).toBeLessThan(8);
    expect(Math.abs(end!.after - now.marked)).toBeLessThan(8);
  });

  it('Go long: he marks more of them when he has it over his man, as the button says', () => {
    const was = readEntries(mallee!, local!, seeds(60), 'home', null);
    const now = readEntries(mallee!, local!, seeds(60), 'home', 'long');
    const { end } = previewCall('long', 'home', { home: mallee!, away: local! }, new AussieSim(mallee!, local!, 1).snapshot());
    expect(now.kicks).toBeGreaterThan(was.kicks * 1.5);
    expect(now.marked).toBeGreaterThan(was.marked);
    expect(Math.abs(end!.before - was.marked)).toBeLessThan(8);
    expect(Math.abs(end!.after - now.marked)).toBeLessThan(8);
  });

  it('is better the more he has on his man, and an extra man never helps him', () => {
    for (const kind of [null, 'long', 'extra'] as const) for (let edge = -30; edge < 30; edge += 5) expect(entryMarks(edge + 5, kind)).toBeGreaterThanOrEqual(entryMarks(edge, kind));
    for (let edge = -30; edge <= 30; edge += 5) expect(entryMarks(edge, 'extra')).toBeLessThan(entryMarks(edge, null));
  });
});
