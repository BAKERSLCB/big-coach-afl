import { afterEach, describe, expect, it } from 'vitest';
import { __setStorage, __unlockSaves, migrateState } from '../../src/core/save';
import { validateCurrent } from '../../src/core/saveValidation';
import { setCareerNamespace } from '../../src/core/storage/local';
import { careerFixture } from '../helpers/playerCareer';
import { expireEndedDeals, freezeSignedTerms } from '../../src/systems/cap';

afterEach(() => { __setStorage(null); setCareerNamespace(null); });

describe('exact cap protection at the save boundary', () => {
  it('retains recorded queued protections through a save', () => {
    const s = careerFixture(); const p = s.squad[0]!;
    p.deal = {salary: 1000, startSeason: 1, endSeason: 1, renewal: {salary: 2000, startSeason: 2, endSeason: 2}};
    s.capAccount = freezeSignedTerms(s.squad, s.capAccount, 1);
    const rival = s.league.clubs.find(c => c.squad)!; const ai = rival.squad![0]!;
    ai.deal = {salary: 3000, startSeason: 1, endSeason: 1, renewal: {salary: 4000, startSeason: 2, endSeason: 2}};
    rival.capAccount = freezeSignedTerms(rival.squad!, rival.capAccount!, 1);
    const before = structuredClone(s);
    const result = migrateState(s);
    expect(result.ok).toBe(true); if (!result.ok) throw Error(result.message);
    expect(result.state.capAccount).toEqual(before.capAccount);
    expect(result.state.league.clubs.find(c => c.id === rival.id)!.capAccount).toEqual(before.league.clubs.find(c => c.id === rival.id)!.capAccount);
    expect(expireEndedDeals(result.state.squad, [], result.state.capAccount, 2).capAccount.protectedIds).toContain(p.id);
    expect(migrateState(JSON.parse(JSON.stringify(result.state)))).toMatchObject({ok: true, state: result.state, repairs: []});
  });
  it('rejects forged rival protection and expired exact terms', () => {
    const s = careerFixture(); const rival = s.league.clubs.find(c => c.squad)!;
    rival.capAccount = freezeSignedTerms(rival.squad!, rival.capAccount!, 1);
    rival.capAccount.protectedTerms![0]!.salary++;
    expect(validateCurrent({...s}).ok).toBe(false);
    const current = careerFixture(); const player = current.squad[0]!;
    current.capAccount.protectedIds = [player.id];
    current.capAccount.protectedTerms = [{playerId: player.id, salary: 1000, startSeason: 1, endSeason: 1}];
    player.deal = {salary: 1000, startSeason: 1, endSeason: 1};
    expect(validateCurrent({...current, season: 2}).ok).toBe(false);
  });
});
