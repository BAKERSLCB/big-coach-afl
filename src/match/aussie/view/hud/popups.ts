// src/match/aussie/view/hud/popups.ts — the words over the ground. A goal, a point and a big grab get the
// full treatment; a ball cut off, a goal saved and a mark taken in traffic near goal get a tag over the man;
// everything else is on the grass for anybody to see. Pure: the event log and the time the picture has
// reached, in; what is up, out. So a seek, a pause and a replay show the same words, and nothing is said
// before the picture gets there.
import { TICK_S } from '../../../core/engine';
import type { Vec } from '../../../core/vec';
import { el } from '../../../../ui/dom';
import { saidMetres, type Side } from '../../ground';
import type { AussieEvent } from '../../snapshot';
import type { HudFrame } from '../contracts';
import type { AussieLayout } from '../layout';
import { onPage, sheetOf, ticksIn, wear, type Teams } from './host';

export interface Popup {
  text: string;
  /** A second, smaller line: whose it was. */
  sub: string;
  /** slam: across the ground, the lot. word: the same, quieter. tag: small, over a man. */
  size: 'slam' | 'word' | 'tag';
  /** hot: good news for the coach (or for whoever did it, with nobody coaching). cold: not. */
  tone: 'hot' | 'cold';
  side: Side | null;
  man: number | null;
  at: Vec;
  /** How high up what it is about goes, metres: the words keep off it. */
  tall: number;
  /** The tick it goes up: a beat after it happened, so the eye gets there first. */
  tick: number;
  /** How long it stays, seconds at ×1. */
  hold: number;
}

/** Ticks after a catch before anybody says so. */
const BEAT = 3;
const HOLD = { goal: 1.95, grab: 1.7, word: 1.3, tag: 1.4 } as const;
/** A tag waits its turn: seconds since the last of anything. */
const TAG_GAP_S = 7;
/** Metres: the goal posts, and a man with another on his shoulders. */
const POSTS = 6;
const LEAP = 3.6;

interface Before { kick: AussieEvent | null; shot: AussieEvent | null }

/** What an event says, or null. `was`: the last kick and the last shot before it. */
export function popupFor(e: AussieEvent, was: Before, teams: Teams, mine: Side | null): Popup | null {
  const p = sheetOf(teams, e.man);
  const who = p ? `#${p.num} ${p.name}` : '';
  const tone = mine === null || e.side === mine ? 'hot' : 'cold';
  const up = (text: string, size: Popup['size'], hold: number, o: Partial<Popup> = {}): Popup =>
    ({ text, size, hold, tone, sub: '', side: e.side, man: e.man, at: e.at, tall: LEAP, tick: e.tick + BEAT, ...o });
  switch (e.kind) {
    case 'goal': {
      const s = was.shot && was.shot.man === e.man ? was.shot : null;
      const from = s?.metres ? saidMetres(s.metres) : 0;
      const how = !s ? '' : s.how === 'set' ? `, set shot from ${from}` : s.how === 'snap' ? `, snap from ${from}` : `, on the run from ${from}`;
      return up('Goal!', 'slam', HOLD.goal, { sub: who ? who + how : e.side ? teams[e.side].name : '', tall: POSTS, tick: e.tick + 1 });
    }
    case 'behind': return up('Behind', 'word', HOLD.word, { sub: who ? `${p!.name}, one point` : 'Rushed through', tall: POSTS, tick: e.tick + 1 });
    case 'mark': {
      const forward = was.kick?.inside50 === true && was.kick.side === e.side;
      if (e.grab) return up('Big grab!', 'slam', HOLD.grab, { sub: who });
      if (e.contested && e.intercept) return up('Cut off!', 'tag', HOLD.tag);
      return e.contested && forward ? up('Strong hands!', 'tag', HOLD.tag) : null;
    }
    case 'spoil': return was.kick?.inside50 && was.kick.side !== e.side ? up('Saved it!', 'tag', HOLD.tag) : null;
    case 'quarter-end': return up('Siren!', 'slam', HOLD.goal, { side: null, tone: 'hot', man: null, sub: 'That is the quarter', tall: 0 });
    default: return null;
  }
}

