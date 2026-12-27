import type { PlayerSnap, Snapshot } from '../../../match/core/snapshot';
import type { Signals } from '../../../match/view/support';
import { screenHeading } from '../../../match/view/screenFacing';
import type { PitchPicture } from './pose';

export type Signal = 'ask' | 'askBack' | 'point' | 'pointBack' | 'chase';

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
