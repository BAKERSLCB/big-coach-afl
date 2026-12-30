// src/match/aussie/clock.ts — quarters and breaks, for whoever has to tell the time: how long a match is, how
// much of it there is to go, what a break is called, and when the coach has it to himself.
import { TICK_S } from '../core/engine';
import { AUSSIE } from './knobs';
import type { AussieSnapshot } from './snapshot';

type Clock = NonNullable<AussieSnapshot['clock']>;

/** Seconds on the clock in a match. */
export const matchLength = (quarters: number = AUSSIE.match.quarters): number => quarters * AUSSIE.match.quarter;
/** Seconds to the last siren: what is left of this quarter and all of the ones after it. */
export const toGo = (c: Clock): number => c.left + Math.max(0, c.quarters - c.quarter) * AUSSIE.match.quarter;
/** The siren has gone and there is not another quarter: nothing a coach does now matters. */
export const lastSiren = (c: AussieSnapshot['clock']): boolean => c !== null && c.left <= 0 && c.quarter >= c.quarters;

export function breakName(quarter: number, quarters: number): string {
  if (quarter >= quarters) return 'Full time';
  if (quarter * 2 === quarters) return 'Half time';
  return quarter === 1 ? 'Quarter time' : quarter === quarters - 1 ? 'Three-quarter time' : 'The break';
}
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'] as const;
/** `third`, `last`. */
export const quarterName = (quarter: number, quarters: number): string => (quarter >= quarters && quarters > 1 ? 'last' : (NTH[quarter - 1] ?? `${quarter}th`));

const inTicks = (seconds: number): number => Math.max(1, Math.round(seconds / TICK_S));
/** Ticks before the end of a break that the card is gone, and one tick before it: where `Start` goes to. */
const GONE = 4;
/** The tick a break is over on, which is the next quarter's first. */
export const breakOver = (s: Pick<AussieSnapshot, 'phaseAt'>): number => s.phaseAt + inTicks(AUSSIE.match.change);
/** It is a break, the siren has been left to be a siren, and there is time for the coach to have his say. A pure reading of the snapshot, so winding back finds it again. */
export const atBreak = (s: Pick<AussieSnapshot, 'phase' | 'phaseAt' | 'tick'>): boolean => s.phase === 'interval' && s.tick >= s.phaseAt + inTicks(AUSSIE.match.pullUp) && s.tick < breakOver(s) - GONE;
