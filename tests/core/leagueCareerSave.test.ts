import { afterEach, describe, expect, it, vi } from 'vitest';
import { preparePack } from '../../src/content';
import { bus } from '../../src/core/events';
import { createNewGame, getState, loadState, setState, SAVE_VERSION } from '../../src/core/state';
import {
  __setStorage, __unlockSaves, installImportedSave,
  loadCareer, loadSlot, exportOriginalSave, setActiveSlot,
} from '../../src/core/save';
import { setCareerNamespace } from '../../src/core/storage/local';
import { DEV_TEST_PREFIX, slotKey } from '../../src/core/storageKeys';
import {
  advanceWeek, advanceWeeks, clearHeldWeek, clearSeasonHooks, clearTickHooks, failedIntervalProblem,
  registerTickHook, resumeWeek, weekHeld,
} from '../../src/core/time';
import { advanceWeekAsTapped, checkState, registerAllSystems } from '../../src/qa/soak';
import { setupStructuralDivisionCareer } from '../../src/systems/divisionCareer';
import { structuralAdvanceProblem } from '../../src/systems/competitionCalendar';
import { previewLeagueEntry } from '../../src/systems/leagueEntry';
import { confirmLeagueEntry } from '../../src/systems/leagueEntryCommit';
import { leagueCareerStateProblem } from '../../src/systems/leagueEntryValidation';
import { AU_CAREER_PROFILE } from '../../src/content/career/au';
import { progress } from '../data/leagueCareerFixtures';
import { savedText } from '../helpers/savedCareer';

afterEach(() => {
  __setStorage(null); setCareerNamespace(null);
  bus.clear(); clearHeldWeek(); clearTickHooks(); clearSeasonHooks();
  vi.unstubAllGlobals();
});

describe('saved League rollovers', () => {
  it.each(['au', 'uk'] as const)('%s Week 19 reloads and reaches the next-season choice', async (pack) => {
    await preparePack(pack);
    const original = savedText(`${pack}-week-19`);
    const bytes = new Map([[slotKey(1), original]]);
    const storage = {
      getItem: (key: string) => bytes.get(key) ?? null,
      setItem: (key: string, value: string) => { bytes.set(key, value); },
      removeItem: (key: string) => { bytes.delete(key); },
    };
    vi.stubGlobal('localStorage', storage);
    __setStorage(storage);
    __unlockSaves();
    setActiveSlot(1);
    expect(JSON.parse(original)).toMatchObject({ version: SAVE_VERSION, pack, season: 1, week: 19 });
    const loaded = loadCareer(1);
    if (loaded.status !== 'ok') throw new Error(JSON.stringify(loaded));
    expect(loaded.repairs).toEqual([]);
    expect(bytes.get(slotKey(1))).toBe(original);
    loadState(loaded.state);
    registerAllSystems();

    const { calendar, leagueCareer } = loaded.state.competitions!;
    const leagueId = leagueCareer!.accepted!.leagueId;
    expect(leagueCareer!.phase).toBe('active');
    expect(calendar!.elapsedIntervals).toBe(18);
    const lastInterval = calendar!.slots.length;
    expect(lastInterval).toBeGreaterThan(18);
    const blocks: string[] = [];
    bus.on('week:blocked', ({ reason }) => { blocks.push(reason); });
    for (let interval = 19; interval <= lastInterval; interval++) {
      advanceWeekAsTapped();
      expect(blocks).toEqual([]);
      expect(failedIntervalProblem()).toBeNull();
      expect(weekHeld()).toBe(false);
      expect(getState().competitions!.calendar!.elapsedIntervals).toBe(interval);
      expect(checkState(getState())).toEqual([]);
    }

    const closed = getState();
    expect(closed.season).toBe(1);
    expect(closed.history.map(({ season }) => season)).toEqual([1]);
    expect(closed.competitions!.leagueCareer).toMatchObject({ phase: 'next-season-choice', accepted: { leagueId } });
    expect(leagueCareerStateProblem(closed)).toBeNull();
    // The final interval must have saved the choice without help from the test.
    const reloaded = loadCareer(1);
    if (reloaded.status !== 'ok') throw new Error(JSON.stringify(reloaded));
    expect(reloaded.repairs).toEqual([]);
    expect(reloaded.state).toEqual(closed);
    loadState(reloaded.state);
    advanceWeek();
    expect(getState()).toBe(reloaded.state);

    const entry = previewLeagueEntry(getState(), leagueId);
    if (!entry.ok) throw new Error(entry.message);
    expect(confirmLeagueEntry(entry.preview)).toMatchObject({ ok: true });
    expect(getState()).toMatchObject({ pack, season: 2, week: 1, competitions: {
      leagueCareer: { phase: 'active', accepted: { leagueId } },
    } });
    expect(loadSlot(1)).toMatchObject({ status: 'ok', repairs: [], state: getState() });
  }, 120_000);
});

describe('the League career marker at the save boundary', () => {
  it('refuses any marked load/import and advancement even in DEV for unsupported prototype markers', () => {
    setCareerNamespace(DEV_TEST_PREFIX); createNewGame('Inactive', 573);
    const state = setupStructuralDivisionCareer(AU_CAREER_PROFILE, 573);
    state.competitions!.leagueCareer = progress();
    setState(state); const before = JSON.stringify(getState());
    expect(structuralAdvanceProblem(state)).toMatch(/invalid|unsupported/i);
    advanceWeek(); advanceWeeks(3); expect(JSON.stringify(getState())).toBe(before);
    const bytes = new Map([[DEV_TEST_PREFIX + slotKey(1), before]]);
    __setStorage({getItem: k => bytes.get(k) ?? null, setItem: (k,v) => {bytes.set(k,v);}, removeItem: k => {bytes.delete(k);}}); __unlockSaves();
    expect(installImportedSave(before, 1).ok).toBe(false);
    expect(loadSlot(1).status).toBe('corrupt');
    expect(exportOriginalSave(1)).toBe(before);
  });

  it('also refuses malformed markers without a calendar and refuses held continuation', () => {
    createNewGame('Inactive', 7); setState({competitions: {schemaVersion: 1, instances: [], leagueCareer: progress()}});
    const before = JSON.stringify(getState()); advanceWeek(); advanceWeeks(2); expect(JSON.stringify(getState())).toBe(before);
    createNewGame('Held', 7); registerTickHook('hold', 1, ctx => ctx.hold!(), {trials: true}); advanceWeek();
    expect(weekHeld()).toBe(true); setState({competitions: {schemaVersion: 1, instances: [], leagueCareer: progress()}});
    const held = JSON.stringify(getState()); resumeWeek(); expect(JSON.stringify(getState())).toBe(held); expect(weekHeld()).toBe(true);
  });
});
