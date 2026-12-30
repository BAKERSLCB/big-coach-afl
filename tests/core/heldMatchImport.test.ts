// Importing a career with a match held in it: the pair is written whole or not at all,
// and whatever another tab does meanwhile, its career is never overwritten.
import { afterEach, expect, it, vi } from 'vitest';
import {
  __setStorage,
  __unlockSaves,
  exportRecoverySaves,
  installImportedSave,
  loadCareer,
  loadSlot,
  migrateState,
  setActiveSlot,
  writeSlot
} from '../../src/core/save';
import { getState, loadState, type GameState } from '../../src/core/state';
import { preparePack } from '../../src/content';
import { bus, type Events } from '../../src/core/events';
import { liveMatchKey, saveMetaKey, slotKey } from '../../src/core/storageKeys';
import { advanceWeek, clearHeldWeek, clearSeasonHooks, clearTickHooks, weekHeld } from '../../src/core/time';
import { registerAllSystems } from '../../src/qa/soak';
import { captureOpenCupEntryPreview, confirmOpenCupChoice } from '../../src/systems/openCupEntryCommit';
import { readLiveMatch } from '../../src/systems/liveMatchRecord';
import { savedCareer, savedMatch, savedText } from '../helpers/savedCareer';

function store() {
  const bytes = new Map<string, string>();
  const storage = {
    getItem: (k: string) => bytes.get(k) ?? null,
    setItem: (k: string, v: string) => {
      bytes.set(k, v);
    },
    removeItem: (k: string) => {
      bytes.delete(k);
    }
  };
  vi.stubGlobal('localStorage', storage);
  __setStorage(storage);
  __unlockSaves();
  setActiveSlot(1);
  return bytes;
}
afterEach(() => {
  bus.clear();
  clearHeldWeek();
  clearSeasonHooks();
  clearTickHooks();
  __setStorage(null);
  vi.unstubAllGlobals();
});
it.each(['au', 'uk'] as const)('%s Week 6 restores its held match, resumes saved progress and expires an unanswered cup entry', async (pack) => {
  await preparePack(pack);
  const bytes = store();
  const old = savedCareer(`${pack}-week-6`);
  const sidecar = savedText(`${pack}-week-6-match`);
  const live = savedMatch(`${pack}-week-6`);
  expect(old).toMatchObject({ pack, season: 1, week: 6 });
  expect(live).toMatchObject({ tick: 720, calls: [], plans: [] });
  const envelope = JSON.stringify({ ...old, nrlLiveMatch: live }, null, 2);
  expect(installImportedSave(envelope, 1).ok).toBe(true);
  const loaded = loadCareer(1);
  if (loaded.status !== 'ok') throw Error(JSON.stringify(loaded));
  expect(loaded.repairs).toEqual([]);
  expect(bytes.get(liveMatchKey(1))).toBe(sidecar);
  expect(readLiveMatch()).toEqual(live);
  const { fixtureId, competitionId, slot, homeId, awayId, round, seed, calls, plans } = live;
  const identity = { id: fixtureId, competitionId, slot, homeId, awayId, round };
  const kickOff = () => {
    const started: { match?: Events['match:started'] } = {};
    const off = bus.on('match:started', match => { started.match = match; });
    try { advanceWeek(); } finally { off(); }
    if (!started.match) throw Error('Parked fixture did not start');
    expect(weekHeld()).toBe(true);
    expect(started.match.fixture).toMatchObject(identity);
    expect(started.match.live.seed).toBe(seed);
    return started.match;
  };
  loadState(loaded.state);
  registerAllSystems();
  const selection = captureOpenCupEntryPreview();
  if (!selection.ok) throw Error(selection.message);
  const opened = kickOff();
  expect(opened.live).toMatchObject({ calls, plans });
  expect(opened.live.resumeAt ?? 0).toBe(live.tick);
  expect(confirmOpenCupChoice({ ...selection.preview, choice: 'enter' })).toMatchObject({ ok: false, reason: 'held' });

  // Record more progress, then verify the same fixture resumes it after a reload.
  const tick = live.tick + 24;
  expect(opened.live.onProgress?.([], tick, [])).toBe(true);
  expect(readLiveMatch()).toMatchObject({ fixtureId, seed, tick });
  clearHeldWeek();
  bus.clear();
  const reloaded = loadCareer(1);
  if (reloaded.status !== 'ok') throw Error(JSON.stringify(reloaded));
  expect(reloaded.state.week).toBe(6);
  loadState(reloaded.state);
  registerAllSystems();
  const match = kickOff();
  expect(match.live.resumeAt).toBe(tick);
  bus.emit('match:finished', {
    fixture: match.fixture,
    result: {
      homeScore: 12,
      awayScore: 0,
      events: [],
      injuries: [],
      stats: { possession: [50, 50], tackles: [0, 0], errors: [0, 0], tries: [0, 0] },
      weather: 'clear',
      momentumTimeline: []
    }
  });
  expect(getState().week).toBe(7);
  expect(getState().competitions!.openCupEntry!.current.resolution).toBe('expired');
  expect(loadSlot(1)).toMatchObject({ status: 'ok', state: { week: 7 } });
  expect(readLiveMatch()).toBeNull();
});
it('rejects corrupt finance, population, cap, entry, history and runtime before replacing an occupied slot', () => {
  const bytes = store(),
    initial = savedCareer('au-active');
  expect(installImportedSave(JSON.stringify(initial), 1).ok).toBe(true);
  const destination = bytes.get(slotKey(1));
  bytes.set(liveMatchKey(1), 'parked');
  const old = savedCareer('au-next-season-choice');
  for (const mutate of [
    (s: GameState) => {
      s.finance[0]!.prize = NaN;
    },
    (s: GameState) => {
      s.playerPopulation.lastMarketIntakeSeason++;
    },
    (s: GameState) => {
      s.capAccount.tier = 'premier';
    },
    (s: GameState) => {
      s.competitions!.leagueCareer!.accepted!.receiptId = 'wrong';
    },
    (s: GameState) => {
      s.history = [];
    },
    (s: GameState) => {
      s.competitions!.instances[0]!.definition.lineup.onField = 1;
    }
  ]) {
    const derived = structuredClone(old);
    mutate(derived);
    expect(installImportedSave(JSON.stringify(derived), 1).ok).toBe(false);
    expect(bytes.get(slotKey(1))).toBe(destination);
    expect(bytes.get(liveMatchKey(1))).toBe('parked');
  }
});
it('rejects the missing required current ledger', () => {
  const { competitionRewards: _, ...missing } = savedCareer('au-active');
  expect(migrateState(missing).ok).toBe(false);
});