/** Every word in the log up to `time`, in order. A tag is dropped if something else was only just up, so there are never more than somebody can read. */
export function popupsIn(events: readonly AussieEvent[], time: number, teams: Teams, mine: Side | null = null): Popup[] {
  const out: Popup[] = [];
  const was: Before = { kick: null, shot: null };
  let last = -Infinity;
  for (const e of events) {
    if (e.tick > time) break;
    const p = popupFor(e, was, teams, mine);
    if (e.kind === 'kick') was.kick = e;
    else if (e.kind === 'shot') was.shot = e;
    else if (e.kind === 'mark' || e.kind === 'gather') was.kick = null;
    if (!p || (p.size === 'tag' && p.tick - last < TAG_GAP_S / TICK_S)) continue;
    last = p.tick;
    out.push(p);
  }
  return out;
}

/** What is up at `time` (ticks, whole or part), one at a time: the last word is the one that counts, but a tag never knocks off a slam. */
export function popupAt(events: readonly AussieEvent[], time: number, teams: Teams, mine: Side | null = null, speed = 1): Popup | null {
  let up: Popup | null = null;
  for (const p of popupsIn(events, time, teams, mine)) {
    if (p.tick > time || p.tick + ticksIn(p.hold, speed) <= time) continue;
    if (!up || p.size !== 'tag' || up.size === 'tag') up = p;
  }
  return up;
}

/** CSS px. */
const TAG_ROOM = 70;
const GAP = 8;

export class PopupLayer {
  private readonly strong = el('strong');
  private readonly sub = el('span', { class: 'ah-w-sub' });
  private readonly big = el('div', { class: 'ah-word' }, el('i', { class: 'ah-w-sash' }), this.strong, this.sub);
  private readonly tag = el('div', { class: 'ah-pop' });
  private key = '';
  private l: AussieLayout | null = null;

  constructor(parent: HTMLElement, private readonly teams: Teams, private readonly mine: Side | null) {
    this.big.hidden = this.tag.hidden = true;
    // For eyes only: the commentary says the same things to a screen reader.
    parent.append(el('div', { class: 'ah-words', attrs: { 'aria-hidden': 'true' } }, this.tag, this.big));
  }
  relayout(l: AussieLayout): void {
    this.l = l;
    this.key = '';
  }

  /** What is up now, for the name tags to keep out of the way of. */
  sync(events: readonly AussieEvent[], f: HudFrame, speed: number): Popup | null {
    const p = popupAt(events, f.time, this.teams, this.mine, speed);
    const key = p ? `${p.tick}:${p.text}` : '';
    if (key !== this.key) {
      this.key = key;
      this.big.hidden = !p || p.size === 'tag';
      this.tag.hidden = p?.size !== 'tag';
      if (p) this.write(p, f, speed);
    }
    if (p?.size === 'tag') {
      const at = p.man === null ? null : f.whereIs(p.man);
      this.tag.style.visibility = at ? '' : 'hidden';
      if (at && this.l) {
        const c = this.l.clear;
        const x = Math.max(c.x + TAG_ROOM, Math.min(c.x + c.w - TAG_ROOM, at.x));
        this.tag.style.translate = `${Math.round(x)}px ${Math.round(Math.max(this.l.ticker.y + this.l.ticker.h + 32, at.y - 4))}px`;
      }
    }
    return p;
  }

  private write(p: Popup, f: HudFrame, speed: number): void {
    const node = p.size === 'tag' ? this.tag : this.big;
    node.dataset.tone = p.tone;
    node.dataset.size = p.size;
    wear(node, this.teams[p.side ?? 'home'].kit);
    // Landed on by a seek, it is already this far through arriving.
    node.style.setProperty('--age', `${-Math.round(((f.time - p.tick) * TICK_S * 1000) / Math.max(0.1, speed))}ms`);
    if (p.size === 'tag') {
      this.tag.textContent = p.text;
      return;
    }
    this.strong.textContent = p.text;
    this.sub.textContent = p.sub;
    this.sub.hidden = !p.sub;
    const l = this.l;
    if (!l) return;
    // Under the caller's line, unless that is where it is happening: then along the foot, clear of the corners.
    const h = this.big.offsetHeight;
    const high = l.ticker.y + l.ticker.h + GAP;
    const lowBand = l.clear.y + l.clear.h - h - GAP;
    const top = onPage(f, p.at, p.tall).y - GAP;
    const foot = onPage(f, p.at).y + GAP;
    const over = (y: number): number => Math.max(0, Math.min(y + h, foot) - Math.max(y, top));
    const y = over(high) <= over(lowBand) ? high : lowBand;
    this.big.style.top = `${Math.round(y)}px`;
    this.big.style.left = `${l.clear.x}px`;
    this.big.style.width = `${l.clear.w}px`;
  }
}
