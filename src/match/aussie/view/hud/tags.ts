// src/match/aussie/view/hud/tags.ts — who has it, and who it is going to: his number and name over his head
// in his club's colours, and `to Mercer` over the man a kick was meant for. Nobody else is named; they are
// a tap away.
import { el } from '../../../../ui/dom';
import type { Vec } from '../../../core/vec';
import type { AussieSnapshot } from '../../snapshot';
import type { HudFrame } from '../contracts';
import type { AussieLayout, Point } from '../layout';
import { sheetOf, sideOf, wear, type Teams } from './host';

export interface NameTags { has: number | null; to: number | null }
export function tagsFor(s: AussieSnapshot): NameTags {
  const b = s.ball;
  if (s.phase !== 'play' && s.phase !== 'kick-in') return { has: null, to: null };
  if (b.kind === 'held') return { has: b.by, to: null };
  if (b.kind !== 'air' || (b.what !== 'kick' && b.what !== 'shot' && b.what !== 'handball')) return { has: null, to: null };
  // A handball is there before anybody could read a name.
  return { has: null, to: b.what === 'kick' ? b.target : null };
}

/** Clear of his hair, CSS px, and the room a tag wants either side. */
const LIFT = 5;
const ROOM = 48;

export class TagLayer {
  private readonly has = el('div', { class: 'ah-tag' }, el('b'), el('span'));
  private readonly to = el('div', { class: 'ah-tag ah-tag-to' }, el('b'), el('span'));
  private readonly who = [-1, -1];
  private l: AussieLayout | null = null;

  constructor(parent: HTMLElement, private readonly teams: Teams) {
    this.has.hidden = this.to.hidden = true;
    parent.append(el('div', { class: 'ah-tags', attrs: { 'aria-hidden': 'true' } }, this.to, this.has));
  }
  relayout(l: AussieLayout): void {
    this.l = l;
  }

  /** `hush`: a big word is up, or something is open over the ground. `but`: he has a tag over him already. */
  sync(s: AussieSnapshot, f: HudFrame, hush: boolean, but: number | null): void {
    const t = hush ? { has: null, to: null } : tagsFor(s);
    this.place(0, this.has, t.has === but ? null : t.has, f, '');
    this.place(1, this.to, t.to === but ? null : t.to, f, 'to ');
  }

  private place(slot: 0 | 1, node: HTMLElement, id: number | null, f: HudFrame, word: string): void {
    const at: Point | null = id === null ? null : f.whereIs(id);
    const c = this.l?.clear;
    const top = this.l ? this.l.ticker.y + this.l.ticker.h + 24 : 0;
    // Out of the picture, or up under the caller's line: no tag is better than one pointing at nobody.
    const shown = id !== null && at !== null && c !== undefined && at.x > c.x && at.x < c.x + c.w && at.y > top - 10 && at.y < c.y + c.h;
    if (!shown) {
      node.hidden = true;
      this.who[slot] = -1;
      return;
    }
    if (this.who[slot] !== id) {
      this.who[slot] = id;
      const p = sheetOf(this.teams, id)!;
      wear(node, this.teams[sideOf(this.teams, id)].kit);
      node.firstElementChild!.textContent = String(p.num);
      node.lastElementChild!.textContent = word + p.name;
      node.hidden = false;
      // Said again from the start for a new man.
      node.getAnimations?.().forEach((a) => { a.cancel(); a.play(); });
    }
    const p: Vec = { x: Math.max(c.x + ROOM, Math.min(c.x + c.w - ROOM, at.x)), y: Math.max(top, at.y - LIFT) };
    node.style.translate = `${Math.round(p.x * 2) / 2}px ${Math.round(p.y * 2) / 2}px`;
  }
}
