// src/match/aussie/view/hud/coach.ts — the sums behind the magnet board and the bench's offers: what a swap
// does at each end, said in a line that always owns up to both, who has got hold of whom, and the move the
// bench would make about it. Every number comes from the host's `preview`, which is the sim's own table.
import { otherSide, type Side } from '../../ground';
import { SPOTS } from '../../sheets';
import { points, type AussieEvent, type AussieSnapshot, type EventKind } from '../../snapshot';
import type { SwapPreview } from '../../board';
import type { CoachHost } from '../contracts';
import { listed, low, some } from './host';
import { dayOf, endOf } from './tally';

type Previewer = Pick<CoachHost, 'preview' | 'board' | 'side'>;

/**
 * What a swap adds to the chance of a mark at each end, in points: up at `yours` is good, up at `theirs` is not.
 * Null: nobody at that end changes. `middle`: what it does at the bounce, turned into the same points.
 */
export interface Net { yours: number | null; theirs: number | null; middle: number }
/** Points of a tap, or of a rating round the circle, that are worth one of a mark. */
const MIDDLE = 3;
export function netOf({ ends, middle }: Pick<SwapPreview, 'ends' | 'middle'>): Net {
  const at = (ours: boolean): number | null => {
    const of = ends.filter((e) => e.forwardIsOurs === ours);
    return of.length ? of.reduce((n, e) => n + e.after - e.before, 0) : null;
  };
  const up = (x: { before: number; after: number }): number => x.after - x.before;
  return { yours: at(true), theirs: at(false), middle: middle ? (up(middle.taps) + up(middle.ground)) / MIDDLE : 0 };
}
export const gain = (n: Net): number => (n.yours ?? 0) - (n.theirs ?? 0) + n.middle;
/** `+13`, `−4`, `0`. */
export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Points either way that nobody would notice. */
const SAME = 2;
export type Tone = 'good' | 'bad' | 'even';
export const toneOf = (change: number, goodUp: boolean): Tone => (Math.abs(change) < SAME ? 'even' : change > 0 === goodUp ? 'good' : 'bad');

/** Taps in a hundred given away that the other ruckman will thank you for. */
const TAPS = 5;
/** Percent of himself a man has to be in a job to be said to know it. */
export const FIT = 90;
/** How many more taps in a hundred they would win, when it is enough to matter: nought when it is not. */
export function ruckLoss({ middle }: Pick<SwapPreview, 'middle'>): number {
  const lost = middle ? middle.taps.before - middle.taps.after : 0;
  return lost >= TAPS ? lost : 0;
}
const RUCK = SPOTS.find((s) => s.position === 'ruck')!.name;
/** What the two numbers leave out: taps given away, a man in a job he does not know. '' when there is nothing. */
export function risk(p: SwapPreview): string {
  const short = ruckLoss(p);
  const lost = p.moves.filter((m) => m.fit < FIT && !(short && m.to === RUCK)).map((m) => m.name);
  return [short ? `Taps down from ${p.middle!.taps.before}% to ${p.middle!.taps.after}%.` : '', lost.length ? `${listed(lost)} out of position.` : ''].filter(Boolean).join(' ');
}

/** The board's word on a swap, the catch first: a green line over a man out of his depth is a lie. */
export function judge(p: SwapPreview): { text: string; tone: Tone; risk: string } {
  const v = verdict(netOf(p));
  const catches = risk(p);
  return { ...v, risk: catches, tone: catches && v.tone === 'good' ? 'even' : v.tone };
}
/** One line on what a swap does at the two ends. It never says what is gained without what is given up. */
export function verdict(n: Omit<Net, 'middle'>): { text: string; tone: Tone } {
  const way = (v: number | null): -1 | 0 | 1 => (v === null || Math.abs(v) < SAME ? 0 : v > 0 ? 1 : -1);
  const y = way(n.yours);
  const t = way(n.theirs);
  const say = (text: string, tone: Tone) => ({ text, tone });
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
    return { place: p, preview, net: netOf(preview) };
  });
}
/** What a coach wants out of a move: `goals` at his end, or theirs `shut`. */
export type Want = 'goals' | 'shut';
/** An end counts double when it is the one he wants something done about. */
const worthTo = (n: Net, want: Want): number => (n.yours ?? 0) * (want === 'goals' ? 2 : 1) - (n.theirs ?? 0) * (want === 'shut' ? 2 : 1) + n.middle;
const helps = (n: Net, want: Want): boolean => (want === 'goals' ? (n.yours ?? 0) : -(n.theirs ?? 0)) >= SAME;
const bestFor = <T extends Candidate>(all: readonly T[], want: Want): T | null =>
  all.filter((c) => helps(c.net, want) && !ruckLoss(c.preview)).reduce<T | null>((a, c) => (!a || worthTo(c.net, want) > worthTo(a.net, want) ? c : a), null);
