import { afterEach, describe, expect, it } from 'vitest';
import { migrateState, exportSave, loadSlot, __setStorage, __unlockSaves, importIntoSlot, slotKey, writeSlot } from '../../src/core/save';
import { leagueSlotState } from '../helpers/leagueSlot';
import { careerFixture } from '../helpers/playerCareer';
import { transferBetweenClubs } from '../../src/systems/playerTransfers';
import type { GameState } from '../../src/core/state';
import { archiveRetirees, closeClubSpell, openClubSpell, validatePlayerPopulation } from '../../src/systems/playerCareer';

afterEach(() => __setStorage(null));

describe('spoken names in career saves', () => {
  it('defaults to Automatic without writing a choice', () => {
    const loaded = migrateState(careerFixture());
    expect(loaded.ok && !('commentaryName' in loaded.state.squad[0]!)).toBe(true);
  });

  it.each(['big-red', 'turbo'] as const)('preserves %s across transfer, export, import and reload', async (choice) => {
    const bytes = new Map<string, string>();
    __setStorage({ getItem: k => bytes.get(k) ?? null, setItem: (k,v) => { bytes.set(k,v); }, removeItem: k => { bytes.delete(k); } });
    __unlockSaves();
    const s = await leagueSlotState();
    const p = s.squad[0]!;
    p.commentaryName = choice;
    s.freeAgents[0]!.commentaryName = 'none';
    const buyer = s.league.clubs.find(c => c.squad)!;
    buyer.cash = 1_000_000;
    const moved = transferBetweenClubs(s, s.clubId, buyer.id, p.id, 1000);
    if (!moved.ok) throw new Error(moved.message);
    expect(importIntoSlot(exportSave(moved.state), 1)).not.toBeNull();
    const loaded = loadSlot(1);
    expect(loaded.status).toBe('ok');
    if (loaded.status !== 'ok') return;
    expect(loaded.state.freeAgents[0]!.commentaryName).toBe('none');
    expect(loaded.state.league.clubs.find(c => c.id === buyer.id)!.squad!.find(m => m.id === p.id))
      .toMatchObject({ commentaryName: choice, name: p.name, stats: p.stats });
  });

  it.each(['auto', 'file.m4a', null, 5])('rejects unknown or malformed speech choices (%s)', value => {
    const s = careerFixture();
    Object.assign(s.squad[0]!, { commentaryName: value });
    expect(migrateState(s).ok).toBe(false);
  });
});

describe('the population save boundary', () => {
  it.each([
    (s: GameState) => { delete s.squad[0]!.clubHistory; },
    (s: GameState) => { s.squad[0]!.clubHistory!.spells[0]!.clubId = 'unknown'; },
    (s: GameState) => { s.squad[0]!.clubHistory!.spells[0]!.clubId = s.league.clubs.find(c => c.squad)!.id; },
    (s: GameState) => { s.squad[0]!.clubHistory!.spells[0]!.start.week = 0; },
    (s: GameState) => { s.squad[0]!.clubHistory!.spells[0]!.start.season = 2; },
    (s: GameState) => { s.freeAgents[0]!.clubHistory!.spells = s.squad[0]!.clubHistory!.spells; },
    (s: GameState) => { s.playerPopulation.shortlistIds.push(s.squad[0]!.id); },
    (s: GameState) => { s.playerPopulation.shortlistIds.push(s.playerPopulation.shortlistIds[0]!); },
    (s: GameState) => { s.playerPopulation.nextPlayerOrdinal = 0; },
    (s: GameState) => { s.playerPopulation.lastMarketIntakeSeason = 2; },
    (s: GameState) => { s.playerPopulation.lastAcademyIntakeSeason = -1; },
    (s: GameState) => { s.squad[0]!.clubHistory!.academyDiscountUsed = false; },
  ])('rejects invalid ownership/history/population without editing an occupied save', mutate => {
    const bytes = new Map<string, string>();
    __setStorage({ getItem: k => bytes.get(k) ?? null, setItem: (k,v) => { bytes.set(k,v); }, removeItem: k => { bytes.delete(k); } });
    __unlockSaves(); const s = careerFixture(); writeSlot(1, s);
    const original = bytes.get(slotKey(1)); const invalid = structuredClone(s); mutate(invalid);
    expect(validatePlayerPopulation(invalid)).not.toBeNull();
    expect(migrateState(invalid).ok).toBe(false);
    expect(importIntoSlot(JSON.stringify(invalid), 1)).toBeNull();
    expect(bytes.get(slotKey(1))).toBe(original);
  });
});

it('rejects a second player-club roster instead of treating it as another canonical owner', () => {
  const s = careerFixture();
  const p = openClubSpell(s.freeAgents[0]!, s.clubId, s, 'signing');
  s.freeAgents = s.freeAgents.slice(1); s.playerPopulation.shortlistIds = s.freeAgents.map(p => p.id);
  s.league.clubs[0]!.squad = [p];
  expect(validatePlayerPopulation(s)).not.toBeNull();
});

it('rejects overlapping spells, malformed dates, fee metadata and multiple open spells', () => {
  const s = careerFixture(); const p = s.squad[0]!;
  const released = closeClubSpell(p, { season: 1, week: 2 }, 'release');
  const returned = openClubSpell(released, 'player', { season: 1, week: 3 }, 'signing');
  s.week = 4; s.squad[0] = returned;
  expect(validatePlayerPopulation(s)).toBeNull();
  const history = returned.clubHistory!;
  for (const spells of [
    [{ ...history.spells[0]!, end: { season: 1, week: 4 } }, history.spells[1]!],
    [{ ...history.spells[0]!, transferFee: -1 }, history.spells[1]!],
    [{ ...history.spells[0]!, end: { season: 1, week: 1.5 } }, history.spells[1]!],
    [history.spells[1]!, history.spells[1]!],
  ]) {
    expect(validatePlayerPopulation({ ...s, squad: [{ ...returned, clubHistory: { ...history, spells } }, ...s.squad.slice(1)] })).not.toBeNull();
  }
});

it('archives cannot collide, carry future retirement dates, open spells or malformed progression', () => {
  const s = careerFixture(); const p = s.squad[0]!;
  const archived = archiveRetirees({ ...s, squad: s.squad.slice(1) }, [p], s);
  for (const patch of [
    { id: s.squad[1]!.id }, { retiredAt: { season: 2, week: 1 } }, { retiredAt: { season: 1, week: 0 } },
    { clubHistory: p.clubHistory }, { xp: -1 }, { level: 0 }, { unspentPoints: 1.5 }, { stats: {} }, { ceilings: {} }, { traits: [{ id: 'made-up', level: 1 }] },
  ]) {
    const invalid = { ...archived, playerPopulation: { ...archived.playerPopulation, retired: [{ ...archived.playerPopulation.retired[0]!, ...patch }] } } as GameState;
    expect(migrateState(invalid).ok).toBe(false);
  }
});
