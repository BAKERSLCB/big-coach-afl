import type { RegionalCareerProfile } from '../../src/data/divisions';
import type { GameState } from '../../src/core/state';
import { setupStructuralDivisionCareer } from '../../src/systems/divisionCareer';
import { isOpenCupInstance } from '../../src/systems/openCup';

/** The developer prototype's drawn divisions as a League career starts from them: the cup is
 *  drawn only when its registration closes, so none is there yet. */
export function leaguePrototype(profile: RegionalCareerProfile, seed: number): GameState {
  const state = structuredClone(setupStructuralDivisionCareer(profile, seed));
  const c = state.competitions!;
  c.instances = c.instances.filter(i => !isOpenCupInstance(i));
  return state;
}
