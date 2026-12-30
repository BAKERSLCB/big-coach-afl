import { describe, expect, it } from 'vitest';
import { runPlayerAssignmentQA, type AssignmentQAMode, type AssignmentQARole } from '../../src/qa/playerAssignments';
import type { GameState } from '../../src/core/state';
import { deepSquadText } from '../helpers/savedCareer';

const pairs = [
  { pack: 'au', difficulty: 'normal', role: 'starter', mode: 'auto' },
  { pack: 'au', difficulty: 'normal', role: 'bench', mode: 'auto' },
  { pack: 'uk', difficulty: 'normal', role: 'reserve', mode: 'auto' },
  { pack: 'uk', difficulty: 'normal', role: 'starter', mode: 'saved-manual' },
  { pack: 'au', difficulty: 'normal', role: 'bench', mode: 'qa-manual' },
] satisfies { pack: 'au' | 'uk'; difficulty: 'normal'; role: AssignmentQARole; mode: AssignmentQAMode }[];

describe('production Skills Camp QA', () => {
  it.each(pairs)('$pack $difficulty $role uses its matched decline career in $mode mode', async options => {
    const filename = `${options.pack}-week-4`;
    // Every player is most of the way to a level, so the camp earns a point to spend.
    const state = JSON.parse(deepSquadText(filename)) as GameState;
    const text = JSON.stringify({ ...state, squad: state.squad.map(p => ({ ...p, xp: 60 })) });
    const result = await runPlayerAssignmentQA({ ...options, source: { filename, text } });
    expect(result.problems).toEqual([]);
    expect(result.evidence).toBe('actual-paired-matches');
    expect(result.camp).toMatchObject({ intervals: 2, endWeek: 6, roundTrips: 2 });
    expect(result.decline).toMatchObject({ intervals: 2, endWeek: 6, roundTrips: 1 });
    expect(result.camp?.openingMatch.starters).toHaveLength(9);
    expect(result.camp?.openingMatch.bench).toHaveLength(4);
    expect(result.camp?.openingMatch.role).toBe('away');
    expect(result.decline?.openingMatch.role).toBe(options.role);
    expect(result.camp?.openingMatch.seed).toBe(result.decline?.openingMatch.seed);
    expect(result.camp?.development).toMatchObject({ weeklyXp: 0, matchXp: 0 });
    expect(result.receipt?.mode).toBe(options.mode === 'auto' ? 'auto' : 'manual');
    expect(result.camp?.development.effectiveXp).toBeCloseTo(result.receipt!.effectiveXp);
    if (options.mode !== 'auto') expect(result.receipt?.pointsSpent).toBe(0);
    if (options.mode === 'auto' && options.role === 'starter') expect(result.receipt?.pointsSpent).toBeGreaterThan(0);
  }, 60_000);
});
