// src/match/aussie/sheets.ts — who plays: the seven positions, the twelve spots on the
// magnet board, the ratings worked out from six stats and a height (spec §3), and the two
// preset sides A1 is watched with.
import { AUSSIE } from './knobs';
import type { Side } from './ground';

export type Position = 'key-defender' | 'small-defender' | 'ruck' | 'midfielder' | 'wing' | 'small-forward' | 'key-forward';
export const POSITION_NAME: Record<Position, string> = {
  'key-defender': 'Key defender', 'small-defender': 'Small defender', ruck: 'Ruck', midfielder: 'Midfielder',
  wing: 'Wing', 'small-forward': 'Small forward', 'key-forward': 'Key forward',
};

export interface Stats { speed: number; strength: number; stamina: number; handling: number; kicking: number; footyIQ: number }
export interface Footballer { name: string; position: Position; cm: number; stats: Stats }

/** A place on the magnet board, from the side's own goal line; `opponent` is the spot it stands on. */
export interface Spot { name: string; short: string; position: Position; x: number; y: number; opponent: number }
export const SPOTS: readonly Spot[] = [
  { name: 'Full back', short: 'FB', position: 'key-defender', x: 14, y: 36, opponent: 11 },
  { name: 'Centre half-back', short: 'CHB', position: 'key-defender', x: 30, y: 42, opponent: 10 },
  { name: 'Back pocket', short: 'BP', position: 'small-defender', x: 18, y: 56, opponent: 8 },
  { name: 'Half-back', short: 'HB', position: 'small-defender', x: 28, y: 18, opponent: 9 },
  { name: 'Ruck', short: 'R', position: 'ruck', x: 50, y: 38, opponent: 4 },
  { name: 'Centre', short: 'C', position: 'midfielder', x: 46, y: 28, opponent: 5 },
  { name: 'Rover', short: 'RV', position: 'midfielder', x: 46, y: 50, opponent: 6 },
  { name: 'Wing', short: 'W', position: 'wing', x: 50, y: 11, opponent: 7 },
  { name: 'Forward pocket', short: 'FP', position: 'small-forward', x: 82, y: 56, opponent: 2 },
  { name: 'Half-forward', short: 'HF', position: 'small-forward', x: 72, y: 18, opponent: 3 },
  { name: 'Centre half-forward', short: 'CHF', position: 'key-forward', x: 70, y: 42, opponent: 1 },
  { name: 'Full forward', short: 'FF', position: 'key-forward', x: 86, y: 36, opponent: 0 },
];
export const ON_GROUND = SPOTS.length;

const RELATED: readonly (readonly [Position, Position])[] = [
  ['key-defender', 'key-forward'], ['key-defender', 'ruck'], ['key-forward', 'ruck'],
  ['small-defender', 'small-forward'], ['midfielder', 'wing'],
];
/** How much of himself a man brings to a spot, 0 to 1. */
export function fitAt(own: Position, spot: Position): number {
  const { natural, related, unrelated } = AUSSIE.fit;
  if (own === spot) return natural / 100;
  return (RELATED.some(([a, b]) => (a === own && b === spot) || (b === own && a === spot)) ? related : unrelated) / 100;
}

export interface Ratings { aerial: number; ruck: number; ground: number; delivery: number; pressure: number; kicking: number; handling: number; iq: number }
/** The worked-out ratings (§3.2). Fit scales the stats; height is added after, so it counts once. */
export function ratingsAt(f: Footballer, spot: Position): Ratings {
  const fit = fitAt(f.position, spot);
  const { speed, strength, handling, kicking, footyIQ } = f.stats;
  const h = AUSSIE.height;
  const tall = Math.max(-h.cap, Math.min(h.cap, (f.cm - h.from) * h.perCm));
  return {
    aerial: ((handling + strength) / 2) * fit + tall,
    ruck: ((strength + footyIQ) / 2) * fit + tall,
    ground: ((speed + handling) / 2) * fit,
    delivery: ((kicking + footyIQ) / 2) * fit,
    pressure: ((speed + strength) / 2) * fit,
    kicking: kicking * fit, handling: handling * fit, iq: footyIQ * fit,
  };
}

