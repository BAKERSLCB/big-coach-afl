// src/match/aussie/view/hud/shotCard.ts — while he walks back: how far out, what sort of angle, and the
// chance of a goal, with the angle chalked up beside it. It sits in the corner away from him and from the
// goals, and is gone the moment it leaves his boot.
import { el } from '../../../../ui/dom';
import type { Vec } from '../../../core/vec';
import { ARC, CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH, saidMetres } from '../../ground';
import type { AussieSnapshot } from '../../snapshot';
import type { AussieLayout } from '../layout';
import { shirt, sheetOf, sideOf, type Teams } from './host';

export interface ShotModel {
  side: 'home' | 'away';
  num: number;
  name: string;
  metres: number;
  angle: string;
  chance: number;
  /** From the middle of the goals, metres: out into the ground, and across. */
  from: Vec;
  key: string;
}
/** How a kick from here sits, by how far round from straight in front it is. */
export function angleWords(out: number, across: number): string {
  const degrees = (Math.atan2(Math.abs(across), Math.max(0.01, out)) * 180) / Math.PI;
  return degrees < 12 ? 'dead in front' : degrees < 32 ? 'slight angle' : degrees < 55 ? 'on an angle' : 'tight angle';
}
export function shotModel(s: AussieSnapshot, teams: Teams): ShotModel | null {
  const shot = s.shot;
  const p = shot && sheetOf(teams, shot.by);
  if (!shot || !p) return null;
  const side = sideOf(teams, shot.by);
  const right = s.attack[side] > 0;
  const from = { x: right ? LENGTH - shot.from.x : shot.from.x, y: (shot.from.y - CENTRE.y) * (right ? 1 : -1) };
  return { side, num: p.num, name: p.name, metres: saidMetres(shot.metres), angle: angleWords(from.x, from.y), chance: Math.round(shot.chance), from, key: `${shot.by}:${shot.start}` };
}

const svg = (body: string, box: string): string => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
/** The end from above, goals at the top: his spot, and what he can see of the big posts. */
function angleChalk(from: Vec): string {
  const x = Math.max(-26, Math.min(26, from.y));
  const y = Math.min(ARC + 5, from.x);
  const posts = [-HALF_MOUTH, -HALF_GOAL, HALF_GOAL, HALF_MOUTH].map((p, i) => `<path d="M${p} 0V${i === 1 || i === 2 ? -5 : -3.2}"/>`).join('');
  return svg(`<path class="ah-c-arc" d="M${-ARC + 3} 0A${ARC} ${ARC} 0 0 0 ${ARC - 3} 0M-34 0H34"/><path class="ah-c-wedge" d="M${x} ${y}L${-HALF_GOAL} 0H${HALF_GOAL}Z"/><g class="ah-c-posts">${posts}</g><circle class="ah-c-him" cx="${x}" cy="${y}" r="2.6"/>`, '-34 -8 68 50');
}

export class ShotCard {
  private readonly root = el('div', { class: 'ah-shot', attrs: { role: 'status' } });
  private last = '';
  private l: AussieLayout | null = null;
  private high = false;

  constructor(parent: HTMLElement, private readonly teams: Teams) {
    this.root.hidden = true;
    parent.append(this.root);
  }
  relayout(l: AussieLayout): void {
    this.l = l;
    if (!this.root.hidden) this.seat();
  }
  /** The end he is kicking to is at the foot of the picture on the right, or the top of it on the left, and he is out from it the other way: that leaves one side of the top, or of the foot. */
  private seat(): void {
    const l = this.l;
    if (!l) return;
    const s = this.root.style;
    const high = this.high;
    // Upright there is no room beside the corners, only over or under them.
    const up = l.orientation === 'portrait';
    const left = up ? l.map.x : l.map.x + l.map.w + 8;
    const right = up ? l.vp.w - l.map.x : high ? l.dock.x : l.boardButton.x;
    s.top = high ? `${up ? l.dock.y + l.dock.h + 8 : l.ticker.y + l.ticker.h + 5}px` : '';
    s.right = high ? `${l.vp.w - right + 8}px` : '';
    s.bottom = high ? '' : `${l.vp.h - (up ? l.map.y - 8 : l.boardButton.y + l.boardButton.h)}px`;
    s.left = high ? '' : `${left}px`;
    s.maxWidth = `${right - 8 - (high ? l.clear.x + 8 : left)}px`;
  }
  /** CSS px of the foot of the ground it covers. */
  get height(): number {
    return this.root.hidden || this.high ? 0 : this.root.offsetHeight + 8 + (this.l?.orientation === 'portrait' ? this.l.map.h : 0);
  }
  sync(s: AussieSnapshot): void {
    const m = shotModel(s, this.teams);
    const key = m?.key ?? '';
    if (key === this.last) return;
    this.last = key;
    this.root.hidden = !m;
    if (!m) return;
    this.high = s.attack[m.side] > 0;
    this.seat();
    const kit = this.teams[m.side].kit;
    const meter = el('i', { class: 'ah-meter' }, el('i'));
    (meter.firstElementChild as HTMLElement).style.width = `${m.chance}%`;
    this.root.replaceChildren(
      el('span', { class: 'ah-chalk', html: angleChalk(m.from) }),
      el('span', { class: 'ah-shot-words' }, el('span', { class: 'ah-kicker', text: 'Set shot' }), el('strong', {}, shirt(kit, m.num), m.name), el('span', { class: 'ah-shot-from', text: `${m.metres} m out, ${m.angle}` })),
      el('span', { class: 'ah-shot-chance' }, el('b', { text: `${m.chance}%` }), el('span', { text: 'to goal' }), meter));
  }
}