it('retains the source and paired destination when ownership changes during an imported held-save write', () => {
  const bytes = store(),
    original = savedCareer('au-active'),
    live = savedMatch('au-week-6');
  expect(installImportedSave(JSON.stringify(original), 2).ok).toBe(true);
  const prior = bytes.get(slotKey(2));
  bytes.set(liveMatchKey(2), 'original match');
  const write = globalThis.localStorage.setItem;
  let changed = false;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((key, payload) => {
    write(key, payload);
    if (key === slotKey(2) && !changed) {
      changed = true;
      setActiveSlot(3);
    }
  });
  const rejected = installImportedSave(JSON.stringify({ ...savedCareer('au-week-6'), nrlLiveMatch: live }, null, 2), 2);
  expect(rejected.ok).toBe(false);
  expect(bytes.get(slotKey(2))).toBe(prior);
  expect(bytes.get(liveMatchKey(2))).toBe('original match');
});

it.each(['removal throws', 'removal ignored', 'payload mismatch'] as const)(
  'preserves occupied slot two and its match when clearing the verified import fails: %s',
  fault => {
    const bytes = store(),
      key = slotKey(2),
      match = liveMatchKey(2);
    expect(installImportedSave(JSON.stringify(savedCareer('au-active')), 2).ok).toBe(true);
    const original = bytes.get(key);
    bytes.set(match, 'old match');
    const remove = globalThis.localStorage.removeItem,
      put = globalThis.localStorage.setItem;
    const badRemove = vi.spyOn(globalThis.localStorage, 'removeItem').mockImplementation(k => {
      if (k === match && fault === 'removal throws') throw Error('cannot remove');
      if (k === match && fault === 'removal ignored') return;
      remove(k);
    });
    const badPut = vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
      put(k, k === key && v !== original && fault === 'payload mismatch' ? 'damaged' : v);
    });
    const incoming = JSON.stringify(savedCareer('au-week-6'));
    expect(installImportedSave(incoming, 2).ok).toBe(false);
    expect(bytes.get(key)).toBe(original);
    expect(bytes.get(match)).toBe('old match');
    badRemove.mockRestore();
    badPut.mockRestore();
    expect(installImportedSave(incoming, 2).ok).toBe(true);
    expect(bytes.has(match)).toBe(false);
    expect(JSON.parse(bytes.get(key)!).week).toBe(6);
  }
);

