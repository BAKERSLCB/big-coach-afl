// One open passage for the camera, the front row and the two benches (#2007).
// Only the view knows whether a counted break actually had clear grass ahead.
import { FIELD_LENGTH, toFieldPt } from '../core/field';
import type { PlayerSnap, SimEvent, Snapshot } from '../core/snapshot';
import { kickFrame, type Frame, type WorldPt } from './kickLayer';
import { HALF_BREAK } from './lineBreak';

export interface Chase {
  started: number;
  age: number;
  dir: 1 | -1;
  carrier: PlayerSnap;
  cover: PlayerSnap | null;
}

function covering(s: Snapshot, carrier: PlayerSnap, dir: number, previous?: PlayerSnap | null): PlayerSnap | null {
  let best: PlayerSnap | null = null;
  let nearest = Infinity;
  for (const p of s.players) {
    if (p.side === carrier.side || !p.freeRun || !p.who || p.binned || p.absent || p.interchanging ||
        p.pose === 'down' || p.fall || p.miss || p.dummyBite) continue;
    const dx = p.x - carrier.x, dy = p.y - carrier.y;
    const distance = Math.hypot(dx, dy);
    // The last man can still turn in front of him. Behind the play, only
    // include a real pursuer closing from within striking distance.
    if (distance > 28 || Math.abs(dy) > 19) continue;
    const ahead = dx * dir >= 0;
    if (!ahead && (distance > 16 || p.speed < 3 || p.headX * dx + (p.headY ?? 0) * dy >= 0)) continue;
    // Stay with the same pair until the defender is out of the chase.
    if (p.slot === previous?.slot && p.who === previous.who) return p;
    const cost = distance + (ahead ? 0 : 15);
    if (cost < nearest) { nearest = cost; best = p; }
  }
  return best;
}

/** Pass the break as classified by shownBreak on the event tick. After that
 * follow the same man, including his sheet ID, one simulation tick at a time. */
export function followChase(s: Snapshot, previous: Chase | null, event?: SimEvent): Chase | null {
  const { openRun, ball } = s;
  if (!openRun?.through || !ball.holder || ball.flight || s.contact || s.phase?.kind !== 'play' ||
      s.attacking !== ball.holder.side) return null;
  const { side, slot } = ball.holder;
  const carrier = s.players.find(p => p.side === side && p.slot === slot);
  if (!carrier?.who || carrier.binned || carrier.absent || carrier.interchanging) return null;
  const dir = openRun.dir;
  if (event) {
    if (event.kind !== 'line-break' || event.detail === HALF_BREAK || event.tick !== s.tick ||
        event.side !== side || event.slot !== slot || (event.playerId && event.playerId !== carrier.who)) return null;
    previous = null;
  } else if (!previous || s.tick < previous.started || previous.dir !== dir ||
      previous.carrier.side !== side || previous.carrier.slot !== slot || previous.carrier.who !== carrier.who) return null;
  const started = previous?.started ?? s.tick;
  return { started, age: s.tick - started, dir, carrier, cover: covering(s, carrier, dir, previous?.cover) };
}

/** The runner's middle and his whole stride get first claim on the clear
 * part of the screen. Leave nine metres of turf for him to run into. */
export function chaseFrame(chase: Chase, feet: (player: PlayerSnap) => WorldPt | null,
  project: (fx: number, fy: number) => WorldPt, view: { width: number; height: number },
  base: number, density?: number): Frame | null {
  const runner = feet(chase.carrier);
  if (!runner) return null;
  const ahead = toFieldPt({ x: Math.min(FIELD_LENGTH, Math.max(0, chase.carrier.x + chase.dir * 9)), y: chase.carrier.y });
  const points: WorldPt[] = [
    { x: runner.x, y: runner.y - 18 },
    { x: runner.x - 21, y: runner.y - 40 },
    { x: runner.x + 21, y: runner.y + 4 },
    project(ahead.fx, ahead.fy),
  ];
  const cover = chase.cover && feet(chase.cover);
  if (cover) points.push({ x: cover.x, y: cover.y - 17 },
    { x: cover.x - 18, y: cover.y - 38 }, { x: cover.x + 18, y: cover.y + 3 });
  return kickFrame(points, view, base, density);
}
