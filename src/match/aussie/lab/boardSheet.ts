// src/match/aussie/lab/boardSheet.ts — the magnet board: tap two men or drag one onto
// another, read what each end gains and gives up, then send it for the next stoppage.
import { button, el } from '../../../ui/dom';
import { SPOTS } from '../sheets';
import type { EndPreview, MovePreview, SwapPreview } from '../board';
import type { AussieLab } from './controller';

/** Where each spot's magnet sits on the board, %: spread out so no two touch. */
const AT: readonly (readonly [number, number])[] = [
  [13, 38], [26, 53], [16, 69], [26, 21], [50, 35], [50, 53], [50, 71], [50, 17], [84, 69], [74, 21], [74, 53], [87, 38],
];
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : 'level');
const change = (before: number, after: number, goodUp: boolean): HTMLElement =>
  el('span', { class: after === before ? '' : after > before === goodUp ? 'aus-up' : 'aus-down', text: before === after ? `${after}%, no change` : `${before}% to ${after}%` });

function moveCard(m: MovePreview): HTMLElement {
  const h = m.opponent.heightEdge;
  return el('dl', {},
    el('dt', { text: `${m.name} to ${m.to.toLowerCase()}` }),
    el('dd', { text: `${m.position}, ${m.cm} cm. ${m.fit === 100 ? 'At home there' : `Plays at ${m.fit}% there`}.` }),
    el('dd', { text: `In the air ${m.aerial.before} to ${m.aerial.after}. On the ground ${m.ground.before} to ${m.ground.after}.` }),
    el('dd', { text: `Picks up ${m.opponent.name}${h === 0 ? ', same height' : ` (${signed(h)} cm)`}.` }));
}
function endLine(e: EndPreview): HTMLElement {
  return el('dl', {},
    el('dt', { text: e.forwardIsOurs ? 'Your end' : 'Their end' }),
    el('dd', {}, `Long ball to ${e.forward} on ${e.defender}, marked: `, change(e.before, e.after, e.forwardIsOurs)));
}

export function openBoard(lab: AussieLab, done: (queued: boolean) => void): HTMLElement {
  const team = lab.sheets.home;
  let picked: number[] = [];
  const oval = el('div', { class: 'aus-oval' });
  const read = el('div', { class: 'aus-read', attrs: { 'aria-live': 'polite' } });
  const send = button('Swap them', () => {
    if (picked.length !== 2) return;
    lab.swap(picked[0]!, picked[1]!);
    done(true);
  }, { class: 'nrl-btn-primary' });
  const back = button('Back', () => done(false));
  const root = el('div', { class: 'aus-sheet', attrs: { role: 'dialog', 'aria-label': 'Magnet board' } }, oval, el('div', { class: 'aus-side' }, read, el('div', { class: 'aus-acts' }, back, send)));

  const magnets = new Map<number, HTMLButtonElement>();
  const show = (): void => {
    const pending = lab.pending();
    for (const [who, b] of magnets) {
      b.classList.toggle('aus-pick', picked.includes(who));
      b.classList.toggle('aus-ghost', !!pending?.includes(who));
      b.setAttribute('aria-pressed', String(picked.includes(who)));
    }
    send.disabled = picked.length !== 2;
    read.replaceChildren();
    if (picked.length === 2) return showPreview(lab.preview(picked[0]!, picked[1]!));
    const one = picked[0] === undefined ? null : team.men[picked[0]]!;
    read.append(el('h2', { text: one ? `${one.name}, ${one.cm} cm` : 'Magnet board' }));
    if (one) read.append(el('p', { text: `Now pick who ${one.name} swaps with.` }));
    else {
      read.append(el('p', { text: 'Tap two players, or drag one onto another. You see what it does to both ends before it happens.' }));
      if (pending) read.append(el('p', { text: `${team.men[pending[0]]!.name} and ${team.men[pending[1]]!.name} swap at the next stoppage. A new swap replaces it.` }));
    }
  };
  const showPreview = (p: SwapPreview): void => {
    read.append(el('h2', { text: `${p.moves[0].name} and ${p.moves[1].name}` }), el('p', { text: 'They swap at the next stoppage.' }), ...p.ends.map(endLine), ...p.moves.map(moveCard));
    if (p.released) read.append(el('p', { text: `${p.released} gets a new opponent.` }));
    read.scrollTop = 0;
  };
  const pick = (who: number): void => {
    picked = picked.includes(who) ? picked.filter((w) => w !== who) : picked.length === 2 ? [who] : [...picked, who];
    show();
  };

  const ours = lab.board('home');
  const theirs = lab.board('away');
  ours.forEach((who, spot) => {
    const f = team.men[who]!;
    const opp = lab.sheets.away.men[theirs[SPOTS[spot]!.opponent]!]!;
    const [x, y] = AT[spot]!;
    const b = el('button', { class: 'aus-mag', attrs: { type: 'button', 'data-who': String(who), 'aria-label': `${f.name}, ${SPOTS[spot]!.name}, on ${opp.name}`, style: `left:${x}%;top:${y}%;background:${team.colours[0]}` } },
      `${SPOTS[spot]!.short} ${f.name}`, el('small', { text: `on ${opp.name}` }));
    magnets.set(who, b);
    oval.append(b);
    drag(b, who);
  });

  /** A press that hardly moves is a tap; one that ends over another magnet is both picks at once. */
  function drag(b: HTMLButtonElement, who: number): void {
    let from: { x: number; y: number; id: number } | null = null;
    let moved = false;
    const over = (e: PointerEvent): number | null => {
      for (const [other, m] of magnets) {
        if (other === who) continue;
        const r = m.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return other;
      }
      return null;
    };
    const clear = (): void => {
      b.style.transform = '';
      b.style.zIndex = '';
      for (const m of magnets.values()) m.classList.remove('aus-over');
      from = null;
    };
    b.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      from = { x: e.clientX, y: e.clientY, id: e.pointerId };
      moved = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return;
      moved = true;
      b.style.transform = `translate(${dx}px, ${dy}px)`;
      b.style.zIndex = '2';
      const on = over(e);
      for (const [other, m] of magnets) m.classList.toggle('aus-over', other === on);
    });
    b.addEventListener('pointerup', (e) => {
      if (!from || e.pointerId !== from.id) return;
      const on = moved ? over(e) : null;
      clear();
      if (on === null) return;
      picked = [who, on];
      show();
    });
    b.addEventListener('pointercancel', clear);
    // Taps and the keyboard both arrive as a click; the one that ends a drag is not a tap.
    b.addEventListener('click', () => {
      if (moved) moved = false;
      else pick(who);
    });
  }

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') done(false);
  });
  show();
  return root;
}
