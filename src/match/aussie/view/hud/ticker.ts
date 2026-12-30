// src/match/aussie/view/hud/ticker.ts — the commentary: one line under the scoreboard, as wide as what is
// said. What is said is the box's (words/); which line is up at this speed, at the tick the picture has
// reached, is `tickerModel`, pure.
import { el } from '../../../../ui/dom';
import type { Called } from '../contracts';
import type { AussieLayout } from '../layout';
import { put, ticksIn } from './host';

export interface TickerModel { text: string; big: boolean; who: Called['who'] }

/** From this speed up only the better moments are shown: the rest would go by unread. */
const SKIM_SPEED = 2;
const BIG = 3;
/** A line goes once it is this old, seconds at ×1: yesterday's news is worse than none. */
const STALE_S = 6;
/** A bigger moment keeps the strip this long from a smaller one. */
const KEEP_S = 2.2;

export function tickerModel(calls: readonly Called[], speed: number, through: number): TickerModel | null {
  const least = speed >= SKIM_SPEED ? 2 : 0;
  let up: Called | null = null;
  for (let i = calls.length - 1; i >= 0; i--) {
    const c = calls[i]!;
    if (c.tick > through || c.weight < least) continue;
    if (through - c.tick > ticksIn(up ? KEEP_S : STALE_S, speed)) break;
    if (!up || c.weight > up.weight) up = c;
  }
  return up && { text: up.text, big: up.weight >= BIG, who: up.who };
}

export class Ticker {
  private readonly line = el('span', { class: 'ah-t-line' });
  private readonly root = el('div', { class: 'ah-ticker', attrs: { role: 'status', 'aria-label': 'Commentary' } }, this.line);
  private last = '';

  constructor(parent: HTMLElement) {
    this.line.hidden = true;
    parent.append(this.root);
  }
  relayout(l: AussieLayout): void {
    put(this.root, l.ticker);
  }
  sync(calls: readonly Called[], speed: number, through: number): void {
    const m = tickerModel(calls, speed, through);
    const key = m ? `${m.who}:${m.text}` : '';
    if (key === this.last) return;
    this.last = key;
    this.line.hidden = !m;
    this.line.textContent = m?.text ?? '';
    this.line.toggleAttribute('data-big', !!m?.big);
    this.line.dataset.who = m?.who ?? '';
  }
}
