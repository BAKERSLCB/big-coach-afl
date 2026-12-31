// src/match/aussie/view/layout.ts — how the screen is divided and how big the picture is (spec §10).
// Pure: a viewport in, rectangles and a zoom out, so it is tested without a browser. The ground has the
// whole width. A 34 px scoreboard sits along the top; the map, the buttons and the caller's line have
// fixed corners, which the camera knows about, and cards lie over the foot only at a dead ball (`cover`).
//
// A world px is an art px. The camera sits at a whole number of canvas px to each, and leaves it for one
// thing only: a shot too far out to have the kicker and the goals in together (shotPicture.ts, `easedBack`).

export interface Rect { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }
export interface Viewport { w: number; h: number }
/** What the notch and the home bar cover, CSS px. */
export interface Insets { top: number; right: number; bottom: number; left: number }
export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** CSS px. */
export const BOARD_H = 34;
export const MIN_TEXT_PX = 12;
export const TOUCH_PX = 44;
/** The map in its corner, the magnet board's button in the other, the caller's line. */
export const MAP = { w: 128, h: 68 } as const;
export const BOARD_BUTTON = { w: 92, h: 46 } as const;
/** The three calls, in a row beside the map; held upright, in a row of their own over it. */
export const CALLS = { w: 164, h: 46 } as const;
export const DOCK = { w: 44, h: 142 } as const;
export const TICKER_H = 24;
const EDGE = 8;

/** World px a passage of play wants: a kick and the men under it. */
export const SET_VIEW = { w: 520, h: 240 } as const;
/** A man standing, soles to crown, and half the room he takes sideways, world px. */
export const FIGURE_PX = 37;
export const FIGURE_HALF = 13;
/** The posts, soles to top, world px: the big pair and the ones outside them. */
export const GOAL_POST_H = 118;
export const BEHIND_POST_H = 76;
/** The world the camera may show in play, world px. The oval is x -521 to 762, y 119 to 761. */
export const GROUND: Rect = { x: -800, y: -40, w: 1840, h: 920 };
/** And all the venue paints: more paddock over the top and under the foot, for a tall phone with the picture eased back. */
export const PAINTED: Rect = { x: -800, y: -300, w: 1840, h: 1440 };

export interface AussieLayout {
  vp: Viewport;
  safe: Insets;
  orientation: 'portrait' | 'landscape';
  /** The scoreboard, clear of the notch. */
  board: Rect;
  /** The camera's viewport: right to the edges of the glass, under the notch and the home bar too. */
  field: Rect;
  /** The part of it the notch, the home bar and the scoreboard leave: what matters is kept inside this. */
  clear: Rect;
  /** Always over the picture: bottom left, bottom right, beside the map, top right, top centre. */
  map: Rect;
  boardButton: Rect;
  calls: Rect;
  dock: Rect;
  ticker: Rect;
  /** Canvas px to a CSS px, and to an art px (always a whole number). */
  density: number;
  zoom: number;
  /** CSS px to an art px. */
  artPx: number;
  /** The camera's viewport in world px. */
  view: { w: number; h: number };
}

/**
 * Canvas px per art px: the most, in whole numbers, that leaves room for a passage in `w` × `h` CSS px.
 * On a sharp screen never fewer than 2: one would halve the men on a phone that is a few px short.
 */
export function zoomFor(w: number, h: number, density: number): number {
  const fit = Math.floor(Math.min((w * density) / SET_VIEW.w, (h * density) / SET_VIEW.h) + 1e-6);
  return Math.max(density > 1 ? 2 : 1, fit);
}

