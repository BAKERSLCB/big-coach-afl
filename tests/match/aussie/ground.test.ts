import { describe, expect, it } from 'vitest';
import { CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH, attackDir, endsIn, exitOf, fromOwn, goalOf, halfWidthAt, inside, keepIn, upfield } from '../../../src/match/aussie/ground';

const from = { x: 80, y: CENTRE.y };
/** A straight kick from in front that crosses the goal line `off` metres from the middle. */
const over = (off: number) => exitOf(from, { x: 104, y: CENTRE.y + (off * 24) / 20 }, 1)!;

describe('the oval', () => {
  it('meets the outer posts and holds the centre', () => {
    expect(inside(CENTRE)).toBe(true);
    expect(halfWidthAt(LENGTH)).toBeCloseTo(HALF_MOUTH, 6);
    expect(halfWidthAt(50)).toBeCloseTo(38, 6);
    expect(inside({ x: 2, y: 2 })).toBe(false);
  });

  it('scores a goal between the inner posts and a behind outside them', () => {
    expect(over(0)).toMatchObject({ kind: 'goal', side: 'home' });
    expect(over(HALF_GOAL - 0.05).kind).toBe('goal');
    expect(over(HALF_GOAL + 0.05).kind).toBe('behind');
    expect(over(-HALF_MOUTH + 0.05).kind).toBe('behind');
    expect(exitOf({ x: 20, y: 38 }, { x: -4, y: 38 }, 1)).toMatchObject({ kind: 'goal', side: 'away' });
  });

  it('calls an inner post a behind and an outer post out', () => {
    // Straight along the line of each post, so the crossing is exactly on it.
    expect(exitOf({ x: 80, y: CENTRE.y + HALF_GOAL }, { x: 104, y: CENTRE.y + HALF_GOAL }, 1)!.kind).toBe('behind');
    expect(exitOf({ x: 80, y: CENTRE.y + HALF_MOUTH }, { x: 104, y: CENTRE.y + HALF_MOUTH }, 1)!).toMatchObject({ kind: 'boundary', side: null });
  });

  it('goes out where the path crosses the oval, not where it lands', () => {
    const x = exitOf({ x: 50, y: 60 }, { x: 50, y: 90 }, 1)!;
    expect(x.kind).toBe('boundary');
    expect(x.at.y).toBeCloseTo(76, 6);
    expect(x.t).toBeCloseTo(16 / 30, 6);
    expect(exitOf({ x: 50, y: 60 }, { x: 50, y: 70 }, 1)).toBeNull();
  });

  it('agrees with itself: every point it lets out is out, and every one it keeps is in', () => {
    for (let i = 0; i < 400; i++) {
      const to = { x: (i * 7.3) % 120 - 10, y: (i * 11.9) % 96 - 10 };
      const x = exitOf(CENTRE, to, 1);
      expect(x === null).toBe(inside(to));
      if (x) expect(inside(keepIn(x.at, 0.01), 0)).toBe(true);
    }
  });

  it('turns round for both sides at every change of ends, and gives the score to whoever is kicking there', () => {
    expect([1, 2, 3, 4].map(endsIn)).toEqual([1, -1, 1, -1]);
    for (const quarter of [1, 2, 3, 4]) {
      const ends = endsIn(quarter);
      for (const side of ['home', 'away'] as const) {
        const goal = goalOf(side, ends);
        expect(goal.x).toBe(attackDir(side, ends) > 0 ? LENGTH : 0);
        expect(upfield(side, goal, ends)).toBe(LENGTH);
        expect(upfield(side, fromOwn(side, 14, 36, ends), ends)).toBe(14);
        // Straight through the middle at the end he is kicking to.
        expect(exitOf(CENTRE, { x: goal.x + attackDir(side, ends) * 4, y: CENTRE.y }, ends)).toMatchObject({ kind: 'goal', side });
      }
      expect(goalOf('home', ends).x + goalOf('away', ends).x).toBe(LENGTH);
    }
  });
});