export interface TeamSheet {
  id: string;
  name: string;
  short: string;
  colours: readonly [string, string];
  /** Twelve men, each starting on the spot with his index. */
  men: readonly Footballer[];
}

const man = (name: string, position: Position, cm: number, speed: number, strength: number, stamina: number, handling: number, kicking: number, footyIQ: number): Footballer =>
  ({ name, position, cm, stats: { speed, strength, stamina, handling, kicking, footyIQ } });

/**
 * The first-Saturday matchup from the whole-game plan: your best player is a key defender
 * who takes pack marks, and theirs are one tall forward and a dangerous crumber. Your own
 * full forward is honest and no more, which is what makes the swing worth weighing.
 */
export const TEAMS: Record<string, TeamSheet> = {
  local: {
    id: 'local', name: 'Coolibah Flat', short: 'COO', colours: ['#f2c230', '#1d2a57'],
    men: [
      man('Walsh', 'key-defender', 198, 57, 80, 62, 84, 66, 68),
      man('Doolan', 'key-defender', 193, 54, 63, 60, 58, 55, 60),
      man('Pike', 'small-defender', 180, 66, 50, 64, 60, 58, 60),
      man('Rahimi', 'small-defender', 183, 68, 48, 66, 61, 64, 62),
      man('Osborne', 'ruck', 202, 48, 68, 60, 57, 50, 60),
      man('Tran', 'midfielder', 181, 67, 54, 70, 66, 63, 66),
      man('Kelleher', 'midfielder', 184, 64, 58, 68, 62, 62, 64),
      man('Bishop', 'wing', 182, 72, 46, 72, 60, 64, 58),
      man('Nolan', 'small-forward', 176, 70, 45, 62, 63, 62, 62),
      man('Farr', 'small-forward', 179, 67, 47, 60, 60, 63, 60),
      man('Mercer', 'key-forward', 192, 57, 60, 58, 60, 62, 58),
      man('Hogan', 'key-forward', 194, 52, 57, 56, 47, 54, 54),
    ],
  },
  mallee: {
    id: 'mallee', name: 'Mallee Towers', short: 'MAL', colours: ['#8e1f3b', '#f4f1e6'],
    men: [
      man('Grange', 'key-defender', 195, 53, 64, 60, 60, 56, 60),
      man('Sutter', 'key-defender', 192, 56, 62, 60, 59, 57, 60),
      man('Lyle', 'small-defender', 181, 66, 50, 64, 59, 58, 59),
      man('Amato', 'small-defender', 180, 67, 49, 64, 60, 60, 60),
      man('Whelan', 'ruck', 204, 47, 67, 60, 56, 52, 60),
      man('Dunne', 'midfielder', 183, 64, 58, 68, 62, 61, 63),
      man('Sato', 'midfielder', 179, 68, 50, 70, 64, 62, 64),
      man('Craig', 'wing', 184, 70, 48, 72, 59, 62, 58),
      man('Vella', 'small-forward', 174, 78, 46, 66, 76, 64, 68),
      man('Boyd', 'small-forward', 180, 66, 48, 60, 59, 61, 59),
      man('Rourke', 'key-forward', 191, 58, 58, 58, 57, 60, 57),
      man('Stamatis', 'key-forward', 200, 54, 74, 58, 74, 64, 62),
    ],
  },
  even: {
    id: 'even', name: 'Level Sixties', short: 'LVL', colours: ['#2f7dd1', '#ffffff'],
    men: SPOTS.map((s, i) => man(`Sixty ${i + 1}`, s.position, 190, 60, 60, 60, 60, 60, 60)),
  },
  even2: {
    id: 'even2', name: 'Square Sixties', short: 'SQR', colours: ['#e2572b', '#201a2b'],
    men: SPOTS.map((s, i) => man(`Square ${i + 1}`, s.position, 190, 60, 60, 60, 60, 60, 60)),
  },
};
export const DEFAULT_HOME = 'local';
export const DEFAULT_AWAY = 'mallee';
export const teamSheet = (id: string, side: Side): TeamSheet => TEAMS[id] ?? TEAMS[side === 'home' ? DEFAULT_HOME : DEFAULT_AWAY]!;
