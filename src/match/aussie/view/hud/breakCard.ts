// src/match/aussie/view/hud/breakCard.ts — quarter time, half time and three-quarter time. The match waits here
// for the coach: what each side kicked in each quarter, which way his kicks next, what he has changed since the
// siren, the way to the magnet board, and the button that starts the next one. When it is up is read off the
// snapshot and nowhere else, so winding back to a break, or opening a link to one, finds it there.
import { el } from '../../../../ui/dom';
import { atBreak, breakName, quarterName } from '../../clock';
import type { Side } from '../../ground';
import { points, type AussieEvent, type AussieSnapshot, type CallKind, type Line } from '../../snapshot';
import type { AussieLayout } from '../layout';
import { CALL_NAMES } from './callTally';
import { scoreText, wear, type Teams } from './host';
import { wonBy } from './popups';
import { moveTitle, movesOf } from './tally';

/** `2.1`, and a dash for one that has not been played. Then the lot, and what it adds up to. */
export interface QuarterRow { side: Side; name: string; cells: string[]; line: string; total: number }
export interface QuarterModel { heads: string[]; rows: [QuarterRow, QuarterRow]; /** The one just played, from 0: the last there is. */ now: number }
export function quarterModel(s: Pick<AussieSnapshot, 'byQuarter' | 'score' | 'clock'>, teams: Teams): QuarterModel {
  const played = s.byQuarter ?? [];
  const of = Math.max(played.length, s.clock?.quarters ?? 1);
  const row = (side: Side): QuarterRow => ({
    side, name: teams[side].name, line: scoreText(s.score[side]), total: points(s.score[side]),
    cells: Array.from({ length: of }, (_, i): string => { const q: Line | undefined = played[i]?.[side]; return q ? scoreText(q) : '–'; }),
  });
  return { heads: Array.from({ length: of }, (_, i) => `Q${i + 1}`), rows: [row('home'), row('away')], now: played.length - 1 };
}
/** What was kicked in each quarter, as a table: on the card at a break, and on the one at full time, where there is only room for three letters. */
export function quarterTable(m: QuarterModel, teams: Teams, brief = false): HTMLElement {
  const cell = (text: string, i: number): HTMLElement => el('td', { text, attrs: { ...(i === m.now && { 'data-now': '' }), ...(text === '–' && { 'data-none': '' }) } });
  return el('table', { class: 'ah-q' },
    el('tr', {}, el('th', { attrs: { scope: 'col' } }, el('span', { class: 'ah-q-hide', text: 'Club' })), ...m.heads.map((text) => el('th', { text, attrs: { scope: 'col' } })), el('th', { text: 'Total', attrs: { scope: 'col', colspan: '2' } })),
    ...m.rows.map((r) => el('tr', {}, el('th', { attrs: { scope: 'row' } }, wear(el('i', { class: 'ah-swatch' }), teams[r.side].kit), el('span', brief ? { text: teams[r.side].short, attrs: { 'aria-label': r.name } } : { text: r.name })),
      ...r.cells.map(cell), el('td', { class: 'ah-q-line', text: r.line }), el('td', { class: 'ah-q-total', text: String(r.total) }))));
}

export interface BreakModel {
  name: string;
  lead: string;
  /** `Q3`, and what the button that starts it says. */
  start: string;
  way: { right: boolean; text: string };
  /** One line each: the swaps since the siren, and a call that goes on. */
  notes: string[];
}
export function breakModel(s: AussieSnapshot, events: readonly AussieEvent[], teams: Teams, mine: Side, calling: CallKind | null): BreakModel {
  const { quarter, quarters } = s.clock!;
  const right = s.attack[mine] > 0;
  const moved = movesOf(events, teams, mine, s.tick).filter((m) => m.tick >= s.phaseAt).map(moveTitle);
  return {
    name: breakName(quarter, quarters), lead: wonBy(s.score, teams, 'All square'), start: `Start Q${quarter + 1}`,
    way: { right, text: `You kick ${right ? 'right' : 'left'} in the ${quarterName(quarter + 1, quarters)} quarter` },
    notes: [...(moved.length ? [`${moved.join('. ')}. Done.`] : []), ...(calling ? [`${CALL_NAMES[calling]} stays on.`] : [])],
  };
}

const ARROW = '<svg viewBox="0 0 44 20" aria-hidden="true"><path d="M3 10H38M29 2.5 38.5 10 29 17.5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export class BreakCard {
  private readonly kicker = el('span', { class: 'ah-kicker' });
  private readonly title = el('h2');
  private readonly table = el('div', { class: 'ah-r-score' });
  private readonly arrow = el('i', { html: ARROW });
  private readonly way = el('b');
  private readonly notes = el('p', { class: 'ah-r-notes', attrs: { 'aria-live': 'polite' } });
  private readonly go: HTMLButtonElement;
  private readonly root: HTMLElement;
  private last = '';

  constructor(parent: HTMLElement, private readonly teams: Teams, private readonly mine: Side, press: { board(): void; start(): void }) {
    this.go = el('button', { class: 'ah-btn ah-main', attrs: { type: 'button' }, onClick: () => press.start() });
    this.root = el('div', { class: 'ah-rest', attrs: { role: 'dialog', 'aria-label': 'The break', tabindex: '-1' } },
      el('div', { class: 'ah-r-head' }, this.kicker, this.title), this.table,
      el('p', { class: 'ah-r-way' }, this.arrow, this.way), this.notes,
      el('div', { class: 'ah-r-foot' }, el('button', { class: 'ah-btn', text: 'Magnet board', attrs: { type: 'button' }, onClick: () => press.board() }), this.go));
    this.root.hidden = true;
    parent.append(this.root);
  }
  relayout(l: AussieLayout): void {
    const s = this.root.style;
    s.top = `${l.clear.y + 6}px`;
    s.left = `${l.clear.x + 8}px`;
    s.right = `${l.vp.w - l.clear.x - l.clear.w + 8}px`;
    s.maxHeight = `${l.clear.h - 12}px`;
  }
  get open(): boolean {
    return !this.root.hidden;
  }
  sync(s: AussieSnapshot, events: readonly AussieEvent[], calling: CallKind | null): void {
    const up = atBreak(s) && s.clock !== null;
    const was = this.open;
    this.root.hidden = !up;
    if (!up) return;
    const m = breakModel(s, events, this.teams, this.mine, calling);
    const key = JSON.stringify([m, s.byQuarter]);
    if (key !== this.last) {
      this.last = key;
      this.kicker.textContent = m.name;
      this.title.textContent = m.lead;
      this.table.replaceChildren(quarterTable(quarterModel(s, this.teams), this.teams));
      this.arrow.toggleAttribute('data-left', !m.way.right);
      this.way.textContent = m.way.text;
      this.notes.textContent = m.notes.join(' ');
      this.notes.hidden = !m.notes.length;
      this.go.textContent = m.start;
      this.root.setAttribute('aria-label', m.name);
    }
    if (!was) this.root.focus({ preventScroll: true });
  }
}