it('does not replace independently changed destination bytes after the parked match write', () => {
  const bytes = store(),
    key = slotKey(2),
    match = liveMatchKey(2);
  expect(installImportedSave(JSON.stringify(savedCareer('au-active')), 2).ok).toBe(true);
  const live = savedMatch('au-week-6');
  const replacementMatch = savedMatch('uk-week-6');
  bytes.set(match, 'prior parked match');
  const replacement = JSON.stringify({ ...savedCareer('au-active'), clubName: 'Replaced elsewhere' });
  const put = globalThis.localStorage.setItem;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
    put(k, v);
    if (k === match && v === JSON.stringify(live)) {
      put(key, replacement);
      put(match, JSON.stringify(replacementMatch));
    }
  });
  expect(installImportedSave(JSON.stringify({ ...savedCareer('au-week-6'), nrlLiveMatch: live }), 2).ok).toBe(false);
  expect(bytes.get(key)).toBe(replacement);
  expect(bytes.get(match)).toBe(JSON.stringify(replacementMatch));
});

it.each(['sidecar','career'] as const)('leaves a competing complete held pair intact when replaced after the %s write',step=>{
  const bytes=store(), careerKey=slotKey(2), matchKey=liveMatchKey(2);
  const ukCareer=JSON.stringify(savedCareer('uk-week-6')), ukMatch=savedText('uk-week-6-match');
  const put=globalThis.localStorage.setItem;
  let replaced=false;
  vi.spyOn(globalThis.localStorage,'setItem').mockImplementation((k,v)=>{
    put(k,v);
    if(!replaced && k===(step==='sidecar'?matchKey:careerKey)){
      replaced=true;bytes.set(careerKey,ukCareer);bytes.set(matchKey,ukMatch);
    }
  });
  const incoming=JSON.stringify({...savedCareer('au-week-6'),nrlLiveMatch:savedMatch('au-week-6')});
  expect(installImportedSave(incoming,2).ok).toBe(false);
  expect(bytes.get(careerKey)).toBe(ukCareer);
  expect(bytes.get(matchKey)).toBe(ukMatch);
});

it('does not roll an imported career back over a competing career when both have no parked match', () => {
  const bytes = store(), key = slotKey(2), metaKey = saveMetaKey(2);
  const prior = JSON.stringify(savedCareer('au-active'));
  const imported = JSON.stringify(savedCareer('au-week-6'));
  const competing = JSON.stringify(savedCareer('uk-week-6'));
  const metaBefore = JSON.stringify({ saveVersion: 1, updatedAt: 10, deviceId: 'test', checksum: 'a', revision: 9 });
  bytes.set(key, prior);
  bytes.set(metaKey, metaBefore);
  const put = globalThis.localStorage.setItem;
  let replaced = false;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
    put(k, v);
    if (!replaced && k === key && v !== prior) {
      replaced = true;
      bytes.set(key, competing);
    }
  });
  expect(installImportedSave(imported, 2).ok).toBe(false);
  expect(replaced).toBe(true);
  expect(bytes.get(key)).toBe(competing);
  expect(bytes.has(liveMatchKey(2))).toBe(false);
  expect(bytes.get(metaKey)).toBe(metaBefore);
});

it('does not treat an unchanged equal parked record as proof of career ownership', () => {
  const bytes = store(), key = slotKey(2), matchKey = liveMatchKey(2);
  const prior = JSON.stringify(savedCareer('au-active'));
  const sidecar = savedMatch('au-week-6');
  const parked = JSON.stringify(sidecar);
  const imported = JSON.stringify({ ...savedCareer('au-week-6'), nrlLiveMatch: sidecar });
  const competing = JSON.stringify(savedCareer('uk-week-6'));
  bytes.set(key, prior);
  bytes.set(matchKey, parked);
  const put = globalThis.localStorage.setItem;
  let replaced = false;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
    put(k, v);
    if (!replaced && k === key && v !== prior) {
      replaced = true;
      bytes.set(key, competing);
      bytes.set(matchKey, parked);
    }
  });
  expect(installImportedSave(imported, 2).ok).toBe(false);
  expect(bytes.get(key)).toBe(competing);
  expect(bytes.get(matchKey)).toBe(parked);
});

