// src/match/aussie/inputs.ts — what the coach has asked for, as a list: replaying a seed with the
// same list replays the match. The lab, a shared link and the HUD all write it through here.
import type { Side } from './ground';
import { ON_GROUND } from './sheets';

/** Swap two places on the team sheet at the next stoppage, or take back the swap that is waiting. */
export interface SwapInput { tick: number; side: Side; a: number; b: number; cancel?: boolean }

/** Why a swap cannot be made, or null when it can. */
export function swapProblem(a: number, b: number): string | null {
  const ok = (n: number): boolean => Number.isInteger(n) && n >= 0 && n < ON_GROUND;
  if (!ok(a) || !ok(b)) return 'Pick two of the twelve on the ground.';
  return a === b ? 'Pick two different players.' : null;
}

/** `all` with one more on the end. What was asked for later, before the match was wound back, never happened. Before the first bounce each swap builds on the last. */
export const addInput = (all: readonly SwapInput[], one: SwapInput): SwapInput[] =>
  [...all.filter((s) => s.tick < Math.max(1, one.tick)), one];

/** `120.0.11,300.x`: at tick 120 swap places 0 and 11; at 300 take it back. Only the coach's own side is written. */
export function parseSwaps(text: string | null): SwapInput[] {
  const out: SwapInput[] = [];
  for (const part of (text ?? '').split(',')) {
    const [tick, a, b] = part.split('.');
    const at = Number(tick);
    if (!part || !Number.isInteger(at) || at < 0) continue;
    if (a === 'x') out.push({ tick: at, side: 'home', a: 0, b: 0, cancel: true });
    else if (a && b && !swapProblem(Number(a), Number(b))) out.push({ tick: at, side: 'home', a: Number(a), b: Number(b) });
  }
  return out;
}
export const swapsText = (swaps: readonly SwapInput[]): string => swaps.map((s) => (s.cancel ? `${s.tick}.x` : `${s.tick}.${s.a}.${s.b}`)).join(',');
