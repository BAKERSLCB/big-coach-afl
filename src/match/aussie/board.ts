// src/match/aussie/board.ts — the magnet board (whole-game plan, "One board from selection
// to the siren"): swap two men's spots, see what it gains and what it leaves, and have it
// happen at the next stoppage. The rival is never told of a swap before it happens: the
// sim's movement and choices read only `spot`, which changes on the commit.
import { markTable, normal, ruckWins } from './contests';
import type { Side } from './ground';
import { ON_GROUND, POSITION_NAME, SPOTS, fitAt, ratingsAt, type Footballer, type TeamSheet } from './sheets';
import { swapProblem, type SwapInput } from './inputs';
import type { AussieState } from './state';

export const manAt = (st: Pick<AussieState, 'men'>, side: Side, spot: number) => st.men.find((m) => m.side === side && m.spot === spot)!;

export function queueSwap(st: AussieState, input: SwapInput): void {
  if (input.cancel) st.pending[input.side] = null;
  else if (!swapProblem(input.a, input.b)) st.pending[input.side] = [input.a, input.b];
}

/** The stoppage: waiting swaps happen, and each man takes over the spot and the opponent that goes with it. */
export function commitSwaps(st: AussieState): void {
  for (const side of ['home', 'away'] as const) {
    const pair = st.pending[side];
    st.pending[side] = null;
    if (!pair) continue;
    const [a, b] = pair.map((who) => st.men.find((m) => m.side === side && m.who === who)!) as [AussieState['men'][number], AussieState['men'][number]];
    [a.spot, b.spot] = [b.spot, a.spot];
    for (const m of [a, b]) m.ratings = ratingsAt(st.teams[side].men[m.who]!, SPOTS[m.spot]!.position);
    st.events.push({ kind: 'swap', tick: st.tick, side, man: a.id, other: b.id, at: { ...a.body.pos }, spots: [a.spot, b.spot] });
  }
}

/** One of the two moves in a swap, as the board shows it. */
export interface MovePreview {
  who: number;
  name: string;
  cm: number;
  from: string;
  to: string;
  position: string;
  fit: number;
  aerial: { before: number; after: number };
  ground: { before: number; after: number };
  /** The man he picks up, and the height he gives away (−) or has over him (+). */
  opponent: { name: string; cm: number; heightEdge: number };
}
/** One end of the ground: how often the forward there marks a long ball against his man. */
export interface EndPreview { forward: string; defender: string; forwardIsOurs: boolean; before: number; after: number }
/** The middle, when the swap touches it. `taps`: how often our ruck wins the tap, %. `ground`: our three round the circle at a loose ball against theirs, in rating points a man, over (+) or under (−). */
export interface MiddlePreview { taps: { before: number; after: number }; ground: { before: number; after: number } }
export interface SwapPreview {
  moves: [MovePreview, MovePreview]; ends: EndPreview[];
  /** The opponent the best marker walks away from. */
  released: string | null;
  /** What it costs or gains at the bounce; null when neither man is in it. */
  middle?: MiddlePreview | null;
}

const marks = (forward: Footballer, fSpot: number, back: Footballer, bSpot: number): number =>
  normal(markTable({ edge: ratingsAt(forward, SPOTS[fSpot]!.position).aerial - ratingsAt(back, SPOTS[bSpot]!.position).aerial })).attacker;

/**
 * What a swap would do, from the same ratings and the same odds the sim uses. `spots` and
 * `theirs` give the man (by team sheet place) on each spot now. Only the board the coach can
 * already see is read: nothing about the rival's plans.
 */
export function previewSwap(team: TeamSheet, spots: readonly number[], rival: TeamSheet, theirs: readonly number[], a: number, b: number): SwapPreview {
  const spotOf = (who: number): number => spots.indexOf(who);
  const after = spots.map((who) => (who === a ? b : who === b ? a : who));
  const move = (who: number, to: number): MovePreview => {
    const f = team.men[who]!;
    const from = spotOf(who);
    const now = ratingsAt(f, SPOTS[from]!.position);
    const then = ratingsAt(f, SPOTS[to]!.position);
    const opponent = rival.men[theirs[SPOTS[to]!.opponent]!]!;
    return {
      who, name: f.name, cm: f.cm, from: SPOTS[from]!.name, to: SPOTS[to]!.name, position: POSITION_NAME[f.position],
      fit: Math.round(fitAt(f.position, SPOTS[to]!.position) * 100),
      aerial: { before: Math.round(now.aerial), after: Math.round(then.aerial) },
      ground: { before: Math.round(now.ground), after: Math.round(then.ground) },
      opponent: { name: opponent.name, cm: opponent.cm, heightEdge: f.cm - opponent.cm },
    };
  };
  const ends: EndPreview[] = [];
  for (const spot of [spotOf(a), spotOf(b)]) {
    const pos = SPOTS[spot]!.position;
    const attack = pos === 'key-forward' || pos === 'small-forward';
    const defend = pos === 'key-defender' || pos === 'small-defender';
    if (!attack && !defend) continue;
    const opp = SPOTS[spot]!.opponent;
    const them = rival.men[theirs[opp]!]!;
    const chance = (board: readonly number[]): number => {
      const us = team.men[board[spot]!]!;
      return Math.round(attack ? marks(us, spot, them, opp) : marks(them, opp, us, spot));
    };
    const us = team.men[after[spot]!]!;
    ends.push({ forward: attack ? us.name : them.name, defender: attack ? them.name : us.name, forwardIsOurs: attack, before: chance(spots), after: chance(after) });
  }
  const round = SPOTS.flatMap((s, i) => (s.position === 'ruck' || s.position === 'midfielder' ? [i] : []));
  const rate = (t: TeamSheet, board: readonly number[], spot: number) => ratingsAt(t.men[board[spot]!]!, SPOTS[spot]!.position);
  const middle = (board: readonly number[]): { taps: number; ground: number } => ({
    taps: Math.round(ruckWins(rate(team, board, round[0]!).ruck - rate(rival, theirs, round[0]!).ruck)),
    ground: Math.round(round.reduce((n, i) => n + rate(team, board, i).ground - rate(rival, theirs, i).ground, 0) / round.length),
  });
  const [now, then] = [middle(spots), middle(after)];
  const best = team.men[a]!.stats.handling + team.men[a]!.stats.strength >= team.men[b]!.stats.handling + team.men[b]!.stats.strength ? a : b;
  const left = SPOTS[spotOf(best)]!;
  return {
    moves: [move(a, spotOf(b)), move(b, spotOf(a))], ends,
    released: left.position === 'key-defender' || left.position === 'small-defender' ? rival.men[theirs[left.opponent]!]!.name : null,
    middle: round.includes(spotOf(a)) || round.includes(spotOf(b)) ? { taps: { before: now.taps, after: then.taps }, ground: { before: now.ground, after: then.ground } } : null,
  };
}

/** The board as it stands: the man (team sheet place) on each spot. */
export function boardOf(men: readonly { side: Side; place: number; spot: number }[], side: Side): number[] {
  const out = new Array<number>(ON_GROUND).fill(0);
  for (const m of men) if (m.side === side) out[m.spot] = m.place;
  return out;
}
