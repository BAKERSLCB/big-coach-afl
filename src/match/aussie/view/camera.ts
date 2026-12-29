// src/match/aussie/view/camera.ts — what the camera frames (spec §10): the ball and where it
// is going, together, pulling out as a long kick leaves the boot. Pure, so the framing can be
// tested on real passages without a screen.
import { exitOf, goalOf, attackDir } from '../ground';
import type { Vec } from '../../core/vec';
import type { AussieSnapshot } from '../state';
import { ART_H, ART_W, PX, PY, place } from './project';

export interface View { width: number; height: number; /** CSS pixels the bars cover. */ top: number; bottom: number }
export interface Shot { /** Art pixels at the middle of the screen. */ x: number; y: number; /** CSS pixels an art pixel covers. */ zoom: number }

/** Metres across the screen when nothing needs more. */
const CLOSE = 46;
/** Metres kept clear beyond each thing framed. */
const PAD = 7;
/** How far ahead of a carrier the camera looks. */
const AHEAD = 9;
/** Pixels a standing player needs above the ground he is on. */
const HEAD = 44;

/** Where the ball is going, as far as the picture knows: the drop, the crossing, or the goals for a set shot. */
export function goingTo(s: AussieSnapshot): Vec | null {
  const f = s.ball.flight;
  if (f && (f.what === 'kick' || f.what === 'shot')) return exitOf(f.from, f.to)?.at ?? f.to;
  if (s.setShot && s.ball.side) return goalOf(s.ball.side);
  return null;
}

export function shotFor(s: AussieSnapshot, view: View, step: number): Shot {
  const ball = { x: s.ball.x, y: s.ball.y };
  const to = goingTo(s);
  const other = to ?? (s.ball.holder !== null && s.ball.side ? { x: ball.x + attackDir(s.ball.side) * AHEAD, y: ball.y } : ball);
  const wide = Math.abs(place(other).x - place(ball).x) + PAD * 2 * PX;
  const deep = (Math.abs(other.y - ball.y) + PAD) * PY + HEAD;
  const high = Math.max(120, view.height - view.top - view.bottom);
  const close = view.width / (CLOSE * PX);
  const fit = Math.min(close, view.width / wide, high / deep);
  // Whole device pixels to an art pixel, so the art never shimmers when the camera settles.
  const zoom = Math.max(step, Math.floor(Math.max(fit, close * 0.6) / step + 1e-6) * step);
  const a = place(ball);
  const b = place(other);
  const halfW = view.width / zoom / 2;
  const halfH = view.height / zoom / 2;
  const hold = (v: number, half: number, size: number): number => (half * 2 >= size ? size / 2 : Math.max(half, Math.min(size - half, v)));
  return {
    x: hold((a.x + b.x) / 2, halfW, ART_W),
    y: hold((a.y + b.y) / 2 - HEAD / 4 + (view.bottom - view.top) / 2 / zoom, halfH, ART_H + view.bottom / zoom),
    zoom,
  };
}

/** Eases toward a shot: quick to pull out, slower to come back in. */
export function follow(now: Shot, want: Shot, ms: number, cut = false): Shot {
  if (cut) return want;
  const k = (seconds: number): number => 1 - 1 / (1 + ms / 1000 / seconds + (ms / 1000 / seconds) ** 2 / 2);
  const pan = k(0.22);
  const zoom = now.zoom + (want.zoom - now.zoom) * k(want.zoom < now.zoom ? 0.16 : 0.5);
  return {
    x: now.x + (want.x - now.x) * pan,
    y: now.y + (want.y - now.y) * pan,
    zoom: Math.abs(zoom - want.zoom) < 0.012 ? want.zoom : zoom,
  };
}
