// src/match/aussie/view/overlay.ts — the words over the picture: the name on the man with the
// ball, the name of the man it is going to, and the pop-ups. DOM, so they are sharp at any zoom.
import { el } from '../../../ui/dom';
import { reducedMotion } from '../../view/impact';
import type { AussieEvent } from '../state';
import type { AussieLab } from '../lab/controller';
import { goingTo } from './camera';
import type { AussieScene } from './scene';
import { nameOf, popupFor } from './words';

/** Dark ink on a light jersey and white on a dark one. */
export function inkOn(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140 ? '#14210f' : '#ffffff';
}

/** Room the minimap takes from the right edge, CSS pixels. */
const MAP = 146;

export class Overlay {
  readonly root = el('div', { attrs: { 'aria-hidden': 'true' } });
  private readonly has = el('div', { class: 'aus-tag' });
  private readonly next = el('div', { class: 'aus-tag aus-next' });
  private pops: { node: HTMLElement; at: { x: number; y: number }; big: boolean; until: number }[] = [];

  constructor(private readonly lab: AussieLab) {
    this.root.append(this.next, this.has);
  }

  /** The events of one tick. Only the biggest of them gets a pop-up. */
  events(list: readonly AussieEvent[], now: number): void {
    const found = list.flatMap((e) => {
      const p = popupFor(e);
      return p ? [{ e, p }] : [];
    }).sort((a, b) => Number(b.p.tone === 'big') - Number(a.p.tone === 'big'))[0];
    if (!found) return;
    const { e, p } = found;
    const big = p.tone === 'big';
    // One at a time: a new one clears what is up, except a small one never covers a big one.
    if (!big && this.pops.some((x) => x.big && x.until > now + 300)) return;
    this.clear();
    const node = el('div', { class: big ? 'aus-pop aus-big' : 'aus-pop' }, el('i', { text: p.text }));
    this.root.append(node);
    this.pops.push({ node, at: { ...e.at }, big, until: now + (big ? 1500 : 1000) });
    if (e.grab && !reducedMotion()) this.lab.runner.slowMo(900, 0.35, 180);
  }
  clear(): void {
    for (const p of this.pops) p.node.remove();
    this.pops = [];
  }

  frame(scene: AussieScene, now: number, width: number): void {
    const s = this.lab.snap;
    const { prev, alpha } = this.lab.runner;
    const put = (node: HTMLElement, at: { x: number; y: number }, lift: number, text: string): void => {
      if (node.textContent !== text) node.textContent = text;
      const p = scene.toPage(at, lift);
      const half = Math.max(20, text.length * 4.4 + 9);
      node.style.transform = `translate(${Math.max(half, Math.min(width - half, p.x))}px, ${Math.max(16, p.y)}px) translate(-50%, -100%)`;
      node.style.display = '';
    };
    const where = (id: number) => {
      const a = prev.men[id]!;
      const b = s.men[id]!;
      return { x: a.x + (b.x - a.x) * alpha, y: a.y + (b.y - a.y) * alpha };
    };
    const holder = s.ball.holder;
    if (holder !== null && s.phase === 'play') {
      const ink = this.lab.sheets[s.men[holder]!.side].colours[0];
      this.has.style.background = ink;
      this.has.style.color = inkOn(ink);
      put(this.has, where(holder), 3.3, nameOf(this.lab.sheets, holder));
    } else this.has.style.display = 'none';

    const f = s.ball.flight;
    const to = goingTo(s);
    if (f?.what === 'kick' && f.target !== null && to) put(this.next, where(f.target), 3.3, `to ${nameOf(this.lab.sheets, f.target)}`);
    else this.next.style.display = 'none';

    this.pops = this.pops.filter((p) => {
      if (now >= p.until) {
        p.node.remove();
        return false;
      }
      const q = scene.toPage(p.at, p.big ? 5.5 : 5);
      const half = p.big ? 130 : 60;
      const y = Math.max(p.big ? 135 : 60, q.y);
      // Clear of the map in the top corner.
      const right = width - half - (y < 170 ? MAP : 0);
      p.node.style.transform = `translate(${Math.max(half, Math.min(right, q.x))}px, ${y}px) translate(-50%, -100%)`;
      return true;
    });
  }
}