it('rechecks the pair after a parked-record read can interleave a competing writer', () => {
  const bytes = store(), key = slotKey(2), matchKey = liveMatchKey(2);
  const prior = JSON.stringify(savedCareer('au-active'));
  const auMatch = savedMatch('au-week-6');
  const ukMatch = savedMatch('uk-week-6');
  const parked = JSON.stringify(auMatch), competingMatch = JSON.stringify(ukMatch);
  const imported = JSON.stringify({ ...savedCareer('au-week-6'), nrlLiveMatch: auMatch });
  const competing = JSON.stringify(savedCareer('uk-week-6'));
  bytes.set(key, prior);
  const get = globalThis.localStorage.getItem;
  const put = globalThis.localStorage.setItem;
  let candidateWritten = false, interleaved = false;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
    put(k, v);
    if (k === key && v !== prior) candidateWritten = true;
  });
  vi.spyOn(globalThis.localStorage, 'getItem').mockImplementation(k => {
    const result = get(k);
    if (!interleaved && candidateWritten && k === matchKey && result === parked) {
      interleaved = true;
      bytes.set(key, competing);
      bytes.set(matchKey, competingMatch);
    }
    return result;
  });
  expect(installImportedSave(imported, 2).ok).toBe(false);
  expect(interleaved).toBe(true);
  expect(bytes.get(key)).toBe(competing);
  expect(bytes.get(matchKey)).toBe(competingMatch);
});

it('does not restore a career after a competing delete during pair verification', () => {
  const bytes = store(), key = slotKey(2), matchKey = liveMatchKey(2);
  const prior = JSON.stringify(savedCareer('au-active'));
  const sidecar = savedMatch('au-week-6');
  const parked = JSON.stringify(sidecar);
  const imported = JSON.stringify({ ...savedCareer('au-week-6'), nrlLiveMatch: sidecar });
  bytes.set(key, prior);
  const get = globalThis.localStorage.getItem;
  const put = globalThis.localStorage.setItem;
  let candidateWritten = false, deleted = false;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
    put(k, v);
    if (k === key && v !== prior) candidateWritten = true;
  });
  vi.spyOn(globalThis.localStorage, 'getItem').mockImplementation(k => {
    const result = get(k);
    if (!deleted && candidateWritten && k === matchKey && result === parked) {
      deleted = true;
      bytes.delete(key);
      bytes.delete(matchKey);
    }
    return result;
  });
  expect(installImportedSave(imported, 2).ok).toBe(false);
  expect(deleted).toBe(true);
  expect(bytes.has(key)).toBe(false);
  expect(bytes.has(matchKey)).toBe(false);
});

it('keeps recovery copies and stops automatic writes when the parked record becomes unreadable during rollback', () => {
  const bytes = store(), key = slotKey(2), match = liveMatchKey(2);
  const prior = JSON.stringify(savedCareer('au-active'));
  const incoming = JSON.stringify(savedCareer('au-week-6'));
  bytes.set(key, prior);
  const get = globalThis.localStorage.getItem;
  const put = globalThis.localStorage.setItem;
  let replaced = false;
  vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation((k, v) => {
    put(k, v);
    if (!replaced && k === key && v !== prior) {
      replaced = true;
    }
  });
  vi.spyOn(globalThis.localStorage, 'getItem').mockImplementation(k => {
    if (k === match && replaced) throw Error('parked record unreadable');
    return get(k);
  });
  expect(installImportedSave(incoming, 2).ok).toBe(false);
  expect(bytes.get(key)).not.toBe(prior);
  expect(exportRecoverySaves(2)).toContain(prior);
  expect(exportRecoverySaves(2)).toContain(bytes.get(key));
  expect(writeSlot(2, savedCareer('au-active'))).toBe(false);
  expect(bytes.get(key)).not.toBe(prior);
});
