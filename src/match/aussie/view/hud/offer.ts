// src/match/aussie/view/hud/offer.ts — the bench has a word. When one of theirs has clearly got hold of one
// of yours, the next dead ball puts two cards along the foot: the swap the bench would make, with what it
// does at both ends, or leave it. Leaving it is already chosen, so doing nothing is a decision too.
//
// The seconds are the coach's, not the match's: they count real time while the match is going, and the
// dead ball is slowed so the ball is not bounced on him while he thinks.
import { TICK_MS, TICK_S, type Runner } from '../../../core/engine';
import { el } from '../../../../ui/dom';
import type { SwapPreview } from '../../board';
import type { Side } from '../../ground';
import { SPOTS } from '../../sheets';
import { AUSSIE } from '../../knobs';
import type { AussieEvent, AussieSnapshot } from '../../snapshot';
import type { CoachHost, HudRunner } from '../contracts';
import type { AussieLayout } from '../layout';
import { benchSwap, judge, swapKey, toneOf, troubleAt, troubleText, type Bench, type Trouble } from './coach';
import { low, sheetOf, type Teams } from './host';
import { endOf } from './tally';
import { disc } from './magnets';
import type { FaceOf } from './faces';

/** Real seconds to choose. */
export const ASK_S = 6;
/** Seconds of the dead ball gone before the bench speaks. A goal is left to be a goal: nobody talks until his mates have let go of him. */
const AFTER_S = { goal: Math.min(AUSSIE.passage.party + 0.5, AUSSIE.passage.goalPause - 1), other: 0.9 } as const;
/** At most this many a match, and this far apart, ticks. */
const MOST = 3;
const APART = 900;
/** A tap this soon was meant for whatever was there before. */
const GUARD_MS = 220;
/** How long the chosen card stays once the other has gone. */
const OUT_MS = 520;
/** A frame longer than this was the phone being elsewhere. */
const LONGEST_FRAME_MS = 250;

export interface Offer { trouble: Trouble; swap: Bench; key: string; /** The tick the ball is bounced. */ until: number }

/** Nothing comes after this one: the last passage, and not a throw-in or a kick-in to come with the time there is left. */
function lastWhistle(s: AussieSnapshot, events: readonly AussieEvent[]): boolean {
  if (!s.passage || s.passage.n < s.passage.of) return false;
  let up = 0;
  for (const e of events) if (e.kind === 'bounce' && e.tick <= s.tick) up = e.tick;
  return s.reason === 'goal' || s.reason === 'time' || (s.phaseAt - up) * TICK_S > AUSSIE.passage.cap - AUSSIE.passage.last;
}
/** What the bench would say now, or null. The match has to be going on afterwards for it to matter. `said`: the swaps it has put to him already. */
export function offerFor(host: Pick<CoachHost, 'preview' | 'board' | 'side' | 'pending'>, s: AussieSnapshot, events: readonly AussieEvent[], time: number, said: readonly string[] = []): Offer | null {
  if (s.phase !== 'dead' || s.finished || host.pending() || lastWhistle(s, events)) return null;
  const goal = s.reason === 'goal';
  const until = s.phaseAt + Math.round((goal ? AUSSIE.passage.goalPause : AUSSIE.passage.deadPause) / TICK_S);
  if (time < s.phaseAt + (goal ? AFTER_S.goal : AFTER_S.other) / TICK_S) return null;
  const trouble = troubleAt(s, events, host.side);
  const swap = trouble && benchSwap(host, s, trouble, said);
  return trouble && swap && { trouble, swap, key: `${s.phaseAt}`, until };
}
/** The pace that brings the match to the bounce as the coach's time runs out, as a share of its speed. */
export const askPace = (ticksLeft: number, msLeft: number, speed: number): number =>
  msLeft <= 0 ? 1 : Math.max(0.05, Math.min(1, (Math.max(0, ticksLeft) * TICK_MS) / (msLeft * speed)));

/** The lab's runner has these; the HUD's contract does not ask for them, and an offer without them is only shorter. */
type Beats = HudRunner & Partial<Pick<Runner, 'slowMo' | 'endBeat'>>;

