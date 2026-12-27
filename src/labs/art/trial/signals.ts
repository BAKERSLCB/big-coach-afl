// Only this tick's open-play options. One runner asks and one defender
// directs traffic. A call is still possible when the carrier keeps it.
import type { PlayerSnap, Snapshot } from '../../../match/core/snapshot';
import { inGoal } from '../../../match/core/field';
import { inPassWindow } from '../../../match/league/tactics';
import { screenHeading } from '../../../match/view/screenFacing';
import type { PitchPicture } from './pose';

export type Signal = 'ask' | 'askBack' | 'point' | 'pointBack' | 'chase';

interface Signals {
  ask?: PlayerSnap;
  warn?: PlayerSnap;
  chase?: PlayerSnap;
}

function available(p: PlayerSnap) {
  return p.freeRun && p.who && !p.binned && !p.absent && !p.interchanging && !p.miss && !p.step &&
    !p.dummyBite && !p.fall && !p.blown && (p.pose === 'run' || p.pose === 'idle');
}

/** An opponent within reach of the outside runner can shut down the option. */
function covered(s: Snapshot, runner: PlayerSnap, carrier: PlayerSnap, dir: number) {
  return s.players.some(d => {
    if (d.side === runner.side || d.absent || d.binned || d.pose === 'down') return false;
    const gap = d.y - runner.y;
    if ((d.x - runner.x) ** 2 + gap ** 2 < 4 ** 2) return true;
    // The runner's lane begins at his feet. A defender between him
    // and the passer can cover it even from behind the ball.
    return (d.x - runner.x) * dir >= 0 && (d.x - carrier.x) * dir <= 13 &&
      Math.abs(gap) < 2.5 && available(d);
  });
}

export function signals(s: Snapshot): Signals | undefined {
  const { openRun, ball, players } = s;
  const h = ball.holder;
  if (!openRun || !h || s.phase?.kind !== 'play' || s.attacking !== h.side || s.passCall ||
    s.setPlay || s.dummyPass || s.interception || ball.flight || s.contact) return;
  const c = players.find(p => p.side === h.side && p.slot === h.slot);
  const dir = openRun.dir;
  if (!c || !available(c) || c.speed < 2 || inGoal(c, dir)) return;
  // The first beat belongs to the catch. Give the outside man time to
  // lower his arm even if the run lasts the length of the ground.
  const age = s.tick - (c.caughtTick ?? s.tick);
  if (age < 4) return;
  const offer = age % 44 < 19;
  if (!offer && !openRun.through) return;

  const out: Signals = {};
  let best = Infinity, chase = Infinity;
  for (const p of players) {
    if (p === c || !available(p)) continue;
    const depth = (c.x - p.x) * dir;
    const width = Math.abs(p.y - c.y);
    if (p.side !== c.side) {
      // A committed chaser leans into the run. Inside tackling distance
      // his guard, tackle or dive must be free to take over.
      if (!openRun.through || depth <= 0 || p.headX * dir <= .55 || p.speed <= 4) continue;
      const d = depth * depth + width * width;
      const towards = p.headX * (c.x - p.x) + (p.headY ?? 0) * (c.y - p.y);
      if (d > 4.5 ** 2 && d < 15 ** 2 && d < chase && towards > .2 * Math.sqrt(d)) {
        out.chase = p;
        chase = d;
      }
      continue;
    }
    if (!offer || p.speed < 2 || p.headX * dir < .35 || width < 4 || !inPassWindow(depth, width)) continue;
    const distance = depth * depth + width * width;
    if (distance < best && !covered(s, p, c, dir)) {
      out.ask = p;
      best = distance;
    }
  }
  if (!out.ask) return out.chase && out;
  // A defender with two attackers to watch points out the open man.
  // No warning once another defender has the lane covered.
  let nearest = Infinity;
  const edge = Math.sign(out.ask.y - c.y);
  for (const d of players) {
    if (d.side === c.side || !available(d)) continue;
    const ahead = (d.x - c.x) * dir;
    if (ahead < 4.5 || ahead > 13) continue;
    const inside = (d.y - c.y) * edge;
    if (inside >= -2 && inside <= 3 && ahead < nearest) {
      out.warn = d;
      nearest = ahead;
    }
  }
  return out;
}

export function signalPicture(p: PitchPicture, player: PlayerSnap, read: Signals, screenDir: number, ball: Snapshot['ball']): PitchPicture {
  if (p.possession || p.tired === 2 || p.stand || p.jink !== undefined || p.stop ||
      (p.action !== 'idle' && p.action !== 'run')) return p;
  if (player === read.chase) return { ...p, signal: 'chase' };
  if (player === read.ask) {
    const x = screenHeading(ball.x - player.x, ball.y - player.y, screenDir).x;
    const behind = Math.abs(x) > .2 && (x < 0) !== p.left;
    return { ...p, signal: behind ? 'askBack' : 'ask' };
  }
  if (player === read.warn && read.ask) {
    const x = screenHeading(read.ask.x - player.x, read.ask.y - player.y, screenDir).x;
    if (Math.abs(x) > .2) return { ...p, signal: (x < 0) === p.left ? 'point' : 'pointBack' };
  }
  return p;
}
