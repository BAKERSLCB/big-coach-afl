// src/match/aussie/view/words.ts — what the match says: one line for who has the ball and
// where it is going, a pop-up for the big moments, and the count at the end.
import type { Side } from '../ground';
import type { TeamSheet } from '../sheets';
import type { AussieEvent, AussieSnapshot } from '../state';

export type Teams = Record<Side, TeamSheet>;
const PER_SIDE = 12;
/** A man's name from his match id (home first, twelve a side). */
export function nameOf(teams: Teams, id: number | null): string {
  if (id === null) return '';
  return teams[id < PER_SIDE ? 'home' : 'away'].men[id % PER_SIDE]!.name;
}

export function lineFor(e: AussieEvent, teams: Teams): string | null {
  const a = nameOf(teams, e.man);
  const b = nameOf(teams, e.other);
  const m = Math.round(e.metres ?? 0);
  switch (e.kind) {
    case 'tap': return e.away ? `${a} taps it down to ${b}.` : `${a} gets a hand to it. Loose ball.`;
    case 'gather': return `${a} picks it up.`;
    case 'handball': return e.away ? `${a} is tackled and still gets it to ${b}.` : `${a} handballs to ${b}.`;
    case 'kick': return e.across ? `${a} switches play to ${b}.` : e.inside50 ? `${a} sends it forward to ${b}.` : `${a} kicks to ${b}.`;
    case 'mark':
      if (e.grab) return `${a} goes right up over ${b}. What a grab!`;
      if (e.intercept) return `${a} reads it and cuts it off.`;
      return e.contested ? `${a} marks in front of ${b}.` : `${a} marks.`;
    case 'spoil': return `${a} punches it away from ${b}.`;
    case 'drop': return `${a} drops it. Loose ball.`;
    case 'tackle': return e.away ? null : `${a} tackles ${b}. It spills out.`;
    case 'rebound': return `${teams[e.side!].name} run it out of defence.`;
    case 'shot': return `${a} has a shot from ${m} m.`;
    case 'goal': return `${a || teams[e.side!].name}, goal!`;
    case 'behind': return e.man === null ? 'Rushed through. One point.' : `${a} misses to the side. One point.`;
    case 'out': return 'Out of bounds. Back to the middle.';
    case 'time': return 'Nobody can crack it. Back to the middle.';
    case 'swap': return `${a} and ${b} have swapped spots.`;
    case 'clearance': case 'passage': return null;
  }
}

export interface Popup { text: string; tone: 'big' | 'small'; side: Side | null }
export function popupFor(e: AussieEvent): Popup | null {
  const big = (text: string): Popup => ({ text, tone: 'big', side: e.side });
  const small = (text: string): Popup => ({ text, tone: 'small', side: e.side });
  if (e.kind === 'goal') return big('GOAL!');
  if (e.kind === 'behind') return big('BEHIND');
  if (e.kind === 'mark') return e.grab ? big('BIG GRAB!') : e.intercept ? small('CUT OFF!') : small('MARK!');
  if (e.kind === 'spoil') return small('SPOILED!');
  if (e.kind === 'tackle' && !e.away) return small('TACKLED!');
  if (e.kind === 'kick' && e.across) return small('SWITCH!');
  if (e.kind === 'out') return small('OUT');
  return null;
}

/** What is happening now, for a reader who has looked away: who has it, and going where. */
export function stateLine(s: AussieSnapshot, teams: Teams): string {
  if (s.phase === 'reset') return 'Getting set for the bounce.';
  if (s.phase === 'bounce') return 'Up it goes.';
  if (s.setShot) return `${nameOf(teams, s.ball.holder)} lines up the shot.`;
  if (s.ball.holder !== null) return `${nameOf(teams, s.ball.holder)} has it.`;
  return '';
}

export const scoreText = (s: { goals: number; behinds: number }): string => `${s.goals}.${s.behinds}`;

export interface ManCount { id: number; name: string; marks: number; goals: number }
export interface Report { inside: Record<Side, number>; contested: Record<Side, number>; tackles: Record<Side, number>; /** The men who were moved, then whoever they faced. */ men: ManCount[] }
/** The count at the end: which end the marks were taken at, and what each moved man did. */
export function reportOf(events: readonly AussieEvent[], teams: Teams, watch: readonly number[]): Report {
  const zero = (): Record<Side, number> => ({ home: 0, away: 0 });
  const r: Report = { inside: zero(), contested: zero(), tackles: zero(), men: watch.map((id) => ({ id, name: nameOf(teams, id), marks: 0, goals: 0 })) };
  let entry: Side | null = null;
  for (const e of events) {
    if (e.kind === 'kick') entry = e.inside50 ? e.side : null;
    if (e.kind === 'mark') {
      if (entry && e.side === entry) r.inside[entry]++;
      if (e.contested) r.contested[e.side!]++;
      entry = null;
    }
    if (e.kind === 'tackle') r.tackles[e.side!]++;
    const m = r.men.find((x) => x.id === e.man);
    if (m && e.kind === 'mark') m.marks++;
    if (m && e.kind === 'goal') m.goals++;
  }
  return r;
}
