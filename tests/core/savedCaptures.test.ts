// Every career in tests/fixtures/saves loads as it was written: no repairs, no changed
// field and no broken invariant. scripts/save-captures.ts writes them.
import { readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { preparePack } from '../../src/content';
import { __setStorage, __unlockSaves, importSave, installImportedSave, loadCareer, setActiveSlot } from '../../src/core/save';
import { SAVE_GAME, SAVE_VERSION } from '../../src/core/state';
import { slotKey } from '../../src/core/storageKeys';
import { checkState } from '../../src/qa/soak';
import { savedCareer, savedMatch, savedText } from '../helpers/savedCareer';
import { stubLocalStorage } from '../commercial/memStorage';

const names = readdirSync(new URL('../fixtures/saves/', import.meta.url))
  .filter(name => name.endsWith('.json.gz')).map(name => name.replace(/\.json\.gz$/, ''));
const matches = names.filter(name => name.endsWith('-match'));
const careers = names.filter(name => !matches.includes(name));

afterEach(() => { __setStorage(null); vi.unstubAllGlobals(); });

describe('saved careers', () => {
  it('cover both packs from the first choice to the next season', () => {
    for (const pack of ['au', 'uk']) for (const point of ['initial-choice', 'active', 'week-4', 'week-14', 'week-19', 'next-season-choice']) {
      expect(careers).toContain(`${pack}-${point}`);
    }
    expect(matches).toHaveLength(4);
  });

  it.each(careers)('%s loads and imports unchanged', async name => {
    const text = savedText(name), raw = savedCareer(name);
    await preparePack(raw.pack ?? 'au');
    expect(raw).toMatchObject({ game: SAVE_GAME, version: SAVE_VERSION });
    const storage = stubLocalStorage();
    __setStorage(storage); __unlockSaves(); setActiveSlot(1);
    storage.setItem(slotKey(1), text);
    const loaded = loadCareer(1);
    if (loaded.status !== 'ok') throw new Error(JSON.stringify(loaded));
    expect(loaded.repairs).toEqual([]);
    expect(loaded.state).toEqual(raw);
    expect(checkState(loaded.state)).toEqual([]);
    expect(storage.getItem(slotKey(1))).toBe(text);
    expect(installImportedSave(text, 2)).toMatchObject({ ok: true, repairs: [], state: raw });
  });

  it.each(matches)('%s belongs to its career', name => {
    const career = savedCareer(name.replace(/-match$/, ''));
    const match = savedMatch(name.replace(/-match$/, ''));
    expect(match).toMatchObject({ season: career.season, week: career.week });
    expect([match.homeId, match.awayId]).toContain(career.clubId);
    expect(importSave(JSON.stringify({ ...career, nrlLiveMatch: match }))).toMatchObject({ ok: true });
  });
});
