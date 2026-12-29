// src/match/aussie/view/project.ts — metres to art pixels: side on, home kicking right,
// with depth squashed so more of the ground's width fits a phone on its side.
import type { Vec } from '../../core/vec';
import { LENGTH, WIDTH } from '../ground';

export const PX = 10;
export const PY = 6;
/** The far side is pushed this far right for each metre of depth, so the four posts at each end stand apart. */
export const SLANT = 3.2;
/** Art pixels a metre up. Taller than life, so a long kick is read by its height. */
export const PZ = 12;
/** Room round the oval for the fence and the parked cars. */
export const MARGIN_X = 90;
export const MARGIN_Y = 80;
export const ART_W = LENGTH * PX + WIDTH * SLANT + MARGIN_X * 2;
export const ART_H = WIDTH * PY + MARGIN_Y * 2;

/** Where a point on the ground is drawn; `lift` metres above it is higher up the screen. */
export const place = (p: Vec, lift = 0): Vec => ({ x: MARGIN_X + p.x * PX + (WIDTH - p.y) * SLANT, y: MARGIN_Y + p.y * PY - lift * PZ });
export const unplace = (p: Vec): Vec => {
  const y = (p.y - MARGIN_Y) / PY;
  return { x: (p.x - MARGIN_X - (WIDTH - y) * SLANT) / PX, y };
};
