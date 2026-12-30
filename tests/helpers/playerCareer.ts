import { createNewGame, getState, type GameState } from '../../src/core/state';
import { initLeague } from '../../src/systems/fixtures';

/** Real installed population, including the rival owners. */
export function careerFixture(seed = 572): GameState {
  createNewGame('Continuity', seed);
  initLeague(getState());
  return getState();
}