export function aussieLayout(vp: Viewport, safe: Insets = NO_INSETS, density = 1): AussieLayout {
  const d = density > 0 ? density : 1;
  const top = safe.top + BOARD_H;
  const wide = Math.max(1, vp.w - safe.left - safe.right);
  const field: Rect = { x: 0, y: top, w: vp.w, h: Math.max(1, vp.h - top) };
  const clear: Rect = { x: safe.left, y: top, w: wide, h: Math.max(1, field.h - safe.bottom) };
  const zoom = zoomFor(clear.w, clear.h, d);
  const artPx = zoom / d;
  const right = clear.x + clear.w;
  const foot = clear.y + clear.h;
  const tickerW = Math.min(520, Math.max(180, clear.w - 2 * (DOCK.w + EDGE * 2)));
  const upright = vp.h > vp.w;
  const boardButton: Rect = { x: right - EDGE - BOARD_BUTTON.w, y: foot - EDGE - BOARD_BUTTON.h, w: BOARD_BUTTON.w, h: BOARD_BUTTON.h };
  const map: Rect = { x: clear.x + EDGE, y: foot - EDGE - MAP.h, w: MAP.w, h: MAP.h };
  return {
    vp, safe, orientation: upright ? 'portrait' : 'landscape',
    board: { x: safe.left, y: safe.top, w: wide, h: BOARD_H }, field, clear,
    map, boardButton,
    calls: upright ? { x: map.x, y: map.y - EDGE - CALLS.h, w: clear.w - 2 * EDGE, h: CALLS.h } : { x: map.x + map.w + EDGE, y: boardButton.y, w: CALLS.w, h: CALLS.h },
    dock: { x: right - EDGE - DOCK.w, y: top + EDGE, w: DOCK.w, h: DOCK.h },
    ticker: { x: clear.x + (clear.w - tickerW) / 2, y: top + 4, w: tickerW, h: TICKER_H },
    density: d, zoom, artPx, view: { w: field.w / artPx, h: field.h / artPx },
  };
}
/** The same screen with the picture at `size` of what it usually is: everything over it stays put, and there is more ground behind. */
export const easedBack = (l: AussieLayout, size: number): AussieLayout =>
  size === 1 ? l : { ...l, zoom: l.zoom * size, artPx: l.artPx * size, view: { w: l.view.w / size, h: l.view.h / size } };

/** The set shot card, CSS px: always this big, whoever's name is on it. */
export const SHOT_CARD = { w: 212, h: 68 } as const;
/** Under the caller's line; held upright that hangs lower and may take two rows. */
const UNDER = { wide: 5, upright: 48 } as const;
/** The places for it: top left, top right, bottom left, bottom right, inside whatever has each corner already. */
export function cardSeats(l: AussieLayout): Rect[] {
  const up = l.orientation === 'portrait';
  const left = l.map.x;
  const right = l.boardButton.x + l.boardButton.w - SHOT_CARD.w;
  const top = l.ticker.y + l.ticker.h + (up ? UNDER.upright : UNDER.wide);
  const over = (r: Rect): number => (up ? l.calls : r).y - EDGE - SHOT_CARD.h;
  // In a short window the board button's corner is up against the play buttons: go beside them.
  const low = over(l.boardButton);
  const beside = l.dock.x - EDGE - SHOT_CARD.w;
  return [[left, top], [beside, top], [left, over(l.map)], [low < l.dock.y + l.dock.h + EDGE ? beside : right, low]].map(([x, y]) => ({ x: x!, y: y!, ...SHOT_CARD }));
}

/** What is always over the picture, for the camera to keep the ball out from under. */
export const corners = (l: AussieLayout): Rect[] => [l.map, l.boardButton, l.calls, l.dock, l.ticker];

/** A world position on the canvas's own pixels, `grid` of them to a world px, so art pixels land whole. 0: where it is. */
export const snapPx = (grid: number, v: number): number => (grid ? Math.round(v * grid) / grid : v);

/** The world the window shows when it is centred on `cam`, leaning in by `lean` (0: not at all, 0.25: a quarter closer). */
export function windowAt(l: AussieLayout, cam: Point, lean = 0): Rect {
  const w = l.view.w / (1 + lean);
  const h = l.view.h / (1 + lean);
  return { x: cam.x - w / 2, y: cam.y - h / 2, w, h };
}

/** World px → CSS px on the page, for a window centred on `cam`. */
export function toScreen(l: AussieLayout, cam: Point, w: Point, lean = 0): Point {
  const k = l.artPx * (1 + lean);
  return { x: l.field.x + l.field.w / 2 + (w.x - cam.x) * k, y: l.field.y + l.field.h / 2 + (w.y - cam.y) * k };
}
/** And back: what is under a finger. */
export function fromScreen(l: AussieLayout, cam: Point, p: Point, lean = 0): Point {
  const k = l.artPx * (1 + lean);
  return { x: cam.x + (p.x - l.field.x - l.field.w / 2) / k, y: cam.y + (p.y - l.field.y - l.field.h / 2) / k };
}

/** Is a screen point inside `r`, `pad` px in from its edges? */
export const insideRect = (r: Rect, p: Point, pad = 0): boolean => p.x >= r.x + pad && p.x <= r.x + r.w - pad && p.y >= r.y + pad && p.y <= r.y + r.h - pad;

/** Keep a label of `w` × `h` centred at `p` inside `r` (any units, all the same). */
export function clampLabel(r: Rect, p: Point, w: number, h: number): Point {
  return { x: Math.max(r.x + w / 2, Math.min(r.x + r.w - w / 2, p.x)), y: Math.max(r.y + h / 2, Math.min(r.y + r.h - h / 2, p.y)) };
}