const pct = (a: number, b: number, goodUp: boolean): HTMLElement =>
  el('span', { class: 'ah-o-pct', attrs: { 'data-tone': toneOf(b - a, goodUp) } }, el('s', { text: `${a}%` }), el('b', { text: `${b}%` }));

/** One end of it: his chance of a mark now and after, or what else it costs when nobody at that end changes. */
function endLine(p: SwapPreview, ours: boolean): HTMLElement {
  const title = ours ? 'Your end' : 'Their end';
  const e = p.ends.filter((x) => x.forwardIsOurs === ours).sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))[0];
  // A man sent to the middle is not at either end, and he still has to do the job.
  const middle = p.moves.find((m) => endOf(SPOTS.find((x) => x.name === m.to)!.position) === 'middle');
  const h = middle?.opponent.heightEdge ?? 0;
  const rest = middle ? `Same. ${h === 0 ? 'Eye to eye' : `${Math.abs(h)} cm ${h > 0 ? 'taller' : 'shorter'}`} at ${low(middle.to)}: ${middle.name}` : 'Stays as it is';
  const say = e ? `${title}, ${e.forward} marks a long one ${e.before}% now, ${e.after}% after` : `${title}, ${rest}`;
  return el('span', { class: 'ah-o-end', attrs: { 'data-say': say } }, el('span', { text: title }),
    ...(e ? [pct(e.before, e.after, ours), el('small', { text: `${e.forward} on ${e.defender}` })] : [el('small', { class: 'ah-o-rest', text: rest })]));
}

export class OfferStrip {
  private readonly head = el('p', { class: 'ah-o-head' });
  private readonly cards = el('div', { class: 'ah-cards' });
  private readonly root = el('div', { class: 'ah-strip', attrs: { role: 'group' } }, this.head, this.cards);
  private readonly count = el('span', { class: 'ah-count', attrs: { 'aria-hidden': 'true' } }, el('b'));
  private up: Offer | null = null;
  /** What he has been asked, and the dead ball it was at. */
  private asked: { at: number; key: string }[] = [];
  private left = 0;
  private was: number | null = null;
  private shownAt = 0;
  private outAt = Infinity;
  private slowed = false;

  constructor(parent: HTMLElement, private readonly host: CoachHost, private readonly teams: Teams, private readonly face: FaceOf, private readonly now: () => number = () => performance.now()) {
    this.root.hidden = true;
    parent.append(this.root);
  }
  relayout(l: AussieLayout): void {
    const s = this.root.style;
    s.paddingLeft = `${l.clear.x + 8}px`;
    s.paddingRight = `${l.vp.w - l.clear.x - l.clear.w + 8}px`;
    s.paddingBottom = `${l.safe.bottom + 7}px`;
  }
  get open(): boolean {
    return this.up !== null;
  }
  /** On the screen: open, or the card he took still going. */
  get shown(): boolean {
    return !this.root.hidden;
  }
  get height(): number {
    return this.open ? this.root.offsetHeight : 0;
  }

  sync(s: AussieSnapshot, events: readonly AussieEvent[], time: number, busy: boolean): void {
    const now = this.now();
    const { runner } = this.host;
    // Wound back to before he was asked: ask again.
    this.asked = this.asked.filter((a) => a.at <= s.tick);
    if (this.up && (s.phase !== 'dead' || `${s.phaseAt}` !== this.up.key || s.finished)) this.away(now, null);
    if (!this.up && !busy && s.phase === 'dead' && this.asked.length < MOST && s.phaseAt - (this.asked[this.asked.length - 1]?.at ?? -Infinity) >= APART) {
      const o = offerFor(this.host, s, events, time, this.asked.map((a) => a.key));
      if (o) this.show(o, s, now);
    }
    if (this.up) {
      const running = runner.playing && !busy && !document.hidden;
      this.root.toggleAttribute('data-paused', !running);
      if (this.was !== null && running) this.left = Math.max(0, this.left - Math.min(LONGEST_FRAME_MS, now - this.was));
      this.was = running ? now : null;
      this.count.firstElementChild!.textContent = String(Math.ceil(this.left / 1000));
      this.root.style.setProperty('--left', (this.left / (ASK_S * 1000)).toFixed(3));
      if (this.left === 0) this.away(now, 'leave');
      else if (running) {
        const pace = askPace(this.up.until - 2 - runner.cur.tick, this.left, runner.speed);
        if (pace < 0.98) (runner as Beats).slowMo?.(this.left, pace);
        this.slowed = true;
      }
    }
    if (now >= this.outAt) {
      this.outAt = Infinity;
      this.root.hidden = true;
    }
  }

