// src/match/aussie/state.ts — what the sim holds between ticks. Phases are what the ball is doing;
// the players' own jobs are worked out afresh each tick in jobs.ts. What the view sees of it is
// snapshot.ts.
import type { Rng } from '../../utils/rng';
import type { Body } from '../core/body';
import type { Vec } from '../core/vec';
import type { ShotKind } from './contests';
import type { Ends, Side } from './ground';
import type { Ratings, TeamSheet } from './sheets';
import type { Act, AussieEvent, CallView, DeadReason, FlightKind, Foul, Line } from './snapshot';

export interface Man {
  id: number;
  side: Side;
  /** His place on the team sheet: who he is. */
  who: number;
  /** His spot on the magnet board: what he does. A swap changes this and nothing else. */
  spot: number;
  body: Body;
  ratings: Ratings;
  /** What he is in the middle of, for the view: the sim only reads `stunned`. */
  act: Act | null;
  /** No running or contesting before this tick. */
  stunned: number;
  lead: { to: Vec; until: number } | null;
  leadAgain: number;
  /** The place he has taken up, until his job moves it from under him. */
  hold: Vec | null;
  /** Where he thinks his opponent is: a moment behind where he is. */
  seen: Vec | null;
  /** What he is doing off the ball, as of the last tick. */
  job: Job;
  /** His pace a moment ago, so a run-up still counts on the tick he leaves the ground. */
  runUp: number;
}

export type Ball =
  | { kind: 'held'; by: number }
  | {
      kind: 'flight'; what: FlightKind;
      from: Vec; to: Vec; t0: number; ticks: number; peak: number; lift0: number; lift1: number;
      by: number | null; side: Side | null; target: number | null; onTarget: boolean;
      /** Metres the kick was struck to travel: a mark needs ten. */
      metres: number;
      result: 'goal' | 'behind' | 'short' | 'wide' | null;
      /** He had led for it. */
      led?: boolean;
      /** Put over his own line on purpose: with a man on him, or with nobody near enough to excuse it. */
      rushed?: 'forced' | 'deliberate';
    }
  | { kind: 'loose'; at: Vec };

export type Job = 'ball' | 'lead' | 'outlet' | 'wide' | 'hold' | 'guard' | 'press' | 'cover' | 'spare' | 'up' | 'crumb' | 'chase' | 'mark' | 'set';

export type Phase =
  | { kind: 'reset'; start: number }
  | { kind: 'bounce'; start: number }
  | { kind: 'throw-in' | 'ball-up'; start: number }
  | { kind: 'kick-in' | 'free'; start: number }
  | { kind: 'play'; start: number }
  | { kind: 'dead'; start: number; reason: DeadReason }
  /** Quarter time, half time, three-quarter time: they change ends. */
  | { kind: 'interval'; start: number };

/**
 * How the ball comes back once it is dead. `throw-in`: over the umpire's head from `from` to the rucks at
 * `at`, `way` being straight in from the line. `ball-up`: thrown up between them where it was locked up, `way`
 * being toward the middle of the ground. `kick-in`: by `by`, from `at` in his own goal square; and
 * `free`, the same from wherever a free kick was paid.
 */
export type Restart =
  | { kind: 'bounce' }
  | ThrownUp
  | GivenTo<'kick-in'>
  | FreeKick;

export type FreeKick = GivenTo<'free'>;
/** Between the two rucks, wherever it is; or to one man. */
interface Between<K> { kind: K; from: Vec; at: Vec; way: Vec }
export type ThrownUp = Between<'throw-in'> | Between<'ball-up'>;
interface GivenTo<K> { kind: K; side: Side; by: number; from: Vec; at: Vec; /** Who gave it away. */ off: number | null; /** What for. */ foul?: Foul }

/** Who has what to do with a ball in the air, named as it is kicked: no more than three go up and two wait at their feet. */
export interface Pack { t0: number; up: number[]; crumbs: { man: number; front: boolean }[] }

