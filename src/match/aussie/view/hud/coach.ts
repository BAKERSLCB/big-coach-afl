// src/match/aussie/view/hud/coach.ts — the sums behind the magnet board and the bench's offers: what a swap
// does at each end, said in a line that always owns up to both, who has got hold of whom, and the move the
// bench would make about it. Every number comes from the host's `preview`, which is the sim's own table.
import type { Side } from '../../ground';
import { SPOTS } from '../../sheets';
import type { AussieEvent, AussieSnapshot } from '../../snapshot';
import type { EndPreview, SwapPreview } from '../../board';
import type { CoachHost } from '../contracts';
import { some, low } from './host';
import { dayOf, endOf } from './tally';

type Previewer = Pick<CoachHost, 'preview' | 'board' | 'side'>;

/** What a swap adds to the chance of a mark at each end, in points: up at `yours` is good, up at `theirs` is not. Null: nobody at that end changes. */
export interface Net { yours: number | null; theirs: number | null }
export function netOf(ends: readonly EndPreview[]): Net {
  const at = (ours: boolean): number | null => {
    const of = ends.filter((e) => e.forwardIsOurs === ours);
    return of.length ? of.reduce((n, e) => n + e.after - e.before, 0) : null;
  };
  return { yours: at(true), theirs: at(false) };
}
export const gain = (n: Net): number => (n.yours ?? 0) - (n.theirs ?? 0);
/** `+13`, `−4`, `0`. */
export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Points either way that nobody would notice. */
const SAME = 2;
/** The board's one line on a swap. It never says what is gained without what is given up. */
export function verdict(n: Net): { text: string; tone: 'good' | 'bad' | 'even' } {
  const way = (v: number | null): -1 | 0 | 1 => (v === null || Math.abs(v) < SAME ? 0 : v > 0 ? 1 : -1);
  const y = way(n.yours);
  const t = way(n.theirs);
  const say = (text: string, tone: 'good' | 'bad' | 'even') => ({ text, tone });
  if (y > 0 && t < 0) return say('Better at both ends. Take the credit.', 'good');
  if (y > 0 && t > 0) return say('You mark more. So do they.', 'even');
  if (y > 0) return say('More up your end. Theirs stays as it is.', 'good');
  if (y < 0 && t < 0) return say('Locks up their end. Costs you a target.', 'even');
  if (y < 0 && t > 0) return say('Worse at both ends. Bold, but.', 'bad');
  if (y < 0) return say('Costs you a target. Their end stays as it is.', 'bad');
  if (t < 0) return say('Tighter at their end. Yours stays as it is.', 'good');
  if (t > 0) return say('Lets them in. Your end stays as it is.', 'bad');
  return say('Much the same at both ends.', 'even');
}

/** How each forward goes against the man on him, now: `spot` is the coach's. */
export interface MatchUp { spot: number; place: number; forward: string; defender: string; forwardIsOurs: boolean; chance: number }
export function matchUps(h: Previewer): MatchUp[] {
  const board = h.board(h.side);
  const out: MatchUp[] = [];
  // A preview tells both ends of a pair as they are now, so each defender is asked with a forward.
  const back = SPOTS.flatMap((s, i) => (endOf(s.position) === 'back' ? [i] : []));
  const front = SPOTS.flatMap((s, i) => (endOf(s.position) === 'forward' ? [i] : []));
  back.forEach((b, i) => {
    const f = front[i]!;
    const p = h.preview(board[b]!, board[f]!);
    // Told in the order asked: his spot first, then the other's. After the swap, the names have changed places.
    p.ends.forEach((e, k) => {
      const spot = k === 0 ? b : f;
      const was = p.moves[k === 0 ? 0 : 1];
      out.push({ spot, place: board[spot]!, forward: e.forwardIsOurs ? was.name : e.forward, defender: e.forwardIsOurs ? e.defender : was.name, forwardIsOurs: e.forwardIsOurs, chance: e.before });
    });
  });
  return out;
}
/** The ones to lose sleep over: their best chances, then ours that are going nowhere. */
export function worstOf(all: readonly MatchUp[], each: number): MatchUp[] {
  const theirs = all.filter((m) => !m.forwardIsOurs).sort((a, b) => b.chance - a.chance || a.spot - b.spot).slice(0, each);
  const ours = all.filter((m) => m.forwardIsOurs).sort((a, b) => a.chance - b.chance || a.spot - b.spot).slice(0, each);
  return [...theirs, ...ours];
}

