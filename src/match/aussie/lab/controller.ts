// src/match/aussie/lab/controller.ts — the lab without a screen: the match, the coach's
// swaps as an input log, and a link that brings the same moment back.
import { RunControl, hashQuery, knobsText, parseKnobs, parseRunPoint, runPointParams } from '../../lab/runControl';
import { AussieSim } from '../sim';
import { DEFAULT_AWAY, DEFAULT_HOME, ON_GROUND, TEAMS, teamSheet, type TeamSheet } from '../sheets';
import { boardOf, previewSwap, swapProblem, type SwapPreview } from '../board';
import type { Side } from '../ground';
import type { AussieSnapshot, SwapInput } from '../state';

export const AUSSIE_LAB_HASH = '#aussielab';
export const isAussieLabHash = (hash: string): boolean => hash === AUSSIE_LAB_HASH || hash.startsWith(`${AUSSIE_LAB_HASH}?`);

export interface AussieLabParams { seed: number; home: string; away: string; tick: number; swaps: SwapInput[]; knobs?: Record<string, number> }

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

/** The ten a bare `#aussielab` opens on: goals at both ends, a big grab, a switch and a rebound early. */
export const FIRST_MATCH = 44;

export function parseAussieHash(hash: string): AussieLabParams {
  const sp = hashQuery(hash);
  const p = parseRunPoint(sp, { home: DEFAULT_HOME, away: DEFAULT_AWAY });
  const knobs = parseKnobs(sp.get('knobs'));
  return {
    seed: sp.has('seed') || sp.has('flag') ? p.seed : FIRST_MATCH, tick: p.tick, home: TEAMS[p.home] ? p.home : DEFAULT_HOME, away: TEAMS[p.away] ? p.away : DEFAULT_AWAY,
    swaps: parseSwaps(sp.get('swaps')), ...(knobs ? { knobs } : {}),
  };
}

export class AussieLab extends RunControl<AussieSnapshot> {
  readonly sheets: Record<Side, TeamSheet>;
  private readonly swaps: SwapInput[];

  constructor(readonly params: AussieLabParams) {
    const swaps = [...params.swaps];
    const sheets = { home: teamSheet(params.home, 'home'), away: teamSheet(params.away, 'away') };
    super((seed) => new AussieSim(sheets.home, sheets.away, seed, swaps), params.seed, params);
    this.sheets = sheets;
    this.swaps = swaps;
    if (params.tick) this.seek(params.tick);
  }

  get snap(): AussieSnapshot {
    return this.runner.cur;
  }
  get log(): readonly SwapInput[] {
    return this.swaps;
  }

  /** The swap waiting for the next stoppage, including one just made on a paused screen. */
  pending(): readonly [number, number] | null {
    const now = this.swaps.filter((s) => s.tick === this.tick && s.tick > 0).pop();
    if (now) return now.cancel ? null : [now.a, now.b];
    return this.snap.pending.home;
  }
  /** Who is on each spot, by team sheet place. */
  board(side: Side): number[] {
    return boardOf(this.snap.men, side);
  }
  preview(a: number, b: number): SwapPreview {
    return previewSwap(this.sheets.home, this.board('home'), this.sheets.away, this.board('away'), a, b);
  }

  /** Anything after now belonged to a future that has been rewound past. Before the first bounce each swap builds on the last. */
  private write(input: Omit<SwapInput, 'tick' | 'side'>): void {
    const tick = this.tick;
    for (let i = this.swaps.length - 1; i >= 0; i--) if (this.swaps[i]!.tick >= Math.max(1, tick)) this.swaps.splice(i, 1);
    this.swaps.push({ tick, side: 'home', ...input });
    // Before the first bounce the board is still the starting one, so build it in.
    if (tick === 0) this.seek(0);
  }
  swap(a: number, b: number): string | null {
    const problem = swapProblem(a, b);
    if (!problem) this.write({ a, b });
    return problem;
  }
  cancel(): void {
    if (this.pending()) this.write({ a: 0, b: ON_GROUND - 1, cancel: true });
  }

  /** The address of this moment: teams, seed, tick, every swap so far and any knobs. */
  hash(at = true): string {
    const sp = runPointParams({ seed: this.seed, home: this.params.home, away: this.params.away, ...(at ? { tick: this.tick } : {}) });
    if (this.swaps.length) sp.set('swaps', swapsText(this.swaps));
    if (this.params.knobs) sp.set('knobs', knobsText(this.params.knobs));
    return `${AUSSIE_LAB_HASH}?${sp.toString()}`;
  }
}
