// What a new building, or a week that opened something, lets the coach do: the "Now open"
// card's tiles and its one button (docs/specs/reward-moments.md). Reads the state only.
// ui/rewardMoment.ts draws it.
import type { GameState, PlacedFacility } from '../core/state';
import { drillsFor } from '../data/drills';
import { FACILITY_CATALOG, type FacilityDefId } from '../data/facility';
import { STAFF_APPOINTMENT_PRICES } from '../data/financeRules';
import { MISSION_IDS, MISSIONS } from '../data/missions';
import { OUTREACH_DAY_IDS, OUTREACH_DAYS } from '../data/outreach';
import { PLAY_LIST } from '../data/plays';
import { SIGN_SPACES } from '../data/sponsors';
import { CALLS } from '../match/league/calls';
import { buildPrice } from '../systems/buildPrice';
import { clubLoopOn } from '../systems/clubLoop';
import { refreshNewFaces } from '../systems/recruitRefresh';
import type { RewardMoment, RewardPrize } from '../systems/rewardMoments';
import { ATTACK_SPECIALITIES, STAFF_ROLES } from '../systems/staff';
import { focusLabel } from '../systems/training';
import { isFacilityOpen, isScreenOpen } from '../systems/unlocks';
import { fmtMoney } from '../utils/money';
import { callNames } from './coachCallsText';

type Go = NonNullable<RewardMoment['go']>;
const DRILLS_GO: Go = { label: 'Open Drills', screen: 'drills' };

/** Where a building's button goes, when it isn't to its drill. */
const BUILDING_GO: Partial<Record<FacilityDefId, Go>> = {
  coachsOffice: { label: 'See calls', screen: 'calls' },
  scoutOffice: { label: 'Open Recruit', screen: 'recruit' },
  sponsorBoard: { label: 'Open Sponsors', screen: 'sponsors' },
  canteen: { label: 'Open Supporters', screen: 'supporters' },
  grandstand: { label: 'Open Supporters', screen: 'supporters' },
};

function buildingTiles(state: GameState, id: FacilityDefId, level: number): RewardPrize[] {
  const calls = id === 'coachsOffice' && state.settings.coachCalls !== false ? CALLS.unlocks[1]! : [];
  const names = callNames(calls);
  const tiles: RewardPrize[] = names.length ? [{ art: { kind: 'skill' }, value: `${names.length} match calls`, label: names.join(', ') }] : [];
  if (!clubLoopOn(state)) return tiles;
  for (const drill of drillsFor(id)) {
    tiles.push({ art: { kind: 'skill' }, value: `${drill.effect.kind === 'stat' ? focusLabel(drill.effect.stat) : 'Recovery'} drill`, label: drill.name });
  }
  if (id === 'sponsorBoard') tiles.push({ art: { kind: 'sponsor' }, value: `${SIGN_SPACES[level]} sponsor signs`, label: 'to fill' });
  if (id === 'scoutOffice') tiles.push({ art: { kind: 'player' }, value: 'Send the scouts', label: `${refreshNewFaces(level)} new faces a trip` });
  for (const day of OUTREACH_DAY_IDS.map(d => OUTREACH_DAYS[d])) {
    if (day.unlock.kind === 'building' && day.unlock.building === id) tiles.push({ art: { kind: 'supporters' }, value: day.name, label: 'supporter day' });
  }
  for (const mission of MISSION_IDS.map(m => MISSIONS[m])) {
    if (mission.building === id) tiles.push({ art: { kind: 'player' }, value: mission.short, label: 'can turn up in Events' });
  }
  return tiles;
}

/** What `facility` lets the coach do now it is up, or null when it only helps in the background (Academy, Medical Bay). */
export function buildingOpened(state: GameState, facility: PlacedFacility): RewardMoment | null {
  if (state.cardWeek) return null;
  const { defId: id, level } = facility;
  const prizes = buildingTiles(state, id, level);
  if (!prizes.length) return null;
  return { id: `built:${facility.id}`, outcome: 'open', kicker: 'Now open', title: FACILITY_CATALOG[id].name, why: '', prizes,
    go: BUILDING_GO[id] ?? DRILLS_GO, facilityId: facility.id };
}

/** What a settled week opened: buildings the club can now put up, and the coaches who bring set plays. */
export function openedMoments(before: GameState, after: GameState): RewardMoment[] {
  if (after.cardWeek || !before.unlocks) return [];
  const moments: RewardMoment[] = [];
  const ids = (Object.keys(FACILITY_CATALOG) as FacilityDefId[]).filter(id => !isFacilityOpen(before, id) && isFacilityOpen(after, id));
  if (ids.length) {
    moments.push({ id: `buildings:${ids.join()}`, outcome: 'open', kicker: 'Ready to build', why: '',
      title: ids.length === 1 ? FACILITY_CATALOG[ids[0]!].name : `${ids.length} new buildings`,
      prizes: ids.map(id => {
        const { name } = FACILITY_CATALOG[id];
        const price = fmtMoney(buildPrice(after, FACILITY_CATALOG[id], 1));
        return { art: { kind: 'facility', id }, value: ids.length === 1 ? price : name, label: ids.length === 1 ? 'to build' : price };
      }),
      go: { label: 'Open Build', screen: 'build' } });
  }
  if (!isScreenOpen(before, 'staff') && isScreenOpen(after, 'staff')) {
    moments.push({ id: 'screen:staff', outcome: 'open', kicker: 'Now open', title: 'Set plays', why: '',
      prizes: [
        { art: { kind: 'player' }, value: 'Attack coach', label: `from ${fmtMoney(Math.min(...ATTACK_SPECIALITIES.map(sp => STAFF_APPOINTMENT_PRICES[sp])))}` },
        { art: { kind: 'skill' }, value: `${PLAY_LIST.length} plays`, label: 'to buy' },
        { art: { kind: 'player' }, value: `${STAFF_ROLES.length} more staff`, label: 'in Squad' },
      ],
      go: { label: 'Open Plays', screen: 'plays' } });
  }
  return moments;
}