export interface Candidate { place: number; net: Net; preview: SwapPreview }
/** What swapping `place` with each of the other eleven would do. */
export function candidates(h: Previewer, place: number): Candidate[] {
  return h.board(h.side).filter((p) => p !== place).map((p) => {
    const preview = h.preview(place, p);
    return { place: p, preview, net: netOf(preview.ends) };
  });
}
/** The best of them, best first: only ones that leave the side better off over the two ends. */
export const bestOf = (all: readonly Candidate[], most: number): Candidate[] =>
  all.filter((c) => gain(c.net) >= SAME).sort((a, b) => gain(b.net) - gain(a.net) || a.place - b.place).slice(0, most);

// ---- Somebody has got hold of somebody ----

export interface Trouble { rival: number; ours: number; marks: number; goals: number }
const HOLD = { marks: 3, goals: 2 } as const;
/** How many times over he has been a problem: nought until three marks or two goals, then one, two. */
const times = (marks: number, goals: number): number => Math.max(Math.floor(marks / HOLD.marks), Math.floor(goals / HOLD.goals));

/**
 * The rival who has got hold of one of ours, at a dead ball: he reached his third mark or second goal on
 * him (or twice that) since the last one. Counted from when the two of them were last put together.
 */
export function troubleAt(s: AussieSnapshot, events: readonly AussieEvent[], side: Side): Trouble | null {
  if (s.phase !== 'dead') return null;
  let before = -1;
  for (const e of events) if (e.kind === 'passage' && e.tick < s.phaseAt) before = e.tick;
  let worst: (Trouble & { size: number }) | null = null;
  for (const m of s.men) {
    // Only a forward's day is a thing the board has numbers for.
    if (m.side === side || endOf(SPOTS[m.spot]!.position) !== 'forward') continue;
    let since = -1;
    for (const e of events) if (e.kind === 'swap' && e.tick <= s.tick && [e.man, e.other].some((id) => id === m.id || id === m.opponent)) since = e.tick;
    const now = dayOf(events, m.id, s.tick, since);
    const then = dayOf(events, m.id, before, since);
    if (times(now.marks, now.goals) <= times(then.marks, then.goals)) continue;
    const size = now.goals * 2 + now.marks;
    if (!worst || size > worst.size) worst = { rival: m.id, ours: m.opponent, marks: now.marks, goals: now.goals, size };
  }
  return worst && { rival: worst.rival, ours: worst.ours, marks: worst.marks, goals: worst.goals };
}
/** `Three marks and one goal`. */
export function troubleText(t: Trouble): string {
  const parts = [t.marks && some(t.marks, 'mark'), t.goals && some(t.goals, 'goal')].filter((x): x is string => !!x);
  return parts.map((p, i) => (i ? low(p) : p)).join(' and ');
}

/** What the bench would do. `on`: put somebody better on him. `back`: nobody is, so get it back up the other end. */
export interface Bench extends Candidate { ours: number; how: 'on' | 'back' }
/**
 * Whoever does most to his chances, less half of what it costs up the other end, because they are cross
 * with him. If the best man is on him already, the swap that does most for the side anywhere else. Null
 * when the board is as good as it gets.
 */
export function benchSwap(h: Previewer, s: AussieSnapshot, t: Trouble): Bench | null {
  const { place } = s.men[t.ours]!;
  const most = (of: Bench[], score: (n: Net) => number): Bench | null => of.reduce<Bench | null>((a, c) => (!a || score(c.net) > score(a.net) ? c : a), null);
  const on = most(candidates(h, place).filter((c) => (c.net.theirs ?? 0) <= -SAME).map((c) => ({ ...c, ours: place, how: 'on' })), (n) => (n.yours ?? 0) / 2 - (n.theirs ?? 0));
  if (on && gain(on.net) > -SAME) return on;
  const rest = h.board(h.side).filter((p) => p !== place);
  const back = rest.flatMap((p) => candidates(h, p).filter((c) => c.place > p && c.place !== place).map((c): Bench => ({ ...c, ours: p, how: 'back' })));
  const best = most(back, gain);
  return best && gain(best.net) > SAME ? best : null;
}
