// The save format's own mark (docs/FORK.md): every save this game writes says whose it
// is, and a career from another Big Coach game is refused in plain words wherever it
// comes in, whatever version it claims, without a byte of it being written over.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../../src/core/events';
import {
  __flushSaveMeta, __setStorage, __unlockSaves, exportOriginalSave, exportSave, getSlotSummaries, importIntoSlotForPlayer, importSave,
  installImportedSave, isOtherGameSave, loadCareer, loadSlot, migrateState, MIGRATIONS, OTHER_GAME_TEXT, save, setActiveSlot, writeSlot,
} from '../../src/core/save';
import { SAVE_GAME, SAVE_VERSION, type GameState } from '../../src/core/state';
import { liveMatchKey, slotKey } from '../../src/core/storageKeys';
import { leagueSlotState } from '../helpers/leagueSlot';
import { stubLocalStorage, type MemStorage } from '../commercial/memStorage';

/** A career as the rugby league game exports it: the same shape, no mark, a version far ahead of ours. */
function leagueGameSave(state: GameState, over: object = {}): string {
  const { game: _game, ...career } = state;
  return JSON.stringify({ ...career, version: 66, ...over }, null, 2);
}

let career: GameState;
let storage: MemStorage;
beforeEach(async () => {
  bus.clear();
  storage = stubLocalStorage();
  __setStorage(storage); __unlockSaves(); setActiveSlot(1);
  career = await leagueSlotState('Mark FC');
});
afterEach(() => { bus.clear(); __setStorage(null); vi.unstubAllGlobals(); });

describe('the first save format', () => {
  it('is version 1, with nothing to upgrade from', () => {
    expect(SAVE_VERSION).toBe(1);
    expect(MIGRATIONS).toEqual([]);
  });

  it('writes the mark into every slot and export', () => {
    save(career);
    expect(JSON.parse(storage.getItem(slotKey(1))!)).toMatchObject({ game: SAVE_GAME, version: SAVE_VERSION });
    expect(JSON.parse(exportSave(career))).toMatchObject({ game: SAVE_GAME, version: SAVE_VERSION });
    expect(importSave(exportSave(career))).toMatchObject({ ok: true, state: career, repairs: [] });
  });
});

describe('a career from another Big Coach game', () => {
  it.each([
    ['at its own version', {}],
    ['at a version this game also has', { version: SAVE_VERSION }],
    ['at the next version of this game', { version: SAVE_VERSION + 1 }],
    ['with a match parked in it', { nrlLiveMatch: { season: 1, week: 1, seed: 7, tick: 40 } }],
    ['with another mark', { game: 'big-coach-something-else' }],
  ])('is refused %s with the same friendly line', (_label, over) => {
    const file = leagueGameSave(career, over);
    expect(isOtherGameSave(file)).toBe(true);
    expect(importSave(file)).toEqual({ ok: false, outcome: 'unsupported', reason: 'foreign', message: OTHER_GAME_TEXT });
    expect(installImportedSave(file, 1)).toMatchObject({ ok: false, message: OTHER_GAME_TEXT });
    expect(storage.map.size).toBe(0);
  });

  it('is not mistaken for a damaged or newer save of this game', () => {
    expect(isOtherGameSave(JSON.stringify({ ...career, version: SAVE_VERSION + 1 }))).toBe(false);
    expect(migrateState({ ...career, version: SAVE_VERSION + 1 })).toMatchObject({ ok: false, reason: 'future' });
    for (const text of ['', '{', '[]', '{}', JSON.stringify({ ...career, squad: null })]) expect(isOtherGameSave(text), text.slice(0, 20)).toBe(false);
  });

  it('leaves the club it would have replaced alone and says the line once, with no "Import failed"', async () => {
    save(career);
    __flushSaveMeta();
    storage.setItem(liveMatchKey(1), 'parked match');
    const before = new Map(storage.map);
    const notes: string[] = [];
    bus.on('ui:notify', n => { notes.push(n.text); });
    expect(await importIntoSlotForPlayer(leagueGameSave(career), 1)).toBeNull();
    expect(notes).toEqual([OTHER_GAME_TEXT]);
    expect(storage.map).toEqual(before);
  });

  it('in a slot is shown for what it is, never loaded and never written over', () => {
    const file = leagueGameSave(career);
    storage.setItem(slotKey(1), file);
    expect(getSlotSummaries()[0]).toMatchObject({ slot: 1, status: 'foreign', message: OTHER_GAME_TEXT });
    expect(loadSlot(1)).toMatchObject({ status: 'foreign', outcome: 'unsupported', message: OTHER_GAME_TEXT });
    expect(loadCareer(1).status).toBe('foreign');
    expect(writeSlot(1, career)).toBe(false);
    expect(exportOriginalSave(1)).toBe(file);
    expect(storage.getItem(slotKey(1))).toBe(file);
  });
});
