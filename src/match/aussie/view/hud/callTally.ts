// src/match/aussie/view/hud/callTally.ts — what each of the three calls came to, counted up off the event
// log like a move on the board (tally.ts): what it got at one end and what it cost at the other, whichever
// way that went. A kick is the doing of whatever was being asked for when it left the boot, wherever and
// whenever it came down. Pure.
import { TICK_S } from '../../../core/engine';
import { dist } from '../../../core/vec';
import { ARC, goalOf, otherSide, type Side } from '../../ground';
import { endsAt, type AussieEvent, type CallKind, type EventKind, type Line } from '../../snapshot';
import { listed, low, nameOf, scoreText, some, type Teams } from './host';
import { dayOf, type Receipt } from './tally';

export const CALL_NAMES: Readonly<Record<CallKind, string>> = { long: 'Go long', slow: 'Slow it down', extra: 'Extra back' };

/** One call, from when it was made to when it came off. `to`: null while it is still on. */
export interface Asked { kind: CallKind; side: Side; from: number; to: number | null; why: AussieEvent['why'] | null; man: number | null }
/** Every call a side has made up to `time`, in order. */
export function askedOf(events: readonly AussieEvent[], side: Side, time = Infinity): Asked[] {
  const out: Asked[] = [];
  for (const e of events) {
    if (e.tick > time) break;
    if (e.side !== side) continue;
    if (e.kind === 'call') out.push({ kind: e.call!, side, from: e.tick, to: null, why: null, man: e.man });
    else if (e.kind === 'call-off' && out.length) Object.assign(out[out.length - 1]!, { to: e.tick, why: e.why ?? null });
  }
  return out;
}

/** The last kick of Go long goes on being its doing until the next bounce, the next change of hands, or this many ticks. */
const LANDS = 200;
/** When the last of a call has been seen: a kick of Go long still has to come down. */
export function doneAt(a: Asked, events: readonly AussieEvent[]): number | null {
  if (a.to === null) return null;
  if (a.why !== 'done') return a.to;
  const over = events.find((e) => e.tick > a.to! && (e.kind === 'goal' || e.kind === 'behind' || e.kind === 'out' || e.kind === 'passage' || e.kind === 'quarter-end' || (e.side !== a.side && (e.kind === 'mark' || e.kind === 'gather'))));
  return Math.min(over?.tick ?? Infinity, a.to + LANDS);
}

/** Off again sooner than this, seconds, and nobody on the ground had time to do anything about it. */
const BRIEF_S = 5;
/** Was it on for long enough, by `time`, to be judged at all? */
export const hadAGo = (a: Asked, time: number): boolean => Math.min(a.to ?? time, time) - a.from >= BRIEF_S / TICK_S;

/** What a kick comes to: it was decided when the ball left the boot. */
const OFF_BOOT: ReadonlySet<EventKind> = new Set(['mark', 'spoil', 'drop', 'goal', 'behind', 'out']);
/** Everything up to `time` that was done with one of these on, and what came of every kick made with it on: not of one already in the air. */
export function doneUnder(asked: readonly Asked[], events: readonly AussieEvent[], time: number): AussieEvent[] {
  const spans = asked.map((a) => [a.from, doneAt(a, events) ?? Infinity] as const);
  let boot = -Infinity;
  return events.filter((e) => {
    if (e.kind === 'kick' || e.kind === 'shot') boot = e.tick;
    const at = OFF_BOOT.has(e.kind) ? boot : e.tick;
    return e.tick <= time && spans.some(([from, to]) => at > from && at <= to);
  });
}

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${low(some(n, 'time'))}`);
/** What it did, counted up to `time` or to the end of it: `yours` at your end, `theirs` at theirs. The same call made again is added to the first. */
export function askedReceipt(asked: Asked | readonly Asked[], events: readonly AussieEvent[], teams: Teams, time: number): Receipt {
  const made = 'kind' in asked ? [asked] : asked;
  const a = made[0]!;
  const them = otherSide(a.side);
  const all = doneUnder(made, events, time);
  const of = (side: Side, is: (e: AussieEvent) => boolean): number => all.filter((e) => e.side === side && is(e)).length;
  const line = (side: Side): Line => ({ goals: of(side, (e) => e.kind === 'goal'), behinds: of(side, (e) => e.kind === 'behind') });
  const [us, foe] = [line(a.side), line(them)];
  const cut = of(them, (e) => (e.kind === 'spoil' || (e.kind === 'mark' && !!e.intercept)) && dist(e.at, goalOf(a.side, endsAt(e))) <= ARC);
  const touches = (side: Side): number => of(side, (e) => e.kind === 'kick' || e.kind === 'handball' || e.kind === 'shot');
  const kicked = (who: string, l: Line): string => (l.goals + l.behinds ? `${who} kicked ${scoreText(l)}` : `${who} did not score`);
  const title = `${CALL_NAMES[a.kind]}${made.length > 1 ? `, ${times(made.length)}` : ''}`;
  switch (a.kind) {
    case 'long': {
      const marks = of(a.side, (e) => e.kind === 'mark' && dist(e.at, goalOf(a.side, endsAt(e))) <= ARC);
      const kicks = of(a.side, (e) => e.kind === 'kick' && !!e.inside50);
      const got = [low(some(marks, 'mark')), ...(us.goals ? [low(some(us.goals, 'goal'))] : us.behinds ? [low(some(us.behinds, 'behind'))] : [])].join(', ');
      return { title, yours: kicks || marks || us.goals + us.behinds ? `${some(kicks, 'inside 50')}: ${got}` : 'Never got it in there', theirs: `${cut ? `They cut it off ${times(cut)}` : 'Nothing cut off'}. ${kicked('They', foe)}` };
    }
    case 'slow': return { title, yours: `${touches(a.side) || 'No'} touches to their ${touches(them) || 'none'}. ${kicked('We', us)}`, theirs: kicked('They', foe) };
    case 'extra': {
      const men = [...new Set(made.map((x) => x.man))].filter((id): id is number => id !== null);
      const did = (id: number): string => {
        const d = dayOf(all, id);
        const parts = [d.spoils && some(d.spoils, 'spoil'), d.marks && some(d.marks, 'mark'), d.tackles && some(d.tackles, 'tackle')].filter((x): x is string => !!x).map(low).slice(0, 2);
        return `${nameOf(teams, id)}: ${parts.join(', ') || 'no spoil, mark or tackle'}`;
      };
      return { title: men.length ? `${title}: ${listed(men.map((id) => nameOf(teams, id)))}` : title, yours: `A target short. ${kicked('We', us)}`, theirs: [kicked('They', foe), ...men.map(did)].join('. ') };
    }
  }
}
