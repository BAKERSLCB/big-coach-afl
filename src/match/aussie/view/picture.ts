// src/match/aussie/view/picture.ts — which pose a man is drawn in, from the snapshot alone, so
// pause, seek and replay show the same picture. The poses are the league match's painters.
import type { LivePlayerAction } from '../../../art/match/livePlayer';
import type { Facing } from '../../../art/prototype/player';
import type { AussieSnapshot, ManSnap } from '../state';
import { PX, PY, SLANT } from './project';

export interface Picture {
  action: LivePlayerAction;
  frame: number;
  facing: Facing;
  left: boolean;
  possession: boolean;
  /** Running legs: 0–5 at pace, 6–11 at a jog, −1 stopped. */
  stride: number;
  /** Metres off the ground. */
  jump: number;
}

/** Metres in a full running cycle of six frames. */
const CYCLE = 4.2;
const clamp = (v: number): number => Math.max(0, Math.min(5, Math.floor(v)));

/** Up, hang and down over `long` ticks, peaking at `high` metres. */
const leap = (age: number, long: number, high: number): number => {
  const u = Math.max(0, Math.min(1, age / long));
  return high * 4 * u * (1 - u);
};

function facingOf(m: ManSnap): { facing: Facing; left: boolean } {
  const x = m.hx * PX - m.hy * SLANT;
  const y = m.hy * PY;
  const n = Math.sqrt(x * x + y * y) || 1;
  return { facing: Math.abs(y / n) < 0.3 ? 'side' : y < 0 ? 'back' : 'front', left: x < 0 };
}

/** `run` is how far he has run so far, metres, for his feet. */
export function pictureOf(s: AussieSnapshot, m: ManSnap, run: number): Picture {
  const speed = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
  const possession = s.ball.holder === m.id;
  const beat = Math.floor((run / CYCLE) * 6) % 6;
  const stride = speed < 0.5 ? -1 : speed < 4 ? beat + 6 : beat;
  const base = { ...facingOf(m), possession, stride, jump: 0 };
  const plain: Picture = { ...base, action: stride < 0 ? (possession ? 'carry' : 'idle') : possession ? 'carry' : 'run', frame: stride < 0 ? 0 : beat };
  const age = m.act ? s.tick - m.actAt : Infinity;

  // Going up for it: the last moments before a kick or a bounce comes down on him.
  const f = s.ball.flight;
  if (f && (f.what === 'kick' || f.what === 'bounce')) {
    const left = f.t0 + f.ticks - s.tick;
    const near = Math.abs(m.x - f.to.x) + Math.abs(m.y - f.to.y);
    if (left <= 6 && near < (f.what === 'bounce' ? 2 : 3) && f.by !== m.id) {
      return { ...base, action: 'highReach', frame: clamp(((6 - left) / 6) * 3.9), possession: false, jump: f.what === 'bounce' ? 0.6 * ((6 - left) / 6) : 0.35 * ((6 - left) / 6) };
    }
  }
  if (m.act === 'grab' && age < 14) return { ...base, action: 'airCatch', frame: age < 9 ? 0 : 2, possession, jump: 0.35 + leap(age + 3, 17, 1.35) };
  if (m.act === 'mark' && age < 7 && possession) return { ...base, action: 'airCatch', frame: clamp(age / 1.6), jump: Math.max(0, 0.35 - age * 0.08) };
  if ((m.act === 'spoil' || m.act === 'fly') && age < 5) return { ...base, action: 'highReach', frame: 3, possession: false, jump: Math.max(0, 0.35 - age * 0.08) };
  if (m.act === 'ruck' && age < 6) return { ...base, action: 'highReach', frame: 3, possession: false, jump: Math.max(0, 0.6 - age * 0.12) };
  if (m.act === 'kick' && age < 10 && !possession) return { ...base, action: 'kick', frame: clamp(2 + age / 2.6) };
  if (m.act === 'handball' && age < 7 && !possession) return { ...base, action: 'pass', frame: clamp(2 + age / 2) };
  if (m.act === 'gather' && age < 4 && possession) return { ...base, action: 'groundPickup', frame: age < 2 ? 2 : 3 };
  if (m.act === 'tackle' && age < 12) return { ...base, action: 'tackle', frame: clamp(age / 2) };
  if (m.act === 'tackled' && age < 12 && !possession) return { ...base, action: 'tackled', frame: clamp(age / 2) };
  if (m.act === 'cheer' && age < 60) return { ...base, action: 'celebrate', frame: Math.floor(age / 3) % 6 };
  return plain;
}

/** Everything that changes the pixels, as a texture key. The flip is the sprite's. */
export const pictureKey = (who: string, p: Picture): string => `${who}|${p.action}|${p.frame}|${p.facing}|${p.possession ? 1 : 0}|${p.stride}`;
