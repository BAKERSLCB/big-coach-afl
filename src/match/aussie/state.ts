// src/match/aussie/state.ts — what the sim holds between ticks, and the plain-data picture
// (Snapshot) it hands the view. Phases are what the ball is doing; the players' own jobs
// are worked out afresh each tick in jobs.ts.
import type { Rng } from '../../utils/rng';
import type { Body } from '../core/body';
import type { Vec } from '../core/vec';
import type { Side } from './ground';
import type { Ratings, TeamSheet } from './sheets';

/** What a body is doing with itself, for the view: the sim only reads `stunned`. */
export type ActKind = 'mark' | 'grab' | 'fly' | 'spoil' | 'kick' | 'handball' | 'gather' | 'tackle' | 'tackled' | 'ruck' | 'cheer';

export interface Man {
  id: number;
  side: Side;
  /** His place on the team sheet: who he is. */
  who: number;
  /** His spot on the magnet board: what he does. A swap changes this and nothing else. */
  spot: number;
  body: Body;
  ratings: Ratings;
  act: { kind: ActKind; at: number } | null;
  /** No running or contesting before this tick. */
  stunned: number;
  lead: { to: Vec; until: number } | null;
  leadAgain: number;
  /** His pace a moment ago, so a run-up still counts on the tick he leaves the ground. */
  runUp: number;
}

export type FlightKind = 'kick' | 'shot' | 'handball' | 'tap' | 'bounce' | 'spill';
export type Ball =
  | { kind: 'held'; by: number }
  | {
      kind: 'flight'; what: FlightKind;
      from: Vec; to: Vec; t0: number; ticks: number; peak: number; lift0: number; lift1: number;
      by: number | null; side: Side | null; target: number | null; onTarget: boolean;
      /** Metres the kick was struck to travel: a mark needs ten. */
      metres: number;
      result: 'goal' | 'behind' | 'short' | 'wide' | null;
    }
  | { kind: 'loose'; at: Vec };

export type DeadReason = 'goal' | 'behind' | 'out' | 'time';
export type Phase =
  | { kind: 'reset'; start: number }
  | { kind: 'bounce'; start: number }
  | { kind: 'play'; start: number }
  | { kind: 'dead'; start: number; reason: DeadReason };

/** The man with the ball: how he got it and when he next decides. */
export interface Carry {
  since: number;
  from: Vec;
  decideAt: number;
  /** After a mark: nobody may tackle him until he plays on. */
  protectedMark: boolean;
  /** Going back for a set shot; the kick leaves on `decideAt`. */
  setShot: boolean;
}

export type EventKind =
  | 'passage' | 'tap' | 'clearance' | 'gather' | 'kick' | 'handball' | 'mark' | 'spoil' | 'drop' | 'tackle'
  | 'rebound' | 'shot' | 'goal' | 'behind' | 'out' | 'time' | 'swap';
export interface AussieEvent {
  kind: EventKind;
  tick: number;
  side: Side | null;
  /** The man it happened to, then the other one. */
  man: number | null;
  other: number | null;
  at: Vec;
  metres?: number;
  contested?: boolean;
  /** Taken from behind with a run-up. */
  grab?: boolean;
  intercept?: boolean;
  /** A kick across the ground. */
  across?: boolean;
  short?: boolean;
  inside50?: boolean;
  away?: boolean;
  /** The board spot a kick was meant for. */
  toSpot?: number;
  /** The two spots of a swap. */
  spots?: readonly [number, number];
}

/** The coach's magnet board, as an input log: replaying the seed with the same list replays the match. */
export interface SwapInput { tick: number; side: Side; /** Two places on the team sheet. */ a: number; b: number; cancel?: boolean }

export interface AussieState {
  tick: number;
  rng: Rng;
  teams: Record<Side, TeamSheet>;
  men: Man[];
  ball: Ball;
  phase: Phase;
  carry: Carry | null;
  /** Who last had it under control. */
  possession: Side | null;
  /** The ball was won deep in defence and has not crossed the middle yet. */
  reboundFor: Side | null;
  lastTouch: Side | null;
  score: Record<Side, { goals: number; behinds: number }>;
  passage: number;
  passageStart: number;
  pending: Record<Side, readonly [number, number] | null>;
  events: AussieEvent[];
  finished: boolean;
}

export const points = (s: { goals: number; behinds: number }): number => s.goals * 6 + s.behinds;

export interface ManSnap {
  id: number; side: Side; who: number; spot: number;
  x: number; y: number; vx: number; vy: number; hx: number; hy: number;
  act: ActKind | null; actAt: number;
  leading: boolean;
}
export interface AussieSnapshot {
  tick: number;
  phase: Phase['kind'];
  phaseStart: number;
  reason: DeadReason | null;
  passage: number;
  men: ManSnap[];
  ball: { x: number; y: number; lift: number; holder: number | null; side: Side | null; flight: { what: FlightKind; from: Vec; to: Vec; t0: number; ticks: number; target: number | null; by: number | null } | null };
  /** Going back for a set shot. */
  setShot: boolean;
  score: Record<Side, { goals: number; behinds: number }>;
  pending: Record<Side, readonly [number, number] | null>;
  events: readonly AussieEvent[];
}