/** The best move with him for goals, and the best to shut them out. Either can cost something at the other end, and there may be neither. */
export const trades = (all: readonly Candidate[]): Record<Want, Candidate | null> => ({ goals: bestFor(all, 'goals'), shut: bestFor(all, 'shut') });
/** What the score says to want: behind, goals; in front, to hang on. */
export const wantOf = (s: Pick<AussieSnapshot, 'score'>, side: Side): Want => (points(s.score[side]) < points(s.score[otherSide(side)]) ? 'goals' : 'shut');

// ---- Somebody has got hold of somebody ----

export interface Trouble { rival: number; ours: number; marks: number; goals: number }
const HOLD = { marks: 3, goals: 2 } as const;
const WHISTLE: ReadonlySet<EventKind> = new Set(['goal', 'behind', 'out']);
/** How many times over he has been a problem: nought until three marks or two goals, then one, two. */
const times = (marks: number, goals: number): number => Math.max(Math.floor(marks / HOLD.marks), Math.floor(goals / HOLD.goals));

/**
 * The rival who has got hold of one of ours, at a dead ball: he reached his third mark or second goal on
 * him (or twice that) since the last one, so it is only said the once. Counted from when the two of them
 * were last put together.
 */
export function troubleAt(s: AussieSnapshot, events: readonly AussieEvent[], side: Side): Trouble | null {
  if (s.phase !== 'dead') return null;
  let before = -1;
  // Not one out on the full: that is somebody's ball again before the bench can get a word in.
  for (const e of events) if (WHISTLE.has(e.kind) && !e.full && e.tick < s.phaseAt) before = e.tick;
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
/** Points over the two ends and the middle a swap may cost and still be put to him: about even on the numbers, and they are on the card. */
const COSTS = 3;
const fair = (c: Bench, said: readonly string[]): boolean => gain(c.net) >= -COSTS && !said.includes(swapKey(c.ours, c.place));
/** The best move on the whole board for what the score wants. */
function anywhere(h: Previewer, s: AussieSnapshot, said: readonly string[]): Bench | null {
  const all = h.board(h.side).flatMap((p) => candidates(h, p).filter((c) => c.place > p).map((c): Bench => ({ ...c, ours: p, how: 'back' })));
  return bestFor(all.filter((c) => fair(c, said)), wantOf(s, h.side));
}
/**
 * Whoever does most to his chances, if that does not cost as much up the other end. If the best man is on
 * him already, or the side is behind and there are goals in it, the swap that suits the score anywhere else.
 * Never one the bench has said already (`said`, as `swapKey`), and never one that gives the ruck away. Null
 * when the board is as good as it gets.
 */
export function benchSwap(h: Previewer, s: AussieSnapshot, t: Trouble, said: readonly string[] = []): Bench | null {
  const { place } = s.men[t.ours]!;
  const on = bestFor(candidates(h, place).map((c): Bench => ({ ...c, ours: place, how: 'on' })).filter((c) => fair(c, said)), 'shut');
  return on ?? anywhere(h, s, said);
}
/** More than a kick behind with half the match gone: somebody else up forward, if there is a man for it. */
const CHASE = 7;
export function chaseSwap(h: Previewer, s: AussieSnapshot, length: number, said: readonly string[] = []): Bench | null {
  const down = points(s.score[otherSide(h.side)]) - points(s.score[h.side]);
  return down >= CHASE && s.clock !== null && s.clock.left <= length / 2 ? anywhere(h, s, said) : null;
}
export const swapKey = (a: number, b: number): string => `${Math.min(a, b)}:${Math.max(a, b)}`;