  private show(o: Offer, s: AussieSnapshot, now: number): void {
    this.up = o;
    this.asked.push({ at: s.phaseAt, key: swapKey(o.swap.ours, o.swap.place) });
    this.left = ASK_S * 1000;
    this.was = null;
    this.shownAt = now;
    this.outAt = Infinity;
    const { side } = this.host;
    const them: Side = side === 'home' ? 'away' : 'home';
    const rival = sheetOf(this.teams, o.trouble.rival)!;
    const ours = sheetOf(this.teams, o.trouble.ours)!;
    const { ends, moves } = o.swap.preview;
    const on = o.swap.how === 'on';
    // Whoever is going up the ground, for the title: the one who ends up a forward.
    const [a, b] = moves;
    const up = ends.find((e) => e.forwardIsOurs && (e.forward === a.name || e.forward === b.name))?.forward === b.name ? b : a;
    const fresh = this.teams[side].men[o.swap.place]!;
    const title = on ? `Put ${fresh.name} on ${rival.name}` : `Try ${up.name} at ${low(up.to)}`;
    this.head.replaceChildren(el('b', { text: `${rival.name} has got hold of ${ours.name}.` }), ` ${troubleText(o.trouble)}.${on ? '' : ' Get it back up the other end.'}`);
    this.root.setAttribute('aria-label', `${this.head.textContent} The bench would: ${title}`);
    this.root.removeAttribute('data-out');

    const rows = [endLine(o.swap.preview, false), endLine(o.swap.preview, true)];
    const v = judge(o.swap.preview);
    const magnet = (k: Side, place: number): HTMLElement => disc(this.teams[k].kit, this.teams[k].men[place]!.num, this.face(k, place));
    const swap = this.card('swap', false, [
      el('span', { class: 'ah-chalk ah-o-chalk' }, magnet(side, on ? o.swap.place : o.swap.ours), el('i', { class: 'ah-o-on', text: on ? 'on' : 'for' }), on ? magnet(them, s.men[o.trouble.rival]!.place) : magnet(side, o.swap.place)),
      el('span', { class: 'ah-c-words' }, el('span', { class: 'ah-c-tag', text: 'The bench would' }), el('strong', { text: title }), ...rows),
    ], `${title}. ${rows.map((r) => r.getAttribute('data-say')).join('. ')}. ${v.text}`);
    const leave = this.card('leave', true, [
      el('span', { class: 'ah-c-words' }, el('span', { class: 'ah-c-tag', text: 'No tap' }), el('strong', { text: 'Leave it' }), el('span', { class: 'ah-c-why', text: `${ours.name} gets another go at him` })),
    ], `Leave it. ${ours.name} gets another go at him`);
    leave.append(this.count);
    this.cards.replaceChildren(swap, leave);
    this.root.hidden = false;
  }

  private card(kind: 'swap' | 'leave', chosen: boolean, body: HTMLElement[], label: string): HTMLButtonElement {
    return el('button', { class: `ah-card ah-card-${kind}`, attrs: { type: 'button', 'aria-pressed': String(chosen), 'aria-label': label, 'data-kind': kind }, onClick: () => this.pick(kind) }, ...body);
  }

  private pick(kind: 'swap' | 'leave'): void {
    const now = this.now();
    if (!this.up || now - this.shownAt < GUARD_MS) return;
    if (kind === 'swap') this.host.swap(this.up.swap.ours, this.up.swap.place);
    this.away(now, kind);
  }

  /** `kept`: the card that is going ahead stays up a moment, so it is seen to be the one. */
  private away(now: number, kept: 'swap' | 'leave' | null): void {
    this.up = null;
    if (this.slowed) (this.host.runner as Beats).endBeat?.();
    this.slowed = false;
    for (const b of this.cards.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.kind === kept));
    this.root.setAttribute('data-out', kept ?? '');
    this.outAt = now + (kept ? OUT_MS : 0);
    if (!kept) this.root.hidden = true;
  }
}
