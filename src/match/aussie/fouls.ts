// src/match/aussie/fouls.ts — what each free kick is called, so the word over the ground, the lab's feed and the
// box all have the same name for it.
import type { Foul } from './snapshot';

export const FOUL_NAME: Readonly<Record<Foul, string>> = {
  full: 'Out on the full',
  holding: 'Holding the ball',
  back: 'Pushed in the back',
  arms: 'Arms held',
  high: 'High contact',
  bounce: 'Ran too far',
  rushed: 'Deliberate behind',
};
