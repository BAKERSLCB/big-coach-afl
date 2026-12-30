import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewGame, getState, SAVE_VERSION } from '../../src/core/state';
import { __setStorage, __unlockSaves, exportSave, importSave, load, loadSlot, save, setActiveSlot } from '../../src/core/save';
import { setCareerNamespace } from '../../src/core/storage/local';
import { slotKey } from '../../src/core/storageKeys';
import { bus } from '../../src/core/events';
import { initLeague } from '../../src/systems/fixtures';
import { generateFreeAgent, generatePlayer, generatePlayerAround } from '../../src/data/player';
import { generateProspects } from '../../src/systems/youth';
import { makeRng } from '../../src/utils/rng';

let bytes: Map<string, string>;
beforeEach(() => {
  bytes = new Map(); bus.clear(); setCareerNamespace(null); __unlockSaves(); setActiveSlot(1);
  __setStorage({ getItem: k => bytes.get(k) ?? null, setItem: (k, v) => { bytes.set(k, v); }, removeItem: k => { bytes.delete(k); } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { setCareerNamespace(null); __setStorage(null); bus.clear(); vi.restoreAllMocks(); });

describe('player stats in saves (#536)', () => {
  it('generates only Handling and Kicking for squad, rivals, free agents and juniors', () => {
    createNewGame('Generation', 536); initLeague(getState()); const s = getState(); const rng = makeRng(536);
    const players = [...s.squad, ...s.freeAgents, ...s.league.clubs.flatMap(c => c.squad ?? []),
      generatePlayer(rng), generatePlayerAround(rng, 60), generateFreeAgent(rng, 60), ...generateProspects(rng, 3)];
    for (const p of players) {
      expect(p.stats).not.toHaveProperty('skill');
      for (const key of ['handling', 'kicking'] as const) {
        expect(p.stats[key]).toBeGreaterThanOrEqual(1); expect(p.stats[key]).toBeLessThanOrEqual(100);
      }
    }
  });
  it('round-trips a current career and export with distinct Handling and Kicking', () => {
    const s = createNewGame('Round-trip', 536); initLeague(s); const state = getState();
    state.squad[0]!.stats.handling = 31.5; state.squad[0]!.stats.kicking = 87.25;
    expect(state.version).toBe(SAVE_VERSION); save(state);
    expect(JSON.parse(bytes.get(slotKey(1))!).version).toBe(SAVE_VERSION);
    expect(load()).toEqual(state);
    expect(importSave(exportSave(state))).toMatchObject({ ok: true, state });
  });
  it.each(['skill', 'handling', 'kicking'] as const)('refuses a player carrying a skill stat or missing %s', field => {
    const s = createNewGame('Invalid', 536);
    const stats = s.squad[0]!.stats as unknown as Record<string, unknown>;
    if (field === 'skill') stats.skill = 50; else delete stats[field];
    const raw = JSON.stringify(s); bytes.set(slotKey(1), raw);
    expect(loadSlot()).toMatchObject({ status: 'corrupt' });
    expect(importSave(raw).ok).toBe(false);
    expect(bytes.get(slotKey(1))).toBe(raw);
  });
});

it.each([{ xp: -1 }, { xp: null }, { level: 0 }, { level: 1.5 }, { unspentPoints: -1 }, { unspentPoints: 0.5 }])('rejects malformed progression fields %j', fields => {
  const s = createNewGame('XP validation', 539);
  const raw = JSON.stringify({ ...s, squad: [{ ...s.squad[0]!, ...fields }, ...s.squad.slice(1)] });
  expect(importSave(raw).ok).toBe(false);
});
