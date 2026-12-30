// src/match/aussie/view/stage-place.ts — where each man is drawn: where the sim has him, but for the few
// moments when two men have to be exactly so far apart to make one picture. The sim keeps everybody's
// boots nine tenths of a metre from everybody else's; an arm round somebody, or a knee in his back, needs
// them closer. Nobody is moved more than a few centimetres a frame, and he drifts back after.
import { clampLen, dist, norm, scale, sub, type Vec } from '../../core/vec';
import type { State } from './stage-state';

/** Metres apart, as drawn: a tackler and the man he has hold of, a big mark and the man under it, two under a ball, and a man and the mates on top of him. */
export const APART = { tackle: 0.5, ride: 0.5, pair: 0.72, mob: 0.75 } as const;
/** Most a man is moved from where the sim has him, metres a tick: into a clinch, and out of one. */
const SLIDE = { in: 0.2, out: 0.1 } as const;
/** Ticks before and after the ball gets there that a pair keep their places. */
const RIDE = { from: 9, to: 7 } as const;

export function place(st: State, was: State): void {
  const { snap } = st;
  const { tick } = snap;
  for (const m of snap.men) {
    const t = st.men[m.id]!;
    const old = was.men[m.id]!;
    let to: Vec = { x: 0, y: 0 };
    let most: number = SLIDE.out;
    const act = m.act;
    const o = act && act.with !== null ? snap.men[act.with]! : null;
    if (act && o) {
      if (act.kind === 'tackle' && o.act && o.act.with === m.id && tick <= o.act.hit) {
        // Hanging off his back: whichever way he came in, he is towed round behind him.
        const age = Math.min(1, (tick - act.from) / 8);
        const side = norm(sub(m.at, o.at));
        const back = norm({ x: side.x * (1 - age) - o.heading.x * age, y: side.y * (1 - age) - o.heading.y * age });
        to = { x: o.at.x + back.x * APART.tackle - m.at.x, y: o.at.y + back.y * APART.tackle - m.at.y };
        most = SLIDE.in;
      } else if (act.kind === 'ridden' && tick > act.hit - RIDE.from && tick < act.hit + RIDE.to) {
        // In front of the man on his back, on the side the ball is coming from.
        to = { x: o.at.x + t.sky.x * APART.ride - m.at.x, y: o.at.y + t.sky.y * APART.ride - m.at.y };
        most = SLIDE.in;
      } else if ((act.kind === 'fly' || act.kind === 'spoil' || act.kind === 'mark' || act.kind === 'drop') && o.act?.with === m.id && tick < act.hit + 3) {
        const gap = dist(m.at, o.at);
        if (gap < 1.6) to = scale(sub(o.at, m.at), Math.max(0, 1 - APART.pair / Math.max(gap, 0.01)) / 2);
      } else if (act.kind === 'mob' && dist(m.at, o.at) < 2) {
        to = scale(norm(sub(o.at, m.at)), Math.max(0, dist(m.at, o.at) - APART.mob));
      }
    }
    // Lying down he stays where he fell.
    if (t.fall && tick >= t.fall.hit && tick < t.fall.up) to = old.nudge;
    const step = clampLen(sub(to, old.nudge), most * (tick - was.snap.tick));
    t.nudge = { x: old.nudge.x + step.x, y: old.nudge.y + step.y };
    t.at = { x: m.at.x + t.nudge.x, y: m.at.y + t.nudge.y };
  }
}
