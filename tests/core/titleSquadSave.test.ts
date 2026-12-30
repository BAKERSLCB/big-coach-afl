// The squad behind each League title (#578).
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { validateInput } from '../../src/core/saveValidation';
import { loadState, type GameState } from '../../src/core/state';
import { generateLeagueCareerUIFixtures } from '../../src/qa/leagueCareer';
import { closeScreen } from '../../src/ui/dom';
import { openHistoryScreen } from '../../src/ui/screens/history';
import { stubDocument, type StubNode } from '../ui/stubDom';

const saves = new Map<string, GameState>();
beforeAll(async () => {
  const run = await generateLeagueCareerUIFixtures({ pack: 'au', seed: 42, seasons: 2, titleRewards: true, snapshot: (name, s) => saves.set(name, s) });
  expect(run.problems).toEqual([]);
}, 240_000);
afterEach(() => { closeScreen(); vi.unstubAllGlobals(); });

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const closed = (season = 1) => clone(saves.get(`season-${season}-closed`)!);
const trophies = (s: GameState): StubNode => {
  stubDocument();
  loadState(s);
  const history = openHistoryScreen() as unknown as StubNode;
  history.querySelector('[data-seg="trophies"]')?.click();
  return history;
};

describe('recording it', () => {
  it('keeps everyone at the club in the week the title was won', () => {
    const s = closed();
    const league = s.history[0]!.league!;
    expect(s.history[0]!.premiership).toBe(true);
    expect(league.titleSquad).toEqual(s.squad.map(p => [p.id, p.name]));
    // Decided in the calendar's last week, so nobody can have come or gone since.
    expect(league.lastPlayerFinal!.fixtureId).toBe(league.final!.fixtureId);
    expect(league.lastPlayerFinal!.slot).toBe(s.competitions!.calendar!.slots.length);
  });

  it('stays as it was after the next season, and costs under 1.5 KB a title', () => {
    const first = closed().history[0]!.league!.titleSquad!;
    const later = closed(2);
    expect(later.history[0]!.league!.titleSquad).toEqual(first);
    expect(later.squad.map(p => p.id)).not.toEqual(first.map(([id]) => id));
    expect(JSON.stringify(first).length).toBeLessThan(1500);
  });
});

it('shows a title with no squad recorded', () => {
  const s = closed(2);
  for (const row of s.history) delete row.league!.titleSquad;
  const titles = trophies(s).querySelectorAll('[data-league-title]');
  expect(titles).toHaveLength(2);
  for (const title of titles) {
    expect(title.words()).toContain('No squad on record for this one.');
    expect(title.querySelector('[data-trophy-player-id]')).toBeNull();
  }
});

it('refuses a broken squad', () => {
  for (const bad of [[], [['id']], [['id', '']], [['a', 'A'], ['a', 'B']], [['a', 'A', 1]], 'squad']) {
    const s = closed();
    (s.history[0]!.league as unknown as Record<string, unknown>).titleSquad = bad;
    expect(validateInput(s as unknown as Record<string, unknown>)).toBeTruthy();
  }
});

it('shows each title with its squad under Trophies, newest first, and changes nothing', () => {
  const s = closed(2);
  const before = JSON.stringify(s);
  const titles = trophies(s).querySelectorAll('[data-league-title]');
  expect(titles.map(t => t.getAttribute('data-league-title'))).toEqual(['2', '1']);
  for (const [i, title] of titles.entries()) {
    const squad = s.history[1 - i]!.league!.titleSquad!;
    expect(title.words()).toContain('The squad that won it');
    expect(title.querySelectorAll('[data-trophy-player-id]').map(li => li.words().trim())).toEqual(squad.map(([, name]) => name));
  }
  expect(JSON.stringify(s)).toBe(before);
});
