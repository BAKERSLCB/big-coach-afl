// What a new building or a settled week opens, and the card that says so
// (docs/specs/reward-moments.md, "Now open").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../../src/core/events';
import { getState, setState, type GameState } from '../../src/core/state';
import { FACILITY_CATALOG, type FacilityDefId } from '../../src/data/facility';
import { __setStorage, __unlockSaves, setActiveSlot } from '../../src/core/save';
import { clearHeldWeek, clearSeasonHooks, clearTickHooks } from '../../src/core/time';
import { currentOffer, offerBuild, UNDO_MS } from '../../src/systems/undo';
import { closeModal, dialogOpen } from '../../src/ui/dom';
import { buildingOpened, openedMoments } from '../../src/ui/nowOpen';
import { initRewardMoments, openRewardMoments } from '../../src/ui/rewardMoment';
import { leagueCareer } from '../helpers/clubLoopCareer';
import { stubDocument } from './stubDom';

beforeEach(async () => {
  stubDocument();
  const bytes = new Map<string, string>();
  __setStorage({ getItem: k => bytes.get(k) ?? null, setItem: (k, v) => { bytes.set(k, v); }, removeItem: k => { bytes.delete(k); } });
  __unlockSaves();
  setActiveSlot(1);
  await leagueCareer(42);
});
afterEach(() => {
  closeModal(); vi.useRealTimers(); vi.unstubAllGlobals();
  clearHeldWeek(); clearTickHooks(); clearSeasonHooks(); bus.clear(); __setStorage(null);
});

const placed = (defId: FacilityDefId) => ({ id: `f-${defId}`, defId, level: 1 as const, x: 0, y: 0 });
const tiles = (defId: FacilityDefId): string[] => buildingOpened(getState(), placed(defId))?.prizes.map(p => `${p.value}: ${p.label}`) ?? [];

describe('a new building', () => {
  it('names what it opens, with a door to it', () => {
    expect(tiles('coachsOffice')).toEqual(['4 match calls: Shift, Rush, Offload, Gang tackle', 'Kicking drill: Punt It Past the Bins']);
    expect(buildingOpened(getState(), placed('coachsOffice'))!.go).toEqual({ label: 'See calls', screen: 'calls' });
    expect(tiles('sponsorBoard')).toEqual(['3 sponsor signs: to fill', 'Autographs at the Servo: supporter day', 'Long Lunch: can turn up in Events']);
    expect(tiles('physioCentre')).toEqual(['Recovery drill: Ice baths']);
    expect(buildingOpened(getState(), placed('videoRoom'))!.go).toEqual({ label: 'Open Drills', screen: 'drills' });
  });

  it('has a card for every building but the two that only help in the background', () => {
    const silent = (Object.keys(FACILITY_CATALOG) as FacilityDefId[]).filter(id => !buildingOpened(getState(), placed(id)));
    expect(silent.sort()).toEqual(['academy', 'medicalBay']);
  });

  it('leaves out the calls when coach calls are off', () => {
    setState({ settings: { ...getState().settings, coachCalls: false } });
    expect(tiles('coachsOffice')).toEqual(['Kicking drill: Punt It Past the Bins']);
  });
});

describe('a settled week', () => {
  const locked = (facilities: FacilityDefId[], screens: string[]): GameState => ({ ...getState(), unlocks: { facilities, screens } });
  it('lists the buildings it opened with their prices, and nothing on a quiet week', () => {
    const before = locked(['trainingPaddock'], []);
    const [moment, ...rest] = openedMoments(before, locked(['trainingPaddock', 'videoRoom', 'physioCentre'], []));
    expect(rest).toEqual([]);
    expect(moment).toMatchObject({ title: '2 new buildings', go: { screen: 'build' } });
    expect(moment!.prizes.map(p => `${p.value} ${p.label}`)).toEqual(['Video Room $18,000', 'Physio Centre $22,000']);
    expect(openedMoments(before, before)).toEqual([]);
  });

  it('says set plays are open the week staff can be hired, and not for an old save', () => {
    const before = locked([], []);
    expect(openedMoments(before, locked([], ['staff']))).toMatchObject([{ title: 'Set plays', go: { screen: 'plays' },
      prizes: [{ value: 'Attack coach', label: 'from $16,000' }, { value: '10 plays' }, { value: '3 more staff', label: 'in Squad' }] }]);
    expect(openedMoments({ ...before, unlocks: undefined }, { ...before, unlocks: undefined })).toEqual([]);
  });
});

describe('the card', () => {
  it('leads with the door, and a tap opens it', () => {
    const opened = vi.fn();
    bus.on('ui:openScreen', opened);
    const card = openRewardMoments([buildingOpened(getState(), placed('canteen'))!]);
    expect(card.textContent).toMatch(/Now open.*Canteen.*You can now use.*Sausage Sizzle/);
    const go = card.querySelector<HTMLButtonElement>('[data-reward-go]')!;
    expect(go.className).toContain('nrl-btn-primary');
    expect(card.querySelector('[data-reward-undo]')).toBeNull();
    go.click();
    expect(opened).toHaveBeenCalledWith({ id: 'supporters' });
    expect(dialogOpen()).toBe(false);
  });

  function build(): void {
    const f = placed('canteen');
    setState({ facilities: [f], money: 100 });
    offerBuild(f, 12_000);
    bus.emit('facility:built', f);
  }

  it('carries the build’s Undo, and keeps it past the toast’s five seconds', () => {
    vi.useFakeTimers();
    const off = initRewardMoments();
    build();
    vi.advanceTimersByTime(1000);
    vi.advanceTimersByTime(UNDO_MS * 2);
    document.querySelector<HTMLButtonElement>('[data-reward-undo]')!.click();
    expect(getState().facilities).toEqual([]);
    expect(getState().money).toBe(12_100);
    expect(dialogOpen()).toBe(false);
    off();
  });

  it('never offers to take back a different building', () => {
    const first = placed('canteen');
    const second = placed('sponsorBoard');
    setState({ facilities: [first, second] });
    offerBuild(second, 10_000);
    const card = openRewardMoments([buildingOpened(getState(), first)!]);
    expect(card.querySelector('[data-reward-undo]')).toBeNull();
  });

  it('ends the held Undo once the card is closed', () => {
    vi.useFakeTimers();
    const off = initRewardMoments();
    build();
    vi.advanceTimersByTime(UNDO_MS * 2);
    expect(currentOffer()).not.toBeNull();
    closeModal();
    expect(currentOffer()).toBeNull();
    off();
  });

  it('stays shut for a building already taken back', () => {
    vi.useFakeTimers();
    const off = initRewardMoments();
    build();
    setState({ facilities: [] });
    vi.advanceTimersByTime(1000);
    expect(dialogOpen()).toBe(false);
    off();
  });
});
