// src/match/aussie/view/hud/receipts.ts — what your last move has done, once it has been in for a while: a
// small slip off the bench at a centre bounce, both ends on it, read off the event log. A good move and a bad
// one look the same on the board; this is where a coach finds out.
import { TICK_S } from '../../../core/engine';
import { el } from '../../../../ui/dom';
import type { Side } from '../../ground';
import type { AussieEvent } from '../../snapshot';
import type { AussieLayout } from '../layout';
import { ticksIn, type Teams } from './host';
import { endedAt, movesOf, receiptFor, type Receipt } from './tally';

/** A move has to be in this long before anybody can say, seconds of match. */
const SETTLE_S = 40;
/** Up this long after the men walk back, for this long. */
const AFTER_S = 0.3;
const HOLD_S = 5.5;

export interface ReceiptUp extends Receipt { tick: number }
/** The slip up at `time`: at the first bounce after a move has had a fair go, once, and never for one since undone. */
export function receiptAt(events: readonly AussieEvent[], time: number, teams: Teams, side: Side, speed = 1): ReceiptUp | null {
  const all = movesOf(events, teams, side, time);
  for (let i = all.length - 1; i >= 0; i--) {
    const m = all[i]!;
    const set = events.find((e) => e.kind === 'passage' && e.tick >= m.tick + SETTLE_S / TICK_S && e.tick <= time);
    if (!set || endedAt(m, all) <= set.tick) continue;
    const age = time - set.tick;
    if (age >= ticksIn(AFTER_S, speed) && age < ticksIn(AFTER_S + HOLD_S, speed)) return { ...receiptFor(m, events, teams, set.tick), tick: set.tick };
  }
  return null;
}

export class ReceiptSlip {
  private readonly title = el('strong');
  private readonly yours = el('span');
  private readonly theirs = el('span');
  private readonly root = el('div', { class: 'ah-receipt', attrs: { role: 'status' } }, this.title, el('p', {}, el('b', { text: 'Your end' }), this.yours), el('p', {}, el('b', { text: 'Their end' }), this.theirs));
  private last = '';

  constructor(parent: HTMLElement, private readonly teams: Teams, private readonly side: Side) {
    this.root.hidden = true;
    parent.append(this.root);
  }
  relayout(l: AussieLayout): void {
    // Out of the board's button, which is what it is about.
    this.root.style.right = `${l.vp.w - l.boardButton.x - l.boardButton.w}px`;
    this.root.style.bottom = `${l.vp.h - l.boardButton.y + 8}px`;
  }
  sync(events: readonly AussieEvent[], time: number, speed: number, busy: boolean): void {
    const r = busy ? null : receiptAt(events, time, this.teams, this.side, speed);
    const key = r ? `${r.tick}:${r.title}` : '';
    if (key === this.last) return;
    this.last = key;
    this.root.hidden = !r;
    if (!r) return;
    this.title.textContent = r.title;
    this.yours.textContent = r.yours;
    this.theirs.textContent = r.theirs;
  }
}
