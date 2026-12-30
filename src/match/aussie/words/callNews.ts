// src/match/aussie/words/callNews.ts — what the coach's three calls have come to, for the expert: the
// price of one as he makes it, then the mark, the goal or the turnover that pays for it or sends the bill.
// Pure, like remarks.ts, and only ever what the event in hand says happened. A call gets the credit, or the
// blame, for a ball that left the boot after it was made and for no other.
import { ARC, upfield } from '../ground';
import { SPOTS } from '../sheets';
import { endsAt, type AussieEvent } from '../snapshot';
import { metresToGoal } from './book';
import { countWord } from './fill';
import { menFill, sideFill, type Scene } from './moments';
import { sideOf } from './names';
import type { Remark } from './remarks';

export const CALL_NEWS = {
  /** Disposals without losing it that are keepings off. */
  kept: 7,
  /** This far from his own goals is the end the extra man was sent to, metres. */
  back: 50,
  /** Beside `Remark.worth`: only a goal off a swap is bigger news. */
  worth: 8,
} as const;

/** What she makes of a call as it goes on. */
export function callView(e: AussieEvent, s: Scene): Remark | null {
  if (e.side !== s.coach) return null;
  return { keys: [`call:${e.call!}`], worth: 9, fill: { ...sideFill(s, e.side), ...menFill(s.teams, e.man) }, topic: `call:${e.tick}`, once: true, call: e.side };
}

/** A mark, a spoil, a goal or a long run of the ball, set against the call the coach has on. */
export function callNews(e: AussieEvent, s: Scene): Remark | null {
  const { teams, book, coach } = s;
  const on = book.askedOf(coach, e.tick);
  if (!on || e.side === null || on.tick >= book.boot) return null;
  const mine = e.side === coach;
  const fill = { ...sideFill(s, coach), ...menFill(teams, e.man, e.other) };
  const one = (key: string, more: Partial<Remark['fill']> = {}): Remark => ({ keys: [key], worth: CALL_NEWS.worth, fill: { ...fill, ...more }, topic: `${key}:${on.tick}`, call: coach });
  const tall = e.man !== null && sideOf(e.man) === coach && SPOTS[book.spotOf(e.man)]!.position === 'key-forward';
  switch (on.kind) {
    case 'long':
      // From a set shot it is the kick he marked that counts.
      if (mine && e.kind === 'goal' && tall && !(s.before.last?.how === 'set' && on.tick >= book.markBoot)) return one('paid:long-goal');
      if (mine && e.kind === 'mark' && tall && metresToGoal(coach, e.at, endsAt(e)) <= ARC) return one('paid:long');
      return !mine && (e.kind === 'spoil' || (e.kind === 'mark' && e.intercept)) && metresToGoal(coach, e.at, endsAt(e)) <= ARC ? one('bite:long') : null;
    case 'slow': {
      const kept = book.chain?.side === coach ? book.chain.ticks.filter((t) => t > on.tick).length : 0;
      if (mine && e.kind === 'mark' && kept >= CALL_NEWS.kept) return one('paid:slow', { n: countWord(kept) });
      return !mine && e.kind === 'mark' && e.intercept ? one('bite:slow') : null;
    }
    case 'extra':
      if (mine && (e.kind === 'spoil' || (e.kind === 'mark' && e.intercept)) && upfield(coach, e.at, endsAt(e)) <= CALL_NEWS.back) return one(e.man === on.man ? 'paid:extra-him' : 'paid:extra');
      if (!mine && e.kind === 'goal') return one('bite:extra-goal');
      return !mine && e.kind === 'mark' && e.intercept && metresToGoal(coach, e.at, endsAt(e)) <= ARC ? one('bite:extra') : null;
  }
}
