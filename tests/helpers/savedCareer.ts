import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { openMiniMissions, type GameState } from '../../src/core/state';
import { signedState } from '../../src/systems/freeagency';
import { BENCH } from '../../src/match/league/bench';
import { autoPickKeepingPlan, LINEUP_SLOTS } from '../../src/systems/lineup';
import type { LiveMatchRecord } from '../../src/systems/liveMatchRecord';

/** The exact bytes scripts/save-captures.ts wrote, e.g. savedText('au-week-6'). */
export function savedText(name: string): string {
  return gunzipSync(readFileSync(new URL(`../fixtures/saves/${name}.json.gz`, import.meta.url))).toString('utf8');
}

export const savedCareer = (name: string): GameState => JSON.parse(savedText(name)) as GameState;

/** The same career after signing up to a full bench and two men behind it: a new League club has one spare. */
export function deepSquadText(name: string): string {
  let state = savedCareer(name);
  for (const { id } of [...state.freeAgents].sort((a, b) => a.wage - b.wage)) {
    if (state.squad.length >= LINEUP_SLOTS.length + BENCH.size + 2) break;
    const next = signedState(state, id);
    if ('state' in next) state = next.state;
  }
  return JSON.stringify({ ...state, lineup: autoPickKeepingPlan(state.squad, state.lineup) });
}

/** The same career with no mission offered yet: for a test that moves its week along by hand. */
export const withoutMissions = (state: GameState): GameState => ({ ...state, miniMissions: openMiniMissions(state.season),
  clubLoop: { ...state.clubLoop, missions: { ...state.clubLoop.missions, offers: [] } } });

/** The match held in that week, e.g. savedMatch('au-week-6'). */
export const savedMatch = (name: string): LiveMatchRecord => JSON.parse(savedText(`${name}-match`)) as LiveMatchRecord;
