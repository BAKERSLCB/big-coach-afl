// src/match/aussie/view/hud/ticker.ts — the commentary: one line hung off the scoreboard, as wide as what is
// said, that goes see-through while the ball is behind it. What is said is the box's (words/); which line is up at this speed, at the tick the picture has
// reached, is `tickerModel`, pure.
import { el } from '../../../../ui/dom';
import type { Side } from '../../ground';
import { ballPlace, type AussieEvent, type AussieSnapshot } from '../../snapshot';
import type { Called, HudFrame } from '../contracts';
import type { AussieLayout } from '../layout';
import { onPage, ticksIn } from './host';

export interface TickerModel { text: string; big: boolean; who: Called['who'] }

/** From this speed up only the better moments are shown: the rest would go by unread. */
const SKIM_SPEED = 2;
const BIG = 3;
/** A line goes once it is this old, seconds at ×1: yesterday's news is worse than none. */
const STALE_S = 3.6;
/** It goes sooner, once there has been time to read it, if the other side has got the ball since. */
const READ_S = 1.8;
/** A bigger moment keeps the strip this long from a smaller one. */
const KEEP_S = 2.2;
/** CSS px the scoreboard's chip hangs down, held upright, and a gap. */
const UNDER_CHIP = 28;
/** CSS px round the line the ball is given: most of a man. */
const AROUND = 34;

/** The last tick by `through` that the ball went from one side to the other. */
export function turnedAt(events: readonly AussieEvent[], through: number): number {
  let last = -Infinity;
  let has: Side | null = null;
  for (const e of events) {
    if (e.tick > through) break;
    if (e.kind === 'passage') has = null;
    if (!e.side || !(e.kind === 'mark' || e.kind === 'gather' || (e.kind === 'tap' && e.away !== false))) continue;
    if (has && has !== e.side) last = e.tick;
    has = e.side;
  }
  return last;
}

/** `turned`: when the ball last changed sides. */
export function tickerModel(calls: readonly Called[], speed: number, through: number, turned = -Infinity): TickerModel | null {
  const least = speed >= SKIM_SPEED ? 2 : 0;
  let up: Called | null = null;
  for (let i = calls.length - 1; i >= 0; i--) {
    const c = calls[i]!;
    if (c.tick > through || c.weight < least) continue;
    if (through - c.tick > ticksIn(up ? KEEP_S : STALE_S, speed)) break;
    if (!up || c.weight > up.weight) up = c;
  }
  if (up && up.tick < turned && through - up.tick > ticksIn(READ_S, speed)) return null;
  return up && { text: up.text, big: up.weight >= BIG, who: up.who };
}

export class Ticker {
  private readonly line = el('span', { class: 'ah-t-line' });
  private readonly root = el('div', { class: 'ah-ticker', attrs: { role: 'status', 'aria-label': 'Commentary' } }, this.line);
  private last = '';
  private l: AussieLayout | null = null;

  constructor(parent: HTMLElement) {
    this.line.hidden = true;
    parent.append(this.root);
  }
  relayout(l: AussieLayout): void {
    this.l = l;
    const s = this.root.style;
    // Upright the line runs under the scoreboard's chip, clear of the dock, and may take two rows.
    const up = l.orientation === 'portrait';
    const x = up ? l.clear.x + 8 : l.ticker.x;
    s.left = `${x}px`;
    s.width = `${up ? l.dock.x - 8 - x : l.ticker.w}px`;
    s.top = `${l.board.y + l.board.h + (up ? UNDER_CHIP : 0)}px`;
  }
  sync(s: AussieSnapshot, events: readonly AussieEvent[], f: HudFrame, speed: number): void {
    const through = f.time;
    const m = tickerModel(f.calls, speed, through, turnedAt(events, through));
    if (m) this.root.toggleAttribute('data-faint', this.behind(s, f));
    const key = m ? `${m.who}:${m.text}` : '';
    if (key === this.last) return;
    this.last = key;
    this.line.hidden = !m;
    this.line.textContent = m?.text ?? '';
    this.line.toggleAttribute('data-big', !!m?.big);
    this.line.dataset.who = m?.who ?? '';
  }
  /** Is the ball, or the man with it, behind the line? */
  private behind(s: AussieSnapshot, f: HudFrame): boolean {
    const l = this.l;
    if (!l) return false;
    const b = ballPlace(s.ball, f.time, s.men);
    const p = onPage(f, b.at, b.z);
    const { offsetLeft: x, offsetTop: y } = this.root;
    const { offsetLeft, offsetWidth: w, offsetHeight: h } = this.line;
    const left = offsetLeft + (this.line.offsetParent === this.root ? x : 0);
    return p.x > left - AROUND && p.x < left + w + AROUND && p.y > l.board.y && p.y < y + h + AROUND;
  }
}