/** The man with the ball: how he got it and when he next decides. */
export interface Carry {
  since: number;
  from: Vec;
  decideAt: number;
  /** After a mark: nobody may tackle him until he plays on. */
  protectedMark: boolean;
  /** When he means to be rid of it. He makes up his mind a wind-up earlier, on `decideAt`. */
  due: number;
  /** Going back for a set shot: walk to `back`, look at the goals, run in to `kick`. */
  setShot: { start: number; mark: Vec; back: Vec; kick: Vec; sight: number; run: number; leaves: number; chance: number } | null;
  /** His mind is made up and the ball is on its way to his boot. */
  windup: Windup | null;
  /** Metres carried when he last bounced it. */
  bounced: number;
  /** He has run far enough to have to bounce it, and whether he is going to; null until then. */
  hugs: boolean | null;
  /** No tackling him before this tick. */
  safe: number;
  /** From this tick on he has had his chance to be rid of it: prior opportunity. */
  chance: number;
  /** The man running past for the handball, and which side of him he goes. */
  outlet: number | null;
  side: 1 | -1;
}
/** `at`: a kick to a place, for him to get to. */
export interface Windup { kind: 'kick' | 'snap' | 'handball'; release: number; target: number | null; at: Vec | null; shot: ShotKind | null; pressured: boolean; /** Over his own line with it (O5). */ rushed?: 'forced' | 'deliberate' }

/**
 * A ball coming down with men under it, settled `contest.lead` seconds before it lands. The men in it
 * are then committed: they run to where the settling put them.
 */
export interface Contest {
  kind: 'mark' | 'ruck';
  at: Vec;
  lands: number;
  men: number[];
  outcome: 'mark' | 'gather' | 'spoil' | 'drop' | 'tap' | 'foul';
  /** `foul`: what for. The winner is whose free it is. */
  foul?: Foul;
  winner: number | null;
  loser: number | null;
  contested: boolean;
  /** Taken from behind with a run-up. */
  grab: boolean;
  /** Nobody was under it: he only just gets there, at full stretch. */
  late?: boolean;
  /** Ruck only: tapped to him, or null when it spills. */
  tapTo: number | null;
}

/** He is going for him, and gets there at `hit`. `from`: when he started. */
export interface Lunge { carrier: number; tackler: number; from: number; hit: number }
/** Two men in a tackle: how it ends was settled when he got hold of him, and shows at `until`. */
export interface Wrap { carrier: number; tackler: number; until: number; to: number | null; /** It is locked up under them and is not coming out: the umpire will want it back. */ trapped: boolean; /** A free kick is what comes of it: against him for holding the ball, or his. */ foul: Foul | null; ranDown: boolean }

export interface AussieState {
  tick: number;
  rng: Rng;
  teams: Record<Side, TeamSheet>;
  men: Man[];
  ball: Ball;
  phase: Phase;
  carry: Carry | null;
  contest: Contest | null;
  wrap: Wrap | null;
  lunge: Lunge | null;
  pack: Pack | null;
  /** The last man to give it to a mate, by foot or by hand: it does not go straight back to him. */
  fedBy: { man: number; until: number } | null;
  /** Handballs in a row that have got nowhere, from `from`. */
  chain: { side: Side; from: Vec; n: number } | null;
  /** The last man each side kicked at and lost it. */
  burnt: Record<Side, { man: number; until: number } | null>;
  /** Where the ball was bounced or thrown in, until somebody has got it clear. */
  tight: Vec | null;
  /** The restart that is coming, or the last one there was; the tick everybody should be in his place for it; and who is going up at a throw-in. */
  restart: Restart;
  ready: number;
  rucks: Record<Side, number>;
  /** The man each side has free behind the ball. */
  spare: Record<Side, { man: number; until: number } | null>;
  /** Who last had it under control. */
  possession: Side | null;
  /** The ball was won deep in defence and has not crossed the middle yet. */
  reboundFor: Side | null;
  score: Record<Side, Line>;
  passage: number;
  /** Which quarter it is, and which way the home side is kicking. Through a break it is still the quarter just gone, and they are already going the other way. */
  quarter: number;
  ends: Ends;
  /** What was kicked in each quarter so far. */
  byQuarter: Record<Side, Line>[];
  /** Ticks to the siren, whether the clock is going, and whether the siren has. */
  left: number;
  running: boolean;
  siren: boolean;
  /** It went between the whistle for a free kick and the man getting the ball: he still has his kick to come. */
  owed: boolean;
  /** The tick the match was all over, for the few seconds before they go in. */
  overAt: number | null;
  pending: Record<Side, readonly [number, number] | null>;
  /** What each coach is asking for (calls.ts). */
  calls: Record<Side, CallView | null>;
  events: AussieEvent[];
  finished: boolean;
}
